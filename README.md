# LFGC 유아부 아카이브 — 런던순복음교회 유아부 아카이브

유럽의 작은 한인교회 교회학교(유아부 등)에 **설교 PPT · 대본, 공과 · 만들기, 가정 학습지 · 액티비티 북, 율동 영상, 연극 · 스킷, 연간계획표 · 운영 자료**를 무료로 나누는 공개 자료실입니다.

- 라이브: <https://luh702.github.io/lfgc-archive/>
- 저장소: <https://github.com/luh702/lfgc-archive>
- 내부 출석부(`luh702/lfgctoddler`)와는 주소·저장소·자료가 완전히 분리되어 있습니다. 이 사이트에는 아이들의 이름·사진·출석 정보가 전혀 들어가지 않습니다.

## 구성

| 파일 | 역할 |
| --- | --- |
| `index.html` | 페이지 뼈대 (헤더 · 히어로 · 카테고리 탭 · 필터 · 카드 목록 · 관리자 모달) |
| `styles.css` | Soft 3D 디자인 (아이보리/연하늘 배경, 흰 카드, 코랄 · 인디고 · 민트 배지), 390px 모바일~1280px 데스크탑 반응형 |
| `app.js` | `data/archive-data.json` 로딩, 카테고리 · 월별 · 절기별 필터, 키워드 검색, 관리자(비밀번호 SHA-256) 추가 · 수정 · 삭제 · 링크 연결, localStorage 저장, JSON 내보내기/가져오기 |
| `data/archive-data.json` | **자료 목록의 유일한 원본 데이터**. 사이트는 이 파일만 읽어 화면을 그립니다 |
| `assets/` | 파비콘 · 순복이 캐릭터 이미지 |
| `.nojekyll` | GitHub Pages에서 Jekyll 처리 없이 정적 파일 그대로 배포 |

## OneDrive 폴더 분류 규칙

자료 원본은 사용자의 OneDrive에 두고, 이 저장소에는 **목록(메타데이터)과 공유 링크만** 둡니다.

### 포함하는 것 (유아부 사역 자료만, 읽기 전용 조회)

| 카테고리 (`category`) | 이름 | OneDrive 원본 예시 |
| --- | --- | --- |
| `sermon` | ① 설교 PPT · 대본 | 루트의 `1213_*`, `1220_*`, `1225_*`, `1227_*` 설교 PPT · 대본 · 미리보기, `2023 1-2학기 설교 PPT/` 하위 27개 PPT |
| `craft` | ② 공과 · 만들기 | (추가 예정) |
| `home` | ③ 가정 학습지 · 액티비티 북 | (추가 예정) |
| `dance` | ④ 율동 영상 | (추가 예정) |
| `drama` | ⑤ 연극 · 스킷 | (추가 예정) |
| `plan` | ⑥ 연간계획표 · 운영 자료 | `2027년 유아부 연간계획표.pdf`, `2027년_유아부_연간계획표_v4.{docx,hwp,hwpx,xlsx}`, `구약성경_시대별_한눈에_정리표.{pdf,png}` |

- `2027년 유아부 연간계획표`는 **최신 v4만** 싣고, v2 · v3 · `.BAK` · `-DESKTOP-…` 사본은 제외했습니다.
- `2023 1-2학기 설교 PPT` 하위 파일의 날짜·월은 파일명의 주일 순서(1과 = 2023-01-01 신년주일)로 계산했고, 파일명에 적힌 날짜(`3월26일-13과`, `5월21일-21과`)와 절기(종려 · 부활 · 어린이 · 성령강림주일)로 교차 확인했습니다.

### 절대 넣지 않는 것

`LFGC 유아부 사진첩`(아이 사진), `개인 중요 보관소`, `논문`, `문서`, `사진`, `Desktop`, `HangulJasoFixer2.exe`, `콘티.docx`, `문서 (3).docx`, `프레젠테이션.pptx`, 출석부의 학생 · 교사 개인정보.

### 공유 링크

- 아직 개별 파일의 OneDrive 익명 공유 링크를 만들지 않았습니다. 그래서 초기 JSON의 모든 항목은 `"url": ""`, `"shareStatus": "pending"`이고, 화면에는 **`공유 링크 연결 예정`** 으로 표시됩니다.
- 파일별로 공유 링크(`microsoft files share --id … --type view`)를 만든 뒤, 관리자 모드의 **`링크 연결`**(또는 JSON의 `url`)에 붙여 넣으면 카드 버튼이 **`자료 열기 ↗`** 로 바뀝니다.
- 공유는 사용자가 승인한 파일에만 만듭니다.

## `data/archive-data.json` 스키마

