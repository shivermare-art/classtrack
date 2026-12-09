# The download website on Railway: Caddy serves the static files, and railway/start.sh keeps
# release.json (latest version and file sizes, read by assets/js/release.js) up to date.
FROM caddy:2.8.4-alpine
COPY railway/Caddyfile /etc/caddy/Caddyfile
COPY railway/start.sh /start.sh
COPY index.html /srv/
COPY connect /srv/connect
COPY assets /srv/assets
CMD ["/bin/sh", "/start.sh"]
