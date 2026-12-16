# 공용 규칙

엔진(`core/`)을 쓰는 skill과 단계 안내가 함께 따르는 규칙이다.

## 자리표시자

`<...>`는 실제 값으로 치환해 쓴다. 명령에서는 셸 변수 없이 매번 절대경로로 치환한다.

- **`<PLUGIN_DIR>`·`<CORE_DIR>`·`<EXEC>`·`<SPEC_ROOT>`** — 이 문서를 부른 skill의 `SKILL.md`가 정한다.
- **`<TEMPLATE_DIR>`** — spec 문서 템플릿 폴더. 저장소 설정의 `template_dir`가 있고 그 경로가 실제로 있으면 그것을, 없으면 `<CORE_DIR>/templates/spec/`을 쓴다.
- **`<spec-name>`** — 이번 작업의 spec slug.

---

## 게이트 — 무엇이 막나

게이트는 **조건을 만족하지 못하면 다음 단계로 넘어가지 않는 지점**이다. 무엇이 그것을 막는지는 게이트마다 다르고, 이 표가 단일 출처다. 각 단계 본문에서는 그냥 "게이트"라고 부른다.

| 단계 | 게이트 | 통과 조건 | 누가 판정하고 누가 막나 |
| --- | --- | --- | --- |
| Interview(1) | 찾은 것 확인 | 원하는 결과·핵심 흐름·만들지 않는 것을 보이고 "이거다"라는 답을 받았다 | 사용자가 답해야 넘어간다 |
| Clarify(3) | 위험영역 확정 | 위험영역 마커가 하나도 남지 않았다. 사용자가 "됐다"고 해도 면제되지 않는다. `운영 정책에 맡김` 줄은 마커가 아니다 | 메인 에이전트 |
| Scenarios(4) | 확인 방법 완비 | 확인 방법이 없는 기능 요구사항·완료 기준이 없다 | 메인 에이전트 |
| Design(5) | 원칙 점검 | 위험영역이 모두 확정됐고, 규칙 문서를 위반하지 않는다 | 메인 에이전트 |
| Design(5) | 동결 확인 | 동결된다는 사실을 알리고 사용자가 진행 의사를 밝혔다 | 사용자가 답해야 넘어간다 |
| Analyze(7) | 문서 일치 | 남은 CRITICAL은 모두 반려(근거를 남기고 넘김)이거나 정함이다. 정함은 모두 정한 뒤에 사용자가 확인했다 | 검사관 여섯이 판정하고 `close-analyze`가 막는다. 확인 시각은 `confirm-decided`가 남긴다 |
| Analyze(7) | 검사 대상 불변 | `start-review`로 고정한 문서가 닫을 때까지 그대로다. 바뀌었으면 다시 검사하거나, 사용자 확인 뒤 `--edited`로 사유를 남긴다 | `close-analyze`가 문서 해시로 판정하고 막는다. 사유를 남기는 판단은 메인·사용자 |
| Analyze(7) | step 형식 | 모든 step 문서에서 AC와 `## 검증 대상`이 파싱된다 | `close-analyze`가 파서로 판정하고 막는다 |
| Analyze(7) | 검토 후 중단 | 작성한 문서 경로를 보고하고 사용자의 검토 응답을 받았다. "진행해"는 승인이 아니다 | 사용자가 답해야 넘어간다 |
| Execution(8) | 분석 최신 | Analyze를 닫은 뒤 판정 대상 문서가 바뀌지 않았다 | `preflight`가 문서 해시로 판정하고 막는다 |
| Execution(8) | 실행 승인 | 사용자가 실행을 승인했다 | 사용자가 답해야 넘어간다 |
| Execution(8) | 실행 전 검사 | 1~7이 모두 `completed`이고 Stage 8이 `pending` 또는 `in_progress`다 | `preflight`가 판정하고 막는다 |
| Execution(8) | push 대상 | `execution.push`가 true면 원격 `origin`이 있다 | `preflight`가 판정하고 막는다 |
| Execution(8) | AC 통과 | 각 명령의 exit code가 기대값과 일치한다 | `verify-ac`가 exit code로 판정해 파일에 남기지만, `execute.js`가 보는 값은 **developer가 반환한 것**이다 |
| Execution(8) | 보고 대조 | developer가 보고한 AC 결과가 파일에 기록된 것과 일치한다 | `reviewer`가 파일을 읽어 판정하고 `execute.js`가 막는다 |
| Execution(8) | 검토 승인 | reviewer 판정이 `approved`다 | `reviewer`가 판정하고 `execute.js`가 막는다 |
| Execution(8) | step 3회 시도 한도 | 한 step의 시도가 3회를 넘지 않는다(형식 오류·AC 미통과·재검토 요청을 합쳐 센다) | `execute.js`가 판정하고 막는다 |
| Execution(8) | 중단된 step 재실행 | 그 step의 status가 `pending`이다 | `execute.js`가 판정하고 막는다 |
| Root Sync(9)·PR Review(10)·Archive(11) | 단계 순서 | 앞 단계가 모두 `completed`다 | `set-stage`가 checklist로 판정하고 막는다 |
| Root Sync(9) | 옛 ADR 검사 | 유효한 ADR을 모두 읽었다고 적혔고, 대체 표시가 기록과 맞고, 살아 있는 결정이 새 ADR에 있고, 옛 ADR의 본문이 그대로다 | `set-stage`가 `adr-check`로 판정하고 막는다. 무엇이 바뀌었고 무엇이 살아 있는지와 읽었다는 기록은 모델 판단이다 |
| Archive(11) | 리뷰 완료 | 사용자가 검토를 끝냈다고 알렸다. 리뷰 코멘트가 없다는 것은 완료를 뜻하지 않는다 | 사용자가 답해야 넘어간다 |
| Archive(11) | 이른 머지 검사 | Archive가 `completed`이고 `_archive`로 옮긴 spec 문서가 HEAD에 커밋됐다 | `merge-hook`이 checklist와 git으로 판정한다. 거절할지 확인만 할지는 저장소 설정 `merge.agent`가 정한다 |

표에 나온 이름:

| 이름 | 무엇 |
| --- | --- |
| `preflight` · `verify-ac` · `close-analyze` | `<EXEC>`의 서브커맨드. 파일·명령을 실제로 보고 정한다 |
| `execute.js` | `<PLUGIN_DIR>/workflows/execute.js`. 실행 워크플로 스크립트로, step 실행을 조율하며 조건이 어긋나면 다음 단계를 부르지 않는다 |
| `merge-hook` | `<CORE_DIR>/scripts/hooks/block_early_merge.py`. PreToolUse로 Bash 명령을 보고 이른 머지인지 본다 |
| 검사관 여섯 | `spec-harness:analyzer-*`. Analyze의 관점별 전용 에이전트로, 읽기만 해서 스스로 막지 못한다 |
| `reviewer` | 전용 에이전트 `spec-harness:reviewer`. 읽기만 해서 스스로 막지 못한다 |
| 메인 에이전트 | 이 skill을 실행하는 에이전트 |

**모델 판단이 하나도 끼지 않는 게이트는 일곱이다** — 실행 전 검사, push 대상, step 형식, 분석 최신, step 3회 시도 한도, 중단된 step 재실행, 단계 순서. 이 일곱은 스크립트가 파일과 자기 데이터(checklist·문서 해시·파서 결과·시도 횟수·step status·git 원격)만 보고 정한다.

이른 머지 검사는 통과 조건에 checklist 상태가 들어가고, 그것은 메인이 찍는다. 다만 `_archive`로 옮긴 문서가 실제로 커밋됐는지는 git으로 확인하므로 **`_archive`로 옮기기를 건너뛴 것은 드러난다.** 이 hook은 agent의 Bash 명령만 본다 — 사람이 GitHub 웹에서 머지 버튼을 누르는 것은 막지 못한다.

찾은 것 확인·동결 확인·검토 후 중단·실행 승인은 사용자가 답해야 넘어간다. 나머지 여덟(위험영역 확정, 확인 방법 완비, 원칙 점검, 문서 일치, 검사 대상 불변, AC 통과, 보고 대조, 검토 승인)은 에이전트의 판단이나 보고에 기대므로, 에이전트가 틀리면 통과하면 안 되는 것이 통과할 수 있다. AC 통과가 특히 그렇다.

