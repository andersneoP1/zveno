#!/usr/bin/env bash
# Run in the extracted artifact directory on a dedicated Linux amd64 VPS.
set -euo pipefail
umask 077
release=$PWD
state="$HOME/zveno-deploy"
mkdir -p "$state"
exec 9>"$state/lock"
flock -n 9 || { echo "Another release is active" >&2; exit 1; }

compose() {
  docker compose -p zveno -f "$1" "${@:2}"
}
start() {
  compose "$1" up -d --no-build --pull never --wait --wait-timeout 90
}

compose "$release/compose.yaml" config --quiet
old=$(compose "$release/compose.yaml" ps -q web)
if [[ -n "$old" ]]; then
  docker image tag "$(docker inspect --format '{{.Image}}' "$old")" zveno-web:previous
  if [[ -f "$state/compose.yaml" ]]; then
    cp "$state/compose.yaml" "$state/previous.yaml"
  else
    cp "$release/compose.yaml" "$state/previous.yaml"
  fi
fi

expected=$(cut -d ' ' -f1 "$release/index.sha256")
[[ "$expected" =~ ^[0-9a-f]{64}$ ]]
docker image load -i "$release/image.tar"
if start "$release/compose.yaml" &&
   actual=$(curl --fail --silent --show-error --max-time 10 http://127.0.0.1:8091/ | sha256sum) &&
   [[ "${actual%% *}" == "$expected" ]]; then
  cp "$release/compose.yaml" "$state/compose.yaml"
  echo "Release verified"
else
  echo "Release failed" >&2
  if [[ -n "$old" ]]; then
    echo "Restoring the previous image and Compose configuration" >&2
    docker image tag zveno-web:previous zveno-web:local
    start "$state/previous.yaml"
  fi
  exit 1
fi
