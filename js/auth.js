
async function login(username, password) {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Неверный логин или пароль');
  }

  const data = await res.json();
  tokens.set(data.accessToken, data.refreshToken);
  return data.user;
}

async function register(payload) {
  const res = await fetch(`${API_BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Ошибка регистрации');
  }

  const data = await res.json();
  tokens.set(data.accessToken, data.refreshToken);
  return data.user;
}

function logout() {
  const refresh = tokens.getRefresh();
  if (refresh) {
    fetch(`${API_BASE}/api/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: refresh }),
    }).catch(() => {});
  }
  tokens.clear();
  window.location.href = 'index.html';
}

function requireAuth() {
  if (!tokens.has()) {
    window.location.href = 'login.html';
  }
}