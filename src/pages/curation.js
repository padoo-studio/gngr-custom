/* ================================================
   1. 큐레이션 — 단일 갤러리·기획전 높이 동기화
================================================ */
(() => {
  function init() {
    if (window.__gngrCuration) return;
    window.__gngrCuration = true;
    const desktop = window.matchMedia('(min-width: 992px)');
    const pairs = [];
    document.querySelectorAll('[doz_type="row"]').forEach((row) => {
      const columns = [...row.children].filter((child) => child.matches('[doz_type="grid"]'));
      const widgets = columns.flatMap((column) =>
        [...column.children]
          .filter((child) => child.matches('[doz_type="widget"]'))
          .flatMap((widget) =>
            [...widget.children].filter((child) => child.matches('[data-widget-type]')),
          ),
      );
      const gallery = widgets.find((widget) =>
        widget.matches('[data-widget-type="gallery2"]'),
      );
      const showcase = widgets.find((widget) =>
        widget.matches('[data-widget-type="shop_showcase"]'),
      );
      if (!gallery || !showcase || gallery.querySelectorAll('.item_gallary').length !== 1)
        return;
      pairs.push({ gallery, showcase });
    });
    if (!pairs.length) return;
    let frame = 0;
    function update() {
      frame = 0;
      pairs.forEach(({ gallery, showcase }) => {
        const height = showcase.getBoundingClientRect().height;
        const enabled = desktop.matches && height > 0;
        gallery.classList.toggle('gngr-paired-gallery', enabled);
        if (enabled) gallery.style.setProperty('--gngr-pair-height', `${height}px`);
        else gallery.style.removeProperty('--gngr-pair-height');
      });
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    const observer = window.ResizeObserver ? new ResizeObserver(schedule) : null;
    pairs.forEach(({ showcase }) => observer?.observe(showcase));
    window.addEventListener('resize', schedule);
    window.addEventListener('load', schedule, { once: true });
    desktop.addEventListener('change', schedule);
    document.fonts?.ready.then(schedule);
    schedule();
  }
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
