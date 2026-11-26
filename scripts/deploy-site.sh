#!/bin/sh
# Deploy site/ and the published bundles to the Pixelcity VPS.
set -eu

host=${PIXELCITY_HOST:-root@pixelcity.dev}
remote=${PIXELCITY_SITE_ROOT:-/opt/pixelcity-rig-site}
here=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)

if [ ! -d "$here/site/rig/downloads" ]; then
    echo "Missing site/rig/downloads. Stage the bundles first (docs/RELEASING.md)." >&2
    exit 1
fi

printf 'Deploying %s to %s:%s\n' "$here/site" "$host" "$remote"

tar -C "$here/site" -czf - . |
    ssh "$host" "mkdir -p '$remote/html' && tar -xzf - -C '$remote/html'"

scp -q "$here/site/nginx.conf" "$here/site/compose.yaml" "$host:$remote/"

ssh "$host" "cd '$remote' && docker compose up -d && docker ps --filter name=pixelcity-rig-site --format '{{.Names}}\t{{.Status}}'"

printf 'Done. Verify: https://lab.pixelcity.dev/rig/\n'
