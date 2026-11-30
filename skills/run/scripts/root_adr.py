from __future__ import annotations

"""루트 ADR의 설정을 만들고, 형식과 Root Sync의 대체 표시를 검사한다.

형식의 정본은 templates/root-adr/README.md 다. ADR 폴더는 `.log4brains.yml`의 adrFolder다.
"""

import fnmatch
import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

import git_ops

TEMPLATES = Path(__file__).resolve().parent.parent / "templates" / "root-adr"
CONFIG = ".log4brains.yml"
RELATIONS = "adr-relations.json"
# 전체 검사가 새 ADR의 초안을 두는 폴더. 작업 폴더 아래다.
DRAFTS = "adr"
# log4brains는 이 셋을 뺀 ADR 폴더의 .md를 모두 ADR로 센다.
NOT_ADR = {"README.md", "index.md", "template.md"}
SECTIONS = ("## Context", "## Decision", "## Consequences")
STATES = {"alive", "gone", "note"}

_FILE = re.compile(r"^\d{8}-.+\.md$")
# log4brains는 링크의 글자를 파일 이름으로 읽는다. 둘이 다르면 사이트를 만들지 못한다.
_STATUS = re.compile(r"^- Status: (?:(proposed|accepted)|superseded by \[(?P<s>[^\]]+)\]\(((?P=s)\.md)\))$", re.M)
_DATE = re.compile(r"^- Date: \d{4}-\d{2}-\d{2}$", re.M)
_LINK = re.compile(r"\]\(([^)\s]+\.md)\)")
_NOTE = "- 대체 설명: "
_PARTIAL = "- 부분 대체:"


class AdrError(Exception):
    pass


# ── 설정 ─────────────────────────────────────────────────────────────────────
def adr_dir(root: Path) -> Path:
    cfg = root / CONFIG
    m = re.search(r"^\s+adrFolder:\s*['\"]?([^'\"#\n]+)", cfg.read_text(encoding="utf-8"), re.M) if cfg.is_file() else None
    if not m:
        raise AdrError(f"{CONFIG}이 없거나 adrFolder가 없다. adr-setup을 돌린다")
    d = root / m.group(1).strip()
    if not d.is_dir():
        raise AdrError(f"adrFolder 폴더가 없다: {m.group(1).strip()}. adr-setup을 돌린다")
    return d


def _repo_name(root: Path) -> str:
    """worktree 폴더 이름이 아니라 저장소 이름을 쓴다."""
    url = git_ops.run_git(root, "remote", "get-url", "origin").stdout.strip()
    if url:
        return re.sub(r"\.git$", "", re.split(r"[/:]", url)[-1])
    common = git_ops.run_git(root, "rev-parse", "--path-format=absolute", "--git-common-dir").stdout.strip()
    return Path(common).parent.name if common else root.name


def _timezone() -> str:
    link = os.path.realpath("/etc/localtime")
    return link.split("zoneinfo/", 1)[1] if "zoneinfo/" in link else "UTC"


def setup(root: Path, workflow: str) -> dict:
    """빠진 ADR 설정을 만든다. 이미 있는 파일은 고치지 않는다."""
    name, created = _repo_name(root), []
    cfg = root / CONFIG
    if not cfg.is_file():
        folder = next((p for p in ("docs/adr", "adr") if (root / p).is_dir()),
                      "adr" if workflow == "feature" else "docs/adr")
        cfg.write_text(f"project:\n  name: {name}\n  tz: {_timezone()}\n  adrFolder: {folder}\n  packages: []\n",
                       encoding="utf-8")
        created.append(CONFIG)
    m = re.search(r"^\s+adrFolder:\s*['\"]?([^'\"#\n]+)", cfg.read_text(encoding="utf-8"), re.M)
    if not m:
        raise AdrError(f"{CONFIG}에 adrFolder가 없다")
    rel = m.group(1).strip()
    d = root / rel
    d.mkdir(parents=True, exist_ok=True)
    naming = "YYYYMMDD-F<번호>-<slug>.md" if workflow == "feature" else "YYYYMMDD-pr<번호>-<slug>.md"
    for f in sorted(TEMPLATES.glob("*.md")):
        if not (d / f.name).exists():
            text = f.read_text(encoding="utf-8").replace("{{name}}", name).replace("{{naming}}", naming)
            (d / f.name).write_text(text, encoding="utf-8")
            created.append(f"{rel}/{f.name}")
    ignore = root / ".gitignore"
    lines = ignore.read_text(encoding="utf-8").splitlines() if ignore.is_file() else []
    if not any(l.strip().strip("/") == ".log4brains" for l in lines):
        ignore.write_text("\n".join([*lines, ".log4brains/"]) + "\n", encoding="utf-8")
        created.append(".gitignore")
    return {"adr_dir": rel, "created": created, "problems": setup_problems(d)}


