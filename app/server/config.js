// 配置：首次启动自动生成 app/config.json（访问密钥、主持人密码等），之后手动改这个文件即可。
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export const APP_DIR = resolve(fileURLToPath(new URL('..', import.meta.url)));
const CONFIG_PATH = resolve(APP_DIR, 'config.json');

const defaults = () => ({
  // 二维码里带的访问参数 ?k=...，不带或带错都进不来
  gateKey: randomBytes(9).toString('base64url'),
  // 玩家端（会经 Cloudflare Tunnel 上公网）
  publicPort: 6688,
  // 主持人后台 + 大屏（只在本地 / 局域网用，不要接进 Tunnel）
  adminPort: 6689,
  adminUser: 'admin',
  adminPassword: randomBytes(6).toString('base64url'),
  // 大屏二维码用的公网地址（上公网前留空 = 用局域网地址）
  publicUrl: '',
  // 开门密码每队一个，建队时随机生成（见 game.js），不在这里配置
  // 第 1~6 关各自给出本队密码的第几位（1 开始）。打乱给出，所以选关页上的数字是乱序的
  levelSlots: [3, 5, 1, 6, 2, 4],
  // 1~6 关的答案（关卡做好后会换成各关自己的校验）
  // 第 7 关（雪的线索）答案是谜题里的组 id（web/src/levels/final-puzzle.js），不是界面上显示的字母
  answers: { '1': 'find-the-reindeer', '2': 'sweet-five', '3': 'first-place', '4': 'tree-decorated', '5': 'jingle-memory', '6': 'star-battle', '7': 'D' },
  // 涂鸦云项目凭证（门锁用）。数据中心 region：us 美西 / ueaz 美东 / eu 中欧 / weaz 西欧 / cn 中国 / in 印度
  // endpoint：私有云（Cube）时填自己的 API 地址，留空按 region 用官方公有云
  // 改完不用重启：后台「门锁」面板点「重新连接」即可。设备 ID 等在后台填
  tuya: { region: 'us', accessId: '', accessSecret: '', endpoint: '' },
});

export function loadConfig() {
  let cfg = {};
  if (existsSync(CONFIG_PATH)) cfg = JSON.parse(readFileSync(CONFIG_PATH, 'utf8'));
  const d = defaults();
  const merged = { ...d, ...cfg, answers: { ...d.answers, ...(cfg.answers ?? {}) }, tuya: { ...d.tuya, ...(cfg.tuya ?? {}) } };
  delete merged.lockCode; // 旧版的统一门锁密码，已改成每队一个
  delete merged.devHints; // 旧版的测试模式（关卡里直接显示答案），正式版不再有
  delete merged.tuya.mqUrl; delete merged.tuya.rawGatewayUrl; // 不再用消息推送
  if (JSON.stringify(merged) !== JSON.stringify(cfg)) writeFileSync(CONFIG_PATH, JSON.stringify(merged, null, 2) + '\n');
  const slots = [...merged.levelSlots].sort().join('');
  if (slots !== '123456') throw new Error('config.levelSlots 必须是 1~6 的一个排列');
  return merged;
}

export const config = loadConfig();

// 每次现读 config.json 里的涂鸦凭证（改文件后不用重启服务）
export function tuyaFileConfig() {
  try { return { ...defaults().tuya, ...(JSON.parse(readFileSync(CONFIG_PATH, 'utf8')).tuya ?? {}) }; }
  catch { return { ...config.tuya }; }
}
