/* ================================================
   1. 어바웃 — 섹션 등록·지도·갤러리 높이 동기화
================================================ */
(() => {
  /* ==================================================
     실제 ID와 섹션 이름은 config/kr.json에서 수정하세요.
     아래 토큰은 배포할 때 자동으로 치환됩니다.
  ================================================== */
  const sections = {
    brand: '{{aboutBrand}}',
    keyword: '{{aboutKeyword}}',
    flagship: '{{aboutFlagship}}',
    stockists: '{{aboutStockists}}',
    online: '{{aboutOnline}}',
  };

  const desktop = matchMedia('(min-width: 992px)');

  if (window.__gngrAboutLayout) {
    window.__gngrAboutLayout.cleanup();
  }

  let active = true;
  let frame = 0;
  let resizeObserver;
  let mutationObserver;
  let observedElements = [];
  let galleryWidget;
  let lastGalleryHeight = '';

  function setVariable(element, name, value) {
    if (element.style.getPropertyValue(name) !== value) {
      element.style.setProperty(name, value);
    }
  }

  function watch(elements) {
    if (!resizeObserver) return;
    const next = elements.filter(Boolean);

    if (
      next.length === observedElements.length &&
      next.every((element, index) => element === observedElements[index])
    )
      return;

    resizeObserver.disconnect();
    next.forEach((element) => resizeObserver.observe(element));
    observedElements = next;
  }

  /* 중첩 열을 건너뛰고 실제 좌우 배치 행 찾기 */
  function findPair(widget, section) {
    let element = widget.parentElement;

    while (element && element !== section) {
      if (element.matches('[doz_type="row"]')) {
        const columns = Array.from(element.children).filter((child) =>
          child.matches('[doz_type="grid"]'),
        );
        const left = columns.find((column) => column.contains(widget));
        const right = columns.find((column) => column !== left);

        if (left && right) return { row: element, description: right };
      }
      element = element.parentElement;
    }
    return null;
  }

  function contentWidgets(column) {
    return Array.from(column.querySelectorAll('[doz_type="widget"]')).filter((widget) => {
      const data = widget.querySelector('[data-widget-type]');
      const type = data?.getAttribute('data-widget-type');
      return (
        type !== 'padding' && type !== 'code' && widget.getBoundingClientRect().height > 0
      );
    });
  }

  function update() {
    if (!active) return;

    const targets = Object.values(sections)
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    targets.forEach((section) => section.classList.add('gngr-about-section'));

    const flagship = document.getElementById(sections.flagship);
    const stockists = document.getElementById(sections.stockists);
    stockists?.classList.add('gngr-map-section');

    const gallery = flagship?.querySelector('[data-widget-type="gallery2"]');
    galleryWidget = gallery?.closest('[doz_type="widget"]');
    if (!galleryWidget) return;

    const pair = findPair(galleryWidget, flagship);
    if (!pair) return;
    const { row, description } = pair;
    const firstParagraph = description.querySelector('.about-14');
    firstParagraph?.closest('.widget_text_wrap')?.classList.add('gngr-about-intro');

    const content = contentWidgets(description);
    const lastContent = content[content.length - 1];
    if (!lastContent) return;

    watch([description, row, lastContent]);

    if (!desktop.matches) {
      galleryWidget.classList.remove('gngr-about-gallery');
      galleryWidget.style.removeProperty('--gngr-about-gallery-height');

      targets.forEach((section) => {
        section.style.removeProperty('--gngr-map-height');
        section.style.removeProperty('--gngr-about-section-height');
      });

      lastGalleryHeight = '';
      return;
    }

    const galleryTop = galleryWidget.getBoundingClientRect().top;
    const descriptionRect = description.getBoundingClientRect();
    if (!descriptionRect.height || !row.getBoundingClientRect().width) return;

    /* 우측 마지막 콘텐츠 하단까지 갤러리를 늘리거나 줄임 */
    const galleryHeight = Math.max(
      1,
      Math.round(lastContent.getBoundingClientRect().bottom - galleryTop),
    );
    const galleryValue = galleryHeight + 'px';

    setVariable(galleryWidget, '--gngr-about-gallery-height', galleryValue);
    galleryWidget.classList.add('gngr-about-gallery');

    if (stockists) setVariable(stockists, '--gngr-map-height', galleryValue);

    const changed = galleryValue !== lastGalleryHeight;
    lastGalleryHeight = galleryValue;

    /* 네이버 지도와 슬라이더에 크기 변경 알림 */
    if (changed) window.dispatchEvent(new Event('resize'));
  }

  function schedule() {
    if (!active || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      update();
    });
  }

  function start() {
    if (!active) return;
    if (window.ResizeObserver) resizeObserver = new ResizeObserver(schedule);

    mutationObserver = new MutationObserver(schedule);
    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    window.addEventListener('resize', schedule);
    window.addEventListener('load', schedule);
    desktop.addEventListener('change', schedule);
    document.fonts?.ready.then(schedule);
    schedule();
  }

  window.__gngrAboutLayout = {
    cleanup() {
      active = false;
      cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('load', schedule);
      desktop.removeEventListener('change', schedule);
      document.removeEventListener('DOMContentLoaded', start);
    },
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
