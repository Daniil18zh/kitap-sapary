// Иллюстрации без картинок: всё нарисовано SVG прямо в коде, поэтому работает офлайн и весит пару килобайт.
// journeyMap() рисует карту книги как дорогу через степь: Баянаул на горизонте, юрты, тюльпаны, озеро.

const ICONS = {
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  cup: '<path d="M7 4h10v4a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M9 17h6"/>',
  gift: '<rect x="3" y="9" width="18" height="11" rx="1"/><path d="M2 9h20M12 9v11M12 9c-1-4-6-5-6-2s4 2 6 2c2 0 6 1 6-2s-5-2-6 2"/>',
  horse: '<path d="M5 20c0-5 2-8 5-10l-1-4 3 2 3-3 1 4c2 1 3 3 3 5l-2 1-2-2-2 1v6"/><circle cx="14.5" cy="7.5" r=".6" fill="currentColor"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
};
const icon = (name, size = 24) =>
  `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

// --- мелкие детали пейзажа; каждая рисуется вокруг точки (0,0) ---
const DECOR = {
  yurt: `<ellipse cx="0" cy="1" rx="24" ry="4" fill="#000" opacity=".06"/>
    <path d="M-20 0V-13Q0-33 20-13V0Z" fill="#fbf7ee" stroke="#7d6450" stroke-width="1.4"/>
    <path d="M-20-13Q0-33 20-13" fill="none" stroke="#b8412f" stroke-width="3"/>
    <path d="M-20-8H20" stroke="#b8412f" stroke-width="1.2" stroke-dasharray="3 2"/>
    <path d="M-5 0V-9H5V0" fill="#b8412f"/><path d="M-2-27h4" stroke="#7d6450" stroke-width="2"/>`,
  tulips: [[-10, 0, "#d9473a"], [0, -4, "#f2b33d"], [9, 1, "#d9473a"]].map(([x, y, c]) =>
    `<path d="M${x} ${y + 10}V${y}" stroke="#6f8f55" stroke-width="1.6"/><path d="M${x - 1} ${y + 7}q-5-2-5-7" stroke="#6f8f55" stroke-width="1.4" fill="none"/>
     <path d="M${x - 4} ${y - 6}q0 7 4 7t4-7l-2 2-2-3-2 3z" fill="${c}"/>`).join(""),
  tree: `<path d="M0 0V-14M0-9l-6-6M0-11l5-6" stroke="#7d6450" stroke-width="2" stroke-linecap="round"/>
    <circle cx="-7" cy="-19" r="7" fill="#9bb07f"/><circle cx="5" cy="-22" r="8" fill="#8aa36f"/><circle cx="-1" cy="-28" r="7" fill="#a5b98a"/>`,
  lake: `<ellipse cx="0" cy="0" rx="34" ry="11" fill="#bfe2e3"/><ellipse cx="0" cy="-2" rx="26" ry="6" fill="#d6eeee"/>
    <path d="M-14 0h10M4 3h12" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>`,
  rocks: `<path d="M-30 0Q-26-22-12-24Q-4-34 6-24Q20-26 26 0Z" fill="#b9b3a4"/>
    <path d="M-12-24Q-8-12-14 0M6-24Q2-10 8 0" stroke="#a39c8c" stroke-width="1.5" fill="none"/>`,
  birds: `<path d="M-12-4q4-5 8 0q4-5 8 0M8-14q3-4 6 0q3-4 6 0" stroke="#5b5a7a" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
  stone: `<path d="M-5 0V-20Q0-26 5-20V0Z" fill="#c8c1b0"/><path d="M-2-17h4M-1-13h2" stroke="#a39c8c" stroke-width="1.2"/>`,
  grass: `<path d="M-8 0q2-8 0-12M-3 0q0-9 4-13M3 0q1-7 6-10M8 0q-1-6 3-8" stroke="#9fb184" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
};
const DECOR_ORDER = ["yurt", "tulips", "tree", "lake", "stone", "rocks", "tulips", "yurt", "birds", "tree", "grass", "lake", "tulips", "stone"];

function journeyMap(book, horse) {
  const W = 360, TOP = 190, STEP = 128;
  const ch = book.chapters;
  const H = TOP + ch.length * STEP + 90;
  const pts = ch.map((_, i) => [Math.round(180 + 92 * Math.sin(i * 1.15 + 0.3)), TOP + i * STEP]);
  const cur = ch.findIndex((c) => c.status === "unlocked");
  const lastPassed = ch.map((c) => c.status).lastIndexOf("passed");
  const curve = (a, b) => { const [x1, y1] = pts[a], [x2, y2] = pts[b]; return `C${x1} ${y1 + 64} ${x2} ${y2 - 64} ${x2} ${y2}`; };
  const road = (from, to) => `M${pts[from][0]} ${pts[from][1]}` + Array.from({ length: to - from }, (_, k) => curve(from + k, from + k + 1)).join("");
  const full = road(0, ch.length - 1) + `C${pts.at(-1)[0]} ${pts.at(-1)[1] + 50} 180 ${H - 90} 180 ${H - 60}`;
  const done = lastPassed >= 0 ? road(0, Math.min(lastPassed + 1, ch.length - 1)) : "";

  // холмы: мягкие полосы, чередуются оттенки ковыля
  let hills = "";
  for (let y = TOP - 40, k = 0; y < H; y += STEP, k++) {
    const dx = k % 2 ? 60 : -40;
    hills += `<path d="M0 ${y + 30}Q${90 + dx} ${y - 20} ${200 + dx} ${y + 20}T${W} ${y + 4}V${H}H0Z" fill="${k % 2 ? "#e3ead3" : "#dbe5c9"}" opacity=".55"/>`;
  }
  // детали — в стороне от дороги, между главами
  let decor = "";
  for (let i = 0; i < ch.length; i++) {
    const midY = TOP + i * STEP + STEP / 2;
    const [px] = pts[Math.min(i + 1, ch.length - 1)];
    const side = (pts[i][0] + px) / 2 > 180 ? 52 : 308;
    const name = DECOR_ORDER[i % DECOR_ORDER.length];
    decor += `<g transform="translate(${side + ((i * 37) % 21) - 10} ${midY + 10})">${DECOR[name]}</g>`;
    if (i % 3 === 1) decor += `<g transform="translate(${W - side + 20 * Math.sign(180 - side)} ${midY + 50}) scale(.8)">${DECOR.grass}</g>`;
  }
  const fogY = cur >= 0 ? pts[cur][1] + 70 : H;

  const svg = `<svg class="terrain" viewBox="0 0 ${W} ${H}" aria-hidden="true">
    <defs>
      <linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe9ee"/><stop offset="1" stop-color="#eef3e6"/></linearGradient>
      <linearGradient id="fogG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f6f1" stop-opacity="0"/><stop offset=".25" stop-color="#f4f6f1" stop-opacity=".55"/><stop offset="1" stop-color="#f4f6f1" stop-opacity=".7"/></linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="#eef3e6"/>
    <rect width="${W}" height="200" fill="url(#skyG)"/>
    <circle cx="276" cy="62" r="24" fill="#f7d27a"/><circle cx="276" cy="62" r="34" fill="#f7d27a" opacity=".25"/>
    <g fill="#fff" opacity=".85"><ellipse cx="70" cy="48" rx="26" ry="8"/><ellipse cx="88" cy="42" rx="16" ry="9"/><ellipse cx="196" cy="86" rx="20" ry="6"/></g>
    <path d="M0 150Q30 108 58 122Q78 84 104 112Q122 96 140 124Q170 100 196 134Q232 96 262 128Q296 104 322 130Q342 118 360 128V200H0Z" fill="#b9c3c6"/>
    <path d="M0 162Q40 136 78 150Q120 128 160 156Q210 134 250 154Q300 138 360 150V200H0Z" fill="#a9b7a6"/>
    <text x="22" y="182" class="place">Баянаул</text>
    ${hills}
    <path d="${full}" fill="none" stroke="#f6f0dc" stroke-width="20" stroke-linecap="round"/>
    <path d="${full}" fill="none" stroke="#cbb88d" stroke-width="3" stroke-dasharray="1 9" stroke-linecap="round"/>
    ${done ? `<path d="${done}" fill="none" stroke="#f2b33d" stroke-width="5" stroke-linecap="round"/>` : ""}
    ${decor}
    <rect y="${fogY}" width="${W}" height="${H - fogY}" fill="url(#fogG)"/>
    <g transform="translate(180 ${H - 50})"><path d="M0 0V-34" stroke="#7d6450" stroke-width="2"/><path d="M0-34h22l-6 6 6 6H0" fill="#b8412f"/>
      <ellipse cx="0" cy="2" rx="18" ry="4" fill="#000" opacity=".07"/></g>
  </svg>`;

  const nodes = ch.map((c, i) => {
    const [x, y] = pts[i];
    const [label, ...rest] = c.title.split(". ");
    const name = rest.join(". ") || label;
    const right = x < 180;
    const href = c.status === "locked" ? "" : `href="#/read/${book.id}/${c.n}"`;
    const face = c.status === "passed" ? icon("check", 26) : c.status === "locked" ? icon("lock", 20) : c.n;
    const sub = c.status === "passed" ? `доверие ${c.trust}` : c.status === "locked" ? "пока закрыта" : "читать сейчас";
    return `<div class="stop ${c.status} ${right ? "r" : "l"}" style="left:${(x / W) * 100}%;top:${(y / H) * 100}%">
      ${i === cur ? `<span class="rider">${horse}</span>` : ""}
      <a class="mcoin" ${href} aria-label="${esc(c.title)}">${face}</a>
      <div class="tag"><small>${esc(label)}</small><b>${esc(name)}</b><span>${sub}</span></div></div>`;
  }).join("");
  return `<div class="journey" style="aspect-ratio:${W}/${H}">${svg}${nodes}</div>`;
}

