# 失踪的圣诞老人 · The Missing Santa

圣诞派对用的多队伍解谜竞速小游戏：手机扫码进入 → 组队 → 解开 6 只圣诞袜里的谜题拿到乱序数字 → 第 7 关排出正确顺序 → 用密码打开现场的真门锁。

- 游戏本体：[`app/`](app/README.md)（启动、配置、目录结构都在这里）
- 音频素材原件与授权记录：`assets-src/audio/`

```bash
cd app
npm install
cp config.example.json config.json   # 或直接启动，会自动生成带随机密钥的 config.json
./run.sh start
```
