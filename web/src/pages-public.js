// ================= public pages: home, crafts, about =================
function craftCard(c) {
  return `<article class="craft reveal">${craftArt(c)}<div class="cb">
    <h3>${esc(t("c_" + c.key))}${c.gi ? `<span class="gi" title="${esc(t("gi_full"))}">GI</span>` : ""}</h3>
    <div class="reg">${esc(t("c_" + c.key + "_reg") || c.region)}</div><p>${esc(t("c_" + c.key + "_d"))}</p>
    <a class="btn line sm" href="#/crafts/${c.key}" style="align-self:flex-start">${t("explore")} →</a></div></article>`;
}
function artisanCard(a) {
  const st = artisanStats(a), s = artisanStatus(a);
  return `<article class="acard reveal"><div class="ahead">${avatarHtml(a)}<div><h3>${esc(a.name)}</h3>
      <div class="meta">${esc(craftLabel(a.category, a.craft))}</div></div></div>
    <div class="meta">📍 ${esc(placeOf(a) || "—")}</div>
    <div class="btnrow" style="gap:6px">${badge(s)}${sampleBadge(isSampleArtisan(a))}</div>
    <div class="thumbs">${st.works.slice(0, 4).map((p) => `<img src="${p.image}" alt="${esc(p.title)}">`).join("") || `<span class="sub small">${t("no_works")}</span>`}</div>
    <div class="foot"><span><b>${st.works.length}</b> ${t("works_n")}</span><a href="#/artisans/${encodeURIComponent(a.id)}">${t("view_profile")} →</a></div></article>`;
}
function impactNumbers() {
  const realA = db.artisans.filter((a) => !isSampleArtisan(a)), realP = db.products.filter((p) => !isSampleProduct(p));
  return [
    [realA.length, t("im_artisans")],
    [realA.filter((a) => artisanStatus(a).k === "approved").length, t("im_verified")],
    [realP.length, t("im_passports")],
    [db.checks.length, t("im_checks")],
    [(db.reports || []).length, t("im_reports")],
  ];
}
function statsHtml(nums, light) {
  return `<div class="stats${light ? " light" : ""}">${nums.map(([n, l]) => `<div class="stat"><b data-n="${n}">${n}</b><span>${esc(l)}</span></div>`).join("")}</div>`;
}

