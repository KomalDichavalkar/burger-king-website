// Guard order submission / checkout button: require login before allowing order.
// Include this script on pages with the order form (index or checkout).
(function () {
  document.addEventListener('DOMContentLoaded', () => {
    const checkoutBtn = document.querySelector('.checkout-btn');
    const orderForm = document.querySelector('.order-right form') || document.querySelector('form#order-form') || document.querySelector('form');

    function isLoggedIn() {
      return !!localStorage.getItem('bk_auth_token');
    }
    function getToken() {
      return localStorage.getItem('bk_auth_token');
    }
    function redirectToLogin() {
      const returnUrl = location.pathname + location.search + location.hash;
      location.href = '/login.html?returnUrl=' + encodeURIComponent(returnUrl);
    }

    // Ensure form submits include authToken hidden input
    if (orderForm) {
      orderForm.addEventListener('submit', function (e) {
        const token = getToken();
        if (!token) {
          e.preventDefault();
          redirectToLogin();
          return;
        }
        // inject or update hidden authToken input
        let input = orderForm.querySelector('input[name="authToken"]');
        if (!input) {
          input = document.createElement('input');
          input.type = 'hidden';
          input.name = 'authToken';
          orderForm.appendChild(input);
        }
        input.value = token;
        // allow normal submit to continue
      });
    }

    // If checkout is a button not in a form, guard click
    if (checkoutBtn) {
      checkoutBtn.addEventListener('click', (e) => {
        if (!isLoggedIn()) {
          e.preventDefault();
          redirectToLogin();
          return;
        }
        // if the checkout button triggers JS submission, ensure token is attached to payload
        // (applications with JS fetch should add Authorization header using this token)
      });
    }

    // If your app uses fetch to POST /order, handle 401 redirect response globally (optional small helper)
    const originalFetch = window.fetch;
    window.fetch = async function (input, init = {}) {
      const token = getToken();
      // only attach for same-origin /order or /api/order
      try {
        const url = (typeof input === 'string') ? input : input.url;
        if (token && url && (url.endsWith('/order') || url.endsWith('/api/order'))) {
          init.headers = init.headers || {};
          if (!init.headers['Authorization'] && !init.headers['authorization']) {
            init.headers['Authorization'] = 'Bearer ' + token;
          }
        }
        const res = await originalFetch(input, init);
        if (res.status === 401) {
          // try to parse redirect URL from JSON response
          try {
            const payload = await res.json();
            if (payload && payload.redirect) location.href = payload.redirect;
            else redirectToLogin();
          } catch {
            redirectToLogin();
          }
        }
        return res;
      } catch (err) {
        throw err;
      }
    };
  });
})();