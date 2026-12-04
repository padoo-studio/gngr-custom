/* ================================================
   1. 컬러 옵션·추가 상품 연결 — 단일 초기화·DOM 감시
================================================ */
(() => {
  if (window.__gngrColorNavigationV2) return;
  window.__gngrColorNavigationV2 = true;

  const labelSelector = '#prod_detail #prod_options label.radio_color_option[data-opttype="color"]';
  const productSelector = 'a[data-additional-prod-idx]';
  const desktop = window.matchMedia('(min-width: 992px)');
  const normalize = value => (value || '')
    .normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
  let additionalRequestStarted = false;
  const additionalIdsByName = new Map();
  const optionalPlaceholders = new WeakMap();

  /* 품절 추가상품은 아임웹 HTML에서 상품번호가 빠지므로 원본 목록에서 보완. */
  function restoreSoldOutLinks(root) {
    const links = [...root.querySelectorAll(
      '.prod_additional_list .list-item.disabled a:not([data-additional-prod-idx])'
    )];
    if (!links.length) return;
    for (const link of links) {
      const name = normalize(link.querySelector('img')?.alt);
      const ids = additionalIdsByName.get(name);
      if (ids?.size === 1) setAttribute(link, 'data-additional-prod-idx', [...ids][0]);
    }
    if (additionalRequestStarted || !links.some(link => !link.hasAttribute('data-additional-prod-idx'))) return;
    const idx = new URL(location.href).searchParams.get('idx');
    if (!/^[1-9]\d*$/.test(idx || '')) return;
    additionalRequestStarted = true;
    fetch('/shop/load_prod_additional.cm', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: new URLSearchParams({ prod_idx: idx, selected_additional_prod_idx: '0' }).toString()
    }).then(response => {
      if (!response.ok) throw new Error('Additional product lookup failed');
      return response.json();
    }).then(data => {
      if (data.msg !== 'SUCCESS') return;
      for (const product of data.prod_additional?.prod_list || []) {
        const productIdx = String(product.idx || '');
        if (!/^[1-9]\d*$/.test(productIdx)) continue;
        const names = typeof product.name === 'string' ? [product.name] : Object.values(product.name || {});
        for (const value of names) {
          const name = normalize(value);
          if (!name) continue;
          if (!additionalIdsByName.has(name)) additionalIdsByName.set(name, new Set());
          additionalIdsByName.get(name).add(productIdx);
        }
      }
      if (root.isConnected) setup(root);
    }).catch(() => {
      // 조회 실패 시 번호를 추측하지 않고 기존 비활성 상태 유지.
    });
  }

  function setAttribute(element, name, value) {
    if (element.getAttribute(name) !== value) element.setAttribute(name, value);
  }

  function colorName(label) {
    const value = label.getAttribute('data-title') || label.getAttribute('data-gngr-color-name') || '';
    /* 아임웹이 덧붙인 (260,000원) 등의 가격만 제외하고 원본 옵션 속성은 유지 */
    return value.replace(
      /\s*\((?=[^()]*\d)(?=[^()]*(?:원|₩|\$|€|£|¥|KRW|USD|EUR|GBP|JPY|CNY))[^()]*\)\s*$/i,
      ''
    ).trim();
  }

  /* 한 번의 조회로 상품·컬러 정보를 모아 모든 옵션에서 재사용 */
  function collect(root) {
    const labels = [...root.querySelectorAll(labelSelector)];
    const colors = [...new Set(labels.map(label => normalize(colorName(label))).filter(Boolean))];
    const products = [...root.querySelectorAll(productSelector)].map(link => ({
      link,
      idx: link.getAttribute('data-additional-prod-idx'),
      title: (link.querySelector('img')?.alt || link.getAttribute('data-gngr-product-name') || '').trim()
    })).filter(product => /^[1-9]\d*$/.test(product.idx || ''));
    const index = new Map();
    for (const product of products) {
      const name = normalize(product.title);
      /* 긴 컬러명을 우선하여 milk와 soy milk의 중복 매칭 방지 */
      const color = colors.filter(color => name === color || name.endsWith(' ' + color))
        .sort((a, b) => b.length - a.length)[0];
      if (!color) continue;
      if (!index.has(color)) index.set(color, new Set());
      index.get(color).add(product.idx);
    }
    return { labels, products, index };
  }

  function destination(label, index) {
    const matches = index.get(normalize(colorName(label)));
    if (matches?.size !== 1) return null;
    const idx = [...matches][0];
    if (idx === new URL(location.href).searchParams.get('idx')) return null;
    return '/shop_view?idx=' + idx;
  }

  /* 선택 옵션의 제목은 한 번만 표시하고 미선택 안내 문구 교체 */
  function setupOptionalSelects(root) {
    root.querySelectorAll('#prod_options .form-select-wrap').forEach(wrap => {
      const toggle = wrap.querySelector(':scope > .dropdown-toggle');
      const group = wrap.parentElement;
      const title = group?.querySelector(':scope > .option_title');
      if (!toggle || !title) return;

      const text = normalize(toggle.textContent);
      const name = normalize(title.textContent);
      if (!/\(선택\)$/.test(text)) return;
      if (text.replace(/\s*\(선택\)$/, '').trim() !== name) return;

      group.classList.add('gngr-optional-select-group');
      if (!optionalPlaceholders.has(toggle)) {
        optionalPlaceholders.set(toggle, {
          text: toggle.textContent,
          ariaLabel: toggle.getAttribute('aria-label')
        });
      }
      setAttribute(toggle, 'aria-label', title.textContent.trim());
      toggle.textContent = '옵션을 선택해주세요.';
    });
  }

  /* 렌즈 추가 옵션이 있는 상품에만 제목 아래 안내 표시 */
  function setupLensNotice(root) {
    root.querySelectorAll('#prod_options .form-select-wrap').forEach(wrap => {
      const group = wrap.parentElement;
      const title = group?.querySelector(':scope > .option_title');
      if (!title) return;
      const name = normalize(title.textContent);
      if (!/(?:렌즈|lens).*추가|추가.*(?:렌즈|lens)/.test(name)) return;
      if (group.querySelector(':scope > .gngr-lens-notice')) return;

      const notice = document.createElement('p');
      notice.className = 'gngr-lens-notice';
      notice.textContent = '* 렌즈 가공시 교환/환불이 어렵습니다.';
      title.after(notice);
    });
  }

  /* 컬러 박스 바로 아래 상품 이동 안내 */
  function setupColorNotice(root) {
    root.querySelectorAll('#prod_options .gngr-color-option-group .txt_l').forEach(boxes => {
      if (!boxes.querySelector('label.radio_color_option')) return;
      if (boxes.nextElementSibling?.classList.contains('gngr-color-link-notice')) return;
      const notice = document.createElement('p');
      notice.className = 'gngr-color-link-notice';
      notice.textContent = '* 컬러 선택시 해당 컬러의 상품페이지로 이동됩니다.';
      boxes.after(notice);
    });
  }

  function setup(root) {
    restoreSoldOutLinks(root);
    if (desktop.matches) {
      setupOptionalSelects(root);
      setupLensNotice(root);
      setupColorNotice(root);
    } else {
      /* 모바일은 아임웹 원래 옵션명·미선택 문구·제목 구조 유지 */
      root.querySelectorAll('#prod_options .gngr-optional-select-group').forEach(group => {
        const toggle = group.querySelector('.form-select-wrap > .dropdown-toggle');
        const original = toggle && optionalPlaceholders.get(toggle);
        if (original && toggle.textContent.trim() === '옵션을 선택해주세요.') {
          toggle.textContent = original.text;
          if (original.ariaLabel === null) toggle.removeAttribute('aria-label');
          else setAttribute(toggle, 'aria-label', original.ariaLabel);
        }
        group.classList.remove('gngr-optional-select-group');
      });
      root.querySelectorAll('#prod_options .gngr-lens-notice, #prod_options .gngr-color-link-notice')
        .forEach(notice => notice.remove());
    }
    const { labels, products, index } = collect(root);
    const lists = new Set();
    for (const { link, idx, title } of products) {
      setAttribute(link, 'data-gngr-product-name', title);
      setAttribute(link, 'aria-label', title + ' 상품 보기');
      setAttribute(link, 'href', '/shop_view?idx=' + idx);
      if (link.hasAttribute('onclick')) link.removeAttribute('onclick');
      const list = link.closest('.prod_additional_list');
      if (list) lists.add(list);
    }
    for (const list of lists) {
      const heading = list.parentElement?.previousElementSibling;
      if (heading?.classList.contains('option_title') && heading.textContent.trim() !== 'OTHER COLOR') {
        heading.textContent = 'OTHER COLOR';
      }
    }
    for (const label of labels) {
      const name = colorName(label);
      if (name) setAttribute(label, 'data-gngr-color-name', name);
      const url = destination(label, index);
      setAttribute(label, 'data-gngr-color-link', url || 'none');
      if (desktop.matches) setAttribute(label, 'aria-disabled', String(!url));
      else label.removeAttribute('aria-disabled');
    }
  }

  function getLabel(target) {
    return target instanceof Element ? target.closest(labelSelector) : null;
  }

  function activate(event, label) {
    event.preventDefault();
    event.stopImmediatePropagation();
    const output = label.closest('.gngr-color-option-group')?.querySelector('.gngr-color-option-name');
    const name = colorName(label);
    if (output && output.textContent !== name) output.textContent = name;
    /* 클릭 직전 최신 DOM을 확인하여 재생성 직후의 잘못된 연결 방지 */
    const root = label.closest('#prod_detail');
    const url = destination(label, collect(root).index);
    if (url) location.assign(url);
  }

  window.addEventListener('click', event => {
    if (!desktop.matches) return;
    const label = getLabel(event.target);
    if (label) {
      activate(event, label);
      return;
    }
    const link = event.target instanceof Element
      ? event.target.closest('#prod_detail a[data-additional-prod-idx]') : null;
    if (!link) return;
    const idx = link.getAttribute('data-additional-prod-idx');
    if (!/^[1-9]\d*$/.test(idx || '')) return;
    setAttribute(link, 'href', '/shop_view?idx=' + idx);
    /* 기본 링크 이동을 유지하고 기존 추가 상품 선택 처리는 차단 */
    event.stopImmediatePropagation();
  }, true);

  window.addEventListener('keydown', event => {
    if (!desktop.matches) return;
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
    const root = document.querySelector('#prod_detail');
    if (!root) return;
    setup(root);
    let frame = 0;
    function schedule() {
      if (frame) return;
      frame = requestAnimationFrame(() => { frame = 0; setup(root); });
    }
    new MutationObserver(schedule).observe(root, { childList: true, subtree: true });
    desktop.addEventListener('change', schedule);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else start();
})();
