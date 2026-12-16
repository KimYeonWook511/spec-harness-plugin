---
name: adr-lint
description: 루트 ADR 전체(또는 일부)가 지금 코드와 맞는지 검사하고, 대체됐는데 표시가 빠진 것을 고칠 때 이 skill을 쓴다. "ADR 전체 검사", "adr lint", "ADR 점검해줘", "옛 ADR 정리", "낡은 ADR 찾아줘", "ADR이 코드랑 맞는지 봐줘" 같은 요청이 해당한다. 작업 하나가 바꾼 ADR을 반영하는 것은 `run`·`implement`의 Root Sync(루트 문서 반영)가 한다.
---

# 전체 ADR 검사

유효한 ADR이 지금도 코드에서 지켜지는지 보고, 사용자가 확인한 것만 **ADR만 고치는 별도 PR**에서 고친다. 코드는 고치지 않는다. 코드가 있는 저장소에서 쓴다. 사용자에게 묻는 법은 `<CORE_DIR>/references/asking.md`의 "질문 도구와 함께 쓸 때"를 따른다.

- **`<SKILL_DIR>`** — 이 skill의 base directory 절대경로.
- **`<PLUGIN_DIR>`** — `<SKILL_DIR>/../..` (플러그인 루트).
- **`<CORE_DIR>`** — `<PLUGIN_DIR>/core`.
- **`<EXEC>`** — `<CORE_DIR>/scripts/execute.py`.
- **`<A>`** — 작업 폴더 `<run_root>/../adr-lint/<YYYYMMDD>`. `<run_root>`는 설정값이고 없으면 `docs/spec-harness/specs`다. 같은 이름이 `<A>/..`나 그 `_archive`에 있으면 뒤에 `-2`를 붙인다.

## 1. 범위를 정한다

`python3 "<EXEC>" adr-list`로 유효한 ADR의 수를 보고, 전체를 볼지 일부만 볼지 사용자에게 묻는다. 한 번에 다 보면 토큰이 많이 들고 PR이 커지므로, 40개가 넘으면 나누는 것을 권한다.

## 2. 작업 공간을 만든다

`<CORE_DIR>/references/stages/specify.md`의 "작업 공간 준비" 1~2를 따른다. slug는 `adr-lint-<YYYYMMDD>`이고 spec 폴더 대신 `<A>`를 쓴다.

```bash
python3 "<EXEC>" adr-setup
python3 "<EXEC>" adr-start <A> --base origin/<base> --lint --only '<파일 이름 패턴>' ...
```

전체를 보면 `--only`를 뺀다. `adr-setup`이 `created`를 주면 그 파일만 먼저 커밋하고, `problems`를 주면 사용자에게 알리고 확인받은 것만 고친 뒤 다시 한다.

## 3. 찾고 따로 확인한다

`<CORE_DIR>/references/stages/root-sync.md`의 "ADR 반영" 2~3을 따른다. 다른 점:

- 작업의 diff와 ADR 초안을 주지 않는다. "이 diff 때문에" 대신 "**지금 코드에서** 이 ADR의 결정이 더는 지켜지지 않는가"를 본다.
- 따로 확인하는 subagent는 작업 전후 대신 지금 코드와 `git log`로 판정한다.

## 4. 언제 왜 바뀌었는지 찾는다

찾은 것마다 바꾼 커밋과 PR, 그 결정을 담은 다른 ADR을 찾는다. 이유를 찾지 못했으면 **못 찾았다고 적는다.** 지어내지 않는다.

## 5. 사용자와 정한다

ADR마다 원문 인용, 코드 위치, 바뀐 때와 이유를 보이고 하나를 고르게 한다. 따로 확인한 판정이 달랐으면 둘 다 보인다.

| 결정 | 하는 일 |
| --- | --- |
| 이미 있는 ADR이 대체했다 | 그 ADR을 `by`로 적고 옛 ADR을 대체로 표시한다. 살아 있는 결정이 그 ADR에 없으면 아래로 간다 |
| 결정을 바꿨는데 ADR이 없다 | 사용자가 확인한 이유로 새 ADR을 써서 대체한다 |
| 지켜지고 있다, 코드가 잘못됐다 | ADR을 고치지 않는다 |

## 6. 초안을 쓴다

`root-sync.md`의 "ADR 반영" 4~6을 따른다. 다른 점:

- 새 ADR을 `<A>/adr/YYYYMMDD-<slug>.md`에 쓰고 `by`에 그 파일 이름을 적는다. PR 번호를 넣지 않는다.
- 옛 ADR은 아직 고치지 않는다.

초안을 사용자에게 보이고 `rewritten`은 원문과 고친 글을 나란히 보인다. 확인받으면 `<A>`를 커밋한다.

## 7. PR을 열고 정식 ADR로 옮긴다

PR을 올릴지 사용자에게 묻는다. 올리면 push하고 draft PR로 연다(`gh pr create --draft`). 저장소가 draft PR을 받지 않으면 보통 PR로 연다. 본문에는 대체한 ADR마다 바뀐 때와 이유를 적는다.

이어서 정식 ADR로 옮긴다. 글을 고쳐야 할 때만 묻는다.

1. 초안을 `<adr_dir>`로 옮긴다(`git mv`). 파일 이름은 `<adr_dir>/README.md`의 마지막 절을 따르고 PR 번호는 방금 연 PR의 것이다.
2. `by`와, 초안을 가리키던 ADR의 링크를 새 파일 이름으로 바꾼다.
3. 대체한 옛 ADR의 Status를 바꾼다.
4. `python3 "<EXEC>" adr-check <A>`를 통과할 때까지 고친다. 확인받은 글을 고쳐야 하면 고친 글을 사용자에게 보이고 확인받는다.
5. 바꾼 것을 `git add`하고, `<A>`를 `<A>/../_archive/pr-<PR번호>-<A의 폴더 이름>/`으로 옮겨(`git mv`) 커밋·push하고 draft를 푼다(`gh pr ready`).
