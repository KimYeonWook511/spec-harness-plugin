# 진행 표시

skill이 지금 어느 단계에서 무엇을 하는지 화면에 보이게 한다. 메인 에이전트가 `mods-display`로 지금 단계를 남기고, mod(Claude Code의 화면 확장)가 진행 띠와 진행 패널에 그린다. 단계가 끝났는지는 `workflow-checklist.json`에 있다.

---

## 부르는 법

```bash
python3 "<EXEC>" mods-display <work> <단계> --workflow <workflow> [--note "<지금 하는 일>"] [--done]
python3 "<EXEC>" mods-display <임시 이름> <단계> --rename <work>
```

- 단계에 들어갈 때 부른다. 그 앞의 작성 단계 중 끝나지 않은 것을 `completed`로 두고 출력의 `completed`에 적는다. 검사 단계·`set-stage` 단계는 건드리지 않는다. `--workflow`는 그 작업을 처음 기록할 때만 넣는다.
- 작성 단계를 마치고 다음 단계로 바로 가지 않으면 그 단계 이름에 `--done`을 붙여 부른다. 그 단계도 `completed`가 되어, 다음 세션이 그 단계를 다시 열지 않는다.
- Execution은 phase가 바뀌면 `--note "phase 2"`처럼 다시 부른다. 검사 단계(Review, Design Review, Analyze)의 회차는 화면이 결과 파일의 `previous_rounds`에서 세므로 `--note`가 필요 없다.
- `--rename`은 이름이 정해지기 전에 남긴 기록을 옮긴다. 옮길 이름에 이미 기록이 있으면 거절한다.
- 사용자에게 묻지 않고 부른다. 실패해도 작업을 멈추지 않는다.

`<work>`와 `<workflow>`는 skill마다 다르다. 각 `SKILL.md`의 "진행 표시"에 있다.

---

## 기록

작업마다 메인 체크아웃의 `.spec-harness/run/mods-display/<work>.json` 한 파일이다. worktree 안에서 불러도 이 폴더에 쓴다. `.spec-harness/run/`은 `.gitignore` 대상이라 커밋되지 않는다. 각 작업은 자기 파일만 쓰므로 여러 세션이 동시에 기록해도 부딪히지 않는다.

```json
{
  "workflow": "harness", "skill": "run",
  "current": "Execution", "note": "phase 2",
  "cwd": "/path/to/worktree", "spec_dir": "/path/to/worktree/docs/spec-harness/specs/login-retry",
  "updated_at": "2026-12-10T14:03:11+09:00"
}
```

| 키 | 뜻 |
| --- | --- |
| `skill` | 사용자가 부르는 skill 이름. 화면은 `spec-harness:<skill>`로 쓴다 |
| `current` | 지금 단계 |
| `note` | 지금 하는 일 한 줄. 다음 기록에서 넣지 않으면 지워진다 |
| `cwd` | 마지막으로 부른 작업 공간의 루트 |
| `spec_dir` | spec 폴더. 아직 없으면(run의 Interview) 키가 없다 |

진행 중인 작업의 파일만 남는다. 기록할 때 spec 폴더가 사라졌거나 checklist의 모든 단계가 `completed`인 작업의 파일을 지운다. `--rename`은 파일 이름을 바꾼다.

---

## 화면

이름은 `spec-harness:<skill>`로 쓴다. 세션마다 자기 작업만 보인다. 같은 저장소에서 F01·F02·F03을 세 세션으로 돌려도 각 창에는 그 세션의 작업이 보인다.

- 이 세션의 메인 에이전트가 `mods-display`에 성공하면, 출력의 `work`가 이 세션의 작업이 된다.
- 이 세션이 아직 기록하지 않았으면, 세션 폴더에서 기록한 진행 중인 작업이 하나뿐일 때 그것을 보인다. 새 세션이나 요약된 대화에서 이어 갈 때 비지 않게 한다. 메인 체크아웃의 세션은 그 아래 worktree의 작업을 고르지 않는다. 다른 세션이 하는 작업일 수 있어서다.
- 고를 작업이 없거나 그 작업이 끝났으면 아무것도 보이지 않는다.

화면이 읽는 것:

