// Кітап Сапары — интерфейс. Чистый JavaScript, без фреймворков: каждый может разобраться.
// Устройство: router() смотрит на адрес (#/home, #/read/книга/глава …) и вызывает нужный экран.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const app = $("#app");
const BOOK = "kapitanskaya-dochka";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let uid = Number(localStorage.getItem("uid")) || null;
let ME = null; // профиль текущего ученика
let poll = null; // таймер опроса (битва)

const BADGE_ICONS = { first: "📗", streak3: "🔥", streak7: "☄️", sharp: "🦅", fakehunter: "🕵️", prophet: "🔮",
  voice: "🎤", paper: "📖", book: "🏰", battle: "⚔️", tulpar: "🪽" };
const TULPAR_EMOJI = ["🐴", "🐴", "🐎", "🐎", "🐎", "🐎"];
const INTERESTS = ["приключения", "история", "любовь", "фантастика", "детектив", "юмор", "природа", "дружба", "философия", "война"];
const EMOTIONS = ["😱", "🔥", "🤔", "😂", "❤️", "😢"];

async function api(path, body, method) {
  const opts = body !== undefined ? { method: method || "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {};
  const r = await fetch(path, opts);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.detail?.[0]?.msg || data.detail || `Ошибка ${r.status}`);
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
  const colors = ["#f2b33d", "#139aab", "#f0604d", "#34317a", "#1e9e6a"];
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
function applyI18n() {
  $$("[data-t]").forEach((el) => (el.textContent = t(el.dataset.t)));
  document.documentElement.lang = LANG;
}

async function loadMe() {
  if (!uid) return null;
  try { ME = await api(`/api/me/${uid}`); }
  catch { localStorage.removeItem("uid"); uid = null; ME = null; return null; }
  const u = ME.user;
  for (const [id, v] of [["sStreak", u.streak], ["sTokens", u.tokens], ["sPoints", u.points]]) {
    const el = $("#" + id);
    if (el.textContent !== String(v) && el.textContent !== "0") el.parentElement.classList.add("bump");
    el.textContent = v;
    setTimeout(() => el.parentElement.classList.remove("bump"), 700);
  }
  return ME;
}

// ======================= РОУТЕР =======================
const routes = {
  home: viewHome, book: viewBook, read: viewRead, check: viewCheck, league: viewLeague, prizes: viewPrizes,
  me: viewMe, battle: viewBattleHost, join: viewJoin, teacher: viewTeacher,
};
async function router() {
  clearInterval(poll);
  const [name, ...args] = (location.hash.replace(/^#\/?/, "") || "home").split("/");
  const open = name === "join"; // в битву можно войти без регистрации (например, жюри)
  if (!uid && !open) return viewOnboarding();
  if (uid && !ME) await loadMe();
  const chrome = !open && name !== "battle";
  $("#top").hidden = !chrome;
  $("#tabs").hidden = !chrome;
  $$(".tabs a").forEach((a) => a.classList.toggle("on", a.dataset.tab === name));
  applyI18n();
  window.scrollTo(0, 0);
  await (routes[name] || viewHome)(...args.map(decodeURIComponent));
}
window.addEventListener("hashchange", router);

// ======================= ОНБОРДИНГ =======================
async function viewOnboarding() {
  $("#top").hidden = $("#tabs").hidden = true;
  const groups = await api("/api/groups");
  const picked = new Set();
  app.innerHTML = `
    <div class="hero-on"><div class="horse">🐎</div>
      <h1>Кітап <b>Сапары</b></h1>
      <p class="muted">${t("on_sub")}</p>
      <div class="seg" id="lang"><button data-l="ru">Рус</button><button data-l="kk">Қаз</button></div>
    </div>
    <div class="card">
      <h2>${t("on_title")}</h2>
      <label class="lbl" for="nick">${t("nick")}</label>
      <input type="text" id="nick" maxlength="24" placeholder="${t("nick_ph")}">
      <label class="lbl" for="grp">${t("klass")}</label>
      <select id="grp">${groups.map((g) => `<option value="${g.id}">${esc(g.name)} · ${esc(g.school)}</option>`).join("")}
        <option value="new">${t("new_class")}</option></select>
      <input type="text" id="newgrp" placeholder="${t("new_class_ph")}" hidden style="margin-top:8px">
      <label class="lbl">${t("interests")}</label>
      <div class="chips" id="ints">${INTERESTS.map((i) => `<button class="chip" data-i="${i}">${i}</button>`).join("")}</div>
      <label class="row small" style="margin-top:14px"><input type="checkbox" id="teach"> ${t("role_teacher")}</label>
      <p class="err" id="err"></p>
      <button class="btn gold block" id="go">${t("start")}</button>
    </div>`;
  $$("#lang button").forEach((b) => {
    b.classList.toggle("on", b.dataset.l === LANG);
    b.onclick = () => { LANG = b.dataset.l; localStorage.setItem("lang", LANG); viewOnboarding(); };
  });
  $("#grp").onchange = (e) => ($("#newgrp").hidden = e.target.value !== "new");
  $$("#ints .chip").forEach((c) => (c.onclick = () => { c.classList.toggle("on"); picked.has(c.dataset.i) ? picked.delete(c.dataset.i) : picked.add(c.dataset.i); }));
  $("#go").onclick = async () => {
    const g = $("#grp").value;
    try {
      const res = await api("/api/users", {
        nick: $("#nick").value.trim(), lang: LANG, interests: [...picked],
        role: $("#teach").checked ? "teacher" : "student",
        group_id: g === "new" ? null : Number(g), new_group: g === "new" ? $("#newgrp").value : null,
      });
      uid = res.user.id;
      localStorage.setItem("uid", uid);
      ME = null;
      location.hash = res.user.role === "teacher" ? "#/teacher" : "#/home";
      router();
    } catch (e) { $("#err").textContent = e.message; }
  };
}

// ======================= ГЛАВНАЯ =======================
function tulparCard(tp, grew) {
  const wings = tp.name === "Тұлпар" ? `<svg class="wings" viewBox="0 0 104 104"><path d="M8 50 C 2 30, 20 18, 30 34 C 24 26, 14 34, 18 44Z M96 50 C 102 30, 84 18, 74 34 C 80 26, 90 34, 86 44Z" fill="#f2b33d"/></svg>` : "";
  const left = tp.next_at !== null ? tp.next_at - tp.passed : 0;
  const pct = tp.next_at ? Math.round((100 * tp.passed) / tp.next_at) : 100;
  return `<div class="card dark tulpar-card">
    <div class="tulpar"><div class="ava ${grew ? "grew" : ""}">${TULPAR_EMOJI[tp.level]}${wings}</div>
      <div class="grow"><div class="muted small">${t("your_tulpar")}</div>
        <div class="lvl">${tp.name} <span class="small muted">· ${tp.ru}</span></div>
        ${tp.next_at !== null ? `<div class="small">${t("to_next")} «${tp.next_name}»: ${left} ${t("chapters_left")}</div>
        <div class="bar gold" style="margin-top:6px"><i style="width:${pct}%"></i></div>` : `<div class="small">${t("max_level")}</div>`}
      </div></div></div>`;
}

async function viewHome() {
  if (ME?.user.role === "teacher") { location.hash = "#/teacher"; return; }
  await loadMe();
  const [books, recs, quote] = await Promise.all([api(`/api/books?uid=${uid}`), api(`/api/recommend/${uid}`), api(`/api/quote/${uid}`)]);
  const b = books.find((x) => x.id === BOOK) || books[0];
  const cur = b.chapters.find((c) => c.status === "unlocked") || b.chapters.filter((c) => c.status === "passed").pop();
  const passed = b.chapters.filter((c) => c.status === "passed").length;
  app.innerHTML = `
    <h1>${t("hello")}, ${esc(ME.user.nick)}!</h1>
    ${tulparCard(ME.tulpar)}
    <a class="card continue" href="#/book/${b.id}">
      <div class="cover">${esc(b.title)}</div>
      <div class="grow"><div class="muted small">${esc(b.author)}</div><h3>${esc(b.title)}</h3>
        <div class="small">${cur ? `${t("continue")}: ${esc(cur.title)}` : "Начни путешествие"}</div>
        <div class="bar" style="margin-top:8px"><i style="width:${(100 * passed) / b.chapters.length}%"></i></div>
        <div class="small muted" style="margin-top:4px">${passed} ${t("of")} ${b.chapters.length}</div></div>
    </a>
    <div class="card" id="quote">
      <h3>✨ ${t("quote_day")}</h3>
      <p style="font:italic 17px/1.5 Georgia,serif">«${esc(quote.quote)}»</p>
      <p class="small muted">${esc(quote.book)} · ${t("quote_q")}</p>
      <div class="opts">${quote.options.map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join("")}</div>
      <p class="small" id="qres"></p>
    </div>
    <div class="card"><h3>📚 ${t("for_you")}</h3>
      ${recs.map((r) => `<div class="row" style="margin:10px 0;align-items:flex-start">
        <div class="cover" style="width:44px;height:60px;font-size:9px">${esc(r.title)}</div>
        <div class="grow"><b>${esc(r.title)}</b> <span class="muted small">${esc(r.author)}, ${r.grade} кл.</span>
        <div class="small">${esc(r.why)}</div>
        <div class="small muted">${r.hosted ? "✅ " + t("in_app") : "📖 " + t("paper")}</div></div></div>`).join("")}
    </div>`;
  if (quote.solved || quote.tries >= 3) quoteDone(quote.solved, quote.tries);
  $$("#quote .opt").forEach((btn) => (btn.onclick = async () => {
    const r = await api(`/api/quote/${uid}`, { choice: Number(btn.dataset.i) });
    btn.classList.add(r.ok ? "right" : "wrong");
    if (r.done) quoteDone(r.ok, r.tries, r.answer);
    else toast("Мимо! Попыток осталось: " + (3 - r.tries));
  }));
}
function quoteDone(ok, tries, answer) {
  $$("#quote .opt").forEach((b, i) => { b.disabled = true; if (i === answer) b.classList.add("right"); });
  const grid = ok ? "🟥".repeat(tries - 1) + "🟩" : "🟥🟥🟥";
  const text = `Кітап Сапары · ${t("quote_day")} ${new Date().toLocaleDateString("ru")}\n${grid}`;
  $("#qres").innerHTML = `${ok ? "Верно!" : "Не угадал — завтра новая цитата."} ${grid}
    <button class="btn ghost" id="qshare" style="min-height:36px;padding:6px 12px;margin-left:6px">${t("share")}</button>`;
  $("#qshare").onclick = () => (navigator.share ? navigator.share({ text }) : navigator.clipboard.writeText(text).then(() => toast("Скопировано — отправь в чат класса")));
}

// ======================= КАРТА КНИГИ =======================
async function viewBook(bookId = BOOK) {
  const books = await api(`/api/books?uid=${uid}`);
  const b = books.find((x) => x.id === bookId);
  const shelf = ME.shelf.find((s) => s.book_id === bookId);
  const mode = shelf?.mode || "app";
  const firstOpen = b.chapters.findIndex((c) => c.status === "unlocked");
  app.innerHTML = `
    <div class="row"><div class="cover">${esc(b.title)}</div>
      <div class="grow"><div class="muted small">${esc(b.author)} · ${b.grade} класс</div><h1>${esc(b.title)}</h1>
      <div class="seg" id="mode"><button data-m="app">${t("mode_app")}</button><button data-m="paper">${t("mode_paper")}</button></div></div></div>
    <div class="path">${b.chapters.map((c, i) => {
      const href = c.status === "locked" ? "" : `href="#/read/${b.id}/${c.n}"`;
      return `<div class="node ${c.status}">
        ${i === firstOpen ? `<span class="horse">${TULPAR_EMOJI[ME.tulpar.level]}</span>` : ""}
        <a class="dot" ${href} aria-label="${esc(c.title)}">${c.status === "passed" ? "✓" : c.status === "locked" ? "🔒" : c.n}</a>
        <div class="meta"><b>${esc(c.title)}</b>
          ${c.status === "passed" ? `<span class="trust">${t("trust")}: ${c.trust}</span>` : c.status === "locked" ? `<span class="muted">закрыто</span>` : `<span>открыто — читай!</span>`}
        </div></div>`;
    }).join("")}</div>`;
  if (!shelf) await api(`/api/books/${bookId}/start`, { uid, mode: "app" }).then(() => { ME = null; return loadMe(); }).then(() => viewBook(bookId));
  $$("#mode button").forEach((btn) => {
    btn.classList.toggle("on", btn.dataset.m === mode);
    btn.onclick = async () => { await api(`/api/books/${bookId}/start`, { uid, mode: btn.dataset.m }); await loadMe(); viewBook(bookId); };
  });
}

// ======================= ЧИТАЛКА =======================
let readTimer = null;
async function viewRead(bookId, n) {
  n = Number(n);
  let d;
  try { d = await api(`/api/books/${bookId}/chapters/${n}?uid=${uid}`); }
  catch (e) { app.innerHTML = `<div class="card"><p class="err">${esc(e.message)}</p><a href="#/book/${bookId}">← к карте</a></div>`; return; }
  const paper = d.progress.mode === "paper";
  const key = `read:${bookId}:${n}`;
  let secs = Number(sessionStorage.getItem(key)) || d.progress.read_seconds || 0;
  let lastAct = Date.now();
  const rxByPara = {};
  d.reactions.forEach((r) => (rxByPara[r.para] = (rxByPara[r.para] || []).concat(r)));
  app.innerHTML = `
    <a href="#/book/${bookId}" class="small">← ${esc(d.book.title)}</a>
    <h1>${esc(d.chapter.title)}</h1>
    ${d.teaser ? `<div class="card teaser"><div class="lbl2">${t("teaser_lbl")}</div><p style="margin:.3em 0 0">${esc(d.teaser)}</p></div>` : ""}
    <div class="card"><label class="lbl" style="margin-top:0" for="pred">🔮 ${t("predict")}</label>
      <div class="row"><input type="text" id="pred" class="grow" maxlength="300" placeholder="${t("predict_ph")}" value="${esc(d.progress.prediction || "")}">
      <button class="btn ghost" id="psave">${t("save")}</button></div></div>
    ${paper ? `<div class="card"><h3>📖 ${t("mode_paper")}</h3><p>${t("paper_hint")}</p></div>` :
      `<p class="small muted">${t("react_hint")}</p>
       <div class="reader" id="reader">${d.chapter.paragraphs.map((p, i) => `<p data-i="${i}" id="p${i}" class="${i === 0 ? "epi" : ""}">${esc(p)}${rxHtml(rxByPara[i], d.mine[i])}</p>`).join("")}</div>`}
    <div class="readbar"><span class="timer" id="timer"></span><button class="btn gold grow" id="done">${t("read_done")}</button></div>`;
  const tick = () => {
    if (!document.hidden && Date.now() - lastAct < 90000) secs++;
    sessionStorage.setItem(key, secs);
    const el = $("#timer");
    if (el) el.textContent = `⏱ ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")} · ${d.words} слов`;
    else clearInterval(readTimer);
  };
  clearInterval(readTimer);
  readTimer = setInterval(tick, 1000);
  tick();
  ["scroll", "pointerdown", "keydown"].forEach((ev) => addEventListener(ev, () => (lastAct = Date.now()), { passive: true }));
  $("#psave").onclick = async () => { await api(`/api/books/${bookId}/chapters/${n}/prediction`, { uid, text: $("#pred").value }); toast("Предсказание сохранено 🔮"); };
  $("#done").onclick = async () => {
    if ($("#pred").value.trim()) await api(`/api/books/${bookId}/chapters/${n}/prediction`, { uid, text: $("#pred").value });
    location.hash = `#/check/${bookId}/${n}`;
  };
  if (!paper) $("#reader").onclick = (e) => { const p = e.target.closest("p[data-i]"); if (p) emoBar(p, bookId, n, d.mine); };
  const jump = sessionStorage.getItem("jump");
  if (jump) { sessionStorage.removeItem("jump"); const p = $("#p" + jump); if (p) { p.scrollIntoView({ block: "center" }); p.classList.add("flash"); } }
}
function rxHtml(list, mine) {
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
    const list = d.reactions.filter((x) => x.para === i);
    $(".rx", p)?.remove();
    p.insertAdjacentHTML("beforeend", rxHtml(list));
  }));
  setTimeout(() => addEventListener("click", function off(e) { if (!bar.contains(e.target)) { bar.remove(); removeEventListener("click", off); } }), 0);
}