ROUTES[""] = async (el) => {
  const featured = db.artisans.map((a) => ({ a, n: artisanStats(a).works.length })).sort((x, y) => y.n - x.n || (artisanStatus(y.a).k === "approved") - (artisanStatus(x.a).k === "approved")).slice(0, 3).map((x) => x.a);
  const demoP = db.products.find((p) => db.certs[p.cert_id]);
  const heroQr = qrDataUrl(demoP ? certLink(db.certs[demoP.cert_id]) : pageLink("#/passport"), 3);
  const P = (k) => CRAFTS.find((c) => c.key === k);
  el.innerHTML = `
  <section class="hero"><div class="wrap">
    <div class="reveal"><p class="eyebrow">${t("hero_eyebrow")}</p>
      <h1>${t("hero_h1")}</h1>
      <p class="lead">${t("hero_lead")}</p>
      <div class="btnrow"><a class="btn" href="#/verify">${ic("scan", "ic")} ${t("btn_verify")}</a><a class="btn line" href="#/register">${t("btn_register")}</a></div>
      <div class="trustline"><span>${t("hl_1")}</span><span>${t("hl_2")}</span><span>${t("hl_3")}</span></div></div>
    <div class="hero-art reveal" aria-hidden="true">
      <div class="f f1">${craftArt(P("paithani"))}</div><div class="f f2">${craftArt(P("warli"))}</div>
      <div class="pass"><img src="${heroQr}" alt=""><div><b>${t("n_passport")}</b><span>${demoP ? esc(demoP.cert_id) + " · " : ""}${t("hero_pass")}</span></div></div>
    </div></div></section>

  <section class="sec" id="crafts"><div class="wrap">
    <div class="head reveal"><p class="eyebrow">${t("s_crafts_e")}</p><h2>${t("s_crafts_h")}</h2><p class="lead">${t("s_crafts_l")}</p></div>
    <div class="grid g3">${CRAFTS.map(craftCard).join("")}</div></div></section>

  <section class="sec alt"><div class="wrap">
    <div class="head reveal"><p class="eyebrow">${t("s_how_e")}</p><h2>${t("s_how_h")}</h2><p class="lead">${t("s_how_l")}</p></div>
    <div class="steps">${[1, 2, 3, 4].map((i) => `<div class="step reveal"><h3>${t("how" + i + "_h")}</h3><p>${t("how" + i + "_p")}</p></div>`).join("")}</div></div></section>

  <section class="sec"><div class="wrap">
    <div class="head reveal" style="display:flex;justify-content:space-between;align-items:end;max-width:none;gap:24px;flex-wrap:wrap">
      <div style="max-width:640px"><p class="eyebrow">${t("s_art_e")}</p><h2>${t("s_art_h")}</h2><p class="lead" style="margin:0">${t("s_art_l")}</p></div>
      <a class="btn line" href="#/artisans">${t("all_artisans")} →</a></div>
    <div class="grid g3">${featured.map(artisanCard).join("") || `<div class="empty">${t("no_artisans")}</div>`}</div>
    ${featured.some(isSampleArtisan) ? `<p class="sub small" style="margin-top:16px">${t("sample_note")}</p>` : ""}</div></section>

  <section class="sec alt"><div class="wrap">
    <div class="head reveal"><p class="eyebrow">${t("s_why_e")}</p><h2>${t("s_why_h")}</h2></div>
    <div class="grid g5">${[["shield", 1], ["hand", 2], ["qr", 3], ["lang", 4], ["open", 5]].map(([icn, i]) => `<div class="why reveal">${ic(icn)}<h3>${t("why" + i + "_h")}</h3><p>${t("why" + i + "_p")}</p></div>`).join("")}</div></div></section>

  <section class="sec dark"><div class="wrap">
    <div class="head reveal"><p class="eyebrow">${t("s_tech_e")}</p><h2>${t("s_tech_h")}</h2><p class="lead">${t("s_tech_l")}</p></div>
    <div class="grid g3">${[["scan", 1], ["user", 2], ["layers", 3], ["qr", 4], ["cert", 5]].map(([icn, i]) => `<div class="tech reveal">${ic(icn)}<h3>${t("tech" + i + "_h")}</h3><p>${t("tech" + i + "_p")}</p><p class="lim">${t("tech" + i + "_lim")}</p></div>`).join("")}
      <div class="tech reveal" style="border-style:dashed"><h3>${t("tech_open_h")}</h3><p>${t("tech_open_p")}</p><a class="btn line sm" href="#/about">${t("n_about")} →</a></div></div></div></section>

  <section class="sec dark" style="padding-top:0"><div class="wrap">
    <div class="head reveal"><p class="eyebrow">${t("s_imp_e")}</p><h2>${t("s_imp_h")}</h2></div>
    ${statsHtml(impactNumbers())}
    <p class="livenote sub"><i></i>${remote ? t("im_live") : t("im_local")} ${t("im_nosample")}</p></div></section>

  <section class="cta dark"><div class="wrap reveal">
    <p class="eyebrow" style="justify-content:center">${t("s_cta_e")}</p><h2>${t("s_cta_h")}</h2><p class="lead">${t("s_cta_l")}</p>
    <div class="btnrow"><a class="btn gold" href="#/register">${t("btn_join")}</a><a class="btn line" href="#/verify">${t("btn_verify_p")}</a></div></div></section>`;
};

ROUTES.crafts = async (el, r) => {
  const c = r.arg && CRAFTS.find((x) => x.key === r.arg);
  if (!c) {
    el.innerHTML = `<section class="phead"><div class="wrap"><p class="eyebrow">${t("s_crafts_e")}</p><h1>${t("n_crafts")}</h1><p class="lead">${t("s_crafts_l")}</p></div></section>
      <section class="sec tight"><div class="wrap"><div class="grid g3">${CRAFTS.map(craftCard).join("")}</div>
      <p class="sub small" style="margin-top:24px">${t("gi_note")}</p></div></section>`;
    return;
  }
  const works = db.products.filter((p) => productCraft(p)?.key === c.key);
  const people = db.artisans.filter((a) => (craftOf(a.category) || craftOf(a.craft))?.key === c.key);
  const tips = t("c_" + c.key + "_tips").split("|");
  el.innerHTML = `<section class="phead"><div class="wrap"><div class="crumbs"><a href="#/crafts">${t("n_crafts")}</a> / ${esc(t("c_" + c.key))}</div>
    <div class="split"><div class="reveal"><p class="eyebrow">${esc(t("c_" + c.key + "_reg"))}</p><h1>${esc(t("c_" + c.key))}${c.gi ? ` <span class="gi">${t("gi_tag")}</span>` : ""}</h1>
      <p class="lead">${esc(t("c_" + c.key + "_long"))}</p>
      <div class="btnrow"><a class="btn" href="#/verify/${c.key}">${t("verify_this").replace("{c}", esc(t("c_" + c.key)))}</a><a class="btn line" href="#/register">${t("btn_register")}</a></div></div>
      <div class="reveal" style="aspect-ratio:4/3;border:1px solid var(--line);padding:10px;background:var(--white)">${craftArt(c)}</div></div></div></section>
    <section class="sec tight"><div class="wrap"><div class="split" style="align-items:start">
      <div class="reveal"><h2>${t("spot_h")}</h2><ul class="reasons">${tips.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        <div class="note warn">${t("spot_note")}</div></div>
      <div class="reveal"><h2>${t("c_artisans_h")}</h2>${people.length ? `<div class="grid" style="gap:16px">${people.slice(0, 4).map(artisanCard).join("")}</div>` : `<div class="empty">${t("c_no_artisans")}<br><a href="#/register">${t("btn_register")} →</a></div>`}</div>
    </div></div></section>
    <section class="sec alt tight"><div class="wrap"><h2>${t("c_works_h")}</h2>
      ${works.length ? `<div class="grid g3">${works.map(workCard).join("")}</div>` : `<div class="empty">${t("c_no_works")}</div>`}</div></section>`;
  bindPrint(el);
};

