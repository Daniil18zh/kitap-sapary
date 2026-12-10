// Тур за 30 секунд: при первом входе на главную показываем 5 подсказок с подсветкой нужного места.
// Человек, впервые открывший сайт (например, жюри с телефона), сразу понимает, где что.
// Пропустить можно в любой момент (кнопка, Esc, клик по затемнению); повторить — во вкладке «Я».
const TOUR_KEY = "tour_done";
const TOUR = {
  ru: {
    next: "Дальше", done: "Поехали!", skip: "Пропустить",
    steps: [
      [null, "Кітап Сапары", "Чтение как путешествие: «Капитанская дочка» превращается в квест. 5 подсказок, 30 секунд."],
      [".h-right", "Твоя глава", "Читай или слушай озвучку, потом короткая проверка. Ответ пишешь своими словами — так видно, что книга прочитана."],
      [".floaters, .h-sub", "Книги вокруг", "Парящие обложки — школьная программа. Нажми на любую: расскажем сюжет и откроем нужную главу."],
      ['[data-tab="book"]', "Карта пути", "Путь Гринёва по оренбургской степи: каждая пройденная глава открывает новое место на карте."],
      [".fam-slot, #kq", "Читаем всей семьёй", "Родители видят прогресс, задают вопросы по главам и растят общего тулпара вместе с ребёнком."],
      ['[data-tab="me"]', "Твой тұлпар", "Он растёт с каждой главой. Здесь же язык, тема и кнопка, чтобы пройти этот тур ещё раз."],
    ],
  },
  kk: {
    next: "Әрі қарай", done: "Кеттік!", skip: "Өткізу",
    steps: [
      [null, "Кітап Сапары", "Оқу — саяхат: «Капитан қызы» квестке айналады. 5 кеңес, 30 секунд."],
      [".h-right", "Сенің тарауың", "Оқы немесе тыңда, сосын қысқа тексеру. Жауапты өз сөзіңмен жазасың — кітаптың оқылғаны көрінеді."],
      [".floaters, .h-sub", "Айналадағы кітаптар", "Ұшып жүрген мұқабалар — мектеп бағдарламасы. Кез келгенін бас: сюжетін айтып, керек тарауды ашамыз."],
      ['[data-tab="book"]', "Жол картасы", "Гринёвтің Орынбор даласындағы жолы: әр тарау картада жаңа орын ашады."],
      [".fam-slot, #kq", "Бүкіл отбасымен оқимыз", "Ата-ана прогресті көреді, тараулар бойынша сұрақ қояды және баламен бірге ортақ тұлпар өсіреді."],
      ['[data-tab="me"]', "Сенің тұлпарың", "Ол әр тараумен өседі. Мұнда тіл, тақырып және осы турды қайта көру батырмасы бар."],
    ],
  },
};

function startTour(force = false) {
  if (!force && localStorage.getItem(TOUR_KEY)) return;
  const L = TOUR[LANG] || TOUR.ru;
  // шаги, чьих элементов нет на экране (например, нет семьи), пропускаем
  const steps = L.steps.filter(([sel]) => !sel || [...document.querySelectorAll(sel)].some((el) => el.offsetParent !== null || el.getClientRects().length));
  let i = 0;
  document.querySelector(".tour")?.remove();
  const root = document.createElement("div");
  root.className = "tour";
  root.innerHTML = `<div class="tour-hole"></div><div class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tourT">
    <div class="tour-dots"></div><h3 id="tourT"></h3><p></p>
    <div class="tour-btns"><button class="btn ghost sm" data-a="skip">${L.skip}</button><button class="btn gold" data-a="next"></button></div></div>`;
  document.body.appendChild(root);
  const hole = root.querySelector(".tour-hole"), card = root.querySelector(".tour-card");
  const end = () => { localStorage.setItem(TOUR_KEY, "1"); root.remove(); removeEventListener("keydown", key); removeEventListener("resize", place); removeEventListener("scroll", place); };
  const key = (e) => { if (e.key === "Escape") end(); if (e.key === "ArrowRight" || e.key === "Enter") go(1); };
  const target = () => { const sel = steps[i][0]; return sel ? [...document.querySelectorAll(sel)].find((el) => el.getClientRects().length) : null; };
  function place() {
    const el = target();
    const pad = 8, vw = innerWidth, vh = innerHeight;
    if (!el) {
      Object.assign(hole.style, { left: vw / 2 + "px", top: vh / 2 + "px", width: 0, height: 0 });
      Object.assign(card.style, { left: Math.max(12, (vw - card.offsetWidth) / 2) + "px", top: Math.max(12, (vh - card.offsetHeight) / 2) + "px" });
      return;
    }
    const r = el.getBoundingClientRect();
    const top = Math.max(4, r.top - pad), bottom = Math.min(vh - 4, r.bottom + pad);
    Object.assign(hole.style, { left: r.left - pad + "px", top: top + "px", width: r.width + pad * 2 + "px", height: bottom - top + "px" });
    const cw = card.offsetWidth, ch = card.offsetHeight;
    const below = bottom + 14 + ch < vh;
    const above = top - 14 - ch > 0;
    const y = below ? bottom + 14 : above ? top - 14 - ch : Math.max(12, vh - ch - 12);
    Object.assign(card.style, { left: Math.min(vw - cw - 12, Math.max(12, r.left + r.width / 2 - cw / 2)) + "px", top: y + "px" });
  }
  function show() {
    const [, title, text] = steps[i];
    card.querySelector("h3").textContent = title;
    card.querySelector("p").textContent = text;
    card.querySelector('[data-a="next"]').textContent = i === steps.length - 1 ? L.done : L.next;
    card.querySelector(".tour-dots").innerHTML = steps.map((_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("");
    const el = target();
    const r = el?.getBoundingClientRect();
    // элемент вне экрана — сначала мягко прокручиваем к нему (но не нижнюю панель вкладок: она и так видна)
    if (el && r && (r.top < 70 || r.bottom > innerHeight - 90) && !el.closest(".tabs")) {
      el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      setTimeout(place, 420);
    }
    place();
    card.querySelector('[data-a="next"]').focus({ preventScroll: true });
  }
  function go(d) { i += d; if (i >= steps.length) return end(); show(); }
  card.querySelector('[data-a="next"]').onclick = () => go(1);
  card.querySelector('[data-a="skip"]').onclick = end;
  root.onclick = (e) => { if (e.target === root) end(); }; // клик по затемнению — закрыть
  addEventListener("keydown", key);
  addEventListener("resize", place);
  addEventListener("scroll", place, { passive: true });
  show();
}
