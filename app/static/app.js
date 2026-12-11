// Кітап Сапары — интерфейс. Чистый JavaScript, без фреймворков: каждый может разобраться.
// router() смотрит на адрес (#/home, #/read/книга/глава …) и вызывает нужный экран.
// Все надписи — через t("ключ") из i18n.js, рисунки — из scenery.js.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const app = $("#app");
const BOOK = "kapitanskaya-dochka";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let uid = Number(localStorage.getItem("uid")) || null;
let ME = null; // профиль текущего ученика
let poll = null; // таймер опроса (битва)

const INTERESTS = ["приключения", "история", "любовь", "фантастика", "детектив", "юмор", "природа", "дружба", "философия", "война"];
const EMOTIONS = ["😱", "🔥", "🤔", "😂", "❤️", "😢"];
const locale = () => (LANG === "kk" ? "kk-KZ" : "ru-RU");

// ---------- тема ----------
function setTheme(th) {
  document.documentElement.dataset.theme = th;
  localStorage.setItem("theme", th);
  $('meta[name="theme-color"]').content = th === "dark" ? "#100f26" : "#22204f";
}
function themeSeg() {
  const th = document.documentElement.dataset.theme || "light";
  return `<div class="seg" id="theme">
    <button data-th="light" class="${th === "light" ? "on" : ""}">${icon("sun", 18)} ${t("theme_light")}</button>
    <button data-th="dark" class="${th === "dark" ? "on" : ""}">${icon("moon", 18)} ${t("theme_dark")}</button></div>`;
}
function bindTheme(after) {
  $$("#theme button").forEach((b) => (b.onclick = () => { setTheme(b.dataset.th); after(); }));
}
function bindLang(after) {
  $$("#lang button").forEach((b) => {
    b.classList.toggle("on", b.dataset.l === LANG);
    b.onclick = () => { LANG = b.dataset.l; localStorage.setItem("lang", LANG); applyI18n(); after(); };
  });
}

async function api(path, body, method) {
  // язык интерфейса уходит с каждым запросом — сервер вернёт книги, главы и описания на этом языке
  if (body === undefined) path += (path.includes("?") ? "&" : "?") + "lang=" + LANG;
  const headers = { "X-Token": localStorage.getItem("token") || "" }; // токен сессии: без него чужой аккаунт не открыть
  const opts = body !== undefined ? { method: method || "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify(body) } : { headers };
  const r = await fetch(path, opts);
  if (r.status === 401 && uid && !path.startsWith("/api/login")) { signOut(); location.hash = "#/"; router(); throw new Error(t("session_end")); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(tError(data.detail?.[0]?.msg?.replace(/^Value error, /, "") || data.detail || `HTTP ${r.status}`));
  return data;
}
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), 2600);
}
function confetti() {
  const box = document.createElement("div");
  box.className = "confetti";
  const colors = ["#f2b33d", "#139aab", "#f0604d", "#b8412f", "#1e9e6a"];
  for (let i = 0; i < 70; i++) {
    const c = document.createElement("i");
    c.style.left = Math.random() * 100 + "vw";
    c.style.background = colors[i % colors.length];
    c.style.animationDelay = Math.random() * 0.6 + "s";
    box.appendChild(c);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2600);
}
// подписи в шапке и вкладках (index.html) — data-t, иконки — data-ic
function applyI18n() {
  $$("[data-ic]").forEach((el) => { if (!el.firstChild) el.innerHTML = icon(el.dataset.ic, 22); });
  $$("[data-stat]").forEach((el) => { if (!el.firstChild) el.innerHTML = statIcon(el.dataset.stat); });
  $$("[data-t]").forEach((el) => (el.textContent = t(el.dataset.t)));
  $$("[data-title]").forEach((el) => (el.title = t(el.dataset.title)));
  document.documentElement.lang = LANG;
}

async function loadMe() {
  if (!uid) return null;
  try { ME = await api(`/api/me/${uid}`); }
  catch { signOut(); return null; }
  const u = ME.user;
  for (const [id, v] of [["sStreak", u.streak], ["sTokens", u.tokens], ["sPoints", u.points]]) {
    const el = $("#" + id);
    if (el.textContent !== String(v) && el.textContent !== "0") el.parentElement.classList.add("bump");
    el.textContent = v;
    setTimeout(() => el.parentElement.classList.remove("bump"), 700);
  }
  return ME;
}
const backLink = (href, text) => `<a href="${href}" class="back">${icon("back", 18)}${esc(text)}</a>`;

