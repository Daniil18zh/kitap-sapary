// «Семья» — читаем вместе с родными. Экраны: страница семьи (#/family), вход родственника по коду (#/fam/КОД),
// карточка семьи на главной, записки семьи в читалке и бонус «Читаем вместе» после проверки.
// Сервер — app/family.py. Подключается до app.js; общие помощники ($, api, t, esc …) берутся из app.js.

const REL_EMOJI = { mom: "👩", dad: "👨", grandma: "👵", grandpa: "👴", sister: "👧", brother: "👦", child: "🧒", other: "🙂" };
const REL_LIST = ["mom", "dad", "grandma", "grandpa", "sister", "brother", "other"];
const FAM_COLORS = ["#12808e", "#b8412f", "#c98a12", "#1e9e6a", "#6b4fbf", "#d0577f"];
const NOTE_EMOJI = ["❤️", "😂", "🤔", "🔥", "😢", "👏"];
const famLink = (code) => `${location.origin}/#/fam/${code}`;
const relEmoji = (r) => REL_EMOJI[r] || REL_EMOJI.other;

// аватарка: эмодзи роли в цветном кружке
const famAva = (m, i, size = "") => `<span class="fava ${size}" style="--c:${FAM_COLORS[i % FAM_COLORS.length]}" title="${esc(m.nick)}">${relEmoji(m.relation)}</span>`;

// дорога глав: кто на какой главе, золотом — главы, прочитанные вместе
function famTrack(fd) {
  const total = fd.book.total;
  const together = new Set(fd.together);
  const at = {};
  fd.members.forEach((m, i) => (at[m.at] = (at[m.at] || []).concat(famAva(m, i, "sm"))));
  return `<div class="ftrack" style="--n:${total}">${Array.from({ length: total }, (_, k) => k + 1).map((n) =>
    `<div class="fstop ${together.has(n) ? "tog" : ""}"><div class="fwho">${(at[n] || []).join("")}</div><i>${n}</i></div>`).join("")}</div>`;
}

// карточка на главной
function famCard(fd) {
  if (!fd?.family) {
    return `<a class="card fam-card fam-invite" href="#/family"><span class="fam-emo">👨‍👩‍👧</span>
      <div class="grow"><h3>${t("fam_invite_t")}</h3><p class="small muted">${t("fam_invite")}</p></div>
      <span class="btn">${t("fam_open")}</span></a>`;
  }
  return `<a class="card fam-card" href="#/family">
    <div class="fam-head"><h3>${esc(fd.family.name)}</h3><span class="favas">${fd.members.map((m, i) => famAva(m, i)).join("")}</span></div>
    <p class="small muted">${t("fam_book", { book: esc(fd.book.title) })}</p>
    ${famTrack(fd)}
    <div class="h-prog"><span>${t("fam_week", { d: fd.week.done, g: fd.week.goal })}</span><div class="bar gold"><i style="width:${fd.week.pct}%"></i></div></div>
    ${fd.talk.q ? `<p class="fam-talk"><b>${t("fam_talk_t")}</b> ${esc(fd.talk.q)}</p>` : ""}</a>`;
}

