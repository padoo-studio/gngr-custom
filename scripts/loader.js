/* ================================================
   1. 아임웹 연결 — 모듈별 CSS·JS 한 번만 로드
   manifest는 매 방문 확인, 실제 파일은 내용별 주소로 캐시.
================================================ */
(() => {
  const entry = document.currentScript;
  if (!entry?.src) return;
  const modules = (entry.dataset.gngrModule || '').split(/[\s,]+/).filter(Boolean);
  const base = new URL('./', entry.src).href;
  const state = (window.__gngrAssets ||= { bases: new Map(), modules: new Map() });
  const report = (error) => console.error('[GNGR 코드 연결]', error);
  function getManifest() {
    if (!state.bases.has(base)) {
      state.bases.set(
        base,
        fetch(new URL('manifest.json', base), { cache: 'no-store' })
          .then((response) => {
            if (!response.ok) throw new Error(`배포 목록 응답 ${response.status}`);
            return response.json();
          })
          .catch((error) => {
            state.bases.delete(base);
            throw error;
          }),
      );
    }
    return state.bases.get(base);
  }
  function load(url, type) {
    return new Promise((resolve, reject) => {
      const node = document.createElement(type === 'css' ? 'link' : 'script');
      if (type === 'css') {
        node.rel = 'stylesheet';
        node.href = url;
      } else {
        node.src = url;
        node.async = false;
      }
      node.onload = () => resolve();
      node.onerror = () => {
        node.remove();
        reject(new Error(`파일 로드 실패: ${url}`));
      };
      document.head.append(node);
    });
  }
  modules.forEach((module) => {
    const key = base + module;
    if (state.modules.has(key)) return;
    const promise = getManifest()
      .then(async (manifest) => {
        const files = manifest[module];
        if (!files) throw new Error(`알 수 없는 모듈: ${module}`);
        // 공통 -> 게시판 -> 메뉴 순으로 CSS 우선순위를 고정.
        const order = ['common', 'board', 'menu', 'account', 'curation', 'about', 'product'];
        const slot = document.createElement('meta');
        slot.dataset.gngrSlot = module;
        const after = [...document.head.querySelectorAll('meta[data-gngr-slot]')].find(
          (node) => order.indexOf(node.dataset.gngrSlot) > order.indexOf(module),
        );
        if (after) after.before(slot);
        else document.head.append(slot);
        if (files.css) {
          await new Promise((resolve, reject) => {
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = new URL('assets/' + files.css, base).href;
            link.onload = resolve;
            link.onerror = () => {
              link.remove();
              slot.remove();
              reject(new Error(`스타일 로드 실패: ${module}`));
            };
            slot.after(link);
          });
        }
        if (files.js) await load(new URL('assets/' + files.js, base).href, 'js');
      })
      .catch((error) => {
        state.modules.delete(key);
        report(error);
      });
    state.modules.set(key, promise);
  });
})();
