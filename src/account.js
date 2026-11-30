/* ================================================
   1. 로그인·회원가입 페이지 동작
================================================ */
(() => {
  if (window.__gngrAccountPages) return;
  window.__gngrAccountPages = true;

  /*
   * SNS 버튼의 실제 세로 규격을
   * 다른 버튼에 복사
   */
  function syncButtonSize(source, targets) {
    if (!source || !targets.length) return;

    const properties = [
      'height',
      'min-height',
      'padding-top',
      'padding-bottom',
      'line-height',
    ];

    function apply() {
      if (!source.isConnected) return;

      const sourceStyle = getComputedStyle(source);

      targets.forEach((target) => {
        if (!target) return;

        properties.forEach((property) => {
          const value = sourceStyle.getPropertyValue(property);

          if (value) {
            target.style.setProperty(property, value, 'important');
          }
        });
      });
    }

    apply();
    requestAnimationFrame(apply);

    window.addEventListener('resize', apply, { passive: true });

    if ('ResizeObserver' in window) {
      new ResizeObserver(apply).observe(source);
    }
  }

  /*
   * 늦게 생성되는 아임웹 위젯 대응
   */
  function retry(task, onFail) {
    if (task()) return;

    let count = 0;

    const timer = setInterval(() => {
      count += 1;

      if (task()) {
        clearInterval(timer);
        return;
      }

      if (count >= 40) {
        clearInterval(timer);
        onFail?.();
      }
    }, 250);
  }

  /* ================================================
   2. 로그인 페이지
================================================ */

  function setupLoginPage() {
    const widget = document.querySelector('.widget.login');

    if (!widget) return false;

    if (widget.dataset.gngrCustom === '1') {
      document.body.classList.remove('gngr-login-fallback');

      document.body.classList.add('gngr-login-custom');

      return true;
    }

    const form = widget.querySelector('form');

    const loginButton = form?.querySelector('.btn-primary');

    const sns = widget.querySelector('.sns_login_form');

    const snsButton = sns?.querySelector('.btn, a, button');

    const oldLinks = widget.querySelector('.over_h');

    const signup = oldLinks?.querySelector('a.float_l');

    const finder = oldLinks?.querySelector('a.float_r');

    const guest = widget.querySelector('a.non_btn');

    if (
      !form ||
      !loginButton ||
      !sns ||
      !snsButton ||
      !oldLinks ||
      !signup ||
      !finder ||
      !guest
    ) {
      return false;
    }

    /* 제목 */
    const title = document.createElement('h1');

    title.className = 'gngr-login-title';

    title.textContent = '{{text.loginTitle}}';
    widget.prepend(title);

    /* 찾기·비회원 주문조회 */
    const links = document.createElement('div');

    links.className = 'gngr-login-links';

    finder.className = 'gngr-find-link';

    finder.textContent = '{{text.findAccount}}';

    guest.className = 'gngr-guest-link';

    guest.textContent = '{{text.guestOrders}}';

    links.append(finder, guest);
    form.after(links);

    /* SNS는 내부를 건드리지 않고 이동 */
    links.after(sns);

    /* 회원가입 */
    const signupWrap = document.createElement('div');

    signupWrap.className = 'gngr-signup-wrap';

    signup.className = 'gngr-signup-button';

    signup.textContent = '{{text.signup}}';

    signupWrap.appendChild(signup);
    sns.after(signupWrap);

    oldLinks.remove();

    /* 비회원 링크가 있던 빈 문단 제거 */
    const emptyParagraph = widget.querySelector('p.txt_c.mb20');

    if (emptyParagraph && !emptyParagraph.textContent.trim()) {
      emptyParagraph.remove();
    }

    syncButtonSize(snsButton, [loginButton, signup]);

    widget.dataset.gngrCustom = '1';

    document.body.classList.remove('gngr-login-fallback');

    document.body.classList.add('gngr-login-custom');

    return true;
  }

  /* ================================================
   3. 가입 방식 선택 페이지
================================================ */

  function setupJoinChoicePage() {
    const root = document.querySelector('[data-widget-type="site_join_type_choice"]');

    if (!root) return false;

    if (root.dataset.gngrCustom === '1') {
      return true;
    }

    const snsButton = root.querySelector('.sns_login_form .btn');

    const localButton = root.querySelector('a.holder');

    if (!snsButton || !localButton) {
      return false;
    }

    syncButtonSize(snsButton, [localButton]);

    root.dataset.gngrCustom = '1';
    return true;
  }

  function start() {
    /* 로그인 */
    if (document.body.classList.contains('login'))
      document.body.classList.add('gngr-account-loading');
    if (/^\/login\/?$/.test(location.pathname)) {
      const fallbackTimer = setTimeout(() => {
        if (!document.body.classList.contains('gngr-login-custom')) {
          document.body.classList.add('gngr-login-fallback');
        }
      }, 5000);

      retry(
        () => {
          const result = setupLoginPage();

          if (result) {
            clearTimeout(fallbackTimer);
          }

          return result;
        },
        () => {
          document.body.classList.add('gngr-login-fallback');
        },
      );
    }

    /* 가입 방식 선택 */
    if (document.body.classList.contains('site_join_type_choice')) {
      retry(setupJoinChoicePage);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