// ======================= СТРАНИЦА СЕМЬИ =======================
async function viewFamily() {
  if (!(await loadMe())) return; // сессия кончилась — уже показан экран входа
  const fd = await api(`/api/family/${uid}`);
  if (!fd.family) return famEmpty();
  const meIdx = fd.members.findIndex((m) => m.me);
  const mine = fd.members[meIdx] || fd.members[0];
  const books = await api(`/api/books`);
  const chOpts = fd.book.chapters.filter((c) => c.n <= Math.max(mine.at, 1))
    .map((c) => `<option value="${c.n}" ${c.n === mine.at ? "selected" : ""}>${esc(c.title)}</option>`).join("");
  app.innerHTML = `
    <div class="fam-top"><div><h1>${esc(fd.family.name)}</h1>
      <p class="muted">${t("fam_book", { book: esc(fd.book.title) })}</p></div>
      <div class="fam-code"><span class="small muted">${t("fam_code")}</span><b>${esc(fd.family.code)}</b></div></div>

    ${famSwitcher(fd)}
    ${isAdult() ? fd.members.filter((m) => m.kid).map((m) => kidPanel(fd, m)).join("") : kidQuestsCard(fd)}

    <div class="card"><h3>${t("fam_where")}</h3>
      ${famTrack(fd)}
      <div class="fmembers">${fd.members.map((m, i) => `<div class="fmem">${famAva(m, i)}
        <div class="grow"><b>${esc(m.nick)}${m.me ? ` <span class="pill">${t("fam_you")}</span>` : ""}</b>
        <div class="small muted">${t("fam_rel_" + (m.relation || "other"))}, ${t("fam_on_ch", { n: m.at })}</div></div>
        <div class="fmem-n"><b>${m.passed}</b><span class="small muted">${t("fam_chapters")}</span></div></div>`).join("")}</div>
      <div class="h-prog" style="margin-top:14px"><span>${t("fam_week", { d: fd.week.done, g: fd.week.goal })}</span><div class="bar gold"><i style="width:${fd.week.pct}%"></i></div></div>
      ${fd.together.length ? `<p class="small" style="margin-top:10px">🤝 ${t("fam_together", { list: fd.together.join(", ") })}</p>` : `<p class="small muted" style="margin-top:10px">${t("fam_together_none")}</p>`}
    </div>

    ${fd.talk.q ? `<div class="card talk-card"><div class="lbl2">${t("fam_talk_t")}</div>
      <p class="talk-q">${esc(fd.talk.q)}</p><p class="small muted">${t("fam_talk_note", { n: fd.talk.n })}</p></div>` : ""}

    <div class="card"><h3>${t("fam_notes")}</h3>
      <div class="note-form">
        <select id="nCh" aria-label="${t("fam_note_ch")}">${chOpts}</select>
        <div class="emos sm" id="nEmo">${NOTE_EMOJI.map((e) => `<button type="button">${e}</button>`).join("")}</div>
        <div class="row"><input type="text" id="nTx" class="grow" maxlength="280" placeholder="${t("fam_note_ph")}">
        <button class="btn" id="nGo">${t("fam_note_send")}</button></div></div>
      <div class="notes">${fd.notes.map((x) => { const i = fd.members.findIndex((m) => m.id === x.uid);
        return `<div class="note">${famAva(x, Math.max(i, 0))}<div class="grow"><div class="small muted">${esc(x.nick)}, ${t("ch_short", { n: x.chapter_n })}</div>
        <p>${x.emoji ? x.emoji + " " : ""}${esc(x.text)}</p></div></div>`; }).join("") || `<p class="muted small">${t("fam_notes_none")}</p>`}</div>
    </div>

    <div class="card"><h3>${t("fam_invite_more")}</h3>
      <p class="small muted">${t("fam_invite_how", { code: esc(fd.family.code) })}</p>
      <div class="row wrap">
        <button class="btn" id="fShare">${icon("share", 18)} ${t("fam_share")}</button>
        <a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(t("fam_share_text", { code: fd.family.code, link: famLink(fd.family.code) }))}">WhatsApp</a>
        <button class="btn ghost" id="fCopy">${t("fam_copy")}</button></div></div>

    <div class="card"><h3>${t("fam_book_pick")}</h3>
      <div class="row"><select id="fBook" class="grow">${books.map((b) => `<option value="${b.id}" ${b.id === fd.book.id ? "selected" : ""}>${esc(b.title)}</option>`).join("")}</select>
      <button class="btn ghost" id="fBookGo">${t("save")}</button></div></div>

    <p style="text-align:center"><button class="btn ghost" id="fLeave">${t("fam_leave")}</button>
      ${fd.demo ? `<button class="btn ghost" id="fReset">↺ ${t("demo_reset")}</button>` : ""}</p>`;
  bindSwitcher(fd);
  bindQuests(fd, viewFamily);
  if ($("#fReset")) $("#fReset").onclick = async () => {
    if (!confirm(t("demo_reset_q"))) return;
    await api("/api/demo-reset", {});
    signIn(await api("/api/demo/parent", {}), "#/family");
  };

  let emo = "";
  $$("#nEmo button").forEach((b) => (b.onclick = () => { $$("#nEmo button").forEach((x) => x.classList.remove("on")); b.classList.add("on"); emo = b.textContent; }));
  $("#nGo").onclick = async () => {
    try { await api(`/api/family/${uid}/notes`, { chapter_n: Number($("#nCh").value), text: $("#nTx").value, emoji: emo }); toast(t("fam_note_ok")); viewFamily(); }
    catch (e) { toast(e.message); }
  };
  const text = t("fam_share_text", { code: fd.family.code, link: famLink(fd.family.code) });
  $("#fCopy").onclick = async () => { try { await navigator.clipboard.writeText(text); toast(t("fam_copied")); } catch { prompt(t("fam_copy"), text); } };
  $("#fShare").onclick = async () => {
    if (navigator.share) { try { await navigator.share({ title: "Кітап Сапары", text }); } catch {} }
    else $("#fCopy").click();
  };
  $("#fBookGo").onclick = async () => { await api(`/api/family/${uid}/book`, { book_id: $("#fBook").value }); toast(t("fam_book_ok")); viewFamily(); };
  $("#fLeave").onclick = async () => { if (confirm(t("fam_leave_q"))) { await api(`/api/family/${uid}/leave`, {}); viewFamily(); } };
}

