# A guest-like container with systemd, to try engine-check.sh's own logic on a Mac. Not a proof of memory or cage.
FROM awesome-blood-engine-check
RUN apt-get update -qq && apt-get install -qq -y --no-install-recommends systemd systemd-sysv dbus >/dev/null
CMD ["/sbin/init"]