// ======================= РОУТЕР =======================
const routes = {
  home: viewHome, book: viewBook, read: viewRead, check: viewCheck, league: viewLeague, prizes: viewPrizes,
  me: viewMe, battle: viewBattleHost, join: viewJoin, teacher: viewTeacher, family: viewFamily, fam: viewFamJoin,
};
async function router() {
  clearInterval(poll);
  Player.stop(); // уходя со страницы чтения, выключаем озвучку
  document.body.classList.remove("stage");
  const [name, ...args] = (location.hash.replace(/^#\/?/, "") || "home").split("/");
  const open = name === "join" || name === "fam"; // в битву и в семью по коду можно войти без регистрации
  applyI18n();
  if (!uid && !open) return viewOnboarding();
  if (uid && !ME) await loadMe();
  const chrome = !open && name !== "battle";
  // родителю «Лига классов» ни к чему — на её месте вкладка «Семья»
  const parent = ME?.user.role === "parent";
  const lt = $('.tabs a[data-tab="league"], .tabs a[data-tab="family"]');
  lt.href = parent ? "#/family" : "#/league";
  lt.dataset.tab = parent ? "family" : "league";
  lt.querySelector("span").dataset.t = parent ? "tab_family" : "tab_league";
  lt.querySelector("i").innerHTML = parent ? `<span class="tab-emo">👨‍👩‍👧</span>` : icon("cup", 22);
  applyI18n();
  $("#top").hidden = !chrome;
  $("#tabs").hidden = !chrome;
  // «Карта» подсвечена и на карте, и в читалке, и в проверке
  const tab = { read: "book", check: "book", teacher: "me" }[name] || name;
  $$(".tabs a").forEach((a) => a.classList.toggle("on", a.dataset.tab === tab));
  window.scrollTo(0, 0);
  app.classList.toggle("wide", !routes[name] || name === "home" || name === "book");
  if ($("#sheet")?.open) $("#sheet").close();
  await (routes[name] || viewHome)(...args.map(decodeURIComponent));
}
window.addEventListener("hashchange", router);

// ======================= ВХОД =======================
// вошли (регистрация, пароль или демо): запоминаем пользователя и токен сессии
function signIn(res, to) {
  uid = res.uid ?? res.user.id;
  localStorage.setItem("uid", uid);
  localStorage.setItem("token", res.token || "");
  ME = null;
  location.hash = to;
  router();
}
function signOut() {
  api("/api/logout", { token: localStorage.getItem("token") || "" }).catch(() => {});
  localStorage.removeItem("uid");
  localStorage.removeItem("token");
  uid = null;
  ME = null;
}
// поле пароля с кнопкой «показать»; правило пароля то же, что на сервере (auth.check_password)
const pinInput = (id, isNew = false) => `<div class="pw-wrap"><input type="password" id="${id}" maxlength="64" autocapitalize="off" autocorrect="off" spellcheck="false"
  autocomplete="${isNew ? "new-password" : "current-password"}" class="pw-in"><button type="button" class="pw-eye" data-for="${id}" aria-label="${t("pw_show")}">👁</button></div>`;
const pwOk = (p) => p.length >= 8 && p.length <= 64 && /^[\x21-\x7e]+$/.test(p) && /[A-Za-z]/.test(p) && /\d/.test(p);
document.addEventListener("click", (e) => { const b = e.target.closest(".pw-eye"); if (!b) return; const i = document.getElementById(b.dataset.for); i.type = i.type === "password" ? "text" : "password"; });

async function viewOnboarding(mode = "new") {
  $("#top").hidden = $("#tabs").hidden = true;
  const groups = mode === "new" ? await api("/api/groups") : [];
  const picked = new Set();
  const form = mode === "login" ? `
    <div class="card" id="auth">
      <h2>${t("login_t")}</h2>
      <label class="lbl" for="lnick">${t("login_nick")}</label>
      <input type="text" id="lnick" maxlength="24" autocomplete="username">
      <label class="lbl" for="lpin">${t("pin")}</label>${pinInput("lpin")}
      <p class="err" id="err"></p>
      <button class="btn gold block" id="lgo">${t("login_go")}</button>
      <p class="small switch-auth">${t("no_account")} <a href="#" id="toNew">${t("register")}</a></p>
    </div>` : `
    <div class="card" id="auth">
      <h2>${t("on_title")}</h2>
      <label class="lbl" for="nick">${t("nick")}</label>
      <input type="text" id="nick" maxlength="24" placeholder="${t("nick_ph")}" autocomplete="username">
      <label class="lbl" for="pin">${t("pin_new")}</label>${pinInput("pin", true)}
      <p class="small muted pin-hint">${t("pin_hint")}</p>
      <label class="lbl" for="grp">${t("klass")}</label>
      <select id="grp">${groups.filter((g) => g.kind === "class").map((g) => `<option value="${g.id}">${esc(g.name)}, ${esc(g.school)}</option>`).join("")}
        <option value="new">${t("new_class")}</option></select>
      <input type="text" id="newgrp" placeholder="${t("new_class_ph")}" hidden style="margin-top:8px">
      <label class="lbl">${t("interests")}</label>
      <div class="chips" id="ints">${INTERESTS.map((i) => `<button class="chip" data-i="${i}">${esc(tInterest(i))}</button>`).join("")}</div>
      <label class="row small" style="margin-top:14px"><input type="checkbox" id="teach"> ${t("role_teacher")}</label>
      <p class="err" id="err"></p>
      <button class="btn gold block" id="go">${t("start")}</button>
      <p class="small switch-auth">${t("have_account")} <a href="#" id="toLogin">${t("login_go")}</a></p>
    </div>`;
  app.innerHTML = `
    <div class="hero-on">${heroScene(tulparSVG(5, 110, { id: "hero" }))}
      <div class="on-switch"><div class="seg" id="lang"><button data-l="ru">Рус</button><button data-l="kk">Қаз</button></div>${themeSeg()}</div>
      <h1 class="brand">Кітап Сапары</h1>
      <p class="muted">${t("on_sub")}</p>
    </div>
    <div class="card demo-card">
      <h3>${t("demo_t")}</h3><p class="small muted">${t("demo_sub")}</p>
      <div class="demo-btns">
        <button class="btn gold" data-demo="student">🧒 ${t("demo_student")}</button>
        <button class="btn" data-demo="parent">👩 ${t("demo_parent")}</button>
        <button class="btn ghost" data-demo="teacher">${icon("teach", 18)} ${t("demo_teacher")}</button>
      </div></div>
    ${form}
    <a class="card fam-card fam-invite" href="#/fam/"><span class="fam-emo">👨‍👩‍👧</span>
      <div class="grow"><b>${t("on_parent_t")}</b><p class="small muted">${t("on_parent")}</p></div></a>`;
  bindLang(() => viewOnboarding(mode));
  bindTheme(() => viewOnboarding(mode));
  $$("[data-demo]").forEach((b) => (b.onclick = async () => {
    const res = await api(`/api/demo/${b.dataset.demo}`, {});
    signIn(res, b.dataset.demo === "teacher" ? "#/teacher" : b.dataset.demo === "parent" ? "#/family" : "#/home");
  }));
  if (mode === "login") {
    $("#toNew").onclick = (e) => { e.preventDefault(); viewOnboarding("new"); };
    const go = async () => {
      try { signIn(await api("/api/login", { nick: $("#lnick").value.trim(), password: $("#lpin").value }), "#/home"); }
      catch (e) { $("#err").textContent = e.message; }
    };
    $("#lgo").onclick = go;
    $("#lpin").onkeydown = (e) => e.key === "Enter" && go();
    return;
  }
  $("#toLogin").onclick = (e) => { e.preventDefault(); viewOnboarding("login"); };
  $("#grp").onchange = (e) => ($("#newgrp").hidden = e.target.value !== "new");
  $$("#ints .chip").forEach((c) => (c.onclick = () => { c.classList.toggle("on"); picked.has(c.dataset.i) ? picked.delete(c.dataset.i) : picked.add(c.dataset.i); }));
  $("#go").onclick = async () => {
    const g = $("#grp").value;
    if (!pwOk($("#pin").value)) { $("#err").textContent = t("pin_bad"); return; }
    try {
      const res = await api("/api/users", {
        nick: $("#nick").value.trim(), lang: LANG, interests: [...picked], password: $("#pin").value,
        role: $("#teach").checked ? "teacher" : "student",
        group_id: g === "new" ? null : Number(g), new_group: g === "new" ? $("#newgrp").value : null,
      });
      signIn(res, res.user.role === "teacher" ? "#/teacher" : "#/home");
    } catch (e) { $("#err").textContent = e.message; }
  };
}

// ======================= ГЛАВНАЯ =======================
function tulparCard(tp, grew) {
  const left = tp.next_at !== null ? tp.next_at - tp.passed : 0;
  const pct = tp.next_at ? Math.round((100 * tp.passed) / tp.next_at) : 100;
  return `<div class="card dark tulpar-card">
    <div class="tulpar"><div class="ava ${grew ? "grew" : ""}">${tulparSVG(tp.level, 78, { tight: true, id: "card" })}</div>
      <div class="grow"><div class="muted small">${t("your_tulpar")}</div>
        <div class="lvl">${esc(tp.name)} <span class="sub">${esc(tTulpar(tp.level))}</span></div>
        ${tp.next_at !== null ? `<div class="small">${t("to_next", { name: tp.next_name, n: left })}</div>
        <div class="bar gold" style="margin-top:6px"><i style="width:${pct}%"></i></div>` : `<div class="small">${t("max_level")}</div>`}
      </div></div></div>`;
}

// Места для парящих обложек: x, y (% от героя), ширина, наклон; m — место на телефоне (или нет).
// Зоны заголовков (слева сверху, справа сверху) и подписи (слева снизу) оставлены пустыми — книги не заслоняют текст.
const FLY_SLOTS = [
  { x: 33, y: 46, w: 156, r: -3, m: [36, 24, 108] },
  { x: 1, y: 54, w: 136, r: -8, m: [12, 4, 94] },
  { x: 51, y: 61, w: 130, r: 8, m: [62, 2, 92] },
  { x: 84, y: 62, w: 138, r: 7, m: [84, 30, 80], far: true },
  { x: 46, y: 3, w: 82, r: -7, far: true, m: [-6, 34, 80] },
  { x: 67, y: 54, w: 108, r: -9 },
  { x: 18, y: 62, w: 96, r: 9, far: true },
  { x: 43, y: 84, w: 92, r: -5, far: true },
  { x: 58, y: 86, w: 80, r: 11, far: true },
  { x: 75, y: 87, w: 96, r: 5, far: true },
  { x: 96, y: 86, w: 84, r: -10, far: true },
];
function floaters(catalog) {
  const order = [...catalog].sort((a, b) => (b.id === BOOK) - (a.id === BOOK) || (b.hosted ? 1 : 0) - (a.hosted ? 1 : 0));
  return order.slice(0, FLY_SLOTS.length).map((bk, i) => {
    const sl = FLY_SLOTS[i];
    const m = sl.m || [0, 0, 0];
    const vars = `--x:${sl.x}%;--y:${sl.y}%;--w:${sl.w}px;--r:${sl.r}deg;--mx:${m[0]}%;--my:${m[1]}%;--mw:${m[2]}px;` +
      `--d:${7 + (i % 4) * 1.3}s;--dl:-${(i * 1.7) % 6}s;--dx:${i % 2 ? -10 : 10}px;--in:${0.08 * i}s`;
    return `<button class="fly ${sl.far ? "far" : ""} ${sl.m ? "" : "dsk"}" style="${vars}" data-book="${bk.id}" aria-label="${esc(bk.title)}: ${t("about_book")}">
      ${bookCover(bk.id, bk.title, bk.author)}</button>`;
  }).join("");
}

async function viewHome() {
  if (ME?.user.role === "teacher") { location.hash = "#/teacher"; return; }
  if (!(await loadMe())) return; // сессия кончилась — уже показан экран входа
  const [books, recs, quote, catalog, fam] = await Promise.all([api(`/api/books?uid=${uid}`), api(`/api/recommend/${uid}`), api(`/api/quote/${uid}`), api("/api/catalog"), api(`/api/family/${uid}`)]);
  const b = books.find((x) => x.id === BOOK) || books[0];
  const cur = b.chapters.find((c) => c.status === "unlocked");
  const passed = b.chapters.filter((c) => c.status === "passed").length;
  const done = !cur && passed === b.chapters.length;
  const next = cur || b.chapters[0];
  const nextName = next.title.split(". ").slice(1).join(". ") || next.title;
  const go = cur ? `#/read/${b.id}/${cur.n}` : `#/book/${b.id}`;
  const why = (r) => (r.ai_why ? r.why : r.common?.length ? t("why_tags", { tags: r.common.map(tInterest).join(", ") }) : t("why_popular"));
  const u = ME.user;
  app.innerHTML = `
    <section class="hero">
      <div class="hero-bg" aria-hidden="true"></div>
      <div class="h-left"><h1 class="h-hi"><span>${t("hi")}</span><span>${esc(u.nick)}</span></h1>
        <p class="h-meta">${u.role === "parent" ? esc(fam.family?.name || "") : esc(u.group?.name || "") + (u.group?.school ? ", " + esc(u.group.school) : "")}</p></div>
      <div class="floaters">${floaters(catalog)}</div>
      <div class="h-right">
        <p class="h-label">${done ? esc(b.title) : t("next_up", { n: next.n, total: b.chapters.length, book: esc(b.title) })}</p>
        <a class="h-next" href="${go}" style="text-decoration:none">${done ? t("book_done") : esc(nextName)}</a>
        <div class="h-prog"><span>${t("chapters_done", { n: passed, total: b.chapters.length })}</span><div class="bar"><i style="width:${(100 * passed) / b.chapters.length}%"></i></div></div>
        <a class="btn gold" href="${go}">${done ? t("open_map") : passed ? t("read_on") : t("start_reading")}</a>
        ${(() => { const q = (fam.quests || []).find((x) => x.kid_id === uid && x.status === "asked");
          return q ? `<button class="h-ask" id="hAsk">❓ ${t("q_hero", { nick: esc(q.from_nick), n: q.chapter_n })}</button>` : ""; })()}
      </div>
      <p class="h-sub"><b>${t("tap_book_t")}</b><span>${t("tap_book")}</span></p>
    </section>
    ${kidsHome(fam)}
    <div class="home-grid">
      <div class="fam-slot">${kidQuestsCard(fam)}${famCard(fam)}</div>
      <div class="tp-slot">${tulparCard(ME.tulpar)}</div>
      <div class="card quote-card" id="quote">
        <h3>${t("quote_day")}</h3>
        <blockquote>«${esc(quote.quote)}»</blockquote>
        <p class="small muted">${esc(quote.book)}. ${t("quote_q")}</p>
        <div class="opts">${quote.options.map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join("")}</div>
        <p class="small" id="qres"></p>
      </div>
      <div class="card rec-card"><h3>${t("for_you")}</h3><div class="recs">
        ${recs.map((r) => `<button class="rec" data-book="${r.id}">
          ${bookCover(r.id, r.title, r.author, "sm")}
          <div class="grow"><b>${esc(r.title)}</b><div class="muted small">${esc(r.author)}, ${t("grade", { n: r.grade })}</div>
          <div class="small">${esc(why(r))}</div>
          <div class="small pill ${r.hosted ? "in" : ""}">${r.hosted ? t("in_app") : t("paper")}</div></div></button>`).join("")}
      </div></div>
    </div>`;
  if (quote.solved || quote.tries >= 3) quoteDone(quote.solved, quote.tries);
  bindQuests(fam, viewHome); // ответ на вопрос семьи прямо с главной
  setTimeout(() => location.hash.startsWith("#/home") && startTour(), 1300); // первый вход — тур за 30 секунд (после появления книг)
  if ($("#hAsk")) $("#hAsk").onclick = () => { $("#kq").scrollIntoView({ behavior: "smooth", block: "center" }); $("#kq textarea")?.focus({ preventScroll: true }); };
  $$("#quote .opt").forEach((btn) => (btn.onclick = async () => {
    const r = await api(`/api/quote/${uid}`, { choice: Number(btn.dataset.i) });
    btn.classList.add(r.ok ? "right" : "wrong");
    if (r.done) quoteDone(r.ok, r.tries, r.answer);
    else toast(t("quote_miss", { n: 3 - r.tries }));
  }));
  $$("[data-book]").forEach((el) => (el.onclick = () => openBookSheet(el.dataset.book, catalog, books)));
}

// Окно книги: сюжет, теги и выбор главы (для книг, которые есть в приложении)
function openBookSheet(id, catalog, books) {
  const c = catalog.find((x) => x.id === id) || {};
  const hb = books.find((x) => x.id === id);
  const bk = { ...c, ...(hb || {}) };
  const about = c.about ? c.about[0].toUpperCase() + c.about.slice(1) + "." : "";
  const onShelf = ME.shelf.some((s) => s.book_id === id);
  const first = hb?.chapters.find((x) => x.status === "unlocked");
  const chapters = hb ? `<h3>${t("chapters_h")}</h3><div class="chl">${hb.chapters.map((ch) => {
      const name = ch.title.split(". ").slice(1).join(". ") || ch.title;
      const face = ch.status === "passed" ? icon("check", 16) : ch.status === "locked" ? icon("lock", 14) : ch.n;
      const sub = ch.status === "passed" ? t("st_passed", { n: ch.trust }) : ch.status === "locked" ? t("st_locked") : t("st_open");
      const inner = `<i>${face}</i><span><small>${t("ch_label", { n: ch.n })}</small>${esc(name)}<small>${sub}</small></span>`;
      return ch.status === "locked" ? `<span class="chr locked">${inner}</span>` : `<a class="chr ${ch.status}" href="#/read/${id}/${ch.n}">${inner}</a>`;
    }).join("")}</div>` : `<p class="sh-note">${t("paper_note")}</p>`;
  const actions = hb
    ? `<a class="btn ghost" href="#/book/${id}">${icon("map", 18)} ${t("open_map")}</a>
       <button class="btn gold" id="shGo">${first ? t("read_ch", { n: first.n }) : onShelf ? t("open_map") : t("start_reading")}</button>`
    : `<button class="btn ghost" id="shClose2">${t("close")}</button>`;
  let dlg = $("#sheet");
  if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "sheet"; dlg.className = "sheet"; document.body.append(dlg); }
  dlg.innerHTML = `<div class="sh"><button class="sh-x" id="shX" aria-label="${t("close")}">×</button>
    <div class="sh-head">${bookCover(id, bk.title || id, bk.author || "")}
      <div class="grow"><div class="muted small">${esc(bk.author || "")}${bk.grade ? ", " + t("grade", { n: bk.grade }) : ""}</div>
        <h2>${esc(bk.title || id)}</h2>
        <div class="sh-tags">${(c.tags || []).map((x) => `<span>${esc(tInterest(x))}</span>`).join("")}
          <span>${hb ? t("in_app") : t("paper")}</span></div></div></div>
    ${about ? `<h3>${t("plot_h")}</h3><p class="sh-plot">${esc(about)}</p>` : ""}
    ${chapters}
    <div class="sh-act">${actions}</div></div>`;
  const close = () => dlg.close();
  $("#shX", dlg).onclick = close;
  if ($("#shClose2", dlg)) $("#shClose2", dlg).onclick = close;
  dlg.onclick = (e) => { if (e.target === dlg) close(); };
  dlg.querySelectorAll("a").forEach((a) => a.addEventListener("click", close));
  const goBtn = $("#shGo", dlg);
  if (goBtn) goBtn.onclick = async () => {
    close();
    if (first) { location.hash = `#/read/${id}/${first.n}`; return; }
    if (!onShelf) { await api(`/api/books/${id}/start`, { uid, mode: "app" }); await loadMe(); }
    location.hash = `#/book/${id}`;
  };
  dlg.showModal();
}
function quoteDone(ok, tries, answer) {
  $$("#quote .opt").forEach((b, i) => { b.disabled = true; if (i === answer) b.classList.add("right"); });
  const grid = ok ? "🟥".repeat(tries - 1) + "🟩" : "🟥🟥🟥";
  const text = `Кітап Сапары · ${t("quote_day")} ${new Date().toLocaleDateString(locale())}\n${grid}`;
  $("#qres").innerHTML = `${ok ? t("quote_ok") : t("quote_fail")} ${grid}
    <button class="btn ghost sm" id="qshare">${icon("share", 16)} ${t("share")}</button>`;
  $("#qshare").onclick = () => (navigator.share ? navigator.share({ text }) : navigator.clipboard.writeText(text).then(() => toast(t("copied"))));
}

// ======================= КАРТА КНИГИ =======================
async function viewBook(bookId = BOOK) {
  const books = await api(`/api/books?uid=${uid}`);
  const b = books.find((x) => x.id === bookId) || books[0];
  let shelf = ME.shelf.find((s) => s.book_id === b.id);
  if (!shelf) { await api(`/api/books/${b.id}/start`, { uid, mode: "app" }); await loadMe(); return viewBook(b.id); }
  const labels = {
    finish: t("finish"), ch: (n) => t("ch_label", { n }), passed: (n) => t("st_passed", { n }),
    open: t("st_open"), locked: t("st_locked"),
    place: (n) => { const p = routePlace(b.id, n); return p ? (LANG === "kk" ? p.kk : p.ru) : ""; },
    route_t: t("route_t"), route_sub: (here) => t("route_sub", { place: here }),
    chs: (s) => t("map_chs", { s }), lg_done: t("lg_done"), lg_ahead: t("lg_ahead"), lg_here: t("lg_here"), kz_note: t("kz_note"),
    road_t: t("road_t"), road_sub: (a, b) => t("road_sub", { a, b }), river: { volga: t("r_volga"), yaik: t("r_yaik") },
    tap_place: t("tap_place"), place_chs: t("place_chs"), img_src: t("img_src"), close: t("close"),
  };
  app.innerHTML = `
    <div class="book-head">${bookCover(b.id, b.title, b.author)}
      <div class="grow"><div class="muted small">${esc(b.author)}, ${t("grade", { n: b.grade })}</div><h1>${esc(b.title)}</h1>
      <div class="seg" id="mode"><button data-m="app">${t("mode_app")}</button><button data-m="paper">${t("mode_paper")}</button></div></div></div>
    <div id="maps"></div>`;
  // карты перерисовываются, если экран сменился с телефона на компьютер и обратно
  const drawMaps = () => {
    $("#maps").innerHTML = journeyCard(b, LANG, labels, tulparSVG(ME.tulpar.level, 56, { id: "geo" }), tulparSVG(ME.tulpar.level, 56, { id: "rider" }));
    journeyLive($("#maps"), b, LANG, labels);
  };
  drawMaps();
  let lastW = innerWidth;
  onresize = () => { if (!$("#maps")) return (onresize = null); if (Math.abs(innerWidth - lastW) > 60) { lastW = innerWidth; drawMaps(); } };
  $$("#mode button").forEach((btn) => {
    btn.classList.toggle("on", btn.dataset.m === shelf.mode);
    btn.onclick = async () => { await api(`/api/books/${b.id}/start`, { uid, mode: btn.dataset.m }); await loadMe(); viewBook(b.id); };
  });
  $(".stop.unlocked")?.scrollIntoView({ block: "center" });
}

// ======================= ЧИТАЛКА =======================
// настройки чтения: размер шрифта и межстрочный интервал (запоминаются на устройстве)
const READ_SIZES = [16, 18, 20, 23];
const READ_LEADS = [1.6, 1.8, 2.05];
const readPrefs = () => ({ size: 1, lead: 1, ...JSON.parse(localStorage.getItem("read") || "{}") });
const readStyle = () => { const r = readPrefs(); return `--rfs:${READ_SIZES[r.size]}px;--rlh:${READ_LEADS[r.lead]}`; };
const ROMAN = [["X", 10], ["IX", 9], ["V", 5], ["IV", 4], ["I", 1]];
const roman = (n) => ROMAN.reduce((s, [r, v]) => { while (n >= v) { s += r; n -= v; } return s; }, "");
function bindReadPrefs() {
  const btn = $("#aa"), panel = $("#aaPanel");
  if (!btn) return;
  const paint = () => {
    const r = readPrefs();
    $$("#aaSize button").forEach((b) => b.classList.toggle("on", Number(b.dataset.i) === r.size));
    $$("#aaLead button").forEach((b) => b.classList.toggle("on", Number(b.dataset.i) === r.lead));
    $("#reader")?.setAttribute("style", readStyle());
  };
  const set = (k, v) => { localStorage.setItem("read", JSON.stringify({ ...readPrefs(), [k]: v })); paint(); };
  btn.onclick = () => { panel.hidden = !panel.hidden; btn.setAttribute("aria-expanded", String(!panel.hidden)); };
  $$("#aaSize button").forEach((b) => (b.onclick = () => set("size", Number(b.dataset.i))));
  $$("#aaLead button").forEach((b) => (b.onclick = () => set("lead", Number(b.dataset.i))));
  paint();
}
// тонкая полоска сверху: сколько главы уже прочитано
function readProgress() {
  const bar = $("#readProg"), rd = $("#reader");
  if (!bar || !rd) return;
  const r = rd.getBoundingClientRect();
  const done = Math.min(1, Math.max(0, (innerHeight * 0.6 - r.top) / r.height));
  bar.style.transform = `scaleX(${done})`;
}
addEventListener("scroll", () => readProgress(), { passive: true });
let readTimer = null;
async function viewRead(bookId, n) {
  n = Number(n);
  let d;
  try { d = await api(`/api/books/${bookId}/chapters/${n}?uid=${uid}`); }
  catch (e) { app.innerHTML = `<div class="card"><p class="err">${esc(e.message)}</p>${backLink(`#/book/${bookId}`, t("back_map"))}</div>`; return; }
  const paper = d.progress.mode === "paper";
  const key = `read:${bookId}:${n}`;
  let secs = Number(sessionStorage.getItem(key)) || d.progress.read_seconds || 0;
  let lastAct = Date.now();
  const rxByPara = {};
  d.reactions.forEach((r) => (rxByPara[r.para] = (rxByPara[r.para] || []).concat(r)));
  const chName = d.chapter.title.split(". ").slice(1).join(". ") || d.chapter.title;
  const firstText = d.chapter.paragraphs.length > 1 ? 1 : 0; // первый абзац у Пушкина — эпиграф
  // словарик старинных слов: только в оригинальном русском тексте «Капитанской дочки»
  const gloss = bookId === "kapitanskaya-dochka" && d.chapter.text_lang === "ru" ? new Set() : null;
  const para = (p) => (gloss ? glossMark(esc(p), gloss) : esc(p));
  app.innerHTML = `
    <div class="read-prog" aria-hidden="true"><i id="readProg"></i></div>
    <header class="ch-open">
      <div class="ch-top">${backLink(`#/book/${bookId}`, d.book.title)}
        <button class="aa" id="aa" aria-expanded="false" aria-controls="aaPanel" title="${t("aa_title")}">Аа</button></div>
      <div class="aa-panel" id="aaPanel" hidden>
        <div class="set-row"><span>${t("aa_size")}</span><div class="seg sm" id="aaSize">${READ_SIZES.map((v, i) => `<button data-i="${i}" style="font-size:${12 + i * 2.5}px">А</button>`).join("")}</div></div>
        <div class="set-row"><span>${t("aa_lead")}</span><div class="seg sm" id="aaLead">${READ_LEADS.map((v, i) => { const g = 3 + i * 2; return `<button data-i="${i}" aria-label="${v}"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2 ${9 - g}h14M2 9h14M2 ${9 + g}h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>`; }).join("")}</div></div>
      </div>
      <div class="ch-num">${roman(n)}</div>
      <h1 class="ch-name">${esc(chName)}</h1>
      <div class="ch-orn" aria-hidden="true"><svg width="120" height="16" viewBox="0 0 120 16"><path d="M4 8H44M76 8h40" stroke="currentColor" stroke-width="1"/><g transform="translate(60 9)">${kosHorn(1.2, "currentColor")}</g></svg></div>
    </header>
    ${d.chapter.fallback ? `<div class="card tr-note"><p class="small"><b>${t("tr_missing_t")}</b> ${t("tr_missing")}</p>
      ${d.chapter.summary ? `<div class="tr-sum" id="kkSum"><div class="lbl2">${t("tr_summary")}</div><p>${esc(d.chapter.summary)}</p></div>` : ""}</div>` : ""}
    ${paper ? "" : `<div class="player" id="player"></div>`}
    ${d.teaser ? `<div class="card teaser"><div class="lbl2">${t("teaser_lbl")}</div><p>${esc(d.teaser)}</p></div>` : ""}
    <div class="card"><label class="lbl" style="margin-top:0" for="pred">🔮 ${t("predict")}</label>
      <div class="row"><input type="text" id="pred" class="grow" maxlength="300" placeholder="${t("predict_ph")}" value="${esc(d.progress.prediction || "")}">
      <button class="btn ghost" id="psave">${t("save")}</button></div></div>
    ${paper ? `<div class="card"><h3>📖 ${t("mode_paper")}</h3><p>${t("paper_hint")}</p></div>` :
      `<p class="small muted">${t("react_hint")}${gloss ? " " + t("gl_hint") : ""}</p>
       <div class="reader" id="reader" style="${readStyle()}">${d.chapter.paragraphs.map((p, i) => `<p data-i="${i}" id="p${i}" class="${i === 0 && firstText ? "epi" : i === firstText ? "drop" : ""}">${para(p)}${rxHtml(rxByPara[i])}</p>`).join("")}</div>`}
    <div id="famNotes"></div>
    <div class="readbar"><span class="timer" id="timer"></span><button class="btn gold grow" id="done">${t("read_done")}</button></div>`;
  const tick = () => {
    if (!document.hidden && Date.now() - lastAct < 90000) secs++;
    sessionStorage.setItem(key, secs);
    const el = $("#timer");
    if (el) el.textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")} · ${t("words", { n: d.words })}`;
    else clearInterval(readTimer);
  };
  clearInterval(readTimer);
  readTimer = setInterval(tick, 1000);
  tick();
  ["scroll", "pointerdown", "keydown"].forEach((ev) => addEventListener(ev, () => (lastAct = Date.now()), { passive: true }));
  $("#psave").onclick = async () => { await api(`/api/books/${bookId}/chapters/${n}/prediction`, { uid, text: $("#pred").value }); toast(t("saved_pred")); };
  $("#done").onclick = async () => {
    if ($("#pred").value.trim()) await api(`/api/books/${bookId}/chapters/${n}/prediction`, { uid, text: $("#pred").value });
    location.hash = `#/check/${bookId}/${n}`;
  };
  if (!paper) {
    // озвучка: по-русски — оригинал главы, по-казахски — перевод, а если его нет — краткое изложение
    const ruText = d.chapter.text_lang === "ru" ? d.chapter.paragraphs : d.chapter.original;
    const kkText = d.chapter.text_lang === "kk" ? d.chapter.paragraphs : d.chapter.summary ? [d.chapter.summary] : null;
    Player.mount($("#player"), {
      bookId, n, texts: { ru: ruText, kk: kkText }, kkSummary: d.chapter.text_lang !== "kk",
      para: (lang, i) => (lang === d.chapter.text_lang ? $("#p" + i) : lang === "kk" ? $("#kkSum") : null),
      onActivity: () => (lastAct = Date.now()),
    });
  }
  if (!paper) $("#reader").onclick = (e) => {
    const g = e.target.closest(".gl"); if (g) { $(".emobar")?.remove(); glossPop(g); return; }
    const p = e.target.closest("p[data-i]"); if (p) emoBar(p, bookId, n, d.mine); };
  famReaderBlock(bookId, n);
  bindReadPrefs();
  readProgress();
  const jump = sessionStorage.getItem("jump");
  if (jump) { sessionStorage.removeItem("jump"); const p = $("#p" + jump); if (p) { p.scrollIntoView({ block: "center" }); p.classList.add("flash"); } }
}
function rxHtml(list) {
  if (!list?.length) return "";
  return `<span class="rx">${list.map((r) => `<span>${r.emoji}${r.c > 1 ? r.c : ""}</span>`).join("")}</span>`;
}
function emoBar(p, bookId, n, mine) {
  $(".emobar")?.remove();
  const bar = document.createElement("div");
  bar.className = "emobar";
  const i = Number(p.dataset.i);
  bar.innerHTML = EMOTIONS.map((e) => `<button class="${mine[i] === e ? "on" : ""}">${e}</button>`).join("");
  const r = p.getBoundingClientRect();
  bar.style.top = Math.max(60, r.top - 50) + "px";
  bar.style.left = Math.min(innerWidth - 290, Math.max(8, r.left + 20)) + "px";
  document.body.appendChild(bar);
  $$("button", bar).forEach((b) => (b.onclick = async (ev) => {
    ev.stopPropagation();
    const emoji = mine[i] === b.textContent ? "" : b.textContent;
    await api(`/api/books/${bookId}/chapters/${n}/react`, { uid, para: i, emoji });
    mine[i] = emoji;
    bar.remove();
    const d = await api(`/api/books/${bookId}/chapters/${n}?uid=${uid}`);
    $(".rx", p)?.remove();
    p.insertAdjacentHTML("beforeend", rxHtml(d.reactions.filter((x) => x.para === i)));
  }));
  setTimeout(() => addEventListener("click", function off(e) { if (!bar.contains(e.target)) { bar.remove(); removeEventListener("click", off); } }), 0);
}

// ======================= ПРОВЕРКА =======================
async function viewCheck(bookId, n) {
  n = Number(n);
  const secs = Number(sessionStorage.getItem(`read:${bookId}:${n}`)) || 0;
  let c;
  try { c = await api(`/api/books/${bookId}/chapters/${n}/check`, { uid, read_seconds: secs }); }
  catch (e) { app.innerHTML = `<div class="card"><p class="err">${esc(e.message)}</p>${backLink(`#/book/${bookId}`, t("back_map"))}</div>`; return; }
  const ans = { details: [], fake: null, open_answer: "", voice: false, emotion: "" };
  const total = c.details.length + 3; // детали + подделка + открытый + эмоция
  let step = 0;
  const steps = () => `<div class="steps">${Array.from({ length: total }, (_, i) => `<i class="${i <= step ? "on" : ""}"></i>`).join("")}</div>`;
  const render = () => {
    if (step < c.details.length) {
      const q = c.details[step];
      app.innerHTML = `${steps()}<p class="muted small">${t("q_details", { i: step + 1, n: c.details.length })}</p><h2>${esc(q.q)}</h2>
        <div class="opts">${q.options.map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join("")}</div>`;
      $$(".opt").forEach((b) => (b.onclick = () => { ans.details[step] = Number(b.dataset.i); step++; render(); }));
    } else if (step === c.details.length) {
      app.innerHTML = `${steps()}<h2>🕵️ ${t("find_fake")}</h2><p class="muted">${t("find_fake_sub")}</p>
        <div class="opts">${c.quotes.map((o, i) => `<button class="opt quote" data-i="${i}">«${esc(o)}»</button>`).join("")}</div>`;
      $$(".opt").forEach((b) => (b.onclick = () => { ans.fake = Number(b.dataset.i); step++; render(); }));
    } else if (step === c.details.length + 1) {
      app.innerHTML = `${steps()}<h2>✍️ ${t("open_q")}</h2><p class="openq">${esc(c.open_q)}</p>
        <div class="row" style="align-items:flex-start"><textarea id="oa" rows="6" class="grow" placeholder="${t("open_ph")}">${esc(ans.open_answer)}</textarea>
        <button class="mic" id="mic" title="${t("mic")}" aria-label="${t("mic")}">${icon("mic", 24)}</button></div>
        <p class="paste-hint" id="oaHint" role="status" aria-live="polite"></p>
        <p class="small muted" id="micst"></p>
        <button class="btn block" id="nx" style="margin-top:12px">${t("next")}</button>`;
      setupMic($("#mic"), $("#oa"), () => (ans.voice = true));
      noPaste($("#oa"), $("#oaHint")); // только это поле: ответ по главе пишут сами
      $("#nx").onclick = () => { ans.open_answer = $("#oa").value; step++; render(); };
    } else {
      app.innerHTML = `${steps()}<h2>${t("emotion")}</h2>
        <div class="emos">${EMOTIONS.map((e) => `<button>${e}</button>`).join("")}</div>
        <button class="btn gold block" id="fin" style="margin-top:18px">${t("check_btn")}</button>`;
      $$(".emos button").forEach((b) => (b.onclick = () => { $$(".emos button").forEach((x) => x.classList.remove("on")); b.classList.add("on"); ans.emotion = b.textContent; }));
      $("#fin").onclick = async () => {
        $("#fin").disabled = true;
        $("#fin").textContent = t("checking");
        try { showResult(bookId, n, await api(`/api/check/${c.check_id}`, { ...ans, lang: LANG }), ans); }
        catch (e) { toast(e.message); $("#fin").disabled = false; $("#fin").textContent = t("check_btn"); }
      };
    }
  };
  render();
}

// Запрет вставки ТОЛЬКО в одно поле (ответ по главе в проверке). Остальные поля сайта не трогаем.
// Ловим все пути вставки: Ctrl/Cmd+V и Shift+Insert, вставку из меню и на телефоне (paste/beforeinput),
// перетаскивание текста (drop). Голосовой ввод (кнопка 🎤) работает — он пишет в поле сам, а не вставкой.
function noPaste(field, hint) {
  if (!field) return;
  let timer;
  const block = (e) => {
    e.preventDefault();
    hint.textContent = t("paste_no");
    hint.classList.add("show");
    field.classList.remove("nudge"); void field.offsetWidth; field.classList.add("nudge");
    clearTimeout(timer);
    timer = setTimeout(() => hint.classList.remove("show"), 3500);
  };
  field.addEventListener("paste", block);
  field.addEventListener("drop", block);
  field.addEventListener("dragover", (e) => e.preventDefault()); // иначе курсор показывает «можно бросить»
  field.addEventListener("beforeinput", (e) => { if (/^insertFrom(Paste|Drop|PasteAsQuotation)$/.test(e.inputType)) block(e); });
  field.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (((e.ctrlKey || e.metaKey) && (k === "v" || k === "м")) || (e.shiftKey && e.key === "Insert")) block(e);
  });
  field.setAttribute("autocomplete", "off");
}

