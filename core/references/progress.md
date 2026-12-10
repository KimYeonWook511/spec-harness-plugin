# 진행 표시

skill이 지금 어느 단계에서 무엇을 하는지 화면에 보이게 하는 기록이다. 메인 에이전트가 `progress`로 남기고, 화면(mod)은 읽기만 한다. 게이트가 아니다. 단계를 열고 닫는 판단은 `workflow-checklist.json`과 각 검사 명령이 한다.

---

## 부르는 법

```bash
python3 "<EXEC>" progress <work> <단계> start --workflow <workflow> [--note "<지금 하는 일>"]
python3 "<EXEC>" progress <work> <단계> done
python3 "<EXEC>" progress <임시 이름> <단계> start --rename <work>
```

- 단계에 들어갈 때 `start`, 마칠 때 `done`을 부른다. `--workflow`는 그 작업을 처음 기록할 때만 넣는다.
- 회차(Review, Design Review, Analyze)나 phase(Execution)가 바뀌면 같은 단계를 `--note`와 함께 다시 `start`한다. 예: `--note "2회차 · 이어 보기"`, `--note "phase 2"`.
- 앞 단계로 되돌아가 `start`하면 그 뒤 단계는 `pending`으로 돌아간다.
- `--rename`은 이름이 정해지기 전에 남긴 기록을 옮긴다. 옮길 이름에 이미 기록이 있으면 거절한다.
- 사용자에게 묻지 않고 부른다. 실패해도 작업을 멈추지 않는다.

`<work>`와 `<workflow>`는 skill마다 다르다. 각 `SKILL.md`의 "진행 표시"에 있다.

---

## 기록

메인 체크아웃의 `.spec-harness/run/progress.json`이다. worktree 안에서 불러도 같은 파일을 쓴다. `.spec-harness/run/`은 `.gitignore` 대상이다.

```json
{
  "active": "F09-coupon",
  "works": {
    "F09-coupon": {
      "workflow": "feature", "skill": "feature",
      "current": "Review", "note": "2회차 · 이어 보기",
      "cwd": "/path/to/worktree", "spec_dir": "/path/to/worktree/features/F09-coupon",
      "updated_at": "2026-12-10T14:03:11+09:00",
      "stages": [
        { "title": "Interview", "status": "completed", "started_at": "…", "done_at": "…" },
        { "title": "Review", "status": "in_progress", "started_at": "…" },
        { "title": "Freeze", "status": "pending" }
      ]
    }
  }
}
```

| 키 | 뜻 |
| --- | --- |
| `active` | 마지막으로 기록한 작업 |
| `skill` | 사용자가 부르는 skill 이름. 화면은 `spec-harness:<skill>`로 쓴다 |
| `current` | 마지막으로 `start`나 `done`한 단계 |
| `note` | 지금 하는 일 한 줄. `start`에만 있고 `done`하면 지운다 |
| `cwd` | 마지막으로 부른 작업 공간의 루트 |
| `spec_dir` | spec 폴더. 아직 없으면(run의 Interview) 키가 없다 |
| `stages[].status` | `pending`, `in_progress`, `completed` |

모든 단계가 `completed`인 작업은 끝난 작업이다. 단계마다 하는 일 한 줄은 `<CORE_DIR>/stages.json`의 `summary`에 있다.

---

## 화면

이름은 `spec-harness:<skill>`로 쓴다. 기록 파일이 없거나 진행 중인 작업이 없으면 아무것도 보이지 않는다. 보여 줄 작업은 세션의 작업 폴더와 `cwd`가 같은 작업이고, 없으면 `active`다.

**한 줄 띠** (입력창 위)

```
spec-harness:feature › F09-coupon › Review (6/7) — 2회차 · 이어 보기 · HIGH 1
spec-harness:run › login-retry › Execution (8/10) — phase 2 · step 3/5
```

- `(6/7)`은 `current`의 순서와 단계 수다.
- `—` 뒤는 `note`와 "지금" 내용이다. "지금"은 도구 호출에서 채운다: 질문(`AskUserQuestion`), 문서 쓰기(`Write`·`Edit`의 경로), 검사관(`Agent`·`SendMessage`), `execute.py` 명령.
- 남은 발견 수는 검사 결과 파일(`review.json`·`review-design.json`·`analysis.json`), Execution의 step은 phase index(`phases/<phase>/index.json`)에서 읽는다. 둘 다 `spec_dir` 아래에 있다.
- 단계가 없는 skill(`adr-lint`, `update` 등)은 이름과 "지금"만 보인다.

**패널** (대화 옆, 명령으로 연다)

```
spec-harness:feature  F09-coupon
 ✓ Interview   원하는 결과·핵심 흐름·만들지 않는 것을 묻는다
 ✓ Specify     작업 공간과 checklist를 만들고 spec.md를 쓴다
 ▶ Review      검사관 넷이 기능 spec을 검사한다
     2회차 · 이어 보기   약속 … 보는 중   경계 ✓   추적성·접근: 발견 없음
     남은 발견  CRITICAL 0 · HIGH 1 · MEDIUM 2
 ○ Freeze      동결 조건을 확인하고 버전 태그를 만든다
 지금: 약속 검사관이 고친 곳의 git diff를 보는 중
```

- `✓`는 `completed`, `▶`는 `in_progress`, `○`는 `pending`이다.
- 패널만 끌 수 있게 플러그인 설정(`userConfig`)에 켜고 끄는 옵션을 둔다.
- 메인이 무슨 생각을 하는지, 검사관이 문서의 어디를 읽는지는 보이지 않는다. 보이는 것은 단계, 도구 호출, 결과 파일의 숫자까지다.
