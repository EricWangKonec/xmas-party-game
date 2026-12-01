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
  // 现场门锁密码：第 7 关的正确顺序
  lockCode: '472916',
  // 第 1~6 关各自给出密码的第几位（1 开始）。打乱给出，所以选关页上的数字是乱序的
  levelSlots: [3, 5, 1, 6, 2, 4],
  // 1~6 关的答案（关卡做好后会换成各关自己的校验）
  answers: { '1': 'noel', '2': 'noel', '3': 'noel', '4': 'noel', '5': 'noel', '6': 'noel' },
  // 开发模式：占位关卡会直接显示答案，方便测流程
  devHints: true,
});

export function loadConfig() {
  let cfg = {};
  if (existsSync(CONFIG_PATH)) cfg = JSON.parse(readFileSync(CONFIG_PATH, 'utf8'));
  const merged = { ...defaults(), ...cfg };
  if (JSON.stringify(merged) !== JSON.stringify(cfg)) writeFileSync(CONFIG_PATH, JSON.stringify(merged, null, 2) + '\n');
  if (!/^\d{6}$/.test(merged.lockCode)) throw new Error('config.lockCode 必须是 6 位数字');
  const slots = [...merged.levelSlots].sort().join('');
  if (slots !== '123456') throw new Error('config.levelSlots 必须是 1~6 的一个排列');
  return merged;
}

export const config = loadConfig();
