# 버전별로 저장소에서 할 일

업데이트한 뒤 저장소가 고치지 않으면 막히거나 다르게 동작하는 것만 적는다. 새 버전마다 맨 위에 더한다.

- **대상**: 모든 저장소 · docs 저장소 · 구현 저장소. **머신마다**면 커밋으로 전해지지 않아 사람마다 해야 한다.
- 경로의 `<run_root>`·`<implement_root>`·`<feature_root>`는 `.spec-harness/config.json`의 값이고, 없으면 기본값(`docs/spec-harness/specs`·`docs/spec-harness/implementations`·`features`)이다. `<EXEC>`는 `SKILL.md`에 있고, 플러그인 `README.md`는 `<SKILL_DIR>/../../README.md`다.

---

## 10.0.0

| 대상 | 할 일 | 확인 | 고치는 법 |
| --- | --- | --- | --- |
| docs 저장소 | 의존 줄에는 major 태그만 적는다 | `grep -n '^- 의존:.*-v[0-9]*\.[0-9]' <feature_root>/*/spec.md` | `F01-v2.1`을 `F01-v2`로 고친다 |
| docs 저장소 | 의존 줄이나 공유 문서(용어집, domain 문서, openapi)만 바뀐 기능은 동결할 때 재확인 기록이 있어야 한다 | 미리 할 것은 없다. 동결 때 `freeze`가 알린다 | CHANGELOG의 그 버전 항목에 `- 재확인: <무엇> — <결과와 근거>`를 적는다 |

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
