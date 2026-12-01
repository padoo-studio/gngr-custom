/* ================================================
   1. 사은품 — 페이·품절 버튼 아래·아코디언 위
================================================ */
(() => {
  if (window.__gngrProductBenefits) return;
  window.__gngrProductBenefits = true;
  const watched = new WeakSet();
  const shadowCss = `
    .fo-prod-detail-freebie-css-nmlta5 {
      margin-top: 8px !important;
      padding: 12px !important;
      background-color: #f7f7f7 !important;
      border-radius: 0 !important;
      font-size: 13px !important;
    }
    [data-promotion-name] {
      position: relative;
      padding-left: 60px;
      min-height: 48px;
      font-size: 13px !important;
      line-height: 20px;
    }
    [data-promotion-name] .fo-prod-detail-freebie-css-1f99uaa,
    [data-promotion-name] p {
      font-size: 13px !important;
      line-height: 20px !important;
    }
    [data-promotion-name] .fo-prod-detail-freebie-css-khyatu {
      margin-top: 0 !important;
    }
    [data-promotion-name] .fo-prod-detail-freebie-css-1bhzqkh:first-child {
      display: block !important;
      min-height: 24px;
    }
    [data-promotion-name] .fo-prod-detail-freebie-css-1bhzqkh:first-child > img {
      position: absolute;
      top: 0;
      left: 0;
      width: 48px;
      height: 100%;
      object-fit: cover;
    }
    .fo-prod-detail-freebie-css-vtdz9 {
      border-radius: 0 !important;
    }
    [data-promotion-name] .fo-prod-detail-freebie-css-1bhzqkh:not(:first-child) {
      margin-left: -60px;
      margin-top: 12px;
    }
    [data-promotion-name] .fo-prod-detail-freebie-css-1fgx2l8 {
      font-size: 11px !important;
      line-height: 16px !important;
      letter-spacing: 3px;
    }
  `;
  let frame = 0;
  function visible(element) {
    if (!element || !element.getClientRects().length) return false;
    if (element.getBoundingClientRect().height <= 0) return false;
    for (let node = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
    }
    return true;
  }
  function styleHost(host) {
    const shadow = host.shadowRoot;
    if (!shadow) return;
    if (!shadow.querySelector('#gngr-freebie-style')) {
      const style = document.createElement('style');
      style.id = 'gngr-freebie-style';
      style.textContent = shadowCss;
      shadow.append(style);
    }
    if (!watched.has(shadow)) {
      watched.add(shadow);
      new MutationObserver(schedule).observe(shadow, { childList: true, subtree: true });
    }
  }
  function update() {
    frame = 0;
    const form = document.querySelector('#prod_goods_form');
    if (!form) return;
    form.querySelectorAll('fo-prod-detail-freebie').forEach(host => {
      // magnet-shell을 통째로 이동해 컴포넌트의 데이터·이벤트를 보존.
      const block = host.closest('magnet-shell') || host;
      styleHost(host);
      if (!host.shadowRoot?.querySelector('[data-promotion-name]')) {
        if (block.classList.contains('gngr-freebie-position')) block.classList.remove('gngr-freebie-position');
        return;
      }
      const social = form.querySelector('._social_pc_position');
      const buttons = form.querySelector(':scope > .buy_btns.pc');
      let target = visible(social) ? social : visible(buttons) ? buttons : null;
      if (target && block.parentElement === form) {
        while (target.parentElement && target.parentElement !== form) target = target.parentElement;
        if (target.parentElement !== form) return;
        if (!block.classList.contains('gngr-freebie-position')) block.classList.add('gngr-freebie-position');
        if (target.nextElementSibling !== block) target.after(block);
      }
    });
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  function start() {
    const root = document.querySelector('#prod_detail');
    if (!root) return;
    new MutationObserver(schedule).observe(root, {
      childList: true, subtree: true,
      attributes: true, attributeFilter: ['class', 'style', 'hidden']
    });
    // ShadowRoot 부착 자체는 DOM 변경 이벤트가 없어 정의 완료 후 한 번 더 확인.
    if (window.customElements) customElements.whenDefined('fo-prod-detail-freebie').then(schedule);
    window.addEventListener('load', schedule, { once: true });
    window.addEventListener('resize', schedule, { passive: true });
    schedule();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
