const FALLBACK_PRODUCTS = [
  {
    id: "vn-001",
    format: "Vinyl",
    artist: "Pink Floyd",
    name: "The Dark Side of the Moon",
    price: 4990,
    stock: 4,
    badge: "Reissue",
    edition: "180 g Audiophile",
    details: "Pink Floyd — Progressive Rock",
    description: "Культовый альбом 1973 года, переиздание на тяжелом виниле 180 г с оригинальной обложкой и буклетом.",
    releaseYear: 1973,
    releaseDate: "2026-05-08T10:00:00.000Z",
    tone: "amber"
  },
  {
    id: "cd-002",
    format: "CD",
    artist: "Michael Jackson",
    name: "Thriller",
    price: 1490,
    stock: 8,
    badge: "Classic",
    edition: "Special Edition Digipak",
    details: "Michael Jackson — Pop / Soul",
    description: "Самый продаваемый альбом всех времен. Делюкс-издание с бонус-треками и оригинальным буклетом.",
    releaseYear: 1982,
    releaseDate: "2026-05-12T10:00:00.000Z",
    tone: "burgundy"
  },
  {
    id: "ct-003",
    format: "Cassette",
    artist: "Nirvana",
    name: "Nevermind",
    price: 1290,
    stock: 1,
    badge: "Last One",
    edition: "Anniversary Cassette",
    details: "Nirvana — Grunge / Alt Rock",
    description: "Ограниченное переиздание классики гранжа 1991 года на хромовой кассете с матовой обложкой.",
    releaseYear: 1991,
    releaseDate: "2026-05-16T10:00:00.000Z",
    tone: "olive"
  },
  {
    id: "bd-004",
    format: "Blu-ray",
    artist: "Queen",
    name: "Live at Wembley '86",
    price: 2790,
    stock: 5,
    badge: "Popular",
    edition: "Restored 4K Transfer",
    details: "Queen — Rock / Live",
    description: "Восстановленная запись легендарного концерта на Уэмбли с многоканальным звуком и бонусным фильмом.",
    releaseYear: 1986,
    releaseDate: "2026-06-01T10:00:00.000Z",
    tone: "sepia"
  },
  {
    id: "vn-005",
    format: "Vinyl",
    artist: "Miles Davis",
    name: "Kind of Blue",
    price: 4590,
    stock: 0,
    badge: "Drop Soon",
    edition: "Mono Mastering 180 g",
    details: "Miles Davis — Modal Jazz",
    description: "Эталон модального джаза 1959 года. Тираж ограничен — ожидается поступление к началу июня.",
    releaseYear: 1959,
    releaseDate: "2026-05-26T18:00:00.000Z",
    tone: "mustard"
  },
  {
    id: "ct-006",
    format: "Cassette",
    artist: "Fleetwood Mac",
    name: "Rumours",
    price: 1190,
    stock: 6,
    badge: "Retro",
    edition: "Classic Tape Reissue",
    details: "Fleetwood Mac — Soft Rock",
    description: "Тёплое аналоговое звучание — кассетное переиздание самого популярного альбома группы 1977 года.",
    releaseYear: 1977,
    releaseDate: "2026-05-30T10:00:00.000Z",
    tone: "parchment"
  },
  {
    id: "vn-007",
    format: "Vinyl",
    artist: "The Beatles",
    name: "Abbey Road",
    price: 5290,
    stock: 3,
    badge: "Restock",
    edition: "Half-Speed Master",
    details: "The Beatles — Pop / Rock",
    description: "Половинная скорость мастеринга для максимальной детализации. Обложка с тиснением и оригинальный конверт.",
    releaseYear: 1969,
    releaseDate: "2026-06-08T10:00:00.000Z",
    tone: "amber"
  },
  {
    id: "cd-008",
    format: "CD",
    artist: "David Bowie",
    name: "Hunky Dory",
    price: 1390,
    stock: 2,
    badge: "Low Stock",
    edition: "Remastered 2015",
    details: "David Bowie — Art Rock",
    description: "Четвёртый студийный альбом Боуи. Ремастер 2015 года с улучшенной динамикой и подробным буклетом.",
    releaseYear: 1971,
    releaseDate: "2026-06-12T10:00:00.000Z",
    tone: "burgundy"
  }
];

const STORAGE_PREFIX = "vintage-sound";

