"""Сквозной тест: ученик проходит главу, получает награды, класс растёт в лиге.
Запуск: uv run pytest -q   (ИИ отключён — работает офлайн-алгоритм)"""
import os
import tempfile

os.environ["KITAP_DB"] = os.path.join(tempfile.mkdtemp(), "test.db")
os.environ["AI_PROVIDER"] = "offline"
os.environ["KITAP_ADDED_BOOKS"] = tempfile.mkdtemp()

from fastapi.testclient import TestClient  # noqa: E402

from app import checker  # noqa: E402
from app.main import app  # noqa: E402

c = TestClient(app)
BOOK = "kapitanskaya-dochka"


TOKENS = {}


def as_user(uid):
    """Дальше запросы идут от имени этого пользователя (как браузер с его токеном)."""
    c.headers["X-Token"] = TOKENS.get(uid, "")


def new_student(nick="Тест_1"):
    r = c.post("/api/users", json={"nick": nick, "group_id": 1, "password": "kitap1234", "interests": ["приключения", "история"]})
    assert r.status_code == 200, r.text
    uid = r.json()["user"]["id"]
    TOKENS[uid] = r.json()["token"]
    as_user(uid)
    return uid


def correct_answers(check):
    pack = checker.get_pack(BOOK, check["n"])
    det = [pack["details"][i]["answer"] for i in check["picks"]]
    fake = check["order"].index(pack["fake"]["fake"])
    return det, fake


def test_full_chapter_flow():
    uid = new_student()
    assert c.post(f"/api/books/{BOOK}/start", json={"uid": uid}).status_code == 200
    # глава 2 закрыта
    assert c.get(f"/api/books/{BOOK}/chapters/2?uid={uid}").status_code == 403
    ch = c.get(f"/api/books/{BOOK}/chapters/1?uid={uid}").json()
    assert ch["chapter"]["paragraphs"] and ch["teaser"]
    c.post(f"/api/books/{BOOK}/chapters/1/prediction", json={"uid": uid, "text": "Его отправят на службу"})
    start = c.post(f"/api/books/{BOOK}/chapters/1/check", json={"uid": uid, "read_seconds": 600}).json()
    assert len(start["details"]) == 3 and len(start["quotes"]) == 3
    assert "answer" not in start["details"][0]  # ответы не уходят в браузер
    det, fake = correct_answers(checker.CHECKS[start["check_id"]])
    res = c.post(f"/api/check/{start['check_id']}", json={
        "details": det, "fake": fake, "voice": True, "emotion": "🔥",
        "open_answer": "Отец боялся что в Петербурге сын будет мотать и повесничать, "
                       "хотел чтобы он понюхал пороху в армии и отправил к старому другу"}).json()
    assert res["result"]["passed"] and res["result"]["trust"] >= 90
    assert res["reward"]["points"] > 0 and res["reward"]["tokens"] == 2
    assert {b["code"] for b in res["reward"]["badges"]} >= {"first", "voice", "sharp"}
    assert res["next"]["n"] == 2 and res["next"]["teaser"]
    assert c.get(f"/api/books/{BOOK}/chapters/2?uid={uid}").status_code == 200
    me = c.get(f"/api/me/{uid}").json()
    assert me["user"]["tokens"] == 2 and me["week"]["this"] == 1


def test_copied_summary_fails():
    """Пересказ из интернета без деталей + случайные ответы → глава не засчитана."""
    uid = new_student("Халявщик_1")
    c.post(f"/api/books/{BOOK}/start", json={"uid": uid})
    start = c.post(f"/api/books/{BOOK}/chapters/1/check", json={"uid": uid, "read_seconds": 30}).json()
    det, fake = correct_answers(checker.CHECKS[start["check_id"]])
    wrong = [(a + 1) % 4 for a in det]
    res = c.post(f"/api/check/{start['check_id']}", json={
        "details": wrong, "fake": (fake + 1) % 3,
        "open_answer": "В первой главе рассказывается о детстве главного героя и его отъезде."}).json()
    assert not res["result"]["passed"]
    assert res["result"]["flag"]  # слишком быстрое чтение замечено
    assert all(d["hint"] for d in res["result"]["check"]["details"])  # подсказка-абзац вместо ответа