let recog = null;
function setupMic(btn, ta, onVoice) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { btn.onclick = () => toast(t("mic_none")); return; }
  btn.onclick = () => {
    if (recog) { recog.stop(); return; }
    recog = new SR();
    recog.lang = LANG === "kk" ? "kk-KZ" : "ru-RU";
    recog.continuous = true;
    recog.interimResults = true;
    const base = ta.value ? ta.value + " " : "";
    recog.onresult = (e) => { ta.value = base + [...e.results].map((r) => r[0].transcript).join(" "); onVoice(); };
    recog.onend = () => { btn.classList.remove("rec"); $("#micst").textContent = ""; recog = null; };
    recog.onerror = (e) => toast(t("mic_err", { e: e.error }));
    recog.start();
    btn.classList.add("rec");
    $("#micst").textContent = t("mic_on");
  };
}

function gauge(ok) {
  const L = 2 * Math.PI * 70;
  return `<div class="gauge"><svg width="170" height="170"><circle cx="85" cy="85" r="70" fill="none" class="g-track" stroke-width="16"/>
    <circle id="garc" cx="85" cy="85" r="70" fill="none" class="${ok ? "g-ok" : "g-bad"}" stroke-width="16" stroke-linecap="round"
    stroke-dasharray="${L}" stroke-dashoffset="${L}" style="transition:stroke-dashoffset 1.2s ease"/></svg>
    <b id="gnum">0</b><small>${t("trust")}</small></div>`;
}
function animateGauge(v) {
  const L = 2 * Math.PI * 70;
  requestAnimationFrame(() => ($("#garc").style.strokeDashoffset = L * (1 - v / 100)));
  let x = 0;
  const id = setInterval(() => { x = Math.min(v, x + 3); $("#gnum").textContent = x; if (x >= v) clearInterval(id); }, 30);
}
// отзыв алгоритма приходит по-русски — переводим известные фразы, отзыв ИИ показываем как есть
function feedbackText(open) {
  const known = { "Хорошо раскрыто!": "fb_good", "Не хватает деталей из главы.": "fb_more", "Ответ слишком короткий.": "fb_short" };
  return known[open.feedback] ? t(known[open.feedback]) : open.feedback || "";
}
const flagText = (flag) => { const m = String(flag).match(/(\d+)/); return m ? t("flag_fast", { n: m[1] }) : flag; };

