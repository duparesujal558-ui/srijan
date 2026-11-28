const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function api(path, opts = {}) {
  const r = await fetch(path, opts);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    const d = body.detail;
    const err = new Error(typeof d === "string" ? d : d?.message || "Request failed");
    err.detail = d;
    throw err;
  }
  return body;
}

// ---------- tabs ----------
document.querySelectorAll("nav button").forEach((b) =>
  b.addEventListener("click", () => {
    document.querySelectorAll("nav button").forEach((x) => x.classList.remove("active"));
    document.querySelectorAll(".tab").forEach((x) => x.classList.remove("active"));
    b.classList.add("active");
    $("#" + b.dataset.tab).classList.add("active");
    if (b.dataset.tab === "dash") loadDash();
  })
);

// ---------- image pickers ----------
function picker(dropSel, fileSel) {
  const drop = $(dropSel), input = $(fileSel);
  let file = null;
  const show = (f) => {
    file = f;
    drop.classList.add("has");
    drop.innerHTML = `<img src="${URL.createObjectURL(f)}" alt="preview"><div style="margin-top:8px">${esc(f.name)}</div>`;
  };
  drop.addEventListener("click", () => input.click());
  input.addEventListener("change", () => input.files[0] && show(input.files[0]));
  drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("has"); });
  drop.addEventListener("drop", (e) => { e.preventDefault(); e.dataTransfer.files[0] && show(e.dataTransfer.files[0]); });
  return () => file;
}
const checkFile = picker("#checkDrop", "#checkFile");
const certFile = picker("#certDrop", "#certFile");

// ---------- voice input (free Web Speech API, works in Chrome) ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
document.querySelectorAll(".mic").forEach((m) => {
  if (!SR) { m.title = "Voice input needs Chrome"; m.disabled = true; return; }
  m.addEventListener("click", (e) => {
    e.preventDefault();
    const rec = new SR();
    rec.lang = $("#voiceLang").value;
    rec.interimResults = false;
    const target = $("#" + m.dataset.for);
    m.classList.add("on"); m.textContent = "● listening";
    rec.onresult = (ev) => {
      const t = ev.results[0][0].transcript;
      target.value = target.value ? target.value + " " + t : t;
    };
    rec.onend = () => { m.classList.remove("on"); m.textContent = "🎤 speak"; };
    rec.start();
  });
});

// ---------- dashboard ----------
async function loadDash() {
  const [s, products, h] = await Promise.all([api("/api/stats"), api("/api/products"), api("/api/health")]);
  const tiles = [
    ["artisans", "Artisans registered"], ["certificates", "Certificates issued"],
    ["scans", "Buyer verifications"], ["fakes_flagged", "Fakes flagged"],
  ];
  $("#stats").innerHTML = tiles.map(([k, l]) => `<div class="stat"><b>${s[k]}</b><span>${l}</span></div>`).join("");
  $("#products").innerHTML = products.length
    ? products.map((p) => `<tr><td><img src="/uploads/${esc(p.image_path)}" alt=""></td>
        <td><b>${esc(p.title)}</b><br><span class="pill">${esc(p.craft)}</span></td>
        <td>${esc(p.artisan_name)}</td>
        <td><a href="/verify/${esc(p.certificate_id)}" target="_blank">${esc(p.certificate_id)}</a></td>
        <td>${p.scans ?? 0}</td></tr>`).join("")
    : `<tr><td colspan="5" class="sub">No products yet — register an artisan, then certify a product.</td></tr>`;
  const d = h.detector;
  $("#health").innerHTML = `AI model <code>${esc(d.model)}</code>: ${d.loaded ? "✅ loaded" : "⚠️ not loaded (forensics + registry layers still active)"}<br>
    Signing public key: <code>${esc(h.public_key)}</code>`;
  loadArtisans();
}

async function loadArtisans() {
  const list = await api("/api/artisans");
  const opts = list.map((a) => `<option value="${esc(a.id)}">${esc(a.name)} — ${esc(a.craft)} (${esc(a.id)})</option>`).join("");
  $("#pArtisan").innerHTML = opts || `<option value="">Register an artisan first</option>`;
  $("#checkClaim").innerHTML = `<option value="">— unknown seller —</option>` + opts;
}

