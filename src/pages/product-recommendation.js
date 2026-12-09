/* ================================================
   1. 추천상품 — 표시 중인 구매평 위로 이동
================================================ */
(() => {
  if (window.__gngrRecommendation) return;
  window.__gngrRecommendation = true;
  // 사이트별 추천상품 섹션 번호만 공통 product.js보다 앞에서 지정합니다.
  const configuredId = window.GNGR_PRODUCT_SECTIONS?.recommendation;
  const sectionId = typeof configuredId === 'string' ? configuredId.trim().replace(/^#/, '') : '';
  const html = document.documentElement;
  let frame = 0;
  let fallback;
  function displayed(element) {
    return Boolean(element && element.getClientRects().length);
  }
  function reveal() {
    html.classList.remove('gngr-order-pending');
    html.classList.add('gngr-order-ready');
    clearTimeout(fallback);
  }
  function move() {
    frame = 0;
    const section = sectionId ? document.getElementById(sectionId) : null;
    if (!section) {
      reveal();
      return;
    }
    section.classList.add('gngr-product-recommendation');
    const photo = [...document.querySelectorAll('#prod_detail .iewb-744')].find(displayed);
    const normal = [
      ...document.querySelectorAll(
        '#prod_detail .detail_review_wrap, #prod_detail .detail_review_wrap_mobile',
      ),
    ].find(displayed);
    const target = photo || normal;
    if (!target) return;
    if (section.nextElementSibling !== target) target.before(section);
    reveal();
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(move);
  }
  function start() {
    if (!document.querySelector('#prod_detail')) return;
    if (!sectionId) {
      reveal();
      return;
    }
    html.classList.add('gngr-order-pending');
    fallback = setTimeout(reveal, 5000);
    schedule();
    // 크기 변경 때마다 다시 숨기지 않음. 리뷰가 사라지는 문제 방지.
    window.addEventListener('resize', schedule, { passive: true });
    new MutationObserver(schedule).observe(document.querySelector('#prod_detail'), {
      childList: true,
      subtree: true,
    });
  }
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
