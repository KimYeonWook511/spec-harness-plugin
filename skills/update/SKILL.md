---
name: update
description: spec-harness 플러그인을 새 버전으로 업데이트한 뒤 이 저장소의 설정과 문서를 새 버전에 맞출 때 이 skill을 쓴다. "spec-harness 업데이트했어", "새 버전에 맞춰줘", "/spec-harness:update" 같은 요청과, 작업을 시작할 때 저장소를 맞춘 버전이 설치된 버전과 다르다고 나왔을 때 쓴다. 플러그인을 내려받지는 않는다.
---

# 저장소를 새 버전에 맞추기

저장소를 맞춘 버전은 `.spec-harness/config.json`의 `plugin_version`에 남는다. 맞출 일은 [migrations.md](migrations.md)에 버전별로 있다. 사용자에게 묻는 법은 `<CORE_DIR>/references/asking.md`의 "질문 도구와 함께 쓸 때"를 따른다.

- **`<SKILL_DIR>`** — 이 skill의 base directory 절대경로.
- **`<PLUGIN_DIR>`** — `<SKILL_DIR>/../..` (플러그인 루트).
- **`<CORE_DIR>`** — `<PLUGIN_DIR>/core`.
- **`<EXEC>`** — `<CORE_DIR>/scripts/execute.py`.

---

## 작업을 시작할 때

`init-checklist`가 `plugin_version`을 주면 `state`에 따라 한다.

| state | 할 일 |
| --- | --- |
| `new` | 처음 쓰는 저장소라 지금 버전을 `recorded_file`에 기록했다. 이번 작업과 함께 커밋한다고 알린다 |
| `behind`, `unrecorded` | 저장소가 `recorded` 버전에 맞춰져 있다(`unrecorded`면 기록이 없다)고 알리고 묻는다. "지금 맞춘다"면 이 skill의 1부터 하고 작업으로 돌아온다. "나중에"면 `python3 "<EXEC>" plugin-version --later`로 남기고 작업을 이어 간다. 이 머신에서는 다음 버전을 설치할 때까지 다시 묻지 않는다 |
| `ahead` | 저장소는 `recorded`에 맞춰져 있는데 이 머신의 플러그인은 `installed`라, 옛 규칙으로 돌아 저장소와 다르게 동작할 수 있다고 알린다. 플러그인을 업데이트하고 다시 시작할지, 그대로 이어 갈지 묻는다 |

---

## 1. 버전을 확인한다

```bash
python3 "<EXEC>" plugin-version
```

설치된 버전(`installed`)을 사용자에게 보인다. 더 새 버전을 받으려던 것이면 `/plugin marketplace update KimYeonWook511-harness`와 `/reload-plugins`를 한 뒤 다시 부르라고 안내하고 끝낸다. `state`가 `same`이면 맞출 것이 없다. `ahead`면 플러그인을 업데이트하라고 알리고 끝낸다.

---

## 2. 할 일을 모은다

`migrations.md`에서 `recorded`보다 높고 `installed` 이하인 버전의 항목을 **오래된 버전부터** 모은다. 여러 버전을 건너뛰어도 사이의 버전을 빼지 않는다. `recorded`가 없으면 모든 항목이다. `<feature_root>/index.md`(기본 `features/index.md`)가 있으면 docs 저장소, 없으면 구현 저장소로 보고 대상이 맞는 항목만 남긴다.

---

## 3. 점검하고 보인다

항목마다 "확인"을 해 보고 이 저장소에 해당하는 것만 표로 보인다. 해당하지 않은 항목은 개수만 알린다.

| 버전 | 할 일 | 이 저장소에서 찾은 곳 | 고치는 법 |
| --- | --- | --- | --- |

`migrations.md`에는 고쳐야 하는 것만 있다. 쓰는 법이 달라진 것은 `recorded` 뒤 버전부터 `installed`까지의 Release 노트(https://github.com/KimYeonWook511/spec-harness-plugin/releases)에 있다고 함께 알린다.

저장소의 `CLAUDE.md`, `.claude/skills/`, 문서에 항목이 말하는 옛 이름이 남아 있으면 찾은 곳만 알린다. 저장소가 그 이름을 어떤 뜻으로 쓰는지 모르므로 고치지 않는다.

---

## 4. 고친다

사용자가 고른 것만 고친다. "머신마다"로 표시한 항목은 이 머신에서만 고쳐지므로 팀원도 각자 해야 한다고 알린다.

---

## 5. 기록한다

해당하는 항목을 모두 고쳤거나 사용자가 넘기기로 했으면 기록한다. 일부를 나중에 하기로 했으면 기록하지 않고 `--later`로 남긴다.

```bash
python3 "<EXEC>" plugin-version --record
```

고친 파일과 `.spec-harness/config.json`을 저장소 커밋 규칙대로 커밋한다. 다른 작업 중에 불렸으면 그 작업의 커밋과 나눈다. push는 사용자가 하라고 할 때만 한다.
