// ======================= СТАРИННАЯ КАРТА =======================
// Две карты в одном стиле — бумага, сепия, киноварь, как на картах XVIII века:
//  1) geoMap  — путь Гринёва по настоящему рельефу (Natural Earth, общественное достояние, см. tools/make_map.py);
//  2) roadMap — дорога глав: печати-главы на той же бумаге.

const INK = "#5b4329", INK2 = "#8a6d48", CINNABAR = "#a8321e", PAPER = "#f3e8cc", WASH = "#7f9f98", GOLD = "#d99a1e";

// места романа: [долгота, широта]
const GEO_LL = {
  simbirsk: [48.40, 54.32], buran: [51.95, 52.80], belogorsk: [53.95, 51.62],
  orenburg: [55.10, 51.77], berda: [55.45, 52.10], kazan: [49.12, 55.79],
};
// города для ориентира — не на пути героя
const GEO_CONTEXT = [
  { ll: [37.62, 55.75], ru: "Москва", kk: "Мәскеу" }, { ll: [50.10, 53.20], ru: "Самара", kk: "Самара" },
  { ll: [46.03, 51.53], ru: "Саратов", kk: "Саратов" }, { ll: [48.03, 46.35], ru: "Астрахань", kk: "Астрахан" },
  { ll: [51.37, 51.23], ru: "Яицкий городок", kk: "Жайық қалашығы", left: true }, { ll: [55.96, 54.74], ru: "Уфа", kk: "Өфі" },
  { ll: [51.88, 47.11], ru: "Гурьев", kk: "Гурьев" },
];
const GEO_RIVER_NAMES = {
  Volga: ["Волга", "Еділ"], Ural: ["Яик", "Жайық"], Kama: ["Кама", "Кама"], Oka: ["Ока", "Ока"], Don: ["Дон", "Дон"],
  Belaya: ["Белая", "Ақидел"], Vyatka: ["Вятка", "Вятка"], Sura: ["Сура", "Сура"], Khopr: ["Хопёр", "Хопёр"], Tobol: ["Тобол", "Тобыл"],
};
// подписи рек и областей: [долгота, широта, поворот°, ru, kk, класс]
const GEO_LABELS = [
  [45.55, 50.35, -58, "Волга", "Еділ", "g-river"],
  [51.05, 49.30, -84, "Яик", "Жайық", "g-river"],
  [51.40, 56.10, -8, "Кама", "Кама", "g-river"],
  [41.60, 55.25, -6, "Ока", "Ока", "g-river"],
  [40.40, 50.40, -62, "Дон", "Дон", "g-river"],
  [58.95, 53.40, -78, "Уральские горы", "Орал таулары", "g-mount"],
  [53.00, 54.05, 0, "Оренбургская губерния", "Орынбор губерниясы", "g-region"],
  [55.30, 51.12, 0, "Казахская степь", "Қазақ даласы", "g-region g-kz"],
  [55.30, 50.86, 0, "Младший жуз", "Кіші жүз", "g-sub"],
  [50.30, 45.85, 0, "Каспийское море", "Каспий теңізі", "g-sea"],
];
const gp = ([lon, lat]) => [(lon - GEO.lon0) * GEO.kx * GEO.k, (GEO.lat1 - lat) * GEO.k];
const gpLL = (lon, lat) => gp([lon, lat]);

// --- рисунки пером: центр внизу (0,0), размер ~40 ---
const GLYPH = {
  town: `<path d="M-17 0V-13h5v-5h5v5h5v-9l5-5 5 5v9h5v-5h5v18z" class="i-fill"/><path d="M3-27c-3-2-3-6 0-9 3 3 3 7 0 9z" class="i-gold"/><path d="M3-36v-4M-10-6v-3M9-6v-3"/>`,
  fort: `<path d="M-20 0v-11l2.5-3 2.5 3 2.5-3 2.5 3 2.5-3 2.5 3 2.5-3 2.5 3 2.5-3 2.5 3 2.5-3 2.5 3 2.5-3 2.5 3 2.5-3 2.5 3V0z" class="i-fill"/><path d="M6-11v-13h9v13" class="i-fill"/><path d="M4-24l6.5-7 6.5 7z" class="i-fill"/><path d="M10.5-31v-10"/><path d="M10.5-41l8 3-8 3z" class="i-red"/>`,
  buran: `<path d="M-20-8c6-10 20-11 26-2M-14 0c6-8 18-8 24-1M-17-17c6-8 16-9 22-3"/><path d="M14-22v8M10-18h8M11-21l6 6M17-21l-6 6M-6-27v6M-9-24h6"/>`,
  camp: `<path d="M-19 0l9-17 9 17z" class="i-fill"/><path d="M-2 0l8-14 8 14z" class="i-fill"/><path d="M-10-17v-12"/><path d="M-10-29l9 3-9 3z" class="i-red"/><path d="M-10 0v-6M6 0v-5"/>`,
  palace: `<path d="M-22 0V-12h44V0z" class="i-fill"/><path d="M-16-12v-5h32v5" class="i-fill"/><path d="M-16 0v-10M-10 0v-10M-4 0v-10M4 0v-10M10 0v-10M16 0v-10"/><path d="M-6-17a6 6 0 0 1 12 0z" class="i-gold"/><path d="M0-23v-6"/>`,
  yurt: `<path d="M-14 0v-8c0-6 6-11 14-11s14 5 14 11v8z" class="i-fill"/><path d="M-14-8h28M-7-17l3 9M7-17l-3 9"/><path d="M-3 0v-7h6v7z" class="i-red"/>`,
  trees: `<g class="i-fill"><circle cx="-9" cy="-12" r="6"/><circle cx="3" cy="-16" r="7.5"/><circle cx="12" cy="-10" r="5"/></g><path d="M-9-6v6M3-8.5v8.5M12-5v5M6-20l3 3M7-14l3 3M15-12l2 2"/>`,
  hill: `<path d="M-26 0c8-14 17-19 26-19s18 5 26 19" class="i-fill"/><path d="M3-17l3 5M8-15l3 5M13-12l3 5M18-8l3 5M22-4l2 3"/>`,
  grass: `<path d="M-6 0l-3-8M-2 0v-10M2 0l3-8M7 0l4-6"/>`,
  birds: `<path d="M-10-2q4-5 8 0q4-5 8 0M6-10q3-4 6 0q3-4 6 0"/>`,
};
const glyph = (name, x, y, s = 1, cls = "") =>
  `<g class="glyph ${cls}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(3)})">${GLYPH[name]}</g>`;

