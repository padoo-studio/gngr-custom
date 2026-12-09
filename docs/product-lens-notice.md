# 상품 상세 사이트별 설정

상품 상세 CSS·JS는 기존 공통 링크로 사용합니다. 렌즈 안내 문구와 추천상품 섹션 번호만 사이트에서 설정합니다.
기존 상품 상세 전체 인라인 코드는 제거하고 다음 순서로 넣습니다.

```html
<script>
window.GNGR_PRODUCT_TEXT = {
  lensNotice: "* 렌즈 가공시 교환/환불이 어렵습니다."
};
window.GNGR_PRODUCT_SECTIONS = {
  recommendation: "s2026111807905a64c1a5d" // 한국 사이트 예시. 복제한 사이트의 실제 섹션 번호로 교체.
};
</script>
<link rel="stylesheet" href="https://padoo-studio.github.io/gngr-custom/assets/product.css">
<script src="https://padoo-studio.github.io/gngr-custom/assets/product.js" defer></script>
```

설정 코드는 product.js보다 앞에 넣습니다. 섹션 번호는 # 없이 입력하고, 이미 #이 붙은 값도 사용할 수 있습니다.
추천상품 섹션 번호가 없거나 해당 섹션이 페이지에 없으면 다른 섹션을 추측해 이동하거나 구매평을 계속 숨기지 않습니다.
추천상품 여백과 구매평 위로 이동하는 기능은 지정한 섹션에만 적용됩니다.
안내 문구를 설정하지 않거나 빈 문자열로 지정하면 안내 문구와 그 여백이 생기지 않습니다.
문구는 HTML로 해석하지 않고 일반 텍스트로 표시합니다. 국가 선택의 수량 위 배치·아래 보더 제거·하단 20px·모바일 좌우 여백은 공통 상품 코드에 그대로 포함됩니다.

영어:

```js
lensNotice: "* Exchanges and refunds may be limited once the lenses have been processed."
```

일본어:

```js
lensNotice: "※ レンズ加工後は、交換・返品をお受けできない場合がございます。"
```

한국어·영어·일본어 사이트에서 같은 product.css/product.js 주소를 사용하며, 사이트별 lensNotice와 recommendation만 다르게 입력합니다.
옵션 제목의 언어를 바꾸는 경우에는 별도로 product.options.lensTitleKeywords의 렌즈 옵션 인식 기준도 확인합니다.
나머지 옵션 문구와 인식 기준은 기존 config/<언어>.json 설정을 유지합니다.