async function showResult(bookId, n, r, ans) {
  const res = r.result;
  const p = res.parts;
  const rw = r.reward;
  const hints = res.check.details.map((d) => d.hint ? `<div class="hint">${icon("pin", 18)}<div>${t("reread", { n: d.hint.para })}: «${esc(d.hint.start)}»
    <a href="#/read/${bookId}/${n}" data-jump="${d.hint.para}">${t("open_para")}</a></div></div>` : "").join("");
  const byAi = !["offline", "rule"].includes(res.check.open.method);
  app.innerHTML = `
    <div class="card result">
      ${res.passed ? tamga(t("stamp"), roman(Number(n))) : ""}
      <h1>${res.passed ? t("passed") : t("failed")}</h1>
      ${gauge(res.passed)}
      <div class="parts"><div><b>${p.details}/45</b>${t("p_details")}</div><div><b>${p.fake}/20</b>${t("p_fake")}</div><div><b>${p.open}/25</b>${t("p_open")}</div><div><b>${p.time}/10</b>${t("p_time")}</div></div>
      ${res.flag ? `<p class="err small" style="margin-top:10px">⚠️ ${esc(flagText(res.flag))}</p>` : ""}
      <p class="small muted" style="margin-top:10px">🕵️ ${res.check.fake_ok ? t("fake_ok") : t("fake_bad")}. ✍️ ${esc(feedbackText(res.check.open))} (${byAi ? t("by_ai") : t("by_algo")})</p>
    </div>
    ${hints ? `<div class="card"><h3>${t("keeper")}</h3>${hints}</div>` : ""}
    ${rw ? `<div class="card">
      <div class="rewards"><span>${statIcon("star")} +${rw.points}</span><span>${statIcon("coin")} +${rw.tokens}</span><span>${statIcon("flame")} ${rw.streak}${rw.multiplier > 1 ? " ×" + rw.multiplier : ""}</span></div>
      ${r.prediction_score >= 0.5 ? `<p style="text-align:center">🔮 ${t("pred_hit")}</p>` : ""}
      ${rw.badges.map((b) => { const [nm, ds] = tBadge(b.code); return `<div class="badge">${medal(b.code, true, 52)}<div><b>${t("new_badge")}: ${esc(nm)}</b><div class="small">${esc(ds)}</div></div></div>`; }).join("")}
      ${rw.tulpar_grew ? `<p class="grew-note">${t("tulpar_grew", { name: esc(rw.tulpar.name) })}</p>` : ""}
    </div>` : ""}
    ${famResult(r.family)}
    ${tulparCard(rw ? rw.tulpar : ME.tulpar, rw?.tulpar_grew)}
    ${r.next ? `<div class="card teaser"><div class="lbl2">${t("next_episode")}</div><p>${esc(r.next.teaser || "")}</p>
      <a class="btn gold block" href="#/read/${bookId}/${r.next.n}">${t("go_next")}</a></div>` : ""}
    <div class="row">
      ${res.passed ? `<button class="btn ghost grow" id="story">${icon("share", 18)} ${t("story")}</button>` : `<a class="btn block" href="#/read/${bookId}/${n}">${t("retry")}</a>`}
      <a class="btn ghost grow" href="#/book/${bookId}">${icon("map", 18)} ${t("to_map")}</a></div>`;
  animateGauge(res.trust);
  $$("[data-jump]").forEach((a) => (a.onclick = () => sessionStorage.setItem("jump", a.dataset.jump)));
  if (res.passed) {
    confetti();
    await loadMe();
    $("#story").onclick = () => storyCard(bookId, n, res.trust, ans.emotion);
  }
}