// звёздчатая крепость сверху (бастионы), как рисовали Оренбургскую линию
function starFort(x, y, r, n = 5) {
  const pts = Array.from({ length: n * 2 }, (_, i) => {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r * 0.58 : r;
    return `${(x + rr * Math.cos(a)).toFixed(1)},${(y + rr * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
  return `<polygon points="${pts}" class="g-fort"/><circle cx="${x}" cy="${y}" r="${(r * 0.3).toFixed(1)}" class="g-fort-in"/>`;
}

// плавная линия через точки (Catmull-Rom → Безье)
function smoothPath(p) {
  if (p.length < 2) return "";
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

// главы по местам: «3–8, 12»
function chapterRanges(ns) {
  const out = [];
  ns.forEach((n) => { const last = out.at(-1); if (last && n === last[1] + 1) last[1] = n; else out.push([n, n]); });
  return out.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)).join(", ");
}

function bookProgress(chapters) {
  const passedN = chapters.filter((c) => c.status === "passed").length;
  const cur = chapters.find((c) => c.status === "unlocked") || chapters[Math.max(0, passedN - 1)];
  return { passedN, curN: cur.n };
}

const isWideMap = () => matchMedia("(min-width: 900px)").matches;
// сколько единиц SVG приходится на 1 пиксель экрана — чтобы подписи были одного размера на любом экране
const mapPx = (vbW) => vbW / Math.max(300, Math.min(innerWidth, 1180) - (innerWidth < 600 ? 32 : 72));

// ---------- 1. карта пути по настоящей географии ----------
function geoMap(bookId, chapters, lang, labels, horse) {
  const R = ROUTES[bookId];
  if (!R || typeof GEO === "undefined") return "";
  const kk = lang === "kk";
  const { passedN, curN } = bookProgress(chapters);
  const wide = isWideMap();
  // какой кусок карты показать: на компьютере весь путь до Москвы, на телефоне — степь от Казани до Оренбурга
  const box = wide ? [36.2, 56.55, 60.6, 49.9] : [46.3, 56.5, 56.75, 50.2]; // запад, север, восток, юг
  const vb = (() => { const [x0, y0] = gpLL(box[0], box[1]), [x1, y1] = gpLL(box[2], box[3]); return [x0, y0, x1 - x0, y1 - y0]; })();
  const u = mapPx(vb[2]); // единиц на пиксель
  const fs = (px) => (px * u).toFixed(1);

  // путь героя по порядку мест (без повторов подряд)
  const seq = [];
  R.chapters.forEach((k, i) => { if (seq.at(-1)?.k !== k) seq.push({ k, n: i + 1 }); });
  const onMap = seq.filter((s) => GEO_LL[s.k]);
  const pts = onMap.map((s) => gp(GEO_LL[s.k]));
  const tail = [gpLL(43.5, 55.95), gpLL(37.62, 55.75), gpLL(33.2, 58.2)]; // из Казани через Москву — к Петербургу
  const all = [...pts, ...tail];
  const curKey = R.chapters[curN - 1];
  const doneUpto = onMap.reduce((acc, s, i) => (s.n <= curN ? i : acc), 0);
  const finished = passedN >= R.chapters.length;
  const donePts = finished ? all : pts.slice(0, doneUpto + 1);

  // где путь уходит за край видимой карты — там ставим стрелку «к Петербургу»
  const inside = ([x, y]) => x > vb[0] + 30 * u && y > vb[1] + 30 * u && x < vb[0] + vb[2] && y < vb[1] + vb[3];
  let exit = all.at(-1);
  for (let i = pts.length - 1; i < all.length - 1; i++) {
    const a = all[i], b = all[i + 1];
    for (let t = 0; t <= 1; t += 0.02) { const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; if (inside(p)) exit = p; }
  }
  const pb = R.places.peterburg;

  const visited = new Set(R.chapters.slice(0, curN));
  const name = (p) => (kk ? p.kk : p.ru).replace("\n", " ");
  const chOf = (k) => chapterRanges(R.chapters.map((x, i) => (x === k ? i + 1 : 0)).filter(Boolean));

  // сетка градусов, как на старых картах
  let grid = "";
  for (let lat = 46; lat <= 58; lat += 2) { const [, y] = gpLL(GEO.lon0, lat); grid += `<path d="M0 ${y.toFixed(0)}H${GEO.w}"/>`; }
  for (let lon = 36; lon <= 64; lon += 4) { const [x] = gpLL(lon, 0); grid += `<path d="M${x.toFixed(0)} 0V${GEO.h}"/>`; }
  let ticks = "";
  for (let lat = 46; lat <= 58; lat += 2) { const [, y] = gpLL(GEO.lon0, lat); if (y > vb[1] + 20 * u && y < vb[1] + vb[3] - 10 * u) ticks += `<text x="${(vb[0] + 6 * u).toFixed(0)}" y="${(y - 3 * u).toFixed(0)}" class="g-tick" style="font-size:${fs(10)}px">${lat}°</text>`; }
  for (let lon = 36; lon <= 64; lon += 4) { const [x] = gpLL(lon, 0); if (x > vb[0] + 40 * u && x < vb[0] + vb[2] - 20 * u) ticks += `<text x="${(x + 3 * u).toFixed(0)}" y="${(vb[1] + 13 * u).toFixed(0)}" class="g-tick" style="font-size:${fs(10)}px">${lon}°</text>`; }

  const rivers = GEO.rivers.map((r) => `<path d="${r.d}" class="g-riv" style="stroke-width:${(r.w * 0.9).toFixed(1)}"/>`).join("");
  const rlabels = GEO_LABELS.map(([lon, lat, rot, ru, kz, cls]) => {
    // на телефоне карта — небольшой фон: оставляем только главные подписи
    if (!wide && (cls.includes("g-mount") || ru === "Оренбургская губерния" || ru === "Кама")) return "";
    if (cls.includes("g-kz") || ru === "Младший жуз") [lon, lat] = [wide ? 56.6 : 52.9, (wide ? 50.75 : 50.72) - (ru === "Младший жуз" ? 0.24 : 0)];
    const [x, y] = gpLL(lon, lat);
    const size = cls.includes("g-region") ? 15 : cls.includes("g-sub") ? 11 : cls.includes("g-mount") ? 12 : cls.includes("g-sea") ? 13 : 12;
    return `<text x="${x.toFixed(0)}" y="${y.toFixed(0)}" transform="rotate(${rot} ${x.toFixed(0)} ${y.toFixed(0)})" text-anchor="middle" class="${cls}" style="font-size:${fs(size)}px">${esc(kk ? kz : ru)}</text>`;
  }).join("");
  // города-ориентиры; у самого края видимой части не подписываем — там подпись обрежется
  const context = !wide ? "" : GEO_CONTEXT.map((c) => {
    const [x, y] = gp(c.ll);
    if (x < vb[0] + 70 * u || x > vb[0] + vb[2] - 90 * u || y < vb[1] + 20 * u || y > vb[1] + vb[3] - 40 * u) return "";
    const tx = c.left ? x - 6 * u : x + 6 * u;
    return `<g class="g-ctx"><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${fs(2.6)}"/><text x="${tx.toFixed(0)}" y="${(y + 4 * u).toFixed(0)}" text-anchor="${c.left ? "end" : "start"}" style="font-size:${fs(11)}px">${esc(kk ? c.kk : c.ru)}</text></g>`;
  }).join("");

  // места романа
  // с какой стороны от значка подпись: [-1 слева | 0 по центру | 1 справа, -1 сверху | 0 | 1 снизу]
  const LBL = wide ? { simbirsk: [-1, 0], buran: [0, 1], belogorsk: [0, 1], orenburg: [1, 0], berda: [1, -0.6], kazan: [1, 0] }
    : { simbirsk: [0, 1], buran: [-1, 0], belogorsk: [-1, 0], orenburg: [0, 1], berda: [0, -1], kazan: [1, 0] };
  const places = Object.keys(GEO_LL).map((k) => {
    const p = R.places[k], [x, y] = gp(GEO_LL[k]), seen = visited.has(k) || finished;
    const s = u * 0.62;
    let mark;
    if (k === "orenburg") mark = starFort(x, y, 13 * u);
    else if (k === "belogorsk") mark = starFort(x, y, 10 * u, 4);
    else if (k === "buran") mark = glyph("buran", x, y + 8 * u, s);
    else if (k === "berda") mark = glyph("camp", x, y + 6 * u, s);
    else mark = `<circle cx="${x}" cy="${y}" r="${fs(6)}" class="g-town"/><circle cx="${x}" cy="${y}" r="${fs(2.2)}" class="g-town-in"/>`;
    const [dx, dy] = LBL[k];
    const info = PLACE_INFO[k];
    // на телефоне длинное название над значком — в две строки
    const lines = !wide && k === "berda" ? name(p).split(" ") : [name(p)];
    const tx = x + dx * 16 * u, ty = y + (dy > 0 ? 26 * u : dy < 0 ? -24 * u - (lines.length - 1) * 30 * u : 5 * u);
    const anchor = dx > 0 ? "start" : dx < 0 ? "end" : "middle";
    return `<g class="g-place ${seen ? "seen" : "ahead"} ${k === curKey ? "here" : ""}" data-place="${k}" role="button" tabindex="0" aria-label="${esc(name(p))}">
      <circle cx="${x}" cy="${y}" r="${fs(22)}" class="g-hit"/>${info?.img ? `<circle cx="${x}" cy="${y}" r="${fs(11)}" class="g-has-card"/>` : ""}${mark}
      <text x="${tx.toFixed(0)}" y="${ty.toFixed(0)}" text-anchor="${anchor}" class="g-name" style="font-size:${fs(14)}px">${lines.map((l, i) => `<tspan x="${tx.toFixed(0)}" dy="${i ? fs(15) : 0}">${esc(l)}</tspan>`).join("")}</text>
      <text x="${tx.toFixed(0)}" y="${(ty + (15 + (lines.length - 1) * 15) * u).toFixed(0)}" text-anchor="${anchor}" class="g-ch" style="font-size:${fs(11)}px">${esc(labels.chs(chOf(k)))}</text></g>`;
  }).join("");

  // где герой сейчас
  const herePt = curKey === "peterburg" ? exit : gp(GEO_LL[curKey] || GEO_LL.simbirsk);
  const hs = 60 * u;
  const here = `<g class="g-here"><circle cx="${herePt[0]}" cy="${herePt[1]}" r="${fs(16)}" class="g-pulse"/>
    <g transform="translate(${(herePt[0] - hs * 0.42).toFixed(1)} ${(herePt[1] - hs * 0.98).toFixed(1)}) scale(${(hs / 56).toFixed(3)})">${horse}</g></g>`;

  // компас и масштаб — в углах видимой части
  const cx = vb[0] + vb[2] - 52 * u, cy = vb[1] + 60 * u, cr = 30 * u;
  const compass = `<g class="g-compass" transform="translate(${cx.toFixed(0)} ${cy.toFixed(0)}) scale(${(cr / 30).toFixed(3)})">
    <circle r="22" class="g-c-ring"/><circle r="26" class="g-c-ring thin"/>
    <path d="M0-30L5 0 0 30-5 0z" class="g-c-a"/><path d="M0-30L5 0H-5z" class="g-c-n"/><path d="M-30 0L0-4 30 0 0 4z" class="g-c-b"/>
    <text y="-35" text-anchor="middle" style="font-size:12px">${kk ? "С" : "С"}</text></g>`;
  const verst = (100 * 1.0668 / 111.2) * GEO.k; // 100 вёрст в единицах карты
  const sx = cx - 70 * u - verst * 2, sy = cy + 4 * u;
  const scale = `<g class="g-scale"><path d="M${sx} ${sy}h${verst * 2}" class="g-sc-line"/>
    <path d="M${sx} ${sy - 4 * u}h${verst}v${8 * u}h${-verst}z" class="g-sc-fill"/><path d="M${sx + verst} ${sy - 4 * u}h${verst}v${8 * u}h${-verst}z" class="g-sc-empty"/>
    <text x="${sx}" y="${sy - 9 * u}" style="font-size:${fs(10)}px">0</text><text x="${sx + verst}" y="${sy - 9 * u}" text-anchor="middle" style="font-size:${fs(10)}px">100</text>
    <text x="${sx + verst * 2}" y="${sy - 9 * u}" text-anchor="middle" style="font-size:${fs(10)}px">200 ${kk ? "шақырым" : "вёрст"}</text></g>`;

  // стрелка к Петербургу
  const toPb = `<g class="g-exit ${finished || curKey === "peterburg" ? "seen" : "ahead"}" data-place="peterburg" role="button" tabindex="0" aria-label="${esc(name(pb))}">
    <circle cx="${exit[0]}" cy="${exit[1]}" r="${fs(26)}" class="g-hit"/>
    <text x="${(exit[0] + 4 * u).toFixed(0)}" y="${(exit[1] + 34 * u).toFixed(0)}" class="g-name" style="font-size:${fs(13)}px">↖ ${esc(name(pb))}</text>
    <text x="${(exit[0] + 18 * u).toFixed(0)}" y="${(exit[1] + 49 * u).toFixed(0)}" class="g-ch" style="font-size:${fs(11)}px">${esc(labels.chs("14"))}</text></g>`;

  return `<div class="jmap"><svg class="geo" viewBox="${vb.map((v) => v.toFixed(0)).join(" ")}" role="img" aria-label="${esc(labels.route_t)}">
      <image href="/static/maps/grinev.jpg" x="0" y="0" width="${GEO.w}" height="${GEO.h}" preserveAspectRatio="none"/>
      <g class="g-grid" style="stroke-width:${fs(0.8)}">${grid}</g>
      ${rivers}${rlabels}${context}
      <path d="${smoothPath(all)}" class="g-route" style="stroke-width:${fs(2.2)};stroke-dasharray:${fs(7)} ${fs(6)}"/>
      ${donePts.length > 1 ? `<path d="${smoothPath(donePts)}" pathLength="1" class="g-route-done draw" style="stroke-width:${fs(3.6)}"/>` : ""}
      ${places}${toPb}${compass}${wide ? scale : ""}${here}
    </svg></div>`;
}

