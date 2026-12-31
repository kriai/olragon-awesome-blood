# The screenshot engine, our media binary and the harness in one image, so it runs on any Docker host.
FROM oven/bun:1-slim AS bun
FROM awesome-blood-engine-check
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
COPY engine/ /srv/engine/
COPY engine-start.sh /srv/engine/start
COPY engine-probe.ts engine-inside.sh /srv/
COPY awesome-blood-media /srv/
COPY test/ /srv/test/
RUN chmod 755 /srv/engine/start /srv/engine-inside.sh
USER engine
