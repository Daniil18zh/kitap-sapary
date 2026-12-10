// Тұлпар — нарисованный конь, растёт по казахской «возрастной лестнице»:
// құлын → жабағы → тай → құнан → дөнен → тұлпар (с крыльями).
// Рисунок собран из простых округлых форм — в том же плоском стиле, что и степь на карте.
// tulparSVG(уровень 0..5, размер в px) → строка <svg>. Конь смотрит вправо.

const TP_STAGES = [
  // туловище: длина, высота; ноги; шея; голова; грива/хвост; толщина ног
  { bw: 40, bh: 21, leg: 38, neck: 20, head: 1.18, mane: 0.45, tail: 0.5, lw: 5 },   // құлын — жеребёнок
  { bw: 48, bh: 24, leg: 38, neck: 23, head: 1.08, mane: 0.65, tail: 0.7, lw: 5.6 }, // жабағы
  { bw: 56, bh: 27, leg: 37, neck: 27, head: 1.0, mane: 0.85, tail: 0.9, lw: 6.4 },  // тай
  { bw: 62, bh: 29, leg: 37, neck: 29, head: 1.0, mane: 1, tail: 1, lw: 7 },         // құнан + тоқым с орнаментом
  { bw: 64, bh: 30, leg: 38, neck: 30, head: 1.0, mane: 1.05, tail: 1.05, lw: 7.2 }, // дөнен + седло и уздечка
  { bw: 64, bh: 30, leg: 38, neck: 31, head: 1.0, mane: 1.15, tail: 1.15, lw: 7.2 }, // тұлпар + крылья
];
const TP_C = { body: "#a7683f", shade: "#7f4b2c", mane: "#3b2820", muzzle: "#d9ab80", hoof: "#2a1c15",
  gold: "#f2b33d", goldD: "#c98a12", felt: "#b8412f", feltD: "#8e2f22", eye: "#1c1a2e" };

// қошқар мүйіз — «бараний рог», главный казахский орнамент; рисуется вокруг (0,0)
const kosHorn = (s = 1, c = TP_C.gold) =>
  `<path transform="scale(${s})" d="M0 4V-1M0-1C0-6-7-7-7-2.5C-7 0-4.5 1-3.5-.8M0-1C0-6 7-7 7-2.5C7 0 4.5 1 3.5-.8" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>`;

