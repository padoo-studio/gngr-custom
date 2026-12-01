(() => {
  if (window.__gngrOtherColorProducts) return;
  window.__gngrOtherColorProducts = true;

  const selector = '#prod_detail a[data-additional-prod-idx]';

  function setup() {
    document.querySelectorAll(selector).forEach(link => {
      const idx = link.getAttribute('data-additional-prod-idx');
      if (!/^[1-9]\d*$/.test(idx || '')) return;

      const name = link.querySelector('img')?.alt?.trim() || '';

      link.setAttribute('data-gngr-product-name', name);
      link.setAttribute('aria-label', name + ' 상품 보기');
      link.setAttribute('href', '/shop_view?idx=' + idx);
      link.removeAttribute('onclick');

      const list = link.closest('.prod_additional_list');
      const heading = list?.parentElement?.previousElementSibling;

      if (
        heading?.classList.contains('option_title') &&
        heading.textContent.trim() !== 'OTHER COLOR'
      ) {
        heading.textContent = 'OTHER COLOR';
      }
    });
  }

  /* 상품 추가를 실행하지 않고 해당 상세페이지로 이동 */
  document.addEventListener('click', event => {
    const link = event.target instanceof Element
      ? event.target.closest(selector)
      : null;

    if (!link) return;

    const idx = link.getAttribute('data-additional-prod-idx');
    if (!/^[1-9]\d*$/.test(idx || '')) return;

    /* 기본 링크 이동은 유지하고 기존 클릭 처리만 차단 */
    link.setAttribute('href', '/shop_view?idx=' + idx);
    event.stopImmediatePropagation();
  }, true);

  function start() {
    setup();

    /* 옵션 변경 등으로 추가 상품이 다시 생성되는 경우 대응 */
    const root = document.querySelector('#prod_detail');
    if (!root) return;

    new MutationObserver(setup).observe(root, {
      childList: true,
      subtree: true
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();

/* ================================================
   컬러 옵션 — 추가 상품과 연결, 미연결 옵션 선택 차단
================================================ */
(() => {
  if (window.__gngrColorNavigationV2) return;
  window.__gngrColorNavigationV2 = true;

  const selector = '#prod_detail #prod_options label.radio_color_option[data-opttype="color"]';
  const normalize = value => (value || '')
    .normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();

  function destination(label) {
    const color = normalize(label.getAttribute('data-title') || label.getAttribute('data-gngr-color-name'));
    const detail = label.closest('#prod_detail');
    if (!color || !detail) return null;

    const colors = [...detail.querySelectorAll(selector)].map(item =>
      normalize(item.getAttribute('data-title') || item.getAttribute('data-gngr-color-name'))
    ).filter(Boolean);
    const matches = new Set();
    detail.querySelectorAll('a[data-additional-prod-idx]').forEach(link => {
      const idx = link.getAttribute('data-additional-prod-idx');
      if (!/^[1-9]\d*$/.test(idx || '')) return;
      const name = normalize(link.querySelector('img')?.alt || link.getAttribute('data-gngr-product-name'));
      if (name !== color && !name.endsWith(' ' + color)) return;
      /* milk가 soy milk 상품에 중복 연결되지 않도록 긴 컬러명 우선 */
      if (colors.some(other => other.length > color.length &&
        (name === other || name.endsWith(' ' + other)))) return;
      matches.add(idx);
    });
    if (matches.size !== 1) return null;
    const idx = [...matches][0];
    if (idx === new URL(location.href).searchParams.get('idx')) return null;
    return '/shop_view?idx=' + idx;
  }

  function setup() {
    document.querySelectorAll(selector).forEach(label => {
      const name = label.getAttribute('data-title');
      if (name) label.setAttribute('data-gngr-color-name', name);
      const url = destination(label);
      label.setAttribute('data-gngr-color-link', url || 'none');
      label.setAttribute('aria-disabled', String(!url));
    });
  }

  function getLabel(target) {
    return target instanceof Element ? target.closest(selector) : null;
  }

  function activate(event, label) {
    /* 연결 여부와 관계없이 원래 옵션 추가·선택 동작은 차단 */
    event.preventDefault();
    event.stopImmediatePropagation();
    const output = label.closest('.gngr-color-option-group')?.querySelector('.gngr-color-option-name');
    const name = label.getAttribute('data-title') || label.getAttribute('data-gngr-color-name') || '';
    if (output && output.textContent !== name) output.textContent = name;
    const url = destination(label);
    if (url) location.assign(url);
  }

  window.addEventListener('click', event => {
    const label = getLabel(event.target);
    if (label) activate(event, label);
  }, true);

  window.addEventListener('keydown', event => {
    const label = getLabel(event.target);
    if (!label) return;
    if (['Enter', ' ', 'Spacebar'].includes(event.key)) {
      activate(event, label);
    } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);

  function start() {
    setup();
    const root = document.querySelector('#prod_detail');
    if (!root) return;
    let frame = 0;
    new MutationObserver(() => {
      if (frame) return;
      frame = requestAnimationFrame(() => { frame = 0; setup(); });
    }).observe(root, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else start();
})();
