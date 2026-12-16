# spec-harness

명세를 먼저 확정하고, 확정된 명세대로 구현하게 하는 Claude Code 플러그인.

- 먼저 사용자가 원하는 것을 찾고, 그다음 정해진 결과에서 거꾸로 거슬러 오며 세부를 채운다.
- 틀리면 데이터·돈·권한이 깨지는 값(위험영역)은 추측으로 채우지 않는다. 근거를 인용할 수 없으면 사용자에게 묻는다.
- 추천이 하나뿐이고 대가가 작은 것은 에이전트가 정하고, 단계를 닫기 전에 "제가 정한 것"으로 한 번에 보여 확인받는다. 정한 것마다 근거를 문서 인용으로 남기고, 돈·데이터에 닿는 정한 것은 다음 검사에서 결정 검사관이 이유를 모른 채 다시 대조한다. 질문은 막으려는 피해부터 정해진 틀로 쓴다([asking.md](core/references/asking.md)).
- 일어날 법한 상황만 묻는다. "사람은 이 시스템의 화면·API로만 행동한다" 같은 환경 전제를 깨야 생기는 상황은 묻지 않고 `운영 정책에 맡김(전제 N)`으로 한 줄 남긴다([premises.md](core/references/premises.md)).
- 작업을 커밋 하나 크기의 step으로 나누고, step마다 통과 기준(Acceptance Criteria, AC)으로 적은 명령을 실행해 통과했는지 정한다.
- 구현한 에이전트와 검토하는 에이전트가 다르다.

---

## 어떤 skill을 쓰나

| 상황 | skill | 만드는 것 |
| --- | --- | --- |
| 한 저장소 안에서 명세부터 구현까지 | [`/spec-harness:run`](skills/run/SKILL.md) | 내부 spec |
| 여러 저장소(서버·앱)가 한 제품을 만든다: docs 저장소에서 무엇을 만들지 확정·동결 | [`/spec-harness:feature`](skills/feature/SKILL.md) | 기능 spec |
| 위의 구현 저장소에서 동결된 기능 spec을 가져와 구현 | [`/spec-harness:implement`](skills/implement/SKILL.md) | 구현 spec |
| 끝난 작업의 실행 기록에서 반복되는 실패 찾기 | [`/spec-harness:retro`](skills/retro/SKILL.md) | 규칙 수정 제안 |
| 저장소의 설계 결정 기록(루트 ADR)이 지금 코드와 맞는지 검사하고 낡은 것 고치기 | [`/spec-harness:adr-lint`](skills/adr-lint/SKILL.md) | ADR만 고치는 PR |
| 흐름과 내가 개입할 지점 안내 | [`/spec-harness:guide`](skills/guide/SKILL.md) | |
| 플러그인을 업데이트한 뒤 저장소의 설정과 문서를 새 버전에 맞추기 | [`/spec-harness:update`](skills/update/SKILL.md) | 고친 설정과 문서 |