const state = {
  products: [],
  filters: {
    query: "",
    format: "all",
    stock: "all"
  },
  cart: loadJson(`${STORAGE_PREFIX}-cart`, []),
  reminders: loadJson(`${STORAGE_PREFIX}-reminders`, []),
  registration: null,
  vapidPublicKey: "",
  socket: null
};

const elements = {
  productGrid: document.getElementById("product-grid"),
  searchInput: document.getElementById("search-input"),
  brandFilter: document.getElementById("brand-filter"),
  stockFilter: document.getElementById("stock-filter"),
  cartToggle: document.getElementById("cart-toggle"),
  cartList: document.getElementById("cart-list"),
  cartCount: document.getElementById("cart-count"),
  cartTotal: document.getElementById("cart-total"),
  pushToggle: document.getElementById("push-toggle"),
  demoRestock: document.getElementById("demo-restock"),
  liveFeed: document.getElementById("live-feed"),
  reminderForm: document.getElementById("reminder-form"),
  reminderProduct: document.getElementById("reminder-product"),
  reminderTime: document.getElementById("reminder-time"),
  reminderList: document.getElementById("reminder-list"),
  toastStack: document.getElementById("toast-stack"),
  networkBanner: document.getElementById("network-banner"),
  statTotal: document.getElementById("stat-total"),
  statStock: document.getElementById("stat-stock"),
  statCart: document.getElementById("stat-cart"),
  statRelease: document.getElementById("stat-release")
};

document.addEventListener("DOMContentLoaded", init);

async function init() {
  bindEvents();
  pruneExpiredReminders();
  setDefaultReminderTime();
  await registerServiceWorker();
  await loadPublicConfig();
  await loadProducts();
  renderAll();
  await updatePushButtonLabel();
  setupSocket();
  applyHashHighlight();
  updateNetworkBanner();
}

function bindEvents() {
  elements.searchInput.addEventListener("input", event => {
    state.filters.query = event.target.value.trim().toLowerCase();
    renderProducts();
  });

  elements.brandFilter.addEventListener("change", event => {
    state.filters.format = event.target.value;
    renderProducts();
  });

  elements.stockFilter.addEventListener("change", event => {
    state.filters.stock = event.target.value;
    renderProducts();
  });

  elements.productGrid.addEventListener("click", event => {
    const addButton = event.target.closest("[data-add-to-cart]");
    const remindButton = event.target.closest("[data-quick-reminder]");

    if (addButton) {
      addToCart(addButton.dataset.addToCart);
    }

    if (remindButton) {
      elements.reminderProduct.value = remindButton.dataset.quickReminder;
      elements.reminderTime.focus();
      showToast("Релиз подставлен в форму напоминания.");
    }
  });

  elements.cartToggle.addEventListener("click", () => {
    document.getElementById("cart-panel").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  elements.pushToggle.addEventListener("click", handlePushToggle);
  elements.demoRestock.addEventListener("click", simulateRestock);
  elements.reminderForm.addEventListener("submit", handleReminderSubmit);

  window.addEventListener("online", updateNetworkBanner);
  window.addEventListener("offline", updateNetworkBanner);
  window.addEventListener("hashchange", applyHashHighlight);
}

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    showToast("Service Worker не поддерживается в этом браузере.", "warning");
    return;
  }

  try {
    await navigator.serviceWorker.register("/sw.js");
    state.registration = await navigator.serviceWorker.ready;
  } catch (error) {
    console.error(error);
    showToast("Не удалось зарегистрировать Service Worker.", "warning");
  }
}

async function loadPublicConfig() {
  try {
    const response = await fetch("/api/public-config");
    const data = await response.json();
    state.vapidPublicKey = data.vapidPublicKey || "";
  } catch (error) {
    console.error(error);
    showToast("Не удалось загрузить конфигурацию push.", "warning");
  }
}

async function loadProducts() {
  try {
    const response = await fetch("/api/products", { cache: "no-store" });
    const data = await response.json();
    state.products = Array.isArray(data.items) ? data.items : FALLBACK_PRODUCTS;
    saveJson(`${STORAGE_PREFIX}-products`, state.products);
  } catch (error) {
    const cached = loadJson(`${STORAGE_PREFIX}-products`, FALLBACK_PRODUCTS);
    state.products = cached;
    showToast("Сеть недоступна. Показан офлайн-каталог.", "warning");
  }

  renderFormatOptions();
  renderReminderOptions();
}

