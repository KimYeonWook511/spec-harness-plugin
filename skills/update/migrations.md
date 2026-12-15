# 버전별로 저장소에서 할 일

업데이트한 뒤 저장소가 고치지 않으면 막히거나 다르게 동작하는 것만 적는다. 새 버전마다 맨 위에 더한다. 여러 버전을 건너뛰는 저장소는 사이의 항목을 오래된 것부터 모두 하므로, 새 버전이 앞 버전 항목을 쓸모없게 만들거나 바꾸면 그 항목도 고친다.

- **대상**: 모든 저장소 · docs 저장소 · 구현 저장소. **머신마다**면 커밋으로 전해지지 않아 사람마다 해야 한다.
- 경로의 `<run_root>`·`<implement_root>`·`<feature_root>`는 `.spec-harness/config.json`의 값이고, 없으면 기본값(`docs/spec-harness/specs`·`docs/spec-harness/implementations`·`features`)이다. `<EXEC>`는 `SKILL.md`에 있고, 플러그인 `README.md`는 `<SKILL_DIR>/../../README.md`다.

---

## 12.0.0

run·implement의 실행 묶음이 Execution → Root Sync(루트 문서·ADR 갱신 뒤 PR 열기) → PR Review → Archive(`_archive`로 옮기기)로 바뀌었다.

| 대상 | 할 일 | 확인 | 고치는 법 |
| --- | --- | --- | --- |
| 모든 저장소 | checklist가 새 단계 순서와 맞아야 `preflight`와 `set-stage`가 받는다 | `<run_root>`·`<implement_root>` 아래 `workflow-checklist.json` 가운데 `Archive` 항목이 없는 것 | `Root Sync` 항목을 `Execution` 바로 뒤로 옮기고, 끝에 `{"group": "실행", "title": "Archive", "status": "<Root Sync의 상태>"}`를 더한 뒤 `order`를 1부터 다시 매긴다. 이미 PR을 연 작업은 Root Sync에서 PR을 새로 열지 않고 그 PR에 커밋한다 |
| 모든 저장소 | `merge.agent`의 `root_sync`는 `archive`가 됐다. 그대로 두면 `ask`로 동작한다 | `config.json`의 `merge.agent`가 `root_sync`다 | `archive`로 바꾼다 |

## 11.0.0

기능 spec은 경계의 모양과 서버 밖에서 보이는 약속만 정한다(`skills/feature/SKILL.md`의 "나누는 선"). docs 저장소는 기능 spec을 한 바퀴에 옮기고, 바뀐 기능은 major로 동결한다. CHANGELOG에는 기능마다 "내용의 자리를 옮기고 구현 저장소 몫을 뺌"과 "기존 구현에서 고칠 것: 없음"을 적는다.

| 대상 | 할 일 | 확인 | 고치는 법 |
| --- | --- | --- | --- |
| docs 저장소 | `domain/`을 쓰지 않는다. implement도 더 가져오지 않는다 | `ls domain/*.md` | 숨은 약속(기한, 반드시 사람이 처리하게 되는 조건, 금지)은 그 값을 바꾸는 기능 `spec.md`의 요구로, 식별·요청 규칙·판정 순서·금액 정의는 `contract.md`로 옮긴다. 요구와 겹치는 불변식은 하나만 남긴다. 내부 상태·전이·외부 응답 분류는 지운다. **약속을 먼저 옮기고 지운다** |
| docs 저장소 | 계약 오류 표의 "앱이 할 일" 열은 "서버가 바꾸는 것과 바꾸지 않는 것"이다 | `grep -l '앱이 할 일' <feature_root>/*/contract.md` | 사용자에게 보여야 하는 결과는 `scenarios.md`로 옮기고, 다시 보낼지·몇 번·로그인하게 할지는 지운다. 요청 규칙은 "값의 규칙 · 어겼을 때 서버가 막는 것"으로 다시 쓴다 |
| docs 저장소 | 기능 spec에 상대 플랫폼이 할 일, 내부 처리 방법, 화면 이동을 적지 않는다 | `<feature_root>/*/spec.md`·`scenarios.md`에서 "앱이·앱은"으로 시작하는 문장, 화면에서 화면으로 가는 문장 | 사용자가 보는 결과면 시나리오로 남기고, 상대의 의무나 처리 방법이면 지운다. 처리 방법이 적힌 요구는 기한과 결과로 다시 쓴다 |
| docs 저장소 | `spec.md`에 "관련 엔티티" 절과 `## Clarifications`를 두지 않는다 | `grep -l '## 관련 엔티티\|## Clarifications' <feature_root>/*/spec.md` | "관련 엔티티"는 지운다. `## Clarifications`는 그 기능의 `interview.md` 끝으로 옮긴다 |
| docs 저장소 | 용어집의 코드 식별자에는 계약·openapi에 나오는 이름만 적는다 | 코드 식별자를 `<feature_root>/*/contract.md`·`api/openapi.yaml`과 대조한다 | 내부 이름을 지운다 |
| docs 저장소 | Domain 단계가 없어지고 두 검사가 Review 하나로 합쳐져, 그 전에 시작해 동결하지 않은 작업은 이어 갈 수 없다 | `grep -l '"Spec Review"' <feature_root>/*/workflow-checklist.json` 가운데 Freeze가 `completed`가 아닌 것 | 사용자에게 보이고, `init-checklist <F> --workflow feature --reset`으로 새로 시작할지 묻는다. `review-1.json`·`review-2.json`은 지워도 된다 |
| 구현 저장소 | 공통 처리 문서가 있으면 설정이 가리켜야 Clarify와 Design Review가 읽는다 | 저장소에 공통 처리 규칙 문서가 있고 `config.json`에 `common_handling`이 없다 | `common_handling`에 그 문서의 경로(저장소 루트 기준)를 적는다 |

## 10.0.0

| 대상 | 할 일 | 확인 | 고치는 법 |
| --- | --- | --- | --- |
| docs 저장소 | 의존 줄에는 major 태그만 적는다 | `grep -n '^- 의존:.*-v[0-9]*\.[0-9]' <feature_root>/*/spec.md` | `F01-v2.1`을 `F01-v2`로 고친다 |
| docs 저장소 | 의존 줄만 바뀐 기능은 동결할 때 재확인 기록이 있어야 한다 | 미리 할 것은 없다. 동결 때 `freeze`가 알린다 | CHANGELOG의 그 버전 항목에 `- 재확인: <무엇> — <결과와 근거>`를 적는다 |

## 9.0.0

| 대상 | 할 일 | 확인 | 고치는 법 |
| --- | --- | --- | --- |
| 모든 저장소 | ADR 폴더의 형식이 맞아야 작업이 시작된다 | `python3 "<EXEC>" adr-setup` | `created`는 커밋한다. `problems`는 사용자에게 보이고 확인받은 것만 고친다. ADR이 아닌 문서는 ADR 폴더 밖으로 옮긴다 |

## 8.0.0

| 대상 | 할 일 | 확인 | 고치는 법 |
| --- | --- | --- | --- |
| 모든 저장소 | `spec_root`는 `run_root`로 바뀌었다 | `config.json`에 `spec_root`가 있다 | 키 이름을 `run_root`로 바꾼다 |
| 모든 저장소 | 기본 작업 폴더가 `docs/specs`에서 `docs/spec-harness/` 아래로 바뀌었다 | `run_root`가 없고 `docs/specs`가 있다 | `run_root`를 `docs/specs`로 적을지, 폴더를 `docs/spec-harness/specs`로 옮길지 사용자에게 묻는다. 구현 spec은 `<implement_root>`로 옮긴다 |
| 구현 저장소, 머신마다 | docs 저장소 경로는 `upstream.path`가 아니라 커밋하지 않는 `.spec-harness/local.json`에 둔다 | `config.json`에 `upstream.path`가 있거나 `local.json`에 `docs_repo`가 없다 | `upstream.path`를 지우고 `python3 "<EXEC>" set-docs-repo <경로>`로 기록한다 |
| 모든 저장소 | `.gitignore`가 로컬 설정과 새 작업 폴더의 진행 상태를 무시해야 한다 | 플러그인 `README.md`의 `.gitignore` 예시와 비교한다 | 빠진 줄을 더한다 |

## 7.1.0 이전

| 대상 | 할 일 | 확인 | 고치는 법 |
| --- | --- | --- | --- |
| 모든 저장소 | 진행 목록(checklist)과 검사 기록의 형식이 바뀌어, 그 전에 시작해 끝나지 않은 작업은 이어 갈 수 없다 | `<run_root>`·`<implement_root>` 아래 `workflow-checklist.json` 가운데 모든 단계가 `completed`가 아닌 것 | 사용자에게 보이고, 새로 시작할지 진행 중인 검사를 다시 돌릴지 묻는다 |

## 6.0.0

| 대상 | 할 일 | 확인 | 고치는 법 |
| --- | --- | --- | --- |
| 모든 저장소 | spec 문서를 커밋한다. `.gitignore`는 진행 상태와 실행 부산물만 무시한다 | `git check-ignore -v <run_root>/<아무 이름>/spec.md`가 무시된다고 나온다 | 플러그인 `README.md`의 `.gitignore` 예시대로 바꾼다 |

## 5.0.0

| 대상 | 할 일 | 확인 | 고치는 법 |
| --- | --- | --- | --- |
| 모든 저장소 | `pr.draft_until_root_sync` 설정이 없어졌다 | `config.json`에 `pr`이 있다 | 지운다. 머지를 어떻게 막을지는 `merge.agent`로 정한다 |
