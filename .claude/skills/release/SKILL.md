---
name: release
description: 이 플러그인의 새 버전을 낼 때 이 skill을 쓴다. 버전을 정하고, plugin.json을 올리는 PR을 만들고, 머지한 뒤 태그와 GitHub Release를 만든다. "배포해줘", "릴리스하자", "버전 올려줘", "태그 붙여줘", "릴리스 노트 써줘" 같은 요청이 해당한다.
---

# 새 버전 내기

push·태그·Release는 공개되므로 각 단계에서 사용자 확인을 받은 뒤 한다.

---

## 1. 버전을 정한다

```bash
LAST=$(git describe --tags --abbrev=0 main)
git log --format='%h %s%n%b' $LAST..main
```

버전은 [SemVer](https://semver.org/lang/ko/)를 따른다. 이 플러그인의 공개 API는 쓰는 저장소와 사용자가 기대는 아래 다섯이다.

- skill 이름과 인자
- `execute.py` 명령과 옵션
- 설정 키(`.spec-harness/config.json`)
- 저장소에 남는 파일의 위치와 형식(checklist, 검사 결과 파일, spec 폴더 구조)
- 게이트가 막는 조건

| 커밋들이 공개 API를 | 올릴 자리 |
| --- | --- |
| 지우거나 바꿔서, 쓰는 저장소가 고치지 않으면 막히거나 다르게 동작한다 | major |
| 하위 호환되게 더한다 | minor |
| 그대로 두고, 적힌 동작대로 되게 고친다 | patch |

커밋 종류(`feat`·`fix`·`!`)로 먼저 짐작하되, 판단은 커밋이 바꾼 효과로 한다. 커밋 종류와 효과가 다르면 사용자에게 알린다.

업데이트한 저장소가 고쳐야 하는 것이 있으면 `skills/update/migrations.md` 맨 위에 그 버전 절을 쓰고, 이 버전 PR에 함께 넣는다. major가 아니어도 그렇다.

---

## 2. README를 맞춘다

`readme` skill로 README 전체를 대조한다. 고칠 곳이 있으면 버전을 올리기 전에 따로 PR로 머지한다. 태그 뒤에 고치면 다음 버전에 들어간다.

---

## 3. 버전 PR을 만든다

`release-<버전>` 브랜치에서 `.claude-plugin/plugin.json`의 `version`을 바꾼다.

- 커밋 제목: `chore: 버전을 <버전>으로 올린다`. major면 `chore!:`로 쓰고 본문에 `BREAKING CHANGE:`와 업그레이드하면 할 일을 적는다.
- 마지막 태그 뒤 머지할 PR이 아직 남았으면 이 PR은 열어 두고 맨 마지막에 머지한다.

---

## 4. 릴리스 노트를 쓴다

마지막 태그부터 새 버전까지의 커밋 본문으로 쓴다. 사용자에게 초안을 보이고 확인받는다.

```markdown
태그 날짜: <YYYY-MM-DD>

## 업그레이드하면 할 일

- `migrations.md`에 이 버전 절이 있을 때만 둔다. 그 절을 옮기고 `/spec-harness:update`로 점검할 수 있다고 적는다.

## 바뀐 것

- 무엇이 달라지는지 쓰는 사람의 눈으로 적는다. 고친 이유가 필요하면 한 줄로 붙인다.

**전체 변경**: <이전 태그>...<새 태그>
```

- 바뀐 것이 많으면 `###`로 묶는다.
- README·skill만 고친 `docs`·`chore` 커밋은 쓰는 사람에게 달라지는 것이 있을 때만 적는다.

---

## 5. 머지하고 태그를 붙인다

```bash
gh pr merge <번호> --rebase --delete-branch
git checkout main && git pull
git tag v<버전>          # 메시지 없는 태그
git push origin v<버전>
```

태그는 이미 올린 뒤 옮기지 않는다.

---

## 6. GitHub Release를 만든다

```bash
gh release create v<버전> --verify-tag --latest --title v<버전> --notes-file <노트 파일>
```

노트 파일은 scratchpad에 둔다. 만든 뒤 Release 주소와 업그레이드하면 할 일을 사용자에게 알린다.
