# The Linux x86_64 build machine: Debian 13 (the server's glibc), Clang and the pinned Blood release.
FROM --platform=linux/amd64 debian:trixie-slim
RUN apt-get update -qq && apt-get install -qq -y --no-install-recommends ca-certificates clang curl git libc6-dev lld >/dev/null
RUN curl -fsSL -o /tmp/blood.tar.gz https://github.com/anomalyco/blood/releases/download/v0.0.26/blood-0.0.26-linux-x86_64.tar.gz \
 && echo "48d8559540831112ae35d5699db990eec5176566eee8e3ac29505fd34e62c1e6  /tmp/blood.tar.gz" | sha256sum -c - \
 && mkdir /opt/blood && tar -xzf /tmp/blood.tar.gz -C /opt/blood && rm /tmp/blood.tar.gz
ENV PATH=/opt/blood:$PATH