// ======================= СТОРИС-КАРТОЧКА =======================
async function storyCard(bookId, n, trust, emotion) {
  const d = await api(`/api/books/${bookId}/chapters/${n}?uid=${uid}`);
  const sents = d.chapter.paragraphs.slice(1).join(" ").split(/(?<=[.!?…])\s+/).filter((s) => s.length > 50 && s.length < 140);
  const quote = sents[Math.floor(Math.random() * sents.length)] || "";
  const cv = document.createElement("canvas");
  cv.width = 1080; cv.height = 1920;
  const g = cv.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 1920);
  grad.addColorStop(0, "#22204f"); grad.addColorStop(1, "#34317a");
  g.fillStyle = grad; g.fillRect(0, 0, 1080, 1920);
  g.fillStyle = "#f2b33d"; g.font = "600 64px Bahnschrift, Arial"; g.fillText("Кітап Сапары", 90, 170);
  g.font = "180px serif"; g.fillText(emotion || "📖", 90, 480);
  g.fillStyle = "#fff"; g.font = "italic 58px Georgia, serif";
  wrap(g, `«${quote}»`, 90, 640, 900, 80);
  g.fillStyle = "#b8b6e0"; g.font = "48px Segoe UI, Arial";
  g.fillText(`${d.book.title}, ${d.chapter.title.split(".")[0]}`, 90, 1540);
  g.fillStyle = "#f2b33d"; g.font = "600 56px Bahnschrift, Arial";
  g.fillText(`${t("story_trust", { n: trust })} · ${ME.tulpar.name}`, 90, 1640);
  g.fillStyle = "#fff"; g.font = "44px Segoe UI, Arial"; g.fillText(t("story_ask"), 90, 1760);
  cv.toBlob(async (blob) => {
    const file = new File([blob], "kitap-sapary.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) navigator.share({ files: [file] });
    else { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); toast(t("story_saved")); }
  });
}
function wrap(g, text, x, y, maxW, lh) {
  let line = "";
  for (const w of text.split(" ")) {
    if (g.measureText(line + w).width > maxW) { g.fillText(line, x, y); y += lh; line = ""; }
    line += w + " ";
  }
  g.fillText(line, x, y);
}