// семьи ещё нет: создать или войти по коду
function famEmpty() {
  app.innerHTML = `<div class="card fam-hero"><span class="fam-emo big">👨‍👩‍👧</span><h1>${t("fam_title")}</h1>
      <p>${t("fam_pitch")}</p>
      <ul class="fam-list"><li>📍 ${t("fam_p1")}</li><li>🍽 ${t("fam_p2")}</li><li>✉️ ${t("fam_p3")}</li><li>🤝 ${t("fam_p4")}</li></ul>
      <button class="btn gold block" id="fNew">${t("fam_create")}</button></div>
    <div class="card"><h3>${t("fam_have_code")}</h3>
      <div class="row"><input type="text" id="fCode" class="grow code-in" maxlength="7" placeholder="ABC-123" autocomplete="off">
      <button class="btn" id="fJoin">${t("fam_join")}</button></div><p class="err" id="err"></p></div>`;
  $("#fNew").onclick = async () => { await api(`/api/family/${uid}/create`, {}); viewFamily(); };
  $("#fJoin").onclick = async () => {
    try { await api(`/api/family/${uid}/join`, { code: $("#fCode").value }); viewFamily(); }
    catch (e) { $("#err").textContent = e.message; }
  };
}

// ======================= ВХОД РОДСТВЕННИКА ПО КОДУ (#/fam/КОД) =======================
async function viewFamJoin(code = "") {
  $("#top").hidden = $("#tabs").hidden = true;
  let fam = null;
  if (code) { try { fam = await api(`/api/family/peek/${encodeURIComponent(code)}`); } catch {} }
  app.innerHTML = `
    <div class="hero-on">${heroScene(tulparSVG(5, 110, { id: "hero" }))}
      <div class="on-switch"><div class="seg" id="lang"><button data-l="ru">Рус</button><button data-l="kk">Қаз</button></div></div>
      <h1 class="brand">Кітап Сапары</h1><p class="muted">${t("fj_sub")}</p></div>
    <div class="card">
      ${fam ? `<h2>${t("fj_into", { name: esc(fam.name) })}</h2>
        <p class="favas big">${fam.members.map((m, i) => famAva(m, i)).join("")}</p>
        <p class="small muted">${fam.members.map((m) => esc(m.nick)).join(", ")}</p>`
      : `<h2>${t("fj_title")}</h2><label class="lbl" for="fjCode">${t("fam_code")}</label>
        <input type="text" id="fjCode" class="code-in" maxlength="7" placeholder="ABC-123" value="${esc(code)}" autocomplete="off">`}
      ${ME ? `<p style="margin-top:14px">${t("fj_as", { nick: esc(ME.user.nick) })}</p>` : `
      <label class="lbl" for="fjNick">${t("fj_name")}</label>
      <input type="text" id="fjNick" maxlength="24" placeholder="${t("fj_name_ph")}">
      <label class="lbl" for="fjPin">${t("pin_new")}</label>${pinInput("fjPin", true)}
      <p class="small muted pin-hint">${t("pin_hint")}</p>
      <label class="lbl">${t("fj_who")}</label>
      <div class="chips" id="fjRel">${REL_LIST.map((r, i) => `<button class="chip ${i ? "" : "on"}" data-r="${r}">${relEmoji(r)} ${t("fam_rel_" + r)}</button>`).join("")}</div>`}
      <p class="err" id="err"></p>
      <button class="btn gold block" id="fjGo">${t("fj_go")}</button>
      <p class="small muted" style="margin-top:12px">${t("fj_privacy")}</p>
      ${ME ? `<p class="small" style="text-align:center"><a href="#/home">${t("fj_cancel")}</a></p>` : `<p class="small" style="text-align:center"><a href="#/">${t("fj_student")}</a></p>`}
    </div>`;
  bindLang(() => viewFamJoin(code));
  let rel = REL_LIST[0];
  $$("#fjRel .chip").forEach((c) => (c.onclick = () => { $$("#fjRel .chip").forEach((x) => x.classList.remove("on")); c.classList.add("on"); rel = c.dataset.r; }));
  $("#fjGo").onclick = async () => {
    try {
      if (ME) { // уже есть аккаунт (например, брат-школьник) — просто входим в семью
        await api(`/api/family/${uid}/join`, { code: fam ? fam.code : $("#fjCode").value });
        location.hash = "#/family";
        return;
      }
      if (!pwOk($("#fjPin").value)) { $("#err").textContent = t("pin_bad"); return; }
      const r = await api("/api/family/join", { code: fam ? fam.code : $("#fjCode").value, nick: $("#fjNick").value.trim(), relation: rel, lang: LANG, password: $("#fjPin").value });
      signIn(r, "#/family");
    } catch (e) { $("#err").textContent = e.message; }
  };
}

