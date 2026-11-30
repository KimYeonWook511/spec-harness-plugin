---
name: adr-lint
description: 루트 ADR 전체(또는 일부)가 지금 코드와 맞는지 검사하고, 대체됐는데 표시가 빠진 것을 고칠 때 이 skill을 쓴다. "ADR 전체 검사", "adr lint", "ADR 점검해줘", "옛 ADR 정리", "낡은 ADR 찾아줘", "ADR이 코드랑 맞는지 봐줘" 같은 요청이 해당한다. 작업 하나가 바꾼 ADR을 반영하는 것은 `run`·`implement`의 Root Sync(루트 문서 반영)가 한다.
---

# 전체 ADR 검사

유효한 ADR이 지금도 코드에서 지켜지는지 보고, 사용자가 확인한 것만 **ADR만 고치는 별도 PR**에서 고친다. 코드는 고치지 않는다. 코드가 있는 저장소에서 쓴다.

- **`<SKILL_DIR>`** — 이 skill의 base directory 절대경로.
- **`<RUN_DIR>`** — `<SKILL_DIR>/../run`.
- **`<EXEC>`** — `<RUN_DIR>/scripts/execute.py`.
- **`<A>`** — 이 저장소의 `.spec-harness/run/adr-lint`. 커밋하지 않는다.

## 1. 범위를 정한다

`python3 "<EXEC>" adr-list`로 유효한 ADR의 수를 보고, 전체를 볼지 일부만 볼지 사용자에게 묻는다. 한 번에 다 보면 토큰이 많이 들고 PR이 커지므로, 40개가 넘으면 나누는 것을 권한다.

## 2. 작업 공간을 만든다

`<RUN_DIR>/references/stages/specify.md`의 "작업 공간 준비" 1~2를 따른다. slug는 `adr-lint`이고 spec 폴더는 만들지 않는다.

```bash
python3 "<EXEC>" adr-setup
python3 "<EXEC>" adr-start <A> --base origin/<base> --lint --only '<파일 이름 패턴>' ...
```

전체를 보면 `--only`를 뺀다. `adr-setup`이 `problems`를 주면 사용자에게 알리고, 확인받은 것만 고친 뒤 다시 한다.

## 3. 찾고 따로 확인한다

`<RUN_DIR>/references/stages/root-sync.md`의 "ADR 반영" 2~3을 따른다. 다른 점:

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

## 6. 반영하고 검사한다

`root-sync.md`의 "ADR 반영" 4~6과 같이 `<A>/adr-relations.json`에 적고 반영한다.

```bash
python3 "<EXEC>" adr-check <A>
```

통과할 때까지 반영을 고친다.

## 7. PR

PR을 올릴지 사용자에게 묻는다. 본문에는 대체한 ADR마다 바뀐 때와 이유를 적는다.
