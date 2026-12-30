#!/usr/bin/env bash
set -euo pipefail

# Wait for the whole function before doing anything when piped into Bash.
install_daymark() {
  dest="${HOME:?}/Daymark"
  if [[ -e "$dest" || -L "$dest" ]]; then
    printf 'Daymark: %s already exists. Nothing changed.\n' "$dest" >&2
    exit 1
  fi

  work=$(mktemp -d "$HOME/.daymark.XXXXXXXX")
  trap 'rm -rf "$work"' EXIT
  mkdir "$work/Daymark"
  curl -qfsSL --proto '=https' --max-time 120 \
    https://github.com/cosminfuica/daymark/archive/refs/heads/main.tar.gz |
    tar -xz -C "$work/Daymark" --strip-components=1 \
      daymark-main/{index.html,styles.css,app.js,catalog.js,icons.js,model.js,service-order.js,quick-actions.js,storage.js,assets,daymark,host}

  # Publish only a complete download, without replacing a concurrent install.
  mv -n "$work/Daymark" "$HOME/"
  if [[ -d "$work/Daymark" ]]; then
    printf 'Daymark: %s already exists. Nothing changed.\n' "$dest" >&2
    exit 1
  fi
  printf 'Installed Daymark. Open %s/index.html in your browser.\n' "$dest"
}

install_daymark