// записки семьи и вопрос в конце главы (читалка)
async function famReaderBlock(bookId, n) {
  const box = $("#famNotes");
  if (!box) return;
  const d = await api(`/api/family/${uid}/notes/${bookId}/${n}`).catch(() => null);
  if (!d?.family) return;
  box.innerHTML = `<div class="card fam-read"><h3>👨‍👩‍👧 ${t("fam_in_ch")}</h3>
    ${d.notes.map((x) => `<div class="note"><span class="fava">${relEmoji(x.relation)}</span><div class="grow"><div class="small muted">${esc(x.nick)}</div><p>${x.emoji ? x.emoji + " " : ""}${esc(x.text)}</p></div></div>`).join("") || `<p class="small muted">${t("fam_in_ch_none")}</p>`}
    ${d.talk ? `<p class="fam-talk"><b>${t("fam_talk_t")}</b> ${esc(d.talk)}</p>` : ""}
    <a class="small" href="#/family">${t("fam_write")}</a></div>`;
}

// блок на экране результата проверки
function famResult(f) {
  if (!f) return "";
  return `<div class="card fam-read">
    ${f.quest ? `<p class="fam-talk"><b>❓ ${t("q_res", { nick: esc(f.quest.nick) })}</b> ${esc(f.quest.question)}</p>
      <a class="btn gold" href="#/family">${t("q_send_ans")}</a>` : ""}
    ${f.with.length ? `<p><b>🤝 ${t("fam_res_with", { who: esc(f.with.join(", ")) })}</b> ${f.bonus ? `+${f.bonus} ${statIcon("coin")}` : ""}</p>` : `<p class="small">${t("fam_res_first")}</p>`}
    ${f.talk ? `<p class="fam-talk"><b>${t("fam_talk_t")}</b> ${esc(f.talk)}</p>` : ""}
    <a class="btn ghost" href="#/family">${t("fam_write")}</a></div>`;
}

