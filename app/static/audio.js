/* Кітап Сапары — плеер «Слушать главу».

   Откуда берётся звук (по порядку, первый найденный):
     1) Аудиофайл, записанный диктором:  /static/audio/<язык>/voice<1|2>/<id книги>/<номер главы>.mp3
        например app/static/audio/ru/voice1/kapitanskaya-dochka/1.mp3
        Файл просто кладут в папку — плеер сам его найдёт, ничего регистрировать не нужно.
     2) Синтез речи браузера (голоса, установленные на устройстве). Работает без интернета:
        на Windows это русские голоса Irina и Pavel; в Microsoft Edge с интернетом есть и казахские
        Aigul и Daulet. «Голос 1» и «Голос 2» — два разных голоса устройства; если голос на устройстве
        только один, «Голос 2» звучит ниже.
     3) Если нет ни файла, ни голоса нужного языка — плеер честно пишет об этом и предлагает другой язык.

   Что читается: на русском — текст главы (оригинал); на казахском — казахский текст главы,
   а если полного перевода ещё нет — краткое изложение главы на казахском.
   Пока звучит текст, читаемый абзац подсвечивается.
*/
const VOICE_LANG = { ru: "ru", kk: "kk" };
const RATES = [0.8, 1, 1.25, 1.5];

