/* ================================================
   1. 사은품 — 옵션 아래·구매 버튼 위, 컴포넌트 내부 스타일
================================================ */
(() => {
  if (window.__gngrProductBenefits) return;
  window.__gngrProductBenefits = true;
  const watched = new WeakSet();
  const shadowCss = `
    .fo-prod-detail-freebie-css-nmlta5 {
      margin-top: 8px !important;
      padding: 15px !important;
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
      margin-top: 4px !important;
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
      height: 48px;
      object-fit: cover;
    }
    [data-promotion-name] .fo-prod-detail-freebie-css-1bhzqkh:not(:first-child) {
      margin-left: -60px;
      margin-top: 12px;
    }
    [data-promotion-name] .fo-prod-detail-freebie-css-1fgx2l8 {
      font-size: 13px !important;
      line-height: 20px !important;
    }
  `;
  let frame = 0;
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
      const buttons = form.querySelector(':scope > .buy_btns.pc');
      if (buttons && block.parentElement === form) {
        if (!block.classList.contains('gngr-freebie-position')) block.classList.add('gngr-freebie-position');
        if (buttons.previousElementSibling !== block) buttons.before(block);
      }
    });
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  function start() {
    const root = document.querySelector('#prod_detail');
    if (!root) return;
    new MutationObserver(schedule).observe(root, { childList: true, subtree: true });
    // ShadowRoot 부착 자체는 DOM 변경 이벤트가 없어 정의 완료 후 한 번 더 확인.
    if (window.customElements) customElements.whenDefined('fo-prod-detail-freebie').then(schedule);
    window.addEventListener('load', schedule, { once: true });
    schedule();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
