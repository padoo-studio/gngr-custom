/* ================================================
   상품 옵션 언어 설정 — config/<언어>.json → product.options
   빌드 결과에 포함되므로 사이트 직접 삽입 시에도 별도 요청 없이 동작합니다.
   렌즈 안내 문구만 사이트의 window.GNGR_PRODUCT_TEXT.lensNotice에서 지정합니다.
================================================ */
(() => {
  if (window.__gngrProductOptions) return;
  const settings = {{json.product.options}};
  const normalize = value => (value || '').normalize('NFKC')
    .toLowerCase().replace(/\s+/g, ' ').trim();
  const colorTitle = value => normalize(value).replace(/\s*\*$/, '').replace(/\s+/g, '');
  const colorTitles = new Set(settings.colorTitles.map(colorTitle));
  const optionalSuffixes = settings.optionalSuffixes.map(normalize).filter(Boolean);
  // 각 묶음 안의 단어는 모두 포함, 묶음 사이에서는 하나만 일치하면 됩니다.
  const lensTitleKeywords = settings.lensTitleKeywords.map(words => words.map(normalize))
    .filter(words => words.length && words.every(Boolean));

  window.__gngrProductOptions = {
    text: {
      ...settings.text,
      lensNotice: typeof window.GNGR_PRODUCT_TEXT?.lensNotice === 'string'
        ? window.GNGR_PRODUCT_TEXT.lensNotice.trim()
        : ''
    },
    isColorTitle: value => colorTitles.has(colorTitle(value)),
    isLensTitle: value => {
      const name = normalize(value);
      return lensTitleKeywords.some(words => words.every(word => name.includes(word)));
    },
    optionalBaseName: value => {
      const name = normalize(value);
      const suffix = optionalSuffixes.find(value => name.endsWith(value));
      return suffix ? name.slice(0, -suffix.length).trim() : null;
    }
  };
})();
