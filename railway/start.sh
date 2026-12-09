#!/bin/sh
# Fetch the latest release from GitHub every 10 minutes into /srv/release.json, then serve the site.
# One request per 10 minutes from the server, instead of one per visitor (GitHub allows 60 an hour
# per network without signing in). A failed fetch keeps the previous file; with no file at all the
# page asks GitHub itself.
REPO="${RELEASES_REPO:-shivermare-art/classtrack}"

refresh() {
	if wget -q -T 20 -O /tmp/release.json "https://api.github.com/repos/$REPO/releases/latest" &&
		grep -q '"tag_name"' /tmp/release.json; then
		mv /tmp/release.json /srv/release.json
	fi
}

refresh
(while true; do sleep 600; refresh; done) &
exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile
