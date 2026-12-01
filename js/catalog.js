async function loadProducts() {
  const container = document.getElementById('products');
  try {
    const res = await get('/api/products');
    const products = await parseResponse(res);

    if (!products || products.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="grid-column: 1/-1">
          <h3>Пока нет товаров</h3>
          <p>Загляните позже</p>
        </div>`;
      return;
    }

    container.innerHTML = products.map(p => `
      <div class="product-card">
        <img class="product-image" 
             src="${p.imageUrl || 'https://placehold.co/400x300?text=No+Image'}" 
             alt="${p.name}"
             onerror="this.src='https://placehold.co/400x300?text=No+Image'">
        <div class="product-body">
          <div class="product-category">${p.categoryName}</div>
          <div class="product-name">${p.name}</div>
          <div class="product-price">${formatPrice(p.price)}</div>
          <div class="product-stock">
            ${p.stock > 0 ? `В наличии: ${p.stock}` : 'Нет в наличии'}
          </div>
          <button class="btn btn-primary" ${p.stock === 0 ? 'disabled' : ''} onclick="buyProduct(${p.id})">
            🛒 Купить
          </button>
        </div>
      </div>
    `).join('');
  } catch (err) {
    container.innerHTML = `<div class="empty-state"><h3>Ошибка загрузки</h3><p>${err.message}</p></div>`;
  }
}

function formatPrice(price) {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(price);
}

async function buyProduct(productId) {
  if (!tokens.has()) {
    showToast('Войдите, чтобы купить', 'info');
    setTimeout(() => window.location.href = 'login.html', 1000);
    return;
  }

  try {
    const res = await post('/api/orders', {
      items: [{ productId, quantity: 1 }],
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      showToast(err.error || 'Ошибка при заказе', 'error');
      return;
    }

    showToast('Товар добавлен в заказ!', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ===== Навигация =====
function updateNav() {
  const hasToken = tokens.has();
  document.getElementById('login-link').style.display = hasToken ? 'none' : '';
  document.getElementById('logout-link').style.display = hasToken ? '' : 'none';
  document.getElementById('orders-link').style.display = hasToken ? '' : 'none';
}

document.getElementById('logout-link')?.addEventListener('click', (e) => {
  e.preventDefault();
  logout();
});

updateNav();
loadProducts();