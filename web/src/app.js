/* Srijan Web — fully client-side demo: AI model (Transformers.js), forensics,
   perceptual-hash registry and digitally signed QR certificates (WebCrypto). */
const MODELS = ["amrita-detectly/detect-ai-image-v1", "onnx-community/ai-image-detection-ONNX"];
const TJS_URL = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3";
const LS = "srijan_web_v1";
// Shared registry (Firebase Realtime Database, free tier). Paste your web app config here; null = browser-only mode.
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDNEUTgMp__-1MBUbBtHnPNBnvilYFoRSI",
  authDomain: "srijan-805ce.firebaseapp.com",
  databaseURL: "https://srijan-805ce-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "srijan-805ce",
  storageBucket: "srijan-805ce.firebasestorage.app",
  messagingSenderId: "948794740601",
  appId: "1:948794740601:web:befccede3b7287f87329a8",
};
const FB_VER = "10.12.2";
let remote = null; // { put(path, val), push(path, val), bump(path), getAll(), listen(cb) }
async function initRemote() {
  if (!FIREBASE_CONFIG) return null;
  try {
    const appM = await import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app.js`);
    const d = await import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-database.js`);
    const rdb = d.getDatabase(appM.initializeApp(FIREBASE_CONFIG));
    const r = (p) => d.ref(rdb, "srijan/" + p);
    return {
      put: (p, v) => d.set(r(p), v),
      push: (p, v) => d.push(r(p), v),
      bump: (p) => d.set(r(p), d.increment(1)),
      getAll: async () => (await d.get(r(""))).val() || {},
      listen: (cb) => d.onValue(r(""), (snap) => cb(snap.val() || {})),
    };
  } catch (e) { console.warn("Shared registry unavailable, using this browser only:", e); return null; }
}
function mergeRemote(data) {
  db.artisans = Object.values(data.artisans || {}).sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
  db.products = Object.values(data.products || {}).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  db.certs = data.certs || {};
  db.products = db.products.filter((p) => p && p.cert_id && db.certs[p.cert_id] && p.image);
  db.checks = Object.values(data.checks || {});
  db.reports = Object.values(data.reports || {}).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  for (const p of db.products) p.scans = (data.scans || {})[p.cert_id] || 0;
}
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nowIso = () => new Date().toISOString().replace(/\.\d+Z$/, "Z");
const newId = (p) => p + "-" + Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();

// ---------------- storage ----------------
let db;
function loadDb() { try { return JSON.parse(localStorage.getItem(LS)); } catch { return null; } }
function saveDb() {
  try { localStorage.setItem(LS, JSON.stringify(db)); }
  catch { alert("Browser storage is full. Click 'Reset demo' to clear old data."); }
}

// ---------------- encoding helpers ----------------
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const utf8b64u = (str) => b64u(new TextEncoder().encode(str));
const unutf8b64u = (s) => new TextDecoder().decode(unb64u(s));
const canonical = (o) => JSON.stringify(Object.keys(o).sort().reduce((a, k) => ((a[k] = o[k]), a), {}));
async function sha256hex(buf) {
  const h = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, "0")).join("");
}

// ---------------- signing (Ed25519, falls back to ECDSA P-256) ----------------
const ALG = {
  Ed25519: { gen: { name: "Ed25519" }, imp: { name: "Ed25519" }, sign: { name: "Ed25519" } },
  ES256: { gen: { name: "ECDSA", namedCurve: "P-256" }, imp: { name: "ECDSA", namedCurve: "P-256" }, sign: { name: "ECDSA", hash: "SHA-256" } },
};
let signKey = null;
async function ensureKey() {
  if (signKey) return signKey;
  if (db.key) {
    const a = ALG[db.key.alg];
    signKey = { alg: db.key.alg, priv: await crypto.subtle.importKey("jwk", db.key.jwk, a.imp, false, ["sign"]), pub: db.key.pub };
    return signKey;
  }
  let alg = "Ed25519", kp;
  try { kp = await crypto.subtle.generateKey(ALG.Ed25519.gen, true, ["sign", "verify"]); }
  catch { alg = "ES256"; kp = await crypto.subtle.generateKey(ALG.ES256.gen, true, ["sign", "verify"]); }
  const jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
  const pub = b64u(await crypto.subtle.exportKey("raw", kp.publicKey));
  db.key = { alg, jwk, pub };
  saveDb();
  signKey = { alg, priv: kp.privateKey, pub };
  return signKey;
}
async function signPayload(payload) {
  const k = await ensureKey();
  const sig = await crypto.subtle.sign(ALG[k.alg].sign, k.priv, new TextEncoder().encode(canonical(payload)));
  return { sig: b64u(sig), pub: k.pub, alg: k.alg };
}
async function verifyPayload(payload, sig, pub, alg) {
  try {
    const a = ALG[alg];
    const key = await crypto.subtle.importKey("raw", unb64u(pub), a.imp, false, ["verify"]);
    return await crypto.subtle.verify(a.sign, key, unb64u(sig), new TextEncoder().encode(canonical(payload)));
  } catch { return false; }
}

// ---------------- images ----------------
function blobToImage(blob) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(blob), img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error("Could not read this image"));
    img.src = url;
  });
}
function imageToDataUrl(img, max = 800) {
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.82);
}
// Perceptual hash (same method as Python imagehash.phash: 32x32 grey, DCT, 8x8 low freq vs median)
function phash(img) {
  const N = 32;
  // shrink in halving steps with smoothing (like PIL's antialiasing) so small crops/resizes keep the same hash
  let src = img, w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  while (w / 2 >= N * 2 || h / 2 >= N * 2) {
    const t = document.createElement("canvas"); t.width = Math.max(N * 2, Math.round(w / 2)); t.height = Math.max(N * 2, Math.round(h / 2));
    const tc = t.getContext("2d"); tc.imageSmoothingEnabled = true; tc.imageSmoothingQuality = "high";
    tc.drawImage(src, 0, 0, t.width, t.height); src = t; w = t.width; h = t.height;
  }
  const c = document.createElement("canvas"); c.width = N; c.height = N;
  const ctx = c.getContext("2d"); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, N, N);
  const d = ctx.getImageData(0, 0, N, N).data, g = [];
  for (let y = 0; y < N; y++) { g.push([]); for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; g[y].push(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]); } }
  const dct1 = (v) => v.map((_, k) => v.reduce((s, x, n) => s + x * Math.cos((Math.PI * (2 * n + 1) * k) / (2 * N)), 0));
  const rows = g.map(dct1);
  const cols = []; for (let x = 0; x < N; x++) cols.push(dct1(rows.map((r) => r[x])));
  const low = []; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) low.push(cols[x][y]);
  const med = [...low].sort((a, b) => a - b); const m = (med[31] + med[32]) / 2;
  let hex = ""; for (let i = 0; i < 64; i += 4) hex += ((low[i] > m) << 3 | (low[i + 1] > m) << 2 | (low[i + 2] > m) << 1 | (low[i + 3] > m)).toString(16);
  return hex;
}
function hamming(a, b) { let d = 0; for (let i = 0; i < a.length; i++) { let x = parseInt(a[i], 16) ^ parseInt(b[i], 16); while (x) { d += x & 1; x >>= 1; } } return d; }

