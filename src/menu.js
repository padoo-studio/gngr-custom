/* ================================================
   1. PC 메가메뉴 — 초기화
================================================ */
(() => {
  if (window.__gngrMegaMenuFull) {
    return;
  }

  window.__gngrMegaMenuFull = true;

  function init() {
    const header = document.getElementById('doz_header');

    if (!header) return;

    const desktop = window.matchMedia('(min-width: 992px)');

    const menuItemSelector = '.viewport-nav.desktop > li';

    const panel = document.createElement('nav');

    panel.className = 'gngr-mega-panel';

    panel.setAttribute('aria-label', '{{text.submenuLabel}}');

    panel.hidden = true;
    document.body.appendChild(panel);

    let activeItem = null;
    let closeTimer = null;
    let positionFrame = null;

    /* ================================================
   2. 표시 가능한 메뉴만 반환
================================================ */

    function getItems(list) {
      return [...list.children].filter(
        (item) => item.tagName === 'LI' && item.style.display !== 'none' && !item.hidden,
      );
    }

    /* ================================================
   3. 기존 링크 복사
================================================ */

    function makeLink(source) {
      const link = source.cloneNode(true);

      ['id', 'tabindex', 'data-toggle', 'style'].forEach((attribute) => {
        link.removeAttribute(attribute);
      });

      link.className = 'gngr-mega-link';

      link.querySelectorAll('[id]').forEach((element) => {
        element.removeAttribute('id');
      });

      return link;
    }

    /* ================================================
   4. 하위메뉴
================================================ */

    function makeChildren(source) {
      const items = getItems(source);

      const list = document.createElement('ul');

      list.className = 'gngr-mega-children';

      /*
       */
      const hasDeeperLevel = items.some((item) => {
        const nested = item.querySelector(':scope > .dropdown-menu');

        return nested && getItems(nested).length > 0;
      });

      list.classList.add(hasDeeperLevel ? 'gngr-mega-parent-level' : 'gngr-mega-final-level');

      items.forEach((item) => {
        const sourceLink = item.querySelector(':scope > a');

        if (!sourceLink) return;

        const listItem = document.createElement('li');

        listItem.appendChild(makeLink(sourceLink));

        const nested = item.querySelector(':scope > .dropdown-menu');

        if (nested && getItems(nested).length) {
          listItem.appendChild(makeChildren(nested));
        }

        list.appendChild(listItem);
      });

      return list;
    }

    /* ================================================
   5. 메뉴 닫기
================================================ */

    function close() {
      clearTimeout(closeTimer);

      activeItem?.classList.remove('gngr-mega-active');

      activeItem = null;

      panel.classList.remove('is-open');

      panel.hidden = true;

      header.classList.remove('gngr-mega-open');
    }

    function scheduleClose() {
      clearTimeout(closeTimer);

      closeTimer = setTimeout(close, 140);
    }

    /* ================================================
   6. 메뉴 위치 계산
================================================ */

    function position() {
      if (!activeItem) return;

      const section = activeItem.closest('.inline-section');

      const row = section?.parentElement || section || activeItem;

      const menu = activeItem.parentElement;

      const firstLink = [...menu.children]
        .map((item) => item.querySelector(':scope > a'))
        .find((link) => link && link.getClientRects().length);

      const firstText = firstLink?.querySelector('.plain_name') || firstLink;

      const top = Math.max(0, row.getBoundingClientRect().bottom);

      const left = firstText ? firstText.getBoundingClientRect().left : 32;

      panel.style.setProperty('--gngr-menu-top', `${top}px`);

      panel.style.setProperty('--gngr-menu-left', `${Math.max(24, left)}px`);
    }

    /* ================================================
   7. 메뉴 열기
================================================ */

    function open(item) {
      if (!desktop.matches) return;

      clearTimeout(closeTimer);

      const source = item.querySelector(':scope > .dropdown-menu');

      if (item.classList.contains('_more_menu') || !source || !getItems(source).length) {
        close();
        return;
      }

      if (activeItem === item) {
        position();
        return;
      }

      activeItem?.classList.remove('gngr-mega-active');

      activeItem = item;

      activeItem.classList.add('gngr-mega-active');

      const columns = document.createElement('ul');

      columns.className = 'gngr-mega-columns';

      getItems(source).forEach((category) => {
        const sourceLink = category.querySelector(':scope > a');

        if (!sourceLink) return;

        const column = document.createElement('li');

        column.className = 'gngr-mega-column';

        column.appendChild(makeLink(sourceLink));

        const children = category.querySelector(':scope > .dropdown-menu');

        if (children && getItems(children).length) {
          column.appendChild(makeChildren(children));
        }

        columns.appendChild(column);
      });

      panel.replaceChildren(columns);
      position();

      panel.hidden = false;

      panel.classList.add('is-open');

      header.classList.add('gngr-mega-open');
    }

    /* ================================================
   8. 원본 드롭다운 메뉴 표시
================================================ */

    function markMenus() {
      header.querySelectorAll(menuItemSelector).forEach((item) => {
        if (
          !item.classList.contains('_more_menu') &&
          item.querySelector(':scope > .dropdown-menu')
        ) {
          item.classList.add('gngr-mega-source');
        }
      });
    }

    markMenus();

    /* 고정 헤더 복제 메뉴 대응 */
    new MutationObserver(markMenus).observe(header, {
      childList: true,
      subtree: true,
    });

    /* ================================================
   9. 마우스 이벤트
================================================ */

    header.addEventListener('pointerover', (event) => {
      if (event.pointerType === 'touch') {
        return;
      }

      const item = event.target.closest(menuItemSelector);

      if (item) {
        open(item);
      } else {
        clearTimeout(closeTimer);
      }
    });

    header.addEventListener('pointerleave', scheduleClose);

    panel.addEventListener('pointerenter', () => {
      clearTimeout(closeTimer);
    });

    panel.addEventListener('pointerleave', scheduleClose);

    /* ================================================
   10. 키보드 포커스
================================================ */

    header.addEventListener('focusin', (event) => {
      const item = event.target.closest(menuItemSelector);

      if (item) open(item);
    });

    document.addEventListener('focusin', (event) => {
      if (!header.contains(event.target) && !panel.contains(event.target)) {
        close();
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !activeItem) {
        return;
      }

      const trigger = activeItem.querySelector(':scope > a');

      close();
      trigger?.focus();
    });

    /* ================================================
   11. 클릭 및 외부 영역
================================================ */

    panel.addEventListener('click', (event) => {
      if (event.target.closest('a')) {
        close();
      }
    });

    document.addEventListener('pointerdown', (event) => {
      if (!header.contains(event.target) && !panel.contains(event.target)) {
        close();
      }
    });

    /* ================================================
   12. 크기와 스크롤 대응
================================================ */

    window.addEventListener('resize', () => {
      cancelAnimationFrame(positionFrame);

      positionFrame = requestAnimationFrame(() => {
        if (!desktop.matches) {
          close();
        } else {
          position();
        }
      });
    });

    window.addEventListener('scroll', close, { passive: true });

    desktop.addEventListener('change', close);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
