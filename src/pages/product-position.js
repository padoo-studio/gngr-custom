/* ================================================
   1. PC 상품 설명 아코디언 — 페이·사은품 아래 배치
   모바일에서는 상품 설명의 원래 위치 유지.
================================================ */
(() => {
  // 분리 전 상세 코드가 캐시에 남아 있어도 새 상품 설명 이동은 초기화.
  if (window.__gngrSummaryAccordionPosition) return;
  window.__gngrSummaryAccordionPosition = true;
  const desktop = matchMedia('(min-width: 992px)');
  let frame = 0;
  let source;
  let marker;
  let container;
  let fallback;
  function visible(element) {
    if (!element || !element.getClientRects().length) return false;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    for (let node = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        Number(style.opacity) === 0
      )
        return false;
    }
    return true;
  }
  function restore() {
    if (source && marker?.isConnected && source.parentElement === container)
      marker.after(source);
    container?.remove();
    container = null;
  }
  function update() {
    frame = 0;
    const form = document.querySelector('#prod_goods_form');
    if (!form) return;
    const social = form.querySelector('._social_pc_position');
    const buyButtons = form.querySelector(':scope > .buy_btns.pc');
    if (!desktop.matches) {
      restore();
      return;
    }
    // 특정 결제 버튼 대신 페이 영역 전체 기준. 품절이면 PC 버튼 아래.
    let target = visible(social) ? social : visible(buyButtons) ? buyButtons : null;
    if (!target) return;
    while (target.parentElement && target.parentElement !== form)
      target = target.parentElement;
    if (target.parentElement !== form) return;
    // 사은품과 함께 움직일 때도 페이 → 사은품 → 아코디언 순서 유지.
    if (target.nextElementSibling?.classList.contains('gngr-freebie-position')) {
      target = target.nextElementSibling;
    }
    // 상품 설명의 아코디언만 이동. 상세 상단 공통 영역은 건드리지 않음.
    const candidate =
      (source?.isConnected && source.parentElement === container && source) ||
      form.querySelector('.goods_summary .accordion.accordion-gg');
    if (candidate && candidate !== source) {
      restore();
      marker?.remove();
      source = candidate;
      marker = document.createComment('GNGR 아코디언 원위치');
      source.before(marker);
    }
    if (!source?.isConnected || !marker?.isConnected) return;
    if (!container) {
      container = document.createElement('div');
      container.className = 'gngr-detail-accordion fr-view';
      container.append(source);
    }
    if (target.nextElementSibling !== container) target.after(container);
    if (!container.classList.contains('is-positioned')) container.classList.add('is-positioned');
    clearTimeout(fallback);
    if (document.documentElement.classList.contains('gngr-accordion-original-visible')) {
      document.documentElement.classList.remove('gngr-accordion-original-visible');
    }
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  function start() {
    const root = document.querySelector('#prod_detail');
    if (!root) return;
    // 배치할 버튼 영역이 끝내 나타나지 않아도 설명을 영구히 숨기지 않음.
    fallback = setTimeout(() => {
      if (!container?.isConnected) document.documentElement.classList.add('gngr-accordion-original-visible');
    }, 8000);
    new MutationObserver(schedule).observe(root, {
      childList: true, subtree: true,
      attributes: true, attributeFilter: ['class', 'style', 'hidden']
    });
    desktop.addEventListener('change', schedule);
    window.addEventListener('resize', schedule, { passive: true });
    window.addEventListener('load', schedule, { once: true });
    document.fonts?.ready.then(schedule);
    schedule();
  }
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
