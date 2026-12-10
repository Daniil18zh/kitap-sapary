// Иллюстрации без картинок: всё нарисовано SVG прямо в коде, поэтому работает офлайн и весит пару килобайт.
// Цвета не зашиты: у деталей пейзажа классы k-*, а их цвет задают переменные --m-* в styles.css.
// Поэтому в тёмной теме та же карта становится ночной степью, а не «серой картинкой».

// ---------- иконки интерфейса (контурные, цвет = цвет текста) ----------
const ICONS = {
  home: '<path d="M3 20h18"/><path d="M4.5 20v-7.5C4.5 8 8 5 12 5s7.5 3 7.5 7.5V20"/><path d="M4.5 12.5h15"/><path d="M10 20v-4.5h4V20"/><path d="M12 5V3"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  cup: '<path d="M7 4h10v4a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M9 17h6"/>',
  gift: '<rect x="3" y="9" width="18" height="11" rx="1"/><path d="M2 9h20M12 9v11M12 9c-1-4-6-5-6-2s4 2 6 2c2 0 6 1 6-2s-5-2-6 2"/>',
  horse: '<path d="M5 20c0-5 2-8 5-10l-1-4 3 2 3-3 1 4c2 1 3 3 3 5l-2 1-2-2-2 1v6"/><circle cx="14.5" cy="7.5" r=".6" fill="currentColor"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  swords: '<path d="M4 4l10 10M20 4L10 14M14 14l2 2-2 2-2-2M10 14l-2 2 2 2 2-2M5 19l2-2M19 19l-2-2"/>',
  teach: '<path d="M3 9l9-4 9 4-9 4z"/><path d="M7 11v4c0 1.5 2.2 3 5 3s5-1.5 5-3v-4"/>',
  share: '<path d="M12 15V3M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
};
const icon = (name, size = 24) =>
  `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

// цветные значки шапки: огонь серии, монета-жетон, звезда баллов
const STAT_ICONS = {
  flame: '<path d="M12 22c-4 0-7-2.8-7-6.8 0-3.4 2.3-5.6 3.6-7.2.3 1.9 1.2 3 2.2 3.4C10.6 7.6 12.2 4.6 15 2c-.3 3.2 1 5.2 2.5 7.2C18.6 10.7 19 12.4 19 15.2 19 19.2 16 22 12 22z" fill="#f0604d"/><path d="M12 22c-2 0-3.5-1.4-3.5-3.4 0-2 1.6-3.2 2.6-4.6.4 1.2 1.2 1.8 2 2 .4-1 .6-2 .5-3.2 1.4 1.3 2.4 3 2.4 5 0 2.6-1.8 4.2-4 4.2z" fill="#f7c948"/>',
  coin: '<circle cx="12" cy="12" r="9.5" fill="#f2b33d"/><circle cx="12" cy="12" r="7" fill="none" stroke="#c98a0c" stroke-width="1.3"/><path d="M12 7.5v9M9.5 10c0-1.2 1.1-2 2.5-2s2.5.7 2.5 1.8c0 2.5-5 1.6-5 4.2 0 1.1 1.1 1.9 2.5 1.9s2.5-.8 2.5-2" fill="none" stroke="#8a5d06" stroke-width="1.5" stroke-linecap="round"/>',
  star: '<path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5-4.9-4.5 6.6-.8z" fill="#f7c948" stroke="#e0a22a" stroke-width="1.2" stroke-linejoin="round"/>',
};
const statIcon = (n) => `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">${STAT_ICONS[n]}</svg>`;

// шаңырақ — венец юрты, знак логотипа
const SHANYRAK = `<svg class="emblem" width="30" height="30" viewBox="0 0 40 40" aria-hidden="true">
  <circle cx="20" cy="20" r="17" fill="none" stroke="#f2b33d" stroke-width="2.5"/>
  <circle cx="20" cy="20" r="11" fill="none" stroke="#f2b33d" stroke-width="1.6"/>
  <path d="M11 11Q20 20 29 11M11 29Q20 20 29 29M11 11Q20 20 11 29M29 11Q20 20 29 29" fill="none" stroke="#f2b33d" stroke-width="1.6"/>
  <path d="M20 3v-1M20 38v-1M3 20H2M38 20h-1M8 8l-.8-.8M32 32l.8.8M32 8l.8-.8M8 32l-.8.8" stroke="#f2b33d" stroke-width="2.4" stroke-linecap="round"/></svg>`;

