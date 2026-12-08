/* 모바일 메뉴를 열 때 현재 페이지 경로만 펼침 — PC 메뉴·언어 링크는 유지 */
(() => {
  if (window.__gngrMobileCurrentMenu) return;
  window.__gngrMobileCurrentMenu = true;
  const mobile = matchMedia('(max-width: 991px)');

  function revealCurrent(wrap) {
    if (!mobile.matches || !wrap.classList.contains('slide_open')) return;
    const nav = wrap.querySelector('.viewport-nav.mobile');
    if (!nav) return;
    const current = nav.querySelector('a.active-real') ||
      [...nav.querySelectorAll('a.active')].pop();
    if (!current) return;

    /* 현재 페이지까지 이어지는 상위 메뉴만 펼침 */
    for (let node = current.parentElement; node && node !== nav; node = node.parentElement) {
      if (node.tagName !== 'UL' || node.parentElement.tagName !== 'LI') continue;
      node.parentElement.querySelector(':scope > a')?.classList.add('open');
      node.classList.remove('collapsing');
      node.classList.add('collapse', 'in');
      node.style.display = 'block';
      node.style.removeProperty('height');
    }

    /* 페이지 전체가 아닌 메뉴 내부만 스크롤 */
    requestAnimationFrame(() => {
      if (!mobile.matches || !wrap.classList.contains('slide_open')) return;
      for (let node = current.parentElement; node && wrap.contains(node); node = node.parentElement) {
        if (!/(auto|scroll)/.test(getComputedStyle(node).overflowY) ||
            node.scrollHeight <= node.clientHeight) continue;
        const item = current.getBoundingClientRect();
        const panel = node.getBoundingClientRect();
        if (item.top < panel.top + 16 || item.bottom > panel.bottom - 16) {
          node.scrollTop += item.top - panel.top - (node.clientHeight - item.height) / 2;
        }
        break;
      }
    });
  }

  function init() {
    document.querySelectorAll('.mobile_slide_menu_container').forEach(wrap => {
      let wasOpen = false;
      function check() {
        const open = mobile.matches && wrap.classList.contains('slide_open');
        if (open && !wasOpen) requestAnimationFrame(() => revealCurrent(wrap));
        wasOpen = open;
      }
      /* 메뉴 안의 수동 열기·닫기는 감시하지 않음 */
      new MutationObserver(check).observe(wrap, {
        attributes: true,
        attributeFilter: ['class']
      });
      mobile.addEventListener('change', check);
      check();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
