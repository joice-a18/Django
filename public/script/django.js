
let cart = [];


function showToast(msg, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.style.background = type === 'success' ? '#28a745' : '#dc3545';
  toast.style.display = 'block';
  setTimeout(() => toast.style.display = 'none', 3000);
}

function formatPrice(price) {
  return `KZ ${parseFloat(price || 0).toFixed(2).replace('.', ',')}`;
}


function openAddModal() {
  document.getElementById('fName').value = '';
  document.getElementById('fQty').value = '';
  document.getElementById('fPrice').value = '';
  document.getElementById('fCat').value = '';
  document.getElementById('fImg').value = '';
  document.getElementById('overlayAdd').classList.add('open');
}

function closeAddModal() {
  document.getElementById('overlayAdd').classList.remove('open');
}

function openDetailModal(product) {
  document.getElementById('dName').textContent = product.name;
  document.getElementById('dPrice').textContent = formatPrice(product.price);
  document.getElementById('dStock').textContent = product.stock;
  document.getElementById('dCat').textContent = product.category || '—';

  const img = document.getElementById('dImg');
  if (img) {
    img.src = product.image || '';
    img.style.display = product.image ? 'block' : 'none';
  }

  document.getElementById('overlayDetail').classList.add('open');
}

function closeDetailModal() {
  document.getElementById('overlayDetail').classList.remove('open');
}


async function loadProducts(filter = '') {
  try {
    const res = await fetch('/api/products');
    let products = await res.json();

    const grid = document.getElementById('productsGrid');
    grid.innerHTML = '';

    const f = filter.toLowerCase();
    products = products.filter(p =>
      p.name.toLowerCase().includes(f) ||
      (p.category || '').toLowerCase().includes(f)
    );

    products.forEach(p => {
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        ${p.image ? `<img src="${p.image}" alt="${p.name}">` : `<div class="card-no-img"></div>`}
        <h3>${p.name}</h3>
        <p>${p.category || 'Sem categoria'}</p>
        <strong>${formatPrice(p.price)}</strong>
        <small>Estoque: ${p.stock}</small>
      `;
      card.addEventListener('click', () => openDetailModal(p));
      grid.appendChild(card);
    });

  } catch (err) {
    console.error(err);
    showToast('Erro ao carregar produtos', 'error');
  }
}


async function loadInventory() {
  try {
    const res = await fetch('/api/products');
    const products = await res.json();
    const tbody = document.getElementById('invTable');
    tbody.innerHTML = '';

    products.forEach(p => {
      const total = (parseFloat(p.price || 0) * parseInt(p.stock || 0));
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${p.name}</td>
        <td>${p.category || '—'}</td>
        <td>${p.stock}</td>
        <td>${formatPrice(p.price)}</td>
        <td>${formatPrice(total)}</td>
      `;
      tbody.appendChild(tr);
    });
  } catch (err) {
    console.error(err);
    showToast('Erro ao carregar inventário', 'error');
  }
}


async function loadHistory() {
  try {
    const res = await fetch('/api/sales');
    const sales = await res.json();
    const tbody = document.getElementById('historyTable');
    tbody.innerHTML = '';

    sales.forEach(s => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${s.date || '—'}</td>
        <td>${s.product || '—'}</td>
        <td>${s.qty || '—'}</td>
        <td>${formatPrice(s.unit_price)}</td>
        <td>${formatPrice(s.total)}</td>
      `;
      tbody.appendChild(tr);
    });
  } catch (err) {
    console.error(err);
    showToast('Erro ao carregar histórico', 'error');
  }
}


async function loadReport() {
  try {
    const res = await fetch('/api/report');
    const items = await res.json();
    const tbody = document.getElementById('topTable');
    tbody.innerHTML = '';

    items.forEach((item, i) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${i + 1}</td>
        <td>${item.name}</td>
        <td>${item.qty_sold}</td>
        <td>${formatPrice(item.revenue)}</td>
      `;
      tbody.appendChild(tr);
    });
  } catch (err) {
    console.error(err);
    showToast('Erro ao carregar relatório', 'error');
  }
}


async function saveProductHandler() {
  const name  = document.getElementById('fName').value.trim();
  const qty   = document.getElementById('fQty').value;
  const price = document.getElementById('fPrice').value;
  const cat   = document.getElementById('fCat').value.trim();

  if (!name || !qty || !price) {
    return showToast('Preencha todos os campos obrigatórios', 'error');
  }

  const formData = new FormData();
  formData.append('name', name);
  formData.append('stock', qty);
  formData.append('price', price);
  formData.append('category', cat);

  const fileInput = document.getElementById('fImg');
  if (fileInput.files[0]) formData.append('image', fileInput.files[0]);

  try {
    const res  = await fetch('/api/products', { method: 'POST', body: formData });
    const data = await res.json();

    if (data.success) {
      showToast('Produto cadastrado com sucesso!');
      closeAddModal();
      loadProducts();
      loadInventory();
    } else {
      showToast('Erro ao cadastrar produto', 'error');
    }
  } catch (err) {
    console.error(err);
    showToast('Erro de conexão com o servidor', 'error');
  }
}


