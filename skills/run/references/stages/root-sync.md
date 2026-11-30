# Root Sync

이 Stage는 PR Review(9, PR 검토) 완료가 확인된 뒤에만 시작한다. PR review까지 코드가 확정된 시점에 루트 문서를 현재 상태로 동기화한다. merge 직전 1회 수행을 기본으로 하며, 코드가 또 바뀌면 다시 실행할 수 있는 멱등 연산으로 본다.

문서 종류별로 동작이 다르다. 한 지시로 뭉치지 않는다.

- **ADR**: spec 안의 ADR 초안(`adr.md`)에서 새로 채택된 결정을 루트에 더하고, 이 작업이 바꾼 옛 ADR을 대체로 표시한다(→ 아래 "ADR 반영"). 이미 기록된 결정은 다시 더하지 않는다. 옛 ADR에서 바꿀 수 있는 것은 **머리말의 Status 값과 새로 더하는 `대체 설명` 줄뿐**이다. 제목·날짜·본문·파일 이름·이미 있는 줄은 바꾸지 않고, ADR을 지우지 않는다.
- **architecture / db-schema / api-spec (overwrite)**: 루트 현재 파일과 spec 문서를 **둘 다 입력으로 읽고**, 기억으로 재작성하지 말고 현재 루트 기준으로 이번 변경분만 반영한 전체 완성본을 출력한다. 이번에 안 건드린 부분은 보존한다.

위 루트 동기화와 **별개로**, 이 spec의 작업 기록을 영구 보존한다.

- **실행 이력 내보내기** (옮기기 전에): 시도 이력은 진행 상태 파일에만 있어 옮기면 사라진다. 먼저 한 파일로 모아 `git add`한다. `git add`한 파일은 아래 `git mv`가 함께 옮긴다.

  ```bash
  python3 "<SKILL_DIR>/scripts/execute.py" export-history <SPEC_ROOT>/<spec-name>
  git add <SPEC_ROOT>/<spec-name>/execution-history.json
  ```

- **`_archive`로 옮기기**: Execution(8, 실행)에서 커밋해 둔 spec 문서를 `<SPEC_ROOT>/_archive/pr-<PR번호>-<spec명>/`로 **옮긴다**(`git mv`). spec 폴더는 그 자리에서 사라지고, 머지된 트리에는 `_archive`로 옮긴 것만 남는다. PR 번호는 Stage 8에서 PR을 열 때 이미 정해져 있다.
  - **복사가 아니라 옮기는 이유**: 같은 내용이 두 경로에 남으면 어느 쪽이 기준인지 흐려지고, 나중에 한쪽만 고쳐지면 갈라진다. `_archive`는 끝난 작업이 가는 곳이므로 spec 폴더가 거기로 들어가는 것이 맞다.
  - **옮기지 않는 것**: 진행 상태·실행 부산물 — `phases/index.json`, `phases/<phase>/index.json`, `workflow-checklist.json`, `step<N>-ac-output.json`, `logs/`. `.gitignore` 대상이라 애초에 추적되지 않으며, spec 폴더를 비울 때 함께 사라진다.
  - **옮기는 것**: 그 밖의 **모든 `.md`**와 `analysis.json`·`execution-history.json`·`adr-relations.json`. `.md` 목록을 열거하지 않는 이유는, 열거하면 새 문서가 생길 때 조용히 빠지기 때문이다. 실제로는 `spec.md`·`plan.md`·`scenarios.md`·`data-model.md`·`architecture.md`·`db-schema.md`·`api-spec.md`·`adr.md`·`interview.md`·`research.md`와 `phases/<phase>/step<N>.md` 중 작성된 것이 해당한다.
  - **`scenarios.md`·`data-model.md`를 빠뜨리면 안 된다** — 동결된 `불변` 시나리오와 상태 전이를 담은 문서다. spec 폴더는 이 단계에서 비워지므로, 옮기지 않으면 step 문서의 `## 검증 대상`이 가리키는 시나리오 식별자가 존재하지 않는 문서를 향하게 된다.
  - 옮기기만 한다. 내용을 재작성하지 않는다. 루트 ADR 반영은 위에서 이미 했으므로, `_archive`의 `adr.md`는 "이 spec이 그 결정에 어떻게 도달했나"의 맥락 기록이다.

sync 후 agent는 변경 요약(루트 문서 중 무엇을 갱신·보존했는지, `_archive`로 무엇을 옮겼는지, ADR 반영 결과)을 보고하고 사용자 검토를 받는다. 커밋·push는 Stage 8(Execution)에서 오픈한 같은 PR에 쌓는다(루트 문서 갱신과 `_archive`로 옮긴 문서가 함께 올라간다).

## ADR 반영

`_archive`로 옮기기 전에, 사용자에게 묻지 않고 끝까지 한다. 초안이 비어 있어도 한다. 리뷰가 끝난 코드가 기준이며 이 단계에서 코드를 고치지 않는다. 이 작업이 바꾼 결정을 찾아 모두 고친다.

1. **시작**: 아래 명령이 `adr-relations.json`을 만들고 ADR 폴더(`adr_dir`)와 읽을 ADR 목록(`adrs`)을 준다. 목록이 비었으면 2~4를 건너뛴다. `<base>`는 PR이 향하는 브랜치다.

   ```bash
   git fetch origin
   python3 "<SKILL_DIR>/scripts/execute.py" adr-start <SPEC_ROOT>/<spec-name> --base origin/<base>
   ```

