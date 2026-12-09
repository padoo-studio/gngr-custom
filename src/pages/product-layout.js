(() => {
  if (window.__gngrProductDetailFull) return;
  window.__gngrProductDetailFull = true;

  const optionSettings = window.__gngrProductOptions;
  const desktop = matchMedia('(min-width: 992px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const savedAttributes = new WeakMap();
  const boundLabels = new WeakSet();
  const defaultLabels = new WeakMap();
  const normalizeName = value => (value || '').normalize('NFKC')
    .toLowerCase().replace(/\s+/g, ' ').trim();

  let scheduled = false;

  function setupGallery(root) {
    const gallery = root.querySelector('#prod_image_list');
    const holder = gallery?.querySelector(':scope > .holder');
    const carousel = holder?.querySelector('.prod-owl-list');

    if (!holder || !carousel) return;

    const getLinks = () => Array.from(
      gallery.querySelectorAll('.shop_goods_img > ul > li > a')
    );

    function move(direction) {
      if (!desktop.matches) return;

      const links = getLinks();
      if (links.length < 2) return;

      const speed = reducedMotion.matches ? 0 : 550;
      const $ = window.jQuery;
      const owl = $ && $(carousel).data('owl.carousel');

      let current;

      if (owl) {
        current = owl.relative(owl.current());
      } else {
        const slides = Array.from(
          carousel.querySelectorAll('.owl-stage > .owl-item:not(.cloned)')
        );
        current = slides.findIndex(slide =>
          slide.classList.contains('active')
        );
      }

      if (current < 0 || current == null) current = 0;

      const index =
        (current + direction + links.length) % links.length;

      if (owl) {
        $(carousel).trigger('to.owl.carousel', [index, speed, true]);
      } else {
        links[index].click();
      }
    }

    [
      ['prev', -1, optionSettings.text.previousImage, 'M14 2 2 14l12 12'],
      ['next', 1, optionSettings.text.nextImage, 'M2 2l12 12L2 26']
    ].forEach(([name, direction, label, path]) => {
      let button = holder.querySelector(
        '.gngr-detail-arrow--' + name
      );

      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className =
          'gngr-detail-arrow gngr-detail-arrow--' + name;
        button.setAttribute('aria-label', label);
        button.innerHTML =
          '<svg viewBox="0 0 16 28" aria-hidden="true">' +
          '<path d="' + path + '"></path></svg>';

        button.addEventListener('click', event => {
          event.preventDefault();
          event.stopPropagation();
          move(direction);
        });

        holder.appendChild(button);
      }

      const visibility = getLinks().length > 1 ? 'visible' : 'hidden';
      if (button.style.visibility !== visibility) {
        button.style.visibility = visibility;
      }
    });
  }

  function setupColors(root) {
    const options = root.querySelector('#prod_options');
    if (!options) return;

    if (!desktop.matches) {
      options.querySelectorAll('.gngr-color-option-group').forEach(group => {
        group.classList.remove('gngr-color-option-group');
      });
      options.querySelectorAll('label.radio_color_option').forEach(label => {
        const attrs = savedAttributes.get(label);
        if (!attrs) return;
        for (const attribute of ['title', 'data-original-title']) {
          const value = attrs[attribute];
          if (value === null) label.removeAttribute(attribute);
          else if (label.getAttribute(attribute) !== value) label.setAttribute(attribute, value);
        }
      });
      return;
    }

    options.querySelectorAll('.option_title').forEach(title => {
      if (!optionSettings.isColorTitle(title.textContent)) return;

      const group = title.parentElement;
      const labels = Array.from(
        group.querySelectorAll('label.radio_color_option')
      );

      if (!labels.length) return;

      group.classList.add('gngr-color-option-group');

      let output = group.querySelector('.gngr-color-option-name');

      if (!output) {
        output = document.createElement('div');
        output.className = 'gngr-color-option-name';
        output.setAttribute('aria-live', 'polite');
        title.after(output);
      }
      if (output.getAttribute('data-gngr-sold-out-text') !== optionSettings.text.soldOut) {
        output.setAttribute('data-gngr-sold-out-text', optionSettings.text.soldOut);
      }

      function getName(label) {
        const attrs = savedAttributes.get(label);

        return (
          attrs?.['data-title'] ||
          attrs?.title ||
          attrs?.['data-original-title'] ||
          ''
        )
          .replace(/\s*\((?=[^()]*\d)(?=[^()]*(?:원|円|₩|\$|€|£|¥|￥|KRW|USD|EUR|GBP|JPY|CNY))[^()]*\)\s*$/i, '')
          .trim();
      }

      function show(label) {
        if (!desktop.matches) return;
        const name = label ? getName(label) : '';
        if (output.textContent !== name) {
          output.textContent = name;
        }
        const soldOut = label?.getAttribute('data-gngr-sold-out') === 'true';
        if (output.getAttribute('data-gngr-sold-out') !== String(soldOut)) {
          output.setAttribute('data-gngr-sold-out', String(soldOut));
        }
      }

      function showSelected() {
        const selected = group.querySelector(
          '.radio_color_option input[type="radio"]:checked'
        )?.closest('label');

        show(desktop.matches
          ? defaultLabels.get(group) || selected
          : selected || defaultLabels.get(group));
      }

      labels.forEach(label => {
        if (!savedAttributes.has(label)) {
          savedAttributes.set(label, {
            'data-title': label.getAttribute('data-title'),
            'title': label.getAttribute('title'),
            'data-original-title':
              label.getAttribute('data-original-title')
          });
        }

        /* 컬러 이동용 옵션명 속성을 유지하고 기본 말풍선만 정리 */
        Object.entries(savedAttributes.get(label)).forEach(
          ([attribute, value]) => {
            if (attribute === 'data-title') return;
            if (desktop.matches) {
              if (label.hasAttribute(attribute)) {
                label.removeAttribute(attribute);
              }
            } else if (
              value !== null &&
              label.getAttribute(attribute) !== value
            ) {
              label.setAttribute(attribute, value);
            }
          }
        );

        if (boundLabels.has(label)) return;
        boundLabels.add(label);

        label.addEventListener('mouseenter', () => {
          show(label);
        });

        label.addEventListener('mouseleave', () => {
          showSelected();
        });

        label.addEventListener('click', () => {
          if (!desktop.matches) return;
          show(label);
          requestAnimationFrame(showSelected);
        });

        label.addEventListener('focusin', () => show(label));
        label.addEventListener('focusout', showSelected);
        label.addEventListener('change', showSelected);
      });

      /* 추가 상품에 없는 컬러를 기본 표시. 여러 개면 현재 상품명과 일치하는 컬러 우선 */
      const products = [...root.querySelectorAll('a[data-additional-prod-idx]')].map(link =>
        normalizeName(link.querySelector('img')?.alt || link.getAttribute('data-gngr-product-name'))
      );
      const unlinked = labels.filter(label => {
        const color = normalizeName(getName(label));
        return color && !products.some(name => name === color || name.endsWith(' ' + color));
      });
      const currentName = normalizeName(root.querySelector('#prod_goods_form .view_tit, #prod_goods_form h1')?.textContent);
      const current = unlinked.filter(label => {
        const color = normalizeName(getName(label));
        return currentName === color || currentName.endsWith(' ' + color);
      }).sort((a, b) => getName(b).length - getName(a).length)[0];
      defaultLabels.set(group, current || unlinked[0] || null);

      if (!group.querySelector('.radio_color_option:hover')) {
        showSelected();
      }
    });
  }

  /* 해외 배송 국가 선택은 옵션 다음·수량 영역 바로 위에 배치 */
  function setupCountrySelector(root) {
    const quantity = root.querySelector('#prod_selected_options');
    if (!quantity?.parentElement) return;

    const sections = [...root.querySelectorAll('._deliv_country_selector')]
      .map(selector => selector.closest('.prod-detail-section'))
      .filter(Boolean);
    // 배송 국가가 하나뿐이면 선택창 대신 배송 정보의 일반 문구로 출력됩니다.
    // 국가 문구만 있는 블록에 한해 이동하고, 다른 배송 안내는 그대로 둡니다.
    root.querySelectorAll('.item_detail ._item_detail_wrap .countryList').forEach(select => {
      if (select.options.length !== 1) return;
      const info = select.closest('._item_detail_wrap');
      const delivery = info?.querySelector(':scope > .prod-detail-section--delivery');
      const rows = delivery?.querySelectorAll('.prod-detail-section__item');
      const label = rows?.[0]?.querySelector('.prod-detail-section__label');
      const name = normalizeName(label?.textContent).replace(/[\s/]/g, '');
      if (rows?.length === 1 && ['배송국가', '배송국', '配送国', 'country', 'countryregion', 'shippingcountry'].includes(name)) {
        sections.push(delivery);
      }
    });
    // 국가 변경 시 아임웹이 새로 만든 영역을 우선하고 이전 이동본만 정리.
    const country = sections.find(section => !section.classList.contains('gngr-country-selection'))
      || root.querySelector('.gngr-country-selection') || sections[0];
    if (!country) return;

    root.querySelectorAll('.gngr-country-selection').forEach(previous => {
      if (previous !== country) previous.remove();
    });
    country.classList.add('gngr-country-selection');
    if (country.nextElementSibling !== quantity || country.parentElement !== quantity.parentElement) {
      quantity.before(country);
    }
  }

  function setup() {
    const root = document.querySelector('#prod_detail');
    if (!root) return;

    setupGallery(root);
    setupColors(root);
    setupCountrySelector(root);
  }

  function schedule() {
    if (scheduled) return;

    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      setup();
    });
  }

  function refreshCarousel() {
    const carousel = document.querySelector(
      '#prod_detail #prod_image_list .prod-owl-list'
    );

    if (carousel && window.jQuery) {
      window.jQuery(carousel).trigger('refresh.owl.carousel');
    }
  }

  function start() {
    const root = document.querySelector('#prod_detail');
    if (!root) return;

    setup();

    /* 옵션이나 이미지가 다시 생성되어도 적용 */
    new MutationObserver(schedule).observe(root, {
      childList: true,
      subtree: true
    });

    desktop.addEventListener('change', () => {
      schedule();
      requestAnimationFrame(refreshCarousel);
    });

    if (document.readyState === 'complete') {
      requestAnimationFrame(refreshCarousel);
    } else {
      window.addEventListener('load', () => {
        schedule();
        requestAnimationFrame(refreshCarousel);
      }, { once: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