// ---------------- layer 1: AI model (runs in browser) ----------------
let clf = null, clfErr = null, clfLoading = null, clfModel = null;
async function getClassifier(onProgress) {
  if (clf || clfErr) return clf;
  if (!clfLoading) clfLoading = (async () => {
    let T;
    try { T = await import(TJS_URL); T.env.allowLocalModels = false; }
    catch (e) { clfErr = "Could not load the AI library: " + e.message; return; }
    for (const m of MODELS) {
      try { clf = await T.pipeline("image-classification", m, { dtype: "q8", progress_callback: onProgress }); clfModel = m; clfErr = null; return; }
      catch (e) { clfErr = "Could not load AI model: " + e.message; }
    }
  })();
  await clfLoading;
  return clf;
}
const AI_WORDS = ["artificial", "ai", "fake", "generated", "synthetic"];
async function modelLayer(blob, onProgress) {
  const pipe = await getClassifier(onProgress);
  if (!pipe) return { available: false, ai_probability: null, note: clfErr || "AI model not loaded" };
  const url = URL.createObjectURL(blob);
  try {
    const preds = await pipe(url, { top_k: 5 });
    let ai = 0, real = null;
    for (const p of preds) {
      const l = p.label.toLowerCase();
      if (AI_WORDS.some((w) => l === w || l.split(/[_\s-]/).includes(w) || l.startsWith(w))) ai = Math.max(ai, p.score);
      else real = Math.max(real ?? 0, p.score);
    }
    if (ai === 0 && real !== null) ai = 1 - real;
    return { available: true, ai_probability: Math.round(ai * 10000) / 10000, model: clfModel };
  } finally { URL.revokeObjectURL(url); }
}

// ---------------- layer 2: file forensics ----------------
const GENERATOR_MARKERS = ["stable diffusion", "midjourney", "dall-e", "dall·e", "dalle", "firefly", "imagen", "novelai", "comfyui", "automatic1111", "invokeai", "leonardo", "ideogram", "flux", "gemini", "chatgpt", "openai", "sdxl", "made with ai", "trainedalgorithmicmedia", "compositewithtrainedalgorithmicmedia"];
const EDITING_MARKERS = ["photoshop", "gimp", "canva", "lightroom", "picsart", "snapseed"];
function pngTextChunks(u8) {
  const out = [];
  if (u8.length < 8 || u8[0] !== 0x89 || u8[1] !== 0x50) return out;
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let p = 8;
  while (p + 8 <= u8.length) {
    const len = dv.getUint32(p), type = String.fromCharCode(...u8.subarray(p + 4, p + 8));
    if (type === "tEXt" || type === "iTXt" || type === "zTXt") {
      const data = u8.subarray(p + 8, p + 8 + len); const z = data.indexOf(0);
      out.push({ key: new TextDecoder("latin1").decode(data.subarray(0, z)), text: new TextDecoder().decode(data.subarray(z + 1)) });
    }
    if (type === "IEND") break;
    p += 12 + len;
  }
  return out;
}
function jpegCamera(u8) {
  try {
    if (u8[0] !== 0xff || u8[1] !== 0xd8) return null;
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let p = 2;
    while (p + 4 < u8.length) {
      if (u8[p] !== 0xff) return null;
      const marker = u8[p + 1], len = dv.getUint16(p + 2);
      if (marker === 0xe1 && String.fromCharCode(...u8.subarray(p + 4, p + 8)) === "Exif") {
        const t = p + 10, le = dv.getUint16(t) === 0x4949;
        const g16 = (o) => dv.getUint16(t + o, le), g32 = (o) => dv.getUint32(t + o, le);
        const ifd = g32(4), n = g16(ifd), tags = {};
        for (let i = 0; i < n; i++) {
          const e = ifd + 2 + i * 12, tag = g16(e), type = g16(e + 2), cnt = g32(e + 4);
          if ((tag === 0x010f || tag === 0x0110 || tag === 0x0131) && type === 2) {
            const off = cnt > 4 ? g32(e + 8) : e + 8;
            tags[tag] = new TextDecoder("latin1").decode(u8.subarray(t + off, t + off + cnt)).replace(/\0.*$/, "").trim();
          }
        }
        return { make: tags[0x010f] || "", model: tags[0x0110] || "", software: tags[0x0131] || "" };
      }
      if (marker === 0xda) return null;
      p += 2 + len;
    }
  } catch { /* ignore malformed EXIF */ }
  return null;
}
function forensicLayer(u8) {
  const ai = new Set(), findings = [];
  const chunks = pngTextChunks(u8);
  for (const c of chunks) if (["parameters", "prompt", "workflow", "negative_prompt"].includes(c.key.toLowerCase())) ai.add(`generation settings found in '${c.key}' field`);
  const cam = jpegCamera(u8);
  const camera = cam && (cam.make || cam.model) ? `${cam.make} ${cam.model}`.trim() : null;
  if (camera) findings.push(`camera metadata present: ${camera}`);
  const head = new TextDecoder("latin1").decode(u8.subarray(0, 400000)).toLowerCase();
  const text = (chunks.map((c) => c.key + "=" + c.text).join(" ") + " " + (cam?.software || "")).toLowerCase() + " " + head;
  if (head.includes("c2pa") || head.includes("jumbf")) findings.push("content-credentials (C2PA) manifest present");
  for (const m of GENERATOR_MARKERS) if (text.includes(m)) ai.add(`AI-generator marker: '${m}'`);
  const edited = EDITING_MARKERS.filter((m) => text.includes(m));
  if (edited.length) findings.push("edited with: " + edited.join(", "));
  return { ai_markers: [...ai].sort(), camera, findings, no_metadata: !camera && chunks.length === 0 };
}

// ---------------- layer 3: registry ----------------
function registryLayer(hash, claimed) {
  let best = null;
  for (const p of db.products) { const d = hamming(hash, p.phash); if (!best || d < best.d) best = { d, p }; }
  if (!best || best.d > 10) return { match: false };
  const a = db.artisans.find((x) => x.id === best.p.artisan_id);
  return { match: true, distance: best.d, product_id: best.p.id, product_title: best.p.title, artisan_id: best.p.artisan_id,
    artisan_name: a?.name, certificate_id: best.p.cert_id, seller_is_owner: !!claimed && claimed === best.p.artisan_id };
}

async function analyze(blob, claimed, onProgress) {
  const u8 = new Uint8Array(await blob.arrayBuffer());
  const img = await blobToImage(blob);
  const hash = phash(img), sha = await sha256hex(u8);
  const model = await modelLayer(blob, onProgress);
  const forensics = forensicLayer(u8);
  const registry = registryLayer(hash, claimed);
  const reasons = [];
  let score = 35;
  if (model.available) { score = model.ai_probability * 100; reasons.push(`AI model: ${(model.ai_probability * 100).toFixed(0)}% likely AI-generated`); }
  if (forensics.ai_markers.length) { score = Math.max(score, 92); reasons.push(...forensics.ai_markers); }
  if (forensics.camera && !forensics.ai_markers.length) { score = Math.max(0, score - 15); reasons.push(`taken on a real camera (${forensics.camera})`); }
  let verdict = score < 40 ? "GENUINE_PHOTO" : score < 70 ? "SUSPICIOUS" : "AI_GENERATED";
  if (registry.match) {
    if (registry.seller_is_owner) { verdict = "VERIFIED_ARTISAN"; score = Math.min(score, 5); reasons.unshift(`matches certified product '${registry.product_title}'`); }
    else { verdict = "STOLEN_PHOTO"; score = Math.max(score, 85); reasons.unshift(`photo belongs to certified artisan ${registry.artisan_name || registry.artisan_id} ('${registry.product_title}') but is being used by another seller`); }
  } else if (!model.available && !forensics.ai_markers.length && !forensics.camera) reasons.push("no strong signal either way; ask the seller for a Srijan certificate");
  return { verdict, risk_score: Math.round(score * 10) / 10, reasons, layers: { model, forensics, registry }, fingerprint: { sha256: sha, phash: hash }, img };
}