기능 spec은 모든 저장소가 함께 지킬 내용을, 구현 spec은 그것을 한 저장소에서 만드는 방법을, 내부 spec은 기능 spec 없이 한 저장소 안에서 하는 작업을 정한다. 자세한 뜻은 [용어](skills/run/SKILL.md#용어)에 있다.

---

## run — 한 저장소 안에서

```mermaid
flowchart TD
    A["요청"] --> S1["1 Interview<br>원하는 것 찾기"]
    S1 --> S2["2 Specify<br>spec.md 작성"]
    S2 --> S3["3 Clarify<br>결과에서 거슬러 채우기"]
    S3 --> S4["4 Scenarios<br>확인 방법 확정"]
    S4 --> S5["5 Design<br>설계 · phase 구성"]
    S5 --> FZ{{"동결<br>요구 · 불변 시나리오"}}
    FZ --> S6["6 Steps<br>step 분해 · AC"]
    S6 --> S7["7 Analyze<br>검사관 여섯"]
    S7 --> G{{"close-analyze<br>CRITICAL 처리 · 정한 것 확인 · step 형식"}}
    G --> S8["8 Execution<br>step마다 구현 → 검토 → 커밋"]
    S8 --> S9["9 Root Sync<br>루트 문서 반영 · PR 열기"]
    S9 --> S10["10 PR Review<br>사람이 검토"]
    S10 --> S11["11 Archive<br>내부 spec 문서 보관"]
    S11 --> M["머지"]

    S3 -.원하는 것이 바뀜.-> S1
    S4 -.모호함 발견.-> S3
    S5 -.새 경합·복구 상황.-> S4
```

| 묶음 | 단계 | 하는 일 |
| --- | --- | --- |
| 명세 | [1 Interview](core/references/stages/interview.md) | 기존 코드·문서를 읽고, 가능성을 넓혀 보며 사용자가 원하는 것을 찾는다. 끝에 환경 전제를 한 번 확인한다 |
| | [2 Specify](core/references/stages/specify.md) | 작업 공간을 만들고 찾은 것을 `spec.md`에 요구와 완료 기준으로 쓴다 |
| | [3 Clarify](core/references/stages/clarify.md) | 정해진 결과에서 거꾸로 거슬러 오며 세부와 예외를 사용자와 정한다. 누가·무엇이 그 상황을 만드는지 짚을 수 있는 것만 묻는다 |
| | [4 Scenarios](core/references/stages/scenarios.md) | 요구마다 어떻게 확인할지 정한다 |
| | [5 Design](core/references/stages/design.md) | 설계 문서와 phase(한 번에 통합하고 검증할 단위)를 정한다. 여기서 요구와 꼭 지킬 시나리오(`불변`)를 고정한다(동결) |
| 변환·검증 | [6 Steps](core/references/stages/steps.md) | step으로 나누고 step마다 AC를 쓴다 |
| | [7 Analyze](core/references/stages/analyze.md) | 검사관 여섯이 문서를 나눠 검사한다 |
| 실행 | [8 Execution](core/references/stages/execution.md) | 실행 워크플로가 step마다 구현 → AC → 검토 → 커밋을 돈다 |
| | [9 Root Sync](core/references/stages/root-sync.md) | 저장소의 지금 상태를 적는 문서(루트 문서: ADR, API 명세 등)에 반영하고 PR을 연다. 리뷰어는 코드와 갱신된 루트 문서를 함께 본다 |
| | [10 PR Review](core/references/stages/pr-review.md) | 사람이 PR을 검토한다. 리뷰 반영으로 루트 문서가 담는 내용이 바뀌면 그 부분만 다시 맞춘다 |
| | [11 Archive](core/references/stages/archive.md) | step마다 남은 실행 기록을 한 파일로 모으고, 내부 spec 폴더를 `_archive/`로 옮겨 같은 PR에 커밋한다 |

어느 단계에서든 원하는 결과, 핵심 흐름, 만들지 않는 것이 바뀌어야 하면 Interview로 되돌아가 그 부분만 다시 찾는다.

명세 묶음은 며칠에 걸쳐 진행해도 된다. 진행 상태는 내부 spec 폴더의 `workflow-checklist.json`에 남고, 다음 세션은 끝나지 않은 단계부터 이어 간다.

### 게이트

조건을 채우지 못하면 다음으로 넘어가지 않는 지점을 게이트라고 한다. 내가 언제 답하고 막히면 무엇을 하는지는 [사용 안내](skills/guide/SKILL.md#언제-내가-답해야-하나)에, 게이트 전체와 막는 방법은 [게이트 표](core/references/conventions.md#게이트--무엇이-막나)에 있다.

| 어디서 | 넘어가려면 | 누가 막나 |
| --- | --- | --- |
| Interview | 찾은 것(원하는 결과, 핵심 흐름, 만들지 않는 것)을 보고 "이거다"라고 답했다 | 사용자 |
| Clarify | 위험영역 가운데 정하지 않은 것이 없다 | 에이전트 |
| Scenarios | 요구와 완료 기준마다 확인 방법이 있다 | 에이전트 |
| Design | 설계가 저장소 규칙을 지킨다. 동결해도 되는지 답했다 | 에이전트, 사용자 |
| Analyze | 가장 심각한 발견(CRITICAL)이 사라졌거나, 이유를 남기고 그대로 두기로 했거나, 에이전트가 정한 것을 사용자가 확인했다. 돈·데이터에 닿는 정한 것은 결정 검사를 통과했다. 작성한 문서를 검토했다 | 검사관과 스크립트, 사용자 |
| Execution 시작 | 앞 단계가 모두 끝났고 검사한 뒤 문서를 고치지 않았다. 실행을 승인했다 | 스크립트, 사용자 |
| step마다 | AC를 통과하고 reviewer가 승인했다. 3번 안에 끝났다 | 실행 워크플로 |
| Root Sync | 이 작업이 바꾼 옛 ADR을 처리했다 | 스크립트 |
| Archive | 리뷰가 끝났다고 답했다 | 사용자 |
| 머지 | Archive가 끝나고 옮긴 문서를 커밋했다 | hook(`merge.agent` 설정을 따른다) |

### Analyze — 검사관 여섯

| 검사관 | 보는 것 |
| --- | --- |
| [traceability](agents/analyzer-traceability.md) | 요구 → 시나리오 → step → AC 연결이 끊긴 곳 |
| [domain](agents/analyzer-domain.md) | 엔티티 식별 · 상태 전이 · 위험영역 |
| [concurrency](agents/analyzer-concurrency.md) | 동시 요청 결과 · 멱등 · 실패 뒤 되돌림 |
| [access](agents/analyzer-access.md) | 누가 부를 수 있나 · 남의 데이터가 보이나 |
| [rules](agents/analyzer-rules.md) | `CLAUDE.md`와 저장소 규칙 위반 |
| [clarity](agents/analyzer-clarity.md) | 측정 기준 없는 요구 · 읽는 사람마다 다르게 만들 문장 |

발견마다 어떤 상황에서 무엇이 잘못되는지를 적는다. 검사관이 함께 지키는 규칙은 [analyzer-guide.md](core/references/analyzer-guide.md)에, 검사관마다 무엇을 찾고 얼마나 심각하게 보는지는 [analyze.md](core/references/stages/analyze.md)에 있다.

고친 뒤에는 그 발견을 낸 검사관이 고친 곳만 다시 본다. 첫 회차 뒤 고친 것이 있으면 닫기 전에 새 검사관 여섯이 전체를 한 번 더 보고, 이때는 CRITICAL·HIGH만 올린다. MEDIUM·LOW만 남으면 멈추고 기록만 남길지 묻는다. 회차와 끝내는 기준은 [analyze.md](core/references/stages/analyze.md)에 있다.

문구는 검사관이 보지 않는다. 닫기 직전에 [doc-polisher](agents/doc-polisher.md)가 `CLAUDE.md`의 문서 작성 규칙으로 문장을 한 번 보고 고칠 곳을 보고한다. 뜻이 바뀌지 않는 것은 고치고 알리며, 뜻이 바뀌는 것만 사용자에게 묻는다. 다시 검사하지 않는다([문장 다듬기](core/references/stages/polish.md)).

에이전트가 묻지 않고 정한 것 가운데 돈·데이터에 닿는 것은 [decision-checker](agents/decision-checker.md)가 정한 이유를 모른 채 시나리오·계약·외부 서비스 문서·바깥 제한과 다시 대조한다. 어긋남이 없어야 닫힌다([결정 검사](core/references/stages/analyze.md#결정-검사)).

feature의 Review와 implement의 Design Review도 같은 방식으로 돈다. 무엇을 찾고 얼마나 심각하게 볼지는 각 단계 문서가 정한다.

### Execution — step 하나가 도는 방식

```mermaid
flowchart TD
    PF["preflight<br>실행 전 검사"] --> D["developer<br>구현 · AC 실행"]
    D -->|AC 실패| R1["재시도<br>step당 최대 3회"]
    D -->|AC 통과| V["reviewer<br>변경 검토 · AC 결과 대조"]
    V -->|다시| R1
    R1 --> D
    V -->|승인| C["committer<br>커밋"]
    C --> RC["recorder<br>상태 기록"]
    RC --> N{"다음 step?"}
    N -->|있음| D
    N -->|없음| F["finalizer<br>phase 닫기 · push"]
    D -->|막힘| X["멈추고 사람에게 보고"]
    V -->|막힘| X
```

멈춘 step은 사람이 원인을 고치고 `execute.py reset-step`으로 되돌려야 다시 돈다. 같은 실패를 반복하지 않기 위해서다.

---

## 저장소를 나눌 때 — feature · implement

```mermaid
flowchart TB
    subgraph DOCS["docs 저장소 — feature"]
        direction LR
        F1["기능 목록<br>PRD → F01, F02 …"] --> F2["기능 spec<br>요구 · 시나리오"]
        F2 --> F3["계약"]
        F3 --> F4["Review<br>검사관 넷"]
        F4 --> TAG{{"동결<br>태그 F01-v1"}}
    end
    subgraph SRV["서버 저장소 — implement"]
        direction TB
        S1["가져오기<br>upstream/ 읽기만"] --> S2["구현 spec<br>범위 · 검증 매핑 · 설계"]
        S2 --> S3["Design Review"]
        S3 --> S4["Steps · Analyze · 실행"]
    end
    subgraph APP["앱 저장소 — implement"]
        direction TB
        A1["가져오기"] --> A2["… 같은 흐름"]
    end
    TAG --> S1
    TAG --> A1
    S3 -.지킬 수 없는 요구.-> F2
```

기능 spec은 저장소 사이 경계의 모양(계약: API, 오류 코드, 요청 규칙)과 서버 밖에서 보이는 약속(이 조건이면 반드시 무엇이 된다, 이 경우에는 무엇이 되지 않는다)만 docs 저장소에서 한 번 정한다. 내부 상태, 처리 방법, 재시도, 화면 이동은 각 구현 저장소가 정하고, 약속을 지키는 한 바꿔도 기능 변경이 아니다([나누는 선](skills/feature/SKILL.md#나누는-선)). 각 구현 저장소는 그 버전을 읽기만 하고, 어떻게 만들지를 구현 spec에 정한다. 구현하다 기능 spec을 바꿔야 하면 docs 저장소에 변경을 요청해 버전을 올리고 다시 가져온다. 작업 중에 구현을 다시 확인해야 하는 새 버전(major)이 나오면, 실행 직전에 멈추고 지금 다시 가져올지 이번 작업을 마친 뒤 새 작업으로 반영할지 묻는다. 동작이나 계약이 바뀌지 않는 내부 작업(리팩터, 성능, 로깅)은 구현 저장소에서 `/spec-harness:run`으로 내부 spec을 만들어 한다.

| feature 단계 | 하는 일 |
| --- | --- |
| [0 기능 목록](skills/feature/SKILL.md#0-기능-목록) | PRD를 기능으로 나누고 기능 사이의 경계를 정한다 |
| [1 Interview · 2 Specify · 3 Clarify · 4 Scenarios](skills/feature/SKILL.md#1-interview) | run의 같은 단계와 같다. 링크한 곳에 다른 점이 있다 |
| [5 Contract](skills/feature/references/contract.md) | 계약을 쓰고, 이번 기능의 용어를 용어집에 더한다 |
| [6 Review](skills/feature/references/review.md) | 검사관 넷(추적성 · 약속 · 접근 · 경계)이 기능 spec과 계약을 함께 검사한다 |
| [7 Freeze](skills/feature/references/freeze.md) | openapi가 계약과 맞는지 보고, 버전 태그를 붙여 동결한다 |
| [기능 변경](skills/feature/references/change.md) | 동결한 기능 spec을 고쳐 새 버전을 낸다. 의존하는 기능이나 모든 기능이 함께 쓰는 문서(용어집, openapi)가 바뀐 뒤 이 기능이 그대로 맞는지 보는 재확인도 여기서 한다 |

| implement 단계 | 하는 일 |
| --- | --- |
| [1 Import](skills/implement/SKILL.md#1-import) | 동결된 기능 spec의 버전을 기능 인터뷰 기록과 함께 가져온다. 이 저장소가 이미 구현한 버전이 있으면 그 뒤로 바뀐 요구와 시나리오를 알려 준다 |
| [2 Scope](skills/implement/SKILL.md#2-scope) | 이번 PR이 맡을 요구를 정하고, 화면이 있으면 정상 흐름을 먼저 정한다 |
| [3 Clarify](skills/implement/SKILL.md#3-clarify) | 기능 spec이 구현 저장소에 맡긴 것에서 출발해 이 저장소 안의 세부와 예외를 정한다. 가져온 문서와 공통 처리 문서에 답이 있으면 묻지 않는다 |
| [4 Verification](skills/implement/references/verification.md) | 가져온 시나리오마다 무엇으로 확인할지 정한다 |
| [5 Design](skills/implement/SKILL.md#5-design) | 어떻게 만들지 설계하고 phase를 정한다 |
| [6 Design Review](skills/implement/references/design-review.md) | 검사관이 설계를 검사한다 |
| [7 Steps](skills/implement/SKILL.md#7-steps) | step으로 나누고 step마다 AC를 쓴다 |
| [8 Analyze](skills/implement/SKILL.md#8-analyze) | 검사관이 step까지 포함한 문서를 검사한다 |
| [9 Execution · 10 Root Sync · 11 PR Review · 12 Archive](skills/implement/SKILL.md#912-execution--root-sync--pr-review--archive) | run의 같은 단계와 같다. 링크한 곳에 다른 점이 있다 |

---

## 진행 띠와 진행 패널

`/spec-harness:run`·`/spec-harness:feature`·`/spec-harness:implement`를 쓰는 동안 입력창 위 한 줄에 지금 어느 작업의 어느 단계에서 무엇을 하는지 보인다.

```
spec-harness:feature › F09-coupon › Review (6/7) — 2회차 처리 중 · HIGH 1 · 에이전트 feature-analyzer-promise: 약속 검사
```

괄호는 지금 단계의 순서와 단계 수다. `—` 뒤에는 회차와 그 상태(검사 중·처리 중·처리 끝), 아직 처리하지 않은 CRITICAL·HIGH 발견 수, Claude가 지금 부른 도구(질문, 문서 쓰기, 에이전트)가 붙는다. 창마다 그 세션이 하는 작업만 보이므로 같은 저장소에서 기능 여럿을 여러 창으로 돌려도 섞이지 않는다. 모든 단계가 끝나면 사라진다.

띠 끝의 `패널 열기` 버튼이나 `/spec-harness-panel`로 대화 옆에 진행 패널을 연다. 패널은 단계마다 끝났는지(✅ 끝남, 🔄 지금, ⬜ 예정)와 그 단계에서 하는 일 한 줄을 보이고, 검사 단계 아래에는 회차마다 나온 발견 수를 가지로 쌓고, 처리 방향을 모두 정한 회차에 ✅를 붙인다. `/config`에서 spec-harness의 `진행 패널`을 `auto`로 두면 세션에서 단계를 처음 기록할 때 한 번 저절로 열리고, `off`로 두면 패널을 쓰지 않는다. 기본은 `button`이다.

띠와 패널은 Claude Code 2.1.287 이상에서 보인다. 기록 방법과 화면 규칙은 [mods-display.md](core/references/mods-display.md)에 있다.

---

## 설치

나만 쓸 때:

```
/plugin marketplace add KimYeonWook511/spec-harness-plugin
/plugin install spec-harness@KimYeonWook511-harness
/reload-plugins
```

팀이 같이 쓸 때는 저장소의 `.claude/settings.json`에 등록한다.

```bash
claude plugin marketplace add KimYeonWook511/spec-harness-plugin --scope project   # 터미널에서
```

```
/plugin install spec-harness@KimYeonWook511-harness   # 세션에서, project scope 선택
/reload-plugins
```

`.claude/settings.json`에 아래 두 키가 모두 있으면 된다. 설치 과정에서 `extraKnownMarketplaces`가 지워지는 경우가 있으니 커밋 전에 확인한다.

```json
{
  "extraKnownMarketplaces": {
    "KimYeonWook511-harness": {
      "source": { "source": "github", "repo": "KimYeonWook511/spec-harness-plugin" }
    }
  },
  "enabledPlugins": { "spec-harness@KimYeonWook511-harness": true }
}
```

새 버전은 설치한 저장소의 세션에서 `/plugin marketplace update KimYeonWook511-harness`로 받고 `/reload-plugins`로 적용한다. 팀 공유로 설치했으면 저장소마다 따로 받는다.

받은 뒤 `/spec-harness:update`로 그 저장소의 설정과 문서를 새 버전에 맞춘다. 맞추지 않았으면 작업을 시작할 때 알리고, 지금 맞출지 나중에 할지 묻는다. 버전마다 할 일은 [migrations.md](skills/update/migrations.md)에 있다.

---

## 저장소 설정

### `.spec-harness/config.json` — 팀이 공유

설정이 없어도 동작한다. 이때 규칙 문서는 `CLAUDE.md`만 읽는다. 바꾸고 싶은 것만 `.spec-harness/config.json`에 적고 커밋한다.

```json
{
  "rule_docs": ["docs/coding-rules.md"],
  "commit_rule_docs": ["docs/commit-rules.md"],
  "methodologies": ["bdd"],
  "workspace": { "base_ref": "develop", "branch_pattern": "<type>/<name>" }
}
```

| 키 | 뜻 |
| --- | --- |
| `rule_docs` | `CLAUDE.md` 말고 규칙으로 읽을 문서. `{"path": ..., "section": "## 핵심 원칙"}`이면 그 절만 읽는다 |
| `commit_rule_docs` | 커밋 메시지 규칙 문서 |
| `reference_docs` | step 문서가 언급할 때만 함께 읽는 참고 문서 |
| `template_dir` | spec 문서 템플릿을 저장소 것으로 쓸 때 (기본은 플러그인 내장) |
| `run_root` | run이 내부 spec 폴더를 만드는 곳 (기본 `docs/spec-harness/specs`) |
| `implement_root` | implement가 구현 spec 폴더를 만드는 곳 (기본 `docs/spec-harness/implementations`) |
| `feature_root` | docs 저장소의 기능 spec 폴더 위치 (기본 `features`) |
| `common_handling` | implement용. 상황 유형별로 한 번 정해 두고 여러 기능에 함께 쓰는 처리(예: 서버 오류면 안내하고 다시 시도하게 한다)를 적은 문서. Clarify와 Design Review가 이것을 기준으로 본다 |
| `upstream` | implement용. 구현을 다시 확인하지 않아도 되는 새 버전(minor)이 docs 저장소에 있을 때 `on_newer_compatible`이 `warn`(기본)이면 알리고 `block`이면 실행을 막는다 |
| `premises` | 기본 환경 전제에 이 저장소가 더하거나 바꾸는 문장 목록(예: `"외부 서비스의 관리 화면에서 사람이 직접 바꾸는 것도 고려한다"`, `"앞단 프록시는 60초 동안 응답이 없으면 끊는다"`). 기본 전제는 [premises.md](core/references/premises.md)에 있다 |
| `methodologies` | 켤 방법론. `ddd`(도메인 규칙을 어디 둘지), `bdd`(시나리오를 검증 단위로) |
| `workspace` | `mode`(`worktree` 기본 · `branch`), `base_ref`(기본은 저장소 기본 브랜치), `branch_pattern`·`worktree_pattern`(`<type>`·`<name>` 치환), `types`(허용할 작업 종류). `types`가 비어 있고 최근 브랜치에도 정해진 형태가 없으면 feature·implement는 `feature/F01-v1-<작업 제목>`으로 짓는다 |
| `merge.agent` | Archive 전에 에이전트가 머지하려 할 때: `ask`(기본) · `archive`(막음) · `deny`(모든 머지 막음) |
| `plugin_version` | 이 저장소를 맞춘 플러그인 버전. `/spec-harness:update`가 적고, 처음 쓰는 저장소면 작업을 시작할 때 적는다 |

### 루트 ADR

작업을 시작할 때 `.log4brains.yml`과 ADR 폴더(기본 `docs/adr`, docs 저장소는 `adr`)의 `README.md`·`template.md`·`index.md`에서 빠진 것을 만든다. 이미 있는 파일은 고치지 않는다.

형식이 맞지 않거나 ADR 폴더에 ADR이 아닌 `.md`가 있으면 시작하지 않는다. 쓰는 규칙은 [ADR 작성 규칙](core/templates/root-adr/README.md)에 있다. log4brains는 없어도 된다.

### `.spec-harness/local.json` — 머신마다 다름, 커밋하지 않음

docs 저장소의 로컬 경로처럼 머신마다 다른 값을 둔다. worktree에서 실행해도 메인 체크아웃의 것 하나를 읽는다.

```json
{ "docs_repo": "/Users/me/work/product-docs" }
```

| 키 | 뜻 |
| --- | --- |
| `docs_repo` | implement가 기능 spec을 가져오는 docs 저장소의 절대경로. `execute.py set-docs-repo <경로>`로 기록한다 |
| `update_later` | 이 버전에 맞추는 것을 나중에 하기로 했다. 이 머신에서는 다음 버전을 설치할 때까지 다시 묻지 않는다 |

### `.gitignore`

진행 상태·실행 부산물·로컬 설정만 넣는다. 내부 spec·구현 spec 문서는 PR에서 보이도록 커밋한다.

```gitignore
/.spec-harness/run/
/.spec-harness/local.json
docs/spec-harness/**/workflow-checklist.json
docs/spec-harness/**/phases/index.json
docs/spec-harness/**/phases/*/index.json
docs/spec-harness/**/phases/*/step*-ac-output.json
docs/spec-harness/**/phases/*/logs/
```

docs 저장소는 `/.spec-harness/run/`과 `features/*/workflow-checklist.json`만 넣는다.

---

## 구성

| 경로 | 내용 |
| --- | --- |
| `skills/` | run · feature · implement · adr-lint · retro · guide · update |
| `workflows/execute.js` | 실행 워크플로 |
| `agents/` | 검사관 6 (`analyzer-*`), 기능 spec 검사관 4 (`feature-analyzer-*`), 문장 다듬기 (`doc-polisher`), 결정 검사관 (`decision-checker`), 실행 에이전트 5 (`developer` · `reviewer` · `committer` · `recorder` · `finalizer`), `domain-expert` |
| `methodologies/` | 켜서 쓰는 방법론 (`ddd`, `bdd`) |
| `hooks/` | 실행 로그 기록, Archive 전 머지 확인, Clarify 질문 형식 확인, 진행 띠와 진행 패널 (`mods-display.tsx`) |
| `tests/` | 진행 띠와 진행 패널 테스트 (`claude plugin test .`) |