> `verify-ac`가 명령을 실제로 돌려 exit code로 통과 여부를 정하고 그 결과를 `step<N>-ac-output.json`에 남기는 것은 맞다. 그런데 `execute.js`는 **파일을 읽을 수단이 없어서**(실행 워크플로 스크립트에 파일 접근이 없다) developer가 반환한 JSON의 `ac.passed`를 본다. 즉 이 게이트는 **developer의 자기보고**에 걸려 있고, 그것을 파일과 대조하는 것은 바로 아래 "보고 대조" 게이트(`reviewer`가 수행)다. **두 게이트는 짝이다** — 대조를 빠뜨리면 AC를 통과하지 않은 코드가 커밋까지 갈 수 있다.

그래서 게이트를 새로 더할 때는 **무엇이 그것을 막는지, 그 결정에 모델이 끼는지 함께 정해야 한다.** 정하지 않으면 지시만 남고 실제로는 아무것도 막지 않는다.

---

## 명세 묶음 안에서 되돌아오는 길

명세 묶음은 한 방향으로만 흐르지 않는다. 아래 되돌림은 **정상 동작**이며, 막지 않는다.

- **어느 단계든 → Interview(1)**: 원하는 결과, 핵심 흐름, 만들지 않는 것 가운데 하나라도 바뀌어야 하면 범위가 바뀌는 것이다. 바뀐다고 알리고 그 부분만 Interview로 다시 찾아 `interview.md`의 "찾은 것"과 `spec.md`에 반영한 뒤 Clarify부터 이어 간다. "이거다"라는 답을 다시 받는다. checklist는 Clarify부터 그 뒤를 다시 열고, 이미 받은 답은 바뀐 범위와 어긋나는 것만 다시 묻는다. 동결한 뒤에도 같다. 태그로 동결한 기능 spec만 `feature`의 기능 변경을 따른다.
- **Scenarios(4) → Clarify(3)**: 시나리오를 쓰다 보면 "이 경우엔 어떻게 되나"가 드러난다. 시나리오 작성은 가장 좋은 모호함 탐지기다 — 그때는 임의로 가정하지 말고 Clarify로 돌아가 확정한다.
- **Design(5) → Scenarios(4)**: 시나리오는 두 종류다. **행위·계약 시나리오**는 설계를 몰라도 쓰지만(그래서 Design보다 먼저 쓴다), **기술 시나리오**(경합·복구·트랜잭션 경계 등)는 설계를 알아야 구체화된다. 설계가 그런 시나리오를 드러내면 Scenarios 산출물에 보강한다.

순서가 이렇게 정해진 이유: **검증이 설계를 끌고 가야 하고, 설계가 검증을 정해선 안 된다.**

---

## 재진입 — 한 세션에 다 끝내지 않아도 된다

명세 묶음은 며칠에 걸쳐 오갈 수 있다. 그래서 이 skill은 **중간부터 재개**할 수 있다.

- 시작할 때 **진행 상태를 먼저 확인한다**: 작업 공간(worktree)·브랜치가 이미 있는지, spec 폴더와 `workflow-checklist.json`이 있는지, 인터뷰 기록(`.spec-harness/run/interview-*.md`)이 남아 있는지.
- checklist가 있으면 **`completed`가 아닌 첫 단계부터** 이어간다. 이미 끝낸 단계를 다시 돌리지 않는다.
- 사용자가 특정 단계를 다시 하자고 하면(예: "다시 구체화하자") **그 단계로 되돌아가되, 되돌아간다는 사실과 그 뒤 단계가 다시 열린다는 것을 알린다**(예: Clarify로 돌아가면 Scenarios·Design을 다시 확인해야 한다).
- 동결 이후(Design 통과 후) 요구를 바꾸려면 **명세 묶음으로 되돌아가는 것이 정상 경로**다. 실행 중에 spec을 몰래 고치지 않는다.

---

## 방법론 (opt-in)