// ======================= ПРОВЕРКА =======================
async function viewCheck(bookId, n) {
  n = Number(n);
  const secs = Number(sessionStorage.getItem(`read:${bookId}:${n}`)) || 0;
  let c;
  try { c = await api(`/api/books/${bookId}/chapters/${n}/check`, { uid, read_seconds: secs }); }
  catch (e) { app.innerHTML = `<div class="card"><p class="err">${esc(e.message)}</p><a href="#/book/${bookId}">← к карте</a></div>`; return; }
  const ans = { details: [], fake: null, open_answer: "", voice: false, emotion: "" };
  const total = c.details.length + 3; // детали + подделка + открытый + эмоция
  let step = 0;
  const steps = () => `<div class="steps">${Array.from({ length: total }, (_, i) => `<i class="${i <= step ? "on" : ""}"></i>`).join("")}</div>`;
  const render = () => {
    if (step < c.details.length) {
      const q = c.details[step];
      app.innerHTML = `${steps()}<p class="muted small">${t("q_details")} ${step + 1}/${c.details.length}</p><h2>${esc(q.q)}</h2>
        <div class="opts">${q.options.map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join("")}</div>`;
      $$(".opt").forEach((b) => (b.onclick = () => { ans.details[step] = Number(b.dataset.i); step++; render(); }));
    } else if (step === c.details.length) {
      app.innerHTML = `${steps()}<h2>🕵️ ${t("find_fake")}</h2><p class="muted">${t("find_fake_sub")}</p>
        <div class="opts">${c.quotes.map((o, i) => `<button class="opt quote" data-i="${i}">«${esc(o)}»</button>`).join("")}</div>`;
      $$(".opt").forEach((b) => (b.onclick = () => { ans.fake = Number(b.dataset.i); step++; render(); }));
    } else if (step === c.details.length + 1) {
      app.innerHTML = `${steps()}<h2>✍️ ${t("open_q")}</h2><p style="font-size:18px">${esc(c.open_q)}</p>
        <div class="row" style="align-items:flex-start"><textarea id="oa" rows="6" class="grow" placeholder="${t("open_ph")}">${esc(ans.open_answer)}</textarea>
        <button class="mic" id="mic" title="Ответить голосом">🎤</button></div>
        <p class="small muted" id="micst"></p>
        <button class="btn block" id="nx" style="margin-top:12px">${t("next")}</button>`;
      setupMic($("#mic"), $("#oa"), () => (ans.voice = true));
      $("#nx").onclick = () => { ans.open_answer = $("#oa").value; step++; render(); };
    } else {
      app.innerHTML = `${steps()}<h2>${t("emotion")}</h2>
        <div class="emos">${EMOTIONS.map((e) => `<button>${e}</button>`).join("")}</div>
        <button class="btn gold block" id="fin" style="margin-top:18px">${t("finish")}</button>`;
      $$(".emos button").forEach((b) => (b.onclick = () => { $$(".emos button").forEach((x) => x.classList.remove("on")); b.classList.add("on"); ans.emotion = b.textContent; }));
      $("#fin").onclick = async () => {
        $("#fin").disabled = true;
        $("#fin").textContent = "ИИ проверяет ответ…";
        try { showResult(bookId, n, await api(`/api/check/${c.check_id}`, ans), ans); }
        catch (e) { toast(e.message); $("#fin").disabled = false; }
      };
    }
  };
  render();
}

