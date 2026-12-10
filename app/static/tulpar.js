// Тұлпар — золотой конь в сакском «зверином стиле» (как крылатые кони на шлеме Золотого человека
// из Иссыкского кургана). Растёт по казахской «возрастной лестнице»:
// құлын → жабағы → тай → құнан → дөнен → тұлпар (с крыльями и рогами, как у иссыкских коней).
// tulparSVG(уровень 0..5, размер в px, {id, tight}) → строка <svg>. Конь смотрит вправо.
// Каждая ступень добавляет украшение: завитки на плече и бедре, гребень гривы, нагрудный пояс,
// узда и тоқым с қошқар мүйіз, наконец — крылья.

const TP_C = { gold: "#f2b33d", goldL: "#fbe39a", goldD: "#c98a12", line: "#7a4a08", felt: "#b8412f", feltD: "#8e2f22", eye: "#22204f" };
// пропорции: жеребёнок ниже и «ногастее», взрослый конь — в полный рост
const TP_SCALE = [[0.66, 0.76], [0.76, 0.83], [0.85, 0.9], [0.93, 0.95], [1, 1], [1, 1]];

// қошқар мүйіз — «бараний рог», главный казахский орнамент; рисуется вокруг (0,0)
const kosHorn = (s = 1, c = TP_C.gold) =>
  `<path transform="scale(${s})" d="M0 4V-1M0-1C0-6-7-7-7-2.5C-7 0-4.5 1-3.5-.8M0-1C0-6 7-7 7-2.5C7 0 4.5 1 3.5-.8" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>`;

// плавный контур через точки (Catmull-Rom → Безье); точка с третьим числом 1 — острый угол
function tpPath(pts, closed = true) {
  const P = (i) => pts[(i + pts.length) % pts.length];
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    if (p1[2] || p2[2]) { d += `L${p2[0]} ${p2[1]}`; continue; }
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
  }
  return d + (closed ? "Z" : "");
}

// завиток (сакская «волюта»): спираль от центра наружу
function tpSpiral(cx, cy, r, turns = 1.6, start = 0, dir = 1) {
  const pts = [];
  const N = 26;
  for (let i = 0; i <= N; i++) {
    const k = i / N, a = start + dir * k * turns * Math.PI * 2;
    pts.push(`${(cx + Math.cos(a) * r * (0.12 + 0.88 * k)).toFixed(1)} ${(cy + Math.sin(a) * r * (0.12 + 0.88 * k)).toFixed(1)}`);
  }
  return "M" + pts.join("L");
}

// силуэт коня (ближние ноги), в координатах 160×150, земля y=132
const TP_BODY = [
  [98, 64], [84, 69], [70, 69], [56, 65], [45, 67], [38, 76], [39, 89], [44, 99], [47, 106], [44, 117, 1], [46, 128, 1],
  [43, 133, 1], [53, 133, 1], [53, 119, 1], [56, 108], [61, 95], [72, 96], [88, 96], [98, 94], [101, 108, 1], [101, 127, 1],
  [99, 133, 1], [108, 133, 1], [108, 116, 1], [109, 105], [113, 94], [118, 83], [121, 72], [124, 63], [130, 64], [140, 67],
  [147, 67], [151, 62], [148, 55], [140, 44], [133, 35], [129, 30], [127, 20, 1], [122, 29, 1], [112, 40], [104, 53],
];
// дальние ноги (темнее, за туловищем)
const TP_FAR = [
  [[58, 96], [62, 108], [60, 118, 1], [62, 128, 1], [59, 133, 1], [68, 133, 1], [68, 119, 1], [70, 106], [70, 96]],
  [[90, 96], [93, 108, 1], [97, 118, 1], [97, 128, 1], [94, 133, 1], [103, 133, 1], [103, 117, 1], [100, 106], [99, 96]],
];

