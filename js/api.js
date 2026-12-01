const API_BASE = 'http://localhost:5105';

// Ключи в localStorage
const TOKEN_KEY = 'access_token';
const REFRESH_KEY = 'refresh_token';


// ===== Работа с токенами =====
const tokens = {
  getAccess: () => localStorage.getItem(TOKEN_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  set(access, refresh) {
    localStorage.setItem(TOKEN_KEY, access);
    localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
  has: () => !!localStorage.getItem(TOKEN_KEY),
};


// ===== Базовый fetch =====
async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const access = tokens.getAccess();
  if (access) headers['Authorization'] = `Bearer ${access}`;

  const response = await fetch(url, { ...options, headers });

  // 401 — пробуем refresh
  if (response.status === 401 && tokens.getRefresh()) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      // Повторяем запрос с новым access
      headers['Authorization'] = `Bearer ${tokens.getAccess()}`;
      return fetch(url, { ...options, headers });
    } else {
      // Refresh не сработал — разлогин
      tokens.clear();
      window.location.href = 'login.html';
      throw new Error('Сессия истекла');
    }
  }

  return response;
}

// ===== Refresh =====
let refreshPromise = null;

async function tryRefresh() {
  // Если уже идёт refresh — ждём его (защита от параллельных)
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: tokens.getRefresh() }),
      });
      if (!res.ok) return false;

      const data = await res.json();
      tokens.set(data.accessToken, data.refreshToken);
      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

// ===== Хелперы =====
async function get(path) {
  return request(path);
}

async function post(path, body) {
  return request(path, { method: 'POST', body: JSON.stringify(body) });
}

async function put(path, body) {
  return request(path, { method: 'PUT', body: JSON.stringify(body) });
}

async function patch(path, body) {
  return request(path, { method: 'PATCH', body: body ? JSON.stringify(body) : undefined });
}

async function del(path) {
  return request(path, { method: 'DELETE' });
}

// ===== Парсинг ответа =====
async function parseResponse(response) {
  if (response.status === 204) return null;
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

// ===== Уведомления =====
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'slideIn 0.3s ease-out reverse';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}