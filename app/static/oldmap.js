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

// Рисунки на карте — в манере гравюры XVIII века: одна толщина линии, тень штриховкой справа
// (свет слева сверху), охристая заливка, тень на земле. Начало координат — середина основания.
// Штриховка: hatch(x, y, w, h, шаг) — косые линии внутри прямоугольника.
function hatch(x, y, w, h, step = 2.2) {
  let d = "";
  for (let c = -h; c < w; c += step) {
    const v0 = Math.max(0, -c), v1 = Math.min(h, w - c);
    if (v1 - v0 < 0.8) continue;
    d += `M${(x + v0 + c).toFixed(1)} ${(y + v0).toFixed(1)}L${(x + v1 + c).toFixed(1)} ${(y + v1).toFixed(1)}`;
  }
  return `<path d="${d}" class="i-h"/>`;
}
const ground = (rx = 24) => `<ellipse cx="2" cy="0.5" rx="${rx}" ry="${(rx * 0.12).toFixed(1)}" class="i-ground"/>`;
// частокол из заострённых брёвен
function palisade(x0, x1, top = -11, tip = 3) {
  let d = `M${x0} 0V${top}`, lines = "";
  for (let x = x0; x < x1 - 0.1; x += 3.4) {
    d += `L${(x + 1.7).toFixed(1)} ${top - tip}L${(x + 3.4).toFixed(1)} ${top}`;
    lines += `M${(x + 3.4).toFixed(1)} ${top}V0`;
  }
  return `<path d="${d}V0Z" class="i-fill"/><path d="${lines}" class="i-h"/>`;
}
const onion = (x, y, r = 4, cls = "i-gold") => `<path d="M${x - r} ${y}C${x - r - 1.5} ${y - r * 0.9} ${x - r * 0.4} ${y - r * 1.5} ${x} ${y - r * 2.4}C${x + r * 0.4} ${y - r * 1.5} ${x + r + 1.5} ${y - r * 0.9} ${x + r} ${y}Z" class="${cls}"/>
  <path d="M${x} ${y - r * 2.4}v-5M${x - 2} ${y - r * 2.4 - 3}h4"/>`;
const conifer = (x, s = 1) => `<g transform="translate(${x} 0) scale(${s})">
  <path d="M0-34L-7-21H-3.5L-9.5-11H-5L-11-2H11L5-11H9.5L3.5-21H7Z" class="i-fill"/>
  <path d="M1-30L5-22M2-19L8-12M2-9L9-3M1.5-24L4-21M2-15L6-11" class="i-h"/><path d="M0-2V1"/></g>`;
const broadleaf = (x, s = 1) => `<g transform="translate(${x} 0) scale(${s})">
  <path d="M-10-14C-14-18-11-25-6-25C-5-31 4-32 6-26C11-27 14-21 11-17C14-13 10-8 5-10C2-7-4-7-6-10C-10-9-13-11-10-14Z" class="i-fill"/>
  <path d="M5-24C8-22 9-19 8-16M9-15C10-13 8-11 6-11M1-26C3-25 4-23 3-21" class="i-h"/>
  <path d="M0-9V1M0-5L-3-8M0-6L3-9"/></g>`;