// ---------- 2. дорога глав на той же бумаге ----------
function roadMap(book, horse, labels) {
  const ch = book.chapters, n = ch.length;
  const wide = isWideMap();
  const cur = ch.findIndex((c) => c.status === "unlocked");
  const lastPassed = ch.map((c) => c.status).lastIndexOf("passed");
  let W, H, pts, road, doneRoad, rivers = [], decorSpots = [];

  if (wide) {
    // змейка по рядам: 5 глав в ряд, разворот у края
    W = 1100; const PER = 5, ROW = 250, TOP = 120, MX = 120, step = (W - 2 * MX) / (PER - 1);
    pts = ch.map((_, i) => {
      const r = Math.floor(i / PER), k = i % PER, col = r % 2 ? PER - 1 - k : k;
      return [MX + col * step, TOP + r * ROW + Math.sin(i * 1.7) * 16];
    });
    const rows = Math.ceil(n / PER);
    H = TOP + (rows - 1) * ROW + 190;
    const seg = (a, b) => {
      const [x1, y1] = pts[a], [x2, y2] = pts[b];
      if (Math.abs(y2 - y1) > ROW / 2) { const ex = x1 > W / 2 ? W - 30 : 30; return `C${ex} ${y1} ${ex} ${y2} ${x2} ${y2}`; }
      const mx = (x1 + x2) / 2; return `C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
    };
    road = (to) => `M${pts[0][0] - 70} ${pts[0][1]}L${pts[0][0]} ${pts[0][1]}` + Array.from({ length: to }, (_, k) => seg(k, k + 1)).join("");
    const end = pts.at(-1), dir = Math.floor((n - 1) / PER) % 2 ? -1 : 1;
    doneRoad = lastPassed >= 0 ? road(Math.min(lastPassed + 1, n - 1)) : "";
    road = road(n - 1) + `L${end[0] + dir * 90} ${end[1]}`;
    var finish = [end[0] + dir * 110, end[1]];
    // реки пересекают первый ряд: Волга (после Симбирска) и Яик (у крепости), дальше уходят вдоль просвета между рядами
    const gapY = TOP + ROW / 2 + 40;
    [[0, -1, "volga"], [1, 1, "yaik"]].forEach(([i, side, key]) => {
      const x = (pts[i][0] + pts[i + 1][0]) / 2;
      rivers.push({ key, d: `M${x - 10} -10C${x + 18} 40 ${x - 20} 80 ${x} ${pts[i][1]}S${x + 10} ${gapY - 40} ${x + side * 60} ${gapY}S${side < 0 ? -40 : W + 40} ${gapY + 10} ${side < 0 ? -40 : W + 40} ${gapY - 6}`, lx: x + 10, ly: 40, rot: 80 });
    });
    for (let y = 40; y < H - 30; y += 46) for (let x = 30; x < W - 20; x += 58) decorSpots.push([x + ((y * 7) % 23) - 11, y + ((x * 5) % 19) - 9]);
  } else {
    W = 360; const TOP = 96, STEP = 132;
    pts = ch.map((_, i) => [Math.round(180 + 92 * Math.sin(i * 1.15 + 0.3)), TOP + i * STEP]);
    H = TOP + n * STEP + 70;
    const seg = (a, b) => { const [x1, y1] = pts[a], [x2, y2] = pts[b]; return `C${x1} ${y1 + 66} ${x2} ${y2 - 66} ${x2} ${y2}`; };
    const mk = (to) => `M${pts[0][0]} ${pts[0][1] - 80}L${pts[0][0]} ${pts[0][1]}` + Array.from({ length: to }, (_, k) => seg(k, k + 1)).join("");
    doneRoad = lastPassed >= 0 ? mk(Math.min(lastPassed + 1, n - 1)) : "";
    road = mk(n - 1) + `C${pts.at(-1)[0]} ${pts.at(-1)[1] + 50} 180 ${H - 70} 180 ${H - 46}`;
    var finish = [180, H - 34];
    [[0, "volga"], [1, "yaik"]].forEach(([i, key]) => {
      const y = (pts[i][1] + pts[i + 1][1]) / 2 + 6;
      rivers.push({ key, d: `M-10 ${y - 14}C70 ${y + 18} 120 ${y - 26} 190 ${y}S300 ${y + 22} 370 ${y - 8}`, lx: i ? 300 : 52, ly: y + (i ? 2 : -12), rot: i ? 14 : 10 });
    });
    for (let y = 30; y < H - 30; y += 40) for (let x = 18; x < W - 10; x += 40) decorSpots.push([x + ((y * 7) % 19) - 9, y + ((x * 5) % 17) - 8]);
  }

  // где можно рисовать: подальше от дороги, печатей и подписей
  const samples = [];
  pts.forEach((p, i) => { samples.push(p); if (pts[i + 1]) for (let t = 0.2; t < 1; t += 0.2) samples.push([p[0] + (pts[i + 1][0] - p[0]) * t, p[1] + (pts[i + 1][1] - p[1]) * t]); });
  const tagBoxes = pts.map(([x, y]) => (wide ? [x - 100, y + 30, x + 100, y + 118] : x < 180 ? [x + 30, y - 46, x + 210, y + 46] : [x - 210, y - 46, x - 30, y + 46]));
  const free = ([x, y], pad = 0) =>
    samples.every(([sx, sy]) => Math.hypot(sx - x, sy - y) > (wide ? 62 : 46) + pad) &&
    tagBoxes.every(([a, b, c, d]) => x < a - 14 || x > c + 14 || y < b - 10 || y > d + 34) &&
    pts.every(([px, py]) => Math.hypot(px - x, py - y) > 70) && y > 22 && x > 16 && x < W - 16 && Math.hypot(finish[0] - x, finish[1] - y) > 60;

  const rand = rng(book.id.length * 7919 + n);
  // ориентиры мест романа — у главы, где герой впервые туда попадает
  let marks = "";
  const used = [];
  const PLACE_ICON = { town: "town", fort: "fort", snow: "buran", camp: "camp", palace: "palace" };
  ch.forEach((c, i) => {
    const here = routePlace(book.id, c.n), before = routePlace(book.id, c.n - 1);
    if (!here || here === before) return;
    const [x, y] = pts[i];
    const cands = wide ? [[x, y - 70], [x - 60, y - 64], [x + 60, y - 64]] : x < 180 ? [[x - 2, y - 66], [x + 10, y + 74], [x - 40, y + 60]] : [[x + 2, y - 66], [x - 10, y + 74], [x + 40, y + 60]];
    const spot = cands.find((p) => tagBoxes.every(([a, b, cc, d]) => p[0] < a - 24 || p[0] > cc + 24 || p[1] < b - 4 || p[1] > d + 40)) || cands[0];
    const key = ROUTES[book.id]?.chapters[c.n - 1];
    marks += `<g class="r-mark" data-place="${key}" role="button" tabindex="0" aria-label="${esc(labels.place?.(c.n) || "")}">
      <circle cx="${spot[0]}" cy="${spot[1]}" r="30" class="g-hit"/>${glyph(PLACE_ICON[here.kind] || "town", spot[0], spot[1] + 14, wide ? 1.35 : 1.15, i > cur && cur >= 0 ? "faded" : "")}</g>`;
    used.push(spot);
  });
  // россыпь: деревья, холмы, юрты, трава, птицы
  const KINDS = ["hill", "trees", "grass", "hill", "yurt", "grass", "trees", "birds", "grass", "hill"];
  let decor = "", k = 0;
  decorSpots.sort(() => rand() - 0.5).forEach((p) => {
    if (!free(p) || used.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 66)) return;
    if (rand() < (wide ? 0.42 : 0.5)) return;
    const kind = KINDS[k++ % KINDS.length];
    const s = kind === "grass" ? 0.8 : kind === "birds" ? 0.9 : 0.72 + rand() * 0.3;
    decor += glyph(kind, p[0], p[1], s, p[1] > (cur >= 0 ? pts[cur][1] + 90 : H) ? "faded" : "");
    used.push(p);
  });

  const riverSvg = rivers.map((r) => `<path d="${r.d}" class="r-river"/><path d="${r.d}" class="r-river-in"/>
    <text transform="translate(${r.lx} ${r.ly}) rotate(${wide ? r.rot : r.rot})" class="r-rname">${esc(labels.river[r.key])}</text>`).join("");

  const fogY = cur >= 0 ? pts[cur][1] + (wide ? 150 : 80) : H;
  // буран над главой 2: снег метёт косо, только в этом месте дороги
  const bi = ch.findIndex((c) => routePlace(book.id, c.n)?.kind === "snow");
  let snow = "";
  if (bi >= 0) {
    const [bx, by] = pts[bi], r2 = rng(97);
    snow = `<g class="r-snow" aria-hidden="true">${Array.from({ length: 34 }, (_, j) => {
      const x = bx - 120 + r2() * 240, y = by - 70 + r2() * 140, d = (2.4 + r2() * 2.2).toFixed(2), dl = (-r2() * 4).toFixed(2);
      return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(1 + r2() * 1.6).toFixed(1)}" style="animation-duration:${d}s;animation-delay:${dl}s"/>`;
    }).join("")}</g>`;
  }
  const svg = `<svg class="road-svg" viewBox="0 0 ${W} ${H}" aria-hidden="true">
    <defs><filter id="rRough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter>
      <linearGradient id="rFog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${PAPER}" stop-opacity="0"/><stop offset=".3" stop-color="${PAPER}" stop-opacity=".55"/><stop offset="1" stop-color="${PAPER}" stop-opacity=".7"/></linearGradient></defs>
    ${riverSvg}
    <g filter="url(#rRough)"><path d="${road}" class="r-road-edge"/><path d="${road}" class="r-road"/>
      <path d="${road}" class="r-ruts"/><path d="${road}" class="r-road-mid"/></g>
    <g class="r-posts"></g>
    ${doneRoad ? `<path d="${doneRoad}" pathLength="1" class="r-done draw"/><g class="r-hooves"></g>` : ""}
    ${snow}
    <rect x="0" y="${fogY}" width="${W}" height="${Math.max(0, H - fogY)}" fill="url(#rFog)"/>
    ${decor}${marks}
    <g transform="translate(${finish[0]} ${finish[1]})" class="glyph"><path d="M0 0V-34"/><path d="M0-34h20l-6 6 6 6H0z" class="i-red"/></g>
    <text x="${finish[0]}" y="${finish[1] + 18}" text-anchor="middle" class="r-finish">${esc(labels.finish)}</text>
  </svg>`;

  const nodes = ch.map((c, i) => {
    const [x, y] = pts[i];
    const parts = c.title.split(". ");
    const name = parts.length > 1 ? parts.slice(1).join(". ") : c.title;
    const side = wide ? "b" : x < 180 ? "r" : "l";
    const href = c.status === "locked" ? "" : `href="#/read/${book.id}/${c.n}"`;
    const face = c.status === "passed" ? icon("check", 24) : c.status === "locked" ? `<span>${c.n}</span>` : `<span>${c.n}</span>`;
    const sub = c.status === "passed" ? labels.passed(c.trust) : c.status === "locked" ? labels.locked : labels.open;
    const place = labels.place?.(c.n);
    return `<div class="rstop ${c.status} ${side}" style="left:${((x / W) * 100).toFixed(3)}%;top:${((y / H) * 100).toFixed(3)}%">
      ${i === cur ? `<span class="rider">${horse}</span>` : ""}
      <a class="seal" ${href} aria-label="${esc(c.title)}">${face}</a>
      <div class="rtag"><small>${esc(labels.ch(c.n))}${place ? ` · ${esc(place)}` : ""}</small><b>${esc(name)}</b><span>${sub}</span></div></div>`;
  }).join("");

  return `<div class="road-wrap" style="aspect-ratio:${W}/${H}">${svg}${nodes}</div>`;
}

// ---------- одна карточка: сверху карта-фон, ниже дорога глав ----------
function journeyCard(book, lang, labels, horseGeo, horseRoad) {
  const R = ROUTES[book.id];
  const { curN, passedN } = bookProgress(book.chapters);
  const k = R?.chapters[curN - 1];
  const where = k ? (lang === "kk" ? R.places[k].kk : R.places[k].ru).replace("\n", " ") : "";
  return `<section class="parch jcard">
    <header class="parch-head">
      <div><h2>${esc(labels.route_t)}</h2><p>${esc(labels.route_sub(where))} · ${esc(labels.road_sub(passedN, book.chapters.length))}</p></div>
      <ul class="legend"><li><i class="lg-done"></i>${esc(labels.lg_done)}</li><li><i class="lg-ahead"></i>${esc(labels.lg_ahead)}</li><li><i class="lg-here"></i>${esc(labels.lg_here)}</li></ul>
    </header>
    ${geoMap(book.id, book.chapters, lang, labels, horseGeo)}
    <p class="jhint">${esc(labels.tap_place)}</p>
    ${roadMap(book, horseRoad, labels)}
    <p class="parch-note">${esc(labels.kz_note)}</p>
  </section>`;
}

// после вставки в страницу: вешки вдоль дороги, следы копыт на пройденном пути, нажатия на места
function journeyLive(root, book, lang, labels) {
  const road = root.querySelector(".r-road"), posts = root.querySelector(".r-posts");
  const nodes = [...root.querySelectorAll(".rstop")].map((el) => {
    const svg = root.querySelector(".road-svg").viewBox.baseVal;
    return [parseFloat(el.style.left) / 100 * svg.width, parseFloat(el.style.top) / 100 * svg.height];
  });
  const far = (p, d) => nodes.every(([x, y]) => Math.hypot(x - p.x, y - p.y) > d);
  if (road && posts) {
    // полосатые вёрстовые столбы у обочины, как на старых трактах
    const L = road.getTotalLength();
    let html = "";
    for (let l = 110; l < L - 60; l += 175) {
      const p = road.getPointAtLength(l), q = road.getPointAtLength(l + 2);
      if (!far(p, 54)) continue;
      const nx = -(q.y - p.y), ny = q.x - p.x, nl = Math.hypot(nx, ny) || 1;
      const x = p.x + (nx / nl) * 13, y = p.y + (ny / nl) * 13;
      html += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><path d="M0 0v-15" class="post-s"/><path d="M-1.6-15h3.2v3h-3.2zM-1.6-9h3.2v3h-3.2z" class="post-b"/></g>`;
    }
    posts.innerHTML = html;
  }
  const done = root.querySelector(".r-done"), hooves = root.querySelector(".r-hooves");
  if (done && hooves) {
    // отпечатки копыт тұлпара по пройденной дороге
    const L = done.getTotalLength();
    let html = "", side = 1;
    for (let l = 30; l < L - 20; l += 26, side = -side) {
      const p = done.getPointAtLength(l), q = done.getPointAtLength(l + 1);
      if (!far(p, 38)) continue;
      const a = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI + 90;
      html += `<path transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${a.toFixed(0)}) translate(${side * 4} 0)" d="M-2.6 1.6a2.8 3 0 1 1 5.2 0l-1.3-1a1.3 1.3 0 0 0-2.6 0z" class="hoof"/>`;
    }
    hooves.innerHTML = html;
  }
  root.querySelectorAll("[data-place]").forEach((el) => {
    const open = () => openPlace(el.dataset.place, book, lang, labels);
    el.addEventListener("click", open);
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
  });
}

