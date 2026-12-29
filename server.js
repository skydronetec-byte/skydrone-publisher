// ============================================================================
// SkyDrone Tech — Servidor de publicación (Facebook Page + Instagram Business)
// ----------------------------------------------------------------------------
// Este pequeño servidor guarda el TOKEN de Meta (secreto) y hace las llamadas a
// la Graph API por nosotros. La app (web-app del teléfono) NO lleva el token:
// solo le manda a este servidor la foto + el texto, y el servidor publica.
//
// Por qué hace falta: Instagram (y la forma que usamos en Facebook) exigen que
// la foto esté en una URL PÚBLICA, porque Meta va a BUSCAR la imagen. Por eso el
// servidor también sirve las imágenes subidas en /uploads/.
//
// Configuración por variables de entorno (ver .env.example):
//   PAGE_ID            -> ID de la Página de Facebook
//   IG_USER_ID         -> ID de la cuenta de Instagram Business
//   PAGE_ACCESS_TOKEN  -> Token de la Página (de larga duración)
//   PUBLIC_BASE_URL    -> URL pública de ESTE servidor (ej. https://xxx.onrender.com)
//   GRAPH_VERSION      -> Versión de la Graph API (ej. v23.0)
//   PORT               -> Puerto (por defecto 3000)
// ============================================================================

import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const {
  PAGE_ID,
  IG_USER_ID,
  PAGE_ACCESS_TOKEN,
  GRAPH_VERSION = 'v23.0',
  PORT = 3000,
} = process.env;

// URL pública de ESTE servidor. En Render se detecta sola (RENDER_EXTERNAL_URL),
// así que normalmente no hay que configurarla a mano.
const PUBLIC_BASE_URL = process.env.PUBLIC_BASE_URL || process.env.RENDER_EXTERNAL_URL;

