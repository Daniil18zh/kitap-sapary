"""Книги: тексты глав лежат в data/books/<id>.json, каталог школьной программы — data/catalog.json."""
import json
import re
from functools import lru_cache
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
BOOKS_DIR = DATA / "books"


@lru_cache(maxsize=32)
def _load(book_id: str) -> dict:
    return json.loads((BOOKS_DIR / f"{book_id}.json").read_text("utf-8"))


def reload() -> None:
    _load.cache_clear()


def get(book_id: str) -> dict:
    path = BOOKS_DIR / f"{book_id}.json"
    if not re.fullmatch(r"[a-z0-9-]+", book_id) or not path.exists():
        raise KeyError(book_id)
    return _load(book_id)


def chapter(book_id: str, n: int) -> dict:
    book = get(book_id)
    for ch in book["chapters"]:
        if ch["n"] == n:
            return ch
    raise KeyError(f"{book_id}:{n}")


def chapter_text(book_id: str, n: int) -> str:
    return "\n\n".join(chapter(book_id, n)["paragraphs"])


def words(book_id: str, n: int) -> int:
    return len(chapter_text(book_id, n).split())


def hosted() -> list[dict]:
    """Книги, текст которых есть в приложении (без текстов глав — для списка)."""
    out = []
    for f in sorted(BOOKS_DIR.glob("*.json")):
        b = get(f.stem)
        out.append({k: b[k] for k in ("id", "title", "author", "lang", "grade", "tags")}
                   | {"chapters": [{"n": c["n"], "title": c["title"]} for c in b["chapters"]]})
    return out


def catalog() -> list[dict]:
    """Каталог школьной программы для подбора книг (в т.ч. книги для режима «бумажная книга»)."""
    return json.loads((DATA / "catalog.json").read_text("utf-8"))


def slugify(title: str) -> str:
    table = str.maketrans("абвгдеёжзийклмнопрстуфхцчшщъыьэюяәғқңөұүһі",
                          "abvgdeejziiklmnoprstufhccss_y_euaagqnouuhi")
    s = title.lower().translate(table)
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s[:40] or "book"


def add_book(title: str, author: str, lang: str, grade: int, text: str) -> dict:
    """Учитель вставляет текст книги. Главы определяем по строкам «Глава …», «… сөз», «I.», иначе по объёму."""
    lines = [l.rstrip() for l in text.replace("\r", "").split("\n")]
    head = re.compile(r"^\s*(глава\b.*|тарау\b.*|[IVXLC]+\.?\s*$|[IVXLC]+\.\s+.+|\d+\s*[-‑]?\s*(сөз|бөлім|тарау).*|.+\s(сөз|тарау|бөлім)\s*$)",
                      re.I)
    chapters, cur_title, cur = [], None, []

    def flush():
        paras = [p.strip() for p in "\n".join(cur).split("\n\n") if p.strip()]
        paras = [re.sub(r"\s+", " ", p) for p in paras]
        if paras:
            chapters.append({"n": len(chapters) + 1, "title": cur_title or f"Часть {len(chapters) + 1}",
                             "paragraphs": paras})

    for l in lines:
        if head.match(l) and len(l) < 80:
            flush()
            cur_title, cur = l.strip(), []
        else:
            cur.append(l)
    flush()
    if len(chapters) == 1 and len(chapters[0]["paragraphs"]) > 30:  # нет заголовков — режем по 25 абзацев
        paras = chapters[0]["paragraphs"]
        chapters = [{"n": i + 1, "title": f"Часть {i + 1}", "paragraphs": paras[j:j + 25]}
                    for i, j in enumerate(range(0, len(paras), 25))]
    if not chapters:
        raise ValueError("Текст пустой")
    book_id = slugify(title)
    book = {"id": book_id, "title": title, "author": author, "lang": lang, "grade": grade,
            "tags": [], "source": "добавлено учителем", "chapters": chapters}
    (BOOKS_DIR / f"{book_id}.json").write_text(json.dumps(book, ensure_ascii=False, indent=1), "utf-8")
    reload()
    return book