const Player = {
  el: null, opts: null, audio: null, chunks: [], cur: 0, playing: false, mode: null, voices: [], sp: null,

  // настройки слушателя: язык озвучки, голос, скорость. Язык озвучки по умолчанию = язык интерфейса,
  // а ручной выбор запоминается, пока язык интерфейса не поменяют.
  prefs() {
    const p = JSON.parse(localStorage.getItem("audio") || "{}");
    if (p.ui !== LANG) { p.lang = LANG; p.ui = LANG; }
    return { lang: p.lang || LANG, voice: p.voice || 1, rate: p.rate || 1, ui: LANG };
  },
  save(patch) { const p = { ...this.prefs(), ...patch }; localStorage.setItem("audio", JSON.stringify(p)); return p; },

  // opts: { bookId, n, texts: { ru: [абзацы], kk: [абзацы] | null }, para: (lang, i) => элемент для подсветки, onActivity }
  async mount(el, opts) {
    this.stop();
    this.el = el; this.opts = opts; this.files = null;
    el.innerHTML = `
      <button class="pl-play" id="plPlay" aria-label="${t("pl_listen")}">${icon("play", 22)}</button>
      <div class="pl-mid">
        <div class="pl-top"><b>${t("pl_listen")}</b><span class="pl-time" id="plTime"></span></div>
        <div class="pl-bar" id="plBar" role="slider" aria-label="${t("pl_progress")}" tabindex="0"><i id="plFill"></i></div>
        <div class="pl-opts">
          <div class="seg sm" id="plLang"><button data-v="ru">Рус</button><button data-v="kk">Қаз</button></div>
          <div class="seg sm" id="plVoice"><button data-v="1">${t("pl_voice", { n: 1 })}</button><button data-v="2">${t("pl_voice", { n: 2 })}</button></div>
          <button class="pl-speed" id="plRate" aria-label="${t("pl_speed")}"></button>
        </div>
        <div class="pl-note" id="plNote"></div>
      </div>`;
    $("#plPlay", el).onclick = () => (this.playing ? this.pause() : this.play());
    $$("#plLang button", el).forEach((b) => (b.onclick = () => { this.save({ lang: b.dataset.v }); this.reload(); }));
    $$("#plVoice button", el).forEach((b) => (b.onclick = () => { this.save({ voice: Number(b.dataset.v) }); this.reload(); }));
    $("#plRate", el).onclick = () => {
      const r = RATES[(RATES.indexOf(this.prefs().rate) + 1) % RATES.length];
      this.save({ rate: r });
      if (this.audio) this.audio.playbackRate = r;
      else if (this.playing) { speechSynthesis.cancel(); this.speak(); }
      this.paint();
    };
    const seek = (e) => {
      const r = $("#plBar", el).getBoundingClientRect();
      this.seek(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)));
    };
    $("#plBar", el).onclick = seek;
    $("#plBar", el).onkeydown = (e) => {
      if (e.key === "ArrowRight") this.seek(this.frac() + 0.05);
      if (e.key === "ArrowLeft") this.seek(this.frac() - 0.05);
    };
    await this.loadVoices();
    await this.reload();
  },

  // голоса устройства приходят не сразу (особенно в Chrome) — ждём до секунды
  loadVoices() {
    if (!("speechSynthesis" in window)) return Promise.resolve();
    return new Promise((res) => {
      const done = () => { this.voices = speechSynthesis.getVoices(); res(); };
      if (speechSynthesis.getVoices().length) return done();
      speechSynthesis.onvoiceschanged = done;
      setTimeout(done, 1000);
    });
  },
  // Порядок голосов: при интернете — сначала «живые» нейросетевые (Edge: «Online (Natural)», Chrome: Google),
  // без интернета или если они уже подвели — голоса, установленные на устройстве.
  deviceVoices(lang) {
    const natural = (v) => /natural|online|google|neural/i.test(v.name) && !v.localService;
    const useOnline = navigator.onLine && !this.onlineFailed;
    const rank = (v) => (natural(v) ? (useOnline ? 0 : 2) : 1);
    return this.voices.filter((v) => v.lang.toLowerCase().startsWith(VOICE_LANG[lang]) && (useOnline || v.localService))
      .sort((a, b) => rank(a) - rank(b));
  },
  voiceName(v) { return v ? v.name.replace(/^Microsoft\s+/, "").replace(/\s*(Online \(Natural\))?\s*-.*$/, "").replace(/ Desktop$/, "") : ""; },

  // выбрать источник для текущих настроек: файл → синтез → «нет голоса»
  async reload() {
    this.stopSound();
    const p = this.prefs();
    const text = this.opts.texts[p.lang];
    const url = `/static/audio/${p.lang}/voice${p.voice}/${this.opts.bookId}/${this.opts.n}.mp3`;
    this.mode = null; this.cur = 0; this.chunks = [];
    let note = "";
    this.files = this.files || (await api(`/api/audio/${this.opts.bookId}/${this.opts.n}`).catch(() => ({})));
    if (this.prefs().voice !== p.voice || this.prefs().lang !== p.lang) return; // пока ждали, выбрали другое
    if ((this.files[p.lang] || []).includes(p.voice)) {
      this.mode = "file";
      this.audio = new Audio(url);
      this.audio.preload = "metadata";
      this.audio.playbackRate = p.rate;
      this.audio.ontimeupdate = () => { this.paint(); this.opts.onActivity?.(); };
      this.audio.onloadedmetadata = () => this.paint();
      this.audio.onended = () => { this.playing = false; this.paint(); };
      const a = this.audio;
      // файл повреждён или не открылся — тихо переходим на голос устройства
      this.audio.onerror = () => { if (this.audio !== a) return; this.audio = null; $("#plNote", this.el).textContent = this.reloadTts(text, p); this.paint(); };
      note = t("pl_src_file");
    } else note = this.reloadTts(text, p);
    if (this.mode !== "none" && p.lang === "kk" && this.opts.kkSummary) note += " " + t("pl_kk_summary");
    $("#plNote", this.el).textContent = note;
    this.paint();
  },
  reloadTts(text, p) {
    const vs = this.deviceVoices(p.lang);
    if (!vs.length || !text?.length) { this.mode = "none"; return t(p.lang === "kk" ? "pl_no_kk" : "pl_no_ru"); }
    this.mode = "tts";
    // «Голос 2»: второй голос устройства, а если его нет — тот же голос ниже тоном
    this.sp = p.voice === 2 ? (vs[1] ? { voice: vs[1], pitch: 1 } : { voice: vs[0], pitch: 0.7 }) : { voice: vs[0], pitch: 1 };
    // абзацы режем на куски до ~220 знаков: длинные фразы браузеры иногда обрывают
    this.chunks = [];
    text.forEach((para, i) => {
      let buf = "";
      for (const s of para.split(/(?<=[.!?…;:])\s+/)) {
        if (buf && (buf + " " + s).length > 220) { this.chunks.push({ i, text: buf }); buf = s; } else buf = buf ? buf + " " + s : s;
      }
      if (buf.trim()) this.chunks.push({ i, text: buf });
    });
    this.total = this.chunks.reduce((a, c) => a + c.text.length, 0);
    return t("pl_src_tts", { name: this.voiceName(this.sp.voice) }) + (p.voice === 2 && !vs[1] ? " " + t("pl_low") : "");
  },

  play() {
    if (this.mode === "file" && this.audio) {
      this.audio.play().catch(() => toast(t("pl_err")));
      this.playing = true;
      if (this.prefs().lang === "kk" && this.opts.kkSummary) this.hl(0); // звучит краткое изложение — подсветим его
    }
    else if (this.mode === "tts") { this.playing = true; this.speak(); }
    else { toast($("#plNote", this.el).textContent); return; }
    this.paint();
  },
  pause() {
    this.playing = false;
    if (this.audio) this.audio.pause();
    if (this.mode === "tts") speechSynthesis.cancel(); // при продолжении начнём с текущего куска
    this.paint();
  },
  speak() {
    speechSynthesis.cancel();
    const c = this.chunks[this.cur];
    if (!c) { this.playing = false; this.cur = 0; this.hl(-1); this.paint(); return; }
    const u = new SpeechSynthesisUtterance(c.text);
    u.voice = this.sp.voice; u.lang = this.sp.voice.lang; u.pitch = this.sp.pitch; u.rate = this.prefs().rate;
    u.onend = () => { if (!this.playing || this.chunks[this.cur] !== c) return; this.cur++; this.paint(); this.speak(); };
    u.onerror = (e) => {
      if (e.error === "interrupted" || e.error === "canceled" || !this.playing) return;
      // онлайн-голос не ответил (пропал интернет) — продолжаем тем же местом голосом устройства
      if (!this.sp.voice.localService && !this.onlineFailed) {
        this.onlineFailed = true;
        const cur = this.cur;
        $("#plNote", this.el).textContent = this.reloadTts(this.opts.texts[this.prefs().lang], this.prefs());
        this.cur = cur; this.speak(); return;
      }
      this.cur++; this.speak();
    };
    this.hl(c.i);
    this.opts.onActivity?.();
    speechSynthesis.speak(u);
  },
  seek(f) {
    f = Math.min(1, Math.max(0, f));
    if (this.mode === "file" && this.audio?.duration) { this.audio.currentTime = f * this.audio.duration; return; }
    if (this.mode !== "tts") return;
    let acc = 0, k = 0;
    while (k < this.chunks.length - 1 && acc + this.chunks[k].text.length < f * this.total) acc += this.chunks[k++].text.length;
    this.cur = k;
    if (this.playing) this.speak(); else { this.hl(this.chunks[k].i); this.paint(); }
  },
  frac() {
    if (this.mode === "file" && this.audio?.duration) return this.audio.currentTime / this.audio.duration;
    if (this.mode === "tts" && this.total) return this.chunks.slice(0, this.cur).reduce((a, c) => a + c.text.length, 0) / this.total;
    return 0;
  },
  // подсветить абзац, который сейчас звучит, и мягко докрутить к нему
  hl(i) {
    $$(".speaking").forEach((e) => e.classList.remove("speaking"));
    const el = i >= 0 ? this.opts.para?.(this.prefs().lang, i) : null;
    if (!el) return;
    el.classList.add("speaking");
    const r = el.getBoundingClientRect();
    if (r.top < 140 || r.bottom > innerHeight - 90) el.scrollIntoView({ block: "center", behavior: "smooth" });
  },
  paint() {
    if (!this.el) return;
    const p = this.prefs();
    $("#plPlay", this.el).innerHTML = icon(this.playing ? "pause" : "play", 22);
    $("#plPlay", this.el).setAttribute("aria-label", this.playing ? t("pl_pause") : t("pl_listen"));
    $("#plPlay", this.el).classList.toggle("off", this.mode === "none");
    $$("#plLang button", this.el).forEach((b) => b.classList.toggle("on", b.dataset.v === p.lang));
    $$("#plVoice button", this.el).forEach((b) => b.classList.toggle("on", Number(b.dataset.v) === p.voice));
    $("#plRate", this.el).textContent = `${p.rate}×`;
    $("#plFill", this.el).style.width = `${(100 * this.frac()).toFixed(1)}%`;
    const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
    let time = "";
    if (this.mode === "file" && this.audio?.duration) time = `${fmt(this.audio.currentTime)} / ${fmt(this.audio.duration)}`;
    // для синтеза длительность оцениваем: ~14 знаков в секунду на обычной скорости
    else if (this.mode === "tts" && this.total) { const cps = 14 * p.rate; time = `≈ ${fmt((this.frac() * this.total) / cps)} / ${fmt(this.total / cps)}`; }
    $("#plTime", this.el).textContent = time;
  },
  stopSound() {
    this.playing = false;
    if (this.audio) { const a = this.audio; this.audio = null; a.onerror = a.ontimeupdate = a.onended = null; a.pause(); a.removeAttribute("src"); a.load(); }
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    $$(".speaking").forEach((e) => e.classList.remove("speaking"));
  },
  // вызывается при уходе со страницы чтения
  stop() { this.stopSound(); this.el = null; },
};

