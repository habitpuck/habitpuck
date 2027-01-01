#!/usr/bin/env bash
# Pulls, builds and restarts HabitPuck on the Docker host. Safe to run by hand or from cron.
#   scripts/update.sh          only if there is something new
#   scripts/update.sh --force  build and restart anyway
set -euo pipefail
cd "$(dirname "$0")/.."

lock="${TMPDIR:-/tmp}/habitpuck-update.lock"
exec 9>"$lock"
flock -n 9 || { echo "Another update is running."; exit 0; }

before=$(git rev-parse HEAD)
git pull --ff-only --quiet
after=$(git rev-parse HEAD)
deployed=$(cat .git/habitpuck-deployed 2>/dev/null || true)
if [ "$after" = "$deployed" ] && [ "${1:-}" != "--force" ]; then exit 0; fi
echo "Updating from ${deployed:-nothing} to $after (was at $before)"

docker compose build          # if this fails, the old container keeps running
docker compose up -d
for _ in $(seq 30); do
  if docker compose exec -T habitpuck wget -qO- http://127.0.0.1:8080/healthz >/dev/null 2>&1; then
    echo "$after" > .git/habitpuck-deployed
    echo "HabitPuck is up."
    exit 0
  fi
  sleep 1
done
echo "HabitPuck did not become healthy. See: docker compose logs habitpuck" >&2
exit 1
