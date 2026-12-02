// 背景音乐 + 音效。全局一个开关（记在本机），两套 BGM：menu（带歌词、舒缓）/ game（纯音乐、热闹）
// 手机浏览器必须在用户点击后才能出声，所以第一次点击时 unlock()
import { reactive } from 'vue';
import { load, save } from './storage.js';

const TRACKS = {
  menu: '/audio/menu.mp3',
  game: '/audio/game.mp3',
};
const SFX = {
  tap: '/audio/sfx-tap.mp3',
  success: '/audio/sfx-success.mp3',
  wrong: '/audio/sfx-wrong.mp3',
  open: '/audio/sfx-open.mp3',
};
const MUSIC_VOLUME = 0.45; // 默认音量；页面可以单独调（选关页压低，铃铛关不放）

export const audioState = reactive({
  on: load('xs_music', true),
  unlocked: false,
  want: null, // 当前页面想播哪一首
  vol: MUSIC_VOLUME, // 当前页面想要的音量
});

const players = {};
const sfxCache = {};
let current = null;
let fadeTimers = new Map();

function player(name) {
  if (!players[name]) {
    const a = new Audio(TRACKS[name]);
    a.loop = true; a.preload = 'auto'; a.volume = 0;
    players[name] = a;
  }
  return players[name];
}

function fade(a, to, ms, done) {
  clearInterval(fadeTimers.get(a));
  const from = a.volume, steps = Math.max(1, Math.round(ms / 40));
  let i = 0;
  const t = setInterval(() => {
    i++;
    a.volume = Math.min(1, Math.max(0, from + (to - from) * (i / steps)));
    if (i >= steps) { clearInterval(t); fadeTimers.delete(a); done?.(); }
  }, 40);
  fadeTimers.set(a, t);
}

function sync() {
  const target = audioState.on && audioState.unlocked && !pausedForVideo ? audioState.want : null;
  if (current && current !== target) {
    const a = players[current];
    fade(a, 0, 600, () => a.pause());
    current = null;
  }
  if (target && current !== target) {
    const a = player(target);
    current = target;
    a.play().then(() => fade(a, audioState.vol, 900)).catch(() => {});
  } else if (target && current === target) {
    fade(players[current], audioState.vol, 700); // 同一首歌换页面：只调音量
  }
}

// name 为空 = 这一页不放背景音乐；vol 不填用默认音量
export function setMusicTrack(name, vol = MUSIC_VOLUME) { audioState.want = name; audioState.vol = vol; sync(); }
export function setMusicOn(on) { audioState.on = on; save('xs_music', on); sync(); }
export function toggleMusic() { setMusicOn(!audioState.on); }

export function unlockAudio() {
  if (audioState.unlocked) return;
  audioState.unlocked = true;
  // 预热：iOS 要在点击事件里 play 一次
  for (const name of Object.keys(TRACKS)) { const a = player(name); a.play().then(() => { if (current !== name) a.pause(); }).catch(() => {}); }
  sync();
}

let pausedForVideo = false;
export function pauseForVideo(p) { pausedForVideo = p; sync(); }

export function sfx(name) {
  if (!audioState.on || !audioState.unlocked) return;
  const src = SFX[name]; if (!src) return;
  const base = sfxCache[name] ??= new Audio(src);
  const a = base.cloneNode(); a.volume = 0.8;
  a.play().catch(() => {});
}

// 任何一次点击都尝试解锁（比如刷新后直接停在关卡页）
window.addEventListener('pointerdown', unlockAudio, { once: false, passive: true });
