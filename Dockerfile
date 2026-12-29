FROM nginx:stable-alpine-slim@sha256:2192246648c6f5e77d39051cc572201eca0eb006a4bad0347eeab4768415b682

# Pull signed fixes from this Alpine release even when the pinned base lags.
RUN apk --no-cache upgrade && \
    apk add --no-cache 'busybox>=1.37.0-r35' 'zlib>=1.4-r0'

COPY --chmod=0644 deploy/nginx.conf /etc/nginx/nginx.conf
WORKDIR /srv/site
COPY --chmod=0644 index.html config.js favicon.svg robots.txt ./
COPY css/ ./css/
COPY js/ ./js/
COPY assets/ ./assets/

USER 101:101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=4s --start-period=5s --retries=3 \
    CMD ["wget", "-q", "-T", "3", "-O", "/dev/null", "http://127.0.0.1:8080/"]

ENTRYPOINT ["nginx"]
CMD ["-g", "daemon off;"]
