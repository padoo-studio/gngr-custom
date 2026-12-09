/* ================================================
   1. 게시판 썸네일·상세 진입 동작
================================================ */
(() => {
  if (window.__gngrBoardCustom) {
    return;
  }

  window.__gngrBoardCustom = true;

  const isBoardView = new URLSearchParams(window.location.search).get('bmode') === 'view';

  /* ================================================
   2. 목록 썸네일 확대
================================================ */

  function setupBoardImages() {
    const thumbnails = document.querySelectorAll('.widget.board .card-thumbnail-wrap');

    thumbnails.forEach((thumbnail) => {
      if (thumbnail.querySelector(':scope > .board-zoom-image')) {
        return;
      }

      const savedImage =
        thumbnail.style.getPropertyValue('--board-image') ||
        getComputedStyle(thumbnail).getPropertyValue('--board-image');

      const currentImage =
        thumbnail.style.backgroundImage || getComputedStyle(thumbnail).backgroundImage;

      const backgroundImage = savedImage.trim() || currentImage;

      if (!backgroundImage || backgroundImage === 'none') {
        return;
      }

      thumbnail.style.setProperty('background-image', backgroundImage, 'important');

      const imageLayer = document.createElement('div');

      imageLayer.className = 'board-zoom-image';

      imageLayer.style.backgroundImage = backgroundImage;

      thumbnail.prepend(imageLayer);
    });
  }

  /* ================================================
   3. 게시글 진입 시 자동 스크롤 방지
================================================ */

  function resetBoardScroll() {
    if (!isBoardView) {
      return;
    }

    document.documentElement.style.scrollBehavior = 'auto';

    window.scrollTo({
      top: 0,
      left: 0,
      behavior: 'auto',
    });
  }

  if (isBoardView && 'scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }

  /* ================================================
   4. 시작
================================================ */

  function setup() {
    setupBoardImages();
  }

  function start() {
    setup();

    /* 아코디언 본문·헤더·푸터 변경에는 썸네일을 다시 탐색하지 않음 */
    const imageBoards = [...document.querySelectorAll('.widget.board')].filter(
      (board) => !board.querySelector('.acd_collapse'),
    );
    let frame = 0;
    const imageObserver = new MutationObserver(() => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setup();
      });
    });
    imageBoards.forEach((board) => imageObserver.observe(board, {
      childList: true,
      subtree: true,
    }));

    if (isBoardView) {
      resetBoardScroll();

      requestAnimationFrame(() => {
        resetBoardScroll();

        requestAnimationFrame(resetBoardScroll);
      });

      window.addEventListener('load', resetBoardScroll, { once: true });

      window.addEventListener('pageshow', resetBoardScroll);

      setTimeout(resetBoardScroll, 100);
      setTimeout(resetBoardScroll, 300);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();

/* ================================================
   5. 게시판 아코디언 — 하나만 열기
================================================ */
(() => {
  function initialize() {
    if (window.__gngrSingleAccordion || !window.jQuery || !window.jQuery.fn.collapse)
      return Boolean(window.__gngrSingleAccordion);
    window.__gngrSingleAccordion = true;
    const $ = window.jQuery;
    const accordionSelector = '.widget.board .acd_collapse';
    function closeOthers(current) {
      $(accordionSelector + '.in')
        .not(current)
        .collapse('hide');
    }
    $(document).on('show.bs.collapse', accordionSelector, function () {
      closeOthers(this);
    });
    $(document).on('shown.bs.collapse', accordionSelector, function () {
      closeOthers(this);
    });
    return true;
  }
  if (initialize()) return;
  let count = 0;
  const timer = setInterval(() => {
    count += 1;
    if (initialize() || count >= 40) clearInterval(timer);
  }, 250);
})();

/* ================================================
   6. 가이드 표 — 모바일 스크롤 위치 항상 표시
   iOS 기본 터치 스크롤 유지 / 페이지·위젯 ID 없이 클래스 기준 적용
================================================ */
(() => {
  if (window.__gngrRepairTableScroll) return;
  window.__gngrRepairTableScroll = true;

  function start() {
    document.querySelectorAll('.gngr-repair-table-wrap').forEach((wrap) => {
      const table = wrap.querySelector('.gngr-repair-table');
      if (!table) return;

      const track = document.createElement('div');
      track.className = 'gngr-table-scrollbar';
      track.setAttribute('aria-hidden', 'true');
      track.hidden = true;
      const thumb = document.createElement('span');
      thumb.className = 'gngr-table-scrollbar__thumb';
      track.appendChild(thumb);
      wrap.after(track);
      wrap.classList.add('gngr-table-scroll-ready');

      let frame = 0;
      function update() {
        frame = 0;
        const width = wrap.clientWidth;
        const maxScroll = wrap.scrollWidth - width;
        track.hidden = width <= 0 || maxScroll <= 1;
        if (track.hidden) return;
        const thumbWidth = Math.min(width, Math.max(24, width * width / wrap.scrollWidth));
        const progress = Math.min(1, Math.max(0, wrap.scrollLeft / maxScroll));
        track.style.setProperty('--gngr-scrollbar-width', `${thumbWidth}px`);
        track.style.setProperty('--gngr-scrollbar-left', `${progress * (width - thumbWidth)}px`);
      }
      function schedule() {
        if (!frame) frame = requestAnimationFrame(update);
      }

      wrap.addEventListener('scroll', schedule, { passive: true });
      if (window.ResizeObserver) {
        const observer = new ResizeObserver(schedule);
        observer.observe(wrap);
        observer.observe(table);
      } else {
        window.addEventListener('resize', schedule, { passive: true });
      }
      document.fonts?.ready.then(schedule);
      update();
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();

/* ================================================
   7. 프로필 — 이름 뒤 호칭 표시 (PC·모바일 공통)
   마이페이지의 기존 호칭과 회원등급·이메일은 변경하지 않음
================================================ */
(() => {
  function start() {
    document.querySelectorAll('.btn.profile .member-info').forEach((info) => {
      if (info.querySelector(':scope > .gngr-profile-name')) return;
      const nameNode = [...info.childNodes].find(
        (node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim()
      );
      if (!nameNode) return;
      const name = nameNode.textContent.trim();
      if (name.endsWith('님')) return;
      const span = document.createElement('span');
      span.className = 'gngr-profile-name';
      span.textContent = name;
      nameNode.replaceWith(span, document.createTextNode(' '));
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();

/* ================================================
   8. 상품 위젯 — 배지를 컬러칩 아래로 이동
   기존 노드를 옮겨 상품 링크·이벤트·아임웹 품절 표시를 유지
================================================ */
(() => {
  if (window.__gngrWidgetBadgeOrder) return;
  window.__gngrWidgetBadgeOrder = true;
  const linkSelector = '.item-detail > a';

  function moveBadges(link) {
    link.querySelectorAll('.item-pay .ns-icon').forEach((badges) => {
      if (badges.querySelector('.prod_icon')) link.append(badges);
    });
    // 아임웹이 상세 쪽 배지를 다시 그리며 제거한 경우 썸네일의 원본 배지를 사용.
    if (link.querySelector('.ns-icon .prod_icon')) return;
    const thumbnailBadges = link.closest('.shop-item')?.querySelector(
      '.shop-item-thumb .item-overlay .ns-icon, .item-thumbs .item-overlay .ns-icon'
    );
    if (thumbnailBadges?.querySelector('.prod_icon')) link.append(thumbnailBadges);
  }

  function start() {
    document.querySelectorAll(
      '[data-widget-type="shopping"], [data-widget-type="shop_showcase"]'
    ).forEach((widget) => {
      widget.querySelectorAll(linkSelector).forEach(moveBadges);
      const pending = new Set();
      let frame = 0;
      function collect(node) {
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        // 배지를 직접 링크 아래로 옮긴 변경은 다시 처리하지 않음.
        if (node.matches('.ns-icon') && node.parentElement?.matches(linkSelector)) return;
        const link = node.closest(linkSelector);
        if (link && widget.contains(link)) pending.add(link);
        node.querySelectorAll(linkSelector).forEach((item) => pending.add(item));
      }
      new MutationObserver((records) => {
        records.forEach((record) => {
          record.addedNodes.forEach(collect);
          if (record.removedNodes.length) collect(record.target);
        });
        if (frame || !pending.size) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          pending.forEach((link) => {
            if (widget.contains(link)) moveBadges(link);
          });
          pending.clear();
        });
      }).observe(widget, { childList: true, subtree: true });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
