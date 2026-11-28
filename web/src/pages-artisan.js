// ================= artisan pages: registration, directory, profile, dashboard, login =================
ROUTES.register = async (el) => {
  const needLogin = remote && fbAuth && !currentUser;
  el.innerHTML = `<section class="phead"><div class="wrap"><p class="eyebrow">${t("rg_e")}</p><h1>${t("rg_h")}</h1><p class="lead">${t("rg_l")}</p></div></section>
  <section class="sec tight"><div class="wrap layout">
    <div class="card">
      ${needLogin ? `<div class="note">${t("rg_login_hint")} <a href="#/login">${t("n_login")} →</a></div>` : ""}
      <h2>${t("rg_s1")}</h2>${voiceSelect()}
      <label for="aName">${t("f_name")} *</label><div class="withmic"><input id="aName" autocomplete="name"><button class="mic" data-for="aName">${t("speak")}</button></div>
      <div class="two"><div><label for="aCat">${t("f_craft")} *</label><select id="aCat"><option value="">${t("choose")}</option>${craftOptions("")}</select></div>
        <div><label for="aCraft">${t("rg_craft_detail")} <span class="opt">(${t("optional")})</span></label><input id="aCraft" placeholder="${esc(t("rg_craft_ph"))}"></div></div>
      <div class="three"><div><label for="aVillage">${t("f_village")} *</label><input id="aVillage"></div><div><label for="aDistrict">${t("f_district")} *</label><input id="aDistrict"></div>
        <div><label for="aState">${t("f_state")} *</label><input id="aState" value="Maharashtra"></div></div>
      <div class="two"><div><label for="aExp">${t("rg_exp")}</label><input id="aExp" type="number" min="0" max="80" placeholder="10"></div>
        <div><label for="aPhone">${t("f_phone")} <span class="opt">(${t("rg_phone_priv")})</span></label><input id="aPhone" type="tel" autocomplete="tel"></div></div>
      <label for="aBio">${t("f_bio")}</label><div class="withmic"><textarea id="aBio" placeholder="${esc(t("rg_bio_ph"))}"></textarea><button class="mic" data-for="aBio">${t("speak")}</button></div>
      <hr class="rule"><h2>${t("rg_s2")}</h2><p class="sub small">${t("rg_port_l")}</p>
      <div class="drop small" id="portDrop" tabindex="0" role="button">${ic("upload", "di")}<span>${t("rg_port_drop")}</span></div><input type="file" id="portFile" accept="image/*" multiple hidden>
      <div class="thumbrow" id="portThumbs"></div>
      <hr class="rule"><h2>${t("rg_s3")}</h2>
      <label style="display:flex;gap:10px;font-weight:400;align-items:flex-start"><input type="checkbox" id="aConsent" style="width:auto;margin-top:4px"> <span>${t("rg_consent")}</span></label>
      <div class="btnrow" style="margin-top:20px"><button class="btn" id="aSubmit">${t("rg_submit")}</button></div><div id="aOut"></div>
    </div>
    <aside><div class="card"><h3>${t("rg_next_h")}</h3><ol class="small" style="padding-left:18px;margin:0">${[1, 2, 3, 4].map((i) => `<li style="margin:8px 0">${t("rg_next" + i)}</li>`).join("")}</ol></div>
      <div class="card"><h3>${t("rg_priv_h")}</h3><p class="small sub" style="margin:0">${t("rg_priv_p")}</p></div></aside>
  </div></section>`;
  bindVoice(el);
  let port = [];
  const addFiles = async (files) => {
    for (const f of [...files].filter((x) => x.type.startsWith("image/")).slice(0, 3 - port.length)) {
      try { port.push(imageToDataUrl(await blobToImage(f), 480)); } catch { /* skip unreadable */ }
    }
    $("#portThumbs").innerHTML = port.map((src, i) => `<img src="${src}" alt="${t("rg_s2")} ${i + 1}">`).join("") + (port.length ? `<button class="link" id="portClear">${t("clear")}</button>` : "");
    $("#portClear")?.addEventListener("click", () => { port = []; $("#portThumbs").innerHTML = ""; });
  };
  $("#portDrop").addEventListener("click", () => $("#portFile").click());
  $("#portFile").addEventListener("change", () => addFiles($("#portFile").files));
  $("#portDrop").addEventListener("dragover", (e) => e.preventDefault());
  $("#portDrop").addEventListener("drop", (e) => { e.preventDefault(); addFiles(e.dataTransfer.files); });
  $("#aSubmit").addEventListener("click", async () => {
    const v = (id) => $("#" + id).value.trim();
    const cat = v("aCat");
    if (!v("aName") || !cat || !v("aVillage") || !v("aDistrict") || !v("aState")) { $("#aOut").innerHTML = `<div class="err">${t("rg_need")}</div>`; return; }
    if (!$("#aConsent").checked) { $("#aOut").innerHTML = `<div class="err">${t("rg_need_consent")}</div>`; return; }
    const craft = v("aCraft") || (cat === "other" ? t("other_craft") : I18N.en["c_" + cat]);
    const a = { id: newId("ART"), name: v("aName").slice(0, 80), craft: craft.slice(0, 80), category: cat, village: v("aVillage").slice(0, 80), district: v("aDistrict").slice(0, 80),
      state: v("aState").slice(0, 60), experience: Math.max(0, Math.min(80, Number(v("aExp")) || 0)), has_phone: !!v("aPhone"), bio: v("aBio").slice(0, 500),
      language: $("#voiceLang").value, portfolio: port, created_at: nowIso(), ...(currentUser ? { owner: currentUser.uid } : {}) };
    const btn = $("#aSubmit"); btn.disabled = true;
    try { if (remote) await remote.put("artisans/" + a.id, a); }
    catch (e) { btn.disabled = false; $("#aOut").innerHTML = `<div class="err">${t("save_fail")} ${esc(e.message)}</div>`; return; }
    db.artisans.push(a); addMine(a.id); saveDb();
    el.querySelector(".card").innerHTML = `<div class="verdict v-ok"><p class="eyebrow">${t("rg_done_e")}</p><h2>${esc(a.name)} — ${t("reg_done")}</h2>
      <p>${t("artisan_id")}: <code>${esc(a.id)}</code> · ${badge(artisanStatus(a))}</p><p style="margin:0">${t("rg_done_p")}</p></div>
      <div class="btnrow" style="margin-top:20px"><a class="btn" href="#/dashboard/${encodeURIComponent(a.id)}">${t("rg_go_dash")}</a><a class="btn line" href="#/artisans/${encodeURIComponent(a.id)}">${t("view_profile")}</a></div>`;
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
};

ROUTES.artisans = async (el, r) => {
  if (r.arg) return artisanProfile(el, r.arg);
  el.innerHTML = `<section class="phead"><div class="wrap"><p class="eyebrow">${t("ad_e")}</p><h1>${t("ad_h")}</h1><p class="lead">${t("ad_l")}</p></div></section>
  <section class="sec tight"><div class="wrap">
    <div class="filters"><input id="fq" placeholder="${esc(t("artisan_search"))}" aria-label="${esc(t("artisan_search"))}">
      <select id="fc" aria-label="${esc(t("f_craft"))}"><option value="">${t("all_crafts")}</option>${craftOptions("")}</select>
      <select id="fs" aria-label="${esc(t("ad_status"))}"><option value="">${t("all_status")}</option><option value="approved">${t("st_approved")}</option><option value="pending">${t("st_pending")}</option><option value="sample">${t("st_sample_ok")}</option></select></div>
    <div class="grid g3" id="aGrid"></div>
    <p class="sub small" style="margin-top:20px">${t("sample_note")}</p>
    <div class="btnrow" style="margin-top:28px"><a class="btn" href="#/register">${t("btn_register")}</a></div></div></section>`;
  const draw = () => {
    const q = $("#fq").value.toLowerCase(), fc = $("#fc").value, fs = $("#fs").value;
    const list = db.artisans.map((a) => ({ a, n: artisanStats(a).works.length }))
      .filter(({ a }) => !q || [a.name, a.craft, a.village, a.district, a.state].join(" ").toLowerCase().includes(q))
      .filter(({ a }) => !fc || (fc === "other" ? !(craftOf(a.category) || craftOf(a.craft)) : (craftOf(a.category) || craftOf(a.craft))?.key === fc))
      .filter(({ a }) => !fs || artisanStatus(a).k === fs)
      .sort((x, y) => y.n - x.n || String(x.a.name).localeCompare(String(y.a.name)));
    $("#aGrid").innerHTML = list.map(({ a }) => artisanCard(a)).join("") || `<div class="empty" style="grid-column:1/-1">${t("no_match")}</div>`;
    revealAll();
  };
  ["fq", "fc", "fs"].forEach((id) => $("#" + id).addEventListener("input", draw));
  draw();
};

function artisanProfile(el, id) {
  const a = artisanById(id);
  if (!a) { el.innerHTML = `<section class="sec"><div class="wrap center"><h1>${t("ap_none")}</h1><a class="btn" href="#/artisans">${t("all_artisans")}</a></div></section>`; return; }
  const st = artisanStats(a), s = artisanStatus(a);
  const canManage = (currentUser && a.owner === currentUser.uid) || mine().includes(a.id);
  el.innerHTML = `<section class="phead"><div class="wrap"><div class="crumbs"><a href="#/artisans">${t("n_artisans")}</a> / ${esc(a.name)}</div>
    <div class="profile-head">${avatarHtml(a, true)}<div><h1 style="margin-bottom:6px">${esc(a.name)}</h1>
      <p class="lead" style="margin:0 0 10px">${esc(craftLabel(a.category, a.craft))}${a.craft && a.category && a.category !== "other" && a.craft !== I18N.en["c_" + a.category] ? ` · ${esc(a.craft)}` : ""} · 📍 ${esc(placeOf(a) || "—")}</p>
      <div class="btnrow" style="gap:8px">${badge(s)}${sampleBadge(isSampleArtisan(a))}</div></div>
      <div class="pstats"><div><b>${st.works.length}</b><span>${t("p_works")}</span></div><div><b>${st.days}</b><span>${t("p_days")}</span></div><div><b>${st.scans}</b><span>${t("stat_scans")}</span></div></div></div>
    ${a.bio ? `<p class="bio">“${esc(a.bio)}”</p>` : ""}</div></section>
  <section class="sec tight"><div class="wrap layout"><div>
    ${a.portfolio && a.portfolio.length ? `<h2>${t("rg_s2")}</h2><div class="grid g3" style="margin-bottom:36px">${a.portfolio.map((src) => `<img src="${src}" alt="${esc(a.name)} ${t("rg_s2")}" style="aspect-ratio:1;object-fit:cover;border-radius:var(--r);border:1px solid var(--line)">`).join("")}</div>` : ""}
    <h2>${t("p_works")}</h2>${st.works.length ? `<div class="grid g2">${st.works.map(workCard).join("")}</div>` : `<div class="empty">${t("no_works_long2")}</div>`}</div>
    <aside><div class="card"><h3>${t("ap_details")}</h3><table class="kv small"><tbody>
      <tr><td>${t("artisan_id")}</td><td><code>${esc(a.id)}</code></td></tr>
      ${a.experience ? `<tr><td>${t("rg_exp")}</td><td>${esc(a.experience)}</td></tr>` : ""}
      <tr><td>${t("ap_since")}</td><td>${esc(fmtDate(a.created_at))}</td></tr>
      <tr><td>${t("ad_status")}</td><td>${esc(s.label)}${s.ap?.at ? `<div class="sub">${esc(fmtDate(s.ap.at))}</div>` : ""}</td></tr>
      ${st.avgTrust != null ? `<tr><td>${t("ap_avg_trust")}</td><td>${st.avgTrust}/100</td></tr>` : ""}</tbody></table>
      <div class="btnrow" style="margin-top:16px"><button class="btn sm line" id="apShare">${t("share_profile")}</button>${canManage ? `<a class="btn sm" href="#/dashboard/${encodeURIComponent(a.id)}">${t("n_dashboard")}</a>` : ""}</div></div>
      ${s.k === "pending" ? `<div class="note warn">${t("ap_pending_note")}</div>` : ""}</aside></div></section>`;
  bindPrint(el);
  $("#apShare").addEventListener("click", async () => { const l = pageLink("#/artisans/" + encodeURIComponent(a.id)); try { await navigator.clipboard.writeText(l); toast(t("copied")); } catch { prompt(t("share_profile"), l); } });
}

// ---------- artisan dashboard ----------
ROUTES.dashboard = async (el, r) => {
  const my = db.artisans.filter((a) => (currentUser && a.owner === currentUser.uid) || mine().includes(a.id));
  const a = r.arg ? artisanById(r.arg) : my.length === 1 ? my[0] : null;
  if (!a) {
    const sample = db.artisans.find(isSampleArtisan);
    el.innerHTML = `<section class="phead"><div class="wrap"><p class="eyebrow">${t("db_e")}</p><h1>${t("n_dashboard")}</h1><p class="lead">${t("db_l")}</p></div></section>
    <section class="sec tight"><div class="wrap layout"><div>
      ${r.arg ? `<div class="err">${t("ap_none")}</div>` : ""}
      <h2>${t("db_mine")}</h2>${my.length ? `<div class="grid g2">${my.map(artisanCard).join("").replaceAll('href="#/artisans/', 'href="#/dashboard/')}</div>` : `<div class="empty">${t("db_none")}<br><br><a class="btn" href="#/register">${t("btn_register")}</a></div>`}</div>
      <aside><div class="card"><h3>${t("db_open_h")}</h3><p class="small sub">${t("db_open_p")}</p><div class="withmic"><input id="dbId" placeholder="ART-XXXXXXXX"><button class="btn" id="dbGo">${t("lk_go")}</button></div>
        ${sample ? `<p class="small" style="margin-top:12px">${t("db_try")} <a href="#/dashboard/${encodeURIComponent(sample.id)}">${esc(sample.name)}</a> <span class="badge b-sample">${t("sample_data")}</span></p>` : ""}</div>
        ${remote && fbAuth && !currentUser ? `<div class="note">${t("db_login_hint")} <a href="#/login">${t("n_login")} →</a></div>` : ""}</aside></div></section>`;
    $("#dbGo")?.addEventListener("click", () => { const v = $("#dbId").value.trim().toUpperCase(); if (v) location.hash = "#/dashboard/" + encodeURIComponent(v); });
    $("#dbId")?.addEventListener("keydown", (e) => e.key === "Enter" && $("#dbGo").click());
    return;
  }
  const owned = !a.owner || (currentUser && a.owner === currentUser.uid) || isAdmin();
  if (!owned) {
    el.innerHTML = `<section class="sec"><div class="wrap" style="max-width:720px"><div class="note warn">${t("db_not_owner")}</div><div class="btnrow"><a class="btn" href="#/artisans/${encodeURIComponent(a.id)}">${t("view_profile")}</a><a class="btn line" href="#/login">${t("n_login")}</a></div></div></section>`;
    return;
  }
  const st = artisanStats(a), s = artisanStatus(a);
  el.innerHTML = `<section class="phead"><div class="wrap"><div class="crumbs"><a href="#/dashboard">${t("n_dashboard")}</a> / ${esc(a.name)}</div>
    <div class="profile-head">${avatarHtml(a, true)}<div><h1 style="margin-bottom:6px">${esc(a.name)}</h1><div class="btnrow" style="gap:8px">${badge(s)}${sampleBadge(isSampleArtisan(a))}<code>${esc(a.id)}</code></div></div>
      <div class="pstats"><div><b>${st.works.length}</b><span>${t("p_works")}</span></div><div><b>${st.scans}</b><span>${t("stat_scans")}</span></div><div><b>${st.avgTrust ?? "—"}</b><span>${t("ap_avg_trust")}</span></div></div></div>
    ${!a.owner && !isSampleArtisan(a) ? `<p class="sub small" style="margin-top:14px">${t("db_no_owner")}</p>` : ""}
    ${isSampleArtisan(a) ? `<div class="note">${t("db_sample_note")}</div>` : ""}
    ${s.k === "pending" ? `<div class="note warn">${t("db_pending")}</div>` : s.k === "rejected" ? `<div class="note bad">${t("db_rejected")}${s.ap?.note ? ` — ${esc(s.ap.note)}` : ""}</div>` : ""}</div></section>
  <section class="sec tight"><div class="wrap">
    <div class="tabs" role="tablist"><button class="on" data-t="prod">${t("db_t_products")} <span class="n">${st.works.length}</span></button><button data-t="add">+ ${t("db_t_add")}</button></div>
    <div id="tProd">${st.works.length ? `<div class="tblwrap card" style="padding:8px 18px"><table class="tbl"><thead><tr><th></th><th>${t("th_product")}</th><th>${t("trust_short")}</th><th>${t("ad_status")}</th><th>${t("stat_scans")}</th><th></th></tr></thead><tbody>
      ${st.works.map((p) => `<tr><td><img class="th" src="${p.image}" alt=""></td><td><b>${esc(p.title)}</b><div class="sub small">${esc(p.cert_id)} · ${esc(fmtDate(p.created_at))}</div></td>
        <td>${typeof p.trust === "number" ? `<span class="tpill ${trustLevel(p.trust)[0]}">${p.trust}/100</span>` : "—"}</td><td>${badge(productStatus(p))}</td><td>${p.scans || 0}</td>
        <td><div class="btnrow" style="gap:6px;flex-wrap:nowrap"><a class="btn sm" href="#/passport/${encodeURIComponent(p.cert_id)}">${t("open_passport")}</a><button class="btn sm line" data-print="${esc(p.cert_id)}">${t("print_tag_s")}</button></div></td></tr>`).join("")}
      </tbody></table></div>` : `<div class="empty">${t("db_no_products")}</div>`}</div>
    <div id="tAdd" hidden><div class="layout"><div class="card">
      <h2>${t("db_add_h")}</h2><p class="sub">${t("cert_sub")}</p>${voiceSelect()}
      <div class="two"><div><label for="pCat">${t("vf_cat")} *</label><select id="pCat">${craftOptions(a.category || craftOf(a.craft)?.key || "")}</select></div>
        <div><label for="pTitle">${t("f_title")} *</label><input id="pTitle" placeholder="${esc(t("vf_title_ph"))}"></div></div>
      <div class="three"><div><label for="pMat">${t("f_materials")}</label><input id="pMat"></div><div><label for="pDays">${t("f_days")}</label><input id="pDays" type="number" min="0"></div><div><label for="pPrice">${t("f_price")}</label><input id="pPrice" type="number" min="0"></div></div>
      <label for="pProc">${t("f_process")}</label><div class="withmic"><textarea id="pProc"></textarea><button class="mic" data-for="pProc">${t("speak")}</button></div>
      <label>${t("f_photo")} *</label>${dropHtml("pFile", t("drop_cert"))}
      <hr class="rule"><h3>${t("ev_title")}</h3><p class="sub small">${t("db_ev_l")}</p>
      <div class="three"><div><label>${t("ev_raw")}</label>${dropHtml("evRaw", t("ev_raw"), true)}</div><div><label>${t("ev_wip")}</label>${dropHtml("evWip", t("ev_wip"), true)}</div><div><label>${t("ev_fin")}</label>${dropHtml("evFin", t("ev_fin"), true)}</div></div>
      <label for="pVideo">${t("db_video")} <span class="opt">(${t("optional")})</span></label><input id="pVideo" type="url" placeholder="https://youtube.com/…">
      <p class="hint">${t("db_video_hint")}</p>
      <div class="btnrow" style="margin-top:22px"><button class="btn" id="pRun">${t("db_issue")}</button></div><p class="progress" id="pProg"></p><div id="pOut"></div></div>
      <aside><div class="card"><h3>${t("trust_title")}</h3><p class="small sub" style="margin:0">${t("db_trust_explain")}</p></div></aside></div></div>
  </div></section>`;
  bindPrint(el); bindVoice(el);
  el.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => {
    el.querySelectorAll(".tabs button").forEach((x) => x.classList.toggle("on", x === b));
    $("#tProd").hidden = b.dataset.t !== "prod"; $("#tAdd").hidden = b.dataset.t !== "add";
  }));
  const main = picker($("#pFileDrop"), $("#pFile"));
  const evs = [["raw", picker($("#evRawDrop"), $("#evRaw"))], ["wip", picker($("#evWipDrop"), $("#evWip"))], ["fin", picker($("#evFinDrop"), $("#evFin"))]];
  $("#pRun").addEventListener("click", async () => {
    const f = main.get(), title = $("#pTitle").value.trim();
    if (!f) { $("#pOut").innerHTML = `<div class="err">${t("cert_need_photo")}</div>`; return; }
    if (!title) { $("#pOut").innerHTML = `<div class="err">${t("db_need_title")}</div>`; return; }
    const btn = $("#pRun"); btn.disabled = true; btn.textContent = t("signing"); $("#pFileDrop").classList.add("scanning"); $("#pOut").innerHTML = "";
    try {
      const check = await analyze(f, a.id, progressHandler($("#pProg")));
      if (check.verdict === "AI_GENERATED" || check.verdict === "STOLEN_PHOTO") {
        $("#pOut").innerHTML = `<div class="note bad"><b>${t("cert_refused")}</b><br>${esc(t("v_" + check.verdict))} · ${check.reasons.map(esc).join("; ")}</div>`; return;
      }
      const cat = $("#pCat").value;
      const evidence = await screenEvidence(evs.map(([stg, pk]) => [stg, pk.get()]), check.fingerprint.phash);
      const { cert } = await issueCertificate(a, { title, category: cat, craft: cat !== "other" ? I18N.en["c_" + cat] : a.craft, materials: $("#pMat").value.trim(), process: $("#pProc").value.trim(),
        days: $("#pDays").value, price: $("#pPrice").value, video: $("#pVideo").value.trim() }, f, check, evidence);
      const rejected = evidence.some((e) => !e.ok), link = certLink(cert);
      $("#pOut").innerHTML = `<div class="verdict v-ok" style="margin-top:20px"><div style="display:flex;gap:20px;flex-wrap:wrap;align-items:center">
        <img src="${qrDataUrl(link, 4)}" alt="QR" style="width:150px;background:#fff;padding:6px;border-radius:6px;image-rendering:pixelated">
        <div><h2>${t("db_issued")}</h2><p><code>${esc(cert.id)}</code> · ${t("cert_ok")}</p>
        <div class="btnrow"><a class="btn sm" href="#/passport/${encodeURIComponent(cert.id)}">${t("open_passport")}</a><a class="btn sm line" href="#/certificate/${encodeURIComponent(cert.id)}">${t("pp_cert_btn")}</a><button class="btn sm line" data-print="${esc(cert.id)}">${t("print_tag_s")}</button></div></div></div></div>
        <div class="card" style="margin-top:16px">${trustBlock(cert.payload.trust, cert.payload.tb)}${rejected ? `<p class="err">${t("ev_rejected")}</p>` : ""}</div>
        ${s.k !== "approved" && s.k !== "sample" ? `<div class="note warn">${t("db_issued_pending")}</div>` : ""}`;
      bindPrint($("#pOut"));
    } catch (e) { $("#pOut").innerHTML = `<div class="err">${esc(e.message)}</div>`; }
    finally { btn.disabled = false; btn.textContent = t("db_issue"); $("#pFileDrop")?.classList.remove("scanning"); }
  });
};