function updateCart() {
  const cartEmpty = document.getElementById('cartEmpty');
  const cartHas   = document.getElementById('cartHas');
  const cartList  = document.getElementById('cartList');
  const cartTotal = document.getElementById('cartTotal');

  if (!cartEmpty || !cartHas || !cartList || !cartTotal) return;

  if (cart.length === 0) {
    cartEmpty.style.display = 'block';
    cartHas.style.display   = 'none';
    return;
  }

  cartEmpty.style.display = 'none';
  cartHas.style.display   = 'block';
  cartList.innerHTML = '';

  let total = 0;

  cart.forEach((item, i) => {
    total += item.price * item.qty;
    const div = document.createElement('div');
    div.className = 'cart-item';
    div.innerHTML = `
      <span>${item.name}</span>
      <div class="cart-item-controls">
        <button onclick="changeQty(${i}, -1)">−</button>
        <span>${item.qty}</span>
        <button onclick="changeQty(${i}, 1)">+</button>
        <button onclick="removeFromCart(${i})">✕</button>
      </div>
      <span>${formatPrice(item.price * item.qty)}</span>
    `;
    cartList.appendChild(div);
  });

  cartTotal.textContent = formatPrice(total);
}

function addToCart(product) {
  const existing = cart.find(i => i.id === product.id);
  if (existing) {
    existing.qty = Math.min(existing.qty + 1, product.stock);
  } else {
    cart.push({ ...product, qty: 1 });
  }
  updateCart();
}

function changeQty(index, delta) {
  cart[index].qty = Math.max(1, cart[index].qty + delta);
  updateCart();
}

function removeFromCart(index) {
  cart.splice(index, 1);
  updateCart();
}


async function finalizeSale() {
  if (cart.length === 0) return showToast('Carrinho vazio', 'error');

  try {
    const res  = await fetch('/api/sales', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: cart }),
    });
    const data = await res.json();

    if (data.success) {
      showToast('Venda finalizada com sucesso!');
      cart = [];
      updateCart();
      loadProducts();
    } else {
      showToast('Erro ao finalizar venda', 'error');
    }
  } catch (err) {
    console.error(err);
    showToast('Erro de conexão com o servidor', 'error');
  }
}


function showPage(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('show'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));

  const page = document.getElementById(`page-${pageId}`);
  if (page) page.classList.add('show');

  const btn = document.querySelector(`[data-page="${pageId}"]`);
  if (btn) btn.classList.add('active');

  if (pageId === 'inventory') loadInventory();
  if (pageId === 'history')   loadHistory();
  if (pageId === 'report')    loadReport();
}


document.addEventListener('DOMContentLoaded', () => {

  
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => showPage(btn.dataset.page));
  });

  
  const btnTop  = document.getElementById('btnAddProductTop');
  const btnInv  = document.getElementById('btnAddFromInv');
  const closeAdd   = document.getElementById('closeAdd');
  const cancelAdd  = document.getElementById('cancelAdd');
  const overlayAdd = document.getElementById('overlayAdd');
  const saveProduct = document.getElementById('saveProduct');

  if (btnTop)       btnTop.addEventListener('click', openAddModal);
  if (btnInv)       btnInv.addEventListener('click', openAddModal);
  if (closeAdd)     closeAdd.addEventListener('click', closeAddModal);
  if (cancelAdd)    cancelAdd.addEventListener('click', closeAddModal);
  if (saveProduct)  saveProduct.addEventListener('click', saveProductHandler);

  if (overlayAdd) {
    overlayAdd.addEventListener('click', (e) => {
      if (e.target === overlayAdd) closeAddModal();
    });
  }

  
  const overlayDetail = document.getElementById('overlayDetail');
  const closeDetail   = document.getElementById('closeDetail');

  if (closeDetail) closeDetail.addEventListener('click', closeDetailModal);

  if (overlayDetail) {
    overlayDetail.addEventListener('click', (e) => {
      if (e.target === overlayDetail) closeDetailModal();
    });
  }

  
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => loadProducts(e.target.value));
  }

  
  const btnFinalize = document.getElementById('btnFinalize');
  if (btnFinalize) btnFinalize.addEventListener('click', finalizeSale);

  
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      window.location.href = '/login.html';
    });
  }

  
  loadProducts();
});