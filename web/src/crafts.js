// ---------------- Indian crafts covered by Srijan ----------------
// Illustrations are original SVG drawings. To use real photographs, add
// photos/<key>.jpg next to index.html and list the key in CRAFT_PHOTOS below,
// e.g. ["paithani", "warli"]. The drawing stays as the fallback.
const CRAFT_PHOTOS = [];
const CRAFTS = [
  { key: "warli", region: "Palghar & Thane, Maharashtra", gi: true, match: ["warli"],
    svg: `<rect width="400" height="300" fill="#8a4b2a"/><g fill="none" stroke="#f2ebdd" stroke-width="3">
      <circle cx="200" cy="150" r="104" stroke-dasharray="2 9"/><circle cx="200" cy="150" r="72"/></g>
      <g fill="#f2ebdd">${Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2, x = 200 + 88 * Math.cos(a), y = 150 + 88 * Math.sin(a);
        return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((a * 180) / Math.PI + 90).toFixed(0)})"><circle cy="-15" r="4.5"/><path d="M-7 -9 L7 -9 L0 0 Z M-7 9 L7 9 L0 0 Z"/><path d="M-6 -6 L-14 2 M6 -6 L14 2 M-4 9 L-7 18 M4 9 L7 18" stroke="#f2ebdd" stroke-width="2"/></g>`; }).join("")}
      <circle cx="200" cy="128" r="7"/><path d="M188 140 L212 140 L200 154 Z M188 168 L212 168 L200 154 Z"/>
      <path d="M182 146 L172 128 M218 146 L230 130 M194 168 L190 184 M206 168 L210 184" stroke="#f2ebdd" stroke-width="2.5"/>
      <path d="M226 124 q8 -10 2 -24" stroke="#f2ebdd" stroke-width="3" fill="none"/></g>
      <g fill="#f2ebdd" opacity=".9"><path d="M30 270 l14 -26 l14 26 Z M60 270 l18 -34 l18 34 Z M330 270 l16 -30 l16 30 Z M358 270 l12 -22 l12 22 Z"/></g>` },
  { key: "paithani", region: "Paithan & Yeola, Maharashtra", gi: true, match: ["paithani"],
    svg: `<rect width="400" height="300" fill="#7a1840"/><rect y="0" width="400" height="300" fill="url(#pz)" opacity=".18"/>
      <defs><pattern id="pz" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M0 8 L8 0 L16 8 L8 16 Z" fill="#c69a55"/></pattern></defs>
      <rect y="206" width="400" height="94" fill="#1f5b46"/><rect y="200" width="400" height="10" fill="#c69a55"/><rect y="290" width="400" height="4" fill="#c69a55"/>
      <g fill="#c69a55">${Array.from({ length: 9 }, (_, i) => `<path d="M${22 + i * 45} 262 l10 -18 l10 18 l-10 18 Z"/>`).join("")}</g>
      <g transform="translate(200 112)"><path d="M-6 50 C-40 40 -64 10 -52 -22 C-40 -48 -6 -52 4 -30 C10 -16 0 -4 -10 -8" fill="none" stroke="#c69a55" stroke-width="5"/>
      <circle cx="0" cy="-44" r="9" fill="#1f5b46" stroke="#c69a55" stroke-width="3"/><path d="M6 -46 l14 -4 l-12 8 Z" fill="#c69a55"/>
      <path d="M0 -53 l-4 -14 M0 -53 l4 -14 M0 -53 l0 -15" stroke="#c69a55" stroke-width="2"/>
      ${Array.from({ length: 7 }, (_, i) => { const a = -0.2 + i * 0.32; return `<ellipse cx="${(30 + 44 * Math.cos(a)).toFixed(1)}" cy="${(30 + 44 * Math.sin(a)).toFixed(1)}" rx="12" ry="7" fill="#1f5b46" stroke="#c69a55" stroke-width="2.5" transform="rotate(${((a * 180) / Math.PI).toFixed(0)} ${(30 + 44 * Math.cos(a)).toFixed(1)} ${(30 + 44 * Math.sin(a)).toFixed(1)})"/>`; }).join("")}</g>` },
  { key: "bidri", region: "Bidar, Karnataka", gi: true, match: ["bidri"],
    svg: `<rect width="400" height="300" fill="#2a2a26"/><g transform="translate(200 150)">
      <path d="M-34 -110 L34 -110 L30 -92 C70 -70 86 -20 78 20 C70 70 40 104 0 108 C-40 104 -70 70 -78 20 C-86 -20 -70 -70 -30 -92 Z" fill="#171714" stroke="#5a5a52" stroke-width="2"/>
      <g fill="none" stroke="#e8e4da" stroke-width="2.2"><path d="M-74 0 C-40 -14 40 -14 74 0 M-72 30 C-40 18 40 18 72 30"/>
      ${Array.from({ length: 6 }, (_, i) => `<path d="M${-55 + i * 22} 8 c6 -10 12 -10 18 0 c-6 10 -12 10 -18 0 Z"/>`).join("")}
      <path d="M0 -70 C14 -54 14 -40 0 -26 C-14 -40 -14 -54 0 -70 Z M-26 -48 C-14 -48 -6 -40 -4 -30 M26 -48 C14 -48 6 -40 4 -30"/>
      <path d="M-40 60 C-20 80 20 80 40 60"/><circle cx="0" cy="84" r="5"/></g></g>` },
  { key: "kolhapuri", region: "Kolhapur, Maharashtra & North Karnataka", gi: true, match: ["kolhapur"],
    svg: `<rect width="400" height="300" fill="#e8d9bd"/><g transform="translate(136 150) rotate(-12)">
      <path d="M0 -118 C40 -118 52 -80 50 -40 C48 0 40 30 40 70 C40 104 22 122 0 122 C-22 122 -40 104 -40 70 C-40 30 -48 0 -50 -40 C-52 -80 -40 -118 0 -118 Z" fill="#9a5a2c" stroke="#6b3a18" stroke-width="3"/>
      <path d="M0 -108 C32 -108 42 -78 40 -42 C38 -6 32 26 32 66 C32 96 18 110 0 110 C-18 110 -32 96 -32 66 C-32 26 -38 -6 -40 -42 C-42 -78 -32 -108 0 -108 Z" fill="none" stroke="#f2ebdd" stroke-width="1.6" stroke-dasharray="4 4"/>
      <path d="M-46 -30 C-30 -58 30 -58 46 -30 L40 -6 C20 -26 -20 -26 -40 -6 Z" fill="#c69a55" stroke="#6b3a18" stroke-width="2.5"/>
      <path d="M0 -100 L0 -46" stroke="#6b3a18" stroke-width="5"/><circle cx="0" cy="-102" r="7" fill="#c69a55" stroke="#6b3a18" stroke-width="2"/></g>
      <g transform="translate(270 160) rotate(14)">
      <path d="M0 -118 C40 -118 52 -80 50 -40 C48 0 40 30 40 70 C40 104 22 122 0 122 C-22 122 -40 104 -40 70 C-40 30 -48 0 -50 -40 C-52 -80 -40 -118 0 -118 Z" fill="#9a5a2c" stroke="#6b3a18" stroke-width="3"/>
      <path d="M-46 -30 C-30 -58 30 -58 46 -30 L40 -6 C20 -26 -20 -26 -40 -6 Z" fill="#c69a55" stroke="#6b3a18" stroke-width="2.5"/>
      <path d="M0 -100 L0 -46" stroke="#6b3a18" stroke-width="5"/><circle cx="0" cy="-102" r="7" fill="#c69a55" stroke="#6b3a18" stroke-width="2"/></g>` },
  { key: "bamboo", region: "Assam, Tripura & the North-East; also across India", gi: false, match: ["bamboo", "cane"],
    svg: `<rect width="400" height="300" fill="#d9c79a"/><g>${Array.from({ length: 12 }, (_, r) => Array.from({ length: 16 }, (_, c) => {
        const x = c * 26 - 6, y = r * 26 - 6, h = (r + c) % 2 === 0;
        return `<rect x="${x}" y="${y}" width="${h ? 24 : 10}" height="${h ? 10 : 24}" rx="3" fill="${h ? "#b88c3e" : "#8f6a2a"}"/><rect x="${h ? x : x + 13}" y="${h ? y + 13 : y}" width="${h ? 24 : 10}" height="${h ? 10 : 24}" rx="3" fill="${h ? "#8f6a2a" : "#b88c3e"}"/>`; }).join("")).join("")}</g>
      <ellipse cx="200" cy="246" rx="140" ry="18" fill="#202820" opacity=".25"/>
      <path d="M78 120 C80 230 320 230 322 120 Z" fill="#c9a05a" stroke="#5e4417" stroke-width="3"/>
      <g stroke="#5e4417" stroke-width="2" fill="none">${Array.from({ length: 6 }, (_, i) => `<path d="M${84 + i * 2} ${140 + i * 16} C150 ${150 + i * 16} 250 ${150 + i * 16} ${316 - i * 2} ${140 + i * 16}"/>`).join("")}
      ${Array.from({ length: 11 }, (_, i) => `<path d="M${100 + i * 20} 124 L${120 + i * 16} 214"/>`).join("")}</g>
      <ellipse cx="200" cy="120" rx="122" ry="16" fill="#e7cf95" stroke="#5e4417" stroke-width="3"/>` },
  { key: "handloom", region: "Weaving clusters across India", gi: false, match: ["handloom", "weav", "khadi", "ikat", "saree", "sari", "loom"],
    svg: `<rect width="400" height="300" fill="#f2ebdd"/>${["#202820", "#c69a55", "#8a4b2a", "#2f6b5a", "#7a1840", "#c69a55", "#202820"].map((c, i) =>
        `<rect x="0" y="${i * 44 - 4}" width="400" height="${i % 2 ? 10 : 24}" fill="${c}" opacity=".92"/>`).join("")}
      <g opacity=".55">${Array.from({ length: 40 }, (_, i) => `<rect x="${i * 10}" y="0" width="3" height="300" fill="${i % 4 === 0 ? "#7a1840" : "#25251f"}" opacity="${i % 4 === 0 ? 0.5 : 0.12}"/>`).join("")}</g>
      <g transform="translate(200 150)"><rect x="-120" y="-38" width="240" height="76" fill="#f2ebdd" stroke="#202820" stroke-width="3"/>
      ${Array.from({ length: 9 }, (_, i) => `<path d="M${-102 + i * 26} -26 l11 13 l-11 13 l-11 -13 Z" fill="${i % 2 ? "#c69a55" : "#7a1840"}"/><path d="M${-102 + i * 26} 6 l11 13 l-11 13 l-11 -13 Z" fill="${i % 2 ? "#7a1840" : "#c69a55"}"/>`).join("")}</g>` },
];
const craftSvg = (c) => `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(t("c_" + c.key))}">${c.svg}</svg>`;
// photo first (if the team added one), drawing underneath as fallback
const craftArt = (c) => `<div class="cart">${craftSvg(c)}${CRAFT_PHOTOS.includes(c.key) ? `<img src="photos/${c.key}.jpg" alt="${esc(t("c_" + c.key))}" loading="lazy" onerror="this.remove()">` : ""}</div>`;
function craftOf(text) {
  const s = String(text || "").toLowerCase();
  return CRAFTS.find((c) => c.key === s) || CRAFTS.find((c) => c.match.some((m) => s.includes(m))) || null;
}
const productCraft = (p) => craftOf(p.category) || craftOf(p.craft);
