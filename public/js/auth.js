// Simple auth helper for demo: tries server /api/login then falls back to client-side demo check.
// On success stores authToken in localStorage and redirects to returnUrl (or /).
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('login-form');
  const errEl = document.getElementById('auth-error');
  const params = new URLSearchParams(location.search);
  const returnUrl = params.get('returnUrl') || '/';

  function showError(msg) {
    if (errEl) { errEl.textContent = msg; errEl.hidden = false; }
    else console.warn(msg);
  }

  async function serverLogin(username, password) {
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      if (!res.ok) return { ok: false, status: res.status, body: await res.json().catch(()=>({})) };
      const data = await res.json();
      return { ok: true, data };
    } catch (e) {
      return { ok: false, error: e };
    }
  }

  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (errEl) errEl.hidden = true;

    const username = form.username.value.trim();
    const password = form.password.value;
    if (!username || !password) { showError('Enter username and password.'); return; }

    const result = await serverLogin(username, password);
    if (!result.ok) {
      // If server failed, fallback to localStorage users (if present)
      const usersJson = localStorage.getItem('bk_users');
      const users = usersJson ? JSON.parse(usersJson) : [];
      const found = users.find(u => u.username === username && u.password === password);
      if (found) {
        const token = 'local-demo-' + Date.now();
        localStorage.setItem('bk_auth_token', token);
        localStorage.setItem('bk_user', username);
        location.href = returnUrl;
        return;
      }
      // show server error / redirect to register
      if (result.status === 401) {
        showError('Invalid credentials.');
        return;
      }
      showError('Login failed. Redirecting to register...');
      setTimeout(() => { location.href = '/register.html?returnUrl=' + encodeURIComponent(returnUrl) + '&u=' + encodeURIComponent(username); }, 900);
      return;
    }

    // success: store token and redirect back
    const token = result.data.token || result.data?.token;
    if (token) {
      localStorage.setItem('bk_auth_token', token);
      localStorage.setItem('bk_user', username);
      location.href = returnUrl;
      return;
    }
    showError('Login response invalid.');
  });
});