// ======================= ЛИГА =======================
async function viewLeague() {
  if (!(await loadMe())) return; // сессия кончилась — уже показан экран входа
  const rows = await api("/api/league");
  const my = rows.find((r) => r.id === ME.user.group_id);
  const w = ME.week;
  app.innerHTML = `
    <h1>${t("league_title")}</h1><p class="muted">${t("league_sub")}</p>
    ${my ? `<div class="card dark raid"><h3>${t("raid")}: ${esc(my.name)}</h3><p class="muted small">${t("raid_goal", { n: my.raid.goal })}</p>
      <div class="bar gold"><i style="width:${my.raid.pct}%"></i></div><p class="small" style="margin:6px 0 0">${my.raid.done} / ${my.raid.goal} (${my.raid.pct}%)</p></div>` : ""}
    <div class="card">${rows.map((r) => `<div class="lg ${r.id === ME.user.group_id ? "mine" : ""}">
      <span class="place">${r.place}</span>
      <div class="grow"><b>${esc(r.name)}</b><div class="small muted">${t("lg_row", { school: esc(r.school), a: r.active, m: r.members, c: r.chapters })}</div>
        <div class="bar" style="margin-top:6px"><i style="width:${r.share}%"></i></div></div>
      <span class="pct">${r.share}%</span></div>`).join("")}</div>
    <div class="card"><h3>${t("you_week", { n: w.this })}</h3>
      <p class="small muted">${t("vs_last", { n: w.last })} ${w.this > w.last ? t("week_up") : w.this === w.last ? t("week_same") : t("week_down")}</p></div>
    <a class="btn block" href="#/battle">${icon("swords", 20)} ${t("battle")}</a>`;
}