const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`;
const UPLOADS_DIR = path.join(__dirname, 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const app = express();
app.use(cors());                               // la app vive en otro origen
app.use(express.json({ limit: '25mb' }));      // fotos en base64 pueden pesar
app.use('/uploads', express.static(UPLOADS_DIR));

// --- utilidades -------------------------------------------------------------

function faltaConfig() {
  const faltan = [];
  if (!PAGE_ACCESS_TOKEN) faltan.push('PAGE_ACCESS_TOKEN');
  if (!PUBLIC_BASE_URL) faltan.push('PUBLIC_BASE_URL');
  return faltan;
}

// Guarda una imagen (data URL o base64) en /uploads y devuelve su URL pública.
function guardarImagen(imagen) {
  let b64 = imagen;
  const m = /^data:(image\/\w+);base64,(.+)$/s.exec(imagen);
  if (m) b64 = m[2];
  const buf = Buffer.from(b64, 'base64');
  if (!buf.length) throw new Error('Imagen vacía o inválida.');
  const nombre = `${Date.now()}-${crypto.randomUUID()}.jpg`;
  fs.writeFileSync(path.join(UPLOADS_DIR, nombre), buf);
  // Se borra sola a los 15 min (ya Meta la habrá leído).
  setTimeout(() => fs.promises.unlink(path.join(UPLOADS_DIR, nombre)).catch(() => {}), 15 * 60 * 1000);
  return `${PUBLIC_BASE_URL.replace(/\/$/, '')}/uploads/${nombre}`;
}

async function graph(url, params) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...params, access_token: PAGE_ACCESS_TOKEN }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    const e = data.error || {};
    throw new Error(`Meta (${res.status}): ${e.message || JSON.stringify(data)}`);
  }
  return data;
}

async function publicarFacebook(imageUrl, caption) {
  // POST /{page-id}/photos con la URL pública de la imagen + el texto.
  return graph(`${GRAPH}/${PAGE_ID}/photos`, { url: imageUrl, caption });
}

async function publicarInstagram(imageUrl, caption) {
  // 1) crear contenedor
  const cont = await graph(`${GRAPH}/${IG_USER_ID}/media`, { image_url: imageUrl, caption });
  // 2) esperar a que el contenedor esté FINISHED
  for (let i = 0; i < 20; i++) {
    const r = await fetch(`${GRAPH}/${cont.id}?fields=status_code&access_token=${encodeURIComponent(PAGE_ACCESS_TOKEN)}`);
    const s = await r.json().catch(() => ({}));
    if (s.status_code === 'FINISHED') break;
    if (s.status_code === 'ERROR') throw new Error('Instagram no pudo procesar la imagen (contenedor en ERROR).');
    await new Promise((ok) => setTimeout(ok, 2000));
  }
  // 3) publicar
  return graph(`${GRAPH}/${IG_USER_ID}/media_publish`, { creation_id: cont.id });
}

// --- rutas ------------------------------------------------------------------

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, configurado: faltaConfig().length === 0, faltan: faltaConfig(), graph: GRAPH_VERSION });
});

// Verifica el token: dice a qué Página e Instagram apunta. Útil al configurar.
app.get('/api/whoami', async (_req, res) => {
  try {
    if (faltaConfig().length) return res.status(400).json({ error: 'Falta config', faltan: faltaConfig() });
    const out = {};
    if (PAGE_ID) {
      const r = await fetch(`${GRAPH}/${PAGE_ID}?fields=name,username&access_token=${encodeURIComponent(PAGE_ACCESS_TOKEN)}`);
      out.facebook = await r.json();
    }
    if (IG_USER_ID) {
      const r = await fetch(`${GRAPH}/${IG_USER_ID}?fields=username,name&access_token=${encodeURIComponent(PAGE_ACCESS_TOKEN)}`);
      out.instagram = await r.json();
    }
    res.json(out);
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
});

// Publicar. Body JSON: { imagen, texto, facebook, instagram }
//   imagen   -> data URL o base64 de la foto (ya con marca de agua)
//   texto    -> el texto del anuncio
//   facebook -> true/false
//   instagram-> true/false
app.post('/api/publish', async (req, res) => {
  try {
    const faltan = faltaConfig();
    if (faltan.length) return res.status(400).json({ error: 'Servidor sin configurar', faltan });

    const { imagen, texto = '', facebook = true, instagram = true } = req.body || {};
    if (!imagen) return res.status(400).json({ error: 'Falta la imagen.' });

    const imageUrl = guardarImagen(imagen);
    const resultado = {};

    if (facebook) {
      if (!PAGE_ID) resultado.facebook = { error: 'Falta PAGE_ID' };
      else resultado.facebook = await publicarFacebook(imageUrl, texto).catch((e) => ({ error: String(e.message || e) }));
    }
    if (instagram) {
      if (!IG_USER_ID) resultado.instagram = { error: 'Falta IG_USER_ID' };
      else resultado.instagram = await publicarInstagram(imageUrl, texto).catch((e) => ({ error: String(e.message || e) }));
    }

    const huboError = Object.values(resultado).some((r) => r && r.error);
    res.status(huboError ? 207 : 200).json({ ok: !huboError, imageUrl, resultado });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
});

// Página de inicio simple (para comprobar desde el navegador que el servidor está vivo)
app.get('/', (req, res) => {
  const faltan = faltaConfig();
  const ok = faltan.length === 0;
  res.type('html').send(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>SkyDrone — Servidor de publicación</title>
<body style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:40px auto;padding:0 18px;color:#1a2b3b">
<h1 style="margin:0 0 6px">🚁 SkyDrone Tech</h1>
<p style="color:#5a6b7b;margin:0 0 20px">Servidor de publicación — Facebook + Instagram</p>
<div style="background:${ok ? '#E7F7F0' : '#FFF7E6'};border:1px solid ${ok ? '#A8E6C9' : '#FFE2A8'};border-radius:12px;padding:14px 16px">
<b>${ok ? '✅ Servidor configurado y listo' : '⏳ Servidor en línea — falta configurar'}</b>
${ok ? '' : `<div style="margin-top:6px;color:#8A5A00;font-size:14px">Falta: ${faltan.join(', ')}</div>`}
</div>
<p style="color:#8aa8bb;font-size:13px;margin-top:20px">Esto es el «cerebro» que publica por ti. No necesitas abrir esta página; tu app la usa sola.</p>
</body>`);
});

app.listen(PORT, () => {
  console.log(`SkyDrone publisher escuchando en :${PORT} (Graph ${GRAPH_VERSION})`);
  const faltan = faltaConfig();
  if (faltan.length) console.log(`⚠  Falta configurar: ${faltan.join(', ')} (ver README.md)`);
});