// Шапка экрана входа: рассвет над Баянаулом, юрта, тюльпаны, всадник посередине
function heroScene(horse) {
  return `<div class="scene"><svg viewBox="0 0 360 170" aria-hidden="true">
    <defs><linearGradient id="hs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22204f"/><stop offset=".55" stop-color="#5b4f8f"/><stop offset="1" stop-color="#f2b98a"/></linearGradient></defs>
    <rect width="360" height="170" fill="url(#hs)"/>
    <g fill="#fff"><circle cx="40" cy="26" r="1.2"/><circle cx="120" cy="14" r="1"/><circle cx="300" cy="22" r="1.3"/><circle cx="220" cy="40" r=".9"/><circle cx="70" cy="60" r=".8"/></g>
    <circle cx="250" cy="118" r="30" fill="#f7d27a"/>
    <path d="M0 120Q30 84 58 98Q78 62 104 90Q122 74 140 102Q170 78 196 110Q232 74 262 106Q296 82 322 108Q342 96 360 104V170H0Z" fill="#3d3a74"/>
    <path d="M0 136Q50 116 100 132Q160 112 220 134Q290 114 360 128V170H0Z" fill="#6f8f55"/>
    <path d="M0 152Q90 138 180 150Q270 140 360 148V170H0Z" fill="#8aa36f"/>
    <g transform="translate(62 150) scale(.9)">${DECOR.yurt}</g>
    <g transform="translate(300 160) scale(.8)">${DECOR.tulips}</g>
    <g transform="translate(118 162) scale(.7)">${DECOR.tulips}</g>
  </svg><span class="rider">${horse}</span></div>`;
}
