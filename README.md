# GNGR 아임웹 코드 관리

연결 안내: https://padoo-studio.github.io/gngr-custom/

이 저장소는 아임웹 커스텀 CSS/JS를 관리합니다. 웹사이트 본체와 상품 데이터는 아임웹에 있습니다.

## 처음 적용

1. 기존 아임웹 코드 위젯을 별도 백업합니다.
2. **전체 코드 - 리뉴얼** 위젯은 안내 페이지의 `common` 연결 코드로 교체합니다. 기존 **공통 코드** 위젯은 비웁니다.
3. **게시판은 common에 포함**됐으므로 기존 board 연결 코드를 제거합니다. 메뉴 / 로그인은 각각 `menu / account`로 별도 연결합니다.
4. **큐레이션은 사이트에 직접 유지**합니다. curation 외부 연결은 제거하고 원래 페이지 코드를 사용합니다. 경로 화살표 CSS는 common으로 이동했으므로 중복 부분은 제거할 수 있습니다. `site-inline/curation.html`에 직접 삽입용 코드가 있습니다. 어바웃은 해당 페이지에 about을 연결합니다.
5. **가이드**의 표 스타일은 common에 포함되어 있으므로 페이지의 기존 표 CSS를 제거합니다. 표 HTML과 `gngr-repair-table`, `gngr-repair-table-wrap` 클래스는 유지합니다.
6. **상품 상세**는 전달한 숨김·추천상품·아코디언 스타일/동작·위치 이동 코드들을 `product` 연결 코드 하나로 교체합니다. 상품 설명·아코디언 HTML은 유지합니다. 추천상품은 현재 숨김 유지입니다.
7. 아임웹 미리보기에서 확인 후 게시합니다. 모바일 전용 리뉴얼 작업은 아직 하지 않았습니다.

```html
<!-- 전체 공통 CSS: 사이트 헤더 코드에 권장 -->
<link rel="stylesheet" href="https://padoo-studio.github.io/gngr-custom/assets/common.css">
<script src="https://padoo-studio.github.io/gngr-custom/assets/common.js" defer></script>
```

안내 페이지의 최신 연결 코드는 CSS와 JS를 직접 연결합니다. 첫 화면 디자인에 필요한 전체 공통·게시판·메뉴·로그인 CSS는 기존과 동일한 적용 범위의 헤더 코드에 넣는 것을 권장합니다. 페이지별 CSS는 해당 페이지 헤더 또는 맨 위 코드 위젯에 넣습니다. JS는 각 영역에 defer로 연결합니다. 이전 loader.js 연결 코드는 제거한 후 교체하세요. 새 직접 연결 코드를 중복 삽입하지 마세요.

이전 loader.js 방식도 계속 지원하며, 파일 목록을 내장하고 JS를 미리 다운로드하도록 개선했습니다. 다만 defer 로더에서 CSS를 뒤늦게 찾는 구조이므로 첫 화면에는 직접 CSS 연결을 권장합니다.

기존 CSS·JS를 남긴 채 연결 코드를 추가하면 충돌·중복 실행이 생길 수 있습니다. **교체** 방식으로 적용합니다.

## 수정할 파일

| 파일 | 역할 |
|---|---|
| `config/kr.json` | 실제 섹션·위젯 ID, 이름, 번역 문구, 추천상품 숨김 설정 |
| `src/common.css` | 전체 공통·가이드 표·페이지 메뉴 경로 화살표 |
| `src/board.css`, `src/board.js` | 게시판 소스 — common에 자동 합침 |
| `src/menu.css`, `src/menu.js` | PC 메가메뉴 |
| `src/account.css`, `src/account.js` | 로그인·회원가입 |
| `site-inline/curation.html` | 큐레이션 페이지 직접 삽입용 보관본 |
| `src/pages/about.*` | 어바웃 |
| `src/pages/product-*` | 상품 상세의 기능별 코드 |
| `original/` | 전달받은 원본·비활성 코드 보관. 배포하지 않음 |
| `docs/CHANGES.md` | 변경 내용과 검증 범위 |