// ---------- карточка места: гравюра, что там было, главы ----------
const PLACE_INFO = {
  simbirsk: {
    img: [["simbirsk.jpg", "Симбирск, 1865. Фото неизвестного автора", "Симбирск, 1865. Белгісіз автордың суреті"]],
    ru: "Симбирская губерния — родные места Гринёвых. Отсюда отец отправляет Петрушу служить в Оренбург, а в симбирском трактире юноша проигрывает Зурину сто рублей.",
    kk: "Симбирск губерниясы — Гриневтердің туған жері. Әкесі Петрушаны осы жерден Орынборға қызметке аттандырады, ал Симбирск қонақүйінде жас жігіт Зуринге жүз сом ұтылып қалады.",
  },
  buran: {
    ru: "По дороге в Оренбург кибитку настигает буран. Незнакомец-вожатый выводит путников к умёту, и Петруша дарит ему заячий тулуп — этот подарок ещё спасёт ему жизнь.",
    kk: "Орынборға бара жатқанда күймені боран басады. Бейтаныс жолбасшы жолаушыларды қонақжайға алып шығады, ал Петруша оған қоян ішігін сыйлайды — бұл сыйлық кейін оның өмірін сақтап қалады.",
  },
  belogorsk: {
    img: [["belogorsk.jpg", "В. Г. Перов. «Суд Пугачёва», 1875", "В. Г. Перов. «Пугачев соты», 1875"],
      ["masha.jpg", "П. П. Соколов. Маша и Гринёв. Иллюстрация к повести", "П. П. Соколов. Маша мен Гринев. Повестке салынған сурет"]],
    ru: "Маленькая крепость на Яике, в сорока верстах от Оренбурга. Здесь Гринёв служит, влюбляется в Машу Миронову, дерётся на дуэли со Швабриным — и видит, как крепость берёт Пугачёв.",
    kk: "Орынбордан қырық шақырым жердегі Жайық бойындағы шағын бекініс. Гринев осында қызмет етеді, Маша Мироноваға ғашық болады, Швабринмен жекпе-жекке шығады — және Пугачевтің бекіністі алғанын көреді.",
  },
  orenburg: {
    img: [["orenburg.jpg", "А. И. Ригельман. Перспектива города Оренбурга, 1760", "А. И. Ригельман. Орынбор қаласының келбеті, 1760"]],
    ru: "Губернский город-крепость на Яике. Гринёв переживает здесь осаду Пугачёва и голод — и получает отчаянное письмо от Маши.",
    kk: "Жайық бойындағы губерниялық қала-бекініс. Гринев мұнда Пугачевтің қоршауын, аштықты бастан кешіреді және Машадан үмітсіз хат алады.",
  },
  berda: {
    ru: "Бердская слобода под Оренбургом — ставка Пугачёва. Сюда приводят Гринёва, и самозванец соглашается ехать с ним выручать Машу.",
    kk: "Орынбор түбіндегі Берда слободасы — Пугачевтің ордасы. Гриневті осында әкеледі, ал Пугачев онымен бірге Машаны құтқаруға баруға келіседі.",
  },
  kazan: {
    img: [["kazan.jpg", "Вид Казани. Гравюра XVIII века", "Қазан көрінісі. XVIII ғасыр гравюрасы"]],
    ru: "После разгрома Пугачёва Гринёва арестовывают и везут в Казань, сожжённую бунтовщиками. Оттуда — в Петербург, на суд.",
    kk: "Пугачев жеңілгеннен кейін Гриневті тұтқындап, көтерілісшілер өртеген Қазанға әкеледі. Ол жерден — Петерборға, сотқа.",
  },
  peterburg: {
    img: [["peterburg.jpg", "П. П. Соколов. Маша у императрицы. Иллюстрация к повести", "П. П. Соколов. Маша патшайымның алдында. Повестке салынған сурет"]],
    ru: "Маша едет в Царское Село и в саду встречает императрицу Екатерину II. Та выслушивает её и прощает Гринёва.",
    kk: "Маша Царское Село-ға барып, бақта Екатерина II патшайыммен кездеседі. Патшайым оны тыңдап, Гриневті кешіреді.",
  },
};

