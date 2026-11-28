// ================= Srijan web app: shell, helpers, router =================
// Team details shown on the About page (roles are translated in i18n_*.js).
const TEAM = [
  { name: "Gaytri Kapase", role: "team_r1" },
  { name: "Shubham Reddy", role: "team_r2" },
  { name: "Sujal Dupare", role: "team_r3" },
];
const CONTACT_EMAIL = ""; // optional public contact address shown in the footer/About page
const SAMPLE_ARTISANS = ["Sunita Pawar", "Ramesh Bhoir"]; // seeded demo records (also older seeds without the sample flag)

const view = () => $("#view");
let route = { name: "", arg: "" };
let lastResult = null; // the most recent verification (kept in memory only)

// ---------- small helpers ----------
const isSampleArtisan = (a) => !!a && (a.sample === true || SAMPLE_ARTISANS.includes(a.name));
const isSampleProduct = (p) => !!p && (p.sample === true || isSampleArtisan(db.artisans.find((a) => a.id === p.artisan_id)));
const artisanById = (id) => db.artisans.find((a) => a.id === id);
const placeOf = (a) => [a?.village, a?.district, a?.state].filter(Boolean).join(", ");
const initials = (n) => String(n || "?").trim().split(/\s+/).slice(0, 2).map((w) => [...w][0] || "").join("").toUpperCase();
const fmtDate = (iso, time) => { try { return new Date(iso).toLocaleString(LANG === "en" ? "en-IN" : LANG + "-IN", time ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" }); } catch { return iso || ""; } };
const pageLink = (h) => location.origin + location.pathname + h;
function toast(msg) { const el = $("#toast"); el.textContent = msg; el.classList.add("show"); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove("show"), 3200); }
function mine() { try { return JSON.parse(localStorage.getItem("srijan_mine") || "[]"); } catch { return []; } }
function addMine(id) { const m = mine(); if (!m.includes(id)) m.push(id); try { localStorage.setItem("srijan_mine", JSON.stringify(m)); } catch {} }
const avatarHtml = (a, big) => `<div class="avatar${big ? " big" : ""}">${a.portfolio && a.portfolio[0] ? `<img src="${a.portfolio[0]}" alt="">` : esc(initials(a.name))}</div>`;
function artisanStats(a) {
  const works = db.products.filter((p) => p.artisan_id === a.id);
  const trusts = works.filter((p) => typeof p.trust === "number").map((p) => p.trust);
  return { works, scans: works.reduce((s, p) => s + (p.scans || 0), 0), days: works.reduce((s, p) => s + (Number(p.days_to_make) || 0), 0),
    avgTrust: trusts.length ? Math.round(trusts.reduce((x, y) => x + y, 0) / trusts.length) : null };
}

// ---------- verification status (set only by administrators) ----------
function statusOf(id, sample) {
  const ap = db.approvals?.[id];
  if (ap?.status === "approved") return { k: "approved", cls: "b-ok", label: t("st_approved"), ap };
  if (ap?.status === "rejected") return { k: "rejected", cls: "b-bad", label: t("st_rejected"), ap };
  if (sample) return { k: "sample", cls: "b-ok", label: t("st_sample_ok"), ap: null };
  return { k: "pending", cls: "b-warn", label: t("st_pending"), ap: null };
}
const artisanStatus = (a) => statusOf(a.id, isSampleArtisan(a));
const productStatus = (p) => statusOf(p.id, isSampleProduct(p));
const badge = (s) => `<span class="badge ${s.cls}">${esc(s.label)}</span>`;
const sampleBadge = (yes) => (yes ? `<span class="badge b-sample">${t("sample_data")}</span>` : "");

// ---------- accounts & roles ----------
function isAdmin() {
  if (remote) return !!(fbAuth && currentUser && db.admins && db.admins[currentUser.uid] === true);
  try { return sessionStorage.getItem("srijan_local_admin") === "1"; } catch { return false; }
}
async function setApproval(id, status, note) {
  if (!isAdmin()) { toast(t("adm_only")); return false; }
  const rec = { status, at: nowIso(), by: currentUser?.email || "local-demo-admin", note: String(note || "").slice(0, 200) };
  if (currentUser) rec.uid = currentUser.uid;
  try { if (remote) await remote.put("approvals/" + id, rec); }
  catch (e) { toast(t("adm_denied")); console.warn(e); return false; }
  db.approvals = db.approvals || {}; db.approvals[id] = rec; saveDb(); return true;
}
async function setReportStatus(id, status) {
  if (!isAdmin()) { toast(t("adm_only")); return false; }
  const rec = { status, at: nowIso(), by: currentUser?.email || "local-demo-admin" };
  try { if (remote) await remote.put("reportStatus/" + id, rec); }
  catch (e) { toast(t("adm_denied")); console.warn(e); return false; }
  db.reportStatus = db.reportStatus || {}; db.reportStatus[id] = rec; saveDb(); return true;
}
function renderAcct() {
  const el = $("#acct");
  if (currentUser) {
    el.innerHTML = `<a class="btn sm line" href="#/login" title="${esc(currentUser.email || "")}"><span class="who">${esc((currentUser.email || "").split("@")[0])}</span>${isAdmin() ? " · " + t("admin_short") : ""}</a>`;
  } else el.innerHTML = `<a class="btn sm" href="#/login">${t("n_login")}</a>`;
  const ml = document.querySelector(".mlogin");
  if (ml) ml.textContent = currentUser ? `${t("au_e")}: ${(currentUser.email || "").split("@")[0]}${isAdmin() ? " · " + t("admin_short") : ""}` : t("n_login");
}

// ---------- line icons (original, 24×24) ----------
const ICONS = {
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/><path d="m15.5 5.5 1.5 1.5 3-3"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
  qr: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>',
  cert: '<rect x="3" y="4" width="18" height="13" rx="1"/><path d="M7 8h10M7 11h6"/><circle cx="16" cy="17" r="3"/><path d="m14.5 19.5-1 3 2.5-1.2 2.5 1.2-1-3"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  hand: '<path d="M7 11V5.5a1.5 1.5 0 0 1 3 0V11M10 10V4a1.5 1.5 0 0 1 3 0v6M13 10V5a1.5 1.5 0 0 1 3 0v6M16 10V8a1.5 1.5 0 0 1 3 0v6c0 4-3 7-7 7-3 0-5-1.5-6.5-4L3 13c-.6-1 .3-2.4 1.5-2 .6.2 1.1.6 1.5 1.2L7 14"/>',
  lang: '<path d="M4 5h9M8.5 3v2c0 4-2 7-5 8.5M6 9c1 2.5 3 4 6 5"/><path d="m13 21 4-9 4 9M14.5 18h5"/>',
  open: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.5 6 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-6-3.5-9s1-6.5 3.5-9Z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13.5" r="3.5"/>',
};
const ic = (n, cls = "ic") => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ""}</svg>`;

// ---------- reusable widgets ----------
function picker(drop, input, onPick) {
  let file = null;
  const show = (f) => { file = f; drop.classList.add("has"); drop.innerHTML = `<img src="${URL.createObjectURL(f)}" alt="preview"><div class="small">${esc(f.name)}</div>`; onPick && onPick(f); };
  drop.addEventListener("click", () => input.click());
  drop.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), input.click()));
  input.addEventListener("change", () => input.files[0] && show(input.files[0]));
  drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("has"); });
  drop.addEventListener("drop", (e) => { e.preventDefault(); e.dataTransfer.files[0] && show(e.dataTransfer.files[0]); });
  return { get: () => file, set: show };
}
const dropHtml = (id, label, small) => `<div class="drop${small ? " small" : ""}" id="${id}Drop" tabindex="0" role="button" aria-label="${esc(label)}">${ic("upload", "di")}<span>${esc(label)}</span></div><input type="file" id="${id}" accept="image/*" hidden>`;
function progressHandler(el) {
  const files = {};
  return (p) => {
    if (p.status === "progress" && p.total) { files[p.file] = [p.loaded, p.total]; const [l, tt] = Object.values(files).reduce((a, [x, y]) => [a[0] + x, a[1] + y], [0, 0]);
      el.textContent = t("model_dl").replace("{p}", Math.round((100 * l) / tt)); }
    if (p.status === "ready") el.textContent = t("model_ready");
  };
}
function bindVoice(root) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  root.querySelectorAll(".mic").forEach((m) => {
    if (!SR) { m.title = t("voice_chrome"); m.disabled = true; return; }
    m.addEventListener("click", (e) => {
      e.preventDefault();
      const rec = new SR(); rec.lang = $("#voiceLang")?.value || (LANG === "hi" ? "hi-IN" : LANG === "mr" ? "mr-IN" : "en-IN"); rec.interimResults = false;
      const target = $("#" + m.dataset.for);
      m.classList.add("on"); m.textContent = t("listening");
      rec.onresult = (ev) => { const s = ev.results[0][0].transcript; target.value = target.value ? target.value + " " + s : s; };
      rec.onend = () => { m.classList.remove("on"); m.textContent = t("speak"); };
      rec.start();
    });
  });
}
const voiceSelect = () => `<label for="voiceLang">${t("voice_lang")}</label><select id="voiceLang">
  <option value="mr-IN"${LANG === "mr" ? " selected" : ""}>मराठी (Marathi)</option><option value="hi-IN"${LANG === "hi" ? " selected" : ""}>हिंदी (Hindi)</option><option value="en-IN"${LANG === "en" ? " selected" : ""}>English</option></select>`;
const craftOptions = (sel) => CRAFTS.map((c) => `<option value="${c.key}"${sel === c.key ? " selected" : ""}>${esc(t("c_" + c.key))}</option>`).join("") + `<option value="other"${sel === "other" ? " selected" : ""}>${t("other_craft")}</option>`;
const craftLabel = (key, fallback) => (CRAFTS.some((c) => c.key === key) ? t("c_" + key) : fallback || t("other_craft"));

// ---------- printable product tag ----------
function bindPrint(root) {
  root.querySelectorAll("[data-print]").forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); printTag(b.dataset.print); }));
}
function printTag(certId) {
  const c = db.certs[certId], p = db.products.find((x) => x.cert_id === certId);
  if (!c) return;
  const a = artisanById(c.payload.artisan) || {};
  const link = certLink(c), qr = qrDataUrl(link, 8), mark = document.querySelector(".brand img")?.src || "";
  const origin = placeOf(a) || c.payload.origin || "";
  const w = window.open("", "_blank");
  if (!w) { toast(t("allow_popups")); return; }
  w.document.write(`<!DOCTYPE html><html lang="${LANG}"><head><meta charset="utf-8"><title>Srijan tag ${esc(certId)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Playfair+Display:wght@600&family=Noto+Sans+Devanagari:wght@400;600&display=swap">
<style>@page{size:A4;margin:14mm}body{margin:0;font-family:Inter,'Noto Sans Devanagari',Arial,sans-serif;display:flex;gap:10mm;flex-wrap:wrap;justify-content:center;-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#25251F}
.tag{width:85mm;border:0.5mm solid #C69A55;background:#F2EBDD;page-break-inside:avoid;position:relative}
.top{background:#202820;color:#F2EBDD;display:flex;align-items:center;gap:3mm;padding:3mm 4mm}.top img{width:11mm;height:11mm;border-radius:1.5mm}
.top b{font:600 13pt 'Playfair Display',serif;letter-spacing:.6mm;display:block}.top small{font-size:6.5pt;letter-spacing:.4mm;text-transform:uppercase;color:#C69A55}
.hole{position:absolute;top:4.5mm;right:4mm;width:4mm;height:4mm;border-radius:50%;background:#fff;border:.4mm solid #C69A55}
.mid{padding:4mm 5mm 3mm;text-align:center}h1{font:600 12.5pt/1.25 'Playfair Display',serif;margin:0 0 1.5mm;color:#202820}
.by{font-size:9pt;margin:0}.by b{color:#202820}.qr{width:44mm;height:44mm;margin:3mm auto 1mm;display:block;image-rendering:pixelated;background:#fff;padding:1.5mm}
.scan{font-size:8pt;margin:0}.id{font:600 10pt monospace;letter-spacing:.5mm;margin:1.5mm 0 0;color:#202820}
.foot{border-top:.4mm solid #C69A55;font-size:7.5pt;text-align:center;padding:2mm;letter-spacing:.3mm;color:#9c7438;font-weight:600}
.note{width:100%;text-align:center;font-size:10pt;color:#666;margin-top:4mm}@media print{.note{display:none}}</style></head><body>
${[0, 1].map(() => `<div class="tag"><div class="top">${mark ? `<img src="${mark}" alt="">` : ""}<div><b>SRIJAN</b><small>${t("n_passport")}</small></div><span class="hole"></span></div>
<div class="mid"><h1>${esc(c.payload.title)}</h1><p class="by">${t("tag_by")} <b>${esc(a.name || c.payload.artisan_name)}</b></p><p class="by">${esc(origin)}</p>
<img class="qr" src="${qr}" alt="QR"><p class="scan">${t("tag_scan")}</p><p class="id">${esc(certId)}</p></div>
<div class="foot">EVERY CREATION HAS A STORY</div></div>`).join("")}
<p class="note">${t("tag_note")}</p><script>window.onload=()=>setTimeout(()=>window.print(),400)<\/script></body></html>`);
  w.document.close();
}

// ---------- camera QR scanner ----------
let scanStream = null, scanLoop = 0;
function loadJsQR() {
  if (window.jsQR) return Promise.resolve();
  return new Promise((res, rej) => { const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js"; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
}
function stopScan() {
  cancelAnimationFrame(scanLoop);
  if (scanStream) scanStream.getTracks().forEach((tr) => tr.stop());
  scanStream = null;
  const box = $("#scanBox"); if (box) box.hidden = true;
  const b = $("#scanBtn"); if (b) b.hidden = false;
}
async function startScan(msgEl) {
  try { scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false }); }
  catch { msgEl.innerHTML = `<div class="err">${t("scan_fail")}</div>`; return; }
  const video = $("#scanVideo"); video.srcObject = scanStream; await video.play();
  $("#scanBox").hidden = false; $("#scanBtn").hidden = true; $("#scanMsg").textContent = t("scan_hint");
  let detector = null;
  if ("BarcodeDetector" in window) { try { detector = new BarcodeDetector({ formats: ["qr_code"] }); } catch { detector = null; } }
  if (!detector) { try { await loadJsQR(); } catch { stopScan(); msgEl.innerHTML = `<div class="err">${t("scan_fail")}</div>`; return; } }
  const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d", { willReadFrequently: true });
  const handle = (text) => {
    if (!text) return false;
    const i = text.indexOf("#v="), j = text.indexOf("#/passport/");
    if (i < 0 && j < 0) { $("#scanMsg").textContent = t("scan_other"); return false; }
    stopScan(); location.hash = text.slice(i >= 0 ? i : j); return true;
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
// "Have a Srijan tag?" box: camera scan + ID / link lookup
function lookupBox() {
  return `<div class="card"><h3>${t("lk_title")}</h3><p class="sub small">${t("lk_sub")}</p>
    <button class="btn line" id="scanBtn" style="width:100%">${ic("camera", "ic sm")} ${t("scan_btn")}</button>
    <div class="scanbox" id="scanBox" hidden><video id="scanVideo" playsinline muted></video><p class="sub small" id="scanMsg"></p><button class="btn sm line" id="scanStop">${t("scan_stop")}</button></div>
    <label for="lkId">${t("lk_id")}</label><div class="withmic"><input id="lkId" placeholder="SRJ-XXXXXXXX"><button class="btn" id="lkBtn">${t("lk_go")}</button></div>
    <div id="lkOut"></div></div>`;
}
function bindLookup() {
  $("#scanBtn").addEventListener("click", () => startScan($("#lkOut")));
  $("#scanStop").addEventListener("click", stopScan);
  const go = () => {
    const v = $("#lkId").value.trim(); if (!v) return;
    const i = v.indexOf("#v="), j = v.indexOf("#/passport/");
    if (i >= 0 || j >= 0) { location.hash = v.slice(i >= 0 ? i : j); return; }
    const id = v.toUpperCase();
    if (db.certs[id]) location.hash = "#/passport/" + encodeURIComponent(id);
    else $("#lkOut").innerHTML = `<div class="err">${t("not_registered")} — ${t("not_registered_sub")}</div>`;
  };
  $("#lkBtn").addEventListener("click", go);
  $("#lkId").addEventListener("keydown", (e) => e.key === "Enter" && go());
}

// ---------- router ----------
const ROUTES = {};
const LIVE = new Set(["", "crafts", "artisans", "passport", "admin"]);
function parseHash() {
  const h = location.hash || "";
  if (h.startsWith("#v=")) return { name: "passport", arg: "", token: h.slice(3) };
  if (h.startsWith("#a=")) { location.replace("#/artisans/" + h.slice(3)); return null; }
  const parts = h.replace(/^#\/?/, "").split("/");
  let arg = "";
  try { arg = decodeURIComponent(parts.slice(1).join("/")); } catch { arg = parts.slice(1).join("/"); }
  return { name: parts[0] || "", arg };
}
let rendering = false;
async function render(live) {
  const r = parseHash(); if (!r) return;
  if (!live) stopScan();
  route = r;
  document.body.classList.remove("menu-open"); $("#burger").setAttribute("aria-expanded", "false");
  document.querySelectorAll("#nav a").forEach((a) => a.classList.toggle("on", a.dataset.r === (r.name || "home") || (r.name === "result" && a.dataset.r === "verify") || (r.name === "certificate" && a.dataset.r === "passport")));
  const fn = ROUTES[r.name] || ROUTES.__404;
  const y = window.scrollY;
  rendering = true;
  try { await fn(view(), r); } catch (e) { console.error(e); view().innerHTML = `<section class="sec"><div class="wrap"><div class="err">${esc(e.message)}</div></div></section>`; }
  rendering = false;
  if (live) window.scrollTo(0, y); else { window.scrollTo(0, 0); }
  const titleEl = view().querySelector("h1");
  document.title = (titleEl && r.name ? titleEl.textContent.trim() + " · " : "") + "Srijan — Art Authenticity Intelligence";
  revealAll();
}
function revealAll() {
  const els = view().querySelectorAll(".reveal:not(.in)");
  if (!("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("in")); return; }
  const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { rootMargin: "0px 0px -8% 0px" });
  els.forEach((e) => io.observe(e));
}
function liveRefresh() {
  renderAcct();
  if (rendering || scanStream || !LIVE.has(route.name) || route.token) return;
  const a = document.activeElement;
  if (a && a.matches && a.matches("input,textarea,select")) return;
  render(true);
}

// ---------- start ----------
async function main() {
  applyLang();
  $("#langSel").value = LANG;
  $("#langSel").addEventListener("change", (e) => setLang(e.target.value));
  $("#burger").addEventListener("click", () => { const o = document.body.classList.toggle("menu-open"); $("#burger").setAttribute("aria-expanded", String(o)); });
  view().innerHTML = `<section class="sec"><div class="wrap center"><p class="sub">${t("loading")}</p></div></section>`;
  db = loadDb();
  remote = await initRemote();
  if (remote) {
    let data = {};
    try { data = await remote.getAll(); } catch (e) { console.warn(e); }
    if (!db) db = { v: 1, artisans: [], products: [], certs: {}, checks: [], reports: [], approvals: {}, reportStatus: {}, admins: {} };
    if (!data.products) await seedDemo(); else { await ensureKey(); mergeRemote(data); saveDb(); }
    remote.listen((d) => { if (d.products) { mergeRemote(d); saveDb(); liveRefresh(); } });
    if (fbAuth) fbAuth.mod.onAuthStateChanged(fbAuth.auth, (u) => { currentUser = u; renderAcct(); if (!rendering && ["login", "admin", "dashboard"].includes(route.name)) render(true); });
  } else {
    if (!db || !db.products) await seedDemo();
    db.approvals = db.approvals || {}; db.reportStatus = db.reportStatus || {}; db.admins = db.admins || {};
    const mb = $("#modebar"); mb.hidden = false; mb.innerHTML = t("mode_local");
  }
  renderAcct();
  window.addEventListener("hashchange", () => render(false));
  render(false);
}
