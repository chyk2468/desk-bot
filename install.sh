#!/bin/sh
# Installs Desk Bot on a Mac or Linux for you only; no sudo needed. Run it again to update: your data stays.
#   curl -fsSL https://raw.githubusercontent.com/chyk2468/desk-bot/main/install.sh | sh
# Stop it starting by itself:  sh install.sh --remove
set -eu
mac="$HOME/Library/LaunchAgents/desk-bot.plist"; unit="$HOME/.config/systemd/user/desk-bot.service"
if [ "${1:-}" = --remove ]; then
  if [ "$(uname)" = Darwin ]; then launchctl unload "$mac" 2>/dev/null || true; rm -f "$mac"
  else systemctl --user disable --now desk-bot 2>/dev/null || true; rm -f "$unit"; fi
  echo 'Auto-start removed. Delete the desk-bot folder to remove everything.'; exit
fi
node=$(command -v node || true)
[ -n "$node" ] && [ "$("$node" -p 'process.versions.node.split(".")[0]')" -ge 22 ] || { echo 'Desk Bot needs Node.js 22 or newer. Get it from https://nodejs.org, then run this again.' >&2; exit 1; }
# Started from a downloaded copy: use that folder. Started from the internet: download to your home folder.
if [ -f "$(dirname "$0")/server.js" ] && [ "$(basename "$0")" = install.sh ]; then dir=$(cd "$(dirname "$0")" && pwd)
else
  # The newest release, or the main branch while there is none.
  tag=$(curl -fsSL https://api.github.com/repos/chyk2468/desk-bot/releases/latest 2>/dev/null | sed -n 's/^ *"tag_name": *"\(v[A-Za-z0-9._-]*\)".*/\1/p' || true)
  ref=heads/main; [ -z "$tag" ] || ref="tags/$tag"
  dir="$HOME/desk-bot"; mkdir -p "$dir"; echo "Downloading Desk Bot (${ref#*/})..."
  curl -fsSL "https://github.com/chyk2468/desk-bot/archive/refs/$ref.tar.gz" | tar -xz -C "$dir" --strip-components 1
fi
# The bot writes its port on its first start. An older copy has a PIN and no port file: that one is on 4747.
page() {
  i=0; while [ $i -lt 10 ] && [ ! -f "$dir/data/port" ] && [ ! -f "$dir/data/pin.json" ]; do sleep 1; i=$((i + 1)); done
  port=$(head -n 1 "$dir/data/port" 2>/dev/null | tr -d ' \r' || true); case "$port" in ''|*[!0-9]*) port=4747;; esac
  echo "http://127.0.0.1:$port/app.html"
}
if [ "$(uname)" = Darwin ]; then
  mkdir -p "$(dirname "$mac")"
  cat > "$mac" <<END
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>desk-bot</string>
<key>ProgramArguments</key><array><string>$node</string><string>server.js</string></array>
<key>WorkingDirectory</key><string>$dir</string>
<key>EnvironmentVariables</key><dict><key>PATH</key><string>$PATH</string></dict>
<key>RunAtLoad</key><true/><key>KeepAlive</key><true/>
</dict></plist>
END
  launchctl unload "$mac" 2>/dev/null || true; launchctl load "$mac"; sleep 2; open "$(page)"
elif command -v systemctl >/dev/null && systemctl --user show-environment >/dev/null 2>&1; then
  mkdir -p "$(dirname "$unit")"
  printf '[Unit]\nDescription=Desk Bot\n[Service]\nWorkingDirectory=%s\nExecStart="%s" server.js\nEnvironment="PATH=%s"\nRestart=always\nRestartSec=5\n[Install]\nWantedBy=default.target\n' "$dir" "$node" "$PATH" > "$unit"
  systemctl --user daemon-reload; systemctl --user enable desk-bot; systemctl --user restart desk-bot
else echo "This system has no user services, so start it yourself: cd \"$dir\" && npm start"; exit; fi
echo "Done. Open $(page) on this laptop; it shows how to connect your phone."