let recog = null;
function setupMic(btn, ta, onVoice) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { btn.onclick = () => toast("Голосовой ввод работает в Chrome/Edge"); return; }
  btn.onclick = () => {
    if (recog) { recog.stop(); return; }
    recog = new SR();
    recog.lang = LANG === "kk" ? "kk-KZ" : "ru-RU";
    recog.continuous = true;
    recog.interimResults = true;
    const base = ta.value ? ta.value + " " : "";
    recog.onresult = (e) => { ta.value = base + [...e.results].map((r) => r[0].transcript).join(" "); onVoice(); };
    recog.onend = () => { btn.classList.remove("rec"); $("#micst").textContent = ""; recog = null; };
    recog.onerror = (e) => toast("Микрофон: " + e.error);
    recog.start();
    btn.classList.add("rec");
    $("#micst").textContent = "Говори… нажми ещё раз, чтобы закончить";
  };
}

function gauge(v, ok) {
  const L = 2 * Math.PI * 70;
  return `<div class="gauge"><svg width="170" height="170"><circle cx="85" cy="85" r="70" fill="none" stroke="#e7e6f3" stroke-width="16"/>
    <circle id="garc" cx="85" cy="85" r="70" fill="none" stroke="${ok ? "#1e9e6a" : "#f0604d"}" stroke-width="16" stroke-linecap="round"
    stroke-dasharray="${L}" stroke-dashoffset="${L}" style="transition:stroke-dashoffset 1.2s ease"/></svg>
    <b id="gnum">0</b><small>${t("trust")}</small></div>`;
}
function animateGauge(v) {
  const L = 2 * Math.PI * 70;
  requestAnimationFrame(() => ($("#garc").style.strokeDashoffset = L * (1 - v / 100)));
  let x = 0;
  const id = setInterval(() => { x = Math.min(v, x + 3); $("#gnum").textContent = x; if (x >= v) clearInterval(id); }, 30);
}