// ======================= ПЛОТ-ТВИСТ «КІТАП ОҚИТЫН ӘУЛЕТ» =======================
// 1) «Кто сейчас с телефоном?» — переключение между членами семьи в один тап;
// 2) карточка ребёнка для взрослого: книга, глава, прогресс, тұлпар, серия, честность чтения;
// 3) семейное задание: взрослый спрашивает → ребёнок отвечает после проверки главы → «Обсудили» → награда и рост тұлпара.
// Сервер: app/family.py (switch, kid_view, ask/answer/discussed), рост тұлпара — app/game.py (tulpar).

const isAdult = () => ME?.user.role !== "student";
const famSheet = (html) => {
  let dlg = $("#sheet");
  if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "sheet"; dlg.className = "sheet"; document.body.append(dlg); }
  dlg.innerHTML = `<div class="sh"><button class="sh-x" aria-label="${t("close")}">×</button>${html}</div>`;
  $(".sh-x", dlg).onclick = () => dlg.close();
  dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); };
  dlg.showModal();
  return dlg;
};

// «Кто сейчас с телефоном?»
function famSwitcher(fd) {
  return `<div class="card fswitch"><h3>${t("sw_t")}</h3><div class="sw-row">
    ${fd.members.map((m, i) => `<button class="sw ${m.me ? "on" : ""}" data-sw="${m.id}" ${m.me ? 'aria-current="true"' : ""}>
      ${famAva(m, i)}<b>${esc(m.nick)}</b><span>${m.me ? t("fam_you") : t("fam_rel_" + (m.relation || "other"))}${m.has_pin ? " 🔒" : ""}</span></button>`).join("")}
  </div><p class="small muted">${t("sw_note")}</p></div>`;
}
function bindSwitcher(fd) {
  $$("[data-sw]").forEach((b) => (b.onclick = async () => {
    const m = fd.members.find((x) => x.id === Number(b.dataset.sw));
    if (!m || m.me) return;
    const to = m.role === "student" ? "#/home" : "#/family";
    if (!m.has_pin) return signIn(await api(`/api/family/${uid}/switch`, { to: m.id }), to);
    const dlg = famSheet(`<h2>${t("sw_pin", { nick: esc(m.nick) })}</h2>${pinInput("swPin")}<p class="err" id="swErr"></p>
      <button class="btn gold block" id="swGo">${t("sw_go")}</button>`);
    $("#swPin", dlg).focus();
    $("#swGo", dlg).onclick = async () => {
      try { const r = await api(`/api/family/${uid}/switch`, { to: m.id, password: $("#swPin", dlg).value }); dlg.close(); signIn(r, to); }
      catch (e) { $("#swErr", dlg).textContent = e.message; }
    };
  }));
}

const Q_ICON = { asked: "❓", answered: "💬", done: "✅" };

