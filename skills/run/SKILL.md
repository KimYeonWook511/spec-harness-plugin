---
name: run
description: 기능 spec 없이 이 저장소 안에서 정하고 구현하는 작업의 문서(내부 spec)를 만들고 실행할 때 쓴다. 이 저장소에서 "harness로 spec 실행", "하네스로 이 phase 돌려줘", "<spec>의 <phase>를 자동 실행", 또는 구현 전 명세 정의(Specify)·모호함 해소(Clarify)·검증 시나리오 확정(Scenarios)·설계(Design)·step 분해(Steps)·문서 검사(Analyze)·phase/step 기반 자동 구현 요청이 오면 반드시 이 skill을 사용한다. 명세를 먼저 확정하고 그 명세가 구현을 끌고 가는 SDD 하네스 흐름으로, 위험영역(결제·인증·데이터 모델·상태 전이 등 틀리면 데이터·돈·접근권한이 깨지는 영역)은 가정 없이 확정한다. 인터뷰·Specify·Clarify·Scenarios·Design·Steps·Analyze의 확정 단계부터, 준비된 phase를 실행 워크플로(/spec-harness:execute)로 끝까지 돌리는 실행, PR·루트 동기화까지 전체를 담당한다. 사용자가 "skill"·"harness"·"workflow"·"스펙"이라는 말을 정확히 쓰지 않아도 이 흐름에 해당하면 적용한다.
---

# Spec Harness Workflow

이 harness는 **명세를 먼저 확정하고, 그 명세가 구현을 끌고 가게** 한다(이른바 명세 주도 개발, SDD). 바로 코드를 짜지 않는다 — 먼저 spec을 세우고(Specify), 모호한 곳은 추측으로 메우지 않고 마커로 드러내 사용자와 해소하며(Clarify), 위험영역(틀리면 데이터·돈·접근권한이 깨지는 영역 — 결제·인증·데이터 모델·상태 전이 등)은 절대 가정하지 않는다. 그렇게 *확정된* 명세와 설계만 자동 실행으로 넘긴다.

전체 흐름은 10개 Stage이고, 성격이 다른 **세 묶음**으로 나뉜다.

| 묶음 | Stage | 성격 |
| --- | --- | --- |
| **명세** | 1 Interview(인터뷰) · 2 Specify(명세 작성) · 3 Clarify(모호함 해소) · 4 Scenarios(시나리오 확정) · 5 Design(설계) | **사람이 주도**해 무엇을 어떻게 만들지 확정한다. 끝에서 요구와 시나리오가 **동결**된다. |
| **변환·검증** | 6 Steps(step 분해) · 7 Analyze(문서 검사) | 확정된 명세를 기계가 실행할 단위로 옮기고, 옮긴 것이 명세와 맞는지 대조한다. **다시 만들어도 되는** 산출물이다. |
| **실행** | 8 Execution(실행) · 9 PR Review(PR 검토) · 10 Root Sync(루트 문서 반영) | **기계가 구현**하고 사람이 리뷰하며 루트에 반영한다. |

명세 묶음은 며칠에 걸쳐 오갈 수 있고 실행 묶음은 한 번에 끝까지 돌린다. 그래서 **한 세션에 다 끝내지 않아도 되며**, checklist를 근거로 중간 단계부터 재개한다(`conventions.md`의 "재진입").

### 동결 — 무엇이 불변인가

동결은 **명세 묶음을 나갈 때(Design(5) 통과) 한 번** 일어난다. 그 안에서는 단계 사이를 오갈 수 있다.

| 대상 | 동결되나 | 이후 |
| --- | --- | --- |
| `spec.md`의 요구·완료 기준 | **동결** | **읽기만 한다.** 요구가 바뀌면 명세 묶음으로 되돌아가 새 버전으로 다시 확정한다. 실행 중 편집 금지. |
| `불변`으로 표시한 시나리오 | **동결** | **계약이다.** 구현이 어렵다는 이유로 고치지 않는다. |
| `유동`으로 표시한 시나리오 | 동결 안 함 | 구현 방식이 바뀌면 함께 바뀔 수 있다. |
| 설계 문서(구조·스키마·API 등) | 동결 안 함 | 코드가 달라지면 **실제 구현된 대로** 갱신한다. |
| phase·step·AC | 동결 안 함 | 실행이 막히면 다시 나눌 수 있다. |

동결과 재작성 가능을 가르는 기준은 "**틀렸을 때 무엇이 깨지는가**"다. 요구·불변 시나리오가 흔들리면 만들던 것이 달라지고, 분해가 틀린 것은 다시 나누면 된다.

