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

function fixture(html, desktop = true, optionSettings = JSON.parse(read('config/kr.json')).product.options,
  siteText = { lensNotice: optionSettings.text.lensNotice || '* 렌즈 가공시 교환/환불이 어렵습니다.' }) {
  const dom = new JSDOM(html, {
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    url: 'https://www.gngr.kr/test',
  });
  const media = new dom.window.EventTarget();
  dom.window.GNGR_PRODUCT_TEXT = siteText;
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
  dom.window.eval(read('src/pages/product-options.js').replace(
    '{{json.product.options}}', JSON.stringify(optionSettings),
  ));
  return { dom, w: dom.window, d: dom.window.document, media };
}
async function main() {
  for (const [module, files] of Object.entries(manifest)) {
    if (files.css) postcss.parse(generated(module, 'css'), { from: module + '.css' });
    for (const file of Object.values(files))
      assert(!read('dist/assets/' + file).includes('{{'));
  }
  passed('all compiled CSS parses; no unresolved ID/text tokens');

  assert(generated('product', 'css').includes('--gngr-image-scale'));
  assert(generated('product', 'js').includes('__gngrProductDetailFull'));
  passed('product layout CSS and JavaScript are included in deployment');

  {
    assert(!generated('product', 'js').includes('* 렌즈 가공시 교환/환불이 어렵습니다.'));
    for (const notice of [undefined, '', '* Exchanges and refunds may be limited once the lenses have been processed.',
      '※ レンズ加工後は、交換・返品をお受けできない場合がございます。', '<b>Lens notice</b> — don\'t replace the form']) {
      const { w, d, dom } = fixture(`<div id="prod_detail"><div id="prod_options"><div>
        <div class="option_title">렌즈 추가</div><div class="form-select-wrap"><a class="dropdown-toggle">Selected lens</a></div>
      </div></div></div>`, true, undefined, notice === undefined ? {} : { lensNotice: notice });
      w.eval(read('src/pages/product-colors.js'));
      d.dispatchEvent(new w.Event('DOMContentLoaded'));
      const rendered = d.querySelector('.gngr-lens-notice');
      if (notice) {
        assert.equal(rendered.textContent, notice);
        assert.equal(rendered.children.length, 0);
        rendered.remove();
        await pause(60);
        assert.equal(d.querySelectorAll('.gngr-lens-notice').length, 1);
        assert.equal(d.querySelector('.gngr-lens-notice').textContent, notice);
      } else {
        assert.equal(rendered, null);
      }
      assert.equal(d.querySelector('.dropdown-toggle').textContent, 'Selected lens');
      dom.window.close();
    }
    passed('site lens notice supports English/Japanese and plain text, survives rerenders, creates no empty notice when unset and is absent from shared defaults');
  }

  {
    for (const [lang, sns, guest] of [['ko', true, true], ['en', false, true], ['ja', false, false]]) {
      const labels = lang === 'ko' ? ['로그인', '회원가입', '아이디 · 비밀번호 찾기', '비회원 주문조회']
        : lang === 'en' ? ['Sign in', 'Sign up', 'Forgot password?', 'Track non-member orders']
        : ['ログイン', '新規会員登録', 'パスワードをお忘れの方', 'ゲスト注文照会'];
      const { w, d, dom } = fixture(`<div class="widget login">
        ${sns ? '<div class="sns_login_form"><a class="btn" href="/oauth" style="height:42px">SNS</a></div>' : ''}
        <form action="/backpg/login.cm" method="post"><input name="uid"><input name="passwd" type="password">
          <input type="checkbox" name="auto_login" checked><button class="btn-primary">${labels[0]}</button></form>
        <div class="over_h"><a class="float_l" href="/site_join_pattern_choice">${labels[1]}</a>
          <a class="float_r" onclick="SITE_MEMBER.openFindPassword()">${labels[2]}</a></div>
        ${guest ? '<p class="txt_c mb20"><a class="non_btn" onclick="SITE_MEMBER.openGuestLogin()">'+labels[3]+'</a></p>' : ''}
      </div>`);
      d.body.className = 'login';
      d.documentElement.lang = lang;
      // No cookies or persistent storage are needed for account styling.
      for (const key of ['localStorage', 'sessionStorage']) {
        Object.defineProperty(w, key, { get() { throw Error('Storage unavailable'); } });
      }
      const form = d.querySelector('form');
      const signup = d.querySelector('.float_l');
      const finder = d.querySelector('.float_r');
      let clicks = 0;
      finder.addEventListener('click', event => { event.preventDefault(); clicks++; });
      w.eval(generated('account', 'js'));
      w.eval(generated('account', 'js'));
      d.dispatchEvent(new w.Event('DOMContentLoaded'));
      assert(d.body.classList.contains('gngr-login-custom'));
      assert.equal(d.querySelector('.gngr-login-title').textContent, labels[0]);
      assert.equal(d.querySelector('.gngr-signup-button'), signup);
      assert.equal(signup.textContent, labels[1]);
      assert.equal(d.querySelector('.gngr-find-link'), finder);
      assert.equal(finder.textContent, labels[2]);
      assert.equal(form.getAttribute('action'), '/backpg/login.cm');
      assert.equal(form.querySelector('input[name="auto_login"]').checked, true);
      assert.equal(finder.getAttribute('onclick'), 'SITE_MEMBER.openFindPassword()');
      finder.click();
      assert.equal(clicks, 1);
      assert.equal(d.querySelectorAll('.gngr-login-title').length, 1);
      assert.equal(d.querySelector('.widget.login').classList.contains('gngr-login-without-sns'), !sns);
      assert.equal(!!d.querySelector('.gngr-guest-link'), guest);
      if (guest) assert.equal(d.querySelector('.gngr-guest-link').textContent, labels[3]);
      dom.window.close();
    }
    passed('login styling supports SNS-free and guest-free pages, preserves native translations/actions and initializes without cookies or storage');
  }

  {
    for (const desktop of [true, false]) {
      const { w, d, dom } = fixture(`<div id="prod_detail"><div id="prod_goods_form">
        <div class="item_detail"><div class="_item_detail_wrap">
          <div class="prod-detail-section" id="country"><div class="prod-detail-section__title">Country /Region</div>
            <div class="_deliv_country_selector"><a class="dropdown-toggle" aria-expanded="true">United States</a>
              <div class="dropdown-menu"><a id="choose-country" onclick="SITE_SHOP_DETAIL.loadItemInfo({change_country:'US'})">United States</a></div>
            </div></div><div id="delivery">Delivery info</div></div></div>
        <div id="goods_wrap"><div id="prod_options">Lens options</div>
          <div id="prod_selected_options"><div class="order_quantity_area">Quantity <input value="2"></div></div>
        </div></div></div>` , desktop);
      const country = d.querySelector('#country');
      const input = d.querySelector('#prod_selected_options input');
      const choice = d.querySelector('#choose-country');
      const onclick = choice.getAttribute('onclick');
      let clicks = 0;
      choice.addEventListener('click', () => clicks++);
      w.eval(read('src/pages/product-layout.js'));
      d.dispatchEvent(new w.Event('DOMContentLoaded'));
      assert.equal(d.querySelector('#prod_selected_options').previousElementSibling, country);
      assert.equal(country.previousElementSibling.id, 'prod_options');
      assert.equal(d.querySelector('#delivery').parentElement.className, '_item_detail_wrap');
      assert.equal(choice.getAttribute('onclick'), onclick);
      assert.equal(country.querySelector('.dropdown-toggle').textContent, 'United States');
      choice.click();
      assert.equal(clicks, 1);
      assert.equal(input.value, '2');
      d.querySelector('#prod_selected_options').innerHTML = '<div class="order_quantity_area">Quantity <input value="3"></div>';
      await pause(60);
      assert.equal(d.querySelector('#prod_selected_options').previousElementSibling, country);
      d.querySelector('._item_detail_wrap').insertAdjacentHTML('afterbegin', `<div class="prod-detail-section" id="new-country"><div class="_deliv_country_selector"><a class="dropdown-toggle">Japan</a></div></div>`);
      await pause(60);
      assert.equal(country.isConnected, false);
      assert.equal(d.querySelectorAll('.gngr-country-selection').length, 1);
      assert.equal(d.querySelector('#prod_selected_options').previousElementSibling.id, 'new-country');
      assert.equal(d.querySelector('#prod_selected_options input').value, '3');
      dom.window.close();
    }
    passed('country selector moves above quantity on PC/mobile, preserves selection and handlers, survives quantity updates and replaces refreshed country controls');
  }
  {
    for (const desktop of [true, false]) {
      const { w, d, dom } = fixture(`<div id="prod_detail"><div id="prod_goods_form">
        <div class="item_detail"><div class="_item_detail_wrap" data-deliv-country="JP">
          <span style="display:none"><select class="countryList"><option value="JP" selected></option></select></span>
          <div class="prod-detail-section prod-detail-section--delivery" id="fixed-country">
            <div class="prod-detail-section__title">出荷</div><div class="prod-detail-section__content">
              <p class="prod-detail-section__item"><span class="prod-detail-section__label">配送国</span><span>Japan</span></p>
            </div></div><div id="shipping-guide">Shipping guide</div>
        </div></div><div id="goods_wrap"><div id="prod_options">Lens options</div>
          <div id="prod_selected_options">数量 <input value="1"></div></div></div></div>`, desktop);
      const block = d.getElementById('fixed-country');
      const select = d.querySelector('.countryList');
      w.eval(read('src/pages/product-layout.js'));
      d.dispatchEvent(new w.Event('DOMContentLoaded'));
      assert.equal(d.getElementById('prod_selected_options').previousElementSibling, block);
      assert(block.classList.contains('gngr-country-selection'));
      assert.equal(select.value, 'JP');
      assert(select.closest('._item_detail_wrap'));
      assert(d.getElementById('shipping-guide').closest('._item_detail_wrap'));
      d.getElementById('prod_selected_options').innerHTML = '数量 <input value="2">';
      await pause(60);
      assert.equal(d.getElementById('prod_selected_options').previousElementSibling, block);
      d.querySelector('._item_detail_wrap').insertAdjacentHTML('beforeend', `<div class="prod-detail-section prod-detail-section--delivery" id="new-fixed-country"><p class="prod-detail-section__item"><span class="prod-detail-section__label">配送国</span><span>Japan</span></p></div>`);
      await pause(60);
      assert.equal(block.isConnected, false);
      assert.equal(d.querySelectorAll('.gngr-country-selection').length, 1);
      assert.equal(d.getElementById('prod_selected_options').previousElementSibling.id, 'new-fixed-country');
      assert.equal(d.querySelector('#prod_selected_options input').value, '2');
      dom.window.close();
    }
    const { w, d, dom } = fixture(`<div id="prod_detail"><div class="item_detail"><div class="_item_detail_wrap">
      <select class="countryList"><option value="JP" selected></option></select>
      <div class="prod-detail-section--delivery" id="shipping-fee"><p class="prod-detail-section__item"><span class="prod-detail-section__label">送料</span><span>500円</span></p></div>
      </div></div><div id="goods_wrap"><div id="prod_selected_options">数量</div></div></div>`);
    w.eval(read('src/pages/product-layout.js'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    assert(d.getElementById('shipping-fee').closest('._item_detail_wrap'));
    assert.equal(d.querySelector('.gngr-country-selection'), null);
    dom.window.close();
    passed('fixed Japanese country display moves above quantity on PC/mobile and survives native refresh without moving hidden country inputs or unrelated delivery information');
  }

  {
    const english = {
      colorTitles: ['Colour'],
      optionalSuffixes: ['(Optional)'],
      lensTitleKeywords: [['add', 'lens']],
      text: {
        optionalPlaceholder: "Please choose an option — don't skip",
        lensNotice: '* Customized lenses cannot be returned.',
        colorNotice: '* Choose a colour to view its product page.',
        otherColors: 'Other colours',
        viewProduct: 'View product',
        soldOut: 'Sold out',
        previousImage: 'Previous image',
        nextImage: 'Next image',
      },
    };
    for (const desktop of [true, false]) {
      const { w, d, dom } = fixture(`<div id="prod_detail">
        <div id="prod_image_list"><div class="holder"><div class="prod-owl-list"></div></div>
          <div class="shop_goods_img"><ul><li><a>Image 1</a></li><li><a>Image 2</a></li></ul></div></div>
        <div id="prod_options"><div><div class="option_title">COLOUR</div><div class="txt_l">
          <label class="radio_color_option" data-opttype="color" data-title="black"><input type="radio"></label>
        </div></div><div id="lens"><div class="option_title">Add Lens</div>
          <div class="form-select-wrap"><a class="dropdown-toggle">Add Lens (Optional)</a></div></div>
        <div><div class="option_title">Gift wrap</div><div class="form-select-wrap">
          <a id="required" class="dropdown-toggle">Gift wrap (Required)</a></div></div></div>
        <div><div class="option_title" id="additional-heading">Related products</div><div>
          <div class="prod_additional_list"><div class="list-item disabled">
            <a data-additional-prod-idx="579"><img alt="MODEL black"></a>
          </div></div></div></div></div>`, desktop, english);
      w.eval(read('src/pages/product-layout.js'));
      w.eval(read('src/pages/product-colors.js'));
      d.dispatchEvent(new w.Event('DOMContentLoaded'));
      const toggle = d.querySelector('#lens .dropdown-toggle');
      assert.equal(toggle.textContent, english.text.optionalPlaceholder);
      assert.equal(d.querySelector('.gngr-lens-notice').textContent, english.text.lensNotice);
      assert.equal(d.querySelector('#required').textContent, 'Gift wrap (Required)');
      assert.equal(d.querySelector('#additional-heading').textContent, english.text.otherColors);
      assert.equal(d.querySelector('[data-additional-prod-idx]').getAttribute('aria-label'), 'MODEL black View product');
      assert.equal(d.querySelector('.gngr-detail-arrow--prev').getAttribute('aria-label'), 'Previous image');
      if (desktop) {
        d.querySelector('.radio_color_option').dispatchEvent(new w.Event('mouseenter'));
        assert.equal(d.querySelector('.gngr-color-option-name').getAttribute('data-gngr-sold-out-text'), 'Sold out');
        assert.equal(d.querySelector('.gngr-color-option-name').dataset.gngrSoldOut, 'true');
        assert.equal(d.querySelector('.gngr-color-link-notice').textContent, english.text.colorNotice);
      } else {
        assert(!d.querySelector('.gngr-color-option-group'));
        assert(!d.querySelector('.gngr-color-link-notice'));
      }
      toggle.textContent = 'Selected tinted lens';
      await pause(60);
      assert.equal(toggle.textContent, 'Selected tinted lens');
      toggle.textContent = 'Add Lens (Optional)';
      await pause(60);
      assert.equal(toggle.textContent, english.text.optionalPlaceholder);
      assert.equal(d.querySelectorAll('.gngr-lens-notice').length, 1);
      dom.window.close();
    }
    passed('localized colour and lens settings work on PC/mobile, preserve selected/required options and localize labels');
  }

  {
    const { w, d, dom } = fixture(`<div id="prod_detail"><div id="prod_options">
      <div id="optional"><div class="option_title hidden-xs">블루라이트 / UV 차단렌즈 추가</div>
        <div class="form-select-wrap"><a class="dropdown-toggle" href="#">블루라이트 / UV 차단렌즈 추가 (선택)</a></div></div>
      <div><div class="option_title">필수 옵션</div>
        <div class="form-select-wrap"><a class="dropdown-toggle" id="required">필수 옵션 (필수)</a></div></div>
    </div></div>`);
    w.eval(read('src/pages/product-colors.js'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    const toggle = d.querySelector('#optional .dropdown-toggle');
    assert.equal(toggle.textContent, '옵션을 선택해주세요.');
    assert(d.querySelector('#optional').classList.contains('gngr-optional-select-group'));
    assert.equal(d.querySelector('#optional > .option_title').nextElementSibling.className, 'gngr-lens-notice');
    assert.equal(d.querySelector('.gngr-lens-notice').textContent, '* 렌즈 가공시 교환/환불이 어렵습니다.');
    assert.equal(toggle.getAttribute('aria-label'), '블루라이트 / UV 차단렌즈 추가');
    assert.equal(d.querySelector('#required').textContent, '필수 옵션 (필수)');
    toggle.textContent = '렌즈 가공 후에는 교환 및 환불이 어려운 점에 동의합니다.';
    await pause(60);
    assert.equal(toggle.textContent, '렌즈 가공 후에는 교환 및 환불이 어려운 점에 동의합니다.');
    toggle.textContent = '블루라이트 / UV 차단렌즈 추가 (선택)';
    await pause(60);
    assert.equal(toggle.textContent, '옵션을 선택해주세요.');
    assert.equal(d.querySelectorAll('.gngr-lens-notice').length, 1);
    assert.equal(d.querySelector('#required').parentElement.parentElement.querySelector('.gngr-lens-notice'), null);
    dom.window.close();
    passed('optional placeholder removes duplicate title, preserves required and selected options, reapplies on reset');
  }

  {
    const { w, d, dom } = fixture(`<div id="prod_detail">
      <div id="prod_image_list"><div class="holder"><div class="prod-owl-list"></div></div>
        <div class="shop_goods_img"><ul><li><a href="#one">One</a></li><li><a href="#two">Two</a></li></ul></div>
      </div>
      <div id="prod_options"><div><div class="option_title">COLOR *</div>
        <label class="radio_color_option" data-title="clay" title="clay"><input type="radio"><span></span></label>
      </div></div>
    </div>`);
    w.eval(read('src/pages/product-layout.js'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    assert.equal(d.querySelectorAll('.gngr-detail-arrow').length, 2);
    const label = d.querySelector('.radio_color_option');
    assert.equal(label.getAttribute('data-title'), 'clay');
    label.dispatchEvent(new w.Event('mouseenter'));
    assert.equal(d.querySelector('.gngr-color-option-name').textContent, 'clay');
    let nextThumbnailClicks = 0;
    d.querySelector('.shop_goods_img a[href="#two"]').addEventListener('click', event => {
      event.preventDefault();
      nextThumbnailClicks++;
    });
    d.querySelector('.gngr-detail-arrow--next').click();
    assert.equal(nextThumbnailClicks, 1);
    dom.window.close();
    passed('gallery arrows navigate and color hover preserves the product-link name');
  }

  {
    const { w, d, dom } = fixture(`<div id="prod_detail"><div id="prod_options">
      <div><div class="option_title">COLOR</div><div class="txt_l">
        <label id="unlinked" class="radio_color_option" data-opttype="color" data-title="black"><input type="radio" name="color"><span></span></label>
        <label id="clay" class="radio_color_option" data-opttype="color" data-title=" CLAY "><input type="radio" name="color"><span></span></label>
        <label id="soy" class="radio_color_option" data-opttype="color" data-title="soy milk"><input type="radio" name="color"><span></span></label>
        <label id="milk" class="radio_color_option" data-opttype="color" data-title="milk"><input type="radio" name="color"><span></span></label>
      </div></div><div><div class="option_title" id="lens-title">Lens</div></div>
      </div><div><div class="option_title">추가 상품</div><div><div class="prod_additional_list">
        <div class="list-item"><a data-additional-prod-idx="589"><img alt="SAMPLE TOFU clay"></a></div>
        <div class="list-item"><a data-additional-prod-idx="590"><img alt="SAMPLE TOFU soy milk"></a></div>
      </div></div></div></div>`);
    w.eval(read('src/pages/product-layout.js'));
    w.eval(read('src/pages/product-colors.js'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    assert(d.querySelector('#unlinked').closest('.gngr-color-option-group'));
    assert.equal(d.querySelector('.txt_l').nextElementSibling.className, 'gngr-color-link-notice');
    assert.equal(d.querySelector('.gngr-color-link-notice').textContent, '* 컬러 선택시 해당 컬러의 상품페이지로 이동됩니다.');
    assert(!d.querySelector('#lens-title').parentElement.classList.contains('gngr-color-option-group'));
    assert.equal(d.querySelector('#clay').dataset.gngrColorLink, '/shop_view?idx=589');
    assert.equal(d.querySelector('#soy').dataset.gngrColorLink, '/shop_view?idx=590');
    assert.equal(d.querySelector('#milk').dataset.gngrColorLink, 'none');
    assert.equal(d.querySelector('.gngr-color-option-name').textContent, 'black');
    d.querySelector('#clay').dispatchEvent(new w.Event('mouseenter'));
    assert.equal(d.querySelector('.gngr-color-option-name').textContent, 'CLAY');
    d.querySelector('#clay').dispatchEvent(new w.Event('mouseleave'));
    assert.equal(d.querySelector('.gngr-color-option-name').textContent, 'black');
    let nativeChanges = 0;
    const input = d.querySelector('#unlinked input');
    input.addEventListener('change', () => nativeChanges++);
    input.click();
    assert.equal(input.checked, false);
    assert.equal(nativeChanges, 0);
    d.querySelector('#unlinked').dispatchEvent(new w.Event('mouseenter'));
    assert.equal(d.querySelector('.gngr-color-option-name').textContent, 'black');
    const arrow = new w.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
    input.dispatchEvent(arrow);
    assert(arrow.defaultPrevented);
    d.querySelector('.prod_additional_list .list-item:last-child').insertAdjacentHTML('afterend', '<div class="list-item"><a data-additional-prod-idx="591"><img alt="OTHER clay"></a></div>');
    await pause(60);
    assert.equal(d.querySelector('#clay').dataset.gngrColorLink, 'none');
    assert.equal(d.querySelectorAll('.gngr-color-link-notice').length, 1);
    dom.window.close();
    passed('COLOR title gets hover names; hidden add-ons map colors; missing/ambiguous options cannot select');
  }

  {
    for (const desktop of [true, false]) {
      const { w, d, dom } = fixture(`<div id="prod_detail"><div id="prod_goods_form"><h1>MODEL black</h1></div>
        <div id="prod_options"><div><div class="option_title">COLOR</div><div class="txt_l">
        <label id="current-color" class="radio_color_option" data-opttype="color" data-title="black (260,000원)"><input type="radio" name="color" checked></label>
        <label id="priced-color" class="radio_color_option" data-opttype="color" data-title="clay (260,000원)"><input type="radio" name="color"></label>
        <label id="international-color" class="radio_color_option" data-opttype="color" data-title="soy milk (+$12.50)"><input type="radio" name="color"></label>
        <label id="named-color" class="radio_color_option" data-opttype="color" data-title="blue (01)"><input type="radio" name="color"></label>
        </div></div></div><div class="prod_additional_list">
        <a data-additional-prod-idx="592"><img alt="MODEL clay"></a>
        <a data-additional-prod-idx="593"><img alt="MODEL soy milk"></a>
        <a data-additional-prod-idx="594"><img alt="MODEL blue (01)"></a>
        </div></div>`, desktop);
      const navigations = [];
      w.testLocation = { href: 'https://www.gngr.kr/shop_view?idx=579', assign: url => navigations.push(url) };
      let nativeChanges = 0;
      d.querySelector('#prod_options').addEventListener('change', () => nativeChanges++);
      w.eval(read('src/pages/product-layout.js'));
      w.eval(`(function(location) { ${read('src/pages/product-colors.js')} })(window.testLocation);`);
      d.dispatchEvent(new w.Event('DOMContentLoaded'));
      const output = d.querySelector('.gngr-color-option-name');
      assert.equal(output?.textContent, desktop ? 'black' : undefined);
      const priced = d.getElementById('priced-color');
      assert.equal(priced.dataset.gngrColorLink, '/shop_view?idx=592');
      assert.equal(priced.getAttribute('data-title'), 'clay (260,000원)');
      priced.dispatchEvent(new w.Event('mouseenter'));
      assert.equal(output?.textContent, desktop ? 'clay' : undefined);
      priced.querySelector('input').click();
      assert.equal(navigations.at(-1), desktop ? '/shop_view?idx=592' : undefined);
      assert.equal(output?.textContent, desktop ? 'clay' : undefined);
      assert.equal(d.querySelector('#current-color input').checked, desktop);
      assert.equal(nativeChanges, desktop ? 0 : 1);
      assert.equal(priced.getAttribute('aria-disabled'), desktop ? 'false' : null);
      const international = d.getElementById('international-color');
      const enter = new w.KeyboardEvent('keydown', {key:'Enter',bubbles:true,cancelable:true});
      international.dispatchEvent(enter);
      assert.equal(enter.defaultPrevented, desktop);
      assert.equal(navigations.at(-1), desktop ? '/shop_view?idx=593' : undefined);
      assert.equal(output?.textContent, desktop ? 'soy milk' : undefined);
      assert.equal(d.getElementById('named-color').dataset.gngrColorLink, '/shop_view?idx=594');
      priced.outerHTML = '<label id="priced-color" class="radio_color_option" data-opttype="color" data-title="clay"><input type="radio" name="color"></label>';
      await pause(60);
      d.querySelector('#priced-color input').click();
      assert.equal(navigations.at(-1), desktop ? '/shop_view?idx=592' : undefined);
      assert.equal(output?.textContent, desktop ? 'clay' : undefined);
      assert.equal(nativeChanges, desktop ? 0 : 2);
      dom.window.close();
    }
    passed('priced and unpriced colors navigate on desktop and retain native selection on mobile after rerenders');
  }

  {
    for (const desktop of [true, false]) {
      for (const price of ['26,000円', '¥26,000', '￥26,000']) {
        const { w, d, dom } = fixture(`<div id="prod_detail"><div id="prod_goods_form"><h1>SAMPLE TOFU soy milk</h1></div>
          <div id="prod_options"><div><div class="option_title">COLOR</div><div class="txt_l">
            <label id="jp-black" class="radio_color_option" data-opttype="color" data-title="black (${price})"><input type="radio" name="jp-color"></label>
            <label id="jp-clay" class="radio_color_option" data-opttype="color" data-title="clay (${price})"><input type="radio" name="jp-color"></label>
            <label id="jp-current" class="radio_color_option" data-opttype="color" data-title="soy milk (${price})"><input type="radio" name="jp-color" checked></label>
          </div></div></div><div class="prod_additional_list">
            <div class="list-item"><a data-additional-prod-idx="579"><img alt="SAMPLE TOFU black"></a></div>
            <div class="list-item disabled"><a data-additional-prod-idx="592"><img alt="SAMPLE TOFU clay"></a></div>
          </div></div>`, desktop);
        const navigations = [];
        w.testLocation = { href: 'https://jp.gngr.kr/eyewear-all/?idx=593', assign: url => navigations.push(url) };
        w.eval(read('src/pages/product-layout.js'));
        w.eval(`(function(location) { ${read('src/pages/product-colors.js')} })(window.testLocation);`);
        d.dispatchEvent(new w.Event('DOMContentLoaded'));
        const black = d.getElementById('jp-black');
        const clay = d.getElementById('jp-clay');
        const output = d.querySelector('.gngr-color-option-name');
        assert.equal(output?.textContent, desktop ? 'soy milk' : undefined);
        assert.equal(black.dataset.gngrColorLink, '/shop_view?idx=579');
        assert.equal(clay.dataset.gngrColorLink, '/shop_view?idx=592');
        assert.equal(clay.dataset.gngrSoldOut, 'true');
        assert.equal(d.getElementById('jp-current').dataset.gngrColorLink, 'none');
        assert.equal(black.getAttribute('data-title'), `black (${price})`);
        black.dispatchEvent(new w.Event('mouseenter'));
        assert.equal(output?.textContent, desktop ? 'black' : undefined);
        black.querySelector('input').click();
        assert.equal(navigations.at(-1), desktop ? '/shop_view?idx=579' : undefined);
        assert.equal(black.querySelector('input').checked, !desktop);
        black.remove();
        d.querySelector('.txt_l').insertAdjacentHTML('afterbegin', `<label id="jp-black-refreshed" class="radio_color_option" data-opttype="color" data-title="black (${price})"><input type="radio" name="jp-color"></label>`);
        await pause(60);
        assert.equal(d.getElementById('jp-black-refreshed').dataset.gngrColorLink, '/shop_view?idx=579');
        dom.window.close();
      }
    }
    passed('Japanese yen prices are excluded from color names and matching on the live-domain route; PC navigation, stock state, rerenders and native mobile selection are preserved');
  }

  {
    for (const desktop of [true, false]) {
      const { w, d, dom, media } = fixture(`<div id="prod_detail"><div id="prod_options">
        <div class="row"><div><div class="option_title text-15">선택옵션</div></div>
        <div><div class="form-select-wrap color"><a class="dropdown-toggle">COLOR (선택)</a></div></div></div>
        <div id="lens-native"><div class="option_title hidden-sm hidden-xs">렌즈 추가</div>
        <div class="form-select-wrap"><a class="dropdown-toggle">렌즈 추가 (선택)</a></div></div>
        </div></div>`, desktop);
      w.eval(read('src/pages/product-layout.js'));
      w.eval(read('src/pages/product-colors.js'));
      d.dispatchEvent(new w.Event('DOMContentLoaded'));
      const color = d.querySelector('.form-select-wrap.color .dropdown-toggle');
      const lens = d.querySelector('#lens-native .dropdown-toggle');
      assert.equal(color.textContent, 'COLOR (선택)');
      assert.equal(lens.textContent, '옵션을 선택해주세요.');
      if (desktop) {
        assert(d.querySelector('.gngr-lens-notice'));
        media.matches = false;
        media.dispatchEvent(new w.Event('change'));
        await pause(80);
      }
      assert.equal(lens.textContent, '옵션을 선택해주세요.');
      assert.equal(d.querySelectorAll('.gngr-lens-notice').length, 1);
      assert.equal(d.querySelector('.gngr-lens-notice').textContent, '* 렌즈 가공시 교환/환불이 어렵습니다.');
      assert(d.querySelector('#lens-native').classList.contains('gngr-optional-select-group'));
      assert(d.querySelector('#lens-native .option_title').classList.contains('hidden-xs'));
      lens.textContent = '선택한 렌즈';
      media.matches = true;
      media.dispatchEvent(new w.Event('change'));
      await pause(80);
      assert.equal(lens.textContent, '선택한 렌즈');
      dom.window.close();
    }
    passed('mobile lens options retain the desktop title, notice and placeholder without changing selected values');
  }

  {
    const { w, d, dom } = fixture(`<div id="prod_detail"><div id="prod_goods_form"><h1>MODEL black</h1></div>
      <div id="prod_options"><div><div class="option_title">COLOR</div><div class="txt_l">
      <label id="stock-current" class="radio_color_option" data-opttype="color" data-title="black"><input type="radio" name="stock-color" checked></label>
      <label id="stock-color" class="radio_color_option" data-opttype="color" data-title="soy milk (260,000원)"><input type="radio" name="stock-color"></label>
      </div></div></div><div class="prod_additional_list">
      <div id="stock-product" class="list-item disabled"><a data-additional-prod-idx="593"><img alt="MODEL soy milk"></a></div>
      </div></div>`);
    const navigations = [];
    w.testLocation = {href:'https://www.gngr.kr/shop_view?idx=579',assign:url=>navigations.push(url)};
    w.eval(read('src/pages/product-layout.js'));
    w.eval(`(function(location) { ${read('src/pages/product-colors.js')} })(window.testLocation);`);
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    const label = d.getElementById('stock-color');
    const output = d.querySelector('.gngr-color-option-name');
    assert.equal(label.dataset.gngrSoldOut, 'true');
    assert.equal(output.dataset.gngrSoldOut, 'false');
    label.dispatchEvent(new w.Event('mouseenter'));
    assert.equal(output.textContent, 'soy milk');
    assert.equal(output.dataset.gngrSoldOut, 'true');
    label.dispatchEvent(new w.Event('mouseleave'));
    assert.equal(output.textContent, 'black');
    assert.equal(output.dataset.gngrSoldOut, 'false');
    label.querySelector('input').click();
    assert.equal(navigations.at(-1), '/shop_view?idx=593');
    assert.equal(output.dataset.gngrSoldOut, 'true');
    assert.equal(label.querySelector('input').checked, false);
    d.getElementById('stock-product').outerHTML = '<div class="list-item"><a data-additional-prod-idx="593"><img alt="MODEL soy milk"></a></div>';
    await pause(80);
    label.dispatchEvent(new w.Event('mouseenter'));
    assert.equal(output.dataset.gngrSoldOut, 'false');
    d.querySelector('.prod_additional_list').insertAdjacentHTML('beforeend', '<div class="list-item disabled"><a data-additional-prod-idx="594"><img alt="OTHER soy milk"></a></div>');
    await pause(80);
    label.dispatchEvent(new w.Event('mouseenter'));
    assert.equal(label.dataset.gngrColorLink, 'none');
    assert.equal(output.dataset.gngrSoldOut, 'false');
    dom.window.close();
    passed('sold-out color marker follows hover, click and rerenders while preserving links and native stock state');
  }

  {
    const { w, d, dom } = fixture(`<div id="prod_detail"><div id="prod_options">
      <label id="soldout-color" class="radio_color_option" data-opttype="color" data-title="black"></label>
      <label id="missing-color" class="radio_color_option" data-opttype="color" data-title="blue"></label>
      </div><div class="prod_additional_list"><div class="list-item disabled" id="soldout-item">
      <a href="javascript:;"><img alt="SAMPLE TOFU black"></a></div></div></div>`);
    w.history.replaceState(null, '', '/shop_view?idx=592');
    let requests = 0;
    w.fetch = async (url, options) => {
      requests++;
      assert.equal(url, '/shop/load_prod_additional.cm');
      assert.equal(new URLSearchParams(options.body).get('prod_idx'), '592');
      return { ok: true, json: async () => ({ msg: 'SUCCESS', prod_additional: { prod_list: [
        { idx: 579, name: { kr: 'SAMPLE TOFU black' }, prod_status: 'soldout' }
      ] } }) };
    };
    w.eval(read('src/pages/product-colors.js'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    await pause(60);
    assert.equal(d.getElementById('soldout-color').dataset.gngrColorLink, '/shop_view?idx=579');
    assert.equal(d.getElementById('soldout-color').getAttribute('aria-disabled'), 'false');
    assert.equal(d.getElementById('soldout-color').dataset.gngrSoldOut, 'true');
    assert.equal(d.getElementById('missing-color').dataset.gngrColorLink, 'none');
    assert(d.getElementById('soldout-item').classList.contains('disabled'));
    d.getElementById('soldout-item').innerHTML = '<a href="javascript:;"><img alt="SAMPLE TOFU black"></a>';
    await pause(60);
    assert.equal(d.querySelector('#soldout-item a').dataset.additionalProdIdx, '579');
    assert.equal(d.getElementById('soldout-color').dataset.gngrSoldOut, 'true');
    assert.equal(requests, 1);
    dom.window.close();
    passed('sold-out add-ons recover dynamic product IDs, survive rerender, keep unavailable colors blocked and stock state unchanged');
  }
  {
    const { w, d, dom } = fixture(`<div id="prod_detail"><div id="prod_options">
      <label class="radio_color_option" data-opttype="color" data-title="black"></label></div>
      <div class="prod_additional_list"><div class="list-item disabled"><a><img alt="SAMPLE TOFU black"></a></div></div></div>`);
    w.history.replaceState(null, '', '/shop_view?idx=592');
    w.fetch = async () => { throw new Error('Offline'); };
    w.eval(read('src/pages/product-colors.js'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    await pause(60);
    assert.equal(d.querySelector('label').dataset.gngrColorLink, 'none');
    assert(!d.querySelector('a').hasAttribute('data-additional-prod-idx'));
    dom.window.close();
    passed('failed sold-out lookup does not invent product links');
  }
  {
    const { w, d, dom } = fixture('<div id="prod_detail"><div id="prod_goods_form"><magnet-shell><fo-prod-detail-freebie></fo-prod-detail-freebie></magnet-shell><div id="options">Options</div><div class="buy_btns pc">Buy</div></div></div>');
    const host = d.querySelector('fo-prod-detail-freebie');
    const shadow = host.attachShadow({ mode: 'open' });
    w.eval(read('src/pages/product-benefits.js'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    await pause(60);
    assert(!d.querySelector('.gngr-freebie-position'));
    const card = d.createElement('div');
    card.setAttribute('data-promotion-name', 'Tea');
    card.innerHTML = '<span>1개 이상 구매 시</span> 사은품<div><img alt="사은품 이미지"><p>Ginger Tea</p></div>';
    shadow.append(card);
    let clicks = 0;
    card.addEventListener('click', () => clicks++);
    await pause(60);
    assert.equal(d.querySelector('.buy_btns.pc').nextElementSibling, host.parentElement);
    assert(host.parentElement.classList.contains('gngr-freebie-position'));
    assert.equal(shadow.querySelectorAll('#gngr-freebie-style').length, 1);
    postcss.parse(shadow.querySelector('style').textContent);
    card.click();
    assert.equal(clicks, 1);
    shadow.querySelector('style').remove();
    await pause(60);
    assert.equal(shadow.querySelectorAll('#gngr-freebie-style').length, 1);
    card.remove();
    await pause(60);
    assert(!d.querySelector('.gngr-freebie-position'));
    dom.window.close();
    passed('freebie moves below purchase buttons, keeps events and shadow styling after rerenders, leaves no spacing without gifts');
  }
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
    dom.window.document.querySelector('[data-copy="menu"]').click();
    await pause(0);
    assert(copied.includes('assets/menu.css'));
    assert(!copied.includes('loader.js')); 
    assert(copied.startsWith('<link rel="stylesheet"'));
    assert(copied.includes('assets/menu.js'));
    assert(dom.window.document.querySelector('#copied-menu').textContent.includes('복사했습니다'));
    dom.window.close();
    passed('connection guide copies a direct stylesheet URL without the deferred loader');
  }

  const accordion = `<div class="accordion"><div class="accordion-title" id="outside">Other widget</div><div></div></div>
    <div id="prod_detail"><form id="prod_goods_form"><div class="goods_summary"><div class="fr-view"><div class="accordion accordion-gg" id="accordion">
    <div class="accordion-wrap"><div class="accordion-title" id="first">First</div><div class="accordion-body"></div></div>
    <div class="accordion-wrap"><div class="accordion-title" id="second">Second</div><div class="accordion-body"></div></div>
    </div></div></div><div class="buy_btns pc" id="buy-buttons">Buy</div><div id="pay-container"><div class="_social_pc_position"><div id="naverPayWrap"><a class="npay_btn_pay">Pay</a></div></div></div></form><div class="detail_detail_wrap"><div id="prod_detail_body"></div></div></div>`;
  {
    assert(!generated('product', 'js').includes('window.__gngrProductAccordion'));
    assert(!generated('product', 'js').includes('window.__gngrDetailAccordionPosition'));
    const { w, d, dom } = fixture(accordion);
    // 캐시된 구 상세 코드의 공통 상세 이동 초기화가 먼저 실행된 상황.
    w.__gngrDetailAccordionPosition = true;
    w.eval(generated('product-accordion', 'js'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    await pause(60);
    assert(d.querySelector('#pay-container + .gngr-detail-accordion #accordion'));
    d.getElementById('first').click();
    assert(d.getElementById('first').classList.contains('active'));
    assert(!w.__gngrProductDetailFull);
    assert(!w.__gngrColorNavigationV2);
    assert(!w.__gngrProductBenefits);
    dom.window.close();
    passed('standalone accordion works despite legacy initialization flags and does not load layout, colors or benefits');
  }
  {
    const { w, d, dom } = fixture(accordion);
    d.getElementById('prod_detail_body').append(d.getElementById('accordion'));
    w.eval(generated('product-accordion', 'js'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    await pause(60);
    assert(d.querySelector('#prod_detail_body #accordion'));
    assert(!d.querySelector('.gngr-detail-accordion'));
    dom.window.close();
    passed('common detail accordion is never relocated when the product summary has no accordion');
  }
  {
    const { w, d, dom } = fixture(accordion);
    d.getElementById('buy-buttons').remove();
    d.getElementById('pay-container').remove();
    const nativeTimeout = w.setTimeout.bind(w);
    let recover;
    w.setTimeout = (callback, delay, ...args) => {
      if (delay === 8000) { recover = callback; return 0; }
      return nativeTimeout(callback, delay, ...args);
    };
    w.eval(generated('product-accordion', 'js'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    await pause(60);
    assert(!d.querySelector('.gngr-detail-accordion'));
    assert.equal(typeof recover, 'function');
    recover();
    assert(d.documentElement.classList.contains('gngr-accordion-original-visible'));
    assert(d.querySelector('.goods_summary #accordion'));
    dom.window.close();
    passed('missing payment and buy area eventually reveals the original accordion instead of hiding it permanently');
  }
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
      'gngr-detail-accordion fr-view is-positioned',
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
    const { w, d, media, dom } = fixture(accordion);
    const common = d.querySelector('.goods_summary .fr-view');
    common.insertAdjacentHTML('afterbegin', '<p id="detail-before">Before</p>');
    common.insertAdjacentHTML('beforeend', '<p id="detail-after">After</p>');
    w.eval(read('src/pages/product-position.js'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    await pause(60);
    assert(d.querySelector('#pay-container + .gngr-detail-accordion #accordion'));
    assert.equal(common.textContent, 'BeforeAfter');
    media.matches = false;
    media.dispatchEvent(new w.Event('change'));
    await pause(60);
    assert.equal(d.getElementById('accordion').previousElementSibling.id, 'detail-before');
    assert.equal(d.getElementById('accordion').nextElementSibling.id, 'detail-after');
    media.matches = true;
    media.dispatchEvent(new w.Event('change'));
    await pause(60);
    assert.equal(d.querySelectorAll('.gngr-detail-accordion #accordion').length, 1);
    dom.window.close();
    passed('summary accordion moves below payment and restores between original siblings on mobile');
  }
  {
    const { w, d, dom } = fixture(
      accordion.replace('class="_social_pc_position"', 'class="_social_pc_position" style="display: none;"'),
    );
    w.eval(read('src/pages/product-position.js'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    await pause(60);
    assert(d.querySelector('#buy-buttons + .gngr-detail-accordion #accordion'));
    d.querySelector('._social_pc_position').style.display = '';
    await pause(60);
    assert(d.querySelector('#pay-container + .gngr-detail-accordion #accordion'));
    assert.equal(d.querySelectorAll('.gngr-detail-accordion').length, 1);
    dom.window.close();
    passed('hidden payment area falls back to PC buttons and late payment display relocates without duplicates');
  }
  {
    const { w, d, dom } = fixture(accordion);
    d.getElementById('pay-container').remove();
    d.getElementById('prod_detail_body').innerHTML = '<div class="accordion accordion-gg" id="common-accordion"></div>';
    d.getElementById('prod_detail').insertAdjacentHTML('afterbegin', '<div class="detail_detail_wrap_mobile"><div id="prod_detail_body"><div class="accordion accordion-gg" id="mobile-accordion"></div></div></div>');
    w.eval(read('src/pages/product-position.js'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    await pause(60);
    assert(d.querySelector('#buy-buttons + .gngr-detail-accordion #accordion'));
    assert(d.querySelector('.detail_detail_wrap #common-accordion'));
    assert(d.querySelector('.detail_detail_wrap_mobile #mobile-accordion'));
    dom.window.close();
    passed('absent payment uses sold-out buttons; common and mobile accordions remain untouched');
  }
  {
    const { w, d, dom } = fixture(accordion);
    const shell = d.createElement('magnet-shell');
    const host = d.createElement('fo-prod-detail-freebie');
    shell.append(host);
    d.getElementById('prod_goods_form').prepend(shell);
    const shadow = host.attachShadow({mode: 'open'});
    shadow.innerHTML = '<div data-promotion-name="Tea"><img alt="Gift"><p>Tea</p></div>';
    w.eval(read('src/pages/product-position.js'));
    w.eval(read('src/pages/product-benefits.js'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    await pause(100);
    assert.equal(d.getElementById('pay-container').nextElementSibling, shell);
    assert(shell.nextElementSibling.classList.contains('gngr-detail-accordion'));
    d.querySelector('._social_pc_position').style.display = 'none';
    await pause(100);
    assert.equal(d.getElementById('buy-buttons').nextElementSibling, shell);
    assert(shell.nextElementSibling.classList.contains('gngr-detail-accordion'));
    const parent = shell.parentElement;
    let moves = 0;
    const observer = new w.MutationObserver(records => { moves += records.filter(r => r.type === 'childList').length; });
    observer.observe(parent, { childList: true });
    await pause(100);
    assert.equal(moves, 0);
    observer.disconnect();
    dom.window.close();
    passed('payment or sold-out buttons precede freebie then accordion; modules settle without repeated moves');
  }
  {
    const { w, d, dom } = fixture(
      '<div id="prod_detail"><div class="iewb-744"></div><section id="s2026111807905a64c1a5d"></section></div>',
    );
    w.GNGR_PRODUCT_SECTIONS = { recommendation: 's2026111807905a64c1a5d' };
    w.eval(
      generated('product', 'js').split(
        '/* ================================================\n   1. 상품 상세 아코디언',
      )[0],
    );
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    await pause(80);
    const review = d.querySelector('.iewb-744');
    assert.equal(review.previousElementSibling.id, 's2026111807905a64c1a5d');
    assert(review.previousElementSibling.classList.contains('gngr-product-recommendation'));
    assert(!d.documentElement.classList.contains('gngr-order-pending'));
    w.dispatchEvent(new w.Event('resize'));
    await pause(40);
    assert(!d.documentElement.classList.contains('gngr-order-pending'));
    dom.window.close();
    passed('recommendation precedes photo review; resize does not hide the review again');
  }
  {
    const { w, d, dom } = fixture('<div id="prod_detail"><div class="iewb-744"></div></div>');
    w.GNGR_PRODUCT_SECTIONS = { recommendation: 's2026111807905a64c1a5d' };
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
    assert(!generated('product', 'js').includes('s2026111807905a64c1a5d'));
    assert(!generated('product', 'css').includes('s2026111807905a64c1a5d'));
    for (const id of ['s202612090000000000001', '#s202612090000000000002', undefined]) {
      const { w, d, dom } = fixture('<section id="old-site-section"></section><section id="s202612090000000000001"></section><section id="s202612090000000000002"></section><div id="prod_detail"><div class="iewb-744"></div></div>');
      if (id) w.GNGR_PRODUCT_SECTIONS = { recommendation: id };
      w.eval(generated('product', 'js'));
      d.dispatchEvent(new w.Event('DOMContentLoaded'));
      await pause(60);
      const selected = id && d.getElementById(id.replace(/^#/, ''));
      if (selected) {
        assert.equal(d.querySelector('.iewb-744').previousElementSibling, selected);
        assert(selected.classList.contains('gngr-product-recommendation'));
        assert.equal(d.querySelectorAll('.gngr-product-recommendation').length, 1);
      } else {
        assert.equal(d.querySelectorAll('.gngr-product-recommendation').length, 0);
      }
      assert(!d.getElementById('old-site-section').classList.contains('gngr-product-recommendation'));
      assert(!d.documentElement.classList.contains('gngr-order-pending'));
      dom.window.close();
    }
    passed('shared recommendation code has no fixed section ID, uses each site setting with optional # and leaves unrelated sections and reviews intact when unset');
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
    const tags = ['account', 'menu', 'common', 'common', 'account']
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
    assert.deepEqual(links, ['common', 'menu', 'account']);
    assert.equal(calls.common, 1);
    assert.equal(calls.account, 1);
    assert.equal(calls.board, undefined);
    assert.equal(calls.menu, 1);
    assert.equal(fetches, 0);
    assert.equal(errors.length, 0);
    dom.window.close();
    passed(
      'loader avoids manifest requests, deduplicates modules, and preserves CSS order',
    );
  }
  {
    const { w, d, dom } = fixture('<div class="gngr-repair-table-wrap"><table class="gngr-repair-table"><tbody><tr><td>수리 항목</td></tr></tbody></table></div>', false);
    const wrap = d.querySelector('.gngr-repair-table-wrap');
    let contentWidth = 500;
    Object.defineProperty(wrap, 'clientWidth', { get: () => 200 });
    Object.defineProperty(wrap, 'scrollWidth', { get: () => contentWidth });
    w.eval(generated('common', 'js'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    const track = d.querySelector('.gngr-table-scrollbar');
    assert(track && !track.hidden);
    assert.equal(track.style.getPropertyValue('--gngr-scrollbar-width'), '80px');
    assert.equal(track.style.getPropertyValue('--gngr-scrollbar-left'), '0px');
    wrap.scrollLeft = 300;
    wrap.dispatchEvent(new w.Event('scroll'));
    await pause(40);
    assert.equal(track.style.getPropertyValue('--gngr-scrollbar-left'), '120px');
    contentWidth = 180;
    w.dispatchEvent(new w.Event('resize'));
    await pause(40);
    assert(track.hidden, 'indicator hides when there is no overflow');
    contentWidth = 500;
    w.dispatchEvent(new w.Event('resize'));
    await pause(40);
    assert(!track.hidden, 'indicator returns after layout changes');
    w.eval(generated('common', 'js'));
    assert.equal(d.querySelectorAll('.gngr-table-scrollbar').length, 1);
    dom.window.close();
    passed('guide table indicator follows native scrolling, handles resize and avoids duplicates');
  }
  {
    const { w, d, dom } = fixture('<div class="widget board" id="cards"><div class="card-thumbnail-wrap" style="background-image:url(first.jpg)"></div></div><div class="widget board" id="faq"><div class="acd_collapse"><div class="board_contents"></div></div></div>');
    const NativeObserver = w.MutationObserver;
    const observed = [];
    w.MutationObserver = class extends NativeObserver {
      observe(target, options) {
        observed.push(target);
        return super.observe(target, options);
      }
    };
    w.eval(generated('common', 'js'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    assert.equal(d.querySelectorAll('#cards .board-zoom-image').length, 1);
    assert(observed.includes(d.querySelector('#cards')));
    assert(!observed.includes(d.body), 'unrelated page changes are not observed');
    assert(!observed.includes(d.querySelector('#faq')), 'accordion content does not trigger thumbnail scans');
    const next = d.createElement('div');
    next.className = 'card-thumbnail-wrap';
    next.style.backgroundImage = 'url(second.jpg)';
    d.querySelector('#cards').append(next);
    await pause(60);
    assert(next.querySelector('.board-zoom-image'), 'new list thumbnails still initialize');
    assert.equal(d.querySelectorAll('#cards .board-zoom-image').length, 2);
    dom.window.close();
    passed('thumbnail updates stay inside non-accordion boards and support newly loaded cards');
  }
  {
    const targets = JSON.parse(read('config/kr.json')).targets;
    const { w, d, dom, media } = fixture(`<section id="${targets.aboutFlagship.id}" doz_type="section"><div doz_type="row"><div doz_type="grid"><div doz_type="widget" id="gallery"><div data-widget-type="gallery2"></div></div></div><div doz_type="grid"><div doz_type="widget"><div data-widget-type="text" class="widget_text_wrap"><p class="about-14 gngr-about-description">설명글</p></div></div><div doz_type="widget" id="last-content"><div data-widget-type="button">예약하기</div></div><div doz_type="widget"><div data-widget-type="padding"></div></div></div></div></section>`);
    const gallery = d.querySelector('#gallery');
    gallery.getBoundingClientRect = () => ({ top: 100, bottom: 200, width: 300, height: 100 });
    let contentBottom = 360;
    d.querySelector('#last-content').getBoundingClientRect = () => ({ top: 300, bottom: contentBottom, width: 300, height: contentBottom - 300 });
    w.eval(generated('about', 'js'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    await pause(60);
    assert(gallery.classList.contains('gngr-about-gallery'));
    assert.equal(gallery.style.getPropertyValue('--gngr-about-gallery-height'), '260px');
    contentBottom = 470;
    w.dispatchEvent(new w.Event('resize'));
    await pause(60);
    assert.equal(gallery.style.getPropertyValue('--gngr-about-gallery-height'), '370px');
    media.matches = false;
    media.dispatchEvent(new w.Event('change'));
    await pause(40);
    assert(!gallery.classList.contains('gngr-about-gallery'));
    assert.equal(gallery.style.getPropertyValue('--gngr-about-gallery-height'), '');
    media.matches = true;
    media.dispatchEvent(new w.Event('change'));
    await pause(40);
    assert.equal(gallery.style.getPropertyValue('--gngr-about-gallery-height'), '370px');
    assert(!d.querySelector('.gngr-about-intro'));
    w.__gngrAboutLayout.cleanup();
    dom.window.close();
    passed('about gallery follows right-side content height across resize and mobile transitions');
  }
  {
    for (const desktop of [true, false]) {
      const { w, d, dom } = fixture(`<a class="btn profile" href="#profile">
        <div class="member-info">이름 <span class="badge member-group-badge">일반 회원</span>
        <div class="email-info">test@example.com</div></div></a>
        <a class="btn profile"><div class="member-info">기존님<span class="badge">회원</span></div></a>
        <div class="mypage"><div class="member-info">마이페이지님</div></div>`, desktop);
      let clicks = 0;
      const profile = d.querySelector('a.profile');
      profile.addEventListener('click', (event) => { event.preventDefault(); clicks++; });
      w.eval(read('src/common.js'));
      d.dispatchEvent(new w.Event('DOMContentLoaded'));
      d.dispatchEvent(new w.Event('DOMContentLoaded'));
      assert.equal(d.querySelectorAll('.gngr-profile-name').length, 1);
      assert.equal(d.querySelector('.gngr-profile-name').textContent, '이름');
      assert.equal(d.querySelector('.member-group-badge').textContent, '일반 회원');
      assert.equal(d.querySelector('.email-info').textContent, 'test@example.com');
      assert.equal(d.querySelector('.mypage .member-info').textContent, '마이페이지님');
      profile.click();
      assert.equal(clicks, 1);
      dom.window.close();
    }
    passed('profile name suffix preserves membership, email and clicks without duplicating existing honorifics');
  }
  {
    const { w, d, dom } = fixture(`<div data-widget-type="shopping"><div class="shop-item" id="stock-card">
      <a class="shop-item-thumb" href="/shop/?idx=1"><img src="first.jpg"><img class="hover_img" src="second.jpg"></a>
      <div class="item-detail"><a href="/shop/?idx=1"><div class="color_tools">Colors</div>
        <div class="item-pay"><h2>Product</h2><div class="item-pay-detail">Price</div>
          <div class="ns-icon" id="stock-badges"><span class="prod_icon sold_out">品切れ</span>
            <span class="prod_icon timesale" style="display:none">Time sale</span></div>
        </div></a></div></div></div>
      <div data-widget-type="shop_showcase" id="showcase"><div class="shop-item"><div class="item-thumbs"><a href="/shop/?idx=2"><img src="third.jpg"></a></div><div class="item-detail">
        <a href="/shop/?idx=2"><div class="item-pay"><h2>Other</h2><div class="ns-icon"><span class="prod_icon new">New</span></div></div></a>
      </div></div></div>
      <div id="prod_goods_form"><div class="item-pay"><div class="ns-icon" id="detail-badges"><span class="prod_icon">Detail</span></div></div></div>`);
    const badgeGroup = d.querySelector('#stock-badges');
    const cardLink = d.querySelector('#stock-card .item-detail > a');
    const colors = cardLink.querySelector('.color_tools');
    const thumb = d.querySelector('#stock-card .shop-item-thumb');
    let clicks = 0;
    thumb.addEventListener('click', event => { event.preventDefault(); clicks++; });
    let badgeClicks = 0;
    badgeGroup.addEventListener('click', event => { event.preventDefault(); badgeClicks++; });
    const outsideParent = d.querySelector('#detail-badges').parentElement;
    w.eval(read('src/common.js'));
    w.eval(read('src/common.js'));
    d.dispatchEvent(new w.Event('DOMContentLoaded'));
    assert.equal(badgeGroup.parentElement, thumb);
    assert.equal(d.querySelectorAll('#stock-card .gngr-product-badges').length, 1);
    assert.equal(cardLink.querySelector('.ns-icon'), null);
    assert.equal(colors.parentElement, cardLink);
    assert.equal(cardLink.querySelector('h2').textContent, 'Product');
    assert.equal(d.querySelector('#showcase .gngr-product-badges').parentElement.className, 'item-thumbs');
    assert.equal(d.querySelector('#detail-badges').parentElement, outsideParent);
    assert.equal(badgeGroup.querySelector('.timesale').style.display, 'none');
    assert.equal(badgeGroup.querySelector('.sold_out').textContent, '品切れ');
    badgeGroup.click();
    thumb.click();
    assert.equal(badgeClicks, 1);
    assert.equal(clicks, 2);
    assert.equal(thumb.getAttribute('href'), '/shop/?idx=1');
    assert.equal(thumb.querySelectorAll('img').length, 2);
    const refreshed = d.createElement('div');
    refreshed.className = 'ns-icon';
    refreshed.innerHTML = '<span class="prod_icon sale">セール</span>';
    cardLink.querySelector('.item-pay').append(refreshed);
    await pause(60);
    assert.equal(refreshed.parentElement, thumb);
    assert.equal(badgeGroup.isConnected, false);
    assert.equal(d.querySelectorAll('#stock-card .gngr-product-badges').length, 1);
    assert.equal(refreshed.textContent, 'セール');
    d.querySelector('#showcase').insertAdjacentHTML('beforeend', `<div class="shop-item"><div class="item-thumbs"><a href="/shop/?idx=3"><img></a></div><div class="item-detail"><a href="/shop/?idx=3">
      <div class="item-pay"><div class="ns-icon"><span class="prod_icon new">New</span></div></div></a></div></div>`);
    await pause(60);
    assert.equal(d.querySelector('#showcase .shop-item:last-child .item-thumbs > .gngr-product-badges .prod_icon').textContent, 'New');
    thumb.insertAdjacentHTML('beforeend', '<div class="item-overlay"><div class="item-pay"><div class="ns-icon" id="native-thumbnail-badges"><span class="prod_icon sold_out">Sold out</span></div></div></div>');
    const nativeBadges = d.querySelector('#native-thumbnail-badges');
    refreshed.remove();
    await pause(80);
    assert.equal(nativeBadges.parentElement, thumb);
    assert.equal(d.querySelectorAll('#stock-card .gngr-product-badges').length, 1);
    assert.equal(thumb.getAttribute('href'), '/shop/?idx=1');
    dom.window.close();
    passed('native widget badges move to thumbnails, preserve links/events/translations/hidden state, replace refreshed badges without duplication and support newly loaded cards');
  }
  console.log(`${checks} checks passed.`);
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
