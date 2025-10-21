(function () {
  const form = document.getElementById('register-form');
  const errEl = document.getElementById('reg-error');

  const params = new URLSearchParams(location.search);
  const returnUrl = params.get('returnUrl') || '/#order';

  function showError(msg) {
    if (errEl) { errEl.textContent = msg; errEl.hidden = false; }
    else console.warn(msg);
  }

  async function serverRegister(username, password) {
    try {
      const res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const body = await res.json().catch(()=>({}));
      return { ok: res.ok, status: res.status, body };
    } catch (e) {
      return { ok: false, error: e };
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const u = params.get('u');
    if (u) document.getElementById('reg-username').value = decodeURIComponent(u);
  });

  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (errEl) errEl.hidden = true;

    const username = form.username.value.trim();
    const password = form.password.value;
    const password2 = form.password2.value;
    if (!username || !password) { showError('Please fill all fields.'); return; }
    if (password !== password2) { showError('Passwords do not match.'); return; }

    // try server register
    const res = await serverRegister(username, password);
    if (!res.ok) {
      if (res.status === 409) { showError('Username already exists.'); return; }
      showError('Registration failed. Try again later.');
      return;
    }

    // server returned token
    const token = res.body.token || res.body?.token;
    if (token) {
      localStorage.setItem('bk_auth_token', token);
      localStorage.setItem('bk_user', username);
      // also keep a local users list to support fallback login in absence of server
      const usersJson = localStorage.getItem('bk_users');
      const users = usersJson ? JSON.parse(usersJson) : [];
      if (!users.find(u => u.username === username)) {
        users.push({ username, password });
        localStorage.setItem('bk_users', JSON.stringify(users));
      }
      location.href = returnUrl;
      return;
    }

    showError('Registration succeeded but token missing.');
  });
})();