```jsonc
{
  "schemaVersion": 1,
  "site": {
    "title": "런던순복음교회 유아부 아카이브",
    "shortTitle": "LFGC 유아부 아카이브",
    "description": "…",
    "updatedAt": "2026-12-19",          // YYYY-MM-DD
    "source": "OneDrive 유아부 자료(read-only) 목록에서 생성"
  },
  "categories": [                        // 화면의 카테고리 탭 (순서대로 표시)
    { "id": "sermon", "name": "설교 PPT · 대본", "color": "coral", "desc": "…" }
    // id: sermon | craft | home | dance | drama | plan
    // color: coral | mint | sky | sun | rose | indigo
  ],
  "seasons": [                           // 절기별 필터 칩
    { "id": "christmas", "label": "성탄절" }
    // id: christmas | easter | winter-camp | spring-camp | summer-camp | autumn-camp | other
  ],
  "items": [
    {
      "id": "sermon-1225-ppt",            // 고유 ID (관리자에서 추가하면 custom-…)
      "title": "1225 크리스마스가 뭐에요",
      "category": "sermon",               // categories[].id
      "type": "pptx",                     // pptx|pdf|md|docx|hwp|hwpx|xlsx|png|jpg|mp4|zip|etc
      "fileName": "1225_크리스마스가_뭐에요.pptx",
      "date": "2026-12-25",               // 설교·사용 날짜 (없으면 "")
      "month": [12],                      // 월별 필터 (1~12 배열)
      "season": ["christmas"],            // 절기별 필터 (seasons[].id 배열)
      "tags": ["주일설교", "PPT", "성탄절"],
      "description": "2026년 12월 25일 성탄절 설교 PPT입니다.",
      "onedrivePath": "/1225_크리스마스가_뭐에요.pptx",   // 원본 보관 위치
      "fileSize": 27757614,               // 바이트
      "modifiedAt": "2026-12-01T10:25:35Z",
      "url": "",                          // OneDrive 공유 링크 (없으면 "")
      "shareStatus": "pending"            // url 있으면 shared, 없으면 pending
    }
  ]
}
```

- 카드에 표시되는 값: 카테고리 배지 · 파일 형식 배지 · 제목 · 설명 · 월/절기/태그 · 날짜 · 파일 크기 · 파일명 · 공유 상태 버튼.
- `url`이 비어 있으면 화면에 `공유 링크 연결 예정`(비활성)이, 채워지면 `자료 열기 ↗`(새 창)가 표시됩니다.

## 관리자 모드 (자료 추가 · 수정 · 삭제 · 링크 연결)

1. 오른쪽 위 **`관리자`** 버튼 → 비밀번호 입력 모달 → 기본 비밀번호 **`1004`**.
2. 잠금이 풀리면 상단에 관리자 도구 막대가 나타납니다.
   - **새 자료 추가 / 수정 / 삭제 / 링크 연결** — 카드 아래 관리 버튼 또는 도구 막대
   - **JSON 내보내기** — 현재 목록을 `archive-data.json`으로 내려받기
   - **JSON 가져오기** — 내려받았거나 직접 고친 JSON을 불러오기
   - **비밀번호 변경** — 현재 비밀번호 확인 후 새 비밀번호로 변경
   - **원본으로 되돌리기** — 이 브라우저에 저장된 편집 내용을 버리고 `data/archive-data.json` 원본으로 복귀
   - **잠그기** — 관리자 모드 종료
3. 편집 내용은 정적 호스팅(GitHub Pages)에는 직접 쓸 수 없으므로 **브라우저 `localStorage`**(`lfgc_archive_data_v1`)에 즉시 저장됩니다. 모두에게 반영하려면 **JSON 내보내기 → 받은 `archive-data.json`을 저장소의 `data/archive-data.json`에 커밋 · 푸시**하면 됩니다.

### 비밀번호

- 기본 비밀번호 `1004`는 평문으로 저장하지 않고 **SHA-256 해시**로 비교합니다 (`DEFAULT_PW_HASH` in `app.js`).
- 관리자 패널에서 바꾼 비밀번호는 **그 브라우저의 `localStorage`**(`lfgc_archive_pw_hash_v1`)에 해시로만 저장됩니다. 다른 기기에서는 다시 기본 비밀번호(`1004`)로 열립니다.
- 정적 페이지의 잠금은 실수로 인한 편집을 막는 가벼운 보호입니다. 민감한 비밀 정보는 이 저장소에 두지 마세요. (기본 비밀번호를 바꾸고 모든 기기에 적용하려면 `app.js`의 `DEFAULT_PW_HASH`를 새 해시로 바꿔 푸시합니다.)

## 배포

- GitHub Pages (`main` 및 `gh-pages` 브랜치, 루트 디렉터리) · `.nojekyll` 포함 · 빌드 단계 없음.
- 로컬 미리보기: `python3 -m http.server 8000` 후 <http://localhost:8000/> (`fetch`로 JSON을 읽으므로 `file://` 대신 로컬 서버로 여세요).

## 사용 안내

이 아카이브의 모든 자료는 런던순복음교회 유아부가 정성껏 만든 것입니다. 유럽의 한인교회 교회학교(유아부 · 어린이부 등)에서 **비영리 사역 목적**으로 자유롭게 사용하실 수 있으며, 상업적 재판매는 금합니다.
