# Test machine for the zane-browser screenshot engine: the guest's Debian 13, system fonts, nothing else.
FROM --platform=linux/amd64 debian:trixie-slim
RUN apt-get update -qq && apt-get install -qq -y --no-install-recommends \
  ca-certificates curl procps fontconfig fonts-dejavu-core fonts-liberation fonts-noto-core fonts-noto-color-emoji fonts-noto-cjk >/dev/null
RUN useradd --system --create-home --uid 900 engine