async function showResult(bookId, n, r, ans) {
  const res = r.result;
  const p = res.parts;
  const rw = r.reward;
  const hints = res.check.details.map((d, i) => d.hint ? `<div class="hint">📍 ${t("reread")} — «${esc(d.hint.start)}» <a href="#/read/${bookId}/${n}" data-jump="${d.hint.para}">открыть</a></div>` : "").join("");
  app.innerHTML = `
    <div class="card" style="text-align:center">
      <h1>${res.passed ? "🎉 " + t("passed") : "🤔 " + t("failed")}</h1>
      ${gauge(res.trust, res.passed)}
      <div class="parts"><div><b>${p.details}/45</b>детали</div><div><b>${p.fake}/20</b>подделка</div><div><b>${p.open}/25</b>ответ</div><div><b>${p.time}/10</b>время</div></div>
      ${res.flag ? `<p class="err small" style="margin-top:10px">⚠️ ${esc(res.flag)}</p>` : ""}
      <p class="small muted" style="margin-top:10px">${res.check.fake_ok ? "🕵️ Подделка найдена!" : "🕵️ Подделку не нашёл"} ·
        ✍️ ${esc(res.check.open.feedback || "")} <span title="кто оценивал">(${res.check.open.method === "offline" ? "алгоритм" : "ИИ: " + res.check.open.method})</span></p>
    </div>
    ${hints ? `<div class="card"><h3>Хранитель книги подсказывает</h3>${hints}</div>` : ""}
    ${rw ? `<div class="card">
      <div class="rewards"><span>⭐ +${rw.points}</span><span>🪙 +${rw.tokens}</span><span>🔥 ${rw.streak}${rw.multiplier > 1 ? " ×" + rw.multiplier : ""}</span></div>
      ${r.prediction_score >= 0.5 ? `<p style="text-align:center">🔮 Твоё предсказание сбылось!</p>` : ""}
      ${rw.badges.map((b) => `<div class="badge"><i>${BADGE_ICONS[b.code]}</i><div><b>${t("new_badge")} ${esc(b.name)}</b><div class="small">${esc(b.desc)}</div></div></div>`).join("")}
      ${rw.tulpar_grew ? `<p style="text-align:center;font:600 20px var(--display)">${t("tulpar_grew")} Теперь он — ${rw.tulpar.name}!</p>` : ""}
    </div>` : ""}
    ${tulparCard(rw ? rw.tulpar : ME.tulpar, rw?.tulpar_grew)}
    ${r.next ? `<div class="card teaser"><div class="lbl2">${t("next_episode").toUpperCase()}</div><p>${esc(r.next.teaser || "")}</p>
      <a class="btn gold block" href="#/read/${bookId}/${r.next.n}">${t("go_next")}</a></div>` : ""}
    <div class="row">
      ${res.passed ? `<button class="btn ghost grow" id="story">📸 ${t("story")}</button>` : `<a class="btn block" href="#/read/${bookId}/${n}">${t("retry")}</a>`}
      <a class="btn ghost grow" href="#/book/${bookId}">🗺️ Карта</a></div>`;
  animateGauge(res.trust);
  $$("[data-jump]").forEach((a) => (a.onclick = () => sessionStorage.setItem("jump", a.dataset.jump)));
  if (res.passed) {
    confetti();
    await loadMe();
    $("#story").onclick = () => storyCard(bookId, n, res.trust, ans.emotion);
  }
}