// ---------------- certificates ----------------
function certLink(c) {
  const token = utf8b64u(JSON.stringify({ p: c.payload, s: c.sig, k: c.pub, a: c.alg }));
  return location.origin + location.pathname + "#v=" + token;
}
function qrDataUrl(text, cell = 4) {
  const q = qrcode(0, "L"); q.addData(text); q.make();
  return q.createDataURL(cell, 2);
}
// ---------------- Srijan Trust Score ----------------
const TRUST_MAX = [25, 30, 20, 25];
function computeTrust(artisan, fields, check, evidenceCount) {
  const identity = (artisan.name && artisan.craft ? 10 : 0) + (artisan.village || artisan.district ? 5 : 0) + ((artisan.bio || "").length >= 10 ? 5 : 0) + (artisan.phone ? 5 : 0);
  const evidence = Math.min(3, evidenceCount) * 10;
  const proc = (fields.process || "").trim().length;
  const details = (fields.materials ? 5 : 0) + (proc >= 20 ? 10 : proc > 0 ? 5 : 0) + (Number(fields.days) > 0 ? 5 : 0);
  const screen = check.verdict === "VERIFIED_ARTISAN" ? 25 : Math.max(0, Math.round(25 * (1 - (check.risk_score || 0) / 100)));
  const parts = [identity, evidence, details, screen].map((v, k) => Math.min(v, TRUST_MAX[k]));
  return { total: parts.reduce((a, b) => a + b, 0), parts };
}
const trustLevel = (n) => (n >= 80 ? ["high", t("trust_high")] : n >= 60 ? ["med", t("trust_med")] : ["low", t("trust_low")]);
function trustBlock(score, parts) {
  const [lvl, label] = trustLevel(score);
  const names = [t("t_identity"), t("t_evidence"), t("t_details"), t("t_screen")];
  return `<div class="trust ${lvl}"><div class="tscore"><b>${score}</b><span>/100</span></div>
    <div class="tbody"><h3>${t("trust_title")} · ${esc(label)}</h3>
    ${parts.map((v, k) => `<div class="tbar"><span>${esc(names[k])}</span><i><u style="width:${Math.round((100 * v) / TRUST_MAX[k])}%"></u></i><em>${v}/${TRUST_MAX[k]}</em></div>`).join("")}
    <p class="tnote">${t("trust_note")}</p></div></div>`;
}
async function screenEvidence(files, finalHash) {
  const out = [];
  for (const [stage, f] of files) {
    if (!f) continue;
    try {
      const u8 = new Uint8Array(await f.arrayBuffer()), img = await blobToImage(f);
      const ok = hamming(phash(img), finalHash) > 6 && !forensicLayer(u8).ai_markers.length;
      out.push({ stage, ok, image: imageToDataUrl(img, 480) });
    } catch { /* unreadable image: skip */ }
  }
  return out;
}

async function issueCertificate(artisan, fields, blob, check, evidence = []) {
  const pid = newId("PRD"), cid = newId("SRJ");
  const goodEv = evidence.filter((e) => e.ok);
  const trust = computeTrust(artisan, fields, check, goodEv.length);
  const payload = {
    cert: cid, product: pid, title: fields.title, artisan: artisan.id, artisan_name: artisan.name,
    craft: fields.craft || artisan.craft, origin: [artisan.village, artisan.district, artisan.state].filter(Boolean).join(", "),
    materials: fields.materials || "", days: Number(fields.days) || 0, process: (fields.process || "").slice(0, 160),
    img_phash: check.fingerprint.phash, img_sha256: check.fingerprint.sha256.slice(0, 32), issued: nowIso(),
    trust: trust.total, tb: trust.parts, ev: goodEv.length,
  };
  const s = await signPayload(payload);
  const product = { id: pid, artisan_id: artisan.id, title: fields.title, craft: payload.craft, materials: payload.materials,
    making_process: fields.process || "", days_to_make: payload.days, price_inr: Number(fields.price) || 0,
    image: imageToDataUrl(check.img), phash: check.fingerprint.phash, cert_id: cid, created_at: payload.issued, scans: 0,
    trust: trust.total, evidence: goodEv.map((e) => ({ stage: e.stage, image: e.image })) };
  const cert = { id: cid, payload, sig: s.sig, pub: s.pub, alg: s.alg };
  db.products.unshift(product);
  db.certs[cid] = cert;
  saveDb();
  if (remote) { await remote.put("certs/" + cid, cert); await remote.put("products/" + pid, product); }
  return { product, cert };
}

