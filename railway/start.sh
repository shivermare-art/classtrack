#!/bin/sh
# Keep /srv/release.json (latest version and file sizes) up to date, then serve the site.
# The file is copied from the GitHub Pages site, which rewrites it after every release; GitHub's API
# is asked only if that copy fails, because it allows 60 requests an hour per network without
# signing in and Railway shares its outgoing addresses between projects. A failed refresh keeps the
# previous file; with no file at all the page asks GitHub itself, and the refresh is retried every
# 30 seconds instead of every 10 minutes.
REPO="${RELEASES_REPO:-shivermare-art/classtrack}"
RELEASE_JSON_URL="${RELEASE_JSON_URL:-https://shivermare-art.github.io/classtrack/release.json}"
API_URL="https://api.github.com/repos/$REPO/releases/latest"

fetch() {
	if ! wget -q -T 20 -O /tmp/release.json "$1"; then
		echo "release.json: could not fetch $1" >&2
		return 1
	fi
	if ! grep -q '"tag_name"' /tmp/release.json; then
		echo "release.json: no tag_name in the answer from $1" >&2
		return 1
	fi
	mv /tmp/release.json /srv/release.json
}

refresh() {
	fetch "$RELEASE_JSON_URL" || fetch "$API_URL" ||
		echo "release.json: refresh failed, keeping the previous file if there is one" >&2
}

refresh
(while true; do
	if [ -f /srv/release.json ]; then sleep 600; else sleep 30; fi
	refresh
done) &
exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile
