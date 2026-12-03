# GNGR 아임웹 외부 코드 관리

연결 안내: https://padoo-studio.github.io/gngr-custom/

**공통 코드는 2026-12-02에 전달받은 첨부본을 기준으로 다시 외부 배포합니다.** 게시판 공통도 공통 배포에 포함합니다. 메뉴·로그인·회원가입과 페이지별 코드는 기존 연결 상태를 유지합니다.

## 현재 관리 범위

| 내용 | 수정 파일 |
|---|---|
| 공통·게시판·메인 비주얼·마이페이지 | `src/common.css`, `src/common.js` |
| 메뉴 | `src/menu.css`, `src/menu.js` |
| 로그인·회원가입 | `src/account.css`, `src/account.js` |
| 어바웃 | `src/pages/about.css`, `src/pages/about.js` |
| 상품 상세 | `src/pages/product-*` |
| 섹션·위젯 ID·문구 | `config/kr.json` |
| 큐레이션 직접 삽입용 보관본 | `site-inline/curation.html` |

`common.css`·`common.js`에는 첨부 공통 코드만 포함됩니다. 로그인·회원가입 코드는 공통에 합치거나 수정하지 않았습니다. `account.css`·`account.js` 등 기존 연결 상태를 유지하세요. `board`는 별도 배포하지 않습니다.

사이트 공통 **Header Code**에서 다음 두 줄로 연결합니다. 기존 공통 인라인 스타일·스크립트만 이 연결로 교체합니다.

```html
<link rel="stylesheet" href="https://padoo-studio.github.io/gngr-custom/assets/common.css">
<script src="https://padoo-studio.github.io/gngr-custom/assets/common.js" defer></script>
```

첨부 원본은 `original/common-20261202.html`에 그대로 보관하고, 메인 비주얼의 섹션 지정은 유지했습니다. 이 첨부본에 없는 별도 페이지 코드나 연관상품·게시판 인접 글 목록 코드를 새로 합치지는 않았습니다. 해당 코드가 사이트에 별도로 설치되어 있다면 유지하세요.

## 갤러리 제목 옆 화살표

위젯 ID 대신 제목의 `gngr-gallery-arrow` 클래스로 지정합니다. 갤러리 제목의 HTML에 다음처럼 입력합니다.

```html
<span class="gngr-gallery-arrow">PLASTIC</span>
```

이 클래스가 있는 제목만 화살표가 나타납니다. PC에서는 연결된 카드에 마우스를 올리거나 키보드로 포커스할 때 표시하고, 모바일에서는 항상 표시합니다. 링크가 없는 항목에는 화살표가 생기지 않습니다. 기존 위젯 ID 지정은 제거했으므로 필요한 제목에 각각 클래스를 넣으세요. 공통 CSS 연결 주소는 그대로 사용합니다.

화살표는 `.gngr-gallery-arrow` 안에서 제목과 세로 중앙을 맞춥니다. 모바일 갤러리 제목의 패딩은 `src/common.css`의 `--gngr-gallery-caption-padding: 20px 20px 30px` 한 곳에서 조절합니다(위 20px · 좌우 20px · 아래 30px). 화살표 제목 아래의 추가 기준선 여백은 제거하며, 설명 텍스트의 행간은 유지합니다.

## 외부 연결

안내 페이지의 해당 CSS·JS 연결 코드를 기존 위치에 넣습니다. 페이지별 코드는 해당 페이지에만 연결합니다. CSS는 해당 적용 범위의 헤더 코드에 배치하면 첫 화면 스타일 지연을 줄일 수 있습니다. 상품 설명·아코디언 HTML은 유지합니다.

`h-menu-type5.menu-horizontal.row-cnt-3.row-cnt-mobile-3` 경로형 메뉴는 `sub_menu_hide` 유무와 관계없이 활성 밑줄을 숨깁니다. 모바일에서는 해당 메뉴 위젯의 왼쪽 패딩 20px · 위 10px · 아래 3px를 적용하며 `src/common.css`에서 관리합니다. 글자 크기는 별도로 덮어쓰지 않고 위젯의 PC 설정(현재 13px)을 사용합니다. 경로 화살표는 PC·모바일 모두 양쪽 간격 8px로 맞추고, 높이는 PC 9px · 모바일 7px로 표시합니다.

동일한 `row-cnt-3.row-cnt-mobile-3` 구성의 경로 메뉴(type5)와 상품 카테고리 메뉴(type1)는 `sub_menu_hide`가 있어도 공개 모바일 화면에서 표시합니다. 관리자 로그인 여부와 관계없이 같은 스타일을 적용합니다.

어바웃 버튼의 세로 배치·왼쪽 정렬은 `src/pages/about.css`에서 ONLINE 섹션 `#s202611205c0a326572760` 안의 버튼 위젯에만 적용합니다. 글로벌 복제 시 `config/kr.json`의 `aboutOnline` 섹션 번호를 변경하세요. 다른 섹션의 버튼에는 적용하지 않으며, `about.css`·`about.js`의 연결 주소는 그대로 유지합니다.

모바일(991px 이하)의 갤러리 그리드는 항목 사이 가로·세로 간격을 20px로 맞춥니다. 화면 전체 폭을 쓰는 확장 영역의 상품·기획전 위젯은 좌우 20px를 추가하고, 이미 `.inside`에 좌우 20px가 있는 일반 영역에는 중복 추가하지 않습니다. 이 규칙은 `src/common.css`에서 관리하며 PC 배치와 슬라이더의 위치 계산은 변경하지 않습니다.

모바일 상품 카테고리의 `h-menu-type1.menu-horizontal.row-cnt-3.row-cnt-mobile-3` 메뉴는 왼쪽 패딩 20px로 표시하며 글자 크기는 위젯의 PC 설정(현재 13px)을 사용합니다. 상품 정렬 도구는 `margin: 20px 0 5px` · padding 0으로 왼쪽에 배치하고 선택 상자 높이를 30px로 맞춥니다. 상품 정보는 상품명 → 가격 → 컬러 순서이며 상품명 하단 마진은 0입니다. 상품 목록·기획전의 `.thumb-row .shop-item` 하단 마진은 30px로 통일하고, 비어 있는 상품 배지 영역은 숨겨 추가 행 높이·여백을 없앱니다. 내용이 있는 배지는 유지합니다. PC 상품 배열은 유지합니다.

모바일 푸터는 고객센터를 첫 줄, 안내·서비스를 두 번째 줄의 2열, 소셜을 마지막 줄로 배치합니다. 갤러리·상품 슬라이드의 화살표는 모바일에서 좌우 20px, PC에서 기존 40px 간격을 사용합니다.

모바일 공통 푸터의 `.button_wrap` 버튼 간격은 3px입니다. **글로벌 복제 시 주의:** 이 규칙은 `footerPrimary` 섹션을 대상으로 하므로 `config/kr.json`의 `targets.footerPrimary.id`를 복제 사이트의 공통 푸터 섹션 번호로 바꾸세요(한국어 사이트: `s202611041e8c7e1b709b9`). 동일 설정이 푸터 버튼 정렬·PC 세로 구분선·모바일 열 배치에도 사용됩니다.

푸터 정보 문구의 `.footer-info-txt` 클래스는 PC에서 12px · `#777874`, 모바일에서 11px · `#999a96` · 상단 패딩 8px로 표시합니다. 내부 링크와 span도 같은 글자 크기·색상을 상속합니다.

모바일 헤더에 공통 코드로 보더를 추가하지 않습니다. 겹치기가 꺼진 기본 헤더와 스크롤 후 고정된 헤더는 관리자가 설정한 하단 보더 색을 투명하게 바꿉니다. 최상단 겹치기 상태에서는 관리자 보더 설정을 유지하며, 헤더 내용의 불투명도와 보더 굵기·스타일은 변경하지 않습니다.

모바일 게시판 상세(767px 이하)는 그리드의 중복 여백을 제거하고 `.board_view`에서 위아래 30px·좌우 20px를 관리합니다. 상단에 1px `#f0f0f0` 보더를 표시하고 하단 보더는 제거합니다. 상세 바로 뒤에 가로선·여백 위젯만 있는 섹션은 숨기며, 섹션 ID를 사용하지 않아 글로벌 복제에도 동일하게 적용됩니다. 카테고리는 13px로 첫 줄에, 제목은 1.5em로 다음 줄에 표시하고 제목 아래 구분선은 숨깁니다. 연관상품 제목은 13px, 상품명·판매가·할인 전 가격은 12px로 표시합니다. 게시판 목록과 PC 상세 레이아웃에는 적용하지 않습니다.

모바일의 ‘100% 채우기’ 비주얼은 `.gngr-main-visual__text`가 있는 텍스트 영역을 `.op`의 내부 높이 100%에 맞춥니다. 아임웹이 추가한 헤더 상단 여백과 화면 전체 높이가 중복되어 하단 링크가 잘리는 것을 방지하며, 고정 높이 비주얼과 PC 설정에는 적용하지 않습니다.

상품 설명 아코디언은 `assets/product-accordion.css`와 `assets/product-accordion.js`로 독립 배포합니다. 이 두 파일만 연결하면 다른 상세 리뉴얼 기능 없이 아코디언 디자인·열고 닫기·PC 페이/사은품 아래 이동만 적용됩니다. `product.css`·`product.js`에는 아코디언 구현이나 자동 연결을 포함하지 않으므로, 전체 상세 리뉴얼에서도 아코디언 연결 두 줄은 별도로 유지하세요. 상세 상단 공통 영역은 이동하지 않습니다.

GitHub에서 src·config 파일을 수정해 main에 저장하면 Actions가 검사 후 자동 배포합니다. 초록색 성공 표시 후 새로고침하면 반영되며, 캐시에 따라 잠시 늦어질 수 있습니다. dist는 자동 생성 결과이므로 직접 수정하지 않습니다.

## ID 관리와 글로벌 복제

config/kr.json의 targets에 실제 ID·영역 이름을 적고 src에서 `{{관리키}}`로 참조합니다. 빌드가 CSS·JS에 실제 ID를 넣습니다. 서비스 고정 ID는 그대로 유지합니다.

한국어 설정을 덮어쓰지 말고 config/en.json 등으로 복사한 뒤 해당 사이트의 ID·문구를 입력합니다. workflow에 `python3 scripts/build.py --site en --out dist/en` 빌드를 추가하고 해당 언어 경로의 연결 코드를 사용합니다. 현재는 kr만 배포합니다.

## 검증·복구

자동 검사 실패 시 새 배포를 진행하지 않습니다. 실제 아임웹의 결제·로그인 동작은 적용 후 확인해야 합니다. 문제 발생 시 변경을 되돌리는 커밋을 저장하고 배포 완료를 기다립니다.

로컬 빌드: `python3 scripts/build.py`. 선택 QA: `npm install` 후 `npm test`.

## 상품 상세 리뉴얼 활성화

`original/product-disabled.html`의 HTML 주석 안 CSS·JS를 `src/pages/product-layout.css`와 `src/pages/product-layout.js`로 분리하여 상품 상세 배포에 포함합니다. PC 이미지·썸네일 배치, 좌우 화살표, 컬러명 표시와 버튼 스타일을 활성화했습니다. 컬러 옵션의 `data-title`은 상품 이동 코드와 함께 사용할 수 있도록 유지합니다. 원본 파일은 복구용 보관본이며 실행 대상은 src 파일입니다. 추천상품 숨김 설정은 해제되어 있습니다.

## 컬러 옵션과 추가 상품 연결

`src/pages/product-colors.css`·`src/pages/product-colors.js`에 OTHER COLOR 숨김·스타일과 상품 이동을 통합했습니다. 추가 상품은 DOM에 유지하여 연결 정보를 읽습니다. 컬러명과 상품명 끝부분을 비교하며, 연결 대상이 없거나 중복되는 컬러는 호버명만 표시하고 선택을 차단합니다. COLOR와 COLOR * 모두 제목 대신 컬러명을 표시합니다.
