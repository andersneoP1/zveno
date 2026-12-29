# Звено

Одностраничный сайт команды по автоматизации малого бизнеса. Статический сайт без Node.js и базы данных. В продакшене системный Caddy принимает HTTPS и передаёт запросы на Nginx в Docker по адресу `127.0.0.1:8091`. См. [отчёт об аудите](SECURITY.md). Страница работает с обычного HTTP-сервера. Графика, шрифты Nunito и JetBrains Mono, GSAP и ScrollTrigger хранятся локально.

[![Проверка сборки](https://github.com/mptuserdmk/zveno/actions/workflows/site.yml/badge.svg)](https://github.com/mptuserdmk/zveno/actions/workflows/site.yml)

## GitHub Actions

[Пайплайн Site CI/CD](https://github.com/mptuserdmk/zveno/actions/workflows/site.yml) проверяет каждый push в `main` и каждый pull request в эту ветку. Он проверяет синтаксис JavaScript и Bash, конфигурации Docker, Nginx и Caddy, тестирует логику отката на имитации команд и запускает `tests/check_prod.py` на собранном контейнере. Для `main` архив проверенного образа Linux amd64 со сценарием выкладки хранится 7 дней в артефактах Actions. Участники с доступом к репозиторию могут скачать архив. Включайте только публичные данные.

**Выкладка выполняется только вручную.** Выберите [Actions → Site CI/CD → Run workflow](https://github.com/mptuserdmk/zveno/actions/workflows/site.yml), ветку `main` и отметьте «Выложить проверенную сборку main на VPS». При обычном push и при запуске без флажка SSH не используется. При ручном запуске workflow заново проверяет выбранную версию и передаёт на VPS именно проверенный в этом запуске образ. Публичный реестр не нужен.

### Однократная подготовка VPS для CI/CD

1. Заполните публичные контакты в `config.js` и отправьте изменение в `main`. Подготовьте DNS, актуальные Docker с Compose и системный Caddy по разделам 3, 4 и 6. Для CI/CD ручное копирование из раздела 5 не требуется. На сервере должны быть Bash, curl, tar, sha256sum и flock. Нужен отдельный пользователь SSH с доступом к Docker без интерактивного sudo. Доступ к Docker на обычном сервере даёт полномочия уровня root. Используйте отдельный ключ и ограничьте доступ к записи в репозиторий и изменению workflow.
2. Добавьте публичную часть ключа в `~/.ssh/authorized_keys` пользователя выкладки. Сверьте ключ самого сервера через доверенную консоль VPS. Для Ed25519 отпечаток покажет `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`. Используйте проверенную запись known_hosts. При смене ключа сервера заново проверьте отпечаток.
3. Откройте [Settings → Secrets and variables → Actions](https://github.com/mptuserdmk/zveno/settings/secrets/actions). Добавьте четыре секрета и при необходимости две переменные.

| Тип | Имя | Значение |
|---|---|---|
| Secret | `VPS_HOST` | Домен или IPv4 сервера без протокола и порта |
| Secret | `VPS_USER` | Имя пользователя SSH |
| Secret | `VPS_SSH_KEY` | Закрытая часть отдельного ключа для автоматизации с переносами строк, без пароля |
| Secret | `VPS_KNOWN_HOSTS` | Проверенная полная строка вида `example.com ssh-ed25519 …` или `[example.com]:2222 ssh-ed25519 …` для другого порта |
| Variable | `VPS_PORT` | По умолчанию 22 |
| Variable | `SITE_DOMAIN` | Публичный домен без https и пути для абсолютной ссылки на обложку в сборке. Без него останется относительный URL |

После первого запуска проверьте HTTPS и контакты по разделу 6. Пайплайн проверяет ответ Nginx на VPS через loopback. Он не меняет системный Caddy, DNS или настройки SSH. Конфигурация успешной выкладки хранится в `~/zveno-deploy/compose.yaml`. Имена проекта `zveno` и образов `zveno-web:local`, `zveno-web:previous` зарезервированы для этого сайта.

При обновлении с работающей версией скрипт восстанавливает предыдущий образ и конфигурацию при ошибке запуска или несовпадении содержимого главной страницы. При первом запуске без предыдущей версии отката нет. Во время замены контейнера возможен короткий перерыв. Для ручного возврата после успешного обновления по CI/CD используйте на VPS под пользователем выкладки

```bash
cd ~/zveno-deploy
test -f previous.yaml && docker image tag zveno-web:previous zveno-web:local && docker compose -p zveno -f previous.yaml up -d --no-build --pull never --force-recreate --wait && cp previous.yaml compose.yaml
```

Далее приведены команды для локальной работы и отдельный вариант установки без GitHub Actions.

## 1. Заполните контакты

Откройте `config.js` в папке проекта. Вставьте свои публичные контакты между кавычками.

```js
window.ZVENO = {
  telegram: "",
  email: ""
};
```

- В `telegram` впишите только имя пользователя, с `@` или без него. Полный URL не нужен. Не вставляйте токен бота.
- В `email` впишите адрес почты. Оставьте поле пустым, если не хотите показывать почту.
- Данные этого файла увидят посетители. Не храните здесь пароли и ключи.

Без ника Telegram откроется окно с черновиком, который можно скопировать. При заполненной почте в окне доступна и ссылка на письмо. После указания ника кнопки Telegram открывают чат с текстом. Для каждого бизнес-решения и демо предусмотрен свой текст. Сообщение отправляет сам посетитель.

## 2. Запустите сайт на Windows

Запустите Docker Desktop в режиме Linux-контейнеров. В PowerShell выполните

```powershell
Set-Location -LiteralPath "$HOME\Desktop\WebSite-Auto"
docker compose config --quiet
docker compose up -d --build --wait
docker compose ps
python tests/check_prod.py
```

[Открыть контейнер](http://127.0.0.1:8091/). Python 3.9+ нужен только для дополнительной проверки. Для остановки выполните `docker compose down`. После правок, включая `config.js`, повторите `docker compose up -d --build --wait`. Новые файлы сайта явно добавляйте в `.dockerignore` с префиксом `!`. Для новой папки также добавьте COPY в Dockerfile.

Для быстрой вёрстки без пересборки доступен `python -m http.server 8087 --bind 127.0.0.1` и [просмотр исходников](http://127.0.0.1:8087/). Этот режим открывает всю рабочую папку локально. Используйте его только на своём компьютере.

## 3. Подготовьте VPS и домен

Команды рассчитаны на Ubuntu 24.04 или Debian 12 с systemd, доступом по SSH и правами sudo. Для примеров нужен домен без префикса www. Замените `example.com` на него, а `user@203.0.113.10` на свой логин и IP сервера.

1. В панели DNS домена создайте A-запись с именем `@` и публичным IPv4 сервера. AAAA добавляйте только при наличии рабочего IPv6 на этом VPS. Проверьте, что старые записи не ведут на другой сервер.
2. В панели хостинга и сетевом экране VPS разрешите входящие подключения TCP 80 и 443. Сохраните доступ по SSH. Для автоматического получения сертификата домен должен быть доступен из интернета.
3. Проверьте DNS в PowerShell.

```powershell
Resolve-DnsName example.com -Type A
ssh user@203.0.113.10
```

В SSH на сервере проверьте, свободны ли порты.

```bash
sudo ss -ltnp '( sport = :80 or sport = :443 or sport = :8091 )'
```

Если порты обслуживает действующий Caddy, пропустите установку и добавьте отдельный блок для нового домена в существующий Caddyfile. Если их занимает другой веб-сервер, сначала согласуйте перенос его сайтов. Не останавливайте чужие службы вслепую.

Порт 8091 при первой установке должен быть свободен. Оставьте его закрытым для внешней сети. Требуется актуальный Docker Engine версии 28 и выше с Compose v2 или новее. Причина ограничения описана в [документации о публикации на localhost](https://docs.docker.com/engine/network/port-publishing/).

## 4. Установите Docker и Caddy

Если `sudo docker version` и `sudo docker compose version` уже работают и версии актуальны, пропустите установку Docker. На чистом VPS с Ubuntu 24.04 или Debian 12 выполните в SSH следующие команды. Для сервера с ранее установленными контейнерными пакетами проверьте совместимость по инструкции для [Ubuntu](https://docs.docker.com/engine/install/ubuntu/) или [Debian](https://docs.docker.com/engine/install/debian/).

```bash
. /etc/os-release
sudo apt update
sudo apt install -y ca-certificates curl
sudo install -d -m 0755 /etc/apt/keyrings
curl -fsSL "https://download.docker.com/linux/$ID/gpg" | sudo tee /etc/apt/keyrings/docker.asc >/dev/null
sudo chmod 0644 /etc/apt/keyrings/docker.asc
sudo tee /etc/apt/sources.list.d/docker.sources >/dev/null <<EOF
Types: deb
URIs: https://download.docker.com/linux/$ID
Suites: $VERSION_CODENAME
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
sudo docker version
sudo docker compose version
```

На новом VPS выполните в SSH следующие команды из [инструкции Caddy для Debian и Ubuntu](https://caddyserver.com/docs/install#debian-ubuntu-raspbian).

```bash
sudo apt update
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl gnupg nano
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg
sudo chmod o+r /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install -y caddy
sudo systemctl enable --now caddy
```

## 5. Загрузите сайт и запустите контейнер

В SSH создайте отдельный рабочий каталог. Папка должна принадлежать пользователю, который выполняет загрузку.

```bash
mkdir -p ~/zveno-upload
chmod 700 ~/zveno-upload
```

Во втором окне PowerShell на компьютере замените адрес сервера и логин. Файл `.dockerignore` тоже нужен на VPS.

```powershell
Set-Location -LiteralPath "$HOME\Desktop\WebSite-Auto"
scp -r .dockerignore Dockerfile compose.yaml deploy index.html config.js favicon.svg robots.txt css js assets user@203.0.113.10:zveno-upload/
```

Вернитесь в SSH. Впишите домен без https и косой черты. Команда sed обновляет обложку Open Graph только в серверной копии. Перед обновлением сохраните предыдущий рабочий образ. Выполняйте следующие команды по порядку, останавливаясь при ошибках.

```bash
cd ~/zveno-upload
DOMAIN=example.com
sed -i "s|content=\"assets/images/share.jpg\"|content=\"https://$DOMAIN/assets/images/share.jpg\"|" index.html
sudo docker compose config --quiet
if sudo docker image inspect zveno-web:local >/dev/null 2>&1; then
  sudo docker image tag zveno-web:local zveno-web:previous
fi
sudo docker compose build --pull --no-cache
sudo docker compose up -d --no-build --wait --wait-timeout 60
sudo docker compose ps
curl -fsSI http://127.0.0.1:8091/
```

Ожидаются статус `healthy` и HTTP 200. В случае ошибки проверьте `sudo docker compose logs --tail 80 web`. Образ содержит сайт целиком. Каталоги и сокет Docker внутрь контейнера не подключаются. Для сборки нужен доступ к Docker Hub и репозиториям Alpine.

## 6. Настройте Caddy и HTTPS

Сохраните предыдущую конфигурацию и откройте файл в редакторе.

```bash
sudo cp /etc/caddy/Caddyfile "/etc/caddy/Caddyfile.bak-$(date +%Y%m%d-%H%M%S)"
sudo nano /etc/caddy/Caddyfile
```

На новом VPS замените стандартную приветственную конфигурацию блоком из [deploy/Caddyfile](deploy/Caddyfile). Для домена с прежней раздачей файлов замените его старый блок. На сервере с другими сайтами сохраните их и добавьте этот блок отдельно. Впишите свой домен вместо `example.com`.

```caddyfile
example.com {
	encode zstd gzip
	header {
		Strict-Transport-Security "max-age=31536000"
		-Server
	}
	reverse_proxy 127.0.0.1:8091
}
```

Нажмите Ctrl+O, Enter, Ctrl+X. Проверьте файл и примените его только при успешной проверке.

```bash
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile && sudo systemctl reload caddy
sudo systemctl status caddy --no-pager
```

Caddy [получит сертификат, включит перенаправление HTTP на HTTPS и будет продлевать сертификат](https://caddyserver.com/docs/automatic-https). Проверьте результат после выпуска сертификата.

```bash
curl -I http://example.com/
curl -I https://example.com/
curl -I https://example.com/assets/images/share.jpg
```

Ожидается перенаправление на HTTPS для первого запроса и HTTP 200 для двух остальных. Если сертификат не выпущен, проверьте DNS, порты и журнал.

```bash
sudo journalctl -u caddy -n 80 --no-pager
```

Откройте сайт с телефона. Проверьте получателя, текст черновика и почту. Для проверки не нужно отправлять сообщение. Заголовок HSTS действует год для указанного домена. Оставляйте HTTPS включённым. При смене конфигурации проверяйте заголовки повторно.

## 7. Обновление и откат

Для обновления повторите шаг 5. При замене единственного контейнера возможен короткий перерыв. Предыдущий образ хранится под тегом `previous` до следующего обновления. Если новая версия не прошла проверку и тег существует, верните предыдущий образ в SSH.

```bash
cd ~/zveno-upload
sudo docker image tag zveno-web:previous zveno-web:local && sudo docker compose up -d --no-build --force-recreate --wait
curl -fsSI http://127.0.0.1:8091/
```

Откат образа возвращает и прежний `config.js`. Исходники на диске и системный Caddy при этом не меняются. Перед следующей сборкой исправьте файлы на диске. Для первой установки без предыдущего образа при ошибке оставьте прежнюю конфигурацию Caddy.

## Где менять содержимое

| Файл | Назначение |
|---|---|
| `config.js` | Telegram и почта |
| `index.html` | Тексты, порядок блоков, SEO |
| `css/style.css` | Цвета, размеры, сетка, адаптивность |
| `js/main.js` | Меню, выбор бизнес-решения, FAQ, черновики сообщений, контакты |
| `js/demos.js` | Логика четырёх интерактивных демо и генерация PNG |
| `css/demos.css` | Оформление блока демо и адаптация под телефон |
| `js/ribbon.js` | Геометрия стеклянной ленты, освещение WebGL 2, вращение и пауза |
| `assets/images/ribbon.webp` | Статичный кадр для режима уменьшенного движения и устройств без WebGL 2 |
| `js/animations.js` | Анимации с учётом prefers-reduced-motion |
| `assets/images/share.jpg` | Обложка для публикации ссылки |

## Как проверить демо

Откройте [раздел демо](http://127.0.0.1:8087/#demo). Все данные условные. Мини-версии работают в браузере, без подключения к CRM и отправки заявок. При переключении между примерами выбор сохраняется до перезагрузки страницы.

- **Онлайн-запись.** Добавьте вторую услугу, смените мастера и проверьте свободное время. После подтверждения можно отредактировать выбор.
- **Продажи в CRM.** Проведите заявку до оплаты. Сводка за неделю и месяц обновится. Кнопка «Начать заново» вернёт исходные данные.
- **Подбор тура.** Выберите тип отдыха, длительность и число гостей, затем соберите заявку.
- **Киоск на стенде.** Выберите интерес, суперсилу и цвет. Сохраните открытку в PNG. Изображение формируется на устройстве посетителя.
