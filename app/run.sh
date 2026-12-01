#!/usr/bin/env bash
# 用法：./run.sh start|stop|restart|status|log    （start 前会先 build 前端）
cd "$(dirname "$0")"
PID=data/server.pid
stop() { [ -f $PID ] && kill "$(cat $PID)" 2>/dev/null; rm -f $PID; }
start() {
  npm run build --silent >/dev/null || { echo "build 失败"; exit 1; }
  nohup node --no-warnings=ExperimentalWarning server/index.js > data/server.log 2>&1 &
  echo $! > $PID; sleep 1; cat data/server.log
}
case "$1" in
  start) stop; start ;;
  stop) stop; echo stopped ;;
  restart) stop; start ;;
  status) [ -f $PID ] && kill -0 "$(cat $PID)" 2>/dev/null && echo "running (pid $(cat $PID))" || echo "not running" ;;
  log) tail -f data/server.log ;;
  *) echo "usage: $0 start|stop|restart|status|log" ;;
esac
