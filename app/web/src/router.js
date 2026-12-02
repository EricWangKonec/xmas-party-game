import { createRouter, createWebHistory } from 'vue-router';
import { store } from './lib/store.js';
import { BASE } from './lib/base.js';

// meta：scene 背景 / snow 是否飘雪 / music 哪套 BGM / musicVol 音量 / back 返回去哪 / title 顶栏标题
const menu = { scene: 'night', snow: true, music: 'menu' };
const routes = [
  { path: '/', component: () => import('./views/Intro.vue'), meta: { ...menu, back: null, noBar: true } },
  { path: '/menu', component: () => import('./views/Menu.vue'), meta: { ...menu, back: null } },
  { path: '/name', component: () => import('./views/Name.vue'), meta: { ...menu, back: '/menu' } },
  { path: '/team', component: () => import('./views/TeamChoice.vue'), meta: { ...menu, back: '/name', needPlayer: true } },
  { path: '/team/create', component: () => import('./views/TeamCreate.vue'), meta: { ...menu, back: '/team', needPlayer: true } },
  { path: '/team/join', component: () => import('./views/TeamJoin.vue'), meta: { ...menu, back: '/team', needPlayer: true } },
  // 选关页：从关卡退出来时别太吵，背景音乐压低
  { path: '/levels', component: () => import('./views/Levels.vue'), meta: { ...menu, musicVol: 0.15, back: '/menu', needTeam: true } },
  { path: '/level/:id(\\d+)', component: () => import('./views/Level.vue'), meta: { scene: 'cozy', snow: false, music: 'game', back: '/levels', needTeam: true, gamePage: true } },
  { path: '/finale', component: () => import('./views/Finale.vue'), meta: { ...menu, back: '/levels', needTeam: true, needFinished: true } },
  { path: '/leaderboard', component: () => import('./views/Leaderboard.vue'), meta: { ...menu, back: '/menu', title: 'board.title' } },
  { path: '/language', component: () => import('./views/Language.vue'), meta: { ...menu, back: '/menu', title: 'lang.title' } },
  { path: '/story', component: () => import('./views/Story.vue'), meta: { ...menu, snow: false, back: '/menu', title: 'story.title' } },
  { path: '/:rest(.*)*', redirect: '/' },
];

export const router = createRouter({ history: createWebHistory(BASE), routes });

router.beforeEach(async (to) => {
  // 等首次 /api/me 回来再判断
  if (!store.ready) await new Promise((r) => { const t = setInterval(() => store.ready && (clearInterval(t), r()), 30); });
  if (to.meta.needTeam && !store.team) return store.player ? '/team' : '/menu';
  if (to.meta.needPlayer && !store.player) return '/name';
  if (to.meta.needFinished && !store.team?.finished) return '/levels';
});
// 过关庆祝动画播放中：拦住返回（包括浏览器 / 手势返回），等通关弹窗出来再走
router.beforeEach((to, from) => {
  if (store.celebrating && from.path.startsWith('/level/') && to.path !== from.path) return false;
});
