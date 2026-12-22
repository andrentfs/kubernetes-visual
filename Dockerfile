# Kubernetes Visual — imagem para rodar o site localmente.
# O site é estático e não tem etapa de build: a imagem só serve os arquivos com nginx.
FROM nginx:1.29-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html robots.txt sitemap.xml /usr/share/nginx/html/
COPY assets /usr/share/nginx/html/assets
COPY css /usr/share/nginx/html/css
COPY js /usr/share/nginx/html/js
COPY data /usr/share/nginx/html/data
COPY i18n /usr/share/nginx/html/i18n
COPY licao /usr/share/nginx/html/licao
COPY incidente /usr/share/nginx/html/incidente
COPY en /usr/share/nginx/html/en
RUN sed -i '/^user[[:space:]]/d; s|^pid[[:space:]].*;|pid /tmp/nginx.pid;|' /etc/nginx/nginx.conf \
    && sed -i 's/listen 80;/listen 8080;/' /etc/nginx/conf.d/default.conf \
    && chown -R nginx:nginx /var/cache/nginx
USER nginx
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1