게이트, 명세 묶음 안에서 되돌아오는 길, 재진입, 방법론(opt-in)은 다른 skill도 함께 따르므로 `<CORE_DIR>/references/conventions.md`에 있다.

**Stage 8(Execution)은 실행 워크플로(`/spec-harness:execute`)를 띄워 수행한다.**
preflight가 phase index.json을 읽어 실행 워크플로 인자를 만들고, 실행 워크플로가 step마다
developer→reviewer→committer→recorder 서브에이전트를 돌린 뒤 finalizer로 phase를 닫을 때까지 끝까지 돌린다.

## 용어

작업 단위의 위계를 고정한다.

- **spec**: 최상위 작업 단위. 하나의 `spec.md`(확정·동결된 명세)가 정점이고, `<SPEC_ROOT>/<spec-name>/` 폴더 하나가 한 spec이다. 리팩터링·버그픽스·기능 추가 등 "한 덩어리 작업" 하나가 한 spec. 어느 skill이 만드는지에 따라 이름을 가른다. 세 skill이 같이 쓰는 문서에서 그냥 spec은 지금 작업의 것을 가리킨다.

  | 이름 | 무엇 | 만드는 skill |
  | --- | --- | --- |
  | 기능 spec | 모든 플랫폼이 지킬 무엇을, 왜. docs 저장소에서 동결한다 | `feature` |
  | 구현 spec | 동결된 기능 spec을 한 구현 저장소에서 어떻게 만들지. 기능 spec대로 고치는 버그도 든다 | `implement` |
  | 내부 spec | 기능 spec 없이 한 저장소 안에서 정하고 구현하는 작업 | `run` |

- **phase**: spec 안에서 "그 단위로 한 번 통합·검증할 가치가 있는 덩어리". 기본은 spec당 1개(`1-main`), 강한 선후 의존·중간 검증 가치가 있을 때만 여러 개.
- **step**: phase 안의 구현 작업 단위. **커밋 1개**에 대응하며 자기완결적 AC를 가진다. Stage 8(Execution)에서 실행 워크플로가 실행한다.

또 **Stage**(하네스 흐름의 진행 단계 1~10)와 위 작업 단위는 다른 축이다. 즉 Stage 8(Execution) "안에서" 실행 워크플로(`/spec-harness:execute`)가 한 spec의 phase·step들을 순차 실행하는 포함 관계다.

---

## 필수 준수 규칙

아래 규칙은 반드시 지켜야 한다.

- **위험영역은 가정하지 않는다.** 위험영역이 spec에서 미확정이면 기본값으로 메우지 않고 마커로 남겨 Clarify(3)에서 사용자와 확정한다. 위험영역 마커가 남아 있으면 Scenarios(4)로 넘어가지 않는다. Clarify는 이 마커를 질문 한도와 무관하게 끝까지 묻는다.
- 이 skill을 사용하는 작업에서는 `phases`가 준비된 이후의 기본 구현 경로를 수동 파일 수정이 아니라 `execute.py` 실행으로 본다.
- 사용자가 명시적으로 `execute.py`를 쓰지 말라고 하지 않은 이상, agent가 직접 구현을 시작하면 안 된다.
- `Implement the plan`은 자동으로 직접 구현을 뜻하지 않는다. `phases` 준비 여부와 실행 승인 여부를 먼저 확인해야 한다.
- 하네스 흐름은 spec 레벨 `workflow-checklist.json`(spec 폴더 바로 아래) 하나로 10개 Stage를 추적하며, 다음 Stage로 넘어가기 전 이전 Stage가 모두 `completed`여야 한다. 이 checklist는 Specify(2)에서 `execute.py init-checklist`로 생성한다.
- `harness` 진행 상태를 사용자에게 보고할 때는 1~10번 하네스 흐름 상태 표를 함께 보여준다.
- `Analyze`(7) 통과 후에는 반드시 멈추고 작성된 문서 경로를 사용자에게 보고한 뒤 검토 응답을 기다린다. 바로 `execute.py` 실행 요청으로 넘어가지 않는다.
- `execute.py` 실행 전 반드시 사용자에게 진행 의사를 확인하고, 사용자가 진행을 승인한 뒤에만 실행한다(가벼운 확인 — 별도 Plan Mode·`ExitPlanMode` 절차는 거치지 않는다). 이 게이트는 스크립트가 막지 않으므로 메인 에이전트가 지킨다. 진행 표시(`execute.py mods-display`)는 묻지 않고 부른다.
- Stage 8(Execution)에서 연 PR은 **Root Sync(10)가 끝나기 전에 머지하지 않는다.** 먼저 머지되면 루트 문서 갱신과 `_archive`로 옮긴 결과가 날아간다.
- Stage 8(Execution)에서 PR을 연 뒤 메인 에이전트는 멈추고 사용자의 PR Review(9) 검토 완료 신호를 기다린다. PR Review 완료가 확인되기 전에는 Root Sync(10)를 시작하지 않는다(완료 기준 → `<CORE_DIR>/references/stages/pr-review.md`).
- Stage 10(Root Sync)는 두 가지를 한다. (1) 루트 문서 갱신 — ADR=새 결정 추가와 옛 ADR의 대체 표시, 스냅샷(architecture/db-schema/api-spec)=overwrite로 동작이 다르다. (2) `_archive`로 옮기기 — 실행 이력을 `execution-history.json`으로 내보낸 뒤, Stage 8에서 커밋해 둔 spec 문서와 함께 `<SPEC_ROOT>/_archive/pr-<번호>-<spec명>/`로 옮겨 같은 PR에 커밋한다. 한 지시로 뭉치지 않는다(옮길 목록 → `<CORE_DIR>/references/stages/root-sync.md`).