// ---------- детали пейзажа; каждая рисуется вокруг точки (0,0) ----------
const tulip = (x, y, c, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 10V0" class="k-stem" stroke-width="1.6"/><path d="M-1 7q-5-2-5-7" class="k-stem" stroke-width="1.4" fill="none"/>
   <path d="M-4-6q0 7 4 7t4-7l-2 2-2-3-2 3z" class="${c}"/></g>`;
const DECOR = {
  yurt: `<ellipse cx="0" cy="1" rx="24" ry="4" class="k-shadow"/>
    <path d="M-20 0V-13Q0-33 20-13V0Z" class="k-yurt k-wood-s" stroke-width="1.4"/>
    <path d="M-20-13Q0-33 20-13" fill="none" class="k-felt-s" stroke-width="3"/>
    <path d="M-20-8H20" class="k-felt-s" stroke-width="1.2" stroke-dasharray="3 2"/>
    <circle cx="0" cy="-5" r="9" class="k-glow"/>
    <path d="M-5 0V-9H5V0" class="k-door"/><path d="M-2-27h4" class="k-wood-s" stroke-width="2"/>`,
  tulips: tulip(-10, 0, "k-tul1") + tulip(0, -4, "k-tul2") + tulip(9, 1, "k-tul1") + tulip(17, 3, "k-tul3", .8),
  tree: `<ellipse cx="0" cy="1" rx="14" ry="3" class="k-shadow"/><path d="M0 0V-14M0-9l-6-6M0-11l5-6" class="k-wood-s" stroke-width="2" stroke-linecap="round"/>
    <circle cx="-7" cy="-19" r="7" class="k-leaf1"/><circle cx="5" cy="-22" r="8" class="k-leaf2"/><circle cx="-1" cy="-28" r="7" class="k-leaf3"/>`,
  lake: `<ellipse cx="0" cy="0" rx="34" ry="11" class="k-lake"/><ellipse cx="0" cy="-2" rx="26" ry="6" class="k-lake2"/>
    <path d="M-14 0h10M4 3h12" class="k-ripple" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M-38 4q2-9 0-14M-33 6q1-8 4-12M30 5q2-8-1-12" class="k-grass" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
  rocks: `<path d="M-30 0Q-26-22-12-24Q-4-34 6-24Q20-26 26 0Z" class="k-stone"/>
    <path d="M-12-24Q-8-12-14 0M6-24Q2-10 8 0" class="k-stone-s" stroke-width="1.5" fill="none"/>
    <path d="M18 0q0-6 6-7" class="k-grass" stroke-width="1.4" fill="none"/>`,
  birds: `<path d="M-12-4q4-5 8 0q4-5 8 0M8-14q3-4 6 0q3-4 6 0M-24-16q3-3 5 0q3-3 5 0" class="k-bird" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
  stone: `<ellipse cx="0" cy="1" rx="8" ry="2" class="k-shadow"/><path d="M-5 0V-20Q0-26 5-20V0Z" class="k-stone"/><path d="M-2-17h4M-1-13h2" class="k-stone-s" stroke-width="1.2"/>
    ${tulip(10, -8, "k-tul2", .7)}`,
  sheep: [[-14, 0], [0, -6], [12, 2]].map(([x, y]) =>
    `<g transform="translate(${x} ${y})"><path d="M-4 3v3M3 3v3" class="k-wood-s" stroke-width="1.2"/>
     <ellipse cx="0" cy="0" rx="7" ry="4.6" class="k-sheep"/><circle cx="6.5" cy="-1.5" r="2.4" class="k-sheep-h"/></g>`).join(""),
  grass: `<path d="M-8 0q2-8 0-12M-3 0q0-9 4-13M3 0q1-7 6-10M8 0q-1-6 3-8" class="k-grass" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
};
const DECOR_ORDER = ["yurt", "tulips", "tree", "sheep", "lake", "stone", "rocks", "tulips", "yurt", "birds", "tree", "sheep", "lake", "tulips"];

// детерминированный «случайный» генератор: карта всегда одинаковая у всех учеников
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

