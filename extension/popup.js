const api = document.getElementById("api");
chrome.storage.sync.get("api").then(({ api: v }) => (api.value = v || "http://localhost:8000"));
api.addEventListener("change", () => chrome.storage.sync.set({ api: api.value.replace(/\/$/, "") }));
chrome.storage.local.get("last").then(({ last }) => {
  if (!last) return;
  const el = document.getElementById("last");
  el.textContent = "";
  const b = document.createElement("b");
  b.textContent = `${last.verdict} · risk ${last.risk_score}/100`;
  el.append(b, document.createElement("br"), (last.reasons || []).join(" · "));
});