// ---------------- demo samples (drawn in the browser) ----------------
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function drawMotif(seed, base, accent, w = 900, h = 700) {
  const r = rng(seed), c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d");
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  x.fillStyle = accent; for (let y = 0; y < h; y += 70) x.fillRect(0, y, w, 12);
  for (let i = 0; i < 18; i++) {
    const cx = 60 + r() * (w - 120), cy = 60 + r() * (h - 120), rad = 25 + r() * 30;
    x.fillStyle = "#146e5a";
    for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 6; x.beginPath(); x.arc(cx + rad * Math.cos(a), cy + rad * Math.sin(a), 8, 0, 7); x.fill(); }
    x.strokeStyle = accent; x.lineWidth = 4; x.beginPath(); x.arc(cx, cy, rad / 2, 0, 7); x.stroke();
  }
  const id = x.getImageData(0, 0, w, h);
  for (let i = 0; i < id.data.length; i += 4) { const n = (r() - 0.5) * 24; id.data[i] += n; id.data[i + 1] += n; id.data[i + 2] += n; }
  x.putImageData(id, 0, 0);
  return c;
}
const toBlob = (canvas, type, q) => new Promise((res) => canvas.toBlob(res, type, q));
function demoEvidence() {
  const mk = (draw) => { const c = document.createElement("canvas"); c.width = 480; c.height = 360; const x = c.getContext("2d"); draw(x); return c.toDataURL("image/jpeg", 0.8); };
  const raw = mk((x) => { const r = rng(3); x.fillStyle = "#f3e6cf"; x.fillRect(0, 0, 480, 360);
    ["#78143c", "#e6aa28", "#146e5a", "#5b21b6"].forEach((col, k) => { x.strokeStyle = col; x.lineWidth = 3; for (let i = 0; i < 40; i++) { x.beginPath(); const y = 40 + k * 80 + r() * 40; x.moveTo(20, y); x.bezierCurveTo(160, y - 30 + r() * 60, 320, y - 30 + r() * 60, 460, y + r() * 20 - 10); x.stroke(); } }); });
  const wip = mk((x) => { const g = genuineCanvas(); x.drawImage(g, 0, 0, 900, 350, 0, 0, 480, 187); x.fillStyle = "#e9dcc4"; x.fillRect(0, 187, 480, 173);
    x.strokeStyle = "#c9b48c"; x.lineWidth = 2; for (let i = 0; i < 480; i += 6) { x.beginPath(); x.moveTo(i, 187); x.lineTo(i, 360); x.stroke(); } });
  const fin = mk((x) => { const g = genuineCanvas(); x.drawImage(g, 300, 250, 240, 180, 0, 0, 480, 360); });
  return [{ stage: "raw", ok: true, image: raw }, { stage: "wip", ok: true, image: wip }, { stage: "fin", ok: true, image: fin }];
}
let _genuine = null;
function genuineCanvas() { return _genuine || (_genuine = drawMotif(7, "#78143c", "#e6aa28")); }
async function sampleStolen() {
  const src = genuineCanvas(), c = document.createElement("canvas"); c.width = 620; c.height = 478;
  c.getContext("2d").drawImage(src, 14, 14, 872, 672, 0, 0, 620, 478);
  return new File([await toBlob(c, "image/jpeg", 0.7)], "stolen_listing.jpg", { type: "image/jpeg" });
}
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xffffffff; for (const b of u8) c = CRC_T[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
async function sampleAI() {
  const png = new Uint8Array(await (await toBlob(drawMotif(11, "#281e6e", "#fac85a"), "image/png")).arrayBuffer());
  const text = new TextEncoder().encode("parameters\0handmade paithani silk saree, peacock motif, product photo\nSteps: 30, Sampler: DPM++ 2M, Model: sdxl_base_1.0");
  const type = new TextEncoder().encode("tEXt"), chunk = new Uint8Array(12 + text.length), dv = new DataView(chunk.buffer);
  dv.setUint32(0, text.length); chunk.set(type, 4); chunk.set(text, 8);
  const body = new Uint8Array(4 + text.length); body.set(type); body.set(text, 4); dv.setUint32(8 + text.length, crc32(body));
  const iend = png.length - 12, out = new Uint8Array(png.length + chunk.length);
  out.set(png.subarray(0, iend)); out.set(chunk, iend); out.set(png.subarray(iend), iend + chunk.length);
  return new File([out], "ai_listing.png", { type: "image/png" });
}

async function seedDemo() {
  const key = db?.key;
  db = { v: 1, artisans: [], products: [], certs: {}, checks: [], reports: [], key };
  await ensureKey();
  const sunita = { id: newId("ART"), name: "Sunita Pawar", craft: "Paithani weaving", village: "Yeola", district: "Nashik", state: "Maharashtra",
    bio: "Third-generation Paithani weaver; 22 years at the handloom.", language: "mr-IN", created_at: nowIso() };
  const ramesh = { id: newId("ART"), name: "Ramesh Bhoir", craft: "Warli painting", village: "Dahanu", district: "Palghar", state: "Maharashtra",
    bio: "Warli artist painting with rice paste on cow-dung-coated cloth.", language: "mr-IN", created_at: nowIso() };
  db.artisans.push(ramesh, sunita);
  if (remote) { await remote.put("artisans/" + ramesh.id, ramesh); await remote.put("artisans/" + sunita.id, sunita); }
  const blob = await toBlob(genuineCanvas(), "image/jpeg", 0.92);
  const u8 = new Uint8Array(await blob.arrayBuffer()), img = await blobToImage(blob);
  const check = { fingerprint: { phash: phash(img), sha256: await sha256hex(u8) }, img };
  check.verdict = "VERIFIED_ARTISAN"; check.risk_score = 5;
  await issueCertificate(sunita, { title: "Silk Paithani saree — peacock motif", materials: "Pure silk, real zari", days: 45, price: 32000,
    process: "Hand-dyed silk, tapestry-woven on a pit loom; motifs interlocked by hand." }, blob, check, demoEvidence());
  saveDb();
}

// ---------------- UI ----------------
const VERDICTS = {
  VERIFIED_ARTISAN: ["v-ok", "✅ Verified artisan product"], GENUINE_PHOTO: ["v-ok", "🟢 Looks like a genuine photo"],
  SUSPICIOUS: ["v-warn", "🟡 Suspicious — ask for a certificate"], AI_GENERATED: ["v-bad", "🔴 Likely AI-generated"], STOLEN_PHOTO: ["v-bad", "🔴 Stolen artisan photo"],
};
function renderVerdict(r) {
  const cls = (VERDICTS[r.verdict] || ["v-warn"])[0], title = t("v_" + r.verdict), L = r.layers;
  const model = L.model.available ? `${(L.model.ai_probability * 100).toFixed(0)}% AI probability` : esc(L.model.note || "offline");
  const reg = L.registry.match ? `Matches <b>${esc(L.registry.product_title)}</b> by ${esc(L.registry.artisan_name)}` + (L.registry.certificate_id && db.certs[L.registry.certificate_id] ? ` · <a href="${esc(certLink(db.certs[L.registry.certificate_id]))}" target="_blank">certificate</a>` : "") : "No match in registry";
  const fz = [...L.forensics.ai_markers, ...L.forensics.findings].map(esc).join("<br>") || (L.forensics.no_metadata ? "No metadata (often stripped by marketplaces)" : "Nothing notable");
  return `<div class="verdict ${cls}"><h3>${title}</h3><div>${t("risk")}: <b>${r.risk_score}</b>/100</div>
    <div class="meter"><i style="width:${r.risk_score}%"></i></div>
    <ul class="reasons">${r.reasons.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
    <div class="layers"><div class="layer"><b>${t("l_model")}</b>${model}</div><div class="layer"><b>${t("l_forensics")}</b>${fz}</div><div class="layer"><b>${t("l_registry")}</b>${reg}</div></div></div>`;
}
function progressHandler(el) {
  const files = {};
  return (p) => {
    if (p.status === "progress" && p.total) { files[p.file] = [p.loaded, p.total]; const [l, t] = Object.values(files).reduce((a, [x, y]) => [a[0] + x, a[1] + y], [0, 0]);
      el.textContent = `Downloading the AI model (first time only, about 160 MB): ${Math.round((100 * l) / t)}%`; }
    if (p.status === "ready") el.textContent = "AI model ready.";
  };
}
function picker(dropSel, fileSel) {
  const drop = $(dropSel), input = $(fileSel); let file = null;
  const show = (f) => { file = f; drop.classList.add("has"); drop.innerHTML = `<img src="${URL.createObjectURL(f)}" alt="preview"><div style="margin-top:8px">${esc(f.name)}</div>`; };
  drop.addEventListener("click", () => input.click());
  input.addEventListener("change", () => input.files[0] && show(input.files[0]));
  drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("has"); });
  drop.addEventListener("drop", (e) => { e.preventDefault(); e.dataTransfer.files[0] && show(e.dataTransfer.files[0]); });
  return { get: () => file, set: show };
}
function stats() {
  const tiles = [[db.artisans.length, t("stat_artisans")], [db.products.length, t("stat_certs")],
    [db.products.reduce((s, p) => s + (p.scans || 0), 0), t("stat_scans")], [db.checks.filter((c) => c === "AI_GENERATED" || c === "STOLEN_PHOTO").length, t("stat_flagged")],
    [(db.reports || []).length, t("stat_reports")]];
  const icons = ["👩‍🎨", "📜", "📱", "🚫", "🚩"];
  $("#stats").innerHTML = tiles.map(([n, l], i) => `<div class="stat"><div class="ico">${icons[i]}</div><b data-n="${n}">0</b><span>${l}</span></div>`).join("");
  document.querySelectorAll("#stats b").forEach((el) => {
    const target = +el.dataset.n, t0 = performance.now();
    const step = (t) => { const k = Math.min(1, (t - t0) / 700); el.textContent = Math.round(target * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
function renderDash() {
  stats();
  const rows = db.products.filter((p) => db.certs[p.cert_id]);
  $("#products").innerHTML = rows.length ? rows.map((p) => {
    const a = db.artisans.find((x) => x.id === p.artisan_id), link = certLink(db.certs[p.cert_id]);
    return `<tr><td><img src="${p.image}" alt=""></td><td><b>${esc(p.title)}</b><br><span class="pill">${esc(p.craft)}</span>${typeof p.trust === "number" ? ` <span class="tpill ${trustLevel(p.trust)[0]}">${t("trust_short")} ${p.trust}</span>` : ""}</td>
      <td>${a ? `<a href="#" class="alink" data-artisan="${esc(a.id)}">${esc(a.name)}</a>` : ""}</td><td><a href="${esc(link)}" target="_blank">${esc(p.cert_id)}</a></td>
      <td><img class="qrmini" src="${qrDataUrl(link, 2)}" alt="QR code for ${esc(p.cert_id)}"></td>
      <td><button class="btn ghost tagbtn" data-print="${esc(p.cert_id)}">${t("print_tag")}</button></td></tr>`;
  }).join("") : `<tr><td colspan="6" class="sub">${t("no_products")}</td></tr>`;
  document.querySelectorAll(".alink").forEach((l) => l.addEventListener("click", (e) => { e.preventDefault(); openTab("artisans"); showArtisan(l.dataset.artisan); }));
  const opts = db.artisans.map((a) => `<option value="${esc(a.id)}">${esc(a.name)} — ${esc(a.craft)} (${esc(a.id)})</option>`).join("");
  $("#pArtisan").innerHTML = opts || `<option value="">${t("register_first")}</option>`;
  const claimVal = $("#checkClaim").value;
  $("#checkClaim").innerHTML = `<option value="">${t("unknown_seller")}</option>` + opts;
  $("#checkClaim").value = claimVal;
  bindPrintButtons();
  const status = clf ? `✅ loaded (<code>${esc(clfModel)}</code>, running in your browser)` : clfErr ? `⚠️ ${esc(clfErr)} (forensics + registry still active)` : "loads on your first check (about 160 MB, cached after that)";
  if ($("#health")) $("#health").innerHTML = `AI model: ${status}<br>Registry: ${remote ? "✅ shared online registry (Firebase)" : "this browser only"}<br>Signing: <code>${esc(db.key?.alg)}</code> digital signatures · issuer key <code>${esc((db.key?.pub || "").slice(0, 16))}…</code>`;
}

// ---------------- artisans ----------------
const initials = (n) => String(n || "?").trim().split(/\s+/).slice(0, 2).map((w) => [...w][0] || "").join("").toUpperCase();
function artisanStats(a) {
  const works = db.products.filter((p) => p.artisan_id === a.id);
  return { works, scans: works.reduce((s, p) => s + (p.scans || 0), 0), days: works.reduce((s, p) => s + (Number(p.days_to_make) || 0), 0) };
}
function profileLink(id) { return location.origin + location.pathname + "#a=" + encodeURIComponent(id); }
function renderArtisans() {
  const q = ($("#artisanSearch")?.value || "").toLowerCase();
  const list = db.artisans
    .map((a) => ({ a, st: artisanStats(a) }))
    .filter(({ a }) => !q || [a.name, a.craft, a.village, a.district].join(" ").toLowerCase().includes(q))
    .sort((x, y) => y.st.works.length - x.st.works.length || String(x.a.name).localeCompare(String(y.a.name)));
  $("#artisanCards").innerHTML = list.length ? list.map(({ a, st }) => `
    <div class="acard" data-artisan="${esc(a.id)}" tabindex="0" role="button" aria-label="Open profile of ${esc(a.name)}">
      <div class="ahead"><div class="avatar">${esc(initials(a.name))}</div>
        <div><h3>${esc(a.name)}</h3><span class="pill">${esc(a.craft)}</span></div></div>
      <p class="aloc">📍 ${esc([a.village, a.district, a.state].filter(Boolean).join(", ") || "—")}</p>
      <div class="thumbs">${st.works.slice(0, 4).map((p) => `<img src="${p.image}" alt="${esc(p.title)}">`).join("") || `<span class="sub">${t("no_works")}</span>`}</div>
      <div class="afoot"><span class="cnt"><b>${st.works.length}</b> ${t("works_n")}</span><span>${t("view_profile")}</span></div>
    </div>`).join("") : `<div class="card"><p class="sub">${t("no_match")}</p></div>`;
  document.querySelectorAll(".acard").forEach((c) => {
    const open = () => showArtisan(c.dataset.artisan);
    c.addEventListener("click", open);
    c.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), open()));
  });
}
function showArtisan(id) {
  const a = db.artisans.find((x) => x.id === id);
  if (!a) return;
  const st = artisanStats(a);
  $("#artisanList").style.display = "none";
  const el = $("#artisanProfile"); el.style.display = "block";
  el.innerHTML = `
    <button class="btn ghost" id="backArtisans" style="margin:0 0 16px">${t("all_artisans")}</button>
    <div class="card profile">
      <div class="ahead"><div class="avatar big">${esc(initials(a.name))}</div>
        <div><h2>${esc(a.name)}</h2><span class="pill">${esc(a.craft)}</span>
        <p class="aloc">📍 ${esc([a.village, a.district, a.state].filter(Boolean).join(", ") || "—")}</p></div></div>
      ${a.bio ? `<p class="bio">“${esc(a.bio)}”</p>` : ""}
      <div class="pstats">
        <div><b>${st.works.length}</b><span>${t("p_works")}</span></div>
        <div><b>${st.days}</b><span>${t("p_days")}</span></div>
        <div><b>${st.scans}</b><span>${t("stat_scans")}</span></div>
      </div>
      <p class="sub" style="margin:14px 0 0">${t("artisan_id")} <code>${esc(a.id)}</code> · <a href="${esc(profileLink(a.id))}" target="_blank">${t("share_profile")}</a></p>
    </div>
    <h2 class="gtitle">${t("p_works")}</h2>
    <div class="gallery">${st.works.map((p) => { const c = db.certs[p.cert_id]; return `
      <div class="work">
        <img src="${p.image}" alt="${esc(p.title)}">
        <div class="wbody"><h3>${esc(p.title)}</h3>${typeof p.trust === "number" ? `<span class="tpill ${trustLevel(p.trust)[0]}">${t("trust_short")} ${p.trust}/100</span>` : ""}
          <p class="sub">${esc(p.materials || p.craft)}${p.days_to_make ? ` · ${esc(p.days_to_make)} ${t("days_to_make")}` : ""}</p>
          <div class="wfoot">${c ? `<a href="${esc(certLink(c))}" target="_blank">${esc(p.cert_id)} ✓</a><img class="qrmini" src="${qrDataUrl(certLink(c), 2)}" alt="QR for ${esc(p.cert_id)}">` : ""}</div>
          ${c ? `<button class="btn ghost tagbtn" data-print="${esc(p.cert_id)}" style="width:100%;justify-content:center">${t("print_tag")}</button>` : ""}
        </div></div>`; }).join("") || `<div class="card"><p class="sub">${t("no_works_long")}</p></div>`}</div>`;
  bindPrintButtons();
  $("#backArtisans").addEventListener("click", () => { el.style.display = "none"; $("#artisanList").style.display = "block"; renderArtisans(); });
}
function openTab(name) { document.querySelector(`#nav button[data-tab="${name}"]`)?.click(); }

// ---------------- printable certificate tag ----------------
function bindPrintButtons() {
  document.querySelectorAll("[data-print]").forEach((b) => {
    if (b.dataset.bound) return; b.dataset.bound = "1";
    b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); printTag(b.dataset.print); });
  });
}
function printTag(certId) {
  const c = db.certs[certId], p = db.products.find((x) => x.cert_id === certId);
  if (!c || !p) return;
  const a = db.artisans.find((x) => x.id === p.artisan_id) || {};
  const link = certLink(c), qr = qrDataUrl(link, 8), logo = document.querySelector(".hero-logo")?.src || "";
  const origin = [a.village, a.district, a.state].filter(Boolean).join(", ") || c.payload.origin || "";
  const w = window.open("", "_blank");
  if (!w) { alert("Please allow pop-ups to print the tag."); return; }
  w.document.write(`<!DOCTYPE html><html lang="${LANG}"><head><meta charset="utf-8"><title>Srijan tag ${esc(certId)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;600;700&display=swap">
<style>
@page{size:A4;margin:14mm}
body{margin:0;font-family:'DM Sans',Arial,sans-serif;display:flex;gap:10mm;flex-wrap:wrap;justify-content:center;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.tag{width:85mm;border-radius:6mm;overflow:hidden;border:0.6mm solid #8b5cf6;background:#fff;page-break-inside:avoid}
.top{background:#06040d;text-align:center;padding:2mm 0 1mm;position:relative}
.top img{width:62mm;display:block;margin:0 auto}
.hole{position:absolute;top:3mm;right:4mm;width:4mm;height:4mm;border-radius:50%;background:#fff;border:0.4mm solid #8b5cf6}
.mid{padding:4mm 5mm 3mm;text-align:center}
h1{font-size:13pt;margin:0 0 1mm;color:#1a1530;line-height:1.25}
.by{font-size:9.5pt;color:#463f63;margin:0}
.by b{color:#5b21b6}
.qr{width:46mm;height:46mm;margin:3mm auto 1mm;display:block;image-rendering:pixelated}
.scan{font-size:8.5pt;color:#463f63;margin:0}
.id{font:700 10pt monospace;letter-spacing:0.5mm;color:#1a1530;margin:1.5mm 0 0}
.foot{background:linear-gradient(90deg,#5b21b6,#8b5cf6 60%,#f08a24);color:#fff;font-size:8pt;text-align:center;padding:2mm;font-weight:600;letter-spacing:0.3mm}
.note{width:100%;text-align:center;font-size:10pt;color:#666;margin-top:4mm}
@media print{.note{display:none}}
</style></head><body>
${[0, 1].map(() => `<div class="tag"><div class="top"><span class="hole"></span>${logo ? `<img src="${logo}" alt="Srijan">` : "<h2 style='color:#fff'>SRIJAN</h2>"}</div>
<div class="mid"><h1>${esc(p.title)}</h1><p class="by">${t("tag_by")} <b>${esc(a.name || c.payload.artisan_name)}</b></p><p class="by">${esc(origin)}</p>
<img class="qr" src="${qr}" alt="QR"><p class="scan">${t("tag_scan")}</p><p class="id">${esc(certId)}</p></div>
<div class="foot">✦ EVERY CREATION HAS AN IDENTITY ✦</div></div>`).join("")}
<p class="note">Print on card paper, cut out and attach to the product.</p>
<script>window.onload=()=>setTimeout(()=>window.print(),400)<\/script></body></html>`);
  w.document.close();
}