def test_league_battle_extras():
    league = c.get("/api/league").json()
    assert len(league) >= 3 and league[0]["place"] == 1 and "raid" in league[0]
    b = c.post("/api/battle", json={"book_id": BOOK, "n": 1}).json()
    assert "<svg" in b["qr"]
    c.post(f"/api/battle/{b['code']}/join", json={"nick": "Жюри"})
    st = c.post(f"/api/battle/{b['code']}/next").json()
    assert st["state"] == "question" and "answer" not in st["question"]
    c.post(f"/api/battle/{b['code']}/answer", json={"nick": "Жюри", "choice": 0})
    uid = new_student("Читатель_2")
    assert len(c.get(f"/api/recommend/{uid}").json()) == 3
    q = c.get(f"/api/quote/{uid}").json()
    assert q["quote"] and len(q["options"]) == 4
    assert c.post(f"/api/prizes/{uid}/book").status_code == 400  # нет жетонов
    teacher = c.post("/api/demo/teacher").json()["uid"]
    t = c.get(f"/api/teacher/1?uid={teacher}").json()
    assert t["students"] and t["league"]
    # ученик и запрос без uid в кабинет учителя не попадают
    assert c.get(f"/api/teacher/1?uid={uid}").status_code == 403
    assert c.get("/api/teacher/1").status_code == 403
    assert c.post(f"/api/packs/{BOOK}/1/approve", json={"uid": uid}).status_code == 403
    assert c.get(f"/api/packs/{BOOK}/1").json()["problems"] == []


def test_teacher_adds_kazakh_book():
    text = "Бірінші сөз\n\n" + ("Осы жасқа келгенше жақсы өткіздік пе, жаман өткіздік пе. " * 20) + \
           "\n\nЕкінші сөз\n\n" + ("Бала күнімде естуші едім, біздің қазақтар сартты көрсе күлуші еді. " * 20)
    teacher = c.post("/api/demo/teacher").json()["uid"]
    assert c.post("/api/books", json={"uid": new_student("Ученик_книга"), "title": "Книга", "author": "", "text": text}).status_code == 403
    r = c.post("/api/books", json={"uid": teacher, "title": "Қара сөздер", "author": "Абай", "lang": "kk", "grade": 9, "text": text})
    assert r.status_code == 200, r.text
    assert len(r.json()["chapters"]) == 2


def pass_chapter(uid, n=1):
    start = c.post(f"/api/books/{BOOK}/chapters/{n}/check", json={"uid": uid, "read_seconds": 600}).json()
    det, fake = correct_answers(checker.CHECKS[start["check_id"]])
    return c.post(f"/api/check/{start['check_id']}", json={
        "details": det, "fake": fake, "lang": "kk",
        "open_answer": "Отец боялся что в Петербурге сын будет мотать и повесничать, "
                       "хотел чтобы он понюхал пороху в армии и отправил к старому другу"}).json()


def test_family_reads_together():
    """Ученик создаёт семью, мама входит по коду без класса, обе проходят главу 1 → «Читаем вместе»."""
    kid = new_student("Дочка_1")
    c.post(f"/api/books/{BOOK}/start", json={"uid": kid})
    fam = c.post(f"/api/family/{kid}/create", json={}).json()
    code = fam["family"]["code"]
    assert c.get(f"/api/family/peek/{code.lower().replace('-', '')}").json()["members"][0]["nick"] == "Дочка_1"
    assert c.post("/api/family/join", json={"code": "ZZZ-999", "nick": "Кто-то", "password": "secret111"}).status_code == 404
    j = c.post("/api/family/join", json={"code": code, "nick": "Мама Тест", "relation": "mom", "password": "mama4321x"}).json()
    mom = j["uid"]
    TOKENS[mom] = j["token"]
    as_user(mom)
    assert c.get(f"/api/me/{mom}").json()["user"]["role"] == "parent"

    as_user(kid)
    first = pass_chapter(kid)
    assert first["family"]["with"] == [] and first["family"]["talk"]  # вопрос к ужину — на казахском
    as_user(mom)
    second = pass_chapter(mom)
    assert second["family"]["with"] == ["Дочка_1"] and second["family"]["bonus"] == 1 and second["family"]["badge"]
    c.post(f"/api/family/{mom}/notes", json={"chapter_n": 1, "text": "Молодец!", "emoji": "❤️"})
    as_user(kid)
    kid_badges = {a["code"] for a in c.get(f"/api/me/{kid}").json()["achievements"] if a["got"]}
    assert "together" in kid_badges
    info = c.get(f"/api/family/{kid}").json()
    assert info["together"] == [1] and info["week"]["done"] == 2 and info["notes"][0]["text"] == "Молодец!"
    assert c.get(f"/api/family/{kid}/notes/{BOOK}/1").json()["notes"][0]["nick"] == "Мама Тест"
    # родитель не попадает в лигу классов
    assert all(r["members"] < 100 for r in c.get("/api/league").json())