function tulparSVG(level = 0, size = 84, opts = {}) {
  const L = Math.max(0, Math.min(5, level | 0));
  const g = opts.id || "";
  const [sx, sy] = TP_SCALE[L];
  const grad = (id, a, b, c) => `<linearGradient id="${id}${g}" x1="0" y1="0" x2=".35" y2="1">
      <stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
  const ink = (d, w = 1.4, extra = "") => `<path d="${d}" fill="none" stroke="${TP_C.line}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;

  // хвост: тугая коса с узлом (у взрослых длиннее)
  const tl = 0.75 + 0.05 * L;
  const tail = `<path d="${tpPath([[44, 70], [32, 74], [27, 86 * tl + 12], [31, 104 * tl + 2], [26, 114 * tl], [35, 108 * tl], [37, 94 * tl + 6], [41, 82]], true)}"
      fill="url(#tpD${g})" stroke="${TP_C.line}" stroke-width="1.1"/>
    ${ink(`M32 80Q30 90 31 ${(100 * tl).toFixed(0)}M35 82Q34 92 35 ${(102 * tl).toFixed(0)}`, 0.9, 'opacity=".55"')}
    <ellipse cx="34" cy="79" rx="5" ry="3" transform="rotate(-20 34 79)" fill="url(#tpG${g})" stroke="${TP_C.line}" stroke-width="1"/>`;

  // грива: у жеребёнка мягкая полоска, со ступени «тай» — сакский гребень зубцами
  let mane;
  if (L < 2) {
    mane = `<path d="${tpPath([[124, 34], [114, 42], [104, 54], [97, 63], [102, 60], [110, 49], [119, 41]], true)}" fill="url(#tpD${g})" stroke="${TP_C.line}" stroke-width="1"/>`;
  } else {
    const teeth = 7 + L;
    let d = "M97 64";
    for (let i = 0; i <= teeth; i++) {
      const k = i / teeth;
      const bx = 97 + (124 - 97) * k, by = 64 + (32 - 64) * k; // по гребню шеи
      const nx = -0.76, ny = -0.65; // нормаль наружу
      const h = 6 + 2 * Math.sin(Math.PI * k) + (L >= 4 ? 2 : 0);
      d += `L${(bx + nx * h - 1.5).toFixed(1)} ${(by + ny * h + 1).toFixed(1)}L${(bx + 1.6).toFixed(1)} ${(by - 1.4).toFixed(1)}`;
    }
    mane = `<path d="${d}L125 30L121 33L104 53Z" fill="url(#tpD${g})" stroke="${TP_C.line}" stroke-width="1" stroke-linejoin="round"/>`;
  }

  // гравировка по золоту: завитки на плече и бедре, складка шеи, глаз, ноздря, рот
  const carve = [
    L >= 1 ? ink(tpSpiral(103, 82, 9, 1.55, 3.6, -1), 1.5) : "",
    L >= 3 ? ink(tpSpiral(54, 81, 10, 1.55, 0.3, 1), 1.5) : ink("M48 76Q58 72 64 80", 1.1, 'opacity=".6"'),
    ink("M111 60Q116 72 113 88", 1.1, 'opacity=".55"'),
    
  ].join("");
  const face = `<path d="M130 44Q133.5 41 137 44Q133.5 46.5 130 44Z" fill="${TP_C.eye}"/><circle cx="134.5" cy="43.6" r=".7" fill="#fff"/>
    ${ink("M145.5 58q2 1.2 .8 3", 1.1)}${ink("M143 64.5q3 .4 6-1", 1)}${ink("M126 52Q131 49 136 55Q133 61 126 60", 1, 'opacity=".55"')}`;

  // нагрудный пояс (құнан+), узда и тоқым с қошқар мүйіз (дөнен+)
  const band = L >= 3 ? `<path d="M110 66Q120 72 121 82" fill="none" stroke="${TP_C.feltD}" stroke-width="3.2" stroke-linecap="round"/>
      ${[0, 1, 2].map((i) => `<circle cx="${(112.5 + i * 3.6).toFixed(1)}" cy="${(68.5 + i * 5.4).toFixed(1)}" r="1.7" fill="${TP_C.goldL}" stroke="${TP_C.line}" stroke-width=".6"/>`).join("")}` : "";
  const bridle = L >= 4 ? `${ink("M124 37L138 55M130 59L142 55M127 47L136 47", 1.3, `stroke="${TP_C.feltD}"`)}
      <circle cx="137.5" cy="55" r="2" fill="${TP_C.goldL}" stroke="${TP_C.line}" stroke-width=".7"/>
      <path d="M127 60q-2 6 1 11" fill="none" stroke="${TP_C.feltD}" stroke-width="1.6"/><circle cx="128" cy="72" r="2.2" fill="${TP_C.felt}"/>` : "";
  const cloth = L >= 4 ? `<path d="M66 67Q80 70 93 66L95 88Q80 94 65 88Z" fill="${TP_C.felt}" stroke="${TP_C.feltD}" stroke-width="1"/>
      <path d="M67 85Q80 91 94 85" fill="none" stroke="${TP_C.goldL}" stroke-width="1.2" stroke-dasharray="2.2 2"/>
      <g transform="translate(80 77)">${kosHorn(1.15, TP_C.goldL)}</g>
      <path d="M69 66Q80 60 91 65Q80 70 69 66Z" fill="#6a3a12" stroke="${TP_C.line}" stroke-width=".8"/>` : "";

  // рога иссыкского коня и крылья-перья с завитками (только тұлпар)
  const horns = L === 5 ? `<path d="M128 30C127 18 120 9 109 6C116 12 120 19 123 30Z" fill="url(#tpG${g})" stroke="${TP_C.line}" stroke-width="1"/>
      ${ink("M123.5 24l3.5-1.5M120.5 18l3.5-2M116 12.5l3-2.5", 0.9)}` : "";
  const feather = (rot, len, w) => `<g transform="rotate(${rot} 96 72)">
      <path d="M96 72C${96 - len * 0.3} ${72 - w} ${96 - len * 0.75} ${72 - w * 1.1} ${96 - len} ${72 - w * 0.3}C${96 - len * 0.75} ${72 + w * 0.2} ${96 - len * 0.35} ${72 + w * 0.25} 96 72Z" fill="url(#tpG${g})" stroke="${TP_C.line}" stroke-width="1"/>
      ${ink(tpSpiral(96 - len + 5, 72 - w * 0.3 - 4, 4.5, 1.2, 1.2, -1), 1.1)}
      ${ink(`M94 72Q${96 - len * 0.5} ${72 - w * 0.55} ${96 - len + 9} ${72 - w * 0.35}`, 0.8, 'opacity=".6"')}</g>`;
  const wings = L === 5 ? `<g class="tp-wings">${[[58, 62, 12], [44, 74, 14], [30, 74, 13], [16, 64, 12]].map(([r, l, w]) => feather(r, l, w)).join("")}</g>` : "";
  const glow = L === 5 ? `<circle cx="84" cy="70" r="66" fill="url(#tpGlow${g})"/>` : "";

  // tight — квадратный кадр точно по коню этой ступени (для круглых аватарок)
  let vb = "0 0 160 150";
  if (opts.tight) {
    const x0 = 76 + ((L === 5 ? 6 : 22) - 76) * sx, x1 = 76 + (154 - 76) * sx;
    const y0 = 133 + ((L === 5 ? 0 : 17) - 133) * sy, y1 = 138;
    const side = Math.max(x1 - x0, y1 - y0) + 8;
    vb = `${((x0 + x1 - side) / 2).toFixed(1)} ${((y0 + y1 - side) / 2).toFixed(1)} ${side.toFixed(1)} ${side.toFixed(1)}`;
  }
  return `<svg class="tulpar-svg lv${L}" width="${size}" height="${size}" viewBox="${vb}" role="img" aria-label="Тұлпар">
    <defs>${grad("tpG", TP_C.goldL, TP_C.gold, TP_C.goldD)}${grad("tpD", "#e9b04a", TP_C.goldD, "#8f5c0c")}
      <radialGradient id="tpGlow${g}"><stop offset="0" stop-color="#f7d27a" stop-opacity=".5"/><stop offset="1" stop-color="#f7d27a" stop-opacity="0"/></radialGradient></defs>
    ${glow}
    <ellipse cx="76" cy="134" rx="${42 * sx}" ry="4" fill="#000" opacity=".18"/>
    <g transform="translate(76 133) scale(${sx} ${sy}) translate(-76 -133)">
      ${wings}
      ${TP_FAR.map((p) => `<path d="${tpPath(p)}" fill="url(#tpD${g})" stroke="${TP_C.line}" stroke-width="1.1"/>`).join("")}
      ${tail}
      <path d="${tpPath(TP_BODY)}" fill="url(#tpG${g})" stroke="${TP_C.line}" stroke-width="1.3" stroke-linejoin="round"/>
      ${cloth}${carve}${band}${mane}${horns}${face}${bridle}
    </g>
  </svg>`;
}

