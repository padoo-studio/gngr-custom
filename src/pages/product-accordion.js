/* ================================================
   1. 상품 상세 아코디언 — 하나씩 열기
================================================ */
(function () {
  if (window.__gngrProductAccordion) return;
  window.__gngrProductAccordion = true;
  function closeAccordion(title) {
    var body = title.nextElementSibling;
    if (!body) return;
    title.classList.remove('active');
    body.style.maxHeight = '0px';
  }

  function openAccordion(title) {
    var body = title.nextElementSibling;
    if (!body) return;
    title.classList.add('active');
    body.style.maxHeight = body.scrollHeight + 'px';
  }

  function setupAccordion(root) {
    var accordion = root || document;
    var titles = accordion.querySelectorAll('.accordion-title');

    titles.forEach(function (title, index) {
      if (title.dataset.accordionBound === 'true') return;
      title.dataset.accordionBound = 'true';

      var body = title.nextElementSibling;
      if (!body) return;

      title.classList.remove('active');
      body.style.maxHeight = '0px';

      function handleToggle(e) {
        e.preventDefault();
        e.stopPropagation();

        var wrap = title.closest('.accordion');
        if (!wrap) return;

        var isOpen = title.classList.contains('active');
        wrap.querySelectorAll('.accordion-title').forEach(function (otherTitle) {
          closeAccordion(otherTitle);
        });

        if (!isOpen) {
          openAccordion(title);
        }
      }

      title.addEventListener('click', handleToggle, { passive: false });
      // click은 터치에서도 발생하므로 touchend 중복 등록을 제거.
    });

    if (accordion.classList && accordion.classList.contains('accordion')) {
      accordion.dataset.accordionInitialized = 'true';
    }
  }

  function refreshOpenAccordions() {
    document
      .querySelectorAll('#prod_detail .accordion-bj .accordion-title.active')
      .forEach(function (title) {
        var body = title.nextElementSibling;
        if (!body) return;
        body.style.maxHeight = body.scrollHeight + 'px';
      });
  }

  function init() {
    document.querySelectorAll('#prod_detail .accordion-bj').forEach(function (accordion) {
      setupAccordion(accordion);
    });

    refreshOpenAccordions();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.addEventListener('load', refreshOpenAccordions);
  window.addEventListener('resize', refreshOpenAccordions);

  setTimeout(init, 300);
  setTimeout(init, 800);
  setTimeout(init, 1500);
})();