const GLYPH = {
  // русский город: церковь с луковицей, колокольня, избы
  town: `${ground(26)}
    <path d="M-25 0V-10H-13V0Z" class="i-fill"/><path d="M-26-10L-19-17L-12-10Z" class="i-shade"/>${hatch(-19, -16, 6, 6, 2)}
    <path d="M-21-6h3v3h-3z"/>
    <path d="M-8 0V-21H8V0Z" class="i-fill"/>${hatch(1, -20, 7, 20)}
    <path d="M-9-21H9L0-25Z" class="i-shade"/><path d="M-4-25V-30H4V-25" class="i-fill"/>${onion(0, -30, 4)}
    <path d="M-3 0V-6A3 3 0 0 1 3-6V0M-5-15V-11M-1-15V-11"/>
    <path d="M11 0V-29H18V0Z" class="i-fill"/>${hatch(14.5, -28, 3.5, 28, 2)}<path d="M10-29L14.5-40L19-29Z" class="i-shade"/>
    <path d="M14.5-40v-4M12.5-24A2 2 0 0 1 16.5-24V-20H12.5Z" class="i-red"/>
    <path d="M20 0V-8H27V0Z" class="i-fill"/><path d="M19-8L23.5-13L28-8Z" class="i-shade"/>`,
  // деревянная крепость: частокол, сторожевая вышка с флагом, церковка, пушка
  fort: `${ground(28)}
    <path d="M-18-12V-21H-8V-12" class="i-fill"/>${onion(-13, -21, 3)}
    ${palisade(-27, 6)}
    <path d="M8 0V-25H19V0Z" class="i-fill"/>${hatch(13.5, -24, 5.5, 24)}<path d="M8-14H19M8-6H19"/>
    <path d="M6-25L13.5-34L21-25Z" class="i-shade"/><path d="M10-21h3v3h-3z" class="i-red"/>
    <path d="M13.5-34V-46"/><path d="M13.5-46L22-43L13.5-40Z" class="i-red"/>
    <path d="M20 0V-11H27V0Z" class="i-fill"/>${hatch(23, -10, 4, 10, 2)}
    <circle cx="-22" cy="-2.2" r="2.4" class="i-fill"/><path d="M-21-3.5L-13-6.5M-21-1.5L-13-4.5"/>`,
  // буран: крытая кибитка, вихрь с завитками, снежинки
  buran: `${ground(22)}
    <path d="M-12-4V-12C-10-19 2-20 6-12V-4Z" class="i-fill"/>${hatch(-2, -15, 8, 11)}
    <path d="M-12-12C-8-15 2-15 6-12M-15 0H9C13 0 14-2 14-4M-15 0C-17 0-18-2-17-3M-9-4V0M3-4V0"/>
    <path d="M-26-20C-16-30 2-30 10-22C14-18 10-12 5-15M-24-9C-15-16-2-15 4-9M-20-28C-12-35 4-36 14-30C20-27 22-21 17-19"/>
    <path d="M16-11v6M13-8h6M14-10l4 4M18-10l-4 4M-6-32v5M-8.5-29.5h5M22-24v4M20-22h4M-22-2v4M-24 0h4"/>`,
  // лагерь Пугачёва: шатры, бунчук-знамя, костёр с дымом
  camp: `${ground(26)}
    <path d="M-24 0L-13-19L-2 0Z" class="i-fill"/>${hatch(-13, -17, 9, 17)}<path d="M-13-19L-13 0M-16 0L-13-7L-10 0" />
    <path d="M1 0L10-14L19 0Z" class="i-fill"/>${hatch(10, -13, 7, 13)}<path d="M10-14V0"/>
    <path d="M-13-19V-32"/><path d="M-13-32L-3-30L-7-27.5L-3-25L-13-25Z" class="i-red"/>
    <path d="M20 0L24-5L28 0M22-3h4" /><path d="M24-5C22-9 26-11 24-15C23-18 26-20 25-23" class="i-h"/>
    <path d="M22.5-2.5C23-5 25-5 25.5-2.5Z" class="i-red"/>`,
  // дворец: колоннада, фронтон, купол на барабане
  palace: `${ground(28)}
    <path d="M-27 0V-13H27V0Z" class="i-fill"/>${hatch(8, -12, 19, 12, 2.6)}
    <path d="M-27-13H27M-28 0H28M-11-13L0-20L11-13Z" class="i-shade"/>
    <path d="M-8-1V-12M-4-1V-12M0-1V-12M4-1V-12M8-1V-12M-23-9h4v4h-4zM-17-9h4v4h-4zM14-9h4v4h-4zM20-9h4v4h-4z"/>
    <path d="M-5-20V-25H5V-20" class="i-fill"/><path d="M-6-25A6 6 0 0 1 6-25Z" class="i-gold"/><path d="M0-31v-4M-27-13v-2h4v2M23-13v-2h4v2"/>`,
  // юрта: решётка-кереге, купол на уықах, шаңырақ, дверь с орнаментом, дымок
  yurt: `${ground(20)}
    <path d="M-15 0V-9H15V0Z" class="i-fill"/><path d="M-15-9L-6 0M-9-9L0 0M-3-9L6 0M3-9L12 0M9-9L15-3M-15-3L-9-9M-15 3M-12 0L-3-9M-6 0L3-9M0 0L9-9M6 0L15-9M12 0L15-3" class="i-h"/>
    <path d="M-16-9C-15-17-9-21 0-22C9-21 15-17 16-9Z" class="i-fill"/>${hatch(3, -21, 13, 12)}
    <path d="M0-22L-12-9M0-22L-6-9M0-22V-9M0-22L6-9" class="i-h"/><ellipse cx="0" cy="-22" rx="3" ry="1.2" class="i-shade"/>
    <path d="M-3 0V-7H3V0Z" class="i-red"/><path d="M-1.5-5.5h3M0-5.5v2"/>
    <path d="M1-24C-1-27 3-29 1-32C0-34 2-36 1-38" class="i-h"/>`,
  // роща: две ели и берёза
  trees: `${ground(22)}${conifer(-9, 0.95)}${broadleaf(10, 0.95)}${conifer(2, 0.7)}`,
  // курган с каменным балбалом — степная примета
  hill: `${ground(28)}
    <path d="M-27 0C-17-10-8-15 0-15C8-15 17-10 27 0Z" class="i-fill"/>
    <path d="M3-14L5-10M7-13L9-9M11-11L13-7M15-9L17-5M19-6L21-3M23-3L24-1M-1-14.5L0-11" class="i-h"/>
    <path d="M-2-15V-23C-2-25 2-25 2-23V-15" class="i-shade"/><circle cx="0" cy="-26.5" r="2.2" class="i-shade"/>
    <path d="M-1-21H1M-0.8-27h.3M.6-27h.3"/>`,
  // ковыль
  grass: `<path d="M0 0C-1-7-5-12-11-14M0 0C1-8 0-15-3-21M0 0C2-7 5-11 10-13M0 0C-2-5-6-8-9-8M0 0C3-4 6-6 9-6"/>
    <path d="M-11-14C-13-15-14-17-13-19M-3-21C-4-23-3-25-1-26M10-13C12-14 14-16 13-18" class="i-h"/>`,
  // степной орёл (бүркіт) и птица поменьше
  birds: `<path d="M-14-6Q-8-12-2-8L0-6L2-8Q8-12 14-6Q8-8 2-5L0-3L-2-5Q-8-8-14-6Z" class="i-shade"/>
    <path d="M8-17q2.5-3 5 0q2.5-3 5 0"/>`,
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
  // рамка участка, который ниже показан крупно по спутниковому снимку
  const [zx0, zy0] = gpLL(51.2, 53.3), [zx1, zy1] = gpLL(56.4, 50.9);
  const zoomBox = `<g class="g-zoom" aria-hidden="true"><rect x="${zx0.toFixed(0)}" y="${zy0.toFixed(0)}" width="${(zx1 - zx0).toFixed(0)}" height="${(zy1 - zy0).toFixed(0)}"/>
    <text x="${(zx0 + 4 * u).toFixed(0)}" y="${(zy0 - 6 * u).toFixed(0)}" style="font-size:${fs(11.5)}px">↓ ${esc(t("sat_zoom"))}</text></g>`;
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
      ${wide ? zoomBox : ""}${places}${toPb}${compass}${wide ? scale : ""}${here}
    </svg></div>`;
}

// ---------- 2. дорога глав на той же бумаге ----------
function roadMap(book, horse, labels) {
  const ch = book.chapters, n = ch.length;
  const wide = isWideMap();
  const cur = ch.findIndex((c) => c.status === "unlocked");
  const lastPassed = ch.map((c) => c.status).lastIndexOf("passed");
  let W, H, pts, road, doneRoad, decorSpots = [];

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
    if (rand() < (wide ? 0.62 : 0.66)) return; // под дорогой уже настоящая степь — рисунков меньше
    const kind = KINDS[k++ % KINDS.length];
    const s = kind === "grass" ? 0.8 : kind === "birds" ? 0.9 : 0.72 + rand() * 0.3;
    decor += glyph(kind, p[0], p[1], s, p[1] > (cur >= 0 ? pts[cur][1] + 90 : H) ? "faded" : "");
    used.push(p);
  });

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
      <linearGradient id="rSatG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="${(110 / H).toFixed(3)}" stop-color="#fff" stop-opacity=".95"/><stop offset="${(1 - 90 / H).toFixed(3)}" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <linearGradient id="rSatS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="${(40 / W).toFixed(3)}" stop-color="#fff"/><stop offset="${(1 - 40 / W).toFixed(3)}" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <mask id="rSatM"><rect width="${W}" height="${H}" fill="url(#rSatG)"/><rect width="${W}" height="${H}" fill="url(#rSatS)" style="mix-blend-mode:multiply"/></mask>
      <filter id="rCloud" x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="14"/></filter>
      <linearGradient id="rFog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${PAPER}" stop-opacity="0"/><stop offset=".3" stop-color="${PAPER}" stop-opacity=".55"/><stop offset="1" stop-color="${PAPER}" stop-opacity=".7"/></linearGradient></defs>
    <image href="/static/maps/steppe.jpg" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice" mask="url(#rSatM)" class="r-sat"/>
    <g class="r-clouds" filter="url(#rCloud)">${Array.from({ length: wide ? 7 : 4 }, (_, j) => `<ellipse cx="${((j + 0.5) * W / (wide ? 7 : 4)).toFixed(0)}" cy="${12 + (j % 2) * 14}" rx="${wide ? 110 : 70}" ry="${wide ? 34 : 26}"/>`).join("")}</g>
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
    <p class="sat-credit">${esc(t("sat_credit"))}</p>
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