def test_password_rules():
    """Пароль: от 8 символов, латиница и хотя бы одна цифра. Слабый пароль сервер не принимает."""
    for bad in ("1234", "kitap", "abcdefgh", "12345678", "китап2026", "kitap 2026"):
        r = c.post("/api/users", json={"nick": f"Пароль_{len(bad)}{bad[:2]}", "group_id": 1, "password": bad})
        assert r.status_code == 422, bad
    assert c.post("/api/users", json={"nick": "Пароль_ок", "group_id": 1, "password": "Kitap2026!"}).status_code == 200
    assert c.post("/api/login", json={"nick": "пароль_ок", "password": "Kitap2026!"}).status_code == 200


def test_pin_login_and_guard():
    """Чужой аккаунт без входа не открыть; вход по нику и ПИН; перебор ПИН блокируется; демо открыт."""
    uid = new_student("Секрет_8А")
    assert c.get(f"/api/me/{uid}").status_code == 200
    as_user(None)  # «чужой» браузер без токена
    assert c.get(f"/api/me/{uid}").status_code == 401
    assert c.get(f"/api/books?uid={uid}").status_code == 401
    assert c.post(f"/api/books/{BOOK}/start", json={"uid": uid}).status_code == 401
    assert c.post("/api/users", json={"nick": "секрет_8а", "group_id": 1, "password": "zero0000a"}).status_code == 409  # ник занят
    assert c.post("/api/login", json={"nick": "Секрет_8А", "password": "wrong9999"}).status_code == 401
    r = c.post("/api/login", json={"nick": "секрет_8а", "password": "kitap1234"}).json()
    c.headers["X-Token"] = r["token"]
    assert r["uid"] == uid and c.get(f"/api/me/{uid}").status_code == 200
    for _ in range(5):
        c.post("/api/login", json={"nick": "Секрет_8А", "password": "zero0000a"})
    assert c.post("/api/login", json={"nick": "Секрет_8А", "password": "kitap1234"}).status_code == 429  # перебор остановлен
    as_user(None)
    d = c.post("/api/demo/student").json()
    assert c.get(f"/api/me/{d['uid']}").json()["user"]["nick"] == "Айгерим"  # демо открыт без ПИН
    assert c.get(f"/api/family/{d['uid']}").json()["family"]["code"] == "DEM-777"


