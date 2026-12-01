/* ================================================
   1. PC 아코디언 — 네이버페이 아래 배치
   버튼이 없으면 원래 위치 유지. 모바일 전환 시 원위치 복구.
================================================ */
(() => {
  if (window.__gngrAccordionBelowNpay) return;
  window.__gngrAccordionBelowNpay = true;
  const desktop = matchMedia('(min-width: 992px)');
  let frame = 0;
  let source;
  let marker;
  let container;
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
    const button = social?.querySelector('#naverPayWrap .npay_btn_pay');
    if (!desktop.matches || !visible(button)) {
      restore();
      return;
    }
    // 공통 상세 상단에 넣은 아코디언도 지원. 이동한 노드는 그대로 유지.
    const candidate =
      (source?.isConnected && source.parentElement === container && source) ||
      document.querySelector('#prod_detail #prod_detail_body .accordion.accordion-gg') ||
      form.querySelector('.goods_summary .accordion.accordion-gg');
    if (candidate && candidate !== source) {
      restore();
      marker?.remove();
      source = candidate;
      marker = document.createComment('GNGR 아코디언 원위치');
      source.before(marker);
    }
    if (!source?.isConnected || !marker?.isConnected) return;
    let target = social;
    while (target.parentElement && target.parentElement !== form)
      target = target.parentElement;
    if (target.parentElement !== form) return;
    if (!container) {
      container = document.createElement('div');
      container.className = 'gngr-detail-accordion fr-view is-ready';
      container.append(source);
    }
    if (target.nextElementSibling !== container) target.after(container);
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  function start() {
    const root = document.querySelector('#prod_detail');
    if (!root) return;
    new MutationObserver(schedule).observe(root, { childList: true, subtree: true });
    // 결제 버튼의 지연 표시와 클래스/스타일 변화는 제한 시간 동안 확인.
    let checks = 0;
    const timer = setInterval(() => {
      schedule();
      if (++checks >= 100) clearInterval(timer);
    }, 100);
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