function tulparSVG(level = 0, size = 84, opts = {}) {
  const L = Math.max(0, Math.min(5, level | 0));
  const p = TP_STAGES[L];
  const C = { ...TP_C, mane: L === 5 ? "#e7a52c" : TP_C.mane };
  const G = 132; // линия земли
  const cx = 74;
  const by = G - p.leg; // низ туловища
  const top = by - p.bh;
  const fx = cx + p.bw / 2 - p.bh * 0.32; // перёд (грудь)
  const bx = cx - p.bw / 2 + p.bh * 0.32; // круп
  const nx = fx + 2, ny = top + 6; // начало шеи
  const hx = nx + p.neck * 0.62, hy = ny - p.neck; // голова
  const leg = (x, far, bend) => {
    const col = far ? C.shade : C.body;
    // согнутая нога (шаг) — два отрезка с «коленом»
    const d = bend ? `M${x} ${by - 6}L${x + 2} ${by + p.leg * 0.48}L${x - 5} ${G - 9}` : `M${x} ${by - 6}V${G - 4}`;
    const hoof = bend ? `<path d="M${x - 5} ${G - 9}l-1.5 4.5" stroke="${C.hoof}" stroke-width="${p.lw + 0.6}" stroke-linecap="round"/>`
      : `<path d="M${x} ${G - 4}v2" stroke="${C.hoof}" stroke-width="${p.lw + 1}" stroke-linecap="round"/>`;
    return `<path d="${d}" fill="none" stroke="${col}" stroke-width="${p.lw}" stroke-linecap="round" stroke-linejoin="round"/>${hoof}`;
  };
  // хвост — волной назад и вниз
  const tl = 26 * p.tail;
  const tail = `<path d="M${bx - p.bh * 0.32} ${top + 6}C${bx - 10 - tl * 0.6} ${top + 2} ${bx - 6 - tl} ${top + tl * 0.9} ${bx - 14 - tl * 0.5} ${top + tl * 1.35}"
    fill="none" stroke="${C.mane}" stroke-width="${3 + 4 * p.tail}" stroke-linecap="round"/>`;
  // грива — пучки вдоль шеи
  const tufts = Math.round(3 + 4 * p.mane);
  let mane = "";
  for (let i = 0; i < tufts; i++) {
    const k = i / (tufts - 1);
    const x = hx - 4 + (nx - 8 - (hx - 4)) * k, y = hy - 3 + (ny - (hy - 3)) * k;
    mane += `<ellipse cx="${(x - 3).toFixed(1)}" cy="${(y - 1).toFixed(1)}" rx="${(2.6 + 2.4 * p.mane).toFixed(1)}" ry="${(3.4 + 2.6 * p.mane).toFixed(1)}" transform="rotate(${-30 + 10 * k} ${x - 3} ${y - 1})" fill="${C.mane}"/>`;
  }
  const forelock = `<path d="M${hx - 1} ${hy - 7}q5 1 5 7" fill="none" stroke="${C.mane}" stroke-width="${2 + 2 * p.mane}" stroke-linecap="round"/>`;
  // голова: вытянутая морда, ухо, глаз, ноздря
  const head = `<g transform="translate(${hx} ${hy}) rotate(38) scale(${p.head})">
      <path d="M-3-6l2-10 5 8z" fill="${C.body}" stroke="${C.shade}" stroke-width="1" stroke-linejoin="round"/>
      <ellipse cx="7" cy="0" rx="13" ry="8" fill="${C.body}"/>
      <ellipse cx="19" cy="1.5" rx="7" ry="6" fill="${C.muzzle}"/>
      <circle cx="21.5" cy="0" r="1.1" fill="${C.shade}"/>
      <circle cx="5" cy="-2.6" r="${L === 0 ? 2.3 : 1.8}" fill="${C.eye}"/><circle cx="5.7" cy="-3.3" r=".6" fill="#fff"/>
      ${L >= 4 ? `<path d="M2-7.5L13 6.5M13 6.5L22 6.5M2 5H14" stroke="${C.gold}" stroke-width="1.6" fill="none" stroke-linecap="round"/><circle cx="13" cy="6.5" r="1.8" fill="${C.gold}"/>` : ""}
    </g>`;
  // тоқым — войлочный чепрак с қошқар мүйіз (с уровня құнан), седло (с уровня дөнен)
  const clothW = p.bw * 0.46, clothX = cx - clothW / 2 + 2;
  const cloth = L >= 3 ? `<path d="M${clothX} ${top - 1}h${clothW}v${p.bh * 0.78}q${-clothW / 2} 5 ${-clothW} 0z" fill="${C.felt}"/>
      <path d="M${clothX + 2} ${top + p.bh * 0.78 - 1}q${clothW / 2 - 2} 4.4 ${clothW - 4} 0" fill="none" stroke="${C.gold}" stroke-width="1.4" stroke-dasharray="2 2"/>
      <g transform="translate(${clothX + clothW / 2} ${top + p.bh * 0.42})">${kosHorn(1.05)}</g>` : "";
  const saddle = L >= 4 ? `<path d="M${clothX + 3} ${top - 1}q${clothW / 2 - 3} -7 ${clothW - 6} -3q-2 4 -${clothW / 2} 4q-${clothW / 2 - 6} 0 -${clothW / 2 - 3} -1z" fill="#5a3320"/>
      <path d="M${cx + 2} ${top + 2}v${p.bh * 0.9}" stroke="${C.gold}" stroke-width="1.2"/><rect x="${cx - 1}" y="${top + p.bh * 0.9}" width="6" height="3.5" rx="1.5" fill="${C.gold}"/>` : "";
  // крылья тұлпара — три яруса перьев от плеча вверх и назад
  const wing = (dx, dy, s, col, op, r) => `<g transform="translate(${cx + 8 + dx} ${top + 4 + dy}) rotate(${r}) scale(${s})" opacity="${op}">
      <path d="M0 0C-8-18-28-30-52-30C-44-24-40-20-38-14C-46-16-54-14-60-10C-48-6-40-4-34 2C-40 4-44 8-46 12C-30 12-14 8 0 0Z" fill="${col}"/>
      <path d="M-6-4C-18-14-30-20-44-24M-8 0C-22-4-34-6-50-8M-8 3C-20 4-30 6-40 10" stroke="${TP_C.goldD}" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".7"/></g>`;
  const wings = L === 5 ? wing(-6, -2, 1.05, "#f7d27a", 0.9, 30) + wing(0, 0, 1.12, C.gold, 1, 16) : "";
  const glow = L === 5 ? `<circle cx="${cx}" cy="${top + 6}" r="60" fill="url(#tpGlow${opts.id || ""})"/>` : "";
  const gid = opts.id || "";
  // tight — кадр плотнее (для круглой аватарки), иначе с запасом под крылья и тень
  const vb = opts.tight ? (L === 5 ? "10 10 146 130" : "22 38 128 104") : "0 0 160 150";
  return `<svg class="tulpar-svg lv${L}" width="${size}" height="${size}" viewBox="${vb}" role="img" aria-label="Тұлпар">
    <defs><radialGradient id="tpGlow${gid}"><stop offset="0" stop-color="#f7d27a" stop-opacity=".55"/><stop offset="1" stop-color="#f7d27a" stop-opacity="0"/></radialGradient></defs>
    ${glow}
    <ellipse cx="${cx}" cy="${G + 1}" rx="${p.bw * 0.62}" ry="4.5" fill="#000" opacity=".16"/>
    ${leg(bx + 5, true)}${leg(fx - 4, true)}
    ${tail}
    <rect x="${cx - p.bw / 2}" y="${top}" width="${p.bw}" height="${p.bh}" rx="${p.bh / 2}" fill="${C.body}"/>
    <circle cx="${bx}" cy="${top + p.bh * 0.45}" r="${p.bh * 0.56}" fill="${C.body}"/>
    <circle cx="${fx}" cy="${top + p.bh * 0.5}" r="${p.bh * 0.52}" fill="${C.body}"/>
    <path d="M${nx} ${ny + 4}L${hx} ${hy}" stroke="${C.body}" stroke-width="${12 + p.bh * 0.12}" stroke-linecap="round"/>
    ${mane}${cloth}${saddle}
    ${wings ? `<g class="tp-wings">${wings}</g>` : ""}
    ${leg(bx - 4, false)}${leg(fx + 5, false, L >= 2)}
    ${head}${forelock}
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
