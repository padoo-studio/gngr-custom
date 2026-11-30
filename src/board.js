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

    let frame = 0;
    new MutationObserver(() => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setup();
      });
    }).observe(document.body, {
      childList: true,
      subtree: true,
    });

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
