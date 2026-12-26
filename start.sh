#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════════════
#  Movie Night — one-command launcher
#
#  ./start.sh          Start Hub + Movies + Find and wait until they're ready
#  ./start.sh open     Start everything, then open http://localhost:9532
#  ./start.sh stop     Stop all three services
#  ./start.sh restart  Stop, then start again
#  ./start.sh status   Show what is running
# ═══════════════════════════════════════════════════════════════════════════
set -u

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HUB_PORT=9532
CINEMA_PORT=5555
FINDER_PORT=8765
URL="http://localhost:${HUB_PORT}"
LOG_DIR="$DIR/.logs"
mkdir -p "$LOG_DIR"

bold=""; dim=""; green=""; red=""; yellow=""; reset=""
if [ -t 1 ]; then
  bold=$'\033[1m'; dim=$'\033[2m'; green=$'\033[32m'; red=$'\033[31m'; yellow=$'\033[33m'; reset=$'\033[0m'
fi

say() { printf '%s\n' "$*"; }

usage() {
  sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'
}

http_code() {  # port, path → HTTP status (000 when nothing is listening)
  curl -s -o /dev/null -m 3 -w '%{http_code}' "http://127.0.0.1:${1}${2:-/}" 2>/dev/null || true
}

service_pids() {  # port → newline-separated listening PIDs
  lsof -nP -iTCP:"$1" -sTCP:LISTEN -t 2>/dev/null || true
}

find_python() {  # first Python that can import FastAPI + Uvicorn
  local cand
  for cand in \
    "${PYTHON:-}" \
    /opt/homebrew/opt/python@3.13/bin/python3.13 \
    "$(command -v python3.13 2>/dev/null || true)" \
    "$(command -v python3.12 2>/dev/null || true)" \
    "$(command -v python3 2>/dev/null || true)"; do
    [ -n "$cand" ] && [ -x "$cand" ] || continue
    if "$cand" -c 'import fastapi, uvicorn' >/dev/null 2>&1; then
      printf '%s' "$cand"
      return 0
    fi
  done
  return 1
}

stop_all() {
  local port pid any=0
  for port in "$HUB_PORT" "$CINEMA_PORT" "$FINDER_PORT"; do
    for pid in $(service_pids "$port"); do
      kill "$pid" 2>/dev/null || true
      any=1
    done
  done
  if [ "$any" = "0" ]; then
    say "  Nothing is running."
    return 0
  fi
  # Give them a moment to exit politely, then force-stop leftovers.
  local i left
  for i in $(seq 1 30); do
    left=0
    for port in "$HUB_PORT" "$CINEMA_PORT" "$FINDER_PORT"; do
      [ -n "$(service_pids "$port")" ] && left=1
    done
    [ "$left" = "0" ] && break
    sleep 0.2
  done
  for port in "$HUB_PORT" "$CINEMA_PORT" "$FINDER_PORT"; do
    for pid in $(service_pids "$port"); do
      kill -9 "$pid" 2>/dev/null || true
    done
  done
  say "  ${green}✓${reset} Stopped Hub, Movies and Find."
}

launch() {  # dir logName command...
  local dir="$1" name="$2"
  shift 2
  ( cd "$dir" && nohup "$@" >> "$LOG_DIR/$name.log" 2>&1 < /dev/null & echo $! > "$LOG_DIR/$name.pid" )
}

wait_up() {  # name port healthPath
  local name="$1" port="$2" hpath="$3" i
  for i in $(seq 1 60); do
    if [ "$(http_code "$port" "$hpath")" = "200" ]; then
      say "  ${green}✓${reset} $name  ${dim}http://localhost:${port}${reset}"
      return 0
    fi
    sleep 0.5
  done
  say "  ${red}✗ $name did not come up on :$port${reset}"
  say "    ${dim}Last lines of $LOG_DIR/$name.log:${reset}"
  tail -n 8 "$LOG_DIR/$name.log" 2>/dev/null | sed 's/^/      /'
  return 1
}

