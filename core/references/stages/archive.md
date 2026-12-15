# Archive

PR Review(10, PR 검토)가 끝난 뒤, 머지 전에 작업 기록을 영구 보존한다. 아래 spec 문서는 run이면 내부 spec, implement면 구현 spec이다. 커밋은 같은 PR에 쌓는다. 사용자에게 묻지 않고 끝까지 한다.

1. **실행 기록 모으기**: step마다 어떤 결과로 끝났는지, 몇 번 돌렸는지, AC 확인이 왜 실패했는지는 커밋되지 않는 진행 상태 파일에만 있어 옮기면 사라진다. 먼저 `execution-history.json` 한 파일로 모아 `git add`한다. `retro`가 이 파일을 읽는다. `git add`한 파일은 아래 `git mv`가 함께 옮긴다.

   ```bash
   python3 "<EXEC>" export-history <SPEC_ROOT>/<spec-name>
   git add <SPEC_ROOT>/<spec-name>/execution-history.json
   ```

2. **`_archive`로 옮기기**: Execution(8, 실행)에서 커밋해 둔 spec 문서를 `<SPEC_ROOT>/_archive/pr-<PR번호>-<spec명>/`로 **옮긴다**(`git mv`). spec 폴더는 그 자리에서 사라지고, 머지된 트리에는 `_archive`로 옮긴 것만 남는다. PR 번호는 Root Sync(9)에서 PR을 열 때 정해졌다.
   - **복사가 아니라 옮기는 이유**: 같은 내용이 두 경로에 남으면 어느 쪽이 기준인지 흐려지고, 나중에 한쪽만 고쳐지면 갈라진다. `_archive`는 끝난 작업이 가는 곳이므로 spec 폴더가 거기로 들어가는 것이 맞다.
   - **옮기지 않는 것**: 진행 상태·실행 부산물 — `phases/index.json`, `phases/<phase>/index.json`, `workflow-checklist.json`, `step<N>-ac-output.json`, `logs/`. `.gitignore` 대상이라 애초에 추적되지 않으며, spec 폴더를 비울 때 함께 사라진다.
   - **옮기는 것**: 그 밖의 **모든 `.md`**와 `analysis.json`·`execution-history.json`·`adr-relations.json`. `.md` 목록을 열거하지 않는 이유는, 열거하면 새 문서가 생길 때 조용히 빠지기 때문이다. 실제로는 `spec.md`·`plan.md`·`scenarios.md`·`data-model.md`·`architecture.md`·`db-schema.md`·`api-spec.md`·`adr.md`·`interview.md`·`research.md`와 `phases/<phase>/step<N>.md` 중 작성된 것이 해당한다.
   - **`scenarios.md`·`data-model.md`를 빠뜨리면 안 된다** — 동결된 `불변` 시나리오와 상태 전이를 담은 문서다. spec 폴더는 이 단계에서 비워지므로, 옮기지 않으면 step 문서의 `## 검증 대상`이 가리키는 시나리오 식별자가 존재하지 않는 문서를 향하게 된다.
   - 옮기기만 한다. 내용을 재작성하지 않는다. 루트 ADR 반영은 Root Sync(9)에서 했으므로, `_archive`의 `adr.md`는 "이 spec이 그 결정에 어떻게 도달했나"의 맥락 기록이다.

3. 커밋·push한 뒤 Archive를 `completed`로 찍고, 옮긴 것을 보고한다.

   ```bash
   python3 "<EXEC>" set-stage <SPEC_ROOT>/<spec-name> Archive completed
   ```

Archive가 spec-harness의 마지막 단계다.

**merge는 하네스 흐름의 단계가 아니다** — 누가 어떤 형식으로 머지하는지는 저장소가 자기 규칙으로 정한다. agent가 Bash로 내는 머지 명령은 `merge-hook`이 가로채 이른 머지인지 본다(`<CORE_DIR>/references/conventions.md`의 "게이트" 표).

회고는 하네스 흐름의 단계가 아니다. 끝난 spec들의 기록을 돌아보려면 `retro` skill(`/spec-harness:retro`)을 쓴다.