function journeyMap(book, horse, labels) {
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
  // где проходит дорога на высоте y (приближение кривой) — чтобы цветы не росли на дороге
  const roadX = (y) => {
    const i = Math.max(0, Math.min(ch.length - 2, Math.floor((y - TOP) / STEP)));
    const tt = Math.max(0, Math.min(1, (y - pts[i][1]) / STEP));
    return pts[i][0] + (pts[i + 1][0] - pts[i][0]) * (3 * tt * tt - 2 * tt * tt * tt);
  };

  let hills = "";
  for (let y = TOP - 40, k = 0; y < H; y += STEP, k++) {
    const dx = k % 2 ? 60 : -40;
    hills += `<path d="M0 ${y + 30}Q${90 + dx} ${y - 20} ${200 + dx} ${y + 20}T${W} ${y + 4}V${H}H0Z" class="${k % 2 ? "k-hill2" : "k-hill1"}"/>`;
  }

  const rand = rng(book.id.length * 7919 + ch.length);
  let flowers = "", decor = "";
  // россыпь мелких цветов по всей степи
  const FL = ["k-tul1", "k-tul2", "k-fl3", "k-fl4"];
  for (let k = 0; k < ch.length * 18; k++) {
    const y = TOP - 10 + rand() * (H - TOP - 60), x = 10 + rand() * (W - 20);
    if (Math.abs(x - roadX(y)) < 26) continue;
    flowers += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(1.3 + rand() * 1.2).toFixed(1)}" class="${FL[k % FL.length]}"/>`;
  }
  for (let i = 0; i < ch.length; i++) {
    const midY = TOP + i * STEP + STEP / 2;
    const rx = roadX(midY);
    const side = rx > 180 ? 52 : 308;
    const name = DECOR_ORDER[i % DECOR_ORDER.length];
    const here = routePlace(book.id, i + 1), before = routePlace(book.id, i);
    if (here && here !== before) {
      // новое место романа — рисуем его ориентир крупно у дороги, рядом с главой
      decor += `<g transform="translate(${side} ${TOP + i * STEP + 18}) scale(2.6)" class="landmark">${PLACE_GLYPH[here.kind]}</g>`;
    } else decor += `<g transform="translate(${side + ((i * 37) % 21) - 10} ${midY + 12}) scale(1.15)">${DECOR[name]}</g>`;
    // вторая деталь: тюльпаны ближе к дороге, но не на ней; третья — трава или ещё тюльпаны у края
    const nearX = rx + (rx > 180 ? -58 : 58);
    decor += `<g transform="translate(${nearX.toFixed(0)} ${midY + 46}) scale(.85)">${DECOR.tulips}</g>`;
    const edgeX = side < 180 ? 22 + (i % 3) * 8 : 338 - (i % 3) * 8;
    decor += `<g transform="translate(${edgeX} ${midY - 30}) scale(.7)">${i % 2 ? DECOR.grass : DECOR.tulips}</g>`;
  }
  const fogY = cur >= 0 ? pts[cur][1] + 70 : H;
  const stars = Array.from({ length: 22 }, () => `<circle cx="${(rand() * W).toFixed(0)}" cy="${(rand() * 120).toFixed(0)}" r="${(0.6 + rand() * 0.9).toFixed(1)}"/>`).join("");

  const svg = `<svg class="terrain" viewBox="0 0 ${W} ${H}" aria-hidden="true">
    <defs>
      <linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="k-sky1"/><stop offset="1" class="k-sky2"/></linearGradient>
      <linearGradient id="fogG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="k-fog" stop-opacity="0"/><stop offset=".25" class="k-fog" stop-opacity=".22"/><stop offset="1" class="k-fog" stop-opacity=".4"/></linearGradient>
    </defs>
    <rect width="${W}" height="${H}" class="k-land"/>
    <rect width="${W}" height="200" fill="url(#skyG)"/>
    <g class="k-stars">${stars}</g>
    <circle cx="276" cy="62" r="34" class="k-sun" opacity=".25"/><circle cx="276" cy="62" r="24" class="k-sun"/><circle cx="286" cy="55" r="21" class="k-bite"/>
    <g class="k-cloud"><ellipse cx="70" cy="48" rx="26" ry="8"/><ellipse cx="88" cy="42" rx="16" ry="9"/><ellipse cx="196" cy="86" rx="20" ry="6"/></g>
    <g transform="translate(120 70)">${DECOR.birds}</g>
    <path d="M0 150Q30 108 58 122Q78 84 104 112Q122 96 140 124Q170 100 196 134Q232 96 262 128Q296 104 322 130Q342 118 360 128V200H0Z" class="k-mtn1"/>
    <path d="M0 162Q40 136 78 150Q120 128 160 156Q210 134 250 154Q300 138 360 150V200H0Z" class="k-mtn2"/>
    <text x="22" y="182" class="k-place">Баянаул</text>
    ${hills}
    ${flowers}
    <path d="${full}" fill="none" class="k-road-edge" stroke-width="25" stroke-linecap="round"/>
    <path d="${full}" fill="none" class="k-road" stroke-width="21" stroke-linecap="round"/>
    <path d="${full}" fill="none" class="k-dash" stroke-width="3" stroke-dasharray="1 9" stroke-linecap="round"/>
    ${done ? `<path d="${done}" fill="none" class="k-done-glow" stroke-width="14" stroke-linecap="round"/><path d="${done}" fill="none" class="k-done" stroke-width="6" stroke-linecap="round"/>` : ""}
    ${decor}
    <rect y="${fogY}" width="${W}" height="${H - fogY}" fill="url(#fogG)"/>
    <g transform="translate(180 ${H - 50})"><ellipse cx="0" cy="2" rx="18" ry="4" class="k-shadow"/><path d="M0 0V-34" class="k-wood-s" stroke-width="2"/>
      <path d="M0-34h22l-6 6 6 6H0" class="k-felt"/><text x="0" y="20" text-anchor="middle" class="k-place">${esc(labels.finish)}</text></g>
  </svg>`;

  const nodes = ch.map((c, i) => {
    const [x, y] = pts[i];
    const parts = c.title.split(". ");
    const name = parts.length > 1 ? parts.slice(1).join(". ") : c.title;
    const right = x < 180;
    const href = c.status === "locked" ? "" : `href="#/read/${book.id}/${c.n}"`;
    const face = c.status === "passed" ? icon("check", 26) : c.status === "locked" ? icon("lock", 20) : c.n;
    const sub = c.status === "passed" ? labels.passed(c.trust) : c.status === "locked" ? labels.locked : labels.open;
    return `<div class="stop ${c.status} ${right ? "r" : "l"}" style="left:${(x / W) * 100}%;top:${(y / H) * 100}%">
      ${i === cur ? `<span class="rider">${horse}</span>` : ""}
      <a class="mcoin" ${href} aria-label="${esc(c.title)}">${face}</a>
      <div class="tag"><small>${esc(labels.ch(c.n))}${labels.place?.(c.n) ? ` · ${esc(labels.place(c.n))}` : ""}</small><b>${esc(name)}</b><span>${sub}</span></div></div>`;
  }).join("");
  return `<div class="journey" style="aspect-ratio:${W}/${H}">${svg}${nodes}</div>`;
}

