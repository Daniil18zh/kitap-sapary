"""Собирает JSON книг из Викитеки. Запуск: python tools/build_books.py"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from wikisource import page_text  # noqa: E402

OUT = Path(__file__).resolve().parent.parent / "data" / "books"
OUT.mkdir(parents=True, exist_ok=True)

ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV"]
TITLES = ["Сержант гвардии", "Вожатый", "Крепость", "Поединок", "Любовь", "Пугачёвщина", "Приступ",
          "Незваный гость", "Разлука", "Осада города", "Мятежная слобода", "Сирота", "Арест", "Суд"]


def captains_daughter():
    chapters = []
    for i, (r, t) in enumerate(zip(ROMAN, TITLES), 1):
        text = page_text(f"Капитанская дочка (Пушкин)/1960 (СО)/Глава {r}")
        paras = [p for p in text.split("\n\n") if p.strip()]
        chapters.append({"n": i, "title": f"Глава {r}. {t}", "paragraphs": paras})
        print(i, t, len(paras), "абзацев", sum(len(p.split()) for p in paras), "слов")
    book = {
        "id": "kapitanskaya-dochka", "title": "Капитанская дочка", "author": "А. С. Пушкин",
        "lang": "ru", "grade": 8, "year": 1836, "tags": ["история", "приключения", "любовь", "честь"],
        "source": "Викитека, текст по изданию 1960 г. (общественное достояние)",
        "chapters": chapters,
    }
    (OUT / "kapitanskaya-dochka.json").write_text(json.dumps(book, ensure_ascii=False, indent=1), "utf-8")


if __name__ == "__main__":
    captains_daughter()
