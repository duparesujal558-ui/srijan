// ================= administrator dashboard =================
// Approvals are written to srijan/approvals and srijan/reportStatus. The Firebase
// security rules only accept those writes from accounts listed in srijan/admins,
// so the buttons below cannot be abused from a browser console.
let adminTab = "overview";
ROUTES.admin = async (el) => {
  const head = `<section class="phead"><div class="wrap"><p class="eyebrow">${t("adm_e")}</p><h1>${t("n_admin")}</h1><p class="lead">${t("adm_l")}</p></div></section>`;
  if (remote && !fbAuth) { el.innerHTML = head + `<section class="sec tight"><div class="wrap"><div class="note warn">${t("au_unavailable")}</div></div></section>`; return; }
  if (remote && !currentUser) {
    el.innerHTML = head + `<section class="sec tight"><div class="wrap" style="max-width:720px"><div class="card"><h2>${t("adm_signin_h")}</h2><p>${t("adm_signin_p")}</p><a class="btn" href="#/login">${t("n_login")}</a></div></div></section>`;
    return;
  }
  if (!isAdmin()) {
    el.innerHTML = head + `<section class="sec tight"><div class="wrap" style="max-width:820px">${remote ? `<div class="card"><h2>${t("adm_not_h")}</h2><p>${t("adm_not_p")}</p>
      <p>UID: <code>${esc(currentUser.uid)}</code> <button class="link" id="cpUid">${t("copy")}</button></p>
      <ol class="small">${[1, 2, 3].map((i) => `<li style="margin:6px 0">${t("adm_setup" + i).replace("{uid}", `<code>${esc(currentUser.uid)}</code>`)}</li>`).join("")}</ol></div>`
      : `<div class="card"><h2>${t("adm_local_h")}</h2><p>${t("adm_local_p")}</p><button class="btn" id="localAdm">${t("adm_local_btn")}</button></div>`}</div></section>`;
    $("#cpUid")?.addEventListener("click", async () => { try { await navigator.clipboard.writeText(currentUser.uid); toast(t("copied")); } catch {} });
    $("#localAdm")?.addEventListener("click", () => { try { sessionStorage.setItem("srijan_local_admin", "1"); } catch {} renderAcct(); render(true); });
    return;
  }
  const pendA = db.artisans.filter((a) => artisanStatus(a).k === "pending");
  const pendP = db.products.filter((p) => productStatus(p).k === "pending");
  const openR = (db.reports || []).filter((r) => !db.reportStatus?.[r.id]);
  const tabs = [["overview", t("adm_t_over"), null], ["artisans", t("adm_t_art"), pendA.length], ["products", t("adm_t_prod"), pendP.length], ["reports", t("adm_t_rep"), openR.length]];
  el.innerHTML = head + `<section class="sec tight"><div class="wrap">
    ${!remote ? `<div class="note warn">${t("adm_local_note")} <button class="link" id="leaveAdm">${t("adm_local_exit")}</button></div>` : `<p class="sub small">${t("adm_as")} <b>${esc(currentUser.email)}</b></p>`}
    <div class="tabs">${tabs.map(([k, l, n]) => `<button data-t="${k}" class="${adminTab === k ? "on" : ""}">${l}${n != null ? ` <span class="n">${n}</span>` : ""}</button>`).join("")}</div>
    <div id="admBody"></div></div></section>`;
  $("#leaveAdm")?.addEventListener("click", () => { try { sessionStorage.removeItem("srijan_local_admin"); } catch {} renderAcct(); render(true); });
  el.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => { adminTab = b.dataset.t; render(true); }));
  const body = $("#admBody");
  if (adminTab === "overview") adminOverview(body);
  if (adminTab === "artisans") adminArtisans(body);
  if (adminTab === "products") adminProducts(body);
  if (adminTab === "reports") adminReports(body);
};