// ======================= ПРИЗЫ =======================
const PRIZE_ICONS = { book: "📚", cinema: "🎬", meet: "✍️", merch: "🧥" };
async function viewPrizes() {
  if (!(await loadMe())) return; // сессия кончилась — уже показан экран входа
  const list = await api(`/api/prizes/${uid}`);
  app.innerHTML = `<h1>${t("prizes_title")}</h1><p class="muted">${t("prizes_sub")}</p>
    <div class="card dark wallet"><div class="wallet-n">${statIcon("coin")}${ME.user.tokens}</div><div class="muted">${t("tokens_word")}</div></div>
    ${list.map((p) => `<div class="card prize"><span class="pic">${PRIZE_ICONS[p.id] || "🎁"}</span>
      <div class="grow"><b>${esc(t("prize_" + p.id))}</b><div class="small muted">${esc(t("prize_" + p.id + "_p"))}. ${t("tickets", { n: p.my_tickets, all: p.all_tickets })}</div></div>
      <button class="btn gold" data-p="${p.id}" ${ME.user.tokens < p.cost ? "disabled" : ""}>${statIcon("coin")} ${p.cost}</button></div>`).join("")}
    <p class="small muted">${t("prizes_note")}</p>`;
  $$("[data-p]").forEach((b) => (b.onclick = async () => {
    try { await api(`/api/prizes/${uid}/${b.dataset.p}`, {}); toast(t("ticket_ok")); await loadMe(); viewPrizes(); }
    catch (e) { toast(e.message); }
  }));
}

// ======================= ПРОФИЛЬ =======================
async function viewMe() {
  if (!(await loadMe())) return; // сессия кончилась — уже показан экран входа
  const u = ME.user;
  const [books, catalog] = await Promise.all([api(`/api/books?uid=${uid}`), api("/api/catalog")]);
  const bt = (id) => books.find((b) => b.id === id) || { id, title: id, author: "" };
  app.innerHTML = `<h1>${esc(u.nick)}</h1>${u.demo ? `<p class="pill demo-pill">${t("demo_note")}</p>` : ""}<p class="muted">${u.group ? `${esc(u.group.name)}, ${esc(u.group.school || "")}` : t("fam_rel_" + (u.relation || "other"))}</p>
    ${tulparCard(ME.tulpar)}
    <div class="card"><h3>${t("badges")}</h3><div class="badges">${ME.achievements.map((a) => { const [nm, ds] = tBadge(a.code);
      return `<div class="bd ${a.got ? "" : "off"}">${medal(a.code, a.got, 58)}<b>${esc(nm)}</b><span>${esc(ds)}</span></div>`; }).join("")}</div></div>
    <div class="card"><h3>${t("shelf")}</h3>${ME.shelf.map((s) => { const b = bt(s.book_id);
      return `<a class="rec" href="#/book/${b.id}">${bookCover(b.id, b.title, b.author, "sm")}<div class="grow"><b>${esc(b.title)}</b>
        <div class="small muted">${t("shelf_row", { n: s.passed })}${s.mode === "paper" ? ", " + t("shelf_paper") : ""}</div></div></a>`; }).join("") || `<p class="muted">${t("shelf_empty")}</p>`}
      <p class="small muted">${t("best_streak", { n: u.best_streak })}</p></div>
    <div class="card"><h3>${t("settings")}</h3>
      <div class="set-row"><span>${t("language")}</span><div class="seg" id="lang"><button data-l="ru">Русский</button><button data-l="kk">Қазақша</button></div></div>
      <div class="set-row"><span>${t("theme")}</span>${themeSeg()}</div>
      <div class="set-row"><span>${t("tour_t")}</span><button class="btn ghost sm" id="tourAgain">${t("tour_again")}</button></div></div>
    <div class="row wrap"><a class="btn gold grow" href="#/family">👨‍👩‍👧 ${t("fam_my")}</a>
      ${u.role === "parent" ? "" : `<a class="btn ghost grow" href="#/battle">${icon("swords", 18)} ${t("battle")}</a>`}${u.role === "teacher" ? `<a class="btn ghost grow" href="#/teacher">${icon("teach", 18)} ${t("teacher")}</a>` : ""}</div>
    <details class="card credits"><summary>${t("credits")}</summary><p class="small muted">${t("credits_note")}</p>
      ${catalog.filter((b) => COVER_IMG[b.id]).map((b) => `<div class="rec">${bookCover(b.id, b.title, b.author, "sm")}<div class="grow"><b>${esc(b.title)}</b>
        <div class="small">${esc(LANG === "kk" ? COVER_IMG[b.id].credit_kk : COVER_IMG[b.id].credit)}</div>
        <a class="small" href="${COVER_IMG[b.id].src}" target="_blank" rel="noopener">${t("credits_src")}: Wikimedia Commons</a></div></div>`).join("")}</details>
    <p style="text-align:center;margin-top:16px"><button class="btn ghost" id="out">${t("logout")}</button></p>`;
  bindLang(viewMe);
  $("#tourAgain").onclick = () => { localStorage.removeItem("tour_done"); location.hash = "#/home"; };
  bindTheme(viewMe);
  $("#out").onclick = () => { signOut(); location.hash = "#/"; router(); };
}

// ======================= БИТВА: ВЕДУЩИЙ (проектор) =======================
async function viewBattleHost(code) {
  if (!code) {
    const books = await api(`/api/books?uid=${uid}`);
    const b = books.find((x) => x.id === BOOK);
    app.innerHTML = `${backLink("#/league", t("back"))}<h1>${t("battle")}</h1><p class="muted">${t("battle_sub")}</p>
      <div class="card"><label class="lbl" style="margin-top:0" for="bch">${t("chapter")}</label>
      <select id="bch">${b.chapters.filter((c) => c.has_pack).map((c) => `<option value="${c.n}">${esc(c.title)}</option>`).join("")}</select>
      <button class="btn gold block" id="bgo" style="margin-top:12px">${t("start_battle")}</button></div>`;
    $("#bgo").onclick = async () => {
      const r = await api("/api/battle", { book_id: BOOK, n: Number($("#bch").value), port: Number(location.port) || 80 });
      sessionStorage.setItem("qr:" + r.code, JSON.stringify(r));
      location.hash = `#/battle/${r.code}`;
    };
    return;
  }
  const info = JSON.parse(sessionStorage.getItem("qr:" + code) || "{}");
  document.body.classList.add("stage");
  const draw = async () => {
    const s = await api(`/api/battle/${code}`);
    if (s.state === "lobby") {
      app.innerHTML = `<div class="card dark" style="text-align:center"><h1>${esc(s.book)}, ${t("ch_label", { n: s.chapter })}</h1>
        <p class="muted">${t("scan")}</p><div class="qr">${info.qr || ""}</div>
        <p class="small" style="word-break:break-all">${esc(info.url || "")}</p><div class="big-code">${code}</div>
        <h3 style="margin-top:14px">${t("players", { n: s.players.length })}</h3><div class="players">${s.players.map((p) => `<span>${esc(p.nick)}</span>`).join("")}</div>
        <button class="btn gold block" id="bnext" style="margin-top:16px" ${s.players.length ? "" : "disabled"}>${t("go")}</button></div>`;
    } else if (s.state === "final") {
      clearInterval(poll);
      app.innerHTML = `<div class="card dark" style="text-align:center"><h1>🏆 ${t("final")}</h1>
        <ol class="podium">${s.players.slice(0, 5).map((p, i) => `<li>${["🥇", "🥈", "🥉", "", ""][i]} ${esc(p.nick)}: ${p.score}</li>`).join("")}</ol>
        <a class="btn gold" href="#/league">${t("done")}</a></div>`;
      confetti();
    } else {
      const q = s.question;
      app.innerHTML = `<div class="card dark"><div class="row"><span class="muted grow">${t("q_of", { i: s.q_index + 1, n: s.total })}, ${t("answered_n", { a: s.answered, m: s.players.length })}</span>
        <span class="countdown">${s.state === "question" ? q.left : "✓"}</span></div>
        <p class="bq">${esc(q.q)}</p>
        <div class="bopts">${q.options.map((o, i) => `<div class="opt ${s.state === "reveal" ? (i === q.answer ? "right" : "dim") : ""}">${esc(o)}</div>`).join("")}</div>
        ${s.state === "reveal" ? `<div class="players" style="margin-top:14px">${s.players.slice(0, 5).map((p) => `<span>${esc(p.nick)}: ${p.score}</span>`).join("")}</div>
        <button class="btn gold block" id="bnext" style="margin-top:14px">${s.q_index + 1 < s.total ? t("next_q") : t("show_results")}</button>` : ""}</div>`;
    }
    const nb = $("#bnext");
    if (nb) nb.onclick = async () => { await api(`/api/battle/${code}/next`, {}); draw(); };
  };
  await draw();
  poll = setInterval(draw, 1000);
}

