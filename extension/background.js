const DEFAULT_API = "http://localhost:8000";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: "kp-check", title: "Check with Srijan", contexts: ["image"] });
});

const LABEL = {
  VERIFIED_ARTISAN: "✅ Verified artisan product",
  GENUINE_PHOTO: "🟢 Looks like a genuine photo",
  SUSPICIOUS: "🟡 Suspicious — ask for a certificate",
  AI_GENERATED: "🔴 Likely AI-generated",
  STOLEN_PHOTO: "🔴 Stolen artisan photo",
};

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== "kp-check") return;
  const { api = DEFAULT_API } = await chrome.storage.sync.get("api");
  let title, message;
  try {
    const r = await fetch(`${api}/api/check-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: info.srcUrl, page: tab?.url || "extension" }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.detail || "check failed");
    title = `${LABEL[d.verdict] || d.verdict} (risk ${d.risk_score}/100)`;
    message = (d.reasons || []).join(" · ") || "No strong signal.";
    await chrome.storage.local.set({ last: { ...d, page: tab?.url } });
  } catch (e) {
    title = "Srijan: could not check image";
    message = String(e.message || e);
  }
  chrome.notifications.create({ type: "basic", iconUrl: "icon.png", title, message: message.slice(0, 250) });
});
