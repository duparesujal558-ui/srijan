// ================= verification, results, passport, certificate =================
const MARKETS = ["Amazon", "Flipkart", "Meesho", "Etsy", "Instagram", "Facebook Marketplace", "WhatsApp"];
const VCLS = { VERIFIED_ARTISAN: "v-ok", GENUINE_PHOTO: "v-ok", SUSPICIOUS: "v-warn", AI_GENERATED: "v-bad", STOLEN_PHOTO: "v-bad" };

ROUTES.verify = async (el, r) => {
  const pre = CRAFTS.some((c) => c.key === r.arg) ? r.arg : "";
  el.innerHTML = `<section class="phead"><div class="wrap"><p class="eyebrow">${t("vf_e")}</p><h1>${t("n_verify")}</h1><p class="lead">${t("vf_l")}</p></div></section>
  <section class="sec tight"><div class="wrap layout">
    <div class="card">
      <h2>${t("vf_form_h")}</h2>
      <label>${t("vf_photo")}</label>${dropHtml("vFile", t("drop_check"))}
      <div class="samples">${t("vf_try")} <button class="link" id="sStolen">${t("sample_stolen")}</button> · <button class="link" id="sAI">${t("sample_ai")}</button></div>
      <div class="two"><div><label for="vCat">${t("vf_cat")}</label><select id="vCat"><option value="">${t("vf_cat_any")}</option>${craftOptions(pre)}</select></div>
        <div><label for="vClaim">${t("claim_label")} <span class="opt">(${t("optional")})</span></label><select id="vClaim"><option value="">${t("unknown_seller")}</option>
          ${db.artisans.map((a) => `<option value="${esc(a.id)}">${esc(a.name)} — ${esc(craftLabel(a.category, a.craft))}</option>`).join("")}</select></div></div>
      <label for="vTitle">${t("vf_title")} <span class="opt">(${t("optional")})</span></label><input id="vTitle" placeholder="${esc(t("vf_title_ph"))}">
      <div class="two"><div><label for="vUrl">${t("report_url")}</label><input id="vUrl" type="url" placeholder="https://…"></div>
        <div><label for="vPrice">${t("vf_price")} <span class="opt">(${t("optional")})</span></label><input id="vPrice" type="number" min="0" placeholder="₹"></div></div>
      <div class="btnrow" style="margin-top:22px"><button class="btn" id="vRun">${ic("scan")} ${t("vf_run")}</button></div>
      <p class="progress" id="vProg"></p><div id="vErr"></div>
      <div class="note"><b>${t("vf_how_h")}</b><ul><li>${t("vf_how1")}</li><li>${t("vf_how2")}</li><li>${t("vf_how3")}</li></ul></div>
    </div>
    <aside>${lookupBox()}
      <div class="card"><h3>${t("vf_lim_h")}</h3><p class="small sub" style="margin:0">${t("vf_lim_p")}</p></div></aside>
  </div></section>`;
  const pick = picker($("#vFileDrop"), $("#vFile"));
  $("#sStolen").addEventListener("click", async () => { pick.set(await sampleStolen()); $("#vCat").value = "paithani"; });
  $("#sAI").addEventListener("click", async () => { pick.set(await sampleAI()); $("#vCat").value = "paithani"; });
  bindLookup();
  $("#vRun").addEventListener("click", async () => {
    const f = pick.get();
    if (!f) { $("#vErr").innerHTML = `<div class="err">${t("choose_photo")}</div>`; return; }
    const btn = $("#vRun"); btn.disabled = true; btn.textContent = t("analysing"); $("#vErr").innerHTML = ""; $("#vFileDrop").classList.add("scanning");
    try {
      const res = await analyze(f, $("#vClaim").value || null, progressHandler($("#vProg")));
      const url = $("#vUrl").value.trim();
      lastResult = { r: res, photo: imageToDataUrl(res.img, 700), at: nowIso(), meta: { category: $("#vCat").value, title: $("#vTitle").value.trim(),
        url: /^https?:\/\//i.test(url) ? url.slice(0, 300) : "", price: Number($("#vPrice").value) || 0, claim: $("#vClaim").value } };
      db.checks.push(res.verdict); saveDb(); if (remote) remote.push("checks", res.verdict).catch(() => {});
      location.hash = "#/result";
    } catch (e) { $("#vErr").innerHTML = `<div class="err">${esc(e.message)}</div>`; }
    finally { btn.disabled = false; btn.innerHTML = `${ic("scan")} ${t("vf_run")}`; $("#vFileDrop")?.classList.remove("scanning"); }
  });
};

ROUTES.result = async (el) => {
  if (!lastResult) {
    el.innerHTML = `<section class="sec"><div class="wrap center"><h1>${t("rs_none_h")}</h1><p class="lead">${t("rs_none_p")}</p><a class="btn" href="#/verify">${t("n_verify")}</a></div></section>`;
    return;
  }
  const { r, photo, meta, at } = lastResult, L = r.layers;
  const regCert = L.registry.certificate_id && db.certs[L.registry.certificate_id];
  const modelVal = L.model.available ? t("rs_model_val").replace("{p}", (L.model.ai_probability * 100).toFixed(0)) : t("rs_model_off");
  const modelSub = L.model.available ? t("rs_model_sub") : `<span title="${esc(L.model.note || "")}">${t("rs_model_off_sub")}</span>`;
  const fz = [...L.forensics.ai_markers, ...L.forensics.findings];
  const fzVal = L.forensics.ai_markers.length ? t("rs_fz_ai") : fz.length ? t("rs_fz_some") : t("rs_fz_none");
  const fzSub = fz.map(esc).join("<br>") || (L.forensics.no_metadata ? t("rs_fz_nometa") : t("rs_fz_clean"));
  const regVal = L.registry.match ? t("rs_reg_match") : t("rs_reg_none");
  const regSub = L.registry.match ? `${esc(L.registry.product_title)} — ${esc(L.registry.artisan_name)}` : t("rs_reg_none_sub");
  const showReport = ["AI_GENERATED", "STOLEN_PHOTO", "SUSPICIOUS"].includes(r.verdict);
  el.innerHTML = `<section class="phead"><div class="wrap"><div class="crumbs"><a href="#/verify">${t("n_verify")}</a> / ${t("rs_crumb")}</div>
    <h1>${t("rs_h")}</h1><p class="lead">${t("rs_l").replace("{d}", esc(fmtDate(at, true)))}</p></div></section>
  <section class="sec tight"><div class="wrap">
    <div class="resgrid"><div><img class="shot" src="${photo}" alt="${esc(t("rs_checked_photo"))}">
      <table class="kv" style="margin-top:14px"><tbody>
        ${meta.title ? `<tr><td>${t("vf_title")}</td><td>${esc(meta.title)}</td></tr>` : ""}
        <tr><td>${t("vf_cat")}</td><td>${meta.category ? esc(craftLabel(meta.category)) : "—"}</td></tr>
        ${meta.price ? `<tr><td>${t("vf_price")}</td><td>₹${esc(meta.price.toLocaleString("en-IN"))}</td></tr>` : ""}
        ${meta.url ? `<tr><td>${t("report_url")}</td><td><a href="${esc(meta.url)}" target="_blank" rel="noopener noreferrer nofollow">${t("open_link")} ↗</a></td></tr>` : ""}
        <tr><td>${t("rs_fp")}</td><td><code>${esc(r.fingerprint.phash)}</code></td></tr></tbody></table></div>
    <div>
      <div class="verdict ${VCLS[r.verdict] || "v-warn"}"><p class="eyebrow" style="margin-bottom:10px">${t("rs_verdict")}</p>
        <h2>${esc(t("v_" + r.verdict).replace(/^[^\p{L}]+/u, ""))}</h2>
        <div>${t("risk")}: <b>${r.risk_score}</b>/100</div><div class="meter"><i style="width:${r.risk_score}%"></i></div>
        <p style="margin:14px 0 0">${t("vm_" + r.verdict)}</p>
        ${r.reasons.length ? `<ul class="reasons small">${r.reasons.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        ${regCert ? `<div class="btnrow" style="margin-top:16px"><a class="btn sm" href="#/passport/${encodeURIComponent(regCert.id)}">${t("rs_open_passport")}</a></div>` : ""}</div>
      <h3 style="margin-top:30px">${t("rs_ind_h")}</h3>
      <div class="indicators">
        <div class="ind"><h4>${t("l_model")}</h4><div class="val">${modelVal}</div><p>${modelSub}</p></div>
        <div class="ind"><h4>${t("l_forensics")}</h4><div class="val">${fzVal}</div><p>${fzSub}</p></div>
        <div class="ind"><h4>${t("l_registry")}</h4><div class="val">${regVal}</div><p>${regSub}</p></div></div>
      <div class="note warn" style="margin-top:22px"><b>${t("rs_unc_h")}</b><ul><li>${t("rs_unc1")}</li><li>${t("rs_unc2")}</li><li>${t("rs_unc3")}</li><li>${t("rs_unc4")}</li></ul></div>
      <div id="reportBox"></div>
      <div class="btnrow" style="margin-top:22px"><a class="btn line" href="#/verify">${t("rs_again")}</a><a class="btn line" href="#/passport">${t("rs_have_tag")}</a></div>
    </div></div></div></section>`;
  if (showReport) showReportForm(r, meta);
};

function showReportForm(r, meta) {
  const box = $("#reportBox");
  const known = MARKETS.find((m) => meta.url && meta.url.toLowerCase().includes(m.split(" ")[0].toLowerCase()));
  box.innerHTML = `<div class="card" style="margin-top:22px"><h3>${t("report_title")}</h3><p class="sub small">${t("report_sub")}</p>
    <div class="two"><div><label for="rMarket">${t("report_market")}</label><select id="rMarket">${MARKETS.map((m) => `<option${m === known ? " selected" : ""}>${m}</option>`).join("")}<option value="Other">${t("other")}</option></select></div>
    <div><label for="rUrl">${t("report_url")}</label><input id="rUrl" type="url" placeholder="https://…" value="${esc(meta.url || "")}"></div></div>
    <label for="rNote">${t("report_note")}</label><input id="rNote">
    <div class="btnrow" style="margin-top:16px"><button class="btn" id="rBtn">${t("report_btn")}</button></div></div>`;
  $("#rBtn").addEventListener("click", async () => {
    const url = $("#rUrl").value.trim();
    const rep = { id: newId("RPT"), verdict: r.verdict, risk: r.risk_score, marketplace: $("#rMarket").value, url: /^https?:\/\//i.test(url) ? url.slice(0, 300) : "",
      note: $("#rNote").value.trim().slice(0, 300), thumb: imageToDataUrl(r.img, 160), created_at: nowIso(), category: meta.category || "" };
    db.reports = db.reports || []; db.reports.unshift(rep); saveDb();
    try { if (remote) await remote.put("reports/" + rep.id, rep); } catch (e) { console.warn(e); }
    box.innerHTML = `<div class="note ok" style="margin-top:22px">${t("report_done")} <span class="sub">${t("report_review")}</span></div>`;
  });
}

// ---------- product passport ----------
function decodeToken(token) { try { const c = JSON.parse(unutf8b64u(token)); return c && c.p ? c : null; } catch { return null; } }
ROUTES.passport = async (el, r) => {
  if (r.token) {
    const c = decodeToken(r.token);
    if (!c) { el.innerHTML = badPassport(); return; }
    return renderPassport(el, { id: c.p.cert, payload: c.p, sig: c.s, pub: c.k, alg: c.a }, true);
  }
  if (r.arg) {
    const c = db.certs[r.arg.toUpperCase()];
    if (!c) { el.innerHTML = badPassport(r.arg); return; }
    return renderPassport(el, c, false);
  }
  const list = db.products.filter((p) => db.certs[p.cert_id]);
  el.innerHTML = `<section class="phead"><div class="wrap"><p class="eyebrow">${t("pp_e")}</p><h1>${t("n_passport")}</h1><p class="lead">${t("pp_l")}</p></div></section>
  <section class="sec tight"><div class="wrap layout"><div>
    <h2>${t("pp_recent")}</h2>${list.length ? `<div class="grid g2">${list.slice(0, 8).map(workCard).join("")}</div>` : `<div class="empty">${t("no_products")}</div>`}</div>
    <aside>${lookupBox()}<div class="card"><h3>${t("pp_what_h")}</h3><ul class="small lim-list" style="padding-left:18px;margin:0">${[1, 2, 3, 4].map((i) => `<li>${t("pp_what" + i)}</li>`).join("")}</ul></div></aside>
  </div></section>`;
  bindLookup(); bindPrint(el);
};
function badPassport(id) {
  return `<section class="sec"><div class="wrap" style="max-width:720px"><div class="verdict v-bad"><h2>${t("vv_bad_link")}</h2><p style="margin:0">${id ? `<code>${esc(id)}</code> · ` : ""}${t("vv_bad_link_sub")}</p></div>
    <div class="btnrow" style="margin-top:20px"><a class="btn" href="#/passport">${t("pp_search")}</a><a class="btn line" href="#/verify">${t("n_verify")}</a></div></div></section>`;
}
const counted = new Set();
async function renderPassport(el, c, fromQr) {
  const p = c.payload;
  const ok = await verifyPayload(p, c.sig, c.pub, c.alg);
  const local = db.products.find((x) => x.cert_id === p.cert);
  const inRegistry = !!(db.certs[p.cert] && db.certs[p.cert].sig === c.sig);
  if (local && ok && fromQr && !counted.has(p.cert)) { counted.add(p.cert); local.scans = (local.scans || 0) + 1; saveDb(); if (remote) remote.bump("scans/" + p.cert).catch(() => {}); }
  const a = artisanById(p.artisan);
  const as = a ? artisanStatus(a) : null, ps = local ? productStatus(local) : null;
  const sample = local ? isSampleProduct(local) : false;
  const link = certLink(c);
  const ck = (cls, sym, h, s) => `<li><span class="ck ${cls}">${sym}</span><div><b>${h}</b>${s ? `<div class="sub small">${s}</div>` : ""}</div></li>`;
  const stCls = (s) => (s?.k === "approved" || s?.k === "sample" ? "ok" : s?.k === "rejected" ? "bad" : "warn");
  const stSym = (s) => (s?.k === "approved" || s?.k === "sample" ? "✓" : s?.k === "rejected" ? "✕" : "…");
  const ev = (local?.evidence || []).map((e, i) => ({ ...e, i })).sort((x, y) => (x.taken && y.taken ? (x.taken < y.taken ? -1 : 1) : x.i - y.i));
  const overall = !ok ? "v-bad" : (as?.k === "rejected" || ps?.k === "rejected") ? "v-bad" : (as?.k === "pending" || ps?.k === "pending") ? "v-warn" : "v-ok";
  const overallH = !ok ? t("vv_invalid") : (as?.k === "rejected" || ps?.k === "rejected") ? t("pp_rejected") : (as?.k === "pending" || ps?.k === "pending") ? t("pp_pending") : t("vv_genuine");
  el.innerHTML = `<section class="phead"><div class="wrap"><div class="crumbs"><a href="#/passport">${t("n_passport")}</a> / ${esc(p.cert)}</div>
    <div class="verdict ${overall}" style="margin-bottom:26px"><h2>${overallH}</h2><p style="margin:0">${ok ? t("vv_sig_ok") + (inRegistry ? t("vv_in_reg") : "") : t("vv_bad")}</p></div>
    <p class="eyebrow">${t("n_passport")} ${sampleBadge(sample)}</p><h1>${esc(p.title)}</h1>
    <p class="lead">${t("tag_by")} ${a ? `<a href="#/artisans/${encodeURIComponent(a.id)}">${esc(p.artisan_name)}</a>` : esc(p.artisan_name)} · ${esc(p.origin || "")}</p></div></section>
  <section class="sec tight"><div class="wrap passport"><div>
    ${local ? `<div class="pp-hero"><img src="${local.image}" alt="${esc(t("vv_photo_note"))}"></div><p class="sub small" style="margin-top:8px">${t("vv_photo_note")}</p>` : `<div class="note">${t("pp_no_photo")}</div>`}
    <div class="card" style="margin-top:22px"><h2>${t("pp_status_h")}</h2><ul class="checks">
      ${ck(ok ? "ok" : "bad", ok ? "✓" : "✕", ok ? t("pp_sig_ok") : t("pp_sig_bad"), `${esc(c.alg)} · ${t("pp_sig_sub")}`)}
      ${ck(inRegistry ? "ok" : "warn", inRegistry ? "✓" : "!", inRegistry ? t("pp_reg_ok") : t("pp_reg_no"), inRegistry ? "" : t("pp_reg_no_sub"))}
      ${as ? ck(stCls(as), stSym(as), `${t("pp_artisan_st")}: ${esc(as.label)}`, as.ap?.note ? esc(as.ap.note) : as.k === "pending" ? t("pp_pending_sub") : "") : ck("warn", "!", t("pp_artisan_unknown"), "")}
      ${ps ? ck(stCls(ps), stSym(ps), `${t("pp_product_st")}: ${esc(ps.label)}`, ps.ap?.note ? esc(ps.ap.note) : "") : ""}
      ${typeof p.trust === "number" ? ck(p.trust >= 80 ? "ok" : p.trust >= 60 ? "warn" : "bad", p.trust, `${t("trust_title")}: ${p.trust}/100 · ${esc(trustLevel(p.trust)[1])}`, t("trust_note")) : ""}
    </ul></div>
    ${typeof p.trust === "number" && Array.isArray(p.tb) ? `<div class="card">${trustBlock(p.trust, p.tb)}</div>` : ""}
    <div class="card"><h2>${t("pp_details_h")}</h2><table class="kv"><tbody>
      <tr><td>${t("f_artisan")}</td><td><b>${esc(p.artisan_name)}</b>${a ? ` · <a href="#/artisans/${encodeURIComponent(a.id)}">${t("vv_all_works")}</a>` : ""}</td></tr>
      <tr><td>${t("vv_made_in")}</td><td>${esc(p.origin || "—")}</td></tr>
      <tr><td>${t("f_craft")}</td><td>${esc(p.category ? craftLabel(p.category, p.craft) : p.craft)}</td></tr>
      <tr><td>${t("f_materials")}</td><td>${esc(p.materials || "—")}</td></tr>
      <tr><td>${t("f_days")}</td><td>${esc(p.days || "—")}</td></tr>
      <tr><td>${t("f_process")}</td><td>${esc(p.process || "—")}</td></tr>
      <tr><td>${t("vv_issued")}</td><td>${esc(fmtDate(p.issued, true))}</td></tr>
      ${local?.video ? `<tr><td>${t("pp_video")}</td><td><a href="${esc(local.video)}" target="_blank" rel="noopener noreferrer nofollow">${t("open_link")} ↗</a></td></tr>` : ""}
    </tbody></table></div>
    <div class="card"><h2>${t("journey")}</h2>${ev.length || local ? `<ol class="timeline">
      ${ev.map((e) => `<li><h4>${esc(t("ev_" + e.stage))}</h4><time>${e.taken ? esc(fmtDate(e.taken, true)) + " · " + t("pp_taken") : t("pp_no_time")}</time><img src="${e.image}" alt="${esc(t("ev_" + e.stage))}" loading="lazy"></li>`).join("")}
      <li><h4>${t("pp_final")}</h4><time>${esc(fmtDate(p.issued, true))} · ${t("pp_sealed")}</time>${local ? `<img src="${local.image}" alt="${esc(p.title)}" loading="lazy">` : ""}</li></ol>
      ${!ev.length ? `<p class="sub small">${t("pp_no_ev")}</p>` : ""}` : `<p class="sub">${t("pp_no_ev")}</p>`}</div>
  </div>
  <aside><div class="pp-id"><h3>${t("n_passport")}</h3><img class="qr" src="${qrDataUrl(link, 4)}" alt="QR"><code>${esc(p.cert)}</code>
    <a class="btn gold" href="#/certificate/${encodeURIComponent(p.cert)}">${t("pp_cert_btn")}</a>
    ${inRegistry ? `<button class="btn line" data-print="${esc(p.cert)}">${t("print_tag_s")}</button>` : ""}
    <button class="btn line" id="ppCopy">${t("pp_copy")}</button></div>
    <div class="card" style="margin-top:22px"><h3>${t("pp_tech_h")}</h3><table class="kv small"><tbody>
      <tr><td>${t("vv_sig")}</td><td><code>${esc(String(c.sig).slice(0, 24))}…</code></td></tr>
      <tr><td>${t("vv_key")}</td><td><code>${esc(String(c.pub).slice(0, 16))}…</code></td></tr>
      <tr><td>${t("vv_fp")}</td><td><code>${esc(p.img_phash)}</code></td></tr></tbody></table></div>
    <div class="card"><h3>${t("pp_what_h")}</h3><ul class="small lim-list" style="padding-left:18px;margin:0">${[1, 2, 3, 4].map((i) => `<li>${t("pp_what" + i)}</li>`).join("")}</ul></div></aside>
  </div></section>`;
  bindPrint(el);
  $("#ppCopy").addEventListener("click", async () => { try { await navigator.clipboard.writeText(link); toast(t("copied")); } catch { prompt(t("pp_copy"), link); } });
}

// ---------- printable certificate ----------
ROUTES.certificate = async (el, r) => {
  const c = db.certs[(r.arg || "").toUpperCase()];
  if (!c) { el.innerHTML = badPassport(r.arg); return; }
  const p = c.payload, ok = await verifyPayload(p, c.sig, c.pub, c.alg);
  const a = artisanById(p.artisan), local = db.products.find((x) => x.cert_id === p.cert);
  const as = a ? artisanStatus(a) : null;
  el.innerHTML = `<div class="certpage"><div class="wrap">
    <div class="btnrow noprint" style="justify-content:space-between;margin-bottom:20px"><a href="#/passport/${encodeURIComponent(p.cert)}">← ${t("pp_back")}</a>
      <button class="btn" id="cPrint">${t("cert_print")}</button></div>
    ${!ok ? `<div class="verdict v-bad noprint" style="margin-bottom:20px"><h2>${t("vv_invalid")}</h2>${t("vv_bad")}</div>` : ""}
    <div class="certificate"><div class="inner"><span class="corner c1"></span><span class="corner c2"></span><span class="corner c3"></span><span class="corner c4"></span>
      <div class="seal">${t("cert_seal")}</div>
      <div class="ctop"><img src="${$(".brand img").src}" alt=""><small>SRIJAN · Art Authenticity Intelligence</small></div>
      <h1>${t("cert_h")}</h1><p class="certify">${t("cert_certify")}</p>
      <p class="ptitle">${esc(p.title)}</p>
      <p class="pby">${t("tag_by")} <b>${esc(p.artisan_name)}</b>${p.origin ? ` · ${esc(p.origin)}` : ""}</p>
      <div class="cgrid">
        <table class="kv"><tbody><tr><td>${t("cert_id")}</td><td><b>${esc(p.cert)}</b></td></tr><tr><td>${t("f_craft")}</td><td>${esc(p.category ? craftLabel(p.category, p.craft) : p.craft)}</td></tr>
          <tr><td>${t("f_materials")}</td><td>${esc(p.materials || "—")}</td></tr><tr><td>${t("f_days")}</td><td>${esc(p.days || "—")}</td></tr></tbody></table>
        <table class="kv"><tbody><tr><td>${t("vv_issued")}</td><td>${esc(fmtDate(p.issued))}</td></tr>
          <tr><td>${t("trust_title")}</td><td>${typeof p.trust === "number" ? `<b>${p.trust}/100</b> · ${esc(trustLevel(p.trust)[1])}` : "—"}</td></tr>
          <tr><td>${t("pp_artisan_st")}</td><td>${as ? esc(as.label) : "—"}</td></tr>
          <tr><td>${t("vv_sig")}</td><td>${esc(c.alg)} · ${ok ? t("cert_sig_ok") : t("cert_sig_bad")}</td></tr></tbody></table>
        <div class="cqr"><img src="${qrDataUrl(certLink(c), 4)}" alt="QR"><span>${t("tag_scan")}</span></div></div>
      <p class="disc">${t("cert_disc")}${local && isSampleProduct(local) ? " · " + t("sample_data") : ""}</p>
    </div></div></div></div>`;
  $("#cPrint").addEventListener("click", () => window.print());
};
