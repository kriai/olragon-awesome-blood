#!/bin/sh
# Holds the public SSE stream open for N seconds (default 330) and counts events.
# prod-env's acceptance: one event a second for more than 5 minutes, Content-Type text/event-stream.
set -u
URL=${1:-https://$(sed -n 's/.*"domain": *"\([^"]*\)".*/\1/p' "$(dirname "$0")/../../site.json")/events}
SECS=${2:-330}
OUT=$(mktemp)
curl -s -N -D "$OUT.h" -m "$SECS" "$URL" > "$OUT"
CT=$(grep -i '^content-type:' "$OUT.h" | tr -d '\r')
N=$(grep -c '^event: sample' "$OUT")
echo "$CT"
echo "sample events: $N in $SECS s"
rm -f "$OUT" "$OUT.h"
[ "$N" -ge $((SECS - 10)) ] && echo PASS || { echo FAIL; exit 1; }