function openPlace(key, book, lang, labels) {
  const R = ROUTES[book.id], p = R?.places[key], info = PLACE_INFO[key];
  if (!p || !info) return;
  const kk = lang === "kk";
  const chs = book.chapters.filter((c) => R.chapters[c.n - 1] === key);
  const chips = chs.map((c) => {
    const nm = c.title.split(". ").slice(1).join(". ") || c.title;
    const inner = `<b>${c.n}</b> ${esc(nm)}`;
    return c.status === "locked" ? `<span class="pl-ch locked">${inner}</span>` : `<a class="pl-ch ${c.status}" href="#/read/${book.id}/${c.n}">${inner}</a>`;
  }).join("");
  const imgs = (info.img || []).map(([f, ru, kz]) => `<figure><img src="/static/maps/places/${f}" alt="${esc(kk ? kz : ru)}" loading="lazy"><figcaption>${esc(kk ? kz : ru)}</figcaption></figure>`).join("");
  let dlg = $("#sheet");
  if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "sheet"; dlg.className = "sheet"; document.body.append(dlg); }
  dlg.innerHTML = `<div class="sh place-sh"><button class="sh-x" id="shX" aria-label="${esc(labels.close)}">×</button>
    ${imgs ? `<div class="pl-imgs n${(info.img || []).length}">${imgs}</div>` : ""}
    <h2>${esc((kk ? p.kk : p.ru).replace("\n", " "))}</h2>
    <p class="pl-text">${esc(kk ? info.kk : info.ru)}</p>
    <h3>${esc(labels.place_chs)}</h3><div class="pl-chs">${chips}</div>
    ${imgs ? `<p class="pl-src">${esc(labels.img_src)}</p>` : ""}</div>`;
  const close = () => dlg.close();
  $("#shX", dlg).onclick = close;
  dlg.onclick = (e) => { if (e.target === dlg) close(); };
  dlg.querySelectorAll("a").forEach((a) => a.addEventListener("click", close));
  dlg.showModal();
}
