#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
sandbox=$(mktemp -d "${TMPDIR:-/tmp}/daymark test.XXXXXXXX")
trap 'rm -rf "$sandbox"' EXIT
export HOME="$sandbox"

# Supply a GitHub-shaped archive without network access.
curl() {
  git archive --format=tar.gz --prefix=daymark-main/ HEAD
  return "${download_status:-0}"
}
export -f curl

# A failed transfer must not publish files, even if tar can read them.
if download_status=18 bash < install.sh; then exit 1; fi
[[ ! -e "$HOME/Daymark" ]]

bash < install.sh
cmp index.html "$HOME/Daymark/index.html"
cmp service-order.js "$HOME/Daymark/service-order.js"
diff -r assets "$HOME/Daymark/assets"
[[ -x "$HOME/Daymark/daymark" && -f "$HOME/Daymark/host/command.cjs" ]]

printf 'local changes\n' > "$HOME/Daymark/index.html"
if bash < install.sh; then exit 1; fi
[[ $(<"$HOME/Daymark/index.html") == 'local changes' ]]
[[ ! -d "$HOME/Daymark/Daymark" ]]
