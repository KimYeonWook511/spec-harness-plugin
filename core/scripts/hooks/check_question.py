#!/usr/bin/env python3
from __future__ import annotations

"""PreToolUse — 진행 중인 작업에서 질문 도구(AskUserQuestion)를 부를 때 core/references/asking.md의
"질문 도구와 함께 쓸 때"를 지키는지 본다.

- Clarify에서 질문이 둘 이상이면 거절한다.
- 실패 질문의 칸(피해·언제·얼마나 드문가·대가)이 질문 창에 보이면 경고한다. 칸이 없어도
  보고와 설명을 먼저 썼는지는 훅이 볼 수 없으므로 에이전트에게 기준을 한 번 더 알린다. 막지는 않는다.

지금 단계는 진행 표시 기록(.spec-harness/run/mods-display/)에서 이 작업 공간의 것을 읽는다.
기록이 없거나 이 작업 공간의 진행 중인 작업이 하나가 아니면 관여하지 않는다.
"""

import json
import subprocess
import sys
from pathlib import Path

DISPLAY_RELPATH = Path(".spec-harness/run/mods-display")
STAGE = "Clarify"
FIELDS = ("피해:", "언제:", "얼마나 드문가:", "대가:")


def git_out(cwd: Path, *args: str) -> str | None:
    try:
        r = subprocess.run(["git", *args], cwd=cwd, capture_output=True, text=True, timeout=5)
    except (OSError, subprocess.SubprocessError):
        return None
    return r.stdout.strip() if r.returncode == 0 and r.stdout.strip() else None


def current_stage(cwd: Path) -> str | None:
    top = git_out(cwd, "rev-parse", "--show-toplevel")
    common = git_out(cwd, "rev-parse", "--path-format=absolute", "--git-common-dir")
    if top is None or common is None:
        return None
    main = Path(common).parent if common.endswith("/.git") else Path(top)
    stages = []
    for path in (main / DISPLAY_RELPATH).glob("*.json"):
        try:
            work = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        if isinstance(work, dict) and work.get("cwd") == top:
            stages.append(work.get("current"))
    return stages[0] if len(stages) == 1 else None


def question_text(q: dict) -> str:
    options = q.get("options") if isinstance(q.get("options"), list) else []
    parts = [str(q.get("question", ""))] + [
        f"{o.get('label', '')} {o.get('description', '')}" for o in options if isinstance(o, dict)]
    return "\n".join(parts)


def emit(output: dict) -> int:
    sys.stdout.write(json.dumps(output, ensure_ascii=False))
    sys.stdout.flush()
    return 0


def main() -> int:
    try:
        payload = json.load(sys.stdin)
    except json.JSONDecodeError:
        return 0
    if not isinstance(payload, dict) or payload.get("tool_name") != "AskUserQuestion":
        return 0
    questions = (payload.get("tool_input") or {}).get("questions")
    if not isinstance(questions, list) or not questions:
        return 0
    stage = current_stage(Path(payload.get("cwd") or Path.cwd()))
    if stage is None:
        return 0

    if stage == STAGE and len(questions) > 1:
        return emit({"hookSpecificOutput": {
            "hookEventName": "PreToolUse",
            "permissionDecision": "deny",
            "permissionDecisionReason": (
                f"Clarify에서는 질문 도구에 질문을 하나만 담는다(지금 {len(questions)}개). "
                "하나만 묻고 답을 받은 뒤 다음을 묻는다."),
        }})

    found = [f for f in FIELDS if f in question_text(questions[0])]
    if found:
        warning = ("실패 질문의 칸(" + "·".join(f.rstrip(":") for f in found) + ")이 질문 창에 있다. "
                   "틀은 질문 창 밖의 메시지에 쓰고, 질문 창에는 짧은 질문과 선택지 이름만 넣는다.")
        return emit({"systemMessage": warning,
                     "hookSpecificOutput": {"hookEventName": "PreToolUse", "additionalContext": warning}})
    return emit({"hookSpecificOutput": {"hookEventName": "PreToolUse", "additionalContext": (
        "보고와 설명(실패 질문의 틀, 제가 정한 것의 네 칸, 검사의 발견)을 질문 창 밖의 메시지에 다 쓴 뒤에 "
        "질문 창을 띄운다. 빠뜨렸으면 답을 받은 뒤 그 내용을 쓰고 다시 묻는다.")}})


if __name__ == "__main__":
    raise SystemExit(main())
