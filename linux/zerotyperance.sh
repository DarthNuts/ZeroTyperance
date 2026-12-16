#!/bin/sh
# zerotyperance.sh - the start program of the Linux package of ZeroTyperance.
#   zerotyperance.sh [--port N] [--rom FILE]
# Run by hand: the same as launch.mjs (serves the game and opens the default browser; Ctrl+C stops it).
# Under RecompLauncher (RECOMPLAUNCHER_DATA is set): starts the game server without a browser, opens a Chrome /
# Chromium / Edge / Brave app window (native or Flatpak) with a browser profile of its own in that folder, and
# closing the window ends the program and the server. With no such browser the default browser opens the page and
# the server runs until RecompLauncher stops the game.
# Environment: ZT_BROWSER = a browser command to use instead of the search (tests).
HERE=$(cd "$(dirname "$0")" && pwd -P) || exit 1
NODE="$HERE/node/bin/node"
[ -x "$NODE" ] || chmod +x "$NODE" 2>/dev/null
"$NODE" --version >/dev/null 2>&1 || { echo "zerotyperance: $NODE does not run on this system" >&2; exit 1; }

if [ -z "${RECOMPLAUNCHER_DATA:-}" ]; then
  exec "$NODE" "$HERE/launch.mjs" "$@"
fi

PORT=8802
prev=
for a in "$@"; do
  [ "$prev" = "--port" ] && PORT=$a
  prev=$a
done
URL="http://localhost:$PORT/"
DATA=$RECOMPLAUNCHER_DATA
PROFILE="$DATA/browser"
CACHE="$DATA/cache/browser"
LOG="$DATA/zerotyperance.log"
VERSION=$(cat "$HERE/VERSION")
mkdir -p "$PROFILE" "$CACHE" || exit 1
# the log of the last runs: appended, started afresh past 1 MB
if [ -f "$LOG" ] && [ "$(wc -c <"$LOG")" -gt 1000000 ]; then : >"$LOG"; fi
echo "--- $(date '+%Y-%m-%d %H:%M:%S') ZeroTyperance $VERSION" >>"$LOG"

say() { echo "[zerotyperance] $*" >>"$LOG"; echo "[zerotyperance] $*" >&2; }

SERVER=
BROWSER=
stop() {
  [ -n "$BROWSER" ] && kill "$BROWSER" 2>/dev/null
  if [ -n "$SERVER" ] && kill "$SERVER" 2>/dev/null; then wait "$SERVER" 2>/dev/null; fi
}
trap 'stop' EXIT
trap 'exit 0' INT TERM HUP

# ours: this version of ZeroTyperance answers on the port (its version.json, as launch.mjs probes it; 1.5 s at most)
ours() {
  "$NODE" -e 'fetch(process.argv[1] + "version.json", { signal: AbortSignal.timeout(1500) }).then((r) => r.json())
    .then((j) => process.exit(j.name === "ZeroTyperance" && String(j.version) === process.argv[2] ? 0 : 1), () => process.exit(1))' \
    "$URL" "$VERSION" 2>/dev/null
}
if ours; then
  say "ZeroTyperance $VERSION already runs on port $PORT: opening its page"
else
  # launch.mjs refuses a port held by another program or another version, with the reason in the log
  say "starting the game server on port $PORT"
  "$NODE" "$HERE/launch.mjs" --no-open "$@" >>"$LOG" 2>&1 &
  SERVER=$!
  deadline=$(( $(date +%s) + 30 ))
  until ours; do
    if ! kill -0 "$SERVER" 2>/dev/null; then
      wait "$SERVER"; rc=$?
      SERVER=
      if [ "$rc" -eq 0 ] && ours; then say "ZeroTyperance $VERSION already runs on port $PORT: opening its page"; break; fi
      say "the game server stopped (exit $rc); see $LOG"
      exit 1
    fi
    [ "$(date +%s)" -ge "$deadline" ] && { say "the game server did not answer on $URL"; exit 1; }
    sleep 0.2
  done
fi

# a profile lock left by a killed browser (RecompLauncher's Close Game kills the process group): remove it when no
# browser runs with this profile, or Chrome may refuse the profile and return at once
# (one exact argument of any process: grep -z reads /proc/PID/cmdline per NUL-separated argument, -F -x match it whole,
# so no character of the path is a pattern; the glob is expanded before grep starts, so grep never sees itself)
in_use() { grep -qszxF -- "--user-data-dir=$PROFILE" /proc/[0-9]*/cmdline; }
if [ -d /proc/self ] && ! in_use; then
  rm -f "$PROFILE/SingletonLock" "$PROFILE/SingletonSocket" "$PROFILE/SingletonCookie"
fi

# the browser, as "kind name": native = a command, flatpak = an application id
find_browser() {
  if [ -n "${ZT_BROWSER:-}" ]; then echo "native $ZT_BROWSER"; return 0; fi
  for b in google-chrome-stable google-chrome chromium chromium-browser microsoft-edge-stable microsoft-edge brave-browser brave; do
    if command -v "$b" >/dev/null 2>&1; then echo "native $b"; return 0; fi
  done
  if command -v flatpak >/dev/null 2>&1; then
    for id in com.google.Chrome org.chromium.Chromium com.microsoft.Edge com.brave.Browser io.github.ungoogled_software.ungoogled_chromium; do
      if flatpak info "$id" >/dev/null 2>&1; then echo "flatpak $id"; return 0; fi
    done
  fi
  return 1
}

if ! found=$(find_browser); then
  say "no Chrome, Chromium, Edge or Brave: opening $URL in the default browser; the game runs until it is stopped"
  xdg-open "$URL" >>"$LOG" 2>&1 || say "open $URL in your browser"
  [ -n "$SERVER" ] && wait "$SERVER"
  exit 0
fi
kind=${found%% *}
name=${found#* }
say "opening $URL in $kind $name"
t0=$(date +%s)
if [ "$kind" = "flatpak" ]; then
  # the profile lives in RecompLauncher's data folder: give this run of the Flatpak browser that folder.
  # /run/udev (read only): Chromium finds game pads through udev; without it a Flatpak browser sees none, even
  # with the devices (Steam Deck: the Steam virtual pad is /dev/input/js0 + eventN, its udev record is not)
  flatpak run --filesystem="$DATA" --filesystem=/run/udev:ro "$name" --app="$URL" --user-data-dir="$PROFILE" --disk-cache-dir="$CACHE" \
    --no-first-run --no-default-browser-check --disable-background-mode >>"$LOG" 2>&1 &
else
  "$name" --app="$URL" --user-data-dir="$PROFILE" --disk-cache-dir="$CACHE" \
    --no-first-run --no-default-browser-check --disable-background-mode >>"$LOG" 2>&1 &
fi
BROWSER=$!
wait "$BROWSER"
BROWSER=
if [ $(( $(date +%s) - t0 )) -lt 3 ]; then
  # gone at once: it failed or handed the page to a running copy; keep the server until the game is stopped
  say "the browser returned at once; the game runs until it is stopped"
  [ -n "$SERVER" ] && wait "$SERVER"
  exit 0
fi
say "the window was closed"
exit 0
