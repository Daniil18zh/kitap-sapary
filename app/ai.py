"""ИИ-слой. Цепочка надёжности: Claude (облако) -> Ollama (локально, без интернета) -> офлайн-алгоритм.

ИИ в продукте выполняет 4 узкие задачи (свободного чата нет):
  1) генерирует банк вопросов к главе (детали, подделка, открытый вопрос, тизер);
  2) оценивает открытый ответ / голосовой пересказ по ключевым фактам главы;
  3) оценивает «предсказание» ученика;
  4) объясняет, почему рекомендована книга.
"""
from __future__ import annotations

import json
import logging
import os
from pathlib import Path

import anthropic
import httpx
from dotenv import load_dotenv

load_dotenv()
log = logging.getLogger("ai")


class AIUnavailable(RuntimeError):
    pass


def _claude_credentials() -> bool:
    return bool(os.getenv("ANTHROPIC_API_KEY") or os.getenv("ANTHROPIC_AUTH_TOKEN")
                or (Path.home() / ".config" / "anthropic").exists())


class AI:
    def __init__(self) -> None:
        self.setting = os.getenv("AI_PROVIDER", "auto").lower()
        self.model = os.getenv("CLAUDE_MODEL", "claude-opus-5-5")
        self.effort = os.getenv("CLAUDE_EFFORT", "low")
        self.ollama_url = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
        self.ollama_model = os.getenv("OLLAMA_MODEL", "qwen2.5:1.5b")
        self._client: anthropic.Anthropic | None = None

    def providers(self) -> list[str]:
        if self.setting == "offline":
            return []
        if self.setting in ("claude", "ollama"):
            return [self.setting]
        return (["claude"] if _claude_credentials() else []) + ["ollama"]

    def ollama_running(self) -> bool:
        try:
            return httpx.get(f"{self.ollama_url}/api/tags", timeout=1.5).status_code == 200
        except Exception:
            return False

    def status(self) -> dict:
        active = "offline"
        for p in self.providers():
            if p == "claude" or (p == "ollama" and self.ollama_running()):
                active = p
                break
        return {"active": active, "claude_credentials": _claude_credentials(), "model": self.model}

    def json(self, prompt: str, schema: dict, system: str, max_tokens: int = 6000) -> tuple[dict, str]:
        """Ответ строго по JSON-схеме. Возвращает (данные, провайдер). Бросает AIUnavailable."""
        errors = []
        for p in self.providers():
            try:
                if p == "claude":
                    return self._claude_json(prompt, schema, system, max_tokens), "claude"
                return self._ollama_json(prompt, schema, system), "ollama"
            except Exception as e:
                log.warning("ИИ-провайдер %s не сработал: %s", p, e)
                errors.append(f"{p}: {e}")
        raise AIUnavailable("; ".join(errors) or "ИИ отключён")

    # --- Claude ---
    def _claude_json(self, prompt, schema, system, max_tokens) -> dict:
        if self._client is None:
            self._client = anthropic.Anthropic(timeout=120, max_retries=1)
        kwargs = dict(
            model=self.model, max_tokens=max_tokens, system=system,
            messages=[{"role": "user", "content": prompt}],
            output_config={"effort": self.effort, "format": {"type": "json_schema", "schema": schema}},
        )
        try:  # серверный откат на другую модель, если основная откажет
            resp = self._client.beta.messages.create(
                betas=["server-side-fallback-2026-07-01"], fallbacks="default", **kwargs)
        except TypeError:
            resp = self._client.messages.create(**kwargs)
        if resp.stop_reason == "refusal":
            raise AIUnavailable("Claude отказался отвечать")
        return json.loads("".join(b.text for b in resp.content if b.type == "text"))

    # --- Ollama ---
    def _ollama_json(self, prompt, schema, system) -> dict:
        r = httpx.post(f"{self.ollama_url}/api/chat", timeout=240, json={
            "model": self.ollama_model, "stream": False, "format": schema, "options": {"temperature": 0},
            "messages": [{"role": "system", "content": system + " Отвечай только JSON."},
                         {"role": "user", "content": prompt}],
        })
        r.raise_for_status()
        return json.loads(r.json()["message"]["content"])


ai = AI()