// одно задание в списке (видят все в семье; кнопки — тому, кто может действовать)
function questItem(q, fd) {
  const kidMe = q.kid_id === uid;
  const from = fd.members.findIndex((m) => m.id === q.from_id);
  let act = "";
  if (q.status === "asked" && kidMe) {
    act = q.can_answer
      ? `<div class="q-ans"><textarea id="qa${q.id}" rows="2" maxlength="1000" placeholder="${t("q_ans_ph")}"></textarea>
         <button class="btn gold" data-answer="${q.id}">${t("q_send_ans")}</button></div>`
      : `<p class="small q-wait">🔒 ${t("q_need_check", { n: q.chapter_n })} <a href="#/read/${fd.book.id}/${q.chapter_n}">${t("q_go_read")}</a></p>`;
  } else if (q.status === "asked") {
    act = `<p class="small muted">${t(q.can_answer ? "q_wait_kid" : "q_wait_read", { nick: esc(q.kid_nick), n: q.chapter_n })}</p>`;
  }
  if (q.status === "answered") {
    act = `<blockquote class="q-a">${esc(q.answer)}</blockquote>` + (kidMe
      ? `<p class="small muted">${t("q_wait_adult")}</p>`
      : `<div class="row wrap"><button class="btn gold" data-done="${q.id}">🤝 ${t("q_discussed")}</button>
         <span class="small muted">${t("q_reward_hint")}</span></div>`);
  }
  if (q.status === "done") act = `<blockquote class="q-a">${esc(q.answer)}</blockquote><p class="small q-ok">${q.reaction || "❤️"} ${t("q_done")}</p>`;
  return `<div class="quest st-${q.status}"><div class="q-head">${famAva({ nick: q.from_nick, relation: q.from_rel }, Math.max(from, 0), "sm")}
      <span class="small muted grow">${esc(q.from_nick)} → ${esc(q.kid_nick)}, ${t("ch_short", { n: q.chapter_n })}</span>
      <span class="q-st">${Q_ICON[q.status]} ${t("q_st_" + q.status)}</span></div>
    <p class="q-q">${esc(q.question)}</p>${act}</div>`;
}

// карточка ребёнка для взрослого (+ форма семейного задания)
function kidPanel(fd, m, withForm = true) {
  const k = m.kid, tp = k.tulpar;
  const left = tp.next_at !== null ? tp.next_at - tp.passed : 0;
  const mine = fd.quests.filter((q) => q.kid_id === m.id);
  const asked = new Set(mine.map((q) => q.chapter_n));
  const chs = fd.book.chapters.filter((c) => c.n <= m.at && !asked.has(c.n));
  const pick = [...chs].reverse().find((c) => m.passed_list.includes(c.n)) || chs[chs.length - 1];
  return `<section class="card kidp" data-kid="${m.id}">
    <div class="kid-top">
      <div class="kid-horse">${tulparSVG(tp.level, 120, { tight: true, id: "kid" + m.id + (withForm ? "f" : "h") })}</div>
      <div class="grow">
        <div class="small muted">${t("kid_reads", { nick: esc(m.nick) })}${k.group ? ", " + esc(k.group) : ""}</div>
        <h2 class="kid-book">${esc(fd.book.title)}</h2>
        <p class="kid-ch">${k.done ? t("book_done") : t("kid_on", { n: k.chapter.n, title: esc(k.chapter.title) })}</p>
        <div class="h-prog"><span>${t("chapters_done", { n: m.passed, total: k.total })}</span><div class="bar"><i style="width:${k.pct}%"></i></div></div>
      </div></div>
    <div class="kid-stats">
      <div><b>${esc(tp.name)}</b><span>${esc(tTulpar(tp.level))}${tp.next_at !== null ? ". " + t("to_next", { name: tp.next_name, n: left }) : ""}</span></div>
      <div><b>🔥 ${m.streak}</b><span>${t("kid_streak")}</span></div>
      <div><b>${k.trust.map((x) => x.trust).join(", ") || "—"}</b><span>${t("kid_trust")}</span></div>
      <div><b>🪶 ${tp.family}</b><span>${tp.family_to_step ? t("kid_fam_left", { n: tp.family_to_step }) : t("kid_fam_max")}</span></div>
    </div>
    ${withForm ? `<div class="q-form">
      <h3>${t("q_t", { nick: esc(m.nick) })}</h3>
      <p class="small muted">${t("q_how")}</p>
      ${pick ? `<select class="q-ch" aria-label="${t("fam_note_ch")}">${chs.map((c) => `<option value="${c.n}" ${c === pick ? "selected" : ""}>${esc(c.title)}${m.passed_list.includes(c.n) ? "" : " (" + t("q_not_yet") + ")"}</option>`).join("")}</select>
      <div class="q-sugg"></div>
      <div class="row"><input type="text" class="grow q-text" maxlength="300" placeholder="${t("q_ph")}">
        <button class="btn gold q-ask">${t("q_ask")}</button></div>` : `<p class="small muted">${t("q_all_asked")}</p>`}
    </div>
    <div class="quests">${mine.map((q) => questItem(q, fd)).join("")}</div>` : ""}
  </section>`;
}

