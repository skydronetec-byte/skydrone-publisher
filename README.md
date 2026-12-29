# SkyDrone Tech — Servidor de publicación (Graph API de Meta)

Este servidor hace que la app publique **de verdad** en la Página de Facebook y en
Instagram de SkyDrone Tech. Guarda el **token** (secreto) y llama a la Graph API.

La app (web-app) solo le manda la **foto + el texto**; el servidor publica.

---

## Reparto de tareas

- **Claude (ya hecho):** el código del servidor (`server.js`) — publica en FB + IG.
- **Aarón (tú):** crear la "app de desarrollador" en Meta y conseguir el **token**
  y los **IDs**. Esto lleva tu login, por eso lo haces tú (Claude te guía paso a paso).
- **Después (juntos):** desplegar el servidor y conectar la app a su URL.

> Buena noticia: como publicamos **solo en tus propias cuentas**, **no** necesitas
> la "App Review" pública de Meta. Basta con operar la app en **modo desarrollo**
> y usar tu token de administrador.

---

## PASO 1 — Crear la app de Meta (una vez)

1. Entra a **https://developers.facebook.com/** con tu Facebook (el que administra
   la Página). Acepta registrarte como desarrollador si lo pide.
2. **My Apps → Create App.**
3. Tipo de app: **Business**. Nombre: `SkyDrone Publisher` (o el que quieras).
4. Vincúlala a tu **Business portfolio** de SkyDrone si te lo pide.

## PASO 2 — Agregar los productos

En el panel de la app:
1. **Add Product → Facebook Login for Business** (o "Facebook Login").
2. **Add Product → Instagram** (Instagram Graph API / Instagram con Facebook Login).

## PASO 3 — Conseguir el token y los IDs (Graph API Explorer)

1. Abre el **Graph API Explorer**:
   **https://developers.facebook.com/tools/explorer/**
2. Arriba a la derecha, en **Meta App**, elige tu app `SkyDrone Publisher`.
3. En **User or Page**, deja *User Token* por ahora. Dale a **Add Permissions** y
   marca estos permisos:
   - `pages_show_list`
   - `pages_read_engagement`
   - `pages_manage_posts`
   - `instagram_basic`
   - `instagram_content_publish`
   - `business_management`
4. Dale a **Generate Access Token** y **acepta** en la ventana de Facebook
   (elige la Página **SkyDrone Tech** y la cuenta de Instagram cuando pregunte).

### Conseguir el PAGE_ID y el token de la Página
5. En la barra de consulta escribe `me/accounts` y dale **Submit**.
   - Busca **SkyDrone Tech** en la respuesta: copia su **`id`** → ese es tu **PAGE_ID**,
     y su **`access_token`** → ese es el **token de la Página** (de corta duración, lo
     haremos de larga duración en el paso 6).

### Conseguir el IG_USER_ID
6. Consulta `PAGE_ID?fields=instagram_business_account` (pon tu PAGE_ID real).
   - El `instagram_business_account.id` que devuelve → ese es tu **IG_USER_ID**.

### Hacer el token de LARGA DURACIÓN (importante)
7. El token del paso 5 dura ~1-2 horas. Para que no se venza, cámbialo por uno de
   ~60 días. En el navegador (pon tus datos reales) abre esta URL:
   ```
   https://graph.facebook.com/v23.0/oauth/access_token?grant_type=fb_exchange_token&client_id=TU_APP_ID&client_secret=TU_APP_SECRET&fb_exchange_token=TU_TOKEN_CORTO
   ```
   - `TU_APP_ID` y `TU_APP_SECRET` están en el panel de la app → **Settings → Basic**.
   - La respuesta trae un `access_token` nuevo (de usuario, largo). Vuelve al Explorer,
     pégalo, y vuelve a pedir `me/accounts`: el `access_token` de la Página que salga
     ahora **también será de larga duración** → ese es tu **PAGE_ACCESS_TOKEN** final.

> Si algo de esto se te complica, dile a Claude y te acompaña pantalla por pantalla.

## PASO 4 — Configurar el servidor

1. Copia `.env.example` a `.env` y pega:
   - `PAGE_ID`, `IG_USER_ID`, `PAGE_ACCESS_TOKEN`.
   - `GRAPH_VERSION` = la versión más reciente (hoy ej. `v23.0`).
   - `PUBLIC_BASE_URL` lo llenas en el paso 5 (la URL donde quede el servidor).

## PASO 5 — Desplegar (elige una opción)

El servidor necesita una **URL pública** (para que Meta pueda leer las fotos).

- **Opción fácil (recomendada): Render.com** (plan gratis)
  1. Sube esta carpeta `server/` a un repo de GitHub.
  2. En Render: **New → Web Service**, conecta el repo.
  3. Build: `npm install` · Start: `npm start`.
  4. En **Environment**, agrega las variables del `.env`.
  5. Render te da una URL `https://....onrender.com` → ponla en `PUBLIC_BASE_URL`
     (variable de entorno) y vuelve a desplegar.

- **Opción local + túnel** (para probar desde tu PC):
  1. `npm install` y `npm start` (corre en el puerto 3000).
  2. Abre un túnel público: `npx localtunnel --port 3000` (o Cloudflare Tunnel / ngrok).
  3. Usa la URL del túnel como `PUBLIC_BASE_URL`.

### Probar que quedó bien
- Abre en el navegador `TU_URL/api/health` → debe decir `"configurado": true`.
- Abre `TU_URL/api/whoami` → debe mostrar tu Página e Instagram (confirma el token).

## PASO 6 — Conectar la app

Cuando el servidor esté arriba y `whoami` muestre bien tus cuentas, Claude cambia
el botón **"Publicar"** del prototipo para que, en vez de simular, le mande la foto
y el texto a `TU_URL/api/publish`. ¡Y a partir de ahí publica de verdad!

---

## Endpoints del servidor

- `GET  /api/health`  — estado y si está configurado.
- `GET  /api/whoami`  — a qué Página e Instagram apunta el token.
- `POST /api/publish` — body JSON `{ imagen, texto, facebook, instagram }`.