def setup_problems(d: Path) -> list[str]:
    out = []
    for f in sorted(d.glob("*.md")):
        if f.name not in NOT_ADR and not _FILE.match(f.name):
            out.append(f"{f.name}: log4brains가 ADR로 센다. ADR이면 YYYYMMDD-로 시작하게, 아니면 폴더 밖으로 옮긴다")
    for name in ("README.md", "template.md"):
        for line in (d / name).read_text(encoding="utf-8").splitlines():
            s = line.strip()
            if s.startswith("- Status:") and "|" not in s and not _STATUS.match(s):
                out.append(f"{name}: Status 예시가 형식과 다르다: {s}")
            if s.startswith(_PARTIAL):
                out.append(f"{name}: 부분 대체를 쓰지 않는다. 대체를 적는 법을 고친다")
    adrs = working_adrs(d)
    for name, text in adrs.items():
        out += format_problems(name, text, set(adrs))
    return out


# ── 형식 ─────────────────────────────────────────────────────────────────────
def split(text: str) -> tuple[str, str]:
    """(머리말, 본문). 본문은 첫 `## `부터다."""
    m = re.search(r"^## ", text, re.M)
    return (text[:m.start()], text[m.start():]) if m else (text, "")


def parse(text: str) -> dict:
    head, body = split(text)
    title = re.search(r"^# (.+)$", head, re.M)
    status = _STATUS.search(head)
    links = {Path(l).name for line in head.splitlines() if line.startswith(_NOTE) for l in _LINK.findall(line)}
    if status and status.group(3):
        links.add(status.group(3))
    return {
        "title": title.group(1).strip() if title else None,
        "status": (status.group(1) or "superseded") if status else None,
        "by": status.group(3) if status else None,
        "links": links,
        # 예전에 적힌 것만 있다. 새로 더할 수 없다.
        "partial": sum(line.startswith(_PARTIAL) for line in head.splitlines()),
        "head": head, "body": body,
    }


def format_problems(name: str, text: str, existing: set[str]) -> list[str]:
    a, out = parse(text), []
    if not a["title"]:
        out.append("제목(`# `)이 없다")
    if a["status"] is None:
        out.append("Status 줄이 없거나 정해진 값과 다르다(값 뒤의 설명, 링크 없는 superseded, 파일 이름과 다른 링크 글자)")
    if not _DATE.search(a["head"]):
        out.append("Date 줄이 없거나 YYYY-MM-DD가 아니다")
    out += [f"`{s}` 절이 없다" for s in SECTIONS if not re.search(rf"^{s}\s*$", a["body"], re.M)]
    out += [f"링크의 파일이 없다: {l}" for l in sorted(a["links"]) if l not in existing]
    return [f"{name}: {p}" for p in out]


def working_adrs(d: Path) -> dict[str, str]:
    return {f.name: f.read_text(encoding="utf-8") for f in sorted(d.iterdir()) if _FILE.match(f.name)}


def base_adrs(root: Path, d: Path, base: str) -> dict[str, str]:
    rel = d.relative_to(root).as_posix()
    r = git_ops.run_git(root, "ls-tree", "--name-only", "-z", base, f"{rel}/")
    if r.returncode != 0:
        raise AdrError(f"{base}의 ADR 목록을 읽지 못했다: {r.stderr.strip()}")
    names = [Path(p).name for p in r.stdout.split("\0") if p]
    return {n: git_ops.run_git(root, "show", f"{base}:{rel}/{n}").stdout for n in names if _FILE.match(n)}


def active(adrs: dict[str, str]) -> list[dict]:
    """대체되지 않은 ADR. Status를 못 읽은 것도 넣는다 — 빼면 검사에서 조용히 빠진다."""
    parsed = ((n, parse(t)) for n, t in adrs.items())
    return [{"file": n, "title": a["title"], "partial": a["partial"]}
            for n, a in parsed if a["status"] != "superseded"]