// подсказки вопросов к выбранной главе + кнопки задания
function bindQuests(fd, rerender) {
  $$(".kidp").forEach((card) => {
    const kid = Number(card.dataset.kid), sel = $(".q-ch", card);
    if (!sel) return;
    const loadSugg = async () => {
      const s = await api(`/api/family/${uid}/suggest/${kid}/${sel.value}`).catch(() => ({ questions: [] }));
      $(".q-sugg", card).innerHTML = s.questions.map((q) => `<button type="button" class="chip">${esc(q)}</button>`).join("");
      $$(".q-sugg .chip", card).forEach((c) => (c.onclick = () => { $(".q-text", card).value = c.textContent; $(".q-text", card).focus(); }));
    };
    sel.onchange = loadSugg;
    loadSugg();
    $(".q-ask", card).onclick = async () => {
      try { await api(`/api/family/${uid}/quest`, { kid, chapter_n: Number(sel.value), question: $(".q-text", card).value.trim() }); toast(t("q_sent")); rerender(); }
      catch (e) { toast(e.message); }
    };
  });
  $$("[data-answer]").forEach((b) => (b.onclick = async () => {
    try { await api(`/api/family/${uid}/quest/${b.dataset.answer}/answer`, { answer: $("#qa" + b.dataset.answer).value.trim() }); toast(t("q_ans_ok")); rerender(); }
    catch (e) { toast(e.message); }
  }));
  $$("[data-done]").forEach((b) => (b.onclick = async () => {
    try {
      const r = await api(`/api/family/${uid}/quest/${b.dataset.done}/done`, { reaction: "❤️" });
      const q = fd.quests.find((x) => x.id === Number(b.dataset.done));
      await rerender();
      confetti();
      famSheet(`<div class="q-win"><div class="ava ${r.tulpar_grew ? "grew" : ""}">${tulparSVG(r.tulpar.level, 150, { tight: true, id: "win" })}</div>
        <h2>${r.tulpar_grew ? t("q_grew", { nick: esc(q.kid_nick), name: esc(r.tulpar.name) }) : t("q_win", { nick: esc(q.kid_nick) })}</h2>
        <div class="rewards"><span>${esc(q.kid_nick)}: ${statIcon("star")} +${r.kid.points} ${statIcon("coin")} +${r.kid.tokens}</span><span>${t("q_you")}: ${statIcon("star")} +${r.me.points}</span></div>
        <p class="small">🪶 ${r.tulpar.family_to_step ? t("kid_fam_left", { n: r.tulpar.family_to_step }) : t("kid_fam_max")}</p>
        ${r.kid.badge ? `<div class="badge">${medal("family", true, 52)}<div><b>${t("new_badge")}: ${esc(tBadge("family")[0])}</b><div class="small">${esc(tBadge("family")[1])}</div></div></div>` : ""}</div>`);
    } catch (e) { toast(e.message); }
  }));
}

// для ребёнка на главной: вопросы от семьи, которые ждут ответа
function kidQuestsCard(fd) {
  const open = (fd?.quests || []).filter((q) => q.kid_id === uid && q.status !== "done");
  if (!open.length) return "";
  return `<div class="card kq-card" id="kq"><h3>👨‍👩‍👧 ${t("q_for_you")}</h3>${open.map((q) => questItem(q, fd)).join("")}</div>`;
}

// для взрослого на главной: короткая карточка ребёнка (тап — страница семьи с заданием)
function kidsHome(fd) {
  const kids = (fd?.members || []).filter((m) => m.kid);
  if (!isAdult() || !kids.length) return "";
  return `<div class="kids-home">${kids.map((m) => `<a href="#/family" class="kid-link">${kidPanel(fd, m, false)}</a>`).join("")}</div>`;
}
