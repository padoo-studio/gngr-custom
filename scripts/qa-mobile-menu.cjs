/* Current-path expansion, manual closing and desktop isolation; no live requests. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'dist/manifest.json'), 'utf8'));
const script = fs.readFileSync(path.join(root, 'dist/assets', manifest['mobile-menu'].js), 'utf8');
const pause = () => new Promise(resolve => setTimeout(resolve, 80));

function fixture(active = true) {
  const dom = new JSDOM(`<div class="mobile_slide_menu_container">
    <div class="pane" style="overflow-y:auto"><div class="viewport-nav mobile">
      <li><a id="guide" class="${active ? 'active' : ''} has_child">Guide</a>
        <ul id="level2" style="display:none;height:0px"><li>
          <a id="service" class="${active ? 'active' : ''} has_child">Service</a>
          <ul id="level3" style="display:none;height:0px"><li>
            <a id="current" class="${active ? 'active active-real' : ''}">Repair</a>
          </li></ul>
        </li></ul>
      </li>
      <li><a>Shop</a><ul id="other-list" style="display:none"></ul></li>
    </div><div class="im-globe"><ul style="display:none"><li>Language</li></ul></div></div>
    </div><div class="viewport-nav desktop"><a class="active">Desktop</a></div>`, {
    url: 'https://example.jp/repair-guide',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });
  const w = dom.window;
  const d = w.document;
  const media = new w.EventTarget();
  media.matches = true;
  w.matchMedia = () => media;
  const wrap = d.querySelector('.mobile_slide_menu_container');
  const panel = d.querySelector('.pane');
  Object.defineProperties(panel, {
    scrollHeight: { get: () => 500 },
    clientHeight: { get: () => 100 },
  });
  panel.getBoundingClientRect = () => ({ top: 0, bottom: 100, height: 100 });
  d.querySelector('#current').getBoundingClientRect = () => ({ top: 300, bottom: 320, height: 20 });
  return { dom, w, d, media, wrap, panel };
}

async function main() {
  {
    const { dom, w, d, media, wrap, panel } = fixture();
    w.eval(script);
    w.eval(script);
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    await pause();
    assert.equal(d.querySelector('#level2').style.display, 'none');
    wrap.classList.add('slide_open');
    await pause();
    for (const id of ['level2', 'level3']) {
      assert(d.getElementById(id).classList.contains('in'));
      assert.equal(d.getElementById(id).style.height, '');
    }
    assert(d.getElementById('guide').classList.contains('open'));
    assert(d.getElementById('service').classList.contains('open'));
    assert.equal(d.getElementById('other-list').style.display, 'none');
    assert.equal(d.querySelector('.im-globe ul').style.display, 'none');
    assert.equal(panel.scrollTop, 260);
    assert.equal(d.documentElement.scrollTop, 0);
    assert.equal(d.querySelector('.viewport-nav.desktop').innerHTML, '<a class="active">Desktop</a>');

    // Native manual closing must not trigger another automatic expansion.
    d.getElementById('level3').style.display = 'none';
    d.getElementById('level3').classList.remove('in');
    d.getElementById('service').classList.remove('open');
    wrap.classList.add('animation-complete');
    await pause();
    assert.equal(d.getElementById('level3').style.display, 'none');
    wrap.classList.remove('slide_open');
    await pause();
    wrap.classList.add('slide_open');
    await pause();
    assert.equal(d.getElementById('level3').style.display, 'block');

    wrap.classList.remove('slide_open');
    await pause();
    media.matches = false;
    media.dispatchEvent(new w.Event('change'));
    d.getElementById('level3').style.display = 'none';
    wrap.classList.add('slide_open');
    await pause();
    assert.equal(d.getElementById('level3').style.display, 'none');
    media.matches = true;
    media.dispatchEvent(new w.Event('change'));
    await pause();
    assert.equal(d.getElementById('level3').style.display, 'block');
    dom.window.close();
    console.log('PASS mobile current path, menu-only scrolling, manual closing, reopen and breakpoint behavior');
  }
  {
    const { dom, w, d, wrap } = fixture();
    d.getElementById('current').classList.remove('active-real');
    wrap.classList.add('slide_open');
    w.eval(script);
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    await pause();
    assert.equal(d.getElementById('level3').style.display, 'block');
    dom.window.close();
    console.log('PASS deepest active item fallback on an already-open menu');
  }
  {
    const { dom, w, d, wrap, panel } = fixture(false);
    wrap.classList.add('slide_open');
    w.eval(script);
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    await pause();
    assert.equal(d.getElementById('level2').style.display, 'none');
    assert.equal(panel.scrollTop, 0);
    dom.window.close();
    console.log('PASS menus without an active page remain untouched');
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