function workCard(p) {
  const c = db.certs[p.cert_id], s = productStatus(p);
  return `<article class="work reveal"><img src="${p.image}" alt="${esc(p.title)}"><div class="wb">
    <h3>${esc(p.title)}</h3>
    <div class="btnrow" style="gap:6px">${typeof p.trust === "number" ? `<span class="tpill ${trustLevel(p.trust)[0]}">${t("trust_short")} ${p.trust}/100</span>` : ""}${badge(s)}${sampleBadge(isSampleProduct(p))}</div>
    <p class="sub small" style="margin:0">${esc(p.materials || p.craft)}${p.days_to_make ? ` · ${esc(p.days_to_make)} ${t("days_to_make")}` : ""}</p>
    <div class="wf">${c ? `<a class="btn sm" href="#/passport/${encodeURIComponent(p.cert_id)}">${t("open_passport")}</a><button class="btn sm line" data-print="${esc(p.cert_id)}">${t("print_tag_s")}</button>` : ""}</div></div></article>`;
}

ROUTES.about = async (el) => {
  const facts = [["64.66 lakh", t("ab_f1"), "https://pib.gov.in/FactsheetDetails.aspx?Id=150719"], ["64%", t("ab_f2"), "https://pib.gov.in/FactsheetDetails.aspx?Id=150719"],
    ["₹33,123 cr", t("ab_f3"), "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/dec/doc2025129724401.pdf"],
    ["89%", t("ab_f4"), "https://www.theweek.in/news/biz-tech/2026/03/16/35-pc-indians-encountered-fake-products-in-1-year-online-platforms-account-for-53-pc-purchases-report.html"]];
  el.innerHTML = `<section class="phead"><div class="wrap"><p class="eyebrow">${t("n_about")}</p><h1>${t("ab_h")}</h1><p class="lead">${t("ab_l")}</p></div></section>
  <section class="sec tight"><div class="wrap split">
    <div class="reveal"><h2>${t("ab_mission_h")}</h2><p>${t("ab_mission_p1")}</p><p>${t("ab_mission_p2")}</p></div>
    <div class="about-logo reveal"><img src="data:image/jpeg;base64,${LOGO_B64}" alt="Srijan logo"></div></div></section>
  <section class="sec alt tight"><div class="wrap split" style="align-items:start">
    <div class="reveal"><h2>${t("ab_problem_h")}</h2><p class="sub">${t("ab_problem_l")}</p>
      <ul class="facts">${facts.map(([n, l, u]) => `<li><b>${n}</b><span>${esc(l)} <a href="${u}" target="_blank" rel="noopener">${t("source")} ↗</a></span></li>`).join("")}</ul></div>
    <div class="reveal"><h2>${t("ab_honest_h")}</h2><p class="sub">${t("ab_honest_l")}</p>
      <ul class="lim-list">${[1, 2, 3, 4, 5].map((i) => `<li>${t("ab_lim" + i)}</li>`).join("")}</ul>
      <h3 style="margin-top:28px">${t("ab_priv_h")}</h3><p class="small">${t("ab_priv_p")}</p></div></div></section>
  <section class="sec tight"><div class="wrap">
    <p class="eyebrow">${t("f_team")}</p><h2>${t("ab_team_h")}</h2><p class="lead">${t("ab_team_l")}</p>
    <div class="team" style="margin-top:28px">${TEAM.map((m) => `<div class="member reveal"><h3>${esc(m.name || t("team_member"))}</h3><p class="sub small">${t(m.role)}</p></div>`).join("")}</div>
    <div class="note" style="margin-top:32px"><b>AVISHKAAR Season 4 – 2026</b> · ${t("ab_ps")}</div>
    ${CONTACT_EMAIL ? `<p>${t("f_contact")}: <a href="mailto:${esc(CONTACT_EMAIL)}">${esc(CONTACT_EMAIL)}</a></p>` : ""}
    <p class="madeby" style="color:var(--forest)">${t("f_madeby")} <b style="font-family:var(--serif)">Shubham Reddy and Team</b></p></div></section>`;
};

ROUTES.__404 = async (el) => {
  el.innerHTML = `<section class="sec"><div class="wrap center"><h1>${t("nf_h")}</h1><p class="lead">${t("nf_p")}</p><a class="btn" href="#/">${t("n_home")}</a></div></section>`;
};
