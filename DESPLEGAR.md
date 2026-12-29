# 🌐 Cómo poner el servidor en internet (desplegar)

Esto es lo que hace que tu app publique **sola** en Facebook e Instagram.
Es **gratis** y **no necesita tarjeta**. Usaremos **Render** (un servicio que
mantiene el servidor prendido en internet por ti).

> 💡 La mayoría de estos pasos los hacemos **juntos** cuando llegue el momento.
> Esta guía es para que sepas el panorama. El **token** (la llave secreta de
> Meta) lo pegas **tú** en Render; yo nunca lo toco.

---

## Lo que vas a necesitar
- Una cuenta **gratis** en **GitHub** (github.com) — para guardar el código.
- Una cuenta **gratis** en **Render** (render.com) — para prender el servidor.
- Tus 3 datos de Meta (los sacamos en el otro paso, con el token):
  - `PAGE_ID` — el ID de tu Página de Facebook
  - `IG_USER_ID` — el ID de tu Instagram
  - `PAGE_ACCESS_TOKEN` — el token (la llave) — **secreto**

---

## Pasos

### 1) Subir el código a GitHub
Guardamos la carpeta `server/` en un repositorio de GitHub.
👉 *Esto lo hacemos juntos; yo preparo los comandos.*

### 2) Crear el servicio en Render
1. Entra a **render.com** y crea tu cuenta (puedes usar tu GitHub o tu correo).
2. Dale a **New → Web Service** (o **New → Blueprint** si te sale).
3. Conecta tu repositorio de GitHub (el del paso 1).
4. Render leerá el archivo `render.yaml` y se configura casi solo:
   - Build: `npm install`
   - Start: `node server.js`
   - Plan: **Free**

### 3) Poner tus datos de Meta (variables)
En Render, pestaña **Environment**, agrega estas 3 (con tus valores):
- `PAGE_ID`
- `IG_USER_ID`
- `PAGE_ACCESS_TOKEN`  ← **este es el secreto; lo pegas tú**

*(La `PUBLIC_BASE_URL` no hace falta: Render la detecta sola.)*

### 4) Desplegar
Dale a **Create / Deploy**. En 1–2 minutos te dará una dirección como:
```
https://skydrone-publicar.onrender.com
```

### 5) Comprobar que está vivo
Abre esa dirección en el navegador. Debe mostrar:
> 🚁 SkyDrone Tech — Servidor de publicación
> ✅ Servidor configurado y listo

### 6) Conectar la app
Abre el archivo `prototipo/index.html` y pega esa dirección en:
```js
const SERVIDOR_URL = "https://skydrone-publicar.onrender.com";
```
👉 *Esto también lo hago yo.* Desde ese momento, el botón **"Publicar ahora"**
de tu app publica **de verdad** en Facebook e Instagram. 🎉

---

## Notas honestas
- **Plan gratis de Render:** el servidor "se duerme" si nadie lo usa un rato.
  La primera publicación del día puede tardar ~30–60 segundos en despertar.
  Es normal y no cuesta nada.
- El token de Meta dura ~60 días; cuando caduque, se renueva (te aviso cómo).
- Las fotos se guardan solo unos minutos en el servidor y se borran solas.