# ── Root Sync의 검사 ─────────────────────────────────────────────────────────
def find_relations(spec_dir: Path) -> Path | None:
    """`_archive`로 옮기기 전과 후 어느 쪽에서든 찾는다."""
    found = [spec_dir / RELATIONS, *spec_dir.parent.glob(f"_archive/pr-*-{spec_dir.name}/{RELATIONS}")]
    return next((p for p in found if p.is_file()), None)


def merge_base(root: Path, base_ref: str) -> str:
    r = git_ops.run_git(root, "merge-base", base_ref, "HEAD")
    if r.returncode != 0:
        raise AdrError(f"{base_ref}와 갈라진 커밋을 찾지 못했다: {r.stderr.strip()}")
    return r.stdout.strip()


def targets_of(adrs: dict[str, str], only: list) -> list[dict]:
    return [a for a in active(adrs) if not only or any(fnmatch.fnmatch(a["file"], pat) for pat in only)]


def start(root: Path, d: Path, spec_dir: Path, base_ref: str, lint: bool = False, only: list | None = None) -> dict:
    """lint은 `adr-lint` skill의 전체 검사다. only는 그때 볼 파일 이름 패턴이다."""
    targets = targets_of(base_adrs(root, d, merge_base(root, base_ref)), only or [])
    if only and not targets:
        raise AdrError(f"--only에 맞는 유효한 ADR이 없다: {only}")
    path = spec_dir / RELATIONS
    path.parent.mkdir(parents=True, exist_ok=True)
    data = {"base_ref": base_ref, "read": [], "findings": [], "decisions": {}}
    if lint:
        data = {"lint": True, "only": only or [], **data}
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return {"path": str(path), "adr_dir": d.relative_to(root).as_posix(), "count": len(targets), "adrs": targets}


def _squash(s) -> str:
    return re.sub(r"\s+", " ", str(s or "")).strip()


def decision(body: str) -> str:
    m = re.search(r"^## Decision\s*$(.*?)(?=^## |\Z)", body, re.M | re.S)
    return m.group(1) if m else ""


def decision_blocks(body: str) -> list[str]:
    """Decision 절을 문단과 목록 항목으로 나눈다. 소제목은 뺀다."""
    blocks, cur, fence = [], [], False
    for line in decision(body).splitlines():
        if line.lstrip().startswith("```"):
            fence = not fence
        heading = not fence and line.startswith("#")
        item = not fence and re.match(r"^([-*]|\d+\.) ", line)
        if not fence and (not line.strip() or item or heading):
            blocks.append(cur)
            cur = []
        if line.strip() and not heading:
            cur.append(line)
    blocks.append(cur)
    return [_squash("\n".join(b)) for b in blocks if b]


def _decision_problems(name: str, old_text: str, new_body: str, decisions: list) -> list[str]:
    """Decision의 문단을 모두 판정했고, 살아 있는 결정이 새 ADR의 Decision에 있는지 본다.

    살아 있는 결정은 옛 ADR의 Decision 밖에도 있을 수 있다.
    """
    old, new, out, quotes = _squash(old_text), _squash(decision(new_body)), [], []
    for e in decisions:
        q, state = _squash(e.get("quote")), e.get("state")
        quotes.append(q)
        if not q or q not in old:
            out.append(f"{name}: decisions의 인용이 ADR에 없다: {q[:40]}")
        if state not in STATES:
            out.append(f"{name}: decisions의 state는 {sorted(STATES)} 중 하나다")
        rewritten = _squash(e.get("rewritten"))
        if state == "alive" and (rewritten or q) not in new:
            out.append(f"{name}: 살아 있는 결정이 새 ADR의 Decision에 없다: {(rewritten or q)[:40]}")
    out += [f"{name}: Decision에서 판정하지 않은 문단이 있다: {b[:40]}"
            for b in decision_blocks(split(old_text)[1]) if not any(q and q in b for q in quotes)]
    return out