// ======================= СТОРИС-КАРТОЧКА (как BookTok) =======================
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
  g.fillText(`${d.book.title} · ${d.chapter.title.split(".")[0]}`, 90, 1540);
  g.fillStyle = "#f2b33d"; g.font = "600 56px Bahnschrift, Arial";
  g.fillText(`Индекс доверия ${trust} · ${ME.tulpar.name} ${TULPAR_EMOJI[ME.tulpar.level]}`, 90, 1640);
  g.fillStyle = "#fff"; g.font = "44px Segoe UI, Arial"; g.fillText("А ты дочитал до этой главы?", 90, 1760);
  cv.toBlob(async (blob) => {
    const file = new File([blob], "kitap-sapary.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) navigator.share({ files: [file] });
    else { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); toast("Картинка сохранена — выложи в сторис"); }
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
  await loadMe();
  const rows = await api("/api/league");
  const my = rows.find((r) => r.id === ME.user.group_id);
  const w = ME.week;
  app.innerHTML = `
    <h1>🏆 ${t("league_title")}</h1><p class="muted">${t("league_sub")}</p>
    ${my ? `<div class="card dark"><h3>⚔️ ${t("raid")}: ${esc(my.name)}</h3><p class="muted small">${t("raid_sub")}: ${my.raid.goal} глав всем классом</p>
      <div class="bar gold"><i style="width:${my.raid.pct}%"></i></div><p class="small" style="margin:6px 0 0">${my.raid.done} / ${my.raid.goal} · ${my.raid.pct}%</p></div>` : ""}
    <div class="card">${rows.map((r) => `<div class="lg ${r.id === ME.user.group_id ? "mine" : ""}">
      <span class="place">${r.place}</span>
      <div class="grow"><b>${esc(r.name)}</b><div class="small muted">${esc(r.school)} · ${r.active}/${r.members} читали · ${r.chapters} глав</div>
        <div class="bar" style="margin-top:6px"><i style="width:${r.share}%"></i></div></div>
      <span class="pct">${r.share}%</span></div>`).join("")}</div>
    <div class="card"><h3>📈 ${t("you_week")}: ${w.this} гл.</h3>
      <p class="small muted">${t("vs_last")}: ${w.last} гл. ${w.this > w.last ? "— ты обгоняешь себя прошлого! 💪" : w.this === w.last ? "— держишь темп" : "— догоняй себя!"}</p></div>
    <a class="btn block" href="#/battle">⚔️ ${t("battle")}</a>`;
}

// ======================= ПРИЗЫ =======================
const PRIZE_ICONS = { book: "📚", cinema: "🎬", meet: "✍️", merch: "🧥" };
async function viewPrizes() {
  await loadMe();
  const list = await api(`/api/prizes/${uid}`);
  app.innerHTML = `<h1>🎁 ${t("prizes_title")}</h1><p class="muted">${t("prizes_sub")}</p>
    <div class="card dark" style="text-align:center"><div style="font:600 46px var(--display)">🪙 ${ME.user.tokens}</div><div class="muted">жетонов</div></div>
    ${list.map((p) => `<div class="card prize"><span class="pic">${PRIZE_ICONS[p.id] || "🎁"}</span>
      <div class="grow"><b>${esc(p.title)}</b><div class="small muted">${esc(p.partner)} · ${t("tickets")}: ${p.my_tickets} · всего в розыгрыше: ${p.all_tickets}</div></div>
      <button class="btn gold" data-p="${p.id}" ${ME.user.tokens < p.cost ? "disabled" : ""}>🪙 ${p.cost}</button></div>`).join("")}
    <p class="small muted">Розыгрыш бесплатный: билеты нельзя купить за деньги, только заработать чтением. Призы предоставляют партнёры.</p>`;
  $$("[data-p]").forEach((b) => (b.onclick = async () => {
    try { await api(`/api/prizes/${uid}/${b.dataset.p}`, {}); toast("🎟️ Билет получен! Удачи в розыгрыше"); await loadMe(); viewPrizes(); }
    catch (e) { toast(e.message); }
  }));
}

// ======================= ПРОФИЛЬ =======================
async function viewMe() {
  await loadMe();
  const u = ME.user;
  app.innerHTML = `<h1>${esc(u.nick)}</h1><p class="muted">${esc(u.group?.name || "")} · ${esc(u.group?.school || "")}</p>
    ${tulparCard(ME.tulpar)}
    <div class="card"><h3>${t("badges")}</h3><div class="badges">${ME.achievements.map((a) =>
      `<div class="bd ${a.got ? "" : "off"}"><i>${BADGE_ICONS[a.code]}</i><b>${esc(a.name)}</b>${esc(a.desc)}</div>`).join("")}</div></div>
    <div class="card"><h3>${t("shelf")}</h3>${ME.shelf.map((s) => `<p>📗 ${esc(s.book_id === BOOK ? "Капитанская дочка" : s.book_id)} — пройдено глав: ${s.passed} ${s.mode === "paper" ? "(бумажная)" : ""}</p>`).join("") || "<p class='muted'>Пока пусто</p>"}
      <p class="small muted">🔥 Лучшая серия: ${u.best_streak} дн.</p></div>
    <div class="card"><h3>${t("language")}</h3><div class="seg" id="lang"><button data-l="ru">Русский</button><button data-l="kk">Қазақша</button></div></div>
    <div class="row"><a class="btn ghost grow" href="#/battle">⚔️ ${t("battle")}</a><a class="btn ghost grow" href="#/teacher">👩‍🏫 ${t("teacher")}</a></div>
    <p style="text-align:center;margin-top:16px"><button class="btn ghost" id="out">${t("logout")}</button></p>`;
  $$("#lang button").forEach((b) => {
    b.classList.toggle("on", b.dataset.l === LANG);
    b.onclick = () => { LANG = b.dataset.l; localStorage.setItem("lang", LANG); router(); };
  });
  $("#out").onclick = () => { localStorage.removeItem("uid"); uid = null; ME = null; location.hash = "#/"; router(); };
}

// ======================= БИТВА: ВЕДУЩИЙ (проектор) =======================
async function viewBattleHost(code) {
  if (!code) {
    const books = await api(`/api/books?uid=${uid}`);
    const b = books.find((x) => x.id === BOOK);
    app.innerHTML = `<a href="#/league" class="small">← назад</a><h1>⚔️ ${t("battle")}</h1><p class="muted">${t("battle_sub")}</p>
      <div class="card"><label class="lbl" style="margin-top:0">Глава</label>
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
  document.body.style.background = "#22204f";
  const draw = async () => {
    const s = await api(`/api/battle/${code}`);
    if (s.state === "lobby") {
      app.innerHTML = `<div class="card dark" style="text-align:center"><h1>⚔️ ${esc(s.book)} · гл. ${s.chapter}</h1>
        <p class="muted">${t("scan")}</p><div class="qr">${info.qr || ""}</div>
        <p class="small" style="word-break:break-all">${esc(info.url || "")}</p><div class="big-code">${code}</div>
        <h3 style="margin-top:14px">${t("players")}: ${s.players.length}</h3><div class="players">${s.players.map((p) => `<span>${esc(p.nick)}</span>`).join("")}</div>
        <button class="btn gold block" id="bnext" style="margin-top:16px" ${s.players.length ? "" : "disabled"}>Начать!</button></div>`;
    } else if (s.state === "final") {
      clearInterval(poll);
      app.innerHTML = `<div class="card dark" style="text-align:center"><h1>🏆 ${t("final")}</h1>
        <ol class="podium">${s.players.slice(0, 5).map((p, i) => `<li>${["🥇", "🥈", "🥉", "", ""][i]} ${esc(p.nick)} — ${p.score}</li>`).join("")}</ol>
        <a class="btn gold" href="#/league" onclick="document.body.style.background=''">Готово</a></div>`;
      confetti();
    } else {
      const q = s.question;
      app.innerHTML = `<div class="card dark"><div class="row"><span class="muted grow">Вопрос ${s.q_index + 1}/${s.total} · ответили ${s.answered}/${s.players.length}</span>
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
    if (s.state === "lobby") app.innerHTML = `<div class="card" style="text-align:center;margin-top:30px"><h2>👋 ${esc(nick)}</h2><p>${t("waiting")}</p><p class="muted">${t("players")}: ${s.players.length}</p></div>`;
    else if (s.state === "final") {
      clearInterval(poll);
      const place = s.players.findIndex((p) => p.nick === nick) + 1;
      app.innerHTML = `<div class="card" style="text-align:center;margin-top:30px"><div style="font-size:60px">${["🥇", "🥈", "🥉"][place - 1] || "🎉"}</div>
        <h1>${place} место</h1><p>${me?.score || 0} очков</p><a class="btn gold" href="#/home">Кітап Сапары →</a></div>`;
      if (place === 1) confetti();
    } else if (s.my_answer !== undefined && s.my_answer !== null || s.state === "reveal") {
      const q = s.question;
      const res = s.state === "reveal" ? (s.my_answer === q.answer ? "✅ Верно!" : "❌ Мимо") : "⏳ " + t("answered");
      app.innerHTML = `<div class="card" style="text-align:center;margin-top:30px"><h1>${res}</h1><p>${me?.score || 0} очков</p></div>`;
    } else {
      const q = s.question;
      app.innerHTML = `<p class="muted" style="margin-top:12px">Вопрос ${s.q_index + 1}/${s.total} · ⏱ <span id="bleft">${q.left}</span></p><h2>${esc(q.q)}</h2>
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
  await loadMe();
  const gid = ME.user.group_id || 1;
  const [d, books] = await Promise.all([api(`/api/teacher/${gid}`), api(`/api/books`)]);
  app.innerHTML = `<h1>👩‍🏫 ${t("teacher")}: ${esc(d.group.name)}</h1>
    ${d.league ? `<p class="muted">Место в лиге: ${d.league.place} · читали на неделе: ${d.league.share}% · рейд ${d.league.raid.pct}%</p>` : ""}
    <div class="card"><h3>Ученики</h3><table class="t"><tr><th>Ник</th><th>Глав</th><th>Ср. доверие</th><th>🔥</th><th>🪙</th></tr>
      ${d.students.map((s) => `<tr><td>${esc(s.nick)}</td><td>${s.passed}</td><td>${s.avg_trust ?? "—"}</td><td>${s.streak}</td><td>${s.tokens}</td></tr>`).join("")}</table></div>
    <div class="card"><h3>Последние проверки</h3>${d.attempts.length ? `<table class="t"><tr><th>Ученик</th><th>Гл.</th><th>Доверие</th><th>Замечание</th></tr>
      ${d.attempts.map((a) => `<tr><td>${esc(a.nick)}</td><td>${a.chapter_n}</td><td>${a.trust}</td><td>${a.flag ? `<span class="flag">${esc(a.flag)}</span>` : esc(a.open || "")}</td></tr>`).join("")}</table>` : "<p class='muted'>Пока нет</p>"}</div>
    <div class="card"><h3>Банк вопросов (проверка ИИ учителем)</h3>
      <div class="row"><select id="pb" class="grow">${books.map((b) => `<option value="${b.id}">${esc(b.title)}</option>`).join("")}</select>
      <select id="pn" style="width:110px"></select></div><div id="pv" style="margin-top:10px"></div></div>
    <div class="card"><h3>➕ Добавить книгу</h3><p class="small muted">Вставьте текст. Главы определяются по заголовкам «Глава …», «… сөз», «I.»</p>
      <div class="row"><input type="text" id="nbT" placeholder="Название" class="grow"><input type="text" id="nbA" placeholder="Автор" class="grow"></div>
      <div class="row" style="margin-top:8px"><select id="nbL" style="width:140px"><option value="ru">Русский</option><option value="kk">Қазақша</option></select>
      <input type="text" id="nbG" value="8" style="width:80px" aria-label="Класс"></div>
      <textarea id="nbX" rows="6" style="margin-top:8px" placeholder="Текст книги…"></textarea>
      <button class="btn block" id="nbGo" style="margin-top:8px">Добавить</button><p class="small" id="nbRes"></p></div>
    <div class="row"><a class="btn gold grow" href="#/battle">⚔️ ${t("battle")}</a><a class="btn ghost grow" href="#/me">${t("me_title")}</a></div>`;
  const fillCh = () => {
    const b = books.find((x) => x.id === $("#pb").value);
    $("#pn").innerHTML = b.chapters.map((c) => `<option value="${c.n}">гл. ${c.n}</option>`).join("");
    showPack();
  };
  const showPack = async () => {
    const r = await api(`/api/packs/${$("#pb").value}/${$("#pn").value}`);
    const pv = $("#pv");
    if (!r.pack) { pv.innerHTML = `<p class="muted">Вопросов ещё нет.</p><button class="btn" id="gen">🤖 Сгенерировать ИИ</button>`; }
    else {
      const p = r.pack;
      pv.innerHTML = `<p class="small">Источник: ${esc(r.source)} · ${r.approved ? "✅ одобрено" : "⏳ ждёт проверки"} ·
        ${r.problems.length ? `<span class="flag">валидатор: ${esc(r.problems.join("; "))}</span>` : "валидатор: ошибок нет"}</p>
        ${p.details.map((q) => `<div class="qrev">${esc(q.q)}<br><span class="a">✓ ${esc(q.options[q.answer])}</span> <span class="muted">(абзац ${q.para})</span></div>`).join("")}
        <div class="qrev">🕵️ Подделка: <span class="a">${esc(p.fake.quotes[p.fake.fake])}</span></div>
        <div class="qrev">✍️ ${esc(p.open.q)}<br>${p.open.key_points.map((k) => "• " + esc(k.point)).join("<br>")}</div>
        <div class="row">${r.approved ? "" : `<button class="btn" id="appr">✅ Одобрить</button>`}<button class="btn ghost" id="gen">🤖 Перегенерировать</button></div>`;
      $("#appr")?.addEventListener("click", async () => { await api(`/api/packs/${$("#pb").value}/${$("#pn").value}/approve`, {}); showPack(); });
    }
    $("#gen").onclick = async () => {
      $("#gen").disabled = true; $("#gen").textContent = "ИИ читает главу…";
      try { await api(`/api/packs/${$("#pb").value}/${$("#pn").value}/generate`, {}); } catch (e) { toast(e.message); }
      showPack();
    };
  };
  $("#pb").onchange = fillCh;
  $("#pn").onchange = showPack;
  fillCh();
  $("#nbGo").onclick = async () => {
    try {
      const r = await api("/api/books", { title: $("#nbT").value, author: $("#nbA").value, lang: $("#nbL").value, grade: Number($("#nbG").value) || 8, text: $("#nbX").value });
      $("#nbRes").textContent = `Добавлено: ${r.chapters.length} глав(ы). Теперь сгенерируйте вопросы.`;
      setTimeout(viewTeacher, 1200);
    } catch (e) { $("#nbRes").textContent = e.message; }
  };
}

router();