// Шапка экрана входа: ночь над Баянаулом, юрта, тюльпаны, всадник посередине
function heroScene(horse) {
  return `<div class="scene"><svg viewBox="0 0 360 170" aria-hidden="true">
    <defs><linearGradient id="hs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22204f"/><stop offset=".55" stop-color="#5b4f8f"/><stop offset="1" stop-color="#f2b98a"/></linearGradient></defs>
    <rect width="360" height="170" fill="url(#hs)"/>
    <g fill="#fff"><circle cx="40" cy="26" r="1.2"/><circle cx="120" cy="14" r="1"/><circle cx="300" cy="22" r="1.3"/><circle cx="220" cy="40" r=".9"/><circle cx="70" cy="60" r=".8"/><circle cx="170" cy="30" r=".7"/><circle cx="330" cy="58" r=".8"/></g>
    <circle cx="250" cy="118" r="30" fill="#f7d27a"/>
    <path d="M0 120Q30 84 58 98Q78 62 104 90Q122 74 140 102Q170 78 196 110Q232 74 262 106Q296 82 322 108Q342 96 360 104V170H0Z" fill="#3d3a74"/>
    <path d="M0 136Q50 116 100 132Q160 112 220 134Q290 114 360 128V170H0Z" fill="#6f8f55"/>
    <path d="M0 152Q90 138 180 150Q270 140 360 148V170H0Z" fill="#8aa36f"/>
    <g class="hero-day"><g transform="translate(62 150) scale(.9)">${DECOR.yurt}</g>
    <g transform="translate(300 160) scale(.8)">${DECOR.tulips}</g><g transform="translate(118 162) scale(.7)">${DECOR.tulips}</g>
    <g transform="translate(200 163) scale(.6)">${DECOR.sheep}</g></g>
  </svg><span class="rider">${horse}</span></div>`;
}

