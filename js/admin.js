requireAuth();
(function guard() {
  const token = tokens.getAccess();
  if (!token) return window.location.href = 'login.html';
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    const role = payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] || payload.role;
    if (role !== 'Admin') window.location.href = 'index.html';
  } catch { window.location.href = 'index.html'; }
})();

// ===== Вкладки =====
function switchTab(name) {
  document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
  event.target.classList.add('active');
  document.getElementById('tab-categories').style.display = name === 'categories' ? '' : 'none';
  document.getElementById('tab-products').style.display = name === 'products' ? '' : 'none';
}

// ===== Модалки =====
function openModal(id) { document.getElementById(id).style.display = 'flex'; }
function closeModal(id) { document.getElementById(id).style.display = 'none'; }

// ===== Категории =====
let categoriesCache = [];

async function loadCategories() {
  const container = document.getElementById('categories-list');
  try {
    const res = await get('/api/categories');
    categoriesCache = await parseResponse(res);

    if (!categoriesCache || categoriesCache.length === 0) {
      container.innerHTML = `<div class="empty-state"><h3>Нет категорий</h3><p>Создайте первую</p></div>`;
      return;
    }

    container.innerHTML = `
      <table class="table">
        <thead>
          <tr><th>ID</th><th>Название</th><th>Slug</th><th>Родитель</th><th>Действия</th></tr>
        </thead>
        <tbody>
          ${categoriesCache.map(c => `
            <tr>
              <td>${c.id}</td>
              <td>${c.name}</td>
              <td><code>${c.slug}</code></td>
              <td>${c.parentId ? (categoriesCache.find(x => x.id === c.parentId)?.name || '—') : '—'}</td>
              <td>
                <button class="btn btn-secondary btn-sm" onclick="editCategory(${c.id})">✏️ Изменить</button>
                <button class="btn btn-danger btn-sm" onclick="deleteCategory(${c.id})">🗑️ Удалить</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>`;
  } catch (err) {
    container.innerHTML = `<div class="empty-state"><h3>Ошибка</h3><p>${err.message}</p></div>`;
  }
}

function openCategoryForm() {
  document.getElementById('category-modal-title').textContent = 'Новая категория';
  document.getElementById('category-form').reset();
  document.getElementById('category-id').value = '';

  const parentSelect = document.getElementById('category-parent');
  parentSelect.innerHTML = '<option value="">— нет —</option>' +
    categoriesCache.map(c => `<option value="${c.id}">${c.name}</option>`).join('');

  openModal('category-modal');
}

function editCategory(id) {
  const c = categoriesCache.find(x => x.id === id);
  if (!c) return;

  document.getElementById('category-modal-title').textContent = 'Изменить категорию';
  document.getElementById('category-id').value = c.id;
  document.getElementById('category-name').value = c.name;
  document.getElementById('category-slug').value = c.slug;

  const parentSelect = document.getElementById('category-parent');
  parentSelect.innerHTML = '<option value="">— нет —</option>' +
    categoriesCache.filter(x => x.id !== id)
      .map(x => `<option value="${x.id}">${x.name}</option>`).join('');
  parentSelect.value = c.parentId || '';

  openModal('category-modal');
}

async function deleteCategory(id) {
  if (!confirm('Удалить категорию? Нельзя удалить, если есть товары или подкатегории.')) return;
  try {
    const res = await del(`/api/categories/${id}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      showToast(err.error || 'Не удалось удалить', 'error');
      return;
    }
    showToast('Категория удалена', 'success');
    loadCategories();
  } catch (err) { showToast(err.message, 'error'); }
}

document.getElementById('category-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('category-id').value;
  const payload = {
    name: document.getElementById('category-name').value,
    slug: document.getElementById('category-slug').value,
    parentId: document.getElementById('category-parent').value
      ? parseInt(document.getElementById('category-parent').value) : null,
  };

  try {
    const res = id
      ? await put(`/api/categories/${id}`, payload)
      : await post('/api/categories', payload);

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      showToast(err.error || 'Ошибка сохранения', 'error');
      return;
    }

    showToast(id ? 'Категория обновлена' : 'Категория создана', 'success');
    closeModal('category-modal');
    loadCategories();
  } catch (err) { showToast(err.message, 'error'); }
});