def test_family_quest_grows_tulpar():
    """Плот-твист: мама задаёт вопрос по главе → ребёнок отвечает только после проверки →
    «Обсудили вместе» → награды, значок «Читающая семья», 2 задания = +1 шаг тұлпара."""
    kid = new_student("Сын_Квест")
    c.post(f"/api/books/{BOOK}/start", json={"uid": kid})
    code = c.post(f"/api/family/{kid}/create", json={}).json()["family"]["code"]
    j = c.post("/api/family/join", json={"code": code, "nick": "Папа Квест", "relation": "dad", "password": "papa5555x"}).json()
    dad = j["uid"]
    TOKENS[dad] = j["token"]

    as_user(dad)
    fam = c.get(f"/api/family/{dad}").json()
    k = next(m for m in fam["members"] if m["id"] == kid)
    assert k["kid"]["chapter"]["n"] == 1 and k["kid"]["tulpar"]["name"] == "Құлын"  # взрослый видит ребёнка
    assert c.get(f"/api/family/{dad}/suggest/{kid}/1").json()["questions"]
    q1 = c.post(f"/api/family/{dad}/quest", json={"kid": kid, "chapter_n": 1, "question": "Что сказал отец Гринёву?"}).json()["id"]
    assert c.post(f"/api/family/{dad}/quest", json={"kid": kid, "chapter_n": 1, "question": "Ещё раз?"}).status_code == 409

    as_user(kid)
    assert c.post(f"/api/family/{kid}/quest/{q1}/answer", json={"answer": "Береги честь"}).status_code == 409  # сначала проверка
    res = pass_chapter(kid)
    assert res["family"]["quest"]["id"] == q1  # на экране результата: «папа ждёт ответа»
    assert c.post(f"/api/family/{kid}/quest/{q1}/answer", json={"answer": "Береги честь смолоду"}).status_code == 200
    assert c.post(f"/api/family/{kid}/quest/{q1}/done", json={}).status_code == 403  # сам себе не засчитать

    before = c.get(f"/api/me/{kid}").json()["user"]  # чужой профиль с ПИН папе не открыть — смотрим от ребёнка
    as_user(dad)
    r = c.post(f"/api/family/{dad}/quest/{q1}/done", json={"reaction": "❤️"}).json()
    assert r["kid"]["badge"] and r["tulpar"]["family"] == 1 and not r["tulpar_grew"]
    as_user(kid)
    after = c.get(f"/api/me/{kid}").json()
    as_user(dad)
    assert after["user"]["points"] == before["points"] + 10 and after["user"]["tokens"] == before["tokens"] + 1
    assert c.post(f"/api/family/{dad}/quest/{q1}/done", json={}).status_code == 409

    # второе задание: Құлын (1 глава) + семейный шаг = 2 шага → Жабағы
    as_user(kid)
    pass_chapter(kid, 2)
    as_user(dad)
    q2 = c.post(f"/api/family/{dad}/quest", json={"kid": kid, "chapter_n": 1 + 1, "question": "Кто такой вожатый?"}).json()["id"]
    as_user(kid)
    c.post(f"/api/family/{kid}/quest/{q2}/answer", json={"answer": "Таинственный проводник"})
    as_user(dad)
    r = c.post(f"/api/family/{dad}/quest/{q2}/done", json={}).json()
    assert r["tulpar"]["family_steps"] == 1 and r["tulpar"]["passed"] == 3

    # переключение «кто с телефоном»: на ребёнка с ПИН — только с ПИН
    assert c.post(f"/api/family/{dad}/switch", json={"to": kid}).status_code == 428
    assert c.post(f"/api/family/{dad}/switch", json={"to": kid, "password": "zero0000a"}).status_code == 403
    sw = c.post(f"/api/family/{dad}/switch", json={"to": kid, "password": "kitap1234"}).json()
    assert sw["uid"] == kid and sw["token"]


def test_demo_family_reset():
    """Демо-семья: 5 человек, у Айгерим одно обсуждённое задание; сброс возвращает всё как было."""
    as_user(None)
    mom = c.post("/api/demo/parent").json()["uid"]
    fam = c.get(f"/api/family/{mom}").json()
    assert len(fam["members"]) == 5 and fam["demo"] and fam["quests"][0]["status"] == "done"
    kid = next(m for m in fam["members"] if m["kid"])["id"]
    c.post(f"/api/family/{mom}/quest", json={"kid": kid, "chapter_n": 3, "question": "Каким был капитан Миронов?"})
    assert len(c.get(f"/api/family/{mom}").json()["quests"]) == 2
    c.post("/api/demo-reset", json={})
    mom = c.post("/api/demo/parent").json()["uid"]
    assert len(c.get(f"/api/family/{mom}").json()["quests"]) == 1
    sw = c.post(f"/api/family/{mom}/switch", json={"to": next(m for m in c.get(f"/api/family/{mom}").json()["members"] if m["kid"])["id"]}).json()
    assert c.get(f"/api/me/{sw['uid']}").json()["tulpar"]["family"] == 1