function barsHtml(obj, label, cls = "") {
  const ent = Object.entries(obj).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...ent.map((e) => e[1]));
  return ent.length ? `<div class="bars">${ent.map(([k, n]) => `<div class="bar"><span>${esc(label(k))}</span><i><u class="${typeof cls === "function" ? cls(k) : cls}" style="width:${(100 * n) / max}%"></u></i><em>${n}</em></div>`).join("")}</div>` : `<p class="sub">${t("adm_nodata")}</p>`;
}
const countBy = (arr, f) => arr.reduce((m, x) => { const k = f(x); m[k] = (m[k] || 0) + 1; return m; }, {});
function adminOverview(body) {
  const A = db.artisans, P = db.products, R = db.reports || [];
  body.innerHTML = `${statsHtml([[A.length, t("adm_s_art")], [A.filter((a) => artisanStatus(a).k === "approved").length, t("st_approved")], [A.filter((a) => artisanStatus(a).k === "pending").length, t("st_pending")],
      [P.length, t("im_passports")], [R.filter((r) => !db.reportStatus?.[r.id]).length, t("adm_s_open")]], true)}
    <div class="grid g2" style="margin-top:32px">
      <div class="card"><h3>${t("adm_c_checks")}</h3>${barsHtml(countBy(db.checks, (v) => v), (k) => t("v_" + k).replace(/^[^\p{L}]+/u, ""), (k) => (["AI_GENERATED", "STOLEN_PHOTO"].includes(k) ? "r" : k === "SUSPICIOUS" ? "g" : ""))}</div>
      <div class="card"><h3>${t("adm_c_market")}</h3>${barsHtml(countBy(R, (r) => r.marketplace || "Other"), (k) => (k === "Other" ? t("other") : k), "r")}</div>
      <div class="card"><h3>${t("adm_c_craft")}</h3>${barsHtml(countBy(P, (p) => productCraft(p)?.key || "other"), (k) => craftLabel(k), "g")}</div>
      <div class="card"><h3>${t("adm_c_trust")}</h3>${barsHtml(countBy(P.filter((p) => typeof p.trust === "number"), (p) => trustLevel(p.trust)[1]), (k) => k)}</div></div>
    <p class="sub small">${t("adm_counts_note")}</p>`;
}
function reviewActions(id, cur) {
  return `<div class="acts"><input placeholder="${esc(t("adm_note_ph"))}" data-note="${esc(id)}" aria-label="${esc(t("adm_note_ph"))}">
    <button class="btn sm ok" data-ap="${esc(id)}" data-s="approved"${cur === "approved" ? " disabled" : ""}>✓ ${t("adm_approve")}</button>
    <button class="btn sm danger" data-ap="${esc(id)}" data-s="rejected"${cur === "rejected" ? " disabled" : ""}>✕ ${t("adm_reject")}</button></div>`;
}
function bindReview(body) {
  body.querySelectorAll("[data-ap]").forEach((b) => b.addEventListener("click", async () => {
    const id = b.dataset.ap, note = body.querySelector(`[data-note="${CSS.escape(id)}"]`)?.value || "";
    b.disabled = true;
    if (await setApproval(id, b.dataset.s, note)) { toast(b.dataset.s === "approved" ? t("adm_done_ok") : t("adm_done_rej")); render(true); } else b.disabled = false;
  }));
}
function filterBar(id, cur) {
  return `<div class="filters"><select id="${id}"><option value="pending"${cur === "pending" ? " selected" : ""}>${t("st_pending")}</option><option value="approved"${cur === "approved" ? " selected" : ""}>${t("st_approved")}</option>
    <option value="rejected"${cur === "rejected" ? " selected" : ""}>${t("st_rejected")}</option><option value="sample"${cur === "sample" ? " selected" : ""}>${t("st_sample_ok")}</option><option value="all"${cur === "all" ? " selected" : ""}>${t("all_status")}</option></select></div>`;
}
let admArtF = "pending", admProdF = "pending";
function adminArtisans(body) {
  const list = db.artisans.filter((a) => admArtF === "all" || artisanStatus(a).k === admArtF).slice().reverse();
  body.innerHTML = filterBar("fA", admArtF) + `<div class="card">${list.map((a) => { const s = artisanStatus(a), n = artisanStats(a).works.length; return `<div class="review">
    ${avatarHtml(a)}<div><h3 style="margin:0">${esc(a.name)} ${sampleBadge(isSampleArtisan(a))}</h3>
      <p class="sub small" style="margin:2px 0 6px">${esc(craftLabel(a.category, a.craft))}${a.craft && a.craft !== craftLabel(a.category, a.craft) ? ` · ${esc(a.craft)}` : ""} · 📍 ${esc(placeOf(a) || "—")}${a.experience ? ` · ${esc(a.experience)} ${t("adm_years")}` : ""} · ${n} ${t("works_n")} · ${esc(fmtDate(a.created_at))}</p>
      ${a.bio ? `<p class="small" style="margin:0 0 6px">“${esc(a.bio)}”</p>` : ""}
      <div class="btnrow" style="gap:8px">${badge(s)}${a.owner ? `<span class="badge b-mute">${t("adm_has_acct")}</span>` : `<span class="badge b-mute">${t("adm_no_acct")}</span>`}${a.has_phone || a.phone ? `<span class="badge b-mute">${t("adm_phone")}</span>` : ""}</div>
      ${a.portfolio && a.portfolio.length ? `<div class="ev">${a.portfolio.map((src) => `<img src="${src}" alt="">`).join("")}</div>` : `<p class="sub small" style="margin:8px 0 0">${t("adm_no_port")}</p>`}
      ${s.ap ? `<p class="sub small" style="margin:8px 0 0">${esc(s.label)} · ${esc(s.ap.by)} · ${esc(fmtDate(s.ap.at, true))}${s.ap.note ? ` — “${esc(s.ap.note)}”` : ""}</p>` : ""}
      <a class="small" href="#/artisans/${encodeURIComponent(a.id)}">${t("view_profile")} →</a></div>
    ${reviewActions(a.id, s.ap?.status)}</div>`; }).join("") || `<p class="sub" style="margin:0">${t("adm_empty")}</p>`}</div>`;
  $("#fA").addEventListener("change", (e) => { admArtF = e.target.value; adminArtisans(body); });
  bindReview(body);
}
function adminProducts(body) {
  const list = db.products.filter((p) => admProdF === "all" || productStatus(p).k === admProdF);
  body.innerHTML = filterBar("fP", admProdF) + `<div class="card">${list.map((p) => { const s = productStatus(p), a = artisanById(p.artisan_id); return `<div class="review">
    <img src="${p.image}" alt="" style="width:110px;height:110px;object-fit:cover;border-radius:var(--r)"><div>
      <h3 style="margin:0">${esc(p.title)} ${sampleBadge(isSampleProduct(p))}</h3>
      <p class="sub small" style="margin:2px 0 6px">${esc(a?.name || "?")} (${a ? esc(artisanStatus(a).label) : "—"}) · ${esc(craftLabel(productCraft(p)?.key, p.craft))} · ${esc(p.cert_id)} · ${esc(fmtDate(p.created_at))}</p>
      <div class="btnrow" style="gap:8px">${badge(s)}${typeof p.trust === "number" ? `<span class="tpill ${trustLevel(p.trust)[0]}">${t("trust_short")} ${p.trust}/100</span>` : ""}<span class="badge b-mute">${(p.evidence || []).length} ${t("adm_ev")}</span></div>
      ${p.making_process ? `<p class="small" style="margin:8px 0 0">${esc(p.making_process)}</p>` : ""}
      ${(p.evidence || []).length ? `<div class="ev">${p.evidence.map((e) => `<img src="${e.image}" alt="${esc(t("ev_" + e.stage))}" title="${esc(t("ev_" + e.stage))}${e.taken ? " · " + esc(fmtDate(e.taken, true)) : ""}">`).join("")}</div>` : ""}
      ${p.video ? `<p class="small" style="margin:8px 0 0"><a href="${esc(p.video)}" target="_blank" rel="noopener noreferrer nofollow">${t("pp_video")} ↗</a></p>` : ""}
      ${s.ap ? `<p class="sub small" style="margin:8px 0 0">${esc(s.label)} · ${esc(s.ap.by)} · ${esc(fmtDate(s.ap.at, true))}${s.ap.note ? ` — “${esc(s.ap.note)}”` : ""}</p>` : ""}
      <a class="small" href="#/passport/${encodeURIComponent(p.cert_id)}">${t("open_passport")} →</a></div>
    ${reviewActions(p.id, s.ap?.status)}</div>`; }).join("") || `<p class="sub" style="margin:0">${t("adm_empty")}</p>`}</div>`;
  $("#fP").addEventListener("change", (e) => { admProdF = e.target.value; adminProducts(body); });
  bindReview(body);
}
function adminReports(body) {
  const R = db.reports || [];
  body.innerHTML = `<div class="card">${R.map((r) => { const st = db.reportStatus?.[r.id]; return `<div class="review">
    <img src="${r.thumb}" alt="" style="width:90px;height:90px;object-fit:cover;border-radius:var(--r)"><div>
      <h3 style="margin:0">${esc(t("v_" + r.verdict).replace(/^[^\p{L}]+/u, ""))}</h3>
      <p class="sub small" style="margin:2px 0 6px">${t("risk")} ${esc(r.risk)}/100 · ${esc(r.marketplace === "Other" ? t("other") : r.marketplace)} · ${esc(fmtDate(r.created_at, true))}${r.category ? ` · ${esc(craftLabel(r.category))}` : ""}</p>
      ${r.url ? `<p class="small" style="margin:0"><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer nofollow">${esc(r.url.slice(0, 70))} ↗</a></p>` : ""}
      ${r.note ? `<p class="small" style="margin:4px 0 0">“${esc(r.note)}”</p>` : ""}
      <div style="margin-top:8px">${st ? `<span class="badge ${st.status === "confirmed" ? "b-bad" : "b-mute"}">${st.status === "confirmed" ? t("rp_confirmed") : t("rp_dismissed")}</span> <span class="sub small">${esc(st.by)} · ${esc(fmtDate(st.at, true))}</span>` : `<span class="badge b-warn">${t("rp_open")}</span>`}</div></div>
    <div class="acts"><button class="btn sm danger" data-rs="${esc(r.id)}" data-s="confirmed"${st?.status === "confirmed" ? " disabled" : ""}>${t("rp_confirm")}</button>
      <button class="btn sm line" data-rs="${esc(r.id)}" data-s="dismissed"${st?.status === "dismissed" ? " disabled" : ""}>${t("rp_dismiss")}</button></div></div>`; }).join("") || `<p class="sub" style="margin:0">${t("reports_empty")}</p>`}</div>`;
  body.querySelectorAll("[data-rs]").forEach((b) => b.addEventListener("click", async () => {
    b.disabled = true; if (await setReportStatus(b.dataset.rs, b.dataset.s)) { toast(t("adm_saved")); render(true); } else b.disabled = false;
  }));
}
