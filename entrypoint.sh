#!/bin/sh
set -e
mkdir -p /config/cache
[ -f /config/config.json ] || cp /app/config.json /config/config.json
chown -R "$PUID:$PGID" /config
# Docker makes a missing folder for deleted photos as root. Only the folder itself changes its owner.
if [ -d /deleted ] && ! setpriv --reuid="$PUID" --regid="$PGID" --clear-groups test -w /deleted; then
  chown "$PUID:$PGID" /deleted 2>/dev/null || true
fi
exec setpriv --reuid="$PUID" --regid="$PGID" --clear-groups \
  python /app/server.py --sources /sources --videos /videos --deleted /deleted --host 0.0.0.0 --port 8080 \
  --config /config/config.json --cache /config/cache