// ---------------- report a fake ----------------
const MARKETS = ["Amazon", "Flipkart", "Meesho", "Etsy", "Instagram", "Facebook Marketplace", "WhatsApp"];
function showReportForm(r) {
  const box = $("#reportBox");
  box.innerHTML = `<div class="reportcard"><h3>${t("report_title")}</h3><p class="sub">${t("report_sub")}</p>
    <div class="two"><div><label>${t("report_market")}</label><select id="rMarket">${MARKETS.map((m) => `<option>${m}</option>`).join("")}<option value="Other">${t("other")}</option></select></div>
    <div><label>${t("report_url")}</label><input id="rUrl" type="url" placeholder="https://…"></div></div>
    <label>${t("report_note")}</label><input id="rNote">
    <button class="btn" id="rBtn">${t("report_btn")}</button></div>`;
  $("#rBtn").addEventListener("click", async () => {
    const url = $("#rUrl").value.trim();
    const rep = { id: newId("RPT"), verdict: r.verdict, risk: r.risk_score, marketplace: $("#rMarket").value, url: /^https?:\/\//i.test(url) ? url.slice(0, 300) : "",
      note: $("#rNote").value.trim().slice(0, 300), thumb: imageToDataUrl(r.img, 160), created_at: nowIso() };
    db.reports = db.reports || []; db.reports.unshift(rep); saveDb();
    if (remote) remote.put("reports/" + rep.id, rep);
    box.innerHTML = `<div class="verdict v-ok"><h3>${t("report_done")}</h3><a href="#" id="seeReports">${t("nav_reports")} →</a></div>`;
    $("#seeReports").addEventListener("click", (e) => { e.preventDefault(); openTab("reports"); });
  });
}
function renderReports() {
  const list = db.reports || [];
  const by = (k) => list.reduce((m, r) => ((m[r[k]] = (m[r[k]] || 0) + 1), m), {});
  const v = by("verdict"), m = by("marketplace");
  $("#reportSummary").innerHTML = list.length ? [
    ...Object.entries(v).map(([k, n]) => `<span class="rchip ${k === "SUSPICIOUS" ? "w" : "b"}">${esc(t("v_" + k))}: <b>${n}</b></span>`),
    ...Object.entries(m).map(([k, n]) => `<span class="rchip">🛒 ${esc(k === "Other" ? t("other") : k)}: <b>${n}</b></span>`)].join("") : "";
  $("#reportRows").innerHTML = list.length ? list.map((r) => `<tr>
    <td><img src="${r.thumb}" alt="reported listing"></td>
    <td>${esc(t("v_" + r.verdict))}<br><span class="sub">${esc(t("risk"))} ${esc(r.risk)}/100</span></td>
    <td>${esc(r.marketplace === "Other" ? t("other") : r.marketplace)}${r.url ? `<br><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer nofollow">link ↗</a>` : ""}${r.note ? `<br><span class="sub">${esc(r.note)}</span>` : ""}</td>
    <td>${esc(new Date(r.created_at).toLocaleString(LANG === "en" ? "en-IN" : LANG + "-IN", { dateStyle: "medium", timeStyle: "short" }))}</td></tr>`).join("")
    : `<tr><td colspan="4" class="sub">${t("reports_empty")}</td></tr>`;
}

// ---------------- camera QR scanner ----------------
let scanStream = null, scanLoop = 0;
function loadJsQR() {
  if (window.jsQR) return Promise.resolve();
  return new Promise((res, rej) => { const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js"; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
}
function stopScan() {
  cancelAnimationFrame(scanLoop);
  if (scanStream) scanStream.getTracks().forEach((tr) => tr.stop());
  scanStream = null; $("#scanBox").style.display = "none"; $("#scanBtn").style.display = "";
}
async function startScan() {
  try {
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
  } catch { $("#vOut").innerHTML = `<div class="err">${t("scan_fail")}</div>`; return; }
  const video = $("#scanVideo"); video.srcObject = scanStream; await video.play();
  $("#scanBox").style.display = "block"; $("#scanBtn").style.display = "none"; $("#scanMsg").textContent = t("scan_hint");
  let detector = null;
  if ("BarcodeDetector" in window) { try { detector = new BarcodeDetector({ formats: ["qr_code"] }); } catch { detector = null; } }
  if (!detector) { try { await loadJsQR(); } catch { stopScan(); $("#vOut").innerHTML = `<div class="err">${t("scan_fail")}</div>`; return; } }
  const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d", { willReadFrequently: true });
  const handle = (text) => {
    if (!text) return false;
    const i = text.indexOf("#v=");
    if (i < 0) { $("#scanMsg").textContent = t("scan_other"); return false; }
    stopScan(); location.href = location.origin + location.pathname + text.slice(i); return true;
  };
  const tick = async () => {
    if (!scanStream) return;
    if (video.readyState >= 2) {
      try {
        if (detector) { const codes = await detector.detect(video); if (codes.length && handle(codes[0].rawValue)) return; }
        else {
          const w = 480, h = Math.round((video.videoHeight / video.videoWidth) * w) || 360;
          canvas.width = w; canvas.height = h; ctx.drawImage(video, 0, 0, w, h);
          const code = window.jsQR(ctx.getImageData(0, 0, w, h).data, w, h);
          if (code && handle(code.data)) return;
        }
      } catch { /* keep scanning */ }
    }
    scanLoop = requestAnimationFrame(tick);
  };
  tick();
}

// ---------------- buyer verification view ----------------
async function renderVerifyView(token) {
  $("#app").style.display = "none"; $("#nav").style.display = "none"; document.querySelector(".demo-bar").style.display = "none";
  document.getElementById("top").classList.add("compact");
  const out = $("#verifyView"); out.style.display = "block";
  let c;
  try { c = JSON.parse(unutf8b64u(token)); } catch { c = null; }
  if (!c || !c.p) { out.innerHTML = `<div class="verdict v-bad" style="margin-top:24px"><h3>${t("vv_bad_link")}</h3>${t("vv_bad_link_sub")}</div>`; return; }
  const ok = await verifyPayload(c.p, c.s, c.k, c.a), p = c.p;
  const local = db?.products.find((x) => x.cert_id === p.cert);
  const inRegistry = !!(db?.certs?.[p.cert] && db.certs[p.cert].sig === c.s);
  if (local && ok) { local.scans = (local.scans || 0) + 1; saveDb(); if (remote) remote.bump("scans/" + p.cert); }
  const knownIssuer = db?.key?.pub === c.k;
  out.innerHTML = `
  <div class="verdict ${ok ? "v-ok" : "v-bad"}" style="margin-top:24px"><h3>${ok ? t("vv_genuine") : t("vv_invalid")}</h3>
    ${ok ? t("vv_sig_ok") + (inRegistry ? t("vv_in_reg") : "") : t("vv_bad")}</div>
  <div class="card" style="margin-top:16px">
    ${local ? `<img src="${local.image}" alt="original product photo" style="width:100%;max-height:340px;object-fit:cover;border-radius:12px">
      <p class="sub" style="margin-top:8px">${t("vv_photo_note")}</p>` : ""}
    <h2 style="margin-top:8px">${esc(p.title)}</h2>
    <table><tbody>
      <tr><td>${t("f_artisan")}</td><td><b>${esc(p.artisan_name)}</b>${db?.artisans?.some((x) => x.id === p.artisan) ? ` · <a href="${esc(profileLink(p.artisan))}">${t("vv_all_works")}</a>` : ""}</td></tr>
      <tr><td>${t("vv_made_in")}</td><td>${esc(p.origin)}</td></tr>
      <tr><td>${t("f_craft")}</td><td>${esc(p.craft)}</td></tr>
      <tr><td>${t("f_materials")}</td><td>${esc(p.materials || "—")}</td></tr>
      <tr><td>${t("f_days")}</td><td>${esc(p.days || "—")}</td></tr>
      <tr><td>${t("f_process")}</td><td>${esc(p.process || "—")}</td></tr>
    </tbody></table>
  </div>
  ${typeof p.trust === "number" && Array.isArray(p.tb) ? `<div class="card">${trustBlock(p.trust, p.tb)}</div>` : ""}
  ${local && local.evidence && local.evidence.length ? `<div class="card"><h2>${t("journey")}</h2><div class="journey">${local.evidence.map((e) =>
    `<figure><img src="${e.image}" alt="${esc(t("ev_" + e.stage))}"><figcaption>${esc(t("ev_" + e.stage))}</figcaption></figure>`).join("")}
    <figure><img src="${local.image}" alt="${esc(p.title)}"><figcaption>${esc(p.title)}</figcaption></figure></div></div>` : ""}
  <div class="card"><h2>${t("vv_cert")}</h2><table><tbody>
    <tr><td>ID</td><td><code>${esc(p.cert)}</code></td></tr>
    <tr><td>${t("vv_issued")}</td><td>${esc(new Date(p.issued).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }))}</td></tr>
    <tr><td>${t("vv_sig")}</td><td><code>${esc(c.a)}: ${esc(String(c.s).slice(0, 32))}…</code></td></tr>
    <tr><td>${t("vv_key")}</td><td><code>${esc(String(c.k).slice(0, 16))}…</code>${knownIssuer ? " " + t("this_device") : ""}</td></tr>
    <tr><td>${t("vv_fp")}</td><td><code>${esc(p.img_phash)}</code></td></tr>
  </tbody></table></div>
  <p class="sub" style="text-align:center"><a href="${esc(location.origin + location.pathname)}">${t("vv_open_demo")}</a></p>`;
}

// ---------------- wire up ----------------
async function main() {
  applyLang();
  document.querySelectorAll(".langsw button").forEach((b) => b.addEventListener("click", () => setLang(b.dataset.lang)));
  db = loadDb();
  remote = await initRemote();
  if (remote) {
    const data = await remote.getAll();
    if (!db) db = { v: 1, artisans: [], products: [], certs: {}, checks: [], reports: [] };
    if (!data.products) await seedDemo(); else { await ensureKey(); mergeRemote(data); saveDb(); }
    $("#modeText").dataset.i18n = "demo_shared"; $("#modeText").textContent = t("demo_shared");
    remote.listen((d) => { if (d.products) { mergeRemote(d); saveDb(); if ($("#dash").classList.contains("active")) renderDash(); else stats(); if ($("#artisans").classList.contains("active") && $("#artisanList").style.display !== "none") renderArtisans(); if ($("#reports").classList.contains("active")) renderReports(); } });
  } else if (!db || !db.products) await seedDemo();
  const h = location.hash;
  if (h.startsWith("#v=")) return renderVerifyView(h.slice(3));

  document.querySelectorAll("#nav button").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("#nav button").forEach((x) => x.classList.remove("active"));
    document.querySelectorAll(".tab").forEach((x) => x.classList.remove("active"));
    b.classList.add("active"); $("#" + b.dataset.tab).classList.add("active");
    if (b.dataset.tab === "dash") renderDash();
    if (b.dataset.tab === "artisans") { $("#artisanProfile").style.display = "none"; $("#artisanList").style.display = "block"; renderArtisans(); }
    if (b.dataset.tab === "reports") renderReports();
    if (b.dataset.tab !== "verify" && scanStream) stopScan();
  }));
  $("#artisanSearch").addEventListener("input", renderArtisans);
  document.querySelectorAll("[data-goto]").forEach((g) => g.addEventListener("click", () => {
    document.querySelector(`#nav button[data-tab="${g.dataset.goto}"]`).click();
    window.scrollTo({ top: document.getElementById("nav").getBoundingClientRect().top + window.scrollY - 8, behavior: "smooth" });
  }));
  const checkPick = picker("#checkDrop", "#checkFile"), certPick = picker("#certDrop", "#certFile");
  const evPicks = [["raw", picker("#evRawDrop", "#evRaw")], ["wip", picker("#evWipDrop", "#evWip")], ["fin", picker("#evFinDrop", "#evFin")]];
  $("#sampleStolen").addEventListener("click", async () => checkPick.set(await sampleStolen()));
  $("#sampleAI").addEventListener("click", async () => checkPick.set(await sampleAI()));

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  document.querySelectorAll(".mic").forEach((m) => {
    if (!SR) { m.title = "Voice input needs Chrome"; m.disabled = true; return; }
    m.addEventListener("click", (e) => {
      e.preventDefault();
      const rec = new SR(); rec.lang = $("#voiceLang").value; rec.interimResults = false;
      const target = $("#" + m.dataset.for);
      m.classList.add("on"); m.textContent = t("listening");
      rec.onresult = (ev) => { const t = ev.results[0][0].transcript; target.value = target.value ? target.value + " " + t : t; };
      rec.onend = () => { m.classList.remove("on"); m.textContent = t("speak"); };
      rec.start();
    });
  });

  $("#checkBtn").addEventListener("click", async () => {
    const f = checkPick.get();
    if (!f) return ($("#checkOut").innerHTML = `<div class="err">${t("choose_photo")}</div>`);
    const btn = $("#checkBtn"); btn.disabled = true; btn.textContent = t("analysing"); $("#reportBox").innerHTML = ""; $("#checkDrop").classList.add("scanning");
    try {
      const r = await analyze(f, $("#checkClaim").value || null, progressHandler($("#modelProgress")));
      db.checks.push(r.verdict); saveDb(); if (remote) remote.push("checks", r.verdict);
      $("#checkOut").innerHTML = renderVerdict(r);
      if (["AI_GENERATED", "STOLEN_PHOTO", "SUSPICIOUS"].includes(r.verdict)) showReportForm(r);
    } catch (e) { $("#checkOut").innerHTML = `<div class="err">${esc(e.message)}</div>`; }
    finally { btn.disabled = false; btn.textContent = t("analyse"); $("#checkDrop").classList.remove("scanning"); }
  });

  $("#artisanBtn").addEventListener("click", () => {
    const a = { id: newId("ART"), name: $("#aName").value.trim(), craft: $("#aCraft").value.trim(), village: $("#aVillage").value.trim(),
      district: $("#aDistrict").value.trim(), state: $("#aState").value.trim(), phone: $("#aPhone").value.trim(), bio: $("#aBio").value.trim(),
      language: $("#voiceLang").value, created_at: nowIso() };
    if (!a.name || !a.craft) return ($("#artisanOut").innerHTML = `<div class="err">${t("reg_need")}</div>`);
    db.artisans.push(a); saveDb(); if (remote) remote.put("artisans/" + a.id, a); renderDash();
    $("#artisanOut").innerHTML = `<div class="verdict v-ok"><h3>✅ ${esc(a.name)} ${t("reg_done")}</h3>${t("artisan_id")}: <code>${esc(a.id)}</code>. ${t("reg_next")} <a href="#" id="seeNew">${t("view_profile")}</a></div>`;
    $("#seeNew").addEventListener("click", (e) => { e.preventDefault(); openTab("artisans"); showArtisan(a.id); });
  });

  $("#certBtn").addEventListener("click", async () => {
    const f = certPick.get(), aid = $("#pArtisan").value, title = $("#pTitle").value.trim();
    if (!f) return ($("#certOut").innerHTML = `<div class="err">${t("cert_need_photo")}</div>`);
    if (!aid || !title) return ($("#certOut").innerHTML = `<div class="err">${t("cert_need")}</div>`);
    const btn = $("#certBtn"); btn.disabled = true; btn.textContent = t("signing"); $("#certDrop").classList.add("scanning");
    try {
      const check = await analyze(f, aid, progressHandler($("#certOut")));
      if (check.verdict === "AI_GENERATED" || check.verdict === "STOLEN_PHOTO") {
        $("#certOut").innerHTML = `<div class="err">${t("cert_refused")}</div>` + renderVerdict(check); return;
      }
      const artisan = db.artisans.find((x) => x.id === aid);
      const evidence = await screenEvidence(evPicks.map(([st, pk]) => [st, pk.get()]), check.fingerprint.phash);
      const { cert } = await issueCertificate(artisan, { title, craft: artisan.craft, materials: $("#pMaterials").value, process: $("#pProcess").value,
        days: $("#pDays").value, price: $("#pPrice").value }, f, check, evidence);
      const rejected = evidence.some((e) => !e.ok);
      const link = certLink(cert), qr = qrDataUrl(link, 4);
      $("#certOut").innerHTML = `<div class="verdict v-ok"><div class="cert"><img class="qr" src="${qr}" alt="QR certificate">
        <div><h3>📜 ${t("vv_cert")} ${esc(cert.id)}</h3>${t("cert_ok")} <code>${esc(cert.alg)}</code><br>
        <a href="${esc(link)}" target="_blank">${t("open_verify")}</a><br><a href="${qr}" download="${esc(cert.id)}.png">${t("download_qr")}</a>
        <br><button class="btn gold" data-print="${esc(cert.id)}" style="margin-top:12px">${t("print_tag")}</button></div></div></div>
        ${trustBlock(cert.payload.trust, cert.payload.tb)}${rejected ? `<p class="err">${t("ev_rejected")}</p>` : ""}`;
      bindPrintButtons();
    } catch (e) { $("#certOut").innerHTML = `<div class="err">${esc(e.message)}</div>`; }
    finally { btn.disabled = false; btn.textContent = t("cert_btn"); $("#certDrop").classList.remove("scanning"); }
  });

  $("#scanBtn").addEventListener("click", startScan);
  $("#scanStop").addEventListener("click", stopScan);
  if (LANG === "hi") $("#voiceLang").value = "hi-IN";
  $("#vBtn").addEventListener("click", () => {
    const v = $("#vId").value.trim(); if (!v) return;
    if (v.includes("#v=")) { window.open(v, "_blank"); return; }
    const c = db.certs[v.toUpperCase()];
    $("#vOut").innerHTML = c ? `<p style="margin-top:12px"><a href="${esc(certLink(c))}" target="_blank">${t("open_cert")} ${esc(c.id)} →</a></p>`
      : `<div class="verdict v-bad"><h3>${t("not_registered")}</h3>${t("not_registered_sub")}</div>`;
  });

  $("#resetBtn")?.addEventListener("click", async () => {
    if (remote) { alert("This demo uses a shared registry, so data is kept for all visitors. Ask the Srijan team to reset it."); return; }
    if (!confirm("Clear all data in this browser and restore the demo?")) return;
    localStorage.removeItem(LS); signKey = null; db = null; await seedDemo(); renderDash();
  });

  window.addEventListener("hashchange", () => location.reload());
  renderDash();
  if (h.startsWith("#a=")) { openTab("artisans"); showArtisan(decodeURIComponent(h.slice(3))); }
}
main();