// ======================= БИТВА: ИГРОК (телефон) =======================
async function viewJoin(code) {
  $("#top").hidden = $("#tabs").hidden = true;
  let nick = sessionStorage.getItem("bnick:" + code);
  if (!nick) {
    app.innerHTML = `<div class="card" style="margin-top:30px;text-align:center"><div style="font-size:56px">⚔️</div><h1>${t("battle")} #${esc(code)}</h1>
      <input type="text" id="bn" maxlength="20" placeholder="${t("nick")}" value="${esc(ME?.user.nick || "")}">
      <button class="btn gold block" id="bj" style="margin-top:12px">${t("join")}</button><p class="err" id="err"></p></div>`;
    $("#bj").onclick = async () => {
      try { await api(`/api/battle/${code}/join`, { nick: $("#bn").value.trim() }); sessionStorage.setItem("bnick:" + code, $("#bn").value.trim()); viewJoin(code); }
      catch (e) { $("#err").textContent = e.message; }
    };
    return;
  }
  let lastKey = "";
  const draw = async () => {
    const s = await api(`/api/battle/${code}?nick=${encodeURIComponent(nick)}`);
    const me = s.players.find((p) => p.nick === nick);
    const key = `${s.state}:${s.q_index}:${s.my_answer ?? ""}`;
    if (key === lastKey) { const tm = $("#bleft"); if (tm && s.question) tm.textContent = s.question.left; return; }
    lastKey = key;
    if (s.state === "lobby") app.innerHTML = `<div class="card" style="text-align:center;margin-top:30px"><h2>👋 ${esc(nick)}</h2><p>${t("waiting")}</p><p class="muted">${t("players", { n: s.players.length })}</p></div>`;
    else if (s.state === "final") {
      clearInterval(poll);
      const place = s.players.findIndex((p) => p.nick === nick) + 1;
      app.innerHTML = `<div class="card" style="text-align:center;margin-top:30px"><div style="font-size:60px">${["🥇", "🥈", "🥉"][place - 1] || "🎉"}</div>
        <h1>${t("place", { n: place })}</h1><p>${t("score", { n: me?.score || 0 })}</p><a class="btn gold" href="#/home">${t("open_app")}</a></div>`;
      if (place === 1) confetti();
    } else if ((s.my_answer !== undefined && s.my_answer !== null) || s.state === "reveal") {
      const q = s.question;
      const res = s.state === "reveal" ? (s.my_answer === q.answer ? "✅ " + t("right") : "❌ " + t("wrong")) : "⏳ " + t("answered");
      app.innerHTML = `<div class="card" style="text-align:center;margin-top:30px"><h1>${res}</h1><p>${t("score", { n: me?.score || 0 })}</p></div>`;
    } else {
      const q = s.question;
      app.innerHTML = `<p class="muted" style="margin-top:12px">${t("q_of", { i: s.q_index + 1, n: s.total })}, ⏱ <span id="bleft">${q.left}</span></p><h2>${esc(q.q)}</h2>
        <div class="bopts">${q.options.map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join("")}</div>`;
      $$(".bopts .opt").forEach((b) => (b.onclick = async () => {
        try { await api(`/api/battle/${code}/answer`, { nick, choice: Number(b.dataset.i) }); } catch (e) { toast(e.message); }
        draw();
      }));
    }
  };
  await draw();
  poll = setInterval(draw, 1000);
}

// ======================= КАБИНЕТ УЧИТЕЛЯ =======================
async function viewTeacher() {
  if (!(await loadMe())) return; // сессия кончилась — уже показан экран входа
  if (ME.user.role !== "teacher") { location.hash = "#/me"; return; } // кабинет только для учителя
  const gid = ME.user.group_id || 1;
  const [d, books] = await Promise.all([api(`/api/teacher/${gid}?uid=${uid}`), api(`/api/books`)]);
  app.innerHTML = `<h1>${t("teacher")}: ${esc(d.group.name)}</h1>
    ${d.league ? `<p class="muted">${t("t_place", { p: d.league.place, s: d.league.share, r: d.league.raid.pct })}</p>` : ""}
    <div class="card"><h3>${t("students")}</h3><div class="tscroll"><table class="t"><tr><th>${t("t_nick")}</th><th>${t("t_ch")}</th><th>${t("t_trust")}</th><th>${statIcon("flame")}</th><th>${statIcon("coin")}</th></tr>
      ${d.students.map((s) => `<tr><td>${esc(s.nick)}</td><td>${s.passed}</td><td>${s.avg_trust ?? "—"}</td><td>${s.streak}</td><td>${s.tokens}</td></tr>`).join("")}</table></div></div>
    <div class="card"><h3>${t("t_recent")}</h3>${d.attempts.length ? `<div class="tscroll"><table class="t"><tr><th>${t("t_student")}</th><th>${t("t_ch")}</th><th>${t("trust")}</th><th>${t("t_note")}</th></tr>
      ${d.attempts.map((a) => `<tr><td>${esc(a.nick)}</td><td>${a.chapter_n}</td><td>${a.trust}</td><td>${a.flag ? `<span class="flag">${esc(flagText(a.flag))}</span>` : esc(a.open || "")}</td></tr>`).join("")}</table></div>` : `<p class="muted">${t("none_yet")}</p>`}</div>
    <div class="card"><h3>${t("bank")}</h3>
      <div class="row"><select id="pb" class="grow">${books.map((b) => `<option value="${b.id}">${esc(b.title)}</option>`).join("")}</select>
      <select id="pn" style="width:120px"></select></div><div id="pv" style="margin-top:10px"></div></div>
    <div class="card"><h3>${t("add_book")}</h3><p class="small muted">${t("add_hint")}</p>
      <div class="row"><input type="text" id="nbT" placeholder="${t("b_title")}" class="grow"><input type="text" id="nbA" placeholder="${t("b_author")}" class="grow"></div>
      <div class="row" style="margin-top:8px"><select id="nbL" style="width:140px"><option value="ru">Русский</option><option value="kk">Қазақша</option></select>
      <input type="text" id="nbG" value="8" style="width:80px" aria-label="${t("b_grade")}"></div>
      <textarea id="nbX" rows="6" style="margin-top:8px" placeholder="${t("b_text")}"></textarea>
      <button class="btn block" id="nbGo" style="margin-top:8px">${t("add")}</button><p class="small" id="nbRes"></p></div>
    <div class="row"><a class="btn gold grow" href="#/battle">${icon("swords", 18)} ${t("battle")}</a><a class="btn ghost grow" href="#/me">${t("profile")}</a></div>`;
  const fillCh = () => {
    const b = books.find((x) => x.id === $("#pb").value);
    $("#pn").innerHTML = b.chapters.map((c) => `<option value="${c.n}">${t("ch_short", { n: c.n })}</option>`).join("");
    showPack();
  };
  const showPack = async () => {
    const r = await api(`/api/packs/${$("#pb").value}/${$("#pn").value}`);
    const pv = $("#pv");
    if (!r.pack) { pv.innerHTML = `<p class="muted">${t("no_pack")}</p><button class="btn" id="gen">🤖 ${t("gen")}</button>`; }
    else {
      const p = r.pack;
      pv.innerHTML = `<p class="small">${t("src", { s: esc(r.source) })}. ${r.approved ? "✅ " + t("approved") : "⏳ " + t("pending")}.
        ${r.problems.length ? `<span class="flag">${t("valid_bad", { p: esc(r.problems.join("; ")) })}</span>` : t("valid_ok")}</p>
        ${p.details.map((q) => `<div class="qrev">${esc(q.q)}<br><span class="a">✓ ${esc(q.options[q.answer])}</span> <span class="muted">(${t("para", { n: q.para })})</span></div>`).join("")}
        <div class="qrev">🕵️ ${t("fake_lbl")}: <span class="a">${esc(p.fake.quotes[p.fake.fake])}</span></div>
        <div class="qrev">✍️ ${esc(p.open.q)}<br>${p.open.key_points.map((k) => "• " + esc(k.point)).join("<br>")}</div>
        <div class="row">${r.approved ? "" : `<button class="btn" id="appr">✅ ${t("approve")}</button>`}<button class="btn ghost" id="gen">🤖 ${t("regen")}</button></div>`;
      $("#appr")?.addEventListener("click", async () => { await api(`/api/packs/${$("#pb").value}/${$("#pn").value}/approve`, { uid }); showPack(); });
    }
    $("#gen").onclick = async () => {
      $("#gen").disabled = true; $("#gen").textContent = t("gen_wait");
      try { await api(`/api/packs/${$("#pb").value}/${$("#pn").value}/generate`, { uid }); } catch (e) { toast(e.message); }
      showPack();
    };
  };
  $("#pb").onchange = fillCh;
  $("#pn").onchange = showPack;
  fillCh();
  $("#nbGo").onclick = async () => {
    try {
      const r = await api("/api/books", { uid, title: $("#nbT").value, author: $("#nbA").value, lang: $("#nbL").value, grade: Number($("#nbG").value) || 8, text: $("#nbX").value });
      $("#nbRes").textContent = t("added", { n: r.chapters.length });
      setTimeout(viewTeacher, 1200);
    } catch (e) { $("#nbRes").textContent = e.message; }
  };
}

router();