// ---------- login / register account ----------
const AUTH_ERR = { "auth/invalid-email": "au_e_email", "auth/missing-password": "au_e_pw", "auth/weak-password": "au_e_weak", "auth/email-already-in-use": "au_e_used",
  "auth/invalid-credential": "au_e_cred", "auth/wrong-password": "au_e_cred", "auth/user-not-found": "au_e_cred", "auth/operation-not-allowed": "au_e_disabled",
  "auth/configuration-not-found": "au_e_disabled", "auth/too-many-requests": "au_e_many", "auth/network-request-failed": "au_e_net" };
ROUTES.login = async (el) => {
  const head = `<section class="phead"><div class="wrap"><p class="eyebrow">${t("au_e")}</p><h1>${t("n_login")}</h1><p class="lead">${t("au_l")}</p></div></section>`;
  if (!remote || !fbAuth) {
    el.innerHTML = head + `<section class="sec tight"><div class="wrap" style="max-width:720px"><div class="note warn">${t("au_unavailable")}</div>
      <div class="btnrow"><a class="btn" href="#/register">${t("btn_register")}</a><a class="btn line" href="#/admin">${t("n_admin")}</a></div></div></section>`;
    return;
  }
  if (currentUser) {
    const myA = db.artisans.filter((a) => a.owner === currentUser.uid);
    el.innerHTML = head + `<section class="sec tight"><div class="wrap layout"><div class="card"><h2>${t("au_signed")}</h2>
      <table class="kv"><tbody><tr><td>Email</td><td>${esc(currentUser.email)}</td></tr><tr><td>${t("au_role")}</td><td>${isAdmin() ? t("au_role_admin") : myA.length ? t("au_role_artisan") : t("au_role_user")}</td></tr>
      <tr><td>UID</td><td><code>${esc(currentUser.uid)}</code></td></tr></tbody></table>
      <div class="btnrow" style="margin-top:20px"><a class="btn" href="#/dashboard">${t("n_dashboard")}</a>${isAdmin() ? `<a class="btn line" href="#/admin">${t("n_admin")}</a>` : ""}${myA.length ? "" : `<a class="btn line" href="#/register">${t("btn_register")}</a>`}<button class="btn line" id="auOut">${t("au_signout")}</button></div></div>
      <aside><div class="card"><h3>${t("au_roles_h")}</h3><p class="small sub" style="margin:0">${t("au_roles_p")}</p></div></aside></div></section>`;
    $("#auOut").addEventListener("click", async () => { await fbAuth.mod.signOut(fbAuth.auth); toast(t("au_bye")); location.hash = "#/"; });
    return;
  }
  el.innerHTML = head + `<section class="sec tight"><div class="wrap layout"><div class="card">
    <div class="tabs"><button class="on" data-m="in">${t("au_in")}</button><button data-m="up">${t("au_up")}</button></div>
    <label for="auEmail">Email</label><input id="auEmail" type="email" autocomplete="email">
    <label for="auPw">${t("au_pw")}</label><input id="auPw" type="password" autocomplete="current-password" minlength="6">
    <p class="hint" id="auHint" hidden>${t("au_pw_hint")}</p>
    <div class="btnrow" style="margin-top:20px"><button class="btn" id="auGo">${t("au_in")}</button></div><div id="auMsg"></div></div>
    <aside><div class="card"><h3>${t("au_roles_h")}</h3><p class="small sub" style="margin:0">${t("au_roles_p")}</p></div></aside></div></section>`;
  let mode = "in";
  el.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => {
    mode = b.dataset.m; el.querySelectorAll(".tabs button").forEach((x) => x.classList.toggle("on", x === b));
    $("#auGo").textContent = mode === "in" ? t("au_in") : t("au_up"); $("#auHint").hidden = mode === "in";
    $("#auPw").autocomplete = mode === "in" ? "current-password" : "new-password";
  }));
  const go = async () => {
    const email = $("#auEmail").value.trim(), pw = $("#auPw").value;
    const btn = $("#auGo"); btn.disabled = true; $("#auMsg").innerHTML = "";
    try {
      if (mode === "in") await fbAuth.mod.signInWithEmailAndPassword(fbAuth.auth, email, pw);
      else await fbAuth.mod.createUserWithEmailAndPassword(fbAuth.auth, email, pw);
      toast(t("au_welcome"));
      location.hash = mode === "up" ? "#/register" : "#/dashboard";
    } catch (e) { $("#auMsg").innerHTML = `<div class="err">${t(AUTH_ERR[e.code] || "au_e_generic")}</div>`; }
    finally { btn.disabled = false; }
  };
  $("#auGo").addEventListener("click", go);
  $("#auPw").addEventListener("keydown", (e) => e.key === "Enter" && go());
};