---

## 하네스 흐름 상태 표

`harness`를 진행하면서 사용자에게 상태를 보고할 때는 아래 표 형식을 사용한다.

| 묶음 | 단계 | Stage | 상태 |
| --- | --- | --- | --- |
| 명세 | 1 | Interview |  |
| 명세 | 2 | Specify |  |
| 명세 | 3 | Clarify |  |
| 명세 | 4 | Scenarios |  |
| 명세 | 5 | Design |  |
| 변환·검증 | 6 | Steps |  |
| 변환·검증 | 7 | Analyze |  |
| 실행 | 8 | Execution |  |
| 실행 | 9 | PR Review |  |
| 실행 | 10 | Root Sync |  |

상태 표는 `workflow-checklist.json`이 있으면 그 값을 기준으로 표시한다. checklist 생성 전에는 현재 대화에서 실제 완료한 Stage만 `✅`로 표시한다.

Stage 1~6은 진행하며 작성하고, Stage 7(Analyze)은 `close-analyze`가 검사한 뒤 닫는다. Stage 8(Execution)은 메인이 흐름 양 끝에서 `set-stage`로 찍는다(→ `<CORE_DIR>/references/stages/execution.md`). Stage 9·10은 리뷰 결과·`_archive`로 옮기기 완료 등 사람 판단이 필요한 시점에 `set-stage`로 갱신한다.

---

## 진행 표시

Stage에 들어갈 때 `mods-display`로 지금 단계를 남긴다. 부르는 법은 `<CORE_DIR>/references/mods-display.md`의 "부르는 법"에 있다. `<work>`는 spec 폴더 이름(`<spec-name>`), `<workflow>`는 `harness`다. Interview는 아직 이름이 없으므로 인터뷰 기록 파일 이름(`interview-<날짜시각>`)을 임시 이름으로 쓰고, Specify에 들어갈 때 `--rename <spec-name>`으로 옮긴다.

---

## 자리표시자

이 문서의 `<...>`는 실제 값으로 치환해 쓴다. 치환하는 법과 공용 자리표시자는 `<CORE_DIR>/references/conventions.md`의 "자리표시자"에 있다.

- **`<SKILL_DIR>`** — 이 skill의 base directory 절대경로.
- **`<PLUGIN_DIR>`** — `<SKILL_DIR>/../..` (플러그인 루트).
- **`<CORE_DIR>`** — `<PLUGIN_DIR>/core`.
- **`<EXEC>`** — `<CORE_DIR>/scripts/execute.py`.
- **`<SPEC_ROOT>`** — spec 폴더들이 있는 곳. 저장소 설정(`.spec-harness/config.json`)의 `run_root`가 있으면 그 값, 없으면 `docs/spec-harness/specs`.

## 먼저 읽을 것

항상 먼저 아래를 읽는다.

- `CLAUDE.md`
- 저장소가 지정한 규칙 문서(설정 `.spec-harness/config.json`의 `rule_docs`·`commit_rule_docs`)

그 다음 현재 작업 대상 spec 문서를 먼저 읽는다.

- `spec.md` — 요구·완료 기준 (항상)
- `plan.md` — 총괄 설계서·Phase 구성
- `scenarios.md` — 확정된 검증 대상 (있으면)
- `data-model.md` — 엔티티·식별·**상태 전이** (있으면. 위험영역이다)
- `architecture.md`·`db-schema.md`·`api-spec.md`·`adr.md` (작성된 것)

모두 `<SPEC_ROOT>/<spec-name>/` 아래에 있다. 이 목록은 `build-context`가 구현 단계에 함께 넘기는 것과 같다 — 한쪽만 늘리면 갈라진다.

