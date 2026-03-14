// ═══════════════════════════════════════════════════════
//  ZERION SHARED DATABASE  (zerion-db.js)
//  Her iki dosyada da bu scripti include et:
//  <script src="zerion-db.js"></script>
// ═══════════════════════════════════════════════════════

const ZerionDB = (() => {
  const KEYS = {
    products: 'zerion_products',
    orders:   'zerion_orders',
    nextOid:  'zerion_next_oid',
  };

  const DEFAULT_PRODUCTS = [
    { id:1, name:'Zerion Pro Kılıf',    emoji:'📱', desc:'Premium deri telefon kılıfı, her modele uyumlu.',     price:299, stock:15, cat:'Aksesuar'   },
    { id:2, name:'Wireless Şarj Pad',   emoji:'⚡', desc:'15W hızlı kablosuz şarj pedi, LED göstergeli.',       price:449, stock:8,  cat:'Elektronik' },
    { id:3, name:'Zerion Cap',          emoji:'🧢', desc:'Özel nakışlı premium kep, ayarlanabilir beden.',      price:199, stock:20, cat:'Giyim'      },
    { id:4, name:'Sticker Pack',        emoji:'🎨', desc:'10 adet özel tasarım Zerion sticker seti.',           price:79,  stock:50, cat:'Koleksiyon' },
    { id:5, name:'Bluetooth Kulaklık',  emoji:'🎧', desc:'40 saat pil ömrü, aktif gürültü engelleme.',         price:899, stock:5,  cat:'Elektronik' },
    { id:6, name:'Zerion Tshirt',       emoji:'👕', desc:'%100 organik pamuk, unisex tasarım.',                price:249, stock:12, cat:'Giyim'      },
  ];

  /* ── HELPERS ── */
  function read(key)        { try { return JSON.parse(localStorage.getItem(key)); } catch{ return null; } }
  function write(key, data) { localStorage.setItem(key, JSON.stringify(data)); }
  function emit(event, detail) { window.dispatchEvent(new CustomEvent('zerion:' + event, { detail })); }

  /* ── PRODUCTS ── */
  function getProducts() {
    let p = read(KEYS.products);
    if (!p || !Array.isArray(p) || p.length === 0) {
      p = DEFAULT_PRODUCTS.map(x => ({...x}));
      write(KEYS.products, p);
    }
    return p;
  }

  function saveProducts(list) {
    write(KEYS.products, list);
    emit('products_changed', list);
  }

  function addProduct(data) {
    const list = getProducts();
    const newId = list.length ? Math.max(...list.map(p => p.id)) + 1 : 1;
    const product = {
      id:    newId,
      name:  data.name  || 'Ürün',
      emoji: data.emoji || '📦',
      desc:  data.desc  || '',
      price: parseFloat(data.price) || 0,
      stock: parseInt(data.stock)   || 0,
      cat:   data.cat   || 'Genel',
      image: data.image || '',
    };
    list.push(product);
    saveProducts(list);
    return product;
  }

  function updateProduct(id, data) {
    const list = getProducts();
    const idx  = list.findIndex(p => p.id === id);
    if (idx === -1) return null;
    list[idx] = { ...list[idx], ...data };
    saveProducts(list);
    return list[idx];
  }

  function deleteProduct(id) {
    const list = getProducts().filter(p => p.id !== id);
    saveProducts(list);
    emit('product_deleted', { id });
  }

  function updateStock(id, newStock) {
    return updateProduct(id, { stock: Math.max(0, parseInt(newStock) || 0) });
  }

  function decrementStock(id, qty) {
    const list = getProducts();
    const p = list.find(x => x.id === id);
    if (p) p.stock = Math.max(0, p.stock - qty);
    saveProducts(list);
  }

  /* ── ORDERS ── */
  function getOrders() {
    return read(KEYS.orders) || [];
  }

  function getNextOid() {
    return parseInt(localStorage.getItem(KEYS.nextOid) || '1001');
  }

  function addOrder(customerData, cartItems) {
    const oid    = getNextOid();
    const orders = getOrders();
    const order  = {
      id:       'ZRN-' + oid,
      date:     new Date().toLocaleString('tr-TR'),
      customer: customerData,
      items:    cartItems.map(c => ({ id: c.id, name: c.name, qty: c.qty, price: c.price })),
      total:    cartItems.reduce((s,c) => s + c.price * c.qty, 0),
      status:   'pending',
    };
    orders.unshift(order);
    write(KEYS.orders, orders);
    write(KEYS.nextOid, String(oid + 1));
    // Stoktan düş
    cartItems.forEach(c => decrementStock(c.id, c.qty));
    emit('order_created', order);
    return order;
  }

  function confirmOrder(orderId) {
    const orders = getOrders();
    const o = orders.find(x => x.id === orderId);
    if (!o) return;
    o.status = 'confirmed';
    write(KEYS.orders, orders);
    emit('order_updated', o);
  }

  function deleteOrder(orderId) {
    const orders = getOrders().filter(x => x.id !== orderId);
    write(KEYS.orders, orders);
    emit('order_deleted', { id: orderId });
  }

  /* ── STATS ── */
  function getStats() {
    const products = getProducts();
    const orders   = getOrders();
    return {
      totalProducts:  products.length,
      totalOrders:    orders.length,
      pendingOrders:  orders.filter(o => o.status === 'pending').length,
      confirmedOrders:orders.filter(o => o.status === 'confirmed').length,
      totalRevenue:   orders.filter(o => o.status === 'confirmed').reduce((s,o) => s + o.total, 0),
    };
  }

  /* ── CROSS-TAB SYNC ── */
  window.addEventListener('storage', (e) => {
    if (e.key === KEYS.products) emit('products_changed', getProducts());
    if (e.key === KEYS.orders)   emit('orders_changed',   getOrders());
  });

  return {
    getProducts, saveProducts, addProduct, updateProduct,
    deleteProduct, updateStock, decrementStock,
    getOrders, addOrder, confirmOrder, deleteOrder,
    getStats,
  };
})();