// ---------- check listing ----------
const VERDICTS = {
  VERIFIED_ARTISAN: ["v-ok", "✅ Verified artisan product"],
  GENUINE_PHOTO: ["v-ok", "🟢 Looks like a genuine photo"],
  SUSPICIOUS: ["v-warn", "🟡 Suspicious — ask for a certificate"],
  AI_GENERATED: ["v-bad", "🔴 Likely AI-generated"],
  STOLEN_PHOTO: ["v-bad", "🔴 Stolen artisan photo"],
};
function renderVerdict(r) {
  const [cls, title] = VERDICTS[r.verdict] || ["v-warn", r.verdict];
  const L = r.layers;
  const model = L.model.available ? `${(L.model.ai_probability * 100).toFixed(0)}% AI probability` : "offline";
  const reg = L.registry.match
    ? `Matches <b>${esc(L.registry.product_title)}</b> by ${esc(L.registry.artisan_name)}` +
      (L.registry.certificate_id ? ` · <a href="/verify/${esc(L.registry.certificate_id)}" target="_blank">certificate</a>` : "")
    : "No match in registry";
  const fz = [...L.forensics.ai_markers, ...L.forensics.findings].map(esc).join("<br>") || (L.forensics.no_metadata ? "No metadata (often stripped by marketplaces)" : "Nothing notable");
  return `<div class="verdict ${cls}">
    <h3>${title}</h3>
    <div>Risk score: <b>${r.risk_score}</b>/100</div>
    <div class="meter"><i style="width:${r.risk_score}%"></i></div>
    <ul class="reasons">${r.reasons.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
    <div class="layers">
      <div class="layer"><b>1 · AI model</b>${model}</div>
      <div class="layer"><b>2 · File forensics</b>${fz}</div>
      <div class="layer"><b>3 · Artisan registry</b>${reg}</div>
    </div></div>`;
}
$("#checkBtn").addEventListener("click", async () => {
  const f = checkFile();
  if (!f) return ($("#checkOut").innerHTML = `<div class="err">Choose a photo first.</div>`);
  const btn = $("#checkBtn"); btn.disabled = true; btn.textContent = "Analysing…";
  try {
    const fd = new FormData();
    fd.append("image", f);
    fd.append("claimed_artisan_id", $("#checkClaim").value);
    $("#checkOut").innerHTML = renderVerdict(await api("/api/check", { method: "POST", body: fd }));
  } catch (e) {
    $("#checkOut").innerHTML = `<div class="err">${esc(e.message)}</div>`;
  } finally { btn.disabled = false; btn.textContent = "Analyse listing"; }
});

// ---------- register artisan ----------
$("#artisanBtn").addEventListener("click", async () => {
  const body = {
    name: $("#aName").value, craft: $("#aCraft").value, village: $("#aVillage").value,
    district: $("#aDistrict").value, state: $("#aState").value, phone: $("#aPhone").value,
    bio: $("#aBio").value, language: $("#voiceLang").value,
  };
  try {
    const a = await api("/api/artisans", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    $("#artisanOut").innerHTML = `<div class="verdict v-ok"><h3>✅ ${esc(a.name)} registered</h3>Artisan ID: <code>${esc(a.id)}</code> — now certify their products.</div>`;
    loadArtisans();
  } catch (e) { $("#artisanOut").innerHTML = `<div class="err">${esc(e.message)}</div>`; }
});

// ---------- certify ----------
$("#certBtn").addEventListener("click", async () => {
  const f = certFile();
  if (!f) return ($("#certOut").innerHTML = `<div class="err">Add the original photo.</div>`);
  if (!$("#pArtisan").value || !$("#pTitle").value) return ($("#certOut").innerHTML = `<div class="err">Pick an artisan and enter a title.</div>`);
  const fd = new FormData();
  fd.append("artisan_id", $("#pArtisan").value);
  fd.append("title", $("#pTitle").value);
  fd.append("materials", $("#pMaterials").value);
  fd.append("making_process", $("#pProcess").value);
  fd.append("days_to_make", $("#pDays").value || 0);
  fd.append("price_inr", $("#pPrice").value || 0);
  fd.append("image", f);
  const btn = $("#certBtn"); btn.disabled = true; btn.textContent = "Screening & signing…";
  try {
    const r = await api("/api/products", { method: "POST", body: fd });
    $("#certOut").innerHTML = `<div class="verdict v-ok"><div class="cert">
      <img class="qr" src="${r.qr_url}" alt="QR certificate">
      <div><h3>📜 Certificate ${esc(r.certificate_id)}</h3>
      Photo passed screening and is sealed with an Ed25519 digital signature.<br>
      <a href="${esc(r.verify_url)}" target="_blank">Open buyer verification page →</a><br>
      <a href="${r.qr_url}" download="${esc(r.certificate_id)}.png">Download QR tag</a></div></div></div>`;
  } catch (e) {
    const chk = e.detail?.check;
    $("#certOut").innerHTML = `<div class="err">⛔ ${esc(e.message)}</div>` + (chk ? renderVerdict(chk) : "");
  } finally { btn.disabled = false; btn.textContent = "Issue certificate"; }
});

// ---------- verify ----------
$("#vBtn").addEventListener("click", () => {
  const id = $("#vId").value.trim();
  if (id) window.open("/verify/" + encodeURIComponent(id), "_blank");
});

loadDash();