def check(root: Path, d: Path, spec_dir: Path, gate: bool = False) -> list[str]:
    """gate는 Root Sync를 닫을 때다. 전체 검사의 느슨한 조건을 받아들이지 않는다."""
    path = find_relations(spec_dir)
    if path is None:
        return [f"{RELATIONS}이 없다. adr-start부터 한다"]
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        return [f"{path.name}을 읽지 못했다: {exc}"]
    before, now = base_adrs(root, d, merge_base(root, data["base_ref"])), working_adrs(d)

    lint = data.get("lint") is True
    if gate and lint:
        return ["전체 검사의 기록으로 Root Sync를 닫을 수 없다. adr-start부터 한다"]

    targets = targets_of(before, data.get("only", []) if lint else [])
    out = [f"{f.name}: 정식 ADR로 옮기지 않은 초안이다" for f in sorted((path.parent / DRAFTS).glob("*.md")) if lint]
    out += [f"{n}: 읽지 않았다" for n in sorted({a["file"] for a in targets} - set(data.get("read", [])))]

    changed: dict[str, set] = {}
    for i, f in enumerate(data.get("findings", []), start=1):
        adr = f.get("adr")
        if adr not in before:
            out.append(f"findings {i}({adr}): 작업 전에 없던 ADR이다")
            continue
        if not _squash(f.get("quote")) or _squash(f["quote"]) not in _squash(before[adr]):
            out.append(f"findings {i}({adr}): 인용한 문장이 ADR에 없다")
        changed.setdefault(adr, set()).add(f.get("by"))

    for adr, bys in changed.items():
        by = next(iter(bys))
        if len(bys) > 1:
            out.append(f"{adr}: 대체한 ADR을 하나로 모은다: {sorted(map(str, bys))}")
        elif by not in now or (by in before and not lint) or (by not in before and parse(now[by])["status"] != "accepted"):
            out.append(f"{adr}: by는 이 작업에서 쓴 accepted ADR이다: {by}")
        elif by == adr or parse(now[by])["status"] in (None, "proposed"):
            out.append(f"{adr}: by로 쓸 수 없는 ADR이다: {by}")
        else:
            out += _decision_problems(adr, before[adr], parse(now[by])["body"],
                                      data.get("decisions", {}).get(adr, []))
        if parse(now.get(adr, ""))["by"] != by:
            out.append(f"{adr}: Status가 superseded by {by}가 아니다")

    for name, old in before.items():
        new = now.get(name)
        if new is None:
            out.append(f"{name}: 지워졌거나 이름이 바뀌었다")
            continue
        if new == old:
            continue
        if name not in changed:
            out.append(f"{name}: findings에 없는데 고쳤다")
        (old_head, old_body), (new_head, new_body) = split(old), split(new)
        if new_body != old_body:
            out.append(f"{name}: 본문이 바뀌었다")
        left = [l for l in new_head.splitlines() if not l.startswith("- Status:")]
        for line in (l for l in old_head.splitlines() if not l.startswith("- Status:")):
            if line in left:
                left.remove(line)
            else:
                out.append(f"{name}: 머리말의 줄이 사라졌다: {line}")
        out += [f"{name}: 머리말에 더할 수 없는 줄이다: {l}" for l in left if l.strip() and not l.startswith(_NOTE)]
        was, is_ = parse(old)["status"], parse(new)["status"]
        if was != is_ and (was, is_) != ("accepted", "superseded"):
            out.append(f"{name}: Status를 {was}에서 {is_}로 바꿨다")

    for name, text in now.items():
        if before.get(name) != text:
            # 머리말의 옛 줄은 고칠 수 없으므로 이번에 생긴 문제만 본다.
            known = format_problems(name, before[name], set(now)) if name in before else []
            out += [x for x in format_problems(name, text, set(now)) if x not in known]
            if name not in before and parse(text)["partial"]:
                out.append(f"{name}: 부분 대체를 쓰지 않는다")
    return out


def viewer_problems(root: Path, d: Path) -> list[str] | None:
    """log4brains가 읽은 상태를 본다. 설치돼 있지 않으면 None. 실패해도 종료 코드가 0이라 결과 파일로 판정한다."""
    exe = shutil.which("log4brains")
    if exe is None:
        return None
    with tempfile.TemporaryDirectory() as tmp:
        try:
            subprocess.run([exe, "build", "--out", f"{tmp}/out"], cwd=root, capture_output=True, text=True,
                           timeout=300, env={**os.environ, "CI": "1"})
        except subprocess.TimeoutExpired:
            return ["log4brains build가 5분 안에 끝나지 않았다"]
        result = next(Path(tmp).glob("out/data/*/adrs.json"), None)
        if result is None:
            return ["log4brains가 사이트를 만들지 못했다"]
        shown = {a["slug"]: a["status"] for a in json.loads(result.read_text(encoding="utf-8"))}
    out = []
    for name, text in working_adrs(d).items():
        want, got = parse(text)["status"], shown.get(name[:-3])
        if got != want:
            out.append(f"{name}: log4brains가 {want}를 {got}로 읽는다")
    return out
