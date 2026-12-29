#!/usr/bin/env bash
# Exercise the release script without contacting Docker, SSH or a real service.
set -euo pipefail
script="$(cd "$(dirname "$0")/.." && pwd)/deploy/release.sh"
sandbox=$(mktemp -d)
export HOME="$sandbox"
cd "$sandbox"
trap 'rm -f -- compose.yaml index.sha256 trace zveno-deploy/{compose.yaml,previous.yaml,lock}; rmdir zveno-deploy; cd /; rmdir "$sandbox"' EXIT
printf 'site' | sha256sum > index.sha256
printf 'first' > compose.yaml

flock() { return 0; }
curl() {
  printf '%s' "$BODY"
}
docker() {
  printf '%s\n' "$*" >> trace
  case " $* " in
    *" ps -q web "*) if [[ -f zveno-deploy/compose.yaml ]]; then echo old-container; fi ;;
    *" inspect "*) echo old-image ;;
    *" image load "*) echo "Loaded test image" ;;
    *" up -d "*) if [[ "$MODE" == unhealthy && "$*" != *"previous.yaml"* ]]; then return 1; fi ;;
  esac
}
export -f flock curl docker
BODY=site MODE=ok bash "$script"
grep -qx first zveno-deploy/compose.yaml
if grep -q previous trace; then exit 1; fi

printf 'second' > compose.yaml
for mode in unhealthy wrong-page; do
  : > trace
  if BODY=unexpected MODE="$mode" bash "$script"; then exit 1; fi
  grep -qx 'image tag old-image zveno-web:previous' trace
  grep -qx 'image tag zveno-web:previous zveno-web:local' trace
  grep -q 'previous.yaml up -d' trace
  grep -qx first zveno-deploy/compose.yaml
done
BODY=site MODE=ok bash "$script"
grep -qx first zveno-deploy/previous.yaml
grep -qx second zveno-deploy/compose.yaml
echo "OK: first release, two rollback paths and update"