| 무엇 | 어디서 |
| --- | --- |
| 작업, 지금 단계, 지금 하는 일, 위치 | `mods-display/<work>.json` |
| 단계가 끝났는지 | `<spec_dir>/workflow-checklist.json`. 없으면(Interview) 모두 끝나지 않은 것으로 본다 |
| 단계 목록과 단계마다 하는 일 한 줄 | `<CORE_DIR>/stages.json`의 `stages[].summary` |
| 회차와 남은 발견 수 | `<spec_dir>`의 검사 결과 파일(`review.json`·`review-design.json`·`analysis.json`)의 `findings`·`previous_rounds`와 처리(`disposition`) |
| 검사관이 도는 중인지 | checklist의 그 단계 `inspected_at`이 결과 파일을 쓴 시각보다 늦으면 검사 중이다 |
| Execution의 step | `<spec_dir>/phases/index.json`과 `phases/<phase>/index.json` |

기록된 단계가 checklist에서 이미 `completed`면 아직 끝나지 않은 첫 단계를 지금 단계로 보고 `note`는 버린다.

**진행 띠** (입력창 위 한 줄)

```
spec-harness:feature › F09-coupon › Review (6/7) — 2회차 처리 중 · HIGH 1
spec-harness:run › login-retry › Execution (8/10) — phase 2 · step 3/5
```

- `(6/7)`은 지금 단계의 순서와 단계 수다.
- `—` 뒤는 검사 단계면 회차와 그 상태(아래 회차 규칙), 처리하지 않은 CRITICAL·HIGH 수, 그 밖의 단계는 `note`와 Execution의 step, 그리고 "지금"이다. "지금"은 메인 에이전트의 도구 호출에서 채운다: 질문(`AskUserQuestion`), 문서 쓰기(`Write`·`Edit`의 경로), 에이전트(`Agent`·`SendMessage`), `execute.py` 명령. turn이 끝나면 지운다.
- 단계가 없는 skill(`adr-lint`, `update` 등)은 turn이 도는 동안 이름과 "지금"만 보인다.

**진행 패널** (대화 옆. 띠 끝의 `패널 열기` 버튼이나 `/spec-harness-panel`로 연다)

```
spec-harness:feature  F09-coupon

✅ Interview  원하는 결과·핵심 흐름·만들지 않는 것을 묻는다

✅ Specify    작업 공간과 checklist를 만들고 spec.md를 쓴다

🔄 Review     검사관 넷이 기능 spec을 검사한다
  ├ ✅ 1회차 — CRITICAL 1 · HIGH 2 · MEDIUM 1 (고침 3 · 거절 1)
  └ 🔄 2회차 — 처리 중 · 3개 중 1개 남음 — HIGH 1 · MEDIUM 2

⬜ Freeze     동결 조건을 확인하고 버전 태그를 만든다

지금: 약속 검사관에게 보내는 중
```

- `✅`는 checklist에서 `completed`인 단계, `🔄`는 지금 단계, `⬜`는 아직 시작하지 않은 단계다.
- 지금 단계 아래에 가지로 붙는 것: 검사 단계는 회차마다 한 줄, 그 밖의 단계는 `note`와 Execution의 step. 끝난 검사 단계에는 `N회차에서 닫음` 한 줄이 남는다.
- 회차는 셋 중 하나다. 끝난 회차는 `✅`와 발견 수, 처리 방향별 수를 보인다.

  | 상태 | 언제 |
  | --- | --- |
  | `🔄 검사 중` | 검사관을 띄운 뒤 결과 파일이 아직 쓰이지 않았다 |
  | `🔄 처리 중` | 처리 방향을 정하지 않은 발견이 남았다 |
  | `✅` | 모든 발견의 처리 방향을 정했다 |
- 언제 여는지는 플러그인 설정 `panel`(`/config`의 spec-harness 진행 패널)이 정한다.

  | 값 | 동작 |
  | --- | --- |
  | `button` (기본) | 버튼이나 명령으로만 연다 |
  | `auto` | 세션이 작업을 처음 기록할 때 저절로 연다. 한 세션에 한 번이라 닫으면 다시 열지 않는다. 터미널이 144칸보다 좁으면 넓힐 때까지 기다린다 |
  | `off` | 버튼과 명령이 없고 진행 띠만 남는다 |
- 메인이 무슨 생각을 하는지, 검사관이 문서의 어디를 읽는지는 보이지 않는다. 보이는 것은 단계, 도구 호출, 결과 파일의 숫자까지다.
