# Root Sync

Execution(8, 실행)이 끝난 코드를 기준으로 루트 문서를 현재 상태로 갱신하고, 커밋·push한 뒤 PR을 연다. 리뷰어와 리뷰 봇이 코드와 함께 갱신된 루트 문서와 새 ADR을 보게 하려는 것이다. 코드가 또 바뀌면 다시 실행할 수 있는 멱등 연산으로 본다.

문서 종류별로 동작이 다르다. 한 지시로 뭉치지 않는다.

- **ADR**: spec 안의 ADR 초안(`adr.md`)에서 새로 채택된 결정을 루트에 더하고, 이 작업이 바꾼 옛 ADR을 대체로 표시한다(→ 아래 "ADR 반영"). 이미 기록된 결정은 다시 더하지 않는다. 옛 ADR에서 바꿀 수 있는 것은 **머리말의 Status 값과 새로 더하는 `대체 설명` 줄뿐**이다. 제목·날짜·본문·파일 이름·이미 있는 줄은 바꾸지 않고, ADR을 지우지 않는다.
- **architecture / db-schema / api-spec (overwrite)**: 루트 현재 파일과 spec 문서를 **둘 다 입력으로 읽고**, 기억으로 재작성하지 말고 현재 루트 기준으로 이번 변경분만 반영한 전체 완성본을 출력한다. 이번에 안 건드린 부분은 보존한다.

sync 후 agent는 변경 요약(루트 문서 중 무엇을 갱신·보존했는지, ADR 반영 결과)을 보고한다.

## ADR 반영

사용자에게 묻지 않고 끝까지 한다. 초안이 비어 있어도 한다. Execution이 끝난 코드가 기준이며 이 단계에서 코드를 고치지 않는다. 이 작업이 바꾼 결정을 찾아 모두 고친다.

1. **시작**: 아래 명령이 `adr-relations.json`을 만들고 ADR 폴더(`adr_dir`)와 읽을 ADR 목록(`adrs`)을 준다. 목록이 비었으면 2~4를 건너뛴다. `<base>`는 PR이 향하는 브랜치다.

   ```bash
   git fetch origin
   python3 "<EXEC>" adr-start <SPEC_ROOT>/<spec-name> --base origin/<base>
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
5. **반영**: 형식은 `<CORE_DIR>/templates/root-adr/README.md`를, 파일 이름처럼 저장소가 정하는 것은 `<adr_dir>/README.md`의 마지막 절을 따른다.
   - 초안의 새 결정을 새 ADR로 쓴다.
   - 바뀐 ADR은 하나를 새 ADR 하나가 대체한다. 바꾼 이유는 명세·설계·리뷰에서 옮기고, 없으면 없다고 적는다. 새 ADR의 Decision에 바뀐 결정과 `alive`인 결정을 모두 적는다. 옛 ADR의 Decision 밖에 있던 것도 같다. `alive`는 **원문 그대로** 옮기고, 이름이 바뀌었거나 뜻은 그대로 두고 표현을 쉽게 고치면 그 항목에 `rewritten`(고친 글)을 적는다.
   - 옛 ADR의 Status를 `superseded by [<파일 이름>](<파일 이름>.md)`로 바꾼다.
6. **대조**: 대체한 ADR이 있으면, 또 다른 subagent에 옛 ADR과 새 ADR의 경로만 주고 앞으로도 지켜야 하는데 새 ADR에 없거나 뜻이 달라진 문장을 옛 ADR의 원문으로 찾게 한다. 찾은 것 중 `decisions`에 없거나 `note`인 것은 3처럼 판정해 `decisions`를 고치고, `alive`면 새 ADR에 적는다. `rewritten`의 뜻이 달라졌으면 다시 고쳐 쓴다.
7. **검사**: 통과할 때까지 5를 고친다. 통과하지 못하면 Root Sync를 `completed`로 찍을 수 없다. `adr-relations.json`은 Archive(11)에서 spec 문서와 함께 `_archive`로 옮겨진다.

   ```bash
   python3 "<EXEC>" adr-check <SPEC_ROOT>/<spec-name>
   git add <adr_dir> <SPEC_ROOT>/<spec-name>/adr-relations.json
   ```

보고에는 대체한 ADR과 새 ADR을 적고, `rewritten`은 원문과 고친 글을 나란히 보인다. `viewer`가 나왔으면 그 내용도 적는다.

## 이 Stage의 마지막

1. 루트 문서·ADR·`adr-relations.json`을 커밋하고 push한다.
2. PR을 연다(`gh pr create`). PR은 이 Stage에서 한 번만 연다. 뒤 단계는 같은 브랜치·같은 PR에 커밋을 더 쌓는다.
3. Root Sync를 `completed`로 찍는다. 옛 ADR 검사를 통과하지 못하면 `set-stage`가 막는다.

   ```bash
   python3 "<EXEC>" set-stage <SPEC_ROOT>/<spec-name> "Root Sync" completed
   ```

4. 멈추고 사용자의 PR Review(10, PR 검토) 완료 신호를 기다린다(완료 기준 → `pr-review.md`).
