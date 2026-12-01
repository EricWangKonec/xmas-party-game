# 失踪的圣诞老人 · The Missing Santa

## 启动
```bash
npm install          # 第一次
./run.sh start       # 编译前端 + 启动（也支持 stop / restart / status / log）
```
启动后终端会打印：
- 玩家端 `http://<局域网IP>:6688/s/<访问密钥>/` —— 这个链接做成二维码发给大家；不带 / 带错密钥一律进不来
  （密钥放在路径里，是为了 iOS 扫码后的内置浏览器跳转 Safari 时不丢；队伍二维码是 `/s/<密钥>/j/<队伍码>/`）
- 主持人后台 `http://<局域网IP>:6689/admin.html`（账号 admin，密码在 `config.json`）
- 大屏 `http://<局域网IP>:6689/screen.html`（全英文；键盘 1 故事视频→放完自动出二维码，2 二维码，3 排行榜，F 全屏）
- 后台里有「开始游戏 / 暂停 / 结束游戏·颁奖 / 删除队伍 / 全部重置」

## 配置 `config.json`（首次启动自动生成；不进 git，模板见 `config.example.json`）
| 字段 | 说明 |
|---|---|
| gateKey | 二维码里的访问密钥，换掉后旧二维码失效 |
| adminPassword | 主持人后台密码 |
| publicUrl | 上公网后填 Cloudflare 域名，如 `https://santa.example.com`，大屏二维码就会用它 |
| lockCode | 现场门锁密码（6 位），即第 7 关答案 |
| levelSlots | 第 1~6 关各给出密码的第几位（打乱顺序） |
| answers | 第 1~6 关答案（占位） |

每支队伍建队时会随机一个 1~6 关的排列（同队一致、不同队不同），防止从袜子位置猜出密码顺序。
| devHints | true 时占位关卡直接显示答案，**正式活动前改成 false** |

## 上公网（Cloudflare Tunnel）
只把 **6688** 接进 Tunnel，6689（后台）不要接。

## 目录
- `server/` Node 服务（无框架，SQLite 存在 `data/game.db`）
- `web/src/views/` 页面；`web/src/levels/` 关卡（每关一个组件，在 `levels/index.js` 注册）
- `web/src/components/Art.vue` 全部手绘 SVG 插画（界面里不用 emoji）
- `web/src/i18n/locales/` 9 种语言文案
- `web/public/audio/` BGM 与音效（来源与授权见 `../assets-src/audio/LICENSES.md`）
- `media/story.mp4` 故事视频（放进来即可，玩家端和大屏都会用）
