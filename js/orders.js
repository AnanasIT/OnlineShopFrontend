requireAuth();   // нет токена → редирект на login

const STATUS_LABELS = {
  Pending: 'В обработке',
  Paid: 'Оплачен',
  Shipped: 'Отправлен',
  Cancelled: 'Отменён',
};

async function loadOrders() {
  const container = document.getElementById('orders');
  try {
    const res = await get('/api/orders/my');
    if (!res.ok) throw new Error('Не удалось загрузить заказы');

    const orders = await parseResponse(res);

    if (!orders || orders.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <h3>Пока нет заказов</h3>
          <p>Перейдите в каталог и что-нибудь купите</p>
          <a href="index.html" class="btn btn-primary" style="margin-top:16px">В каталог</a>
        </div>`;
      return;
    }

    container.innerHTML = orders.map(order => `
      <div class="card order-card">
        <div class="order-header">
          <div>
            <div style="font-weight:600;font-size:16px">Заказ #${order.id}</div>
            <div style="color:var(--text-muted);font-size:13px">
              ${new Date(order.createdAt).toLocaleString('ru-RU')}
            </div>
          </div>
          <div style="text-align:right">
            <span class="order-status status-${order.status.toLowerCase()}">
              ${STATUS_LABELS[order.status] || order.status}
            </span>
            <div style="font-weight:700;font-size:18px;color:var(--primary);margin-top:4px">
              ${formatPrice(order.total)}
            </div>
          </div>
        </div>

        <div style="margin-bottom:16px">
          ${order.items.map(item => `
            <div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border)">
              <span>${item.productName} × ${item.quantity}</span>
              <span style="color:var(--text-muted)">${formatPrice(item.lineTotal)}</span>
            </div>
          `).join('')}
        </div>

        ${order.status === 'Pending' || order.status === 'Paid' ? `
          <button class="btn btn-danger btn-sm" onclick="cancelOrder(${order.id})">
            ❌ Отменить заказ
          </button>
        ` : ''}
      </div>
    `).join('');
  } catch (err) {
    container.innerHTML = `<div class="empty-state"><h3>Ошибка</h3><p>${err.message}</p></div>`;
  }
}

async function cancelOrder(orderId) {
  if (!confirm(`Отменить заказ #${orderId}?`)) return;

  try {
    const res = await patch(`/api/orders/${orderId}/cancel`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      showToast(err.error || 'Не удалось отменить', 'error');
      return;
    }
    showToast('Заказ отменён', 'success');
    loadOrders();
  } catch (err) {
    showToast(err.message, 'error');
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

// Показать ссылку «Админка», если роль Admin
(function showAdminLink() {
  const token = tokens.getAccess();
  if (!token) return;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    const role = payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] || payload.role;
    if (role === 'Admin') {
      document.getElementById('admin-link').style.display = '';
    }
  } catch {}
})();

loadOrders();