start_all() {
  say ""
  say "  ${bold}🎬 Movie Night${reset}"

  if ! command -v node >/dev/null 2>&1; then
    say "  ${red}✗ Node.js was not found.${reset} Install it from https://nodejs.org (or: brew install node)"
    return 1
  fi

  local py=""
  py="$(find_python || true)"
  if [ -z "$py" ]; then
    say "  ${yellow}!${reset} Find: no Python with FastAPI + Uvicorn was found — skipping it."
    say "    ${dim}Install with: /opt/homebrew/opt/python@3.13/bin/python3.13 -m pip install fastapi uvicorn${reset}"
  fi

  # Movies and Find first, then Hub (the Hub proxies to the other two).
  if [ -z "$(service_pids "$CINEMA_PORT")" ]; then
    launch "$DIR/grand-cinema" cinema node server.js
  fi
  if [ -n "$py" ] && [ -z "$(service_pids "$FINDER_PORT")" ]; then
    launch "$DIR/torrent-finder" finder "$py" torrent_finder.py --port "$FINDER_PORT"
  fi
  if [ -z "$(service_pids "$HUB_PORT")" ]; then
    launch "$DIR" hub node hub-server.js
  fi

  local fail=0 svc name port path
  for svc in "Hub:$HUB_PORT:/" "Movies:$CINEMA_PORT:/api/library" "Find:$FINDER_PORT:/api/health"; do
    IFS=: read -r name port path <<< "$svc"
    if [ "$name" = "Find" ] && [ -z "$py" ] && [ -z "$(service_pids "$FINDER_PORT")" ]; then
      say "  ${yellow}–${reset} Find  ${dim}skipped (needs FastAPI + Uvicorn)${reset}"
      continue
    fi
    wait_up "$name" "$port" "$path" || fail=1
  done

  say ""
  if [ "$fail" = "0" ]; then
    say "  ${green}${bold}Everything is ready.${reset}"
  else
    say "  ${yellow}Some services did not start — see the log hints above (logs in $LOG_DIR).${reset}"
  fi
  say "  ${bold}Open:${reset}  ${bold}${URL}${reset}"
  say "  ${dim}Gallery ${URL}/gallery/  ·  Movies ${URL}/cinema/  ·  Find ${URL}/finder/${reset}"
  say "  ${dim}Stop: ./start.sh stop   ·   Check: ./start.sh status${reset}"
  say ""
  return "$fail"
}

status_all() {
  local svc name port path code pid
  say ""
  say "  ${bold}Movie Night — status${reset}"
  for svc in "Hub:$HUB_PORT:/" "Movies:$CINEMA_PORT:/api/library" "Find:$FINDER_PORT:/api/health"; do
    IFS=: read -r name port path <<< "$svc"
    code="$(http_code "$port" "$path")"
    pid="$(service_pids "$port" | head -1)"
    if [ "$code" = "200" ]; then
      say "  ${green}●${reset} $name  running on :$port  ${dim}(pid ${pid})${reset}"
    elif [ -n "$pid" ]; then
      say "  ${yellow}●${reset} $name  listening on :$port but not answering yet  ${dim}(pid ${pid})${reset}"
    else
      say "  ${red}○${reset} $name  stopped"
    fi
  done
  say ""
}

case "${1:-start}" in
  start)
    start_all
    ;;
  open)
    start_all
    code=$?
    if command -v open >/dev/null 2>&1; then
      open "$URL"
    elif command -v xdg-open >/dev/null 2>&1; then
      xdg-open "$URL" >/dev/null 2>&1 &
    fi
    exit "$code"
    ;;
  stop)
    say ""
    stop_all
    say ""
    ;;
  restart)
    say ""
    stop_all
    sleep 0.5
    start_all
    ;;
  status)
    status_all
    ;;
  -h|--help|help)
    usage
    ;;
  *)
    say "Unknown command: $1"
    usage
    exit 1
    ;;
esac