// ===== Товары =====
let productsCache = [];

async function loadProducts() {
  const container = document.getElementById('products-list');
  try {
    const res = await get('/api/products');
    productsCache = await parseResponse(res);

    if (!productsCache || productsCache.length === 0) {
      container.innerHTML = `<div class="empty-state"><h3>Нет товаров</h3><p>Создайте первый</p></div>`;
      return;
    }

    container.innerHTML = `
      <table class="table">
        <thead>
          <tr><th>ID</th><th>Название</th><th>Категория</th><th>Цена</th><th>Сток</th><th>Статус</th><th>Действия</th></tr>
        </thead>
        <tbody>
          ${productsCache.map(p => `
            <tr>
              <td>${p.id}</td>
              <td>${p.name}</td>
              <td>${p.categoryName}</td>
              <td>${formatPrice(p.price)}</td>
              <td>${p.stock}</td>
              <td>${p.isActive ? '✅' : '❌'}</td>
              <td>
                <button class="btn btn-secondary btn-sm" onclick='editProduct(${p.id})'>Изменить</button>
                <button class="btn btn-danger btn-sm" onclick="deleteProduct(${p.id})">Удалить</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>`;
  } catch (err) {
    container.innerHTML = `<div class="empty-state"><h3>Ошибка</h3><p>${err.message}</p></div>`;
  }
}

function openProductForm() {
  document.getElementById('product-modal-title').textContent = 'Новый товар';
  document.getElementById('product-form').reset();
  document.getElementById('product-id').value = '';
  document.getElementById('product-active').checked = true;

  const catSelect = document.getElementById('product-category');
  catSelect.innerHTML = categoriesCache.map(c => `<option value="${c.id}">${c.name}</option>`).join('');

  openModal('product-modal');
}

function editProduct(id) {
  const p = productsCache.find(x => x.id === id);
  if (!p) return;

  document.getElementById('product-modal-title').textContent = 'Изменить товар';
  document.getElementById('product-id').value = p.id;
  document.getElementById('product-name').value = p.name;
  document.getElementById('product-description').value = p.description;
  document.getElementById('product-price').value = p.price;
  document.getElementById('product-stock').value = p.stock;
  document.getElementById('product-image').value = p.imageUrl || '';
  document.getElementById('product-active').checked = p.isActive;

  const catSelect = document.getElementById('product-category');
  catSelect.innerHTML = categoriesCache.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
  catSelect.value = p.categoryId;

  openModal('product-modal');
}

async function deleteProduct(id) {
  if (!confirm('Удалить товар? Если он был в заказах — будет деактивирован.')) return;
  try {
    const res = await del(`/api/products/${id}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      showToast(err.error || 'Не удалось удалить', 'error');
      return;
    }
    showToast('Товар удалён', 'success');
    loadProducts();
  } catch (err) { showToast(err.message, 'error'); }
}

document.getElementById('product-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('product-id').value;
  const payload = {
    name: document.getElementById('product-name').value,
    description: document.getElementById('product-description').value,
    price: parseFloat(document.getElementById('product-price').value),
    stock: parseInt(document.getElementById('product-stock').value),
    categoryId: parseInt(document.getElementById('product-category').value),
    imageUrl: document.getElementById('product-image').value || null,
  };

  try {
    const res = id
      ? await put(`/api/products/${id}`, { ...payload, isActive: document.getElementById('product-active').checked })
      : await post('/api/products', payload);

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      showToast(err.error || 'Ошибка сохранения', 'error');
      return;
    }

    showToast(id ? 'Товар обновлён' : 'Товар создан', 'success');
    closeModal('product-modal');
    loadProducts();
  } catch (err) { showToast(err.message, 'error'); }
});

// ===== Инициализация =====
function formatPrice(price) {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency', currency: 'RUB', maximumFractionDigits: 0,
  }).format(price);
}

document.getElementById('logout-link').addEventListener('click', (e) => {
  e.preventDefault();
  logout();
});

(async () => {
  await loadCategories();
  await loadProducts();
})();