이 하네스의 10개 Stage 흐름과 게이트는 방법론과 무관한 **기본 흐름**이다. 그 위에 저장소가 "일하는 방식"을 얹을 수 있다.

**켜는 방법**: 설정(`.spec-harness/config.json`)의 `methodologies`에 이름을 넣는다(예: `["ddd", "bdd"]` — 여러 개를 함께 켤 수 있다).
목록이 비어 있거나 설정이 없으면 **기본 흐름만 돈다** — 그게 정상 동작이며, 방법론을 켜라고 권하지 않는다.

**적용 절차 (Stage 1 시작 시 한 번)**:
1. 설정의 `methodologies`를 읽는다. 비어 있으면 이 절을 건너뛰고 기본 흐름만 진행한다.
2. 각 이름에 대해 `<PLUGIN_DIR>/methodologies/<이름>/manifest.yaml`을 `Read`한다. 없으면 사용자에게 알리고
   그 방법론은 적용하지 않는다(임의로 대체하지 않는다).
3. 각 manifest의 `min_engine_version`이 **이 플러그인 버전보다 높으면 그 방법론은 적용하지 않고** 사용자에게
   알린다(플러그인 버전은 `<PLUGIN_DIR>/.claude-plugin/plugin.json`의 `version`). 그 방법론이 쓰는 연결
   지점이 아직 없어서, 선언만 읽고 진행하면 요구가 조용히 빠진다.
4. 여러 개면 각 manifest의 `requires`(선행 필요)·`conflicts_with`(동시 사용 불가)를 대조한다. 충돌하면
   **진행하지 않고** 사용자에게 무엇이 충돌하는지 알리고 어느 쪽을 끌지 확인한다.
5. 아래 표대로 각 단계에 얹는다.

| manifest 항목 | 어디에 얹히나 |
| --- | --- |
| `requires_in_spec` | **Specify(2)**: 그 산출물을 spec에 요구한다. 없으면 미확정 마커로 남겨 Clarify(3)에서 확정한다. 시나리오 산출물이면 Scenarios(4)가 그 형식을 따른다. Analyze(7)가 실제로 있는지 확인한다. |
| `agents` (`consult` 모드) | **Specify(2)·Clarify(3)·Scenarios(4)·Design(5)**: 설계 판단이 필요할 때 `invoke_as` 이름으로 `Task`를 띄워 함께 잡는다. |
| `templates` | **Scenarios(4)·Design(5)**: `<PLUGIN_DIR>/methodologies/<이름>/templates/` 아래 템플릿을 그 spec의 시나리오·설계 문서로 쓸 수 있다. |
| `requires_in_steps` | **Steps(6)**: 그 요구를 step 문서 본문에 **문장으로** 적는다. 구현하는 agent가 읽는 것은 step 문서이므로, 방법론 이름만 알려주면 구현 단계에서 지켜지지 않는다. Analyze(7)가 실제로 반영됐는지 확인한다. |
| `adds_checks` | **Analyze(7)**: 검사관들의 검출 항목에 그 검사들을 **추가**한다. 각 검사관에게 활성 방법론 이름과 manifest 경로를 함께 넘기고, 각자 자기 관점에 해당하는 규칙만 적용한다. |
| `agents` (`review` 모드) | **Analyze(7)**: 검사관 여섯과 별도로 그 agent를 띄워 방법론 관점 검토 리포트를 받는다. |

**불변식 — 방법론은 자기 검사를 더할 수 있을 뿐, 기본 흐름의 게이트를 끄지도 느슨하게 하지도 못한다.**
특히 위험영역 확정, 실행 전 검사, AC 통과, 사람 승인 지점은 어떤 방법론도 끄거나 건너뛸 수 없다. manifest가
그런 것을 요구하면 따르지 않고 사용자에게 알린다.

`enforcement: instance-defined`인 검사는 **무엇을 검사할지만** 방법론이 정하고, 그것을 무엇으로 강제하는지
(정적 분석·아키텍처 테스트 등)는 저장소가 정한다. 저장소에 그 수단이 없으면 검사는 리포트로만 남는다.