GitHub에서 위 파일을 수정해 main에 저장하면 Actions가 자동 빌드·배포합니다. 성공한 배포가 완료된 후 새 방문·새로고침부터 반영됩니다. GitHub Pages 캐시 때문에 즉시 반영되지 않을 수 있습니다. 이미 열린 페이지는 새로고침이 필요합니다.

`dist/`는 자동 생성 결과라 직접 수정하지 않습니다. CSS·JS 문법 오류 등 빌드 실패 시 배포하지 않아 이전 배포가 유지됩니다. CSS 파싱과 주요 동작 QA도 자동 배포 전에 수행합니다.

## ID와 영역 추가

```json
"newSection": {
  "id": "s실제ID",
  "name": "관리하기 쉬운 실제 섹션명",
  "module": "about"
}
```

실제 ID는 아임웹이 생성한 영문·숫자 ID를 넣습니다. 이름만 바꿔도 됩니다. `src`에서는 아래처럼 참조합니다.

```css
/* ================================================
   1. 새 영역
================================================ */
#{{newSection}} .inside { /* 필요한 스타일 */ }
```

JS 문자열에서도 `'{{newSection}}'` 또는 `'#{{newSection}}'`로 참조합니다. 빌드가 실제 ID로 바꿉니다. 새 ID를 설정에 등록하는 것만으로 기능이 생기지는 않으며, src에서 해당 키를 사용해야 합니다. `doz_body`, `prod_detail`, `naverPayWrap` 같은 아임웹·서비스 고정 ID는 복제용 ID 목록에서 제외했습니다.

## 글로벌 사이트 복제

한국어 사이트와 글로벌 사이트가 동시에 운영되므로 **kr.json을 글로벌 ID로 덮어쓰지 마세요.**

1. `config/kr.json`을 복사해 `config/en.json`을 만듭니다.
2. targets의 id와 name, text의 번역 문구를 바꿉니다. class명은 공통으로 유지합니다.
3. workflow 빌드 단계에 `python3 scripts/build.py --site en --out dist/en`을 추가합니다.
4. 영어 사이트는 `https://padoo-studio.github.io/gngr-custom/en/loader.js`를 연결합니다.
5. 다른 언어도 같은 방식으로 추가합니다. 경로와 페이지 번호에 의존하지 않아 페이지 복제 후에도 연결 위치만 유지하면 됩니다.

현재는 **kr만 배포**되어 있습니다. en 파일·링크는 실제 글로벌 ID를 받은 뒤 생성합니다.

## 숨김과 비활성 코드

`config/kr.json`의 `product.hideRecommendation`은 true입니다. false로 바꾸면 추천상품 숨김 규칙이 빌드에서 빠집니다. 비활성 상세 리뉴얼 코드 전체를 활성화하는 옵션은 아닙니다. 그 코드는 original에만 있습니다.

## 검증·복구

배포 전 자동 JS 문법 검사, ID 형식 및 미치환 토큰 검사를 수행합니다. CSS 파싱·로더 중복/순서·상품 상세 동작·복제 ID 치환은 QA 스크립트로 확인했습니다. 실제 아임웹 관리자·결제·로그인 흐름은 연결 후 확인해야 합니다.

문제가 있으면 아임웹 위젯을 백업 코드로 되돌립니다. 외부 코드만 되돌리려면 GitHub에서 해당 변경을 되돌리는 커밋을 저장하고 배포 완료를 기다립니다.

로컬 빌드: `python3 scripts/build.py` (Python 3, Node 필요). 선택 QA: `npm install` 후 `npm test`.

기존 `data-gngr-module="common"` 연결은 계속 지원되며 게시판까지 함께 적용됩니다. 기존 board 로더를 함께 둬도 common으로 통합해 중복 실행을 막지만, 사용하지 않는 연결 코드는 제거하세요. 안내 페이지에서는 신규 board·curation 연결을 제공하지 않습니다. 이전 직접 board.css/board.js URL은 호환성을 위해 유지합니다.