// ---------- медальоны значков: золотой круг с зубчатым краем, внутри тонкая иконка ----------
// Полученный — золото на тёмно-синем войлоке; ещё не полученный — только контур.
const MEDAL_ICONS = {
  first: '<path d="M4 6.5c2.5-1.5 5.5-1.5 8 0v12c-2.5-1.5-5.5-1.5-8 0zM12 6.5c2.5-1.5 5.5-1.5 8 0v12c-2.5-1.5-5.5-1.5-8 0z"/>',
  streak3: '<path d="M12 21c-3.6 0-6-2.4-6-5.8 0-3 2-4.8 3.2-6.3.3 1.7 1 2.6 1.9 2.9.3-2.8 1.6-5.4 4-7.8-.3 2.8.9 4.6 2.2 6.3 1 1.4 1.7 2.9 1.7 4.9 0 3.4-3 5.8-7 5.8z"/>',
  streak7: '<path d="M14 20c-3.3 0-5.5-2.2-5.5-5.3 0-2.8 1.8-4.4 3-5.8.3 1.6.9 2.4 1.7 2.7.3-2.6 1.5-5 3.7-7.2-.3 2.6.8 4.2 2 5.8.9 1.3 1.6 2.7 1.6 4.5 0 3.1-2.8 5.3-6.5 5.3z"/><path d="M3 9l4 2M2 14h4M4 19l3-2"/>',
  sharp: '<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  fakehunter: '<circle cx="10" cy="10" r="6"/><path d="M14.5 14.5L20 20M8 8.5c.6-.9 1.4-1.3 2.5-1.3"/>',
  prophet: '<circle cx="12" cy="11" r="6.5"/><path d="M7 20h10M9 17.5l-1 2.5M15 17.5l1 2.5M10 9.5c.5-1 1.3-1.5 2.3-1.5"/>',
  voice: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  paper: '<path d="M3 5.5c3-1.3 6-1.3 9 .8 3-2.1 6-2.1 9-.8V19c-3-1.3-6-1.3-9 .8-3-2.1-6-2.1-9-.8zM12 6.3v13.5"/>',
  book: '<path d="M4 20V10h3V7h3v3h4V7h3v3h3v10zM10 20v-4a2 2 0 0 1 4 0v4M12 7V3l4 1.5L12 6"/>',
  battle: '<path d="M4 4l10 10M20 4L10 14M14 14l2 2-2 2-2-2M10 14l-2 2 2 2 2-2M5 19l2-2M19 19l-2-2"/>',
  tulpar: '<path d="M3 16c3-1 6-4 8-8 1 3 0 6-2 8M11 8c3-3 7-4 10-3-2 1-3 3-3 5 2 0 3 1 3 2-3 1-6 0-8-1"/>',
  family: '<path d="M3 11l9-7 9 7M5 9.5V20h14V9.5"/><path d="M12 18.5s-3.5-2.2-3.5-4.5a1.8 1.8 0 0 1 3.5-.6 1.8 1.8 0 0 1 3.5.6c0 2.3-3.5 4.5-3.5 4.5z"/>',
  together: '<circle cx="8" cy="8" r="3"/><circle cx="16.5" cy="9" r="2.5"/><path d="M3 20c0-3.3 2.2-6 5-6s5 2.7 5 6M12.5 20c.2-2.8 1.9-5 4-5s3.8 2.2 4 5"/>',
};
function medal(code, got = true, size = 56) {
  const teeth = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    return `<circle cx="${(32 + 27.5 * Math.cos(a)).toFixed(2)}" cy="${(32 + 27.5 * Math.sin(a)).toFixed(2)}" r="4.6"/>`;
  }).join("");
  const horns = [0, 90, 180, 270].map((r) => `<g transform="rotate(${r} 32 32) translate(32 9.8) scale(.42)">${kosHorn(1, got ? "#8a5d06" : "currentColor")}</g>`).join("");
  return `<svg class="medal ${got ? "got" : "off"}" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
    ${got ? `<g fill="#e9a72c">${teeth}</g><circle cx="32" cy="32" r="27" fill="#f2b33d"/><circle cx="32" cy="32" r="25" fill="none" stroke="#fbd98a" stroke-width="1.2"/>`
      : `<circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="3 3"/>`}
    ${horns}
    <circle cx="32" cy="32" r="17.5" fill="${got ? "#22204f" : "none"}" ${got ? "" : 'stroke="currentColor" stroke-width="1.2"'}/>
    <g transform="translate(21.2 21.2) scale(.9)" fill="none" stroke="${got ? "#f7d27a" : "currentColor"}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${MEDAL_ICONS[code] || MEDAL_ICONS.first}</g>
  </svg>`;
}

// печать-тамға на зачтённой главе: красный оттиск с орнаментом, римским номером главы и надписью по кругу
function tamga(word, num) {
  return `<svg class="tamga" width="104" height="104" viewBox="0 0 104 104" aria-hidden="true">
    <defs><path id="tgArc" d="M52 52m-36 0a36 36 0 1 1 72 0a36 36 0 1 1-72 0"/></defs>
    <circle cx="52" cy="52" r="47" fill="none" stroke="currentColor" stroke-width="3"/>
    <circle cx="52" cy="52" r="42" fill="none" stroke="currentColor" stroke-width="1.2"/>
    <text class="tg-word"><textPath href="#tgArc" startOffset="0">${esc(word)} ✦ ${esc(word)} ✦</textPath></text>
    <circle cx="52" cy="52" r="27" fill="none" stroke="currentColor" stroke-width="1.4"/>
    <g transform="translate(52 40)">${kosHorn(1.5, "currentColor")}</g>
    <text x="52" y="66" text-anchor="middle" class="tg-num">${esc(num)}</text>
  </svg>`;
}