// ---------- обложки: иллюстрация в духе классических изданий для каждой книги ----------
const COVER_ART = {
  "kapitanskaya-dochka": ["#6e1f2a", `<path d="M44 86V58h8v-6h4v6h8v-6h4v6h8v28z" fill="#f3e3bf"/><path d="M60 52V34l14 5-14 5" fill="#c9a55a" stroke="#c9a55a"/>
    <path d="M52 86v-9a8 8 0 0 1 16 0v9" fill="#6e1f2a"/><g fill="#fff" opacity=".85"><circle cx="24" cy="40" r="2"/><circle cx="34" cy="64" r="1.5"/><circle cx="92" cy="48" r="2"/><circle cx="98" cy="74" r="1.4"/><circle cx="84" cy="30" r="1.3"/><circle cx="28" cy="82" r="1.6"/></g>
    <path d="M14 56q14-10 28-2M80 64q14-10 28-2" stroke="#fff" stroke-opacity=".5" fill="none" stroke-width="1.5"/>`],
  "taras-bulba": ["#2f4a2e", `<path d="M30 92Q50 50 92 30" stroke="#e9dcb4" stroke-width="4" fill="none"/><path d="M90 92Q70 50 28 30" stroke="#e9dcb4" stroke-width="4" fill="none"/>
    <path d="M24 86l14 10M96 86l-14 10" stroke="#c9a55a" stroke-width="5" stroke-linecap="round"/>`],
  revizor: ["#a3741f", `<path d="M36 40h48v22c0 16-11 28-24 28S36 78 36 62z" fill="#f6ecd2"/><path d="M44 56q5-5 10 0M66 56q5-5 10 0" stroke="#3a2a10" stroke-width="2.5" fill="none"/>
    <path d="M48 72q12 10 24 0" stroke="#3a2a10" stroke-width="2.5" fill="none"/><path d="M36 44l-8-8M84 44l8-8" stroke="#f6ecd2" stroke-width="2"/>`],
  mtsyri: ["#2e4a66", `<path d="M10 92l26-40 14 18 18-34 28 56z" fill="#c3d3de"/><path d="M60 36l9 14-6-2-4 6-4-6-5 2z" fill="#fff"/>
    <path d="M30 60l6-8 5 7" fill="#fff"/><path d="M14 98q20-8 40 0t40 0" stroke="#7fb1c9" stroke-width="2.5" fill="none"/>`],
  dubrovsky: ["#3d3324", `<path d="M60 96V64M60 74l-12-10M60 70l12-12" stroke="#a88a5a" stroke-width="5" stroke-linecap="round"/>
    <circle cx="44" cy="54" r="16" fill="#6f8a4c"/><circle cx="76" cy="50" r="18" fill="#7f9b58"/><circle cx="60" cy="38" r="18" fill="#8fab66"/>`],
  "kara-sozder": ["#16646d", `<path d="M60 26v40" stroke="#e8d7a8" stroke-width="5" stroke-linecap="round"/><ellipse cx="60" cy="80" rx="20" ry="16" fill="#c9a55a"/>
    <circle cx="60" cy="78" r="5" fill="#16646d"/><path d="M58 28v62M62 28v62" stroke="#3a2a10" stroke-width=".8"/>
    <path d="M18 30c0-8 10-8 10-2s-6 5-6 1M102 30c0-8-10-8-10-2s6 5 6 1M18 96c0 8 10 8 10 2s-6-5-6-1M102 96c0 8-10 8-10 2s6-5 6-1" stroke="#e8d7a8" stroke-width="1.6" fill="none"/>`],
  altynsarin: ["#7a4b1e", `<circle cx="60" cy="50" r="14" fill="#f2c45e"/><path d="M60 26v-6M40 34l-4-4M80 34l4-4M34 50h-6M86 50h6" stroke="#f2c45e" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M24 92q18-10 36 0q18-10 36 0V74q-18-10-36 0q-18-10-36 0z" fill="#f6ecd2"/><path d="M60 74v18" stroke="#7a4b1e" stroke-width="1.5"/>`],
  koksherek: ["#2f3650", `<circle cx="80" cy="36" r="13" fill="#e9e2c8"/><circle cx="86" cy="32" r="11" fill="#2f3650"/>
    <path d="M28 92l8-26 10-8 4-16 8 12 14 4 10 12-6 4-12-4-8 22z" fill="#9aa3b8"/><circle cx="55" cy="58" r="1.6" fill="#f2c45e"/>`],
  "treasure-island": ["#1f5f78", `<ellipse cx="60" cy="86" rx="34" ry="9" fill="#e6cf95"/><path d="M62 84q-2-26 4-40" stroke="#7a5a33" stroke-width="3.5" fill="none"/>
    <path d="M66 44q-18-4-24 6M66 44q16-8 26 2M66 44q-4-14-16-14M66 44q12-12 22-8" stroke="#5f9b5a" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M40 80l6 6M46 80l-6 6" stroke="#b8412f" stroke-width="2.5"/><path d="M10 100q10-5 20 0t20 0 20 0 20 0 20 0" stroke="#9fd3e0" stroke-width="2" fill="none"/>`],
  sherlock: ["#2b2b3d", `<circle cx="54" cy="54" r="20" fill="none" stroke="#e8d7a8" stroke-width="5"/><circle cx="54" cy="54" r="16" fill="#3f4a6a" opacity=".6"/>
    <path d="M69 69l18 18" stroke="#c9a55a" stroke-width="7" stroke-linecap="round"/><path d="M46 46q4-6 12-4" stroke="#fff" stroke-opacity=".6" stroke-width="2" fill="none"/>`],
  "tom-sawyer": ["#8a5a2b", `<g fill="#f3e6c8">${[22, 36, 50, 64, 78, 92].map((x) => `<path d="M${x} 96V52l5-7 5 7v44z"/>`).join("")}</g>
    <path d="M18 64h88M18 84h88" stroke="#d9c49a" stroke-width="3"/><circle cx="92" cy="32" r="9" fill="#f2c45e"/>`],
  "little-prince": ["#1d2f6b", `<circle cx="60" cy="68" r="22" fill="#e9c46a"/><path d="M60 46v-10" stroke="#5f9b5a" stroke-width="2"/><circle cx="60" cy="34" r="4" fill="#d9473a"/>
    <path d="M48 52l-4-8M70 50l3-7" stroke="#8a6a3a" stroke-width="2"/>
    <g fill="#f7e8b0"><path d="M24 28l2 4 4 1-4 1-2 4-2-4-4-1 4-1z"/><path d="M94 40l1.5 3 3 1-3 1-1.5 3-1.5-3-3-1 3-1z"/><circle cx="98" cy="88" r="1.6"/><circle cx="20" cy="80" r="1.3"/></g>`],
  amphibian: ["#14576b", `<path d="M10 52q12-8 25 0t25 0 25 0 25 0" stroke="#9fd3e0" stroke-width="2.5" fill="none"/>
    <path d="M40 76q16-14 34 0q-18 14-34 0zM74 76l12-8v16z" fill="#f2c45e"/><circle cx="48" cy="74" r="1.8" fill="#14576b"/>
    <g fill="#d6eff3"><circle cx="82" cy="60" r="2"/><circle cx="88" cy="52" r="1.4"/><circle cx="30" cy="92" r="1.6"/></g>`],
};
function wrapWords(text, max) {
  const lines = [];
  let line = "";
  for (const w of text.split(" ")) {
    if (line && (line + " " + w).length > max) { lines.push(line); line = w; } else line = line ? line + " " + w : w;
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}
// Настоящие иллюстрации из старых изданий (Wikimedia Commons, общественное достояние) — app/static/covers/.
// plain: картинка сама является обложкой или титулом с названием, поверх ничего не пишем.
// Для книг, чьи иллюстрации ещё под авторским правом, остаётся нарисованная обложка из COVER_ART.
const COVER_IMG = {
  "kapitanskaya-dochka": { crop: "xMidYMin", plain: true, credit_kk: "«Современник» журналындағы алғашқы жарияланым, 1836", credit: "Первая публикация в журнале «Современник», 1836",
    src: "https://commons.wikimedia.org/wiki/File:Captain%27s_Daughter_1837.jpg" },
  revizor: { crop: "xMidYMid", plain: true, credit_kk: "Алғашқы басылымның титулы, Санкт-Петербург, 1836", credit: "Титул первого издания, Санкт-Петербург, 1836",
    src: "https://commons.wikimedia.org/wiki/File:Nikolai_Gogol,_Revizor,_1836,_title_page.jpg" },
  dubrovsky: { crop: "xMidYMid", plain: true, credit_kk: "Б. М. Кустодиев жасаған мұқаба, 1919", credit: "Обложка Б. М. Кустодиева, 1919",
    src: "https://commons.wikimedia.org/wiki/File:Pushkin_Dubrovsky_1919.jpg" },
  "taras-bulba": { crop: "xMidYMin", credit_kk: "Михай Зичи, иллюстрация, 1890 жылдар", credit: "Михай Зичи, иллюстрация, 1890-е",
    src: "https://commons.wikimedia.org/wiki/File:Mihaly_Zichy-Taras_Bulba_Illustration_for_Story_N_Gogol_1890s.jpg" },
  mtsyri: { crop: "xMidYMin", credit_kk: "К. О. Брож, иллюстрация, 1901 жылға дейін", credit: "К. О. Брож, иллюстрация, до 1901",
    src: "https://commons.wikimedia.org/wiki/File:Иллюстрации_К.О.Брожа_к_произведению_Лермонтова_М._Ю._Мцыри_(cropped).jpg" },
  "treasure-island": { crop: "xMidYMin", credit_kk: "Н. К. Уайет, иллюстрация, 1911", credit: "Н. К. Уайет, иллюстрация, 1911",
    src: "https://commons.wikimedia.org/wiki/File:N._C._Wyeth_-_Treasure_Island_-_Captain_Bill_Bones.jpg" },
  sherlock: { crop: "xMidYMid", credit_kk: "Сидни Пэджет, Холмс портреті, 1904", credit: "Сидни Пэджет, портрет Холмса, 1904",
    src: "https://commons.wikimedia.org/wiki/File:Portrait_of_Sherlock_Holmes_by_Sidney_Paget-Cropped.jpg" },
  "tom-sawyer": { crop: "xMidYMid", credit_kk: "Тру Уильямс, алғашқы басылымның иллюстрациясы, 1876", credit: "Тру Уильямс, иллюстрация первого издания, 1876",
    src: "https://commons.wikimedia.org/wiki/File:Adventures_of_Tom_Sawyer-pg040.png" },
  "kara-sozder": { crop: "xMidYMin", credit_kk: "Абай Құнанбайұлының фотосуреті, XIX ғасырдың соңы", credit: "Фотография Абая Кунанбаева, конец XIX века",
    src: "https://commons.wikimedia.org/wiki/File:Abai_Kunanbaev.jpg" },
  altynsarin: { crop: "xMidYMin", credit_kk: "Ыбырай Алтынсариннің портреті, XIX ғасыр", credit: "Портрет Ыбырая Алтынсарина, XIX век",
    src: "https://commons.wikimedia.org/wiki/File:Altynsarin.jpg" },
};
function coverTitle(title, author, light) {
  const lines = wrapWords(title, 12);
  const fs = lines.some((l) => l.length > 10) ? 11.5 : 13;
  const y0 = 132 - (lines.length - 1) * fs * 0.6;
  return `<text x="60" y="${y0}" text-anchor="middle" class="cv-title${light ? " on-photo" : ""}">${lines.map((l, i) => `<tspan x="60" dy="${i ? fs * 1.15 : 0}" font-size="${fs}">${esc(l)}</tspan>`).join("")}</text>
    <text x="60" y="156" text-anchor="middle" class="cv-author">${esc(author)}</text>`;
}
function bookCover(id, title, author, cls = "") {
  const img = COVER_IMG[id];
  if (img) {
    return `<svg class="cover photo ${cls}" viewBox="0 0 120 170" role="img" aria-label="${esc(title)}">
      <defs><linearGradient id="cvShade" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" stop-color="#120f26" stop-opacity="0"/><stop offset=".72" stop-color="#120f26" stop-opacity=".82"/><stop offset="1" stop-color="#120f26" stop-opacity=".95"/></linearGradient></defs>
      <rect width="120" height="170" fill="#e8dcc0"/>
      <image href="/static/covers/${id}.jpg" width="120" height="170" preserveAspectRatio="${img.crop} slice" class="cv-img"/>
      ${img.plain ? "" : `<rect width="120" height="170" fill="url(#cvShade)"/>
      <rect x="7" y="7" width="106" height="156" rx="2" fill="none" stroke="#c9a55a" stroke-width="1.2" opacity=".85"/>${coverTitle(title, author, true)}`}
      <rect x="0" y="0" width="6" height="170" fill="#000" opacity=".22"/>
    </svg>`;
  }
  const [bg, art] = COVER_ART[id] || ["#3a3a6a", `<path d="M24 92q18-10 36 0q18-10 36 0V56q-18-10-36 0q-18-10-36 0z" fill="#f6ecd2"/><path d="M60 56v36" stroke="#3a3a6a" stroke-width="1.5"/>`];
  return `<svg class="cover ${cls}" viewBox="0 0 120 170" role="img" aria-label="${esc(title)}">
    <rect width="120" height="170" rx="4" fill="${bg}"/>
    <rect x="7" y="7" width="106" height="156" rx="2" fill="none" stroke="#c9a55a" stroke-width="1.2" opacity=".9"/>
    <rect x="0" y="0" width="7" height="170" fill="#000" opacity=".18"/>
    <g>${art}</g>
    ${coverTitle(title, author, false)}
  </svg>`;
}

// ---------- путь героя по настоящей географии романа ----------
// Места на стилизованной карте (север сверху, 360×236) и в какой главе герой где.
const ROUTES = {
  "kapitanskaya-dochka": {
    places: {
      // l: где подпись относительно значка — [dx, dy, выравнивание]; перенос строки в названии — символ 

      simbirsk: { x: 92, y: 104, ru: "Симбирск", kk: "Симбирск", kind: "town", l: [10, 4, "start"] },
      buran: { x: 160, y: 120, ru: "Буран\nв степи", kk: "Даладағы\nборан", kind: "snow", l: [0, 18, "middle"] },
      belogorsk: { x: 290, y: 140, ru: "Белогорская\nкрепость", kk: "Белогор\nбекінісі", kind: "fort", l: [12, 0, "start"] },
      orenburg: { x: 230, y: 152, ru: "Оренбург", kk: "Орынбор", kind: "town", l: [0, 19, "middle"] },
      berda: { x: 238, y: 122, ru: "Бердская слобода", kk: "Берда слободасы", kind: "camp", l: [0, -12, "middle"] },
      kazan: { x: 104, y: 56, ru: "Казань", kk: "Қазан", kind: "town", l: [10, 4, "start"] },
      peterburg: { x: 34, y: 22, ru: "Петербург", kk: "Петербор", kind: "palace", l: [10, 4, "start"] },
    },
    chapters: ["simbirsk", "buran", "belogorsk", "belogorsk", "belogorsk", "belogorsk", "belogorsk", "belogorsk",
      "orenburg", "orenburg", "berda", "belogorsk", "kazan", "peterburg"],
  },
};
const routePlace = (bookId, n) => { const r = ROUTES[bookId]; return r ? r.places[r.chapters[n - 1]] : null; };

// маленькие значки мест на карте
const PLACE_GLYPH = {
  town: '<path d="M-7 3V-3l3-3 3 3V3M-1 3V-6h3v-2h2v2h3V3" class="k-town"/><circle cx="2.5" cy="-10" r="1.6" class="k-town-dome"/>',
  fort: '<path d="M-8 3V-5h2v2h2v-2h2v2h2v-2h2v2h2v-2h2V3z" class="k-fort"/><path d="M0-5v-7l5 2-5 2" class="k-flag"/>',
  snow: '<path d="M0-7v14M-6-3.5l12 7M-6 3.5l12-7" class="k-snow" stroke-width="1.6" stroke-linecap="round"/>',
  camp: '<path d="M-8 3l5-9 5 9zM0 3l4-7 4 7z" class="k-camp"/>',
  palace: '<path d="M-8 3V-3h16v6zM-5-3v-3h10v3M0-6v-4" class="k-town"/><circle cx="0" cy="-11" r="2" class="k-town-dome"/>',
};

function routeMap(bookId, chapters, lang, labels) {
  const R = ROUTES[bookId];
  if (!R) return "";
  const passedN = chapters.filter((c) => c.status === "passed").length;
  const curN = (chapters.find((c) => c.status === "unlocked") || chapters[Math.max(0, passedN - 1)]).n;
  // путь по главам без повторов подряд
  const seq = [];
  R.chapters.forEach((k, i) => { if (seq.at(-1)?.k !== k) seq.push({ k, n: i + 1 }); });
  const pt = (k) => R.places[k];
  const pathTo = (upto) => seq.filter((s) => s.n <= upto).map((s, i) => `${i ? "L" : "M"}${pt(s.k).x} ${pt(s.k).y}`).join("");
  const all = pathTo(99), done = pathTo(Math.max(1, passedN + 1 > curN ? curN : passedN));
  const here = pt(R.chapters[curN - 1]);
  const visited = new Set(R.chapters.slice(0, curN));
  const name = (p) => (lang === "kk" ? p.kk : p.ru);
  const marks = Object.entries(R.places).map(([k, p]) => {
    const seen = visited.has(k);
    const [lx, ly, anchor] = p.l;
    const lines = name(p).split("\n");
    return `<g transform="translate(${p.x} ${p.y})" class="rp ${seen ? "seen" : "fogged"}">${PLACE_GLYPH[p.kind]}
      <text x="${lx}" y="${ly - (lines.length - 1) * 5}" text-anchor="${anchor}" class="rp-name">${lines.map((l, i) => `<tspan x="${lx}" dy="${i ? 10.5 : 0}">${esc(l)}</tspan>`).join("")}</text></g>`;
  }).join("");
  return `<div class="card route-card">
    <div class="route-head"><h3>${esc(labels.route_t)}</h3><span class="small muted">${esc(labels.route_sub(name(here)))}</span></div>
    <svg class="route" viewBox="0 0 360 236" role="img" aria-label="${esc(labels.route_t)}">
      <rect width="360" height="236" rx="14" class="k-paper"/>
      <path d="M300 0Q312 30 326 44T352 92L360 96V0z" class="k-urals"/>
      <text x="320" y="24" class="k-geo" text-anchor="middle">${lang === "kk" ? "Орал тауы" : "Урал"}</text>
      <path d="M150 236Q186 200 236 196T360 178V236z" class="k-kazsteppe"/>
      <text x="272" y="212" class="k-geo k-geo-kz" text-anchor="middle"><tspan x="272">${lang === "kk" ? "Қазақ даласы" : "Казахская степь"}</tspan><tspan x="272" dy="12" class="k-geo-sub">${lang === "kk" ? "Кіші жүз" : "Младший жуз"}</tspan></text>
      <path d="M58 0C84 26 102 40 106 58S90 92 92 106C96 128 140 130 132 152S96 206 84 236" class="k-river"/>
      <text x="66" y="150" class="k-geo k-rname" transform="rotate(-70 66 150)">${lang === "kk" ? "Еділ" : "Волга"}</text>
      <path d="M346 70C334 110 306 136 282 142C262 147 250 152 230 152C206 152 188 156 176 168C166 186 170 210 162 236" class="k-river"/>
      <text x="190" y="176" class="k-geo k-rname" transform="rotate(-38 190 176)">${lang === "kk" ? "Жайық" : "Яик"}</text>
      <path d="${all}" class="k-route"/>
      <path d="${done}" class="k-route-done"/>
      ${marks}
      <path d="M30 18l-10-10M20 8v6M20 8h6" class="k-arrow"/>
      <g transform="translate(${here.x - 22} ${here.y - 50})" class="rp-here">${tulparSVG(Math.min(5, Math.floor(passedN / 2.4)), 44, { id: "route" })}</g>
    </svg></div>`;
}