function setupSocket() {
  if (typeof io !== "function") {
    showToast("Socket.IO-клиент не найден.", "warning");
    return;
  }

  state.socket = io();

  state.socket.on("catalog:bootstrap", payload => {
    if (!state.products.length && payload.items) {
      state.products = payload.items;
      renderAll();
    }
  });

  state.socket.on("stock:update", product => {
    state.products = state.products.map(item => (item.id === product.id ? product : item));
    renderAll();
    showToast(`${product.name} снова в наличии.`, "success");
  });

  state.socket.on("feed:item", entry => {
    prependFeedItem(entry);
  });

  state.socket.on("reminder:fired", reminder => {
    state.reminders = state.reminders.filter(item => item.id !== reminder.id);
    saveJson(`${STORAGE_PREFIX}-reminders`, state.reminders);
    renderReminders();
    showToast(`Сработало напоминание: ${reminder.productName}.`, "success");
  });
}

function renderAll() {
  renderProducts();
  renderCart();
  renderReminders();
  renderStats();
}

function renderProducts() {
  const items = getFilteredProducts();

  if (!items.length) {
    elements.productGrid.innerHTML = '<div class="empty-state">По выбранным фильтрам ничего не найдено.</div>';
    return;
  }

  elements.productGrid.innerHTML = items
    .map(product => {
      return `
        <article class="product-card" id="product-${product.id}">
          <div class="product-art tone-${product.tone}">
            <span class="product-badge">${escapeHtml(product.badge)}</span>
            <div class="product-art__label">
              ${escapeHtml(product.format)}
              <small>${product.releaseYear || ""}</small>
            </div>
          </div>
          <div class="product-body">
            <div class="product-meta">
              <span class="product-artist">${escapeHtml(product.artist || product.format)}</span>
              <strong>${formatPrice(product.price)}</strong>
            </div>
            <div>
              <h3>${escapeHtml(product.name)}</h3>
              <p class="product-edition">${escapeHtml(product.edition || product.details || "")}</p>
            </div>
            <p class="product-description">${escapeHtml(product.description)}</p>
            <div class="product-meta">
              <span>Поступление: ${formatShortDate(product.releaseDate)}</span>
              <span class="stock-pill">${getStockLabel(product.stock)}</span>
            </div>
            <div class="product-actions">
              <button class="product-button" type="button" data-add-to-cart="${product.id}">
                В корзину
              </button>
              <button class="product-button--ghost" type="button" data-quick-reminder="${product.id}">
                Напомнить
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderFormatOptions() {
  const formats = Array.from(new Set(state.products.map(product => product.format))).sort();
  const options = ['<option value="all">Все носители</option>']
    .concat(formats.map(format => `<option value="${escapeHtml(format)}">${escapeHtml(format)}</option>`))
    .join("");
  elements.brandFilter.innerHTML = options;
}

function renderReminderOptions() {
  elements.reminderProduct.innerHTML = state.products
    .map(product => `<option value="${product.id}">${escapeHtml(product.artist)} — ${escapeHtml(product.name)}</option>`)
    .join("");
}

function renderCart() {
  if (!state.cart.length) {
    elements.cartList.className = "mini-list empty-state";
    elements.cartList.textContent = "Корзина пока пуста.";
    elements.cartCount.textContent = "0";
    elements.cartTotal.textContent = "0 ₽";
    return;
  }

  const grouped = state.cart.map(item => {
    const product = state.products.find(entry => entry.id === item.productId) || FALLBACK_PRODUCTS.find(entry => entry.id === item.productId);
    return {
      ...item,
      product
    };
  });

  elements.cartList.className = "mini-list";
  elements.cartList.innerHTML = grouped
    .map(item => {
      return `
        <article class="mini-item">
          <strong>${escapeHtml(item.product.artist)} — ${escapeHtml(item.product.name)}</strong>
          <div class="product-meta">
            <span>${escapeHtml(item.product.format)} · ${item.quantity} шт.</span>
            <strong>${formatPrice(item.product.price * item.quantity)}</strong>
          </div>
        </article>
      `;
    })
    .join("");

  const totalItems = grouped.reduce((sum, item) => sum + item.quantity, 0);
  const totalCost = grouped.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  elements.cartCount.textContent = String(totalItems);
  elements.cartTotal.textContent = formatPrice(totalCost);
}

function renderReminders() {
  if (!state.reminders.length) {
    elements.reminderList.className = "mini-list empty-state";
    elements.reminderList.textContent = "Пока нет активных напоминаний.";
    return;
  }

  elements.reminderList.className = "mini-list";
  elements.reminderList.innerHTML = state.reminders
    .sort((left, right) => left.scheduledFor - right.scheduledFor)
    .map(reminder => {
      const product = state.products.find(item => item.id === reminder.productId);
      const label = product ? `${product.artist} — ${product.name}` : reminder.productId;
      return `
        <article class="mini-item">
          <strong>${escapeHtml(label)}</strong>
          <time>${formatLongDate(reminder.scheduledFor)}</time>
        </article>
      `;
    })
    .join("");
}

function renderStats() {
  const totalReleases = state.products.length;
  const inStock = state.products.filter(product => product.stock > 0).length;
  const cartItems = state.cart.reduce((sum, item) => sum + item.quantity, 0);
  const nextRelease = state.products
    .map(product => new Date(product.releaseDate))
    .sort((left, right) => left - right)[0];

  elements.statTotal.textContent = String(totalReleases);
  elements.statStock.textContent = String(inStock);
  elements.statCart.textContent = String(cartItems);
  elements.statRelease.textContent = nextRelease ? formatShortDate(nextRelease.toISOString()) : "—";
}

function getFilteredProducts() {
  return state.products.filter(product => {
    const haystack = `${product.format} ${product.artist} ${product.name} ${product.details || ""} ${product.edition || ""}`.toLowerCase();
    const matchesQuery = !state.filters.query || haystack.includes(state.filters.query);

    const matchesFormat =
      state.filters.format === "all" || product.format === state.filters.format;

    const matchesStock =
      state.filters.stock === "all" ||
      (state.filters.stock === "in-stock" && product.stock > 0) ||
      (state.filters.stock === "low-stock" && product.stock > 0 && product.stock <= 2) ||
      (state.filters.stock === "drop-soon" && product.stock === 0);

    return matchesQuery && matchesFormat && matchesStock;
  });
}

function addToCart(productId) {
  const product = state.products.find(item => item.id === productId);

  if (!product) {
    return;
  }

  const existing = state.cart.find(item => item.productId === productId);

  if (existing) {
    existing.quantity += 1;
  } else {
    state.cart.push({ productId, quantity: 1 });
  }

  saveJson(`${STORAGE_PREFIX}-cart`, state.cart);
  renderCart();
  renderStats();
  showToast(`${product.artist} — ${product.name} добавлен в корзину.`, "success");
}

async function handleReminderSubmit(event) {
  event.preventDefault();

  const productId = elements.reminderProduct.value;
  const scheduledFor = new Date(elements.reminderTime.value).getTime();

  if (!Number.isFinite(scheduledFor)) {
    showToast("Выбери корректные дату и время.", "warning");
    return;
  }

  try {
    const response = await fetch("/api/reminders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ productId, scheduledFor })
    });

    if (!response.ok) {
      throw new Error("Failed to save reminder");
    }

    const data = await response.json();
    state.reminders.push({ id: data.reminderId, productId, scheduledFor: data.scheduledFor });
    saveJson(`${STORAGE_PREFIX}-reminders`, state.reminders);
    renderReminders();
    showToast("Напоминание сохранено.", "success");
  } catch (error) {
    console.error(error);
    showToast("Не удалось сохранить напоминание.", "warning");
  }
}

async function handlePushToggle() {
  if (!("Notification" in window)) {
    showToast("Браузер не поддерживает системные уведомления.", "warning");
    return;
  }

  if (!state.registration || !state.vapidPublicKey) {
    showToast("Push пока недоступен: нет Service Worker или VAPID-ключа.", "warning");
    return;
  }

  const subscription = await state.registration.pushManager.getSubscription();

  if (subscription) {
    await unsubscribeFromPush(subscription);
    return;
  }

  await subscribeToPush();
}

async function subscribeToPush() {
  try {
    const permission = await Notification.requestPermission();

    if (permission !== "granted") {
      showToast("Разрешение на push не выдано.", "warning");
      return;
    }

    const subscription = await state.registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(state.vapidPublicKey)
    });

    await fetch("/api/subscribe", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(subscription)
    });

    await updatePushButtonLabel();
    showToast("Push-уведомления включены.", "success");
  } catch (error) {
    console.error(error);
    showToast("Не удалось подписаться на push.", "warning");
  }
}

async function unsubscribeFromPush(subscription) {
  try {
    await fetch("/api/unsubscribe", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ endpoint: subscription.endpoint })
    });

    await subscription.unsubscribe();
    await updatePushButtonLabel();
    showToast("Push-уведомления отключены.");
  } catch (error) {
    console.error(error);
    showToast("Не удалось отключить push.", "warning");
  }
}

async function updatePushButtonLabel() {
  if (!state.registration || !("PushManager" in window) || !("Notification" in window)) {
    elements.pushToggle.textContent = "Push не поддерживается";
    elements.pushToggle.disabled = true;
    return;
  }

  const subscription = await state.registration.pushManager.getSubscription();
  elements.pushToggle.disabled = false;
  elements.pushToggle.textContent = subscription ? "Отписаться от новинок" : "Подписаться на новинки";
}

async function simulateRestock() {
  const candidates = state.products.filter(product => product.stock <= 2);
  const product = candidates[Math.floor(Math.random() * candidates.length)] || state.products[0];

  if (!product) {
    return;
  }

  try {
    const response = await fetch("/api/restock", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        productId: product.id,
        amount: 2
      })
    });

    if (!response.ok) {
      throw new Error("Restock failed");
    }
  } catch (error) {
    console.error(error);
    showToast("Не удалось отправить поступление на сервер.", "warning");
  }
}

function prependFeedItem(entry) {
  const currentItems = Array.from(elements.liveFeed.querySelectorAll(".mini-item"))
    .map(node => node.outerHTML)
    .slice(0, 5);

  const newItem = `
    <article class="mini-item">
      <strong>${escapeHtml(entry.message)}</strong>
      <time>${formatLongDate(entry.createdAt)}</time>
    </article>
  `;

  elements.liveFeed.className = "mini-list";
  elements.liveFeed.innerHTML = [newItem].concat(currentItems).join("");
}

function applyHashHighlight() {
  const targetId = window.location.hash.replace("#", "");

  if (!targetId) {
    return;
  }

  const node = document.getElementById(targetId);

  if (node) {
    node.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

function setDefaultReminderTime() {
  const future = new Date(Date.now() + 60 * 60 * 1000);
  const month = String(future.getMonth() + 1).padStart(2, "0");
  const day = String(future.getDate()).padStart(2, "0");
  const hours = String(future.getHours()).padStart(2, "0");
  const minutes = String(future.getMinutes()).padStart(2, "0");
  elements.reminderTime.value = `${future.getFullYear()}-${month}-${day}T${hours}:${minutes}`;
}

function updateNetworkBanner() {
  if (navigator.onLine) {
    elements.networkBanner.hidden = true;
    return;
  }

  elements.networkBanner.hidden = false;
  elements.networkBanner.textContent = "Офлайн-режим: показаны кэшированные релизы.";
}

function getStockLabel(stock) {
  if (stock === 0) {
    return "Скоро поступит";
  }

  if (stock <= 2) {
    return `Осталось: ${stock}`;
  }

  return `На полке: ${stock}`;
}

function formatPrice(value) {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0
  }).format(value);
}

function formatShortDate(value) {
  return new Date(value).toLocaleDateString("ru-RU", {
    day: "2-digit",
    month: "short"
  });
}

function formatLongDate(value) {
  return new Date(value).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "long",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function showToast(message, tone = "") {
  const node = document.createElement("div");
  node.className = `toast ${tone ? `toast--${tone}` : ""}`.trim();
  node.textContent = message;
  elements.toastStack.appendChild(node);

  setTimeout(() => {
    node.remove();
  }, 3200);
}

function loadJson(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback));
  } catch (_error) {
    return fallback;
  }
}

function saveJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function pruneExpiredReminders() {
  const now = Date.now();
  state.reminders = state.reminders.filter(reminder => reminder.scheduledFor > now - 5 * 60 * 1000);
  saveJson(`${STORAGE_PREFIX}-reminders`, state.reminders);
}

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let index = 0; index < rawData.length; index += 1) {
    outputArray[index] = rawData.charCodeAt(index);
  }

  return outputArray;
}
