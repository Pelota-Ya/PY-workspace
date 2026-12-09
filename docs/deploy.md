# Deploy gratis de Cancha Ya

Cómo publicar las cuatro apps en servicios gratuitos. Está pensado para los clubes piloto: cuando haya clientes que pagan, se pasa a los planes pagos (Vercel Hobby no permite uso comercial).

En los ejemplos, `tudominio.com.ar` es el dominio registrado. Reemplazalo por el real.

| Parte | Dónde | Dirección |
|---|---|---|
| Web del jugador (`cancha-ya-frontend`) | Vercel | `tudominio.com.ar` |
| Panel del club (`cancha-ya-dashboard`) | Vercel | `panel.tudominio.com.ar` |
| Backoffice (`cancha-ya-admin`) | Vercel | `admin.tudominio.com.ar` |
| API (`cancha-ya-api`) | Render (Docker, Virginia) | `api.tudominio.com.ar` |
| Base de datos | Supabase (US East, al lado de la API) | — |
| DNS y captcha | Cloudflare (DNS + Turnstile) | — |

**Todo tiene que colgar del mismo dominio.** La sesión del panel y del admin es una cookie que pone la API y que se queda en `api.`. Además, la API pone una cookie de aviso sin el token (`cy_panel` / `cy_admin`), que vale para todo `.tudominio.com.ar` (variable `COOKIE_DOMAIN`). Es la que miran el panel y el admin para saber si mandarte al login. Por eso las previews de Vercel (`*.vercel.app`) muestran las pantallas, pero no dejan iniciar sesión.

## Orden

Las apps de Next guardan la dirección de la API **al compilar** (`NEXT_PUBLIC_*`). Si cambia una variable, hay que volver a deployar. Por eso va primero la API.

1. Cloudflare: el dominio y Turnstile.
2. Supabase: la base.
3. Render: la API.
4. Vercel: las tres apps.
5. UptimeRobot: que la API no se duerma.
6. El primer usuario del admin.

Antes de empezar, `main` tiene que tener lo último: hacé el PR `develop` → `main` en los cuatro repos. Vercel y Render publican `main`.

## 1. Cloudflare

1. Agregá el dominio a Cloudflare y cambiá los servidores DNS en NIC Argentina por los que te da Cloudflare.
2. **Turnstile** → *Add widget*. En los dominios va `tudominio.com.ar` y el modo es *Managed*. Te da dos claves:
   - la **site key** (pública) es para el frontend: `NEXT_PUBLIC_TURNSTILE_SITE_KEY`;
   - la **secret key** es para la API: `TURNSTILE_SECRET_KEY`.

## 2. Supabase

1. Creá un proyecto nuevo en la región **East US (North Virginia)** y guardá la contraseña de la base en Bitwarden.
2. Andá a *Connect* → **Session pooler** y copiá esa URL. Render no tiene IPv6, así que la "Direct connection" no le anda.
3. Agregale `?sslmode=no-verify` al final de la URL. Así la conexión va cifrada. Sin ese agregado, la librería `pg` rechaza el certificado de Supabase, que no viene de una autoridad pública.
4. No corras nada a mano: las migraciones las corre la API cada vez que arranca.

## 3. Render (API)

*New* → *Web Service* → elegí el repo `CY-backend`, rama `main`, runtime **Docker**, plan **Free** y región **Virginia**. Usa el `Dockerfile` del repo: compila, corre las migraciones y recién ahí arranca. Si una migración falla, la API nueva no levanta y sigue andando la anterior.

- Variables de entorno:

  | Variable | Valor |
  |---|---|
  | `NODE_ENV` | `production` |
  | `DATABASE_URL` | la URL del pooler de Supabase con `?sslmode=no-verify` |
  | `JWT_SECRET` | generarla: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
  | `TOTP_ENCRYPTION_KEY` | generarla: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`. Si se pierde, todo el equipo vuelve a configurar el 2FA. |
  | `CORS_ORIGINS` | `https://tudominio.com.ar,https://panel.tudominio.com.ar,https://admin.tudominio.com.ar` |
  | `COOKIE_DOMAIN` | `.tudominio.com.ar` (con el punto adelante). Solo la usa la cookie de aviso; el token nunca sale de `api.` |
  | `TRUST_PROXY_HOPS` | `1` |
  | `TURNSTILE_SECRET_KEY` | la secret key real de Turnstile |
  | `TURNSTILE_ALLOWED_HOSTNAMES` | `tudominio.com.ar` |

  No hace falta `PORT`: Render lo pone solo y la API lo lee.

- *Health check path*: `/health`.
- *Settings* → *Custom domain*: `api.tudominio.com.ar`. En Cloudflare, el CNAME que te indique Render, **con la nube gris** (DNS only).
- Si falta una variable o tiene un valor de prueba, la API no arranca y en los logs dice cuál es. Es a propósito.

Guardá todos los secretos en Bitwarden; no van en ningún archivo del repo.

## 4. Vercel (las tres apps)

Para cada repo: *Add New* → *Project* → importás el repo y dejás todo en automático. Vercel detecta Next.js y toma Node 24 del `engines` del `package.json`.

| Proyecto | Repo | Variables |
|---|---|---|
| frontend | `CY-frontend` | `NEXT_PUBLIC_API_URL=https://api.tudominio.com.ar` · `NEXT_PUBLIC_TURNSTILE_SITE_KEY` = la site key real · `NEXT_PUBLIC_SUPPORT_WHATSAPP` (ej. `+5491123456789`) |
| panel | `CY-dashboard` | `NEXT_PUBLIC_API_URL=https://api.tudominio.com.ar` · `NEXT_PUBLIC_SUPPORT_WHATSAPP` |
| admin | `CY-admin` | `NEXT_PUBLIC_API_URL=https://api.tudominio.com.ar` · `NEXT_PUBLIC_SITE_URL=https://tudominio.com.ar` |

- Cargá las variables **antes** del primer deploy. Si te olvidaste alguna: la agregás y hacés *Redeploy*.
- El build de producción del frontend falla si falta la site key de Turnstile o si es la de prueba. Es a propósito.
- *Settings* → *Domains*: a cada proyecto su dominio de la tabla de arriba. En Cloudflare, los registros que pida Vercel, **con la nube gris**.

## 5. UptimeRobot

El plan gratis de Render apaga la API después de 15 minutos sin uso, y la primera visita tarda casi un minuto en despertarla. Para evitarlo, creá en UptimeRobot un monitor HTTP a `https://api.tudominio.com.ar/health` cada 5 minutos. De paso te avisa por mail si la API se cae.

## 6. Primer usuario del admin

La base de producción arranca vacía: **no se corre el seed**. Para crear el primer usuario del equipo, desde tu máquina:

```bash
cd cancha-ya-api
DATABASE_URL="<url del pooler de Supabase>" npm run admin:create -- tu@mail.com "Tu Nombre"
```

Te pide la contraseña sin mostrarla. El 2FA se configura al entrar por primera vez a `admin.tudominio.com.ar`. Los clubes se crean desde el admin.

## Comprobar que anda

- `https://api.tudominio.com.ar/health` → `{"status":"ok"}`.
- Entrás al panel, iniciás sesión y te deja adentro. Si te devuelve al login, revisá `COOKIE_DOMAIN`.
- Mirá las cookies en el navegador: `cy_session` tiene que figurar solo para `api.tudominio.com.ar`, nunca para `.tudominio.com.ar`.
- En la web de un club, reservás un turno y aparece en el panel.
- Si el navegador dice *CORS* en la consola, revisá `CORS_ORIGINS`: van las URLs exactas, con `https://` y sin barra final.