spec 문서와 `phases` 문서로 부족한 공통 맥락이 있을 때만 설정의 `reference_docs`에 나열된 문서를 추가로 읽는다.
작업 범위에 직접 연결된 코드와 테스트도 함께 읽는다.

> **누가 어느 문서를 쓰나:** Specify가 `spec.md`, Clarify가 `spec.md`의 `## Clarifications`, Design(5)이 `architecture.md`·`api-spec.md`·`db-schema.md`를, Steps(6)이 phase·step 파일을 만든다. `adr.md`는 한 단계에 묶지 않고 **결정이 생기는 곳(주로 Clarify·Design)에서 그때그때 append**한다.

> **문서 용어(전 산출물 공통):** harness가 만드는 모든 문서(`spec.md`·`plan.md`·설계 문서·`phases/**/step<N>.md`)는 다음을 따른다 — 표준 기술 용어는 그대로 쓰되 일반적이지 않은 비유·축약이나 난해한 표현은 쉽게 풀어써 명료하게 다듬는다. 이 규칙은 spec.md 템플릿 작성 규칙(근원), Clarify의 점검 항목(spec 게이트), Analyze 검출 패스(전 문서 게이트)에서 각각 강제된다.

---

## 하네스 흐름

각 단계의 절차는 `<CORE_DIR>/references/stages/`에 단계마다 한 파일로 있다. **단계에 들어갈 때마다 그 파일을 Read한 뒤 진행한다.** 읽지 않으면 그 단계의 산출 형식과 게이트가 빠진다.

### 1. Interview

원하는 것을 찾아간다. 가능성을 넓혀 보고 사용자가 고른다. 세부와 예외는 묻지 않는다. worktree와 `spec.md`는 아직 만들지 않는다.

- 산출: `.spec-harness/run/interview-<날짜시각>.md`
- 절차: `<CORE_DIR>/references/stages/interview.md`

### 2. Specify

작업 공간과 checklist를 만들고, 빈칸이 마커·가정으로 드러난 `spec.md` 초안을 쓴다.

- 산출: 작업 공간, `workflow-checklist.json`, `spec.md`
- 절차: `<CORE_DIR>/references/stages/specify.md`

### 3. Clarify

정해진 결과에서 거꾸로 거슬러 오며 세부를 한 번에 하나씩 묻고 답을 즉시 반영한다. 점검 항목으로 빠진 것을 확인하고, 위험영역은 끝까지 묻는다.

- 산출: `spec.md`의 `## Clarifications`와 반영된 본문
- 절차: `<CORE_DIR>/references/stages/clarify.md`

### 4. Scenarios

요구·완료 기준마다 무엇을 어떻게 확인할지 붙이고 `불변`/`유동`을 표시한다.

- 산출: `spec.md`의 확인 방법 또는 `scenarios.md`
- 절차: `<CORE_DIR>/references/stages/scenarios.md`

### 5. Design

설계 문서와 phase 구성을 정한다. 이 단계를 닫으면 요구와 `불변` 시나리오가 동결된다.

- 산출: `plan.md`와 필요한 하위 설계 문서
- 절차: `<CORE_DIR>/references/stages/design.md`

### 6. Steps

phase를 step으로 나누고 실행 파일을 만든다.

- 산출: `phases/index.json`, `phases/<phase>/index.json`, `phases/<phase>/step<N>.md`
- 절차: `<CORE_DIR>/references/stages/steps.md`

### 7. Analyze

검사관 여섯이 문서를 읽기만 하며 점검하고, 항목별로 처리한 뒤 `close-analyze`로 닫는다. 통과 후 반드시 멈춘다.

- 산출: `analysis.json`
- 절차: `<CORE_DIR>/references/stages/analyze.md`

### 8. Execution

명세를 커밋하고 실행 워크플로로 phase를 끝까지 돌린 뒤 PR을 연다.

- 산출: step별 커밋, PR
- 절차: `<CORE_DIR>/references/stages/execution.md`

### 9. PR Review

사용자가 PR을 검토한다. 완료 신호를 받기 전에는 Root Sync를 시작하지 않는다.

- 절차: `<CORE_DIR>/references/stages/pr-review.md`

### 10. Root Sync

루트 문서를 갱신하고, 실행 이력을 내보낸 뒤 spec 문서를 `_archive`로 옮긴다.

- 산출: 갱신된 루트 문서, `<SPEC_ROOT>/_archive/pr-<번호>-<spec명>/`
- 절차: `<CORE_DIR>/references/stages/root-sync.md`
