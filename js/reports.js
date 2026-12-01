requireAuth();
// только админ
(function guard() {
  const token = tokens.getAccess();
  if (!token) return window.location.href = 'login.html';
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    const role = payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] || payload.role;
    if (role !== 'Admin') window.location.href = 'index.html';
  } catch { window.location.href = 'index.html'; }
})();

// Дефолт: последние 30 дней
(function setDefaults() {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - 30);

  document.getElementById('report-from').value = from.toISOString().slice(0, 10);
  document.getElementById('report-to').value = to.toISOString().slice(0, 10);
})();

async function buildReport() {
  const container = document.getElementById('report-result');
  const fromStr = document.getElementById('report-from').value;
  const toStr = document.getElementById('report-to').value;

  if (!fromStr || !toStr) {
    showToast('Укажите обе даты', 'error');
    return;
  }

  // to — конец дня (23:59:59), иначе не включит заказы за этот день
  const from = `${fromStr}T00:00:00Z`;
  const to = `${toStr}T23:59:59Z`;

  container.innerHTML = '<div class="spinner"></div>';

  try {
    const res = await get(`/api/reports/sales?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);

    if (res.status === 400) {
      const err = await res.json().catch(() => ({}));
      container.innerHTML = `<div class="empty-state"><h3>Ошибка</h3><p>${err.error || 'Неверный период'}</p></div>`;
      return;
    }
    if (!res.ok) throw new Error('Не удалось загрузить отчёт');

    const rows = await parseResponse(res);

    if (!rows || rows.length === 0) {
      container.innerHTML = `<div class="empty-state"><h3>Нет продаж</h3><p>За выбранный период продаж не было</p></div>`;
      return;
    }

    const totalItems = rows.reduce((s, r) => s + r.itemsSold, 0);
    const totalRevenue = rows.reduce((s, r) => s + r.revenue, 0);

    container.innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th>Категория</th>
            <th style="text-align:right">Продано, шт</th>
            <th style="text-align:right">Выручка</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => `
            <tr>
              <td>${r.categoryName}</td>
              <td style="text-align:right">${r.itemsSold}</td>
              <td style="text-align:right;font-weight:600;color:var(--primary)">${formatPrice(r.revenue)}</td>
            </tr>
          `).join('')}
        </tbody>
        <tfoot>
          <tr style="background:var(--primary-light);font-weight:700">
            <td>Итого</td>
            <td style="text-align:right">${totalItems}</td>
            <td style="text-align:right;color:var(--primary)">${formatPrice(totalRevenue)}</td>
          </tr>
        </tfoot>
      </table>`;
  } catch (err) {
    container.innerHTML = `<div class="empty-state"><h3>Ошибка</h3><p>${err.message}</p></div>`;
  }
}

function formatPrice(price) {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency', currency: 'RUB', maximumFractionDigits: 0,
  }).format(price);
}

document.getElementById('logout-link').addEventListener('click', (e) => {
  e.preventDefault();
  logout();
});

// Построить сразу при открытии
buildReport();