2. **찾기**: 목록을 둘로 나눠 subagent 둘에 맡긴다. 작업의 diff(`git diff origin/<base>...HEAD`에서 spec 폴더 제외)와 ADR 초안, 맡은 ADR의 경로를 준다.
   - 맡은 ADR을 빠짐없이 읽고 "**이 diff 때문에** 이 ADR의 결정이 더는 지켜지지 않는가"를 본다. 제목, Decision, 그리고 Consequences에 적힌 약속(나중에 무엇을 하기로 한 것, 무엇을 금지한 것)을 본다.
   - 큰 줄기가 살아 있어도 그 안의 개수·조건·대상이 바뀌었으면 꼽는다. 이름만 바뀐 것, Context의 당시 사정, Consequences의 설명만 달라진 것은 꼽지 않고, 억지로 채우지 않는다.
   - 꼽은 ADR은 Decision의 문단과 목록 항목을 하나도 빼지 않고 나누고, 제목·Context·Consequences에서는 앞으로도 지켜야 할 문장만 고른다. 각각 `gone`·`alive`·`note`를 붙이고, 한 문단에 결정이 여럿이면 여럿으로 나눈다.
     - `gone`: 더는 지켜지지 않는다. 예전에 바뀐 것도 해당한다.
     - `alive`: 지금도 혼자서 지켜야 할 결정이다. 애매하면 여기에 둔다.
     - `note`: 바뀐 결정에 딸린 설명·이유, 이미 끝난 제거("○○을 없앤다"), 검토만 한 안이다.
   - 돌려받을 것: 읽은 파일 이름 전부, 꼽은 문장의 원문 인용과 근거 코드(파일과 메서드), 나눈 결정
3. **따로 확인**: 다른 subagent에 꼽은 문장과 나눈 결정의 인용만 주고, 작업 전과 후의 코드에서 각각 무엇인지 판정하게 한다. 2의 판정과 근거 코드는 주지 않는다. 판정이 갈리면 메인 agent가 ADR과 코드를 열어 정하고, 바뀌지 않았으면 뺀다. 클래스나 이름이 사라진 것은 근거가 아니다. **그 규칙을 하는 코드가 지금 있는지**를 본다.
4. **기록**: `adr-relations.json`에 적는다.

   ```json
   {
     "read": ["<읽은 파일>"],
     "findings": [{"adr": "<파일>", "quote": "<원문>", "code": "<파일과 메서드>", "by": "<새 ADR 파일>"}],
     "decisions": {"<파일>": [{"quote": "<ADR의 원문>", "state": "gone"}]}
   }
   ```

   `findings`에는 바뀐 것만 적고, `decisions`는 그 ADR마다 적는다.
5. **반영**: 형식은 `<SKILL_DIR>/templates/root-adr/README.md`를, 파일 이름처럼 저장소가 정하는 것은 `<adr_dir>/README.md`의 마지막 절을 따른다.
   - 초안의 새 결정을 새 ADR로 쓴다.
   - 바뀐 ADR은 하나를 새 ADR 하나가 대체한다. 바꾼 이유는 명세·설계·리뷰에서 옮기고, 없으면 없다고 적는다. 새 ADR의 Decision에 바뀐 결정과 `alive`인 결정을 모두 적는다. 옛 ADR의 Decision 밖에 있던 것도 같다. `alive`는 **원문 그대로** 옮기고, 이름이 바뀌었거나 뜻은 그대로 두고 표현을 쉽게 고치면 그 항목에 `rewritten`(고친 글)을 적는다.
   - 옛 ADR의 Status를 `superseded by [<파일 이름>](<파일 이름>.md)`로 바꾼다.
6. **대조**: 대체한 ADR이 있으면, 또 다른 subagent에 옛 ADR과 새 ADR의 경로만 주고 앞으로도 지켜야 하는데 새 ADR에 없거나 뜻이 달라진 문장을 옛 ADR의 원문으로 찾게 한다. 찾은 것 중 `decisions`에 없거나 `note`인 것은 3처럼 판정해 `decisions`를 고치고, `alive`면 새 ADR에 적는다. `rewritten`의 뜻이 달라졌으면 다시 고쳐 쓴다.
7. **검사**: 통과할 때까지 5를 고친다. 통과하지 못하면 Root Sync를 `completed`로 찍을 수 없다. `git add`한 파일은 `git mv`가 함께 옮긴다.

   ```bash
   python3 "<SKILL_DIR>/scripts/execute.py" adr-check <SPEC_ROOT>/<spec-name>
   git add <adr_dir> <SPEC_ROOT>/<spec-name>/adr-relations.json
   ```

보고에는 대체한 ADR과 새 ADR을 적고, `rewritten`은 원문과 고친 글을 나란히 보인다. `viewer`가 나왔으면 그 내용도 적는다.

## 이 Stage의 마지막

위 커밋·push가 끝나면 Root Sync를 `completed`로 찍는다. Stage 10(Root Sync)이 spec-harness의 마지막 단계다.

**merge는 하네스 흐름의 단계가 아니다** — 누가 어떤 형식으로 머지하는지는 저장소가 자기 규칙으로 정한다. agent가 Bash로 내는 머지 명령은 `merge-hook`이 가로채 이른 머지인지 본다(`SKILL.md`의 "게이트" 표).

회고는 하네스 흐름의 단계가 아니다. 끝난 spec들의 기록을 돌아보려면 `retro` skill(`/spec-harness:retro`)을 쓴다.
