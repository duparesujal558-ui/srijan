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
let remote = null; // { put, push, bump, getAll, listen }
let fbAuth = null;  // { mod, auth } once Firebase Auth is loaded
let currentUser = null;
async function initRemote() {
  if (!FIREBASE_CONFIG) return null;
  try {
    const appM = await import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app.js`);
    const d = await import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-database.js`);
    const app = appM.initializeApp(FIREBASE_CONFIG);
    const rdb = d.getDatabase(app);
    const r = (p) => d.ref(rdb, "srijan/" + p);
    try {
      const a = await import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-auth.js`);
      fbAuth = { mod: a, auth: a.getAuth(app) };
    } catch (e) { console.warn("Firebase Auth unavailable:", e); }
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
  db.approvals = data.approvals || {};
  db.reportStatus = data.reportStatus || {};
  db.admins = data.admins || {};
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
  catch { if (!remote) console.warn("Browser storage is full; older local data could not be saved."); }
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
  const identity = (artisan.name && artisan.craft ? 10 : 0) + (artisan.village || artisan.district ? 5 : 0) + ((artisan.bio || "").length >= 10 ? 5 : 0) + (artisan.phone || artisan.has_phone ? 5 : 0);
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
      out.push({ stage, ok, image: imageToDataUrl(img, 480), taken: f.lastModified ? new Date(f.lastModified).toISOString().replace(/\.\d+Z$/, "Z") : null });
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
    category: fields.category || "", craft: fields.craft || artisan.craft, origin: [artisan.village, artisan.district, artisan.state].filter(Boolean).join(", "),
    materials: fields.materials || "", days: Number(fields.days) || 0, process: (fields.process || "").slice(0, 160),
    img_phash: check.fingerprint.phash, img_sha256: check.fingerprint.sha256.slice(0, 32), issued: nowIso(),
    trust: trust.total, tb: trust.parts, ev: goodEv.length,
  };
  const s = await signPayload(payload);
  const product = { id: pid, artisan_id: artisan.id, title: fields.title, craft: payload.craft, materials: payload.materials,
    making_process: fields.process || "", days_to_make: payload.days, price_inr: Number(fields.price) || 0,
    image: imageToDataUrl(check.img), phash: check.fingerprint.phash, cert_id: cid, created_at: payload.issued, scans: 0,
    trust: trust.total, evidence: goodEv.map((e) => ({ stage: e.stage, image: e.image, ...(e.taken ? { taken: e.taken } : {}) })),
    category: fields.category || "", video: /^https?:\/\//i.test(fields.video || "") ? String(fields.video).slice(0, 300) : "",
    sample: !!fields.sample, ...(currentUser ? { owner: currentUser.uid } : {}) };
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
  db = { v: 1, artisans: [], products: [], certs: {}, checks: [], reports: [], approvals: {}, reportStatus: {}, admins: {}, key };
  await ensureKey();
  const sunita = { id: newId("ART"), name: "Sunita Pawar", craft: "Paithani weaving", village: "Yeola", district: "Nashik", state: "Maharashtra",
    bio: "Third-generation Paithani weaver; 22 years at the handloom.", language: "mr-IN", experience: 22, sample: true, portfolio: [], created_at: nowIso() };
  const ramesh = { id: newId("ART"), name: "Ramesh Bhoir", craft: "Warli painting", village: "Dahanu", district: "Palghar", state: "Maharashtra",
    bio: "Warli artist painting with rice paste on cow-dung-coated cloth.", language: "mr-IN", experience: 15, sample: true, portfolio: [], created_at: nowIso() };
  db.artisans.push(ramesh, sunita);
  if (remote) { await remote.put("artisans/" + ramesh.id, ramesh); await remote.put("artisans/" + sunita.id, sunita); }
  const blob = await toBlob(genuineCanvas(), "image/jpeg", 0.92);
  const u8 = new Uint8Array(await blob.arrayBuffer()), img = await blobToImage(blob);
  const check = { fingerprint: { phash: phash(img), sha256: await sha256hex(u8) }, img };
  check.verdict = "VERIFIED_ARTISAN"; check.risk_score = 5;
  await issueCertificate(sunita, { title: "Silk Paithani saree — peacock motif", materials: "Pure silk, real zari", days: 45, price: 32000, category: "paithani", sample: true,
    process: "Hand-dyed silk, tapestry-woven on a pit loom; motifs interlocked by hand." }, blob, check, demoEvidence());
  saveDb();
}

