/* Meaningful fixture checks; no requests to the live shop or payment service. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, requestInterceptor, VirtualConsole } = require('jsdom');
const postcss = require('postcss');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const manifest = JSON.parse(read('dist/manifest.json'));
const generated = (module, type) => read('dist/assets/' + manifest[module][type]);
let checks = 0;
function passed(name) {
  checks++;
  console.log('PASS', name);
}

function fixture(html, desktop = true) {
  const dom = new JSDOM(html, {
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    url: 'https://www.gngr.kr/test',
  });
  const media = new dom.window.EventTarget();
  media.matches = desktop;
  dom.window.matchMedia = () => media;
  dom.window.HTMLElement.prototype.getClientRects = function () {
    return this.hasAttribute('data-test-hidden') ? [] : [{ width: 100, height: 100 }];
  };
  dom.window.HTMLElement.prototype.getBoundingClientRect = () => ({
    top: 0,
    left: 0,
    right: 100,
    bottom: 100,
    width: 100,
    height: 100,
  });
  return { dom, w: dom.window, d: dom.window.document, media };
}
async function main() {
  for (const [module, files] of Object.entries(manifest)) {
    if (files.css) postcss.parse(generated(module, 'css'), { from: module + '.css' });
    for (const file of Object.values(files))
      assert(!read('dist/assets/' + file).includes('{{'));
  }
  passed('all compiled CSS parses; no unresolved ID/text tokens');

  const common = postcss.parse(
    generated('common', 'css')
      .split('가이드 — 수리 안내 표')[1]
      .split('*/')
      .slice(1)
      .join('*/'),
  );
  common.walkRules((rule) => {
    if (rule.selector.includes('gngr-repair-table')) {
      for (const selector of rule.selectors) assert(selector.includes('gngr-repair-table'));
    }
  });
  assert(generated('product', 'css').includes('display: none !important'));
  assert(!generated('product', 'js').includes('gngr-image-scale'));
  passed('guide rules are class-scoped; disabled product overhaul is excluded');

  {
    let copied;
    const dom = new JSDOM(read('dist/index.html'), {
      runScripts: 'dangerously',
      beforeParse(w) {
        Object.defineProperty(w.navigator, 'clipboard', {
          value: {writeText: async value => { copied = value; }}
        });
      }
    });
    dom.window.document.querySelector('[data-copy="common"]').click();
    await pause(0);
    assert(copied.includes('assets/common.css'));
    assert(!copied.includes('loader.js')); 
    assert(copied.startsWith('<link rel="stylesheet"'));
    assert(copied.includes('assets/common.js'));
    assert(generated('common', 'js').includes('__gngrBoardCustom'));
    assert(generated('common', 'css').includes('-webkit-text-stroke: 0.4px'));  
    assert(dom.window.document.querySelector('#copied-common').textContent.includes('복사했습니다'));
    dom.window.close();
    passed('connection guide copies a direct stylesheet URL without the deferred loader');
  }

  const accordion = `<div class="accordion"><div class="accordion-title" id="outside">Other widget</div><div></div></div>
    <div id="prod_detail"><form id="prod_goods_form"><div class="goods_summary"><div class="accordion accordion-bj" id="accordion">
    <div class="accordion-wrap"><div class="accordion-title" id="first">First</div><div class="accordion-body"></div></div>
    <div class="accordion-wrap"><div class="accordion-title" id="second">Second</div><div class="accordion-body"></div></div>
    </div></div><div id="pay-container"><div class="_social_pc_position"><div id="naverPayWrap"><a class="npay_btn_pay">Pay</a></div></div></div></form></div>`;
  {
    const { w, d, dom } = fixture(accordion);
    w.eval(read('src/pages/product-accordion.js'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    d.getElementById('first').click();
    assert(d.getElementById('first').classList.contains('active'));
    d.getElementById('second').click();
    assert(!d.getElementById('first').classList.contains('active'));
    assert(d.getElementById('second').classList.contains('active'));
    d.getElementById('second').click();
    assert(!d.getElementById('second').classList.contains('active'));
    assert(!d.getElementById('outside').dataset.accordionBound);
    dom.window.close();
    passed('accordion opens/closes once, keeps one open, leaves other widgets untouched');
  }
  {
    const { w, d, media, dom } = fixture(accordion);
    w.eval(read('src/pages/product-position.js'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    await pause(60);
    assert.equal(
      d.querySelector('#pay-container').nextElementSibling.className,
      'gngr-detail-accordion fr-view is-ready',
    );
    assert(d.querySelector('.gngr-detail-accordion #accordion'));
    media.matches = false;
    media.dispatchEvent(new w.Event('change'));
    await pause(60);
    assert(d.querySelector('.goods_summary #accordion'));
    assert(!d.querySelector('.gngr-detail-accordion'));
    media.matches = true;
    media.dispatchEvent(new w.Event('change'));
    await pause(60);
    assert.equal(d.querySelectorAll('.gngr-detail-accordion').length, 1);
    dom.window.close();
    passed(
      'PC accordion moves below payment, restores on mobile, moves back without duplicates',
    );
  }
  {
    const { w, d, dom } = fixture(
      accordion.replace('class="npay_btn_pay"', 'class="unavailable"'),
    );
    w.eval(read('src/pages/product-position.js'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    await pause(60);
    assert(d.querySelector('.goods_summary #accordion'));
    assert(!d.querySelector('.gngr-detail-accordion'));
    dom.window.close();
    passed('missing Naver Pay preserves accordion in its original position');
  }
  {
    const { w, d, dom } = fixture(
      '<div id="prod_detail"><div class="iewb-744"></div><section id="s2026111807905a64c1a5d"></section></div>',
    );
    w.eval(
      generated('product', 'js').split(
        '/* ================================================\n   1. 상품 상세 아코디언',
      )[0],
    );
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    await pause(80);
    const review = d.querySelector('.iewb-744');
    assert.equal(review.previousElementSibling.id, 's2026111807905a64c1a5d');
    assert(!d.documentElement.classList.contains('gngr-order-pending'));
    w.dispatchEvent(new w.Event('resize'));
    await pause(40);
    assert(!d.documentElement.classList.contains('gngr-order-pending'));
    dom.window.close();
    passed('recommendation precedes photo review; resize does not hide the review again');
  }
  {
    const { w, d, dom } = fixture('<div id="prod_detail"><div class="iewb-744"></div></div>');
    w.eval(
      generated('product', 'js').split(
        '/* ================================================\n   1. 상품 상세 아코디언',
      )[0],
    );
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    await pause(60);
    assert(!d.documentElement.classList.contains('gngr-order-pending'));
    dom.window.close();
    passed('missing recommendation does not keep photo reviews hidden');
  }
  {
    const calls = {};
    let fetches = 0;
    const resources = {
      interceptors: [
        requestInterceptor(async (request) => {
          const url = request.url;
          if (url.endsWith('loader.js'))
            return new Response(read('dist/loader.js'), {
              headers: { 'Content-Type': 'application/javascript' },
            });
          const file = new URL(url).pathname.split('/').pop();
          if (file.endsWith('.css')) {
            await pause(file.startsWith('common') ? 50 : 0);
            return new Response('/* fixture */', { headers: { 'Content-Type': 'text/css' } });
          }
          if (file.endsWith('.js'))
            return new Response(
              `window.calls['${file.split('.')[0]}']=(window.calls['${file.split('.')[0]}']||0)+1;`,
              { headers: { 'Content-Type': 'application/javascript' } },
            );
          throw new Error('Unexpected resource: ' + url);
        }),
      ],
    };
    const virtualConsole = new VirtualConsole();
    const errors = [];
    virtualConsole.on('error', (...args) => errors.push(args));
    virtualConsole.on('jsdomError', (error) => errors.push(error));
    const tags = ['menu', 'board', 'common', 'board']
      .map(
        (module) =>
          `<script src="https://assets.example/loader.js" data-gngr-module="${module}"></script>`,
      )
      .join('');
    const dom = new JSDOM(`<head>${tags}</head>`, {
      resources,
      runScripts: 'dangerously',
      virtualConsole,
      beforeParse(w) {
        w.calls = calls;
        w.fetch = async () => {
          fetches++;
          return { ok: true, json: async () => manifest };
        };
      },
    });
    await pause(180);
    const links = [...dom.window.document.querySelectorAll('link[rel="stylesheet"]')].map(
      (node) => node.href.split('/').pop().split('.')[0],
    );
    assert.deepEqual(links, ['common', 'menu']);
    assert.equal(calls.common, 1);
    assert.equal(calls.board, undefined);
    assert.equal(calls.menu, 1);
    assert.equal(fetches, 0);
    assert.equal(errors.length, 0);
    dom.window.close();
    passed(
      'loader avoids manifest requests, deduplicates modules, and preserves CSS order',
    );
  }
  console.log(`${checks} checks passed.`);
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
