/* Sokogo marketplace storefront and admin. Vanilla JS, no build step. */
(() => {
const BRAND_NAME = 'Sokogo';
const LOCALE_TAG = { en: 'en-KE', sw: 'sw-KE', zh: 'zh-CN' };
const ICONS = {
  store: '<path d="M3 10h18l-1.5-6h-15L3 10Z"/><path d="M5 10v10h14V10M9 20v-6h6v6M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/>',
  cart: '<path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 1.9-1.5L22 8H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.7-1.4-2.4 1.4-1.1a8 8 0 0 1 0-1.9l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1 0 1.8Z"/>',
  bottle: '<path d="M9 3h6v3l2 2v12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V8l2-2V3Z"/><path d="M9 6h6M7 11h10M11 3V2h2v1"/>',
  droplet: '<path d="M12 2.5S5 10 5 14.5a7 7 0 0 0 14 0C19 10 12 2.5 12 2.5Z"/><path d="M9 15a3 3 0 0 0 3 3"/>',
  car: '<path d="m5 11 1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11l2 2v5h-2v-2H5v2H3v-5l2-2Z"/><path d="M5 11h14M7 14h.01M17 14h.01"/>',
  sparkle: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15ZM5 3l.7 1.3L7 5l-1.3.7L5 7l-.7-1.3L3 5l1.3-.7L5 3Z"/>',
  shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
  gift: '<path d="M20 12v9H4v-9M2 7h20v5H2zM12 7v14"/><path d="M12 7H8.5a2.5 2.5 0 1 1 2.5-2.5V7ZM12 7h3.5A2.5 2.5 0 1 0 13 4.5V7Z"/>',
  chevronLeft: '<path d="m15 18-6-6 6-6"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="m3 3 18 18"/><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a13.8 13.8 0 0 1-3.2 4.1"/><path d="M6.6 6.6C3.9 8.3 2 12 2 12s3.6 7 10 7a10.7 10.7 0 0 0 2.1-.2"/>',
  box: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="M3 8v9l9 5 9-5V8M12 13v9"/>',
  upload: '<path d="M12 16V4m-5 5 5-5 5 5"/><path d="M4 16v4h16v-4"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  arrowRight: '<path d="M5 12h14m-7-7 7 7-7 7"/>',
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1V10Z"/>',
  grid: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/>',
  tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V4h9l8.6 8.6a.6.6 0 0 1 0 .8Z"/><circle cx="7.5" cy="8" r="1"/>',
  receipt: '<path d="M5 3 7 4.5 9 3l2 1.5L13 3l2 1.5L17 3l2 1.5V21l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L7 21l-2-1.5V3Z"/><path d="M9 9h6M9 13h6M9 17h3"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 12 0v1H3ZM16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v1h-3"/>',
  history: '<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.3 1.7c-1.1 1.1-1.9 1.4-1.9 3M12 17.5h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  logout: '<path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/>',
  shieldLock: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><rect x="9" y="10" width="6" height="5" rx="1"/><path d="M10 10V8a2 2 0 0 1 4 0v2"/>',
};
const icon = (name, size = 20) => `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name] || ICONS.box}</svg>`;
const productIcon = product => ({
  'shower-gel': 'bottle', shampoo: 'bottle', handwash: 'bottle',
  laundry: 'droplet', dishwash: 'droplet', interior: 'car', 'tire-wax': 'car', windshield: 'car',
}[product.slug] || 'box');
const categoryIcon = category => ({ personal: 'bottle', household: 'droplet', automotive: 'car' }[String(category).toLowerCase()] || 'box');
const categoryLabel = value => {
  const key = `cat.${value}`;
  const translated = t(key);
  if (translated !== key) return translated;
  return String(value || '').replace(/[-_]+/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
};
const catalogCategories = () => [...new Set(state.products.map(product => String(product.category || '').trim()).filter(Boolean))].sort((a, b) => categoryLabel(a).localeCompare(categoryLabel(b), LOCALE_TAG[lang]));
const validProductImage = file => ['image/png', 'image/jpeg', 'image/webp'].includes(file.type) && file.size <= 4 * 1024 * 1024;
function imageUploadField(name, previewId, label, { variant = false } = {}) {
  const variantAttribute = variant ? 'data-variant-image-file' : '';
  return `<div class="magnetic-upload-field${variant ? ' variant-image-upload' : ''}">
    <span class="magnetic-upload-label">${esc(label)}</span>
    <div class="magnetic-drop-zone" data-magnetic-drop-zone>
      <input class="magnetic-file-input" aria-label="${esc(label)}" name="${esc(name)}" type="file" accept="image/png,image/jpeg,image/webp" data-preview="${esc(previewId)}" ${variantAttribute}>
      <button class="magnetic-drop-trigger" type="button" data-drop-trigger>
        <span class="magnetic-drop-icon">${icon('upload', 21)}</span>
        <span class="magnetic-drop-copy"><b>${t('upload.dropTitle')}</b><small>${t('upload.browse')} · ${t('admin.imageHint')}</small></span>
      </button>
      <div class="magnetic-file-ready" data-drop-ready hidden>
        <span class="magnetic-file-check">${icon('check', 18)}</span>
        <span class="magnetic-file-meta"><b data-drop-name></b><small data-drop-size></small></span>
        <span class="magnetic-file-actions">
          <button type="button" class="ghost" data-drop-trigger>${t('upload.replace')}</button>
          <button type="button" class="ghost danger" data-drop-clear>${t('upload.remove')}</button>
        </span>
      </div>
      <p class="magnetic-upload-error" data-drop-error role="alert" hidden></p>
    </div>
  </div>`;
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- i18n ----------
const I18N = {};
const localeLoads = {};
let search='', category='all', checkoutKey=null, claimKeys={}, redeemKeys={};
let heroIndex = 0, heroTimer = null, homeMotionObserver = null, adminProductQuery = '', productGallery = null;
const key=()=>globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
let lang = localStorage.getItem('sokogo_lang') || localStorage.getItem('charm_lang') || (navigator.language || 'en').slice(0, 2);
if (!['en', 'sw', 'zh'].includes(lang)) lang = 'en';
let hasSavedLanguage = ['en', 'sw', 'zh'].includes(localStorage.getItem('sokogo_lang') || localStorage.getItem('charm_lang'));
const brandText = value => String(value).replace(/infinite\s+charm/gi, BRAND_NAME).replace(/charm/gi, BRAND_NAME);
const t = (key, vars = {}) => {
  let s = (I18N[lang] && I18N[lang][key]) ?? (I18N.en && I18N.en[key]) ?? key;
  for (const k in vars) s = s.replace(`{${k}}`, vars[k]);
  if (s === key && key.startsWith('cat.')) s = key.slice(4).replace(/[-_]+/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
  return brandText(s);
};
async function loadLang(l) {
 if (I18N[l]) return I18N[l];
 if (!localeLoads[l]) localeLoads[l] = fetch(`/locales/${l}.json`).then(response => { if (!response.ok) throw new Error(`locale_${l}`); return response.json(); }).then(data => (I18N[l] = data));
 return localeLoads[l];
}
const money = n => `${t('common.currency')} ${Number(n || 0).toLocaleString(LOCALE_TAG[lang])}`;
const when = s => new Date(s.includes('T') ? s : `${s.replace(' ', 'T')}Z`)
  .toLocaleString(LOCALE_TAG[lang], { dateStyle: 'medium', timeStyle: 'short' });

// ---------- state ----------
let storedCart=[];try{const raw=JSON.parse(localStorage.getItem('sokogo_cart')||localStorage.getItem('charm_cart')||'[]');if(Array.isArray(raw))storedCart=raw.filter(x=>Number.isInteger(x?.variantId)&&Number.isInteger(x?.qty)&&x.qty>0&&x.qty<=50);}catch{}
const state = { user:null,meLoaded:false,products:[],settings:null,cart:storedCart,apiIssue:null,loyaltyData:null,selectedVoucherId:'',pickupLocations:[],pickupLocationsLoaded:false };
let pendingRef = new URLSearchParams(location.search).get('ref') || localStorage.getItem('sokogo_ref') || localStorage.getItem('charm_ref') || '';
if (pendingRef) localStorage.setItem('sokogo_ref', pendingRef);
const clearReferral=()=>{pendingRef='';localStorage.removeItem('sokogo_ref');localStorage.removeItem('charm_ref');const u=new URL(location.href);u.searchParams.delete('ref');history.replaceState(null,'',u);};
const saveCart = () => localStorage.setItem('sokogo_cart', JSON.stringify(state.cart));
const landingRouteFor = user => user?.role === 'admin'
  ? '#/admin'
  : user?.role === 'pickup_point'
    ? '#/pickup-point'
    : (state.cart.length ? '#/cart' : '#/account');

// ---------- api ----------
async function api(method, path, body) {
  let res;
  const isBlob = typeof Blob !== 'undefined' && body instanceof Blob;
  try {
    res = await fetch(path, {
      method, credentials: 'same-origin',
      headers: body ? { 'Content-Type': isBlob ? body.type : 'application/json' } : {},
      body: body ? (isBlob ? body : JSON.stringify(body)) : undefined,
    });
  } catch { throw new Error('err.network'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error('err.' + (data.error || 'server_error'));
  return data;
}

// ---------- toast ----------
let toastTimer;
function toast(msg, isErr = false) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.className = 'show' + (isErr ? ' err' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.className = '', 2800);
}
const fail = e => toast(t(e.message || 'err.server_error'), true);

// ---------- shell ----------
function renderChrome() {
  const u = state.user, n = state.cart.reduce((a, c) => a + c.qty, 0);
  const route = currentRoute().name;
  const isAdmin = route === 'admin' && u?.role === 'admin';
  const isPickupOperator = u?.role === 'pickup_point';
  document.body.classList.toggle('admin-mode', isAdmin);
  document.body.classList.toggle('pickup-mode', isPickupOperator);
  const links = isPickupOperator ? [
    ['pickup-point', '#/pickup-point', t('pickup.dashboard'), 'store'],
    ['home', '#/home', t('nav.home'), 'home'],
    ['shop', '#/shop', t('nav.shop'), 'store'],
    ['faq', '#/faq', t('nav.faq'), 'help'],
  ] : [
    ['home', '#/home', t('nav.home'), 'home'],
    ['shop', '#/shop', t('nav.shop'), 'store'],
    ['cart', '#/cart', `${t('nav.cart')}${n ? ` (${n})` : ''}`, 'cart'],
    ['about', '#/about', t('nav.about'), 'info'],
    ['faq', '#/faq', t('nav.faq'), 'help'],
    ['distributor', '#/distributor', t('ui.extra1'), 'store'],
    ['account', u ? '#/account' : '#/login', u ? t('nav.account') : t('nav.login'), 'user'],
  ];
  const distributorHeader = document.getElementById('distributor-header');
  distributorHeader.textContent = t('ui.extra1');
  distributorHeader.hidden = isAdmin || isPickupOperator;
  const primaryLinks = isPickupOperator
    ? links.filter(([key]) => ['pickup-point', 'home', 'shop'].includes(key))
    : links.filter(([key]) => ['home', 'shop', 'cart', 'account'].includes(key));
  const nav = document.getElementById('nav');
  nav.hidden = isAdmin;
  nav.setAttribute('aria-label', t('nav.primary'));
  nav.innerHTML = isAdmin ? '' : links.map(([k, href, label, iconName]) =>
    `<a href="${href}" class="${route === k ? 'on' : ''}">${icon(iconName, 17)}<span>${esc(label)}</span></a>`).join('');
  const adminContext = document.getElementById('admin-topbar-context');
  adminContext.hidden = !isAdmin;
  adminContext.innerHTML = isAdmin
    ? `${icon('settings', 18)}<span><b>${t('admin.title')}</b><small>${t('admin.systemWorkspace')}</small></span>`
    : '';
  const tabbar = document.getElementById('tabbar');
  tabbar.setAttribute('aria-label', t('nav.primary'));
  tabbar.innerHTML = isAdmin ? '' : primaryLinks.map(([k, href, label, iconName]) =>
    `<a href="${href}" class="${route === k ? 'on' : ''}"><span class="i">${icon(iconName, 19)}</span>${esc(label.replace(/ \(\d+\)$/, ''))}</a>`).join('');
  const brand = document.querySelector('.brand');
  brand.setAttribute('href', isPickupOperator ? '#/pickup-point' : '#/home');
  brand.setAttribute('aria-label', isPickupOperator ? t('pickup.dashboard') : t('nav.home'));
  document.getElementById('lang').setAttribute('aria-label', t('lang.label'));
  document.getElementById('lang').value = lang;
  document.documentElement.lang = lang;
  document.title = `${BRAND_NAME} Marketplace · ${route === 'pickup-point' ? t('pickup.dashboard') : t('nav.' + route) || ''}`.trim();
}

function currentRoute() {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  return { name: path || 'home', params: new URLSearchParams(query) };
}

// ---------- render ----------
let renderSeq = 0;
let adminRefreshTimer = null;
let adminRefreshInFlight = false;

function stopAdminRefresh() {
  clearInterval(adminRefreshTimer);
  adminRefreshTimer = null;
}

function syncAdminRefresh(route) {
  stopAdminRefresh();
  if (route.name === 'admin' && (route.params.get('tab') || 'overview') === 'overview' &&
      state.user?.role === 'admin') {
    adminRefreshTimer = setInterval(refreshAdminOverview, 30000);
  }
}

async function refreshAdminOverview() {
  if (adminRefreshInFlight || document.visibilityState !== 'visible' ||
      currentRoute().name !== 'admin' || (currentRoute().params.get('tab') || 'overview') !== 'overview' ||
      state.user?.role !== 'admin') return;
  adminRefreshInFlight = true;
  try {
    const summary = await api('GET', '/api/admin/summary');
    const overview = document.querySelector('[data-admin-overview]');
    if (overview && currentRoute().name === 'admin' && (currentRoute().params.get('tab') || 'overview') === 'overview') {
      overview.innerHTML = adminOverview(summary);
    }
  } catch (error) {
    const status = document.querySelector('[data-live-status]');
    if (status) {
      status.textContent = t('admin.refreshError');
      status.title = t(error.message || 'err.server_error');
      status.classList.add('stale');
    }
    console.error('Unable to refresh admin overview:', error);
  } finally {
    adminRefreshInFlight = false;
  }
}

async function render() {
  const seq = ++renderSeq;
  const route = currentRoute();
  document.body.classList.remove('showroom-editing');
  const app = document.getElementById('app');
  const footer = document.getElementById('site-footer');
  if (route.name !== 'home') stopHeroCarousel();
  if (route.name !== 'admin' || (route.params.get('tab') || 'overview') !== 'overview') stopAdminRefresh();
  if (route.name === 'admin' && !(state.user?.role === 'admin')) {
    renderChrome();
    app.innerHTML = adminLoginView();
    footer.innerHTML = '';
    return;
  }
  if (route.name === 'admin') {
    renderChrome();
    app.dataset.route = 'admin';
    app.setAttribute('aria-busy', 'true');
    app.innerHTML = adminFrame(route.params.get('tab') || 'overview', adminLoadingMarkup());
    footer.innerHTML = '';
  }
  if (route.name === 'account' && !state.user) { location.hash = '#/login'; return; }
  if (route.name === 'account' && state.user?.role === 'admin') { location.hash = '#/admin'; return; }
  if (route.name === 'account' && state.user?.role === 'pickup_point') { location.hash = '#/pickup-point'; return; }
  if (route.name === 'pickup-point' && !state.user) { location.hash = '#/login'; return; }
  if (route.name === 'pickup-point' && state.user?.role !== 'pickup_point') { location.hash = state.user?.role === 'admin' ? '#/admin' : '#/account'; return; }
  if (route.name === 'cart' && state.user?.role === 'pickup_point') { location.hash = '#/pickup-point'; return; }
  if (route.name === 'login' && state.user) { location.hash = landingRouteFor(state.user); return; }
  try {
    if (['home', 'shop', 'cart', 'account', 'product', 'merchandiser', 'compare', 'pickup-point'].includes(route.name)) await loadProducts();
    if (route.name === 'cart' && !state.pickupLocationsLoaded) {
      try { state.pickupLocations = (await api('GET', '/api/pickup-locations')).locations || []; }
      catch { state.pickupLocations = []; }
      state.pickupLocationsLoaded = true;
    }
      if (route.name === 'cart' && state.user?.role === 'customer' && !state.loyaltyData) state.loyaltyData = await api('GET', '/api/loyalty');
  } catch (e) {
    if (seq !== renderSeq) return;
    renderChrome();
    app.setAttribute('aria-busy', 'false');
    app.innerHTML = systemErrorView(e);
    footer.innerHTML = route.name === 'admin' ? '' : publicFooter();
    return;
  }
  if (route.name === 'shop') category = route.params.get('category') || 'all';
  if (seq !== renderSeq) return;
  renderChrome();
  let html;
  try {
    if (route.name === 'home') html = homeView();
    else if (route.name === 'shop') html = shopView();
    else if (route.name === 'product') html = await showroomView(Number(route.params.get('id')), Number(route.params.get('variant')));
    else if (route.name === 'merchandiser') html = await merchandiserView();
    else if (route.name === 'compare') html = await compareView(route.params.get('ids'));
    else if (route.name === 'cart') html = cartView();
    else if (route.name === 'account') html = await accountView();
    else if (route.name === 'login') html = authView(route.params.get('mode') || 'login');
    else if (route.name === 'about') html = aboutView();
    else if (route.name === 'faq') html = faqView();
    else if (['distributor','pickup-point-apply'].includes(route.name)) html = await distributorApplicationView();
    else if (route.name === 'pickup-point') html = await pickupPointDashboardView();
    else if (route.name === 'admin') html = await adminView(route.params.get('tab') || 'overview');
    else html = homeView();
  } catch (error) {
    if (route.name !== 'admin') throw error;
    if (seq === renderSeq) {
      app.setAttribute('aria-busy', 'false');
      app.innerHTML = adminFrame(route.params.get('tab') || 'overview', systemErrorView(error));
      footer.innerHTML = '';
    }
    return;
  }
  if (state.apiIssue && ['login', 'admin'].includes(route.name)) {
    html += `<div class="system-error" role="alert">${icon('shield', 28)}<p>${esc(t(state.apiIssue))}</p><button class="btn primary" type="button" data-retry-app>${esc(t('system.retry'))}</button></div>`;
  }
  if (seq === renderSeq) {
    const commit = () => {
      app.dataset.route = route.name;
      app.setAttribute('aria-busy', 'false');
      app.innerHTML = html;
      footer.innerHTML = route.name === 'admin' ? '' : publicFooter();
      const simulator = app.querySelector('[data-simulator]');
      if (simulator) updateRewardSimulator(simulator);
      if (route.name === 'home') { startHeroCarousel(); bindHomeMotion(); }
      syncAdminRefresh(route);
    };
    app.classList.remove('route-enter');
    commit();
  }
}

function systemErrorView(error) {
  const message = error?.message || 'err.server_error';
  return `<section class="system-error" role="alert">${icon('shield', 38)}<h1>${esc(t('system.errorTitle'))}</h1><p>${esc(t(message))}</p><button class="btn primary" type="button" data-retry-app>${esc(t('system.retry'))}</button></section>`;
}

const catalogCache = new Map();
const catalogRequests = new Map();
async function loadProducts(force = false) {
  const locale = lang;
  let cached = catalogCache.get(locale);
  if (!cached && !force) {
    const source = [...catalogCache.values()].find(entry => entry.data.products.every(p => p.names && p.descriptions && p.variants.every(v => v.labels)));
    if (source) {
      cached = {time: source.time, data: {...source.data, products: source.data.products.map(p => ({...p, name:p.names[locale] || p.names.en, description:p.descriptions[locale] || p.descriptions.en, variants:p.variants.map(v=>({...v,label:v.labels[locale] || v.labels.en}))}))}};
      catalogCache.set(locale,cached);
    }
  }
  const apply = data => { if (locale === lang) Object.assign(state, data); };
  const refresh = () => {
    if (!catalogRequests.has(locale)) {
      const request = api('GET', `/api/products?lang=${locale}`).then(data => {
        const next = { products: data.products, settings: data.settings, demo: data.demo };
        catalogCache.set(locale, { time: Date.now(), data: next });
        apply(next);
      }).finally(() => catalogRequests.delete(locale));
      catalogRequests.set(locale, request);
    }
    return catalogRequests.get(locale);
  };
  if (!force && cached) {
    apply(cached.data);
    if (Date.now() - cached.time > 15000) refresh().catch(error => console.error('Catalog refresh failed:', error));
    return;
  }
  await refresh();
}

// ---------- shop ----------
function stopHeroCarousel() {
  clearInterval(heroTimer);
  heroTimer = null;
}
function showHeroSlide(index) {
  const root = document.getElementById('home-carousel');
  const slides = root ? [...root.querySelectorAll('[data-slide]')] : [];
  if (!slides.length) return;
  heroIndex = (index + slides.length) % slides.length;
  slides.forEach((slide, i) => {
    slide.hidden = i !== heroIndex;
    slide.setAttribute('aria-hidden', String(i !== heroIndex));
  });
  root.querySelectorAll('[data-slide-dot]').forEach((dot, i) => {
    if (i === heroIndex) dot.setAttribute('aria-current', 'true');
    else dot.removeAttribute('aria-current');
  });
}
function startHeroCarousel() {
  stopHeroCarousel();
  const root = document.getElementById('home-carousel');
  if (!root) return;
  showHeroSlide(heroIndex);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  heroTimer = setInterval(() => {
    if (!document.hidden && !root.matches(':hover') && !root.contains(document.activeElement)) showHeroSlide(heroIndex + 1);
  }, 7000);
}
function productCard(p, featured = false, hidden = false) {
  const sold = p.variants.every(v => v.stock <= 0);
  const selected = p.variants.find(v => v.stock > 0) || p.variants[0];
  const fallback = productIcon(p);
  const initialImage = p.imageUrl || selected?.imageUrl || '';
  const startingPrice = Math.min(...p.variants.map(v=>v.priceNowKes));
  const searchText = `${p.name} ${p.description}`.toLowerCase();
  const hasImages = !!p.imageUrl || p.variants.some(v => v.imageUrl);
  const artContent = initialImage
    ? `<img data-product-image data-fallback="${fallback}" src="${esc(initialImage)}" alt="" loading="lazy">`
    : icon(fallback, 48);
  const art = hasImages
    ? `<button type="button" class="art product-gallery-trigger" data-act="viewProduct" data-id="${p.id}" data-fallback="${fallback}" aria-label="${esc(t('shop.viewImages', { name: p.name }))}">${artContent}</button>`
    : `<div class="art">${artContent}</div>`;
  return `<article class="card product-card${featured ? ' featured-product-card' : ''}" data-shop-category="${esc(p.category)}" data-shop-search="${esc(searchText)}" ${hidden ? 'hidden' : ''}>
    ${art}
    ${featured ? `<span class="featured-label">${icon('sparkle', 15)}${t('shop.featuredPick')}</span>` : ''}
    <span class="cat">${esc(categoryLabel(p.category))}</span>
    <div class="row"><h3><a href="#/product?id=${p.id}" data-act="viewProduct" data-id="${p.id}">${esc(p.name)}</a></h3>${p.promoPct ? `<span class="badge">${t('shop.off', { pct: p.promoPct })}</span>` : ''}</div>
    <button type="button" data-act="reviews" data-id="${p.id}">${t('ui.extra0')}</button><p class="purchase-popularity"><span aria-hidden="true">${'&#9733;'.repeat(p.purchaseCount ? Math.max(1,Math.ceil(5*p.purchaseCount/Math.max(1,...state.products.map(x=>x.purchaseCount||0)))):0)}${'&#9734;'.repeat(5-(p.purchaseCount ? Math.max(1,Math.ceil(5*p.purchaseCount/Math.max(1,...state.products.map(x=>x.purchaseCount||0)))):0))}</span> ${t('shop.popularityCount',{n:p.purchaseCount||0})}</p><p class="muted product-description">${esc(p.description)}</p>
    <div class="foot"><div class="price"></div>
      <button type="button" class="primary block" data-act="viewProduct" data-id="${p.id}">${t('showroom.details')}</button>
    </div>
  </article>`;
}
function carouselView() {
  const slides = [
    { title: t('shop.title'), body: t('shop.subtitle'), image: '/banners/home-care.svg', cta: t('shop.carouselCta') },
    { title: t('shop.slide2Title'), body: t('shop.slide2Body'), image: '/banners/personal-care.svg', cta: t('shop.carouselCta') },
    { title: t('shop.slide3Title'), body: t('shop.slide3Body'), image: '/banners/auto-care.svg', cta: t('shop.carouselCta') },
  ];
  return `<section class="hero-carousel" id="home-carousel" role="region" aria-roledescription="carousel" aria-label="${t('shop.carouselLabel')}">
      ${slides.map((slide, i) => `<article class="carousel-slide" data-slide aria-roledescription="slide" aria-label="${t('shop.slideLabel', { n: i + 1, total: slides.length })}" ${i === heroIndex ? '' : 'hidden'}>
        <img class="carousel-art" src="${slide.image}" alt="" aria-hidden="true">
        <div class="carousel-copy"><span class="chip">SOKOGO / MARKETPLACE</span><h1>${esc(slide.title)}</h1><p>${esc(slide.body)}</p><a class="btn hero-link" href="#/shop">${esc(slide.cta)}${icon('arrowRight', 17)}</a></div>
      </article>`).join('')}
      <div class="carousel-controls">
        <button type="button" class="carousel-arrow" data-act="carouselPrev" aria-label="${t('shop.carouselPrev')}">${icon('chevronLeft', 20)}</button>
        <div class="carousel-dots">${slides.map((_, i) => `<button type="button" data-act="carouselGo" data-id="${i}" data-slide-dot aria-label="${t('shop.slideLabel', { n: i + 1, total: slides.length })}" ${i === heroIndex ? 'aria-current="true"' : ''}></button>`).join('')}</div>
        <button type="button" class="carousel-arrow" data-act="carouselNext" aria-label="${t('shop.carouselNext')}">${icon('chevronRight', 20)}</button>
      </div>
    </section>`;
}
function categorySection() {
  const categories = catalogCategories();
  if (!categories.length) return '';
  return `<section class="category-section" aria-labelledby="category-title"><div class="section-heading"><div><p class="eyebrow">${t('shop.categories')}</p><h2 id="category-title">${t('shop.categoryHeading')}</h2></div></div>
    <div class="category-rail">${categories.map(value => `<button type="button" class="category-shortcut" data-act="setCategory" data-id="${esc(value)}">${icon(categoryIcon(value), 22)}<span>${esc(categoryLabel(value))}</span>${icon('arrowRight', 16)}</button>`).join('')}</div>
  </section>`;
}
function featuredSection() {
  const featured = [...state.products].sort((a, b) => (Number(b.promoPct) || 0) - (Number(a.promoPct) || 0)).slice(0, 3);
  if (!featured.length) return '';
  return `<section class="featured-section"><div class="section-heading"><div><p class="eyebrow">${icon('sparkle', 15)}${t('shop.featured')}</p><h2>${t('shop.featuredTitle')}</h2><p class="muted">${t('shop.featuredIntro')}</p></div><a class="text-link" href="#/shop">${t('shop.viewAll')}${icon('arrowRight', 17)}</a></div><div class="featured-grid">${featured.map(p => productCard(p, true)).join('')}</div></section>`;
}
function liveMarketplaceSection() {
  const products = state.products;
  const categories = catalogCategories();
  const stock = products.reduce((total, product) => total + product.variants.reduce((sum, variant) => sum + Math.max(0, Number(variant.stock) || 0), 0), 0);
  const spotlight = [...products].sort((a, b) => (Number(b.purchaseCount) || 0) - (Number(a.purchaseCount) || 0)).slice(0, 3);
  const floatingCards = spotlight.map((product, index) => {
    const variant = product.variants.find(item => item.stock > 0) || product.variants[0];
    const image = product.imageUrl || variant?.imageUrl;
    return `<button type="button" class="market-float-card market-float-${index + 1}" data-act="viewProduct" data-id="${product.id}">${image ? `<img src="${esc(image)}" alt="" loading="lazy">` : icon(productIcon(product), 28)}<span><b>${esc(product.name)}</b><small>${esc(categoryLabel(product.category))}</small></span></button>`;
  }).join('');
  return `<section class="home-live-market" data-home-motion>
    <div class="live-market-glow live-market-glow-one"></div><div class="live-market-glow live-market-glow-two"></div>
    <div class="live-market-copy"><p class="eyebrow"><span class="pulse-dot"></span>${t('home.liveEyebrow')}</p><h2>${t('home.liveTitle')}</h2><p>${t('home.liveBody')}</p><a class="btn market-cta" href="#/shop">${t('home.liveBrowse')}${icon('arrowRight', 17)}</a></div>
    <div class="market-stage" aria-label="${esc(t('home.livePulse'))}"><div class="market-orbit market-orbit-one"></div><div class="market-orbit market-orbit-two"></div><div class="market-stage-core"><img src="/sokogo-icon.svg" alt="Sokogo" loading="lazy"><span>${t('home.livePulse')}</span><b>${products.length}</b><small>${t('home.liveProducts')}</small></div>${floatingCards}</div>
    <div class="market-metrics"><div><b data-live-counter="${categories.length}">0</b><span>${t('home.liveCategories')}</span></div><div><b data-live-counter="${products.length}">0</b><span>${t('home.liveProducts')}</span></div><div><b data-live-counter="${stock}">0</b><span>${t('home.liveStock')}</span></div></div>
  </section>
  <section class="home-marketplace-grid" data-home-motion><article><span class="market-card-icon">${icon('store', 22)}</span><div><h3>${t('home.livePickup')}</h3><p>${t('home.livePickupBody')}</p></div><a href="#/cart" aria-label="${esc(t('home.livePickup'))}">${icon('arrowRight', 18)}</a></article><article><span class="market-card-icon">${icon('gift', 22)}</span><div><h3>${t('home.liveRewards')}</h3><p>${t('home.liveRewardsBody')}</p></div><a href="#/account" aria-label="${esc(t('home.liveRewards'))}">${icon('arrowRight', 18)}</a></article><article><span class="market-card-icon">${icon('shield', 22)}</span><div><h3>${t('home.liveVerified')}</h3><p>${t('home.liveVerifiedBody')}</p></div><a href="#/about" aria-label="${esc(t('home.liveVerified'))}">${icon('arrowRight', 18)}</a></article></section>`;
}
function homeView() {
  return `<div class="home-page">
    ${carouselView()}
    <div class="benefits">
      <span>${icon('store')}${t('shop.direct')}</span><span>${icon('shield')}${t('shop.secure')}</span><span>${icon('gift')}${t('shop.rewards')}</span>
    </div>
    ${liveMarketplaceSection()}
    <section class="home-rewards"><p class="eyebrow">${icon('gift')} SHOP. SHARE. GET REWARDED.</p><h2>${t('ui.extra3')}</h2><p>${t('ui.extra4')}</p><p>${t('ui.extra5')}</p><a class="btn primary" href="#/account">Explore my rewards ${icon('arrowRight')}</a></section><a class="btn showroom-assistant-link" href="#/merchandiser">${t('showroom.assistant')}</a>${categorySection()}
    ${featuredSection()}
    <section class="home-story">
      <div class="home-story-copy"><p class="eyebrow">${icon('sparkle', 15)}${t('home.storyEyebrow')}</p><h2>${t('home.storyTitle')}</h2><p>${t('home.storyBody')}</p><a class="text-link" href="#/about">${t('home.learnMore')}${icon('arrowRight', 17)}</a></div>
      <div class="home-steps">${[['search','home.step1Title','home.step1Body'],['cart','home.step2Title','home.step2Body'],['shield','home.step3Title','home.step3Body']].map(([symbol,title,body],i)=>`<article><span class="step-number">0${i+1}</span><span class="step-icon">${icon(symbol,22)}</span><div><h3>${t(title)}</h3><p>${t(body)}</p></div></article>`).join('')}</div>
    </section>
    <section class="home-cta"><div><p class="eyebrow">${t('home.ctaEyebrow')}</p><h2>${t('home.ctaTitle')}</h2><p>${t('home.ctaBody')}</p></div><a class="btn primary" href="#/shop">${t('shop.viewAll')}${icon('arrowRight',17)}</a></section>
  </div>`;
}
function bindHomeMotion() {
  homeMotionObserver?.disconnect();
  const elements = [...document.querySelectorAll('[data-home-motion]')];
  const counters = [...document.querySelectorAll('[data-live-counter]')];
  if (!elements.length) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reveal = element => {
    element.classList.add('is-visible');
    if (!element.dataset.motionDone) element.dataset.motionDone = 'true';
  };
  const animateCounter = node => {
    const target = Number(node.dataset.liveCounter) || 0;
    if (node.dataset.counted || reduce) { node.textContent = target.toLocaleString(LOCALE_TAG[lang]); node.dataset.counted = 'true'; return; }
    node.dataset.counted = 'true';
    const started = performance.now();
    const step = now => {
      const progress = Math.min(1, (now - started) / 900);
      const eased = 1 - Math.pow(1 - progress, 3);
      node.textContent = Math.round(target * eased).toLocaleString(LOCALE_TAG[lang]);
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if (reduce || !('IntersectionObserver' in window)) { elements.forEach(reveal); counters.forEach(animateCounter); return; }
  homeMotionObserver = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    reveal(entry.target);
    entry.target.querySelectorAll('[data-live-counter]').forEach(animateCounter);
    homeMotionObserver?.unobserve(entry.target);
  }), { threshold: .16 });
  elements.forEach(element => homeMotionObserver.observe(element));
}
function shopView() {
  const filtered = state.products.filter(p =>
    (category === 'all' || p.category === category) &&
    `${p.name} ${p.description}`.toLowerCase().includes(search.toLowerCase())
  );
  const cards = state.products.map(p => {
    const matches = (category === 'all' || p.category === category) &&
      `${p.name} ${p.description}`.toLowerCase().includes(search.toLowerCase());
    return productCard(p, false, !matches);
  }).join('');
  return `<div class="shop-page">
    <section class="shop-intro"><div><p class="eyebrow">${icon('store',15)}${t('shop.catalogEyebrow')}</p><h1>${t('shop.pageTitle')}</h1><p>${t('shop.pageIntro')}</p></div><span class="shop-intro-art">${icon('bottle',54)}</span></section>
    <div class="shop-toolbar"><form data-form="search" class="search">${icon('search', 19)}<input name="q" type="search" placeholder="${t('shop.search')}" value="${esc(search)}"><button>${t('shop.search')}</button></form><label class="shop-category-filter">${icon('grid',18)}<select id="category" aria-label="${t('shop.categories')}"><option value="all" ${category==='all'?'selected':''}>${t('loyalty.allProducts')}</option>${catalogCategories().map(c=>`<option value="${esc(c)}" ${c===category?'selected':''}>${esc(categoryLabel(c))}</option>`).join('')}</select></label></div>
    <div class="shop-result-heading"><h2>${t('shop.catalogTitle')}</h2><span data-shop-count>${t('shop.productCount', { n: filtered.length })}</span></div>
    <div class="grid" data-shop-results>${cards}</div>
    <div class="empty" data-shop-empty ${filtered.length ? 'hidden' : ''}>${icon('box', 42)}<p>${esc(t('shop.empty'))}</p></div>
  </div>`;
}
function updateShopFilters() {
  const results = document.querySelector('[data-shop-results]');
  if (!results) return;
  const query = search.trim().toLowerCase();
  let visible = 0;
  for (const card of results.querySelectorAll('.product-card')) {
    const matches = (category === 'all' || card.dataset.shopCategory === category) &&
      card.dataset.shopSearch.includes(query);
    card.hidden = !matches;
    if (matches) visible++;
  }
  const count = document.querySelector('[data-shop-count]');
  if (count) count.textContent = t('shop.productCount', { n: visible });
  const empty = document.querySelector('[data-shop-empty]');
  if (empty) empty.hidden = visible > 0;
}
function aboutView() {
  return `<article class="content-page about-page">
    <header class="content-hero"><p class="eyebrow">${icon('sparkle',15)}${t('about.eyebrow')}</p><h1>${t('about.title')}</h1><p>${t('about.intro')}</p><a class="btn primary" href="#/shop">${t('shop.viewAll')}${icon('arrowRight',17)}</a></header>
    <section class="about-grid">
      <article class="about-card">${icon('bottle',26)}<h2>${t('about.categoriesTitle')}</h2><p>${t('about.categoriesBody')}</p></article>
      <article class="about-card">${icon('tag',26)}<h2>${t('about.valueTitle')}</h2><p>${t('about.valueBody')}</p></article>
      <article class="about-card">${icon('shield',26)}<h2>${t('about.ordersTitle')}</h2><p>${t('about.ordersBody')}</p></article>
    </section>
    <section class="about-guidance"><div><p class="eyebrow">${t('about.guidanceEyebrow')}</p><h2>${t('about.guidanceTitle')}</h2><p>${t('about.guidanceBody')}</p></div><a class="btn" href="#/faq">${icon('help',18)}${t('nav.faq')}</a></section>
  </article>`;
}
function faqView() {
  const questions = ['order', 'payment', 'delivery', 'returns', 'privacy'];
  return `<article class="content-page faq-page">
    <header class="content-hero faq-hero"><p class="eyebrow">${icon('help',15)}${t('faq.eyebrow')}</p><h1>${t('faq.title')}</h1><p>${t('faq.intro')}</p></header>
    <div class="faq-list">${questions.map((key, i) => `<details class="faq-item" ${i === 0 ? 'open' : ''}><summary><span>${t(`faq.${key}Question`)}</span>${icon('chevronRight',20)}</summary><p>${t(`faq.${key}Answer`)}</p></details>`).join('')}</div>
    <section class="faq-contact">${icon('info',22)}<div><h2>${t('faq.contactTitle')}</h2><p>${t('faq.contactBody')}</p></div><a class="btn" href="#/shop">${t('shop.viewAll')}${icon('arrowRight',17)}</a></section>
  </article>`;
}
function publicFooter() {
  const careLinks = catalogCategories().map(value => [value, categoryIcon(value)]);
  return `<footer class="site-footer"><div class="footer-inner">
    <div class="footer-top">
      <div class="footer-brand"><a href="#/home"><img src="/sokogo-logo.svg" alt="Sokogo Marketplace"></a><p>${t('footer.brandStory')}</p></div>
      <section class="footer-callout"><span class="footer-callout-icon">${icon('sparkle',22)}</span><div><p class="footer-kicker">${t('footer.newHere')}</p><h2>${t('footer.discoverTitle')}</h2><p>${t('footer.discoverBody')}</p><a href="#/shop">${t('footer.explore')}${icon('arrowRight',16)}</a></div></section>
      <section class="footer-help"><span class="footer-callout-icon">${icon('help',22)}</span><div><p class="footer-kicker">${t('footer.needHelp')}</p><h2>${t('footer.helpTitle')}</h2><p>${t('footer.helpBody')}</p><a href="#/faq">${t('nav.faq')}${icon('arrowRight',16)}</a></div></section>
    </div>
    <div class="footer-links-grid">
      <section><h3>${t('footer.support')}</h3><a href="#/faq">${t('nav.faq')}</a><a href="#/account">${t('acc.orders')}</a><a href="#/cart">${t('nav.cart')}</a></section>
      <section><h3>${t('footer.charm')}</h3><a href="#/about">${t('nav.about')}</a><a href="#/shop">${t('nav.shop')}</a><a href="#/faq">${t('footer.payments')}</a></section>
      <section><h3>${t('footer.care')}</h3>${careLinks.map(([category, symbol]) => `<a href="#/shop?category=${encodeURIComponent(category)}">${icon(symbol,16)}${esc(categoryLabel(category))}</a>`).join('')}</section>
    </div>
    <div class="footer-bottom"><p>${t('footer.copyright', { year: new Date().getFullYear() })}</p><p>${t('footer.disclaimer')}</p><a href="#/faq">${t('footer.policies')}${icon('arrowRight',15)}</a></div>
  </div></footer>`;
}

function pickupMapMarkup(pickupLocations, mappedLocations) {
  if (!mappedLocations.length) return `<div class="pickup-map-unavailable">${icon('info',17)}<span>${t('checkout.mapUnavailable')}</span></div>`;
  const latitudes = mappedLocations.map(location => location.latitude), longitudes = mappedLocations.map(location => location.longitude);
  const centerLat = (Math.min(...latitudes) + Math.max(...latitudes)) / 2, centerLon = (Math.min(...longitudes) + Math.max(...longitudes)) / 2;
  const spanLon = Math.max(0.001, Math.max(...longitudes) - Math.min(...longitudes));
  let zoom = 15;
  while (zoom > 5 && spanLon > (360 / 2 ** zoom) * 2.2) zoom--;
  while (zoom < 18 && spanLon < (360 / 2 ** (zoom + 1)) * 0.9) zoom++;
  const n = 2 ** zoom, worldX = lon => ((lon + 180) / 360) * n * 256;
  const worldY = lat => ((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2) * n * 256;
  const centerX = worldX(centerLon), centerY = worldY(centerLat), centerTileX = Math.floor(centerX / 256), centerTileY = Math.floor(centerY / 256);
  const tiles = [];
  for (let tileY = centerTileY - 1; tileY <= centerTileY + 1; tileY++) {
    for (let tileX = centerTileX - 1; tileX <= centerTileX + 1; tileX++) {
      const wrappedX = ((tileX % n) + n) % n;
      const tileHost = ['a', 'b', 'c', 'd'][Math.abs(tileX + tileY) % 4];
      tiles.push(`<img class="pickup-map-tile" src="https://${tileHost}.basemaps.cartocdn.com/light_all/${zoom}/${wrappedX}/${tileY}.png" data-tile-z="${zoom}" data-tile-x="${wrappedX}" data-tile-y="${tileY}" data-tile-fallback="0" alt="" loading="eager" decoding="async" style="left:calc(50% + ${tileX * 256 - centerX}px);top:calc(50% + ${tileY * 256 - centerY}px)">`);
    }
  }
  const markers = mappedLocations.map(location => {
    const left = worldX(location.longitude) - centerX, top = worldY(location.latitude) - centerY;
    const selected = String(pickupLocations[0]?.id) === String(location.id);
    return `<button type="button" class="pickup-map-marker ${selected ? 'selected' : ''}" data-pickup-map-select="${location.id}" style="left:calc(50% + ${left.toFixed(2)}px);top:calc(50% + ${top.toFixed(2)}px)" title="${esc(location.name)}" aria-label="${esc(location.name)}" aria-pressed="${selected}">${icon('store',17)}</button>`;
  }).join('');
  const mapLink = `https://www.openstreetmap.org/?mlat=${centerLat.toFixed(6)}&mlon=${centerLon.toFixed(6)}#map=${zoom}/${centerLat.toFixed(6)}/${centerLon.toFixed(6)}`;
  return `<div class="pickup-map-section"><div class="pickup-map-heading"><b>${t('checkout.mapTitle')}</b><small>${t('checkout.mapHint')}</small></div><div class="pickup-map" role="group" aria-label="${t('checkout.mapTitle')}"><div class="pickup-map-stage">${tiles.join('')}</div><div class="pickup-map-markers">${markers}</div><a class="pickup-map-attribution" href="${mapLink}" target="_blank" rel="noopener noreferrer">© OpenStreetMap · © CARTO</a></div></div>`;
}

// ---------- cart ----------
function cartView() {
  if (!state.cart.length) return `<section class="cart-empty box"><span>${icon('cart', 34)}</span><h1>${t('cart.empty')}</h1><p>${t('cart.emptyHint')}</p><a class="btn primary" href="#/shop">${t('cart.browse')}${icon('arrowRight',17)}</a></section>`;
  let subtotal = 0;
  let itemCount = 0;
  let canCheckout = true;
  const lines = state.cart.map(c => {
    const p = state.products.find(pr => pr.variants.some(v => v.id === c.variantId));
    const v = p?.variants.find(x => x.id === c.variantId);
    if (!p || !v) {
      canCheckout = false;
      return `<article class="cart-line cart-line-invalid"><span>${icon('box',24)}</span><p>${t('err.invalid_variant')}</p><button class="ghost danger" data-act="rm" data-id="${c.variantId}">${t('cart.remove')}</button></article>`;
    }
    subtotal += v.priceNowKes * c.qty;
    itemCount += c.qty;
    if (v.stock < c.qty) canCheckout = false;
    return `<article class="cart-line">
      <div class="cart-product-art">${v.imageUrl ? `<img data-product-image data-fallback="${productIcon(p)}" src="${esc(v.imageUrl)}" alt="${esc(p.name)} · ${esc(v.groupName||'')} · ${esc(v.label)}" loading="lazy">` : icon(productIcon(p), 30)}</div>
      <div class="cart-product-info">
        <div class="cart-product-heading"><div><h3><a href="#/product?id=${p.id}&variant=${v.id}">${esc(p.name)}</a></h3><div class="cart-selection-labels"><span><small>${t('sheet.groupName')}</small><b>${esc(v.groupName||t('showroom.defaultGroup'))}</b></span><span><small>${t('sheet.sizeShort')}</small><b>${esc(v.label)}</b></span></div><small class="cart-option-id">${t('sheet.optionRef')}: #${v.id}</small></div><b class="cart-line-total">${money(v.priceNowKes * c.qty)}</b></div>
        <div class="cart-product-meta"><span>${money(v.priceNowKes)} <span class="muted">${t('cart.each')}</span></span><span class="stock-indicator ${v.stock >= c.qty ? 'available' : 'unavailable'}">${v.stock >= c.qty ? icon('check',14) : icon('info',14)}${v.stock >= c.qty ? t('cart.stockAvailable', { n: v.stock }) : t('cart.outOfStock')}</span></div>
        <div class="cart-line-actions"><div class="qty cart-qty">
          <button class="ghost" data-act="qty" data-id="${c.variantId}" data-d="-1" aria-label="${t('cart.decrease')}">−</button>
          <span aria-live="polite">${c.qty}</span>
          <button class="ghost" data-act="qty" data-id="${c.variantId}" data-d="1" aria-label="${t('cart.increase')}">+</button>
        </div><button class="cart-remove" data-act="rm" data-id="${c.variantId}">${t('cart.remove')}</button></div>
      </div>
    </article>`;
  }).join('');
  const signed = !!state.user;
  const deliveryFee = Number(state.settings?.deliveryFeeKes || 0);
  const vouchers = (state.loyaltyData?.wallet?.vouchers || []).filter(v => v.status === 'issued' && Date.parse(v.expiresAt) > Date.now());
  const selectedVoucher = vouchers.find(v => String(v.id) === String(state.selectedVoucherId));
  const pickupLocations = Array.isArray(state.pickupLocations) ? state.pickupLocations : [];
  const pickupDefault = pickupLocations.length > 0;
  const checkoutDeliveryFee = pickupDefault ? 0 : deliveryFee;
  const discount = !selectedVoucher ? 0
    : selectedVoucher.type === 'fixed_discount' ? Math.min(subtotal + checkoutDeliveryFee, selectedVoucher.value)
      : selectedVoucher.type === 'percentage_discount' ? Math.min(subtotal, Math.round(subtotal * selectedVoucher.value / 100))
        : selectedVoucher.type === 'free_delivery' ? checkoutDeliveryFee : 0;
  const total = Math.max(0, subtotal + checkoutDeliveryFee - discount);
  const pickupCards = pickupLocations.length
    ? pickupLocations.map(location => `<label class="fulfillment-location-card"><input type="radio" name="pickupLocationId" value="${location.id}" ${pickupDefault && pickupLocations[0].id === location.id ? 'checked' : ''} required><span><b>${esc(location.name)}</b><small>${esc(location.address || t('checkout.locationReady'))}</small><em>${t('checkout.authorizedVendor')}</em></span></label>`).join('')
    : `<div class="fulfillment-empty">${icon('info',17)}<span>${t('checkout.noPickupLocations')}</span></div>`;
  const mappedLocations = pickupLocations.map(location => ({ ...location, latitude: Number(location.latitude), longitude: Number(location.longitude) })).filter(location => Number.isFinite(location.latitude) && Number.isFinite(location.longitude));
  const mapMarkup = pickupMapMarkup(pickupLocations, mappedLocations);
  return `<div class="cart-page">
    <header class="cart-page-heading"><div><p class="eyebrow">${icon('cart',15)}${t('cart.eyebrow')}</p><h1>${t('cart.title')}</h1><p>${t('cart.pageIntro')}</p></div><a class="cart-continue" href="#/shop">${icon('arrowRight',16)}${t('cart.continueShopping')}</a></header>
    <div class="cart-checkout-layout">
      <section class="cart-items-panel">
        <header class="cart-panel-heading"><div><h2>${t('cart.itemsHeading')}</h2><p>${t('cart.itemCount', { n: itemCount })}</p></div><span class="cart-count">${itemCount}</span></header>
        <div class="cart-lines">${lines}</div>
        <section class="cart-next-steps" aria-labelledby="cart-next-title">
          <p class="eyebrow">${t('cart.nextEyebrow')}</p><h2 id="cart-next-title">${t('cart.nextTitle')}</h2>
          <div class="cart-next-grid">${[['cart','cart.next1Title','cart.next1Body'],['info','cart.next2Title','cart.next2Body'],['shieldLock','cart.next3Title','cart.next3Body']].map(([symbol,title,body],i)=>`<article><span class="cart-step-icon">${icon(symbol,18)}</span><div><small>0${i+1}</small><h3>${t(title)}</h3><p>${t(body)}</p></div></article>`).join('')}</div>
        </section>
        ${canCheckout ? '' : `<p class="checkout-unavailable">${icon('info',18)}${t('cart.unavailable')}</p>`}
      </section>
      <aside class="cart-summary summary" data-cart-subtotal="${subtotal}" data-cart-config-fee="${deliveryFee}">
        <div class="cart-summary-heading"><span class="checkout-mark">${icon('receipt',19)}</span><div><p class="eyebrow">${t('cart.checkoutEyebrow')}</p><h2>${t('cart.checkoutHeading')}</h2></div></div>
        <div class="cart-total-row"><span>${t('cart.subtotal')}</span><strong>${money(subtotal)}</strong></div>
        <div class="cart-total-row" data-delivery-fee-row ${checkoutDeliveryFee ? '' : 'hidden'}><span>${t('cart.deliveryFee')}</span><strong data-delivery-fee-value>${money(checkoutDeliveryFee)}</strong></div>
        <div class="cart-total-row loyalty-discount" data-cart-discount-row ${discount ? '' : 'hidden'}><span>${t('loyalty.discount')}</span><strong data-cart-discount-value>−${money(discount)}</strong></div>
        <div class="cart-total-row grand-total"><span>${t('cart.total')}</span><strong data-cart-grand-total>${money(total)}</strong></div>
        <div class="cart-detail-note">${icon('info',17)}<p>${t('cart.deliveryNote')} <a href="#/faq">${t('cart.learnMore')}</a></p></div>
        ${signed
          ? `<form class="form cart-checkout-form" data-form="checkout">
              <section class="checkout-fulfillment" aria-labelledby="fulfillment-title">
                <div class="checkout-section-heading"><p class="eyebrow">${t('checkout.step')}</p><h3 id="fulfillment-title">${t('checkout.heading')}</h3><p>${t('checkout.subheading')}</p></div>
                <div class="fulfillment-modes" role="radiogroup" aria-label="${t('checkout.heading')}">
                  <label class="fulfillment-mode"><input type="radio" name="fulfillmentType" value="pickup" data-fulfillment-mode ${pickupDefault ? 'checked' : ''} ${pickupDefault ? '' : 'disabled'}><span>${icon('store',18)}<b>${t('checkout.pickup')}</b><small>${t('checkout.pickupHint')}</small></span></label>
                  <label class="fulfillment-mode"><input type="radio" name="fulfillmentType" value="delivery" data-fulfillment-mode ${pickupDefault ? '' : 'checked'}><span>${icon('home',18)}<b>${t('checkout.delivery')}</b><small>${t('checkout.deliveryHint')}</small></span></label>
                </div>
                <div class="fulfillment-panel" data-fulfillment-panel="pickup" ${pickupDefault ? '' : 'hidden'}>
                  <div class="fulfillment-panel-heading"><b>${t('checkout.chooseVendor')}</b><small>${t('checkout.vendorHelp')}</small></div>
                  ${mapMarkup}
                  <div class="fulfillment-location-grid">${pickupCards}</div>
                </div>
                <div class="fulfillment-panel" data-fulfillment-panel="delivery" ${pickupDefault ? 'hidden' : ''}>
                  <div class="grid2 checkout-detail-grid"><label>${t('checkout.phone')}<input name="deliveryPhone" type="tel" maxlength="40" value="${esc(state.user.phone || '')}" data-delivery-field ${pickupDefault ? '' : 'required'} placeholder="${t('checkout.phoneHint')}"></label><label>${t('checkout.town')}<input name="deliveryTown" maxlength="120" data-delivery-field ${pickupDefault ? '' : 'required'} placeholder="${t('checkout.townHint')}"></label></div>
                  <label>${t('checkout.address')}<textarea name="deliveryAddress" maxlength="500" data-delivery-field ${pickupDefault ? '' : 'required'} placeholder="${t('checkout.addressHint')}"></textarea></label>
                  <label>${t('checkout.instructions')}<textarea name="deliveryInstructions" maxlength="300" data-delivery-field placeholder="${t('checkout.instructionsHint')}"></textarea></label>
                </div>
                <input type="hidden" name="delivery" value="">
              </section>
              ${vouchers.length ? `<label>${t('loyalty.applyVoucher')}<select name="voucherId" data-voucher-select><option value="">${t('loyalty.noVoucher')}</option>${vouchers.map(v => `<option value="${v.id}" ${String(v.id) === String(state.selectedVoucherId) ? 'selected' : ''}>${esc(v.name)} · ${esc(v.code)}</option>`).join('')}</select></label>` : ''}
              ${!state.user.referredBy ? `<details class="cart-referral"><summary>${icon('gift',16)}${t('cart.referralPrompt')}</summary><label>${t('auth.refCode')}<input name="ref" value="${esc(pendingRef)}" autocomplete="off"></label></details>` : ''}
              <div class="cart-payment-note"><span>${icon('shield',18)}</span><div><b>${t('cart.paymentHeading')}</b><p>${esc(state.demo ? t('order.demo') : (state.settings.paymentInstructions || t('order.manual')))}</p></div></div>
              <button class="primary block cart-submit" ${canCheckout ? '' : 'disabled'}>${t('cart.checkout')}${icon('arrowRight',18)}</button>
            </form>`
          : `<div class="cart-signin-note"><span>${icon('user',19)}</span><div><b>${t('cart.signinTitle')}</b><p>${t('cart.signinFirst')}</p><small>${t('cart.signinHint')}</small></div></div><a class="btn primary block cart-submit" href="#/login">${t('nav.login')}${icon('arrowRight',18)}</a>`}
      </aside>
    </div>
  </div>`;
}

// ---------- account ----------
function orderFulfillmentMarkup(order) {
  const pickup = order.fulfillmentType === 'pickup';
  const title = pickup ? t('checkout.pickup') : t('checkout.delivery');
  const detail = pickup ? [order.pickupLocationName, order.pickupLocationAddress].filter(Boolean).join(' · ') : [order.deliveryPhone, order.deliveryTown, order.deliveryAddress].filter(Boolean).join(' · ');
  const extra = pickup ? '' : order.deliveryInstructions;
  return `<div class="order-fulfillment"><b>${esc(title)}</b><span>${esc(detail || order.delivery || '—')}</span>${extra ? `<small>${esc(extra)}</small>` : ''}</div>`;
}
async function accountView() {
  const [ref, ord, loyaltyResponse] = await Promise.all([
    api('GET', `/api/referrals?lang=${lang}`),
    api('GET', `/api/orders?lang=${lang}`),
    api('GET', '/api/loyalty'),
  ]);
  state.loyaltyData = loyaltyResponse;
  const u = state.user;
  const wallet = loyaltyResponse.wallet;
  const progress = ref.progress.map(p => {
    const prod=state.products.find(x=>x.id===p.productId), variants=(prod?.variants||[]).filter(v=>v.stock>=p.rewardUnits);
    const bar=(n,label)=>`<div class="row"><small>${label}</small><b>${n}/${p.required}</b></div><div class="bar"><i style="width:${Math.min(100,n/p.required*100)}%"></i></div>`;
    return `<div class="box reward-card"><div class="row"><h3>${esc(p.productName)}</h3><span class="badge ${p.available?'ok':'off'}">${p.available?`${p.available} ${t('acc.ready')}`:p.capped?t('err.reward_limit'):!p.enabled?t('err.rewards_paused'):t('acc.progress')}</span></div>${bar(p.referred,t('acc.refProgress'))}${p.ownCounts?bar(p.own,t('acc.ownProgress')):''}${p.mixed?bar(p.count,t('acc.mixed')):''}${!p.eligible?`<small>${t('acc.buyFirst')}</small>`:''}${p.available&&variants.length?`<form class="form" data-form="claim" data-id="${p.productId}"><label>${t('shop.small')}<select name="variantId">${variants.map(v=>`<option value="${v.id}">${esc(v.label)} (${v.stock})</option>`).join('')}</select></label><label>${t('order.delivery')}<textarea name="delivery" maxlength="500" required></textarea></label><button class="primary">${t('acc.claim')} · ${p.rewardUnits}×</button></form>`:p.available?`<small>${t('err.out_of_stock')}</small>`:''}</div>`;
  }).join('');
  const orders = ord.orders.map(o => `<div class="box">
      <div class="row"><b>#${o.id}</b><small>${when(o.createdAt)}</small></div><div class="row"><span class="badge off">${t('status.'+o.status)}</span><span class="badge ${o.paymentStatus==='paid'||o.paymentStatus==='free'?'ok':'off'}">${t('payment.'+o.paymentStatus)}</span></div>
      ${o.items.map(i => `<div class="row" style="margin-top:6px"><span>${i.qty}× ${esc(i.productName)} · ${esc(i.fragrance||t('showroom.defaultGroup'))} · ${esc(i.variantLabel)}</span>${i.isFree ? `<span class="badge ok">${t('acc.free')}</span>` : `<span>${money(i.unitPriceKes * i.qty)}</span>`}</div>`).join('')}
      ${orderFulfillmentMarkup(o)}${o.paymentStatus==='pending'?`<form class="form" data-form="paymentRef" data-id="${o.id}"><p class="muted">${esc(state.settings.paymentInstructions||t('order.manual'))}</p><label>${t('order.reference')}<input name="reference" value="${esc(o.paymentRef||'')}" required maxlength="100"></label><button>${t('order.submitRef')}</button><button type="button" class="ghost danger" data-act="cancelOrder" data-id="${o.id}">${t('order.cancel')}</button></form>`:''}
      ${o.totalKes ? `<div class="row" style="margin-top:8px"><small></small><b>${money(o.totalKes)}</b></div>` : ''}
    </div>`).join('');
  const loyaltyRewards = loyaltyResponse.rewards.map(reward => {
    const product = reward.product_id ? state.products.find(item => item.id === reward.product_id) : null;
    const variants = (product?.variants || []).filter(variant => variant.stock > 0);
    const description = reward.reward_type === 'fixed_discount' ? money(reward.discount_value)
      : reward.reward_type === 'percentage_discount' ? `${reward.discount_value}%`
        : reward.reward_type === 'free_product' ? (product?.name || t('loyalty.freeProduct'))
          : t('loyalty.freeDelivery');
    return `<article class="loyalty-reward-card"><span class="loyalty-reward-icon">${icon(reward.reward_type === 'free_product' ? 'box' : 'gift',22)}</span>
      <div><h3>${esc(reward.name)}</h3><p>${esc(reward.description || description)}</p><small>${esc(description)} · ${Number(reward.points_cost).toLocaleString(LOCALE_TAG[lang])} ${t('loyalty.points')}</small></div>
      <form class="loyalty-redeem-form" data-form="loyaltyRedeem" data-id="${reward.id}">
        ${reward.reward_type === 'free_product' ? `<label>${t('shop.small')}<select name="variantId" required>${variants.map(variant => `<option value="${variant.id}">${esc(variant.label)} · ${variant.stock}</option>`).join('')}</select></label>` : ''}
        <button class="primary" ${reward.reward_type === 'free_product' && !variants.length ? 'disabled' : ''}>${t('loyalty.redeem')} · ${Number(reward.points_cost).toLocaleString(LOCALE_TAG[lang])}</button>
      </form></article>`;
  }).join('');
  const vouchers = wallet.vouchers.map(voucher => `<div class="loyalty-voucher"><div><b>${esc(voucher.name)}</b><small>${esc(voucher.code)} · ${t(`loyalty.voucherStatus.${voucher.status}`)}</small></div><small>${t('loyalty.expires')} ${esc(when(voucher.expiresAt))}</small></div>`).join('');
  const ledger = wallet.ledger.map(entry => `<div class="loyalty-ledger-row"><div><b>${esc(entry.description || t(`loyalty.entry.${entry.type}`))}</b><small>${esc(when(entry.createdAt))} · ${t(`loyalty.entryStatus.${entry.status}`)}</small></div><strong class="${entry.points > 0 ? 'points-positive' : 'points-negative'}">${entry.points > 0 ? '+' : ''}${Number(entry.points).toLocaleString(LOCALE_TAG[lang])}</strong></div>`).join('');
  const notifications = wallet.notifications.map(note => `<div class="loyalty-notification ${note.readAt ? '' : 'unread'}"><span>${icon(note.kind === 'referral' ? 'users' : 'sparkle',17)}</span><div><b>${esc(note.title)}</b><small>${esc(note.message)} · ${esc(when(note.createdAt))}</small></div>${note.readAt ? '' : `<button type="button" class="ghost" data-act="markLoyaltyRead" data-id="${note.id}" aria-label="${t('loyalty.markRead')}">${icon('check',16)}</button>`}</div>`).join('');
  const referralWallet = wallet.referrals.map(item => `<div class="loyalty-referral-row"><span>${esc(item.name)}</span><span class="badge ${item.status === 'rewarded' ? 'ok' : 'off'}">${t(`loyalty.referralStatus.${item.status}`)}</span></div>`).join('');
  return `<div class="page-head"><div><h2>${t('acc.hi', { name: esc(u.name.split(' ')[0]) })}</h2></div><button data-act="logout">${t('nav.logout')}</button></div>
  <section class="loyalty-wallet">
    <div class="loyalty-wallet-hero"><span class="loyalty-wallet-mark">${icon('sparkle',26)}</span><div><p class="eyebrow">${t('loyalty.wallet')}</p><h2>${Number(wallet.balance).toLocaleString(LOCALE_TAG[lang])} ${t('loyalty.points')}</h2><p>${t('loyalty.pendingPoints', { n: Number(wallet.pending).toLocaleString(LOCALE_TAG[lang]) })}</p></div></div>
    ${wallet.suspended ? `<p class="loyalty-suspended">${icon('info',17)}${t('loyalty.accountSuspended')}</p>` : ''}
    <div class="loyalty-wallet-columns">
      <section><div class="loyalty-section-title"><div><p class="eyebrow">${t('loyalty.marketplace')}</p><h3>${t('loyalty.rewards')}</h3></div></div>
        <div class="loyalty-reward-grid">${loyaltyRewards || `<p class="muted">${t('loyalty.noRewards')}</p>`}</div>
      </section>
      <section><div class="loyalty-section-title"><div><p class="eyebrow">${t('loyalty.yourVouchers')}</p><h3>${t('loyalty.vouchers')}</h3></div></div>
        <div class="loyalty-voucher-list">${vouchers || `<p class="muted">${t('loyalty.noVouchers')}</p>`}</div>
        <details class="account-history"><summary>${t('loyalty.pointsHistory')} <span class="badge">${wallet.ledger.length}</span></summary><div class="loyalty-ledger-list">${ledger || `<p class="muted">${t('loyalty.noActivity')}</p>`}</div></details>
      </section>
    </div>
    <details class="loyalty-notifications"><summary>${icon('mail',17)}${t('loyalty.notifications')} <span>${wallet.notifications.filter(note => !note.readAt).length}</span></summary>
      <div class="loyalty-notification-list">${notifications || `<p class="muted">${t('loyalty.noNotifications')}</p>`}</div>
    </details>
  </section>
  <section class="box account-referral-card">
    <small>${t('acc.code')}</small><br>
    <span class="code">${esc(ref.code)}</span>
    <div class="share-row">
      <button class="primary dynamic-button" data-act="copy" data-text="${esc(ref.code)}"><span class="button-content" data-button-content>${icon('copy', 16)}<span>${t('acc.copy')}</span></span></button>
      <button data-act="share" data-text="${esc(`${location.origin}/?ref=${encodeURIComponent(ref.code)}`)}">${t('acc.share')}</button>
    </div>
    <p class="muted" style="margin:14px 0 0">${t(ref.mixed?'acc.ruleMixed':'acc.ruleSeparate', { n: ref.required, units: ref.rewardUnits })} ${ref.maxRewards?` · ${t('acc.cap',{n:ref.maxRewards})}`:''}</p>
  </section>
  <div class="stats">
    <div class="box stat"><small>${t('acc.referred')}</small><b>${ref.referredCount}</b></div>
    <div class="box stat"><small>${t('acc.claimed')}</small><b>${ref.rewardsClaimed}</b></div>
  </div>
  <div class="two">
    <div class="stack">
      <h2>${t('acc.progress')}</h2>
      ${progress || `<div class="box muted">${t('shop.empty')}</div>`}
      <h2>${t('acc.orders')}</h2>
      ${orders ? `<div class="stack">${orders}</div>` : `<div class="box muted">${t('acc.noOrders')}</div>`}
    </div>
    <div class="box">
      <details class="account-referrals"><summary>${t('acc.refList')} <span class="badge">${ref.referrals.length}</span></summary><div class="stack">${ref.referrals.map(r=>`<div class="row"><span>${esc(r.name)}</span><span class="badge ${r.purchases?'ok':'off'}">${t(r.purchases?'acc.purchased':'acc.waiting')}</span></div>`).join('')||`<p class="muted">${t('common.none')}</p>`}</div>
      ${referralWallet ? `<h3 class="loyalty-referral-heading">${t('loyalty.pointsReferrals')}</h3><div class="stack">${referralWallet}</div>` : ''}
      </details><hr><h2>${t('acc.inviteTitle')}</h2>
      <form class="form" data-form="invite">
        <label>Email<textarea name="emails" rows="4" placeholder="friend@example.com, family@example.com"></textarea></label>
        <small>${t('acc.inviteHint')}</small>
        <button class="primary block">${t('acc.invite')}</button>
      </form>
    </div>
  </div>`;
}

// ---------- auth ----------
function authView(mode) {
  const reg = mode === 'register';
  return `<div class="auth box">
    <h2>${reg ? t('auth.register') : t('auth.login')}</h2>
    <p class="muted">${reg ? t('auth.sub.register') : t('auth.sub.login')}</p>
    <form class="form" data-form="${reg ? 'register' : 'login'}">
      ${reg ? `<label>${t('auth.name')}<input name="name" required autocomplete="name"></label>
        <label>${t('auth.phone')}<input name="phone" type="tel" autocomplete="tel"></label>` : ''}
      <label>${t('auth.email')}<input name="email" type="email" required autocomplete="email"></label>
      <label for="${reg ? 'register' : 'login'}-password">${t('auth.password')}</label>
      <span class="password-control"><input id="${reg ? 'register' : 'login'}-password" name="password" type="password" required minlength="${reg ? 8 : 1}" autocomplete="${reg ? 'new-password' : 'current-password'}"><button type="button" class="password-toggle" data-act="togglePassword" aria-label="${t('auth.showPassword')}" aria-pressed="false">${icon('eye', 19)}</button></span>
      ${reg ? `<label>${t('auth.refCode')}<input name="ref" value="${esc(pendingRef)}" autocapitalize="characters"></label>` : ''}
      <button class="primary block">${t('auth.submit')}</button><button type="button" class="ghost" data-act="resendVerification">${t('auth.resendVerification')}</button>
    </form>
    <p style="text-align:center;margin:16px 0 0"><a href="#/login?mode=${reg ? 'login' : 'register'}" class="muted">${reg ? t('auth.toLogin') : t('auth.toRegister')}</a></p>
  </div>`;
}
function adminLoginView() {
  return `<div class="auth box"><span class="chip">${t('nav.admin')}</span><h2>${t('admin.login')}</h2><p class="muted">${t('admin.loginHint')}</p>
    <form class="form" data-form="adminLogin">
      <label>${t('auth.email')}<input name="email" type="email" required></label>
      <label for="admin-password">${t('auth.password')}</label>
      <span class="password-control"><input id="admin-password" name="password" type="password" required autocomplete="current-password"><button type="button" class="password-toggle" data-act="togglePassword" aria-label="${t('auth.showPassword')}" aria-pressed="false">${icon('eye', 19)}</button></span>
      <button class="primary block">${t('auth.submit')}</button><button type="button" class="ghost" data-act="resendVerification">${t('auth.resendVerification')}</button>
    </form><a class="auth-link" href="#/home">${t('nav.home')}</a></div>`;
}

// ---------- admin ----------
const ADMIN_PAGES = [
  ['distributors', 'users'], ['showroom', 'sparkle'], ['locations', 'store'], ['overview', 'grid'], ['rules', 'gift'], ['loyalty', 'sparkle'], ['commissions', 'receipt'], ['products', 'box'],
  ['promos', 'tag'], ['orders', 'receipt'], ['customers', 'users'], ['audit', 'history'],
];

function normalizedAdminTab(tab) {
  return ADMIN_PAGES.some(([page]) => page === tab) ? tab : 'overview';
}

function adminFrame(tab, body) {
  const cur = normalizedAdminTab(tab);
  const labels = Object.fromEntries(ADMIN_PAGES.map(([page]) => [page, t(`admin.tab.${page}`)]));
  return `<div class="admin-layout">
    <div class="admin-mobile-toolbar"><button type="button" class="admin-menu-toggle" aria-controls="admin-navigation" aria-expanded="false" data-admin-menu><svg class="icon" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg><span>${t('admin.management')}</span></button><span>${labels[cur]}</span></div>
    <button class="admin-menu-backdrop" type="button" data-admin-close tabindex="-1" aria-label="${t('admin.closeMenu')}"></button>
    <aside class="admin-sidebar" id="admin-navigation">
      <button type="button" class="admin-menu-close" data-admin-close aria-label="${t('admin.closeMenu')}">×</button>
      <div class="admin-sidebar-brand"><span class="admin-sidebar-mark">${icon('settings',21)}</span><div><b>${t('admin.title')}</b><small>${t('admin.systemWorkspace')}</small></div></div>
      <p class="admin-nav-label">${t('admin.management')}</p>
      <nav class="admin-sidebar-nav" aria-label="${t('admin.management')}">
        ${ADMIN_PAGES.map(([page, symbol]) => `<a href="#/admin?tab=${page}" class="${page === cur ? 'on' : ''}" ${page === cur ? 'aria-current="page"' : ''}>${icon(symbol,19)}<span>${labels[page]}</span>${page === cur ? icon('chevronRight',16) : ''}</a>`).join('')}
      </nav>
      <div class="admin-sidebar-footer"><a href="#/home">${icon('store',18)}<span>${t('admin.viewStore')}</span></a><button type="button" data-act="logout">${icon('logout',18)}<span>${t('nav.logout')}</span></button></div>
    </aside>
    <section class="admin-workspace">
      <header class="admin-workspace-header"><div><p class="eyebrow">${t('admin.systemWorkspace')}</p><h1>${labels[cur]}</h1><p>${t(cur==='products'?'admin.productCatalogHint':'admin.workspaceIntro')}</p></div><span class="admin-user-chip">${icon('user',17)}${esc(state.user?.name || state.user?.email || t('admin.title'))}</span></header>
      <div class="admin-page-content" data-admin-page="${cur}">${body}</div>
      <footer class="admin-portal-footer">
        <p>${t('admin.footerNote')}</p>
        <nav aria-label="${t('admin.footerNavigation')}">
          <a href="#/home">${icon('store',16)}${t('admin.viewStore')}</a>
          <a href="#/faq">${icon('help',16)}${t('nav.faq')}</a>
        </nav>
        <small>${t('footer.copyright', { year: new Date().getFullYear() })}</small>
      </footer>
    </section>
  </div>`;
}

function adminLoadingMarkup() {
  return `<div class="admin-section-loading" role="status" aria-label="${esc(t('common.loading'))}">
    <div class="admin-loading-stats">${Array.from({ length: 5 }, () => '<i></i>').join('')}</div>
    <div class="admin-loading-columns"><section><i></i><i></i><i></i><i></i></section><section><i></i><i></i><i></i></section></div>
  </div>`;
}

async function adminPageBody(tab) {
  const cur = normalizedAdminTab(tab);
  return cur === 'overview'
    ? adminOverview((await api('GET', '/api/admin/summary')))
    : await ({ showroom: adminShowroom, distributors: pickupPointAdminView, locations: adminLocations, rules: adminRules, loyalty: adminLoyalty, commissions: adminCommissions, products: adminProducts, promos: adminPromos, orders: adminOrders, customers: adminCustomers, audit: adminAudit })[cur]();
}
async function adminView(tab) {
  const cur = normalizedAdminTab(tab);
  const body = await adminPageBody(cur);
  return adminFrame(cur, body);
}
async function refreshCurrentView() {
  const route = currentRoute();
  if (route.name === 'admin' && state.user?.role === 'admin') {
    const page = document.querySelector('.admin-page-content');
    if (page) {
      const scrollY = window.scrollY;
      const openProductId = document.querySelector('.product-editor-card.is-open [data-form="product"]')?.dataset.id;
      page.setAttribute('aria-busy', 'true');
      try {
        page.innerHTML = await adminPageBody(route.params.get('tab') || 'overview');
        if (openProductId) {
          const card = document.querySelector(`[data-form="product"][data-id="${openProductId}"]`)?.closest('.product-editor-card');
          if (card) { card.classList.add('is-open'); card.querySelector('.product-open-editor')?.replaceChildren(document.createTextNode(t('common.close'))); }
        }
        window.scrollTo({ top: scrollY, left: 0, behavior: 'instant' });
      } finally { page.removeAttribute('aria-busy'); }
      return;
    }
  }
  await render();
}
function adminOverview(sum) {
  const recent = Array.isArray(sum.recentTransactions) ? sum.recentTransactions : [];
  const updatedAt = new Date().toLocaleTimeString(LOCALE_TAG[lang], { hour: 'numeric', minute: '2-digit' });
  const stats = `<div class="stats admin-stats">
    <div class="box stat"><small>${icon('receipt',16)}${t('admin.stat.orders')}</small><b>${Number(sum.orders || 0).toLocaleString(LOCALE_TAG[lang])}</b></div>
    <div class="box stat"><small>${icon('tag',16)}${t('admin.stat.revenue')}</small><b>${money(sum.revenueKes)}</b></div>
    <div class="box stat"><small>${icon('gift',16)}${t('admin.stat.free')}</small><b>${Number(sum.freeBottles || 0).toLocaleString(LOCALE_TAG[lang])}</b></div>
    <div class="box stat"><small>${icon('history',16)}${t('admin.pending')}</small><b>${Number(sum.pending || 0).toLocaleString(LOCALE_TAG[lang])}</b></div>
    <div class="box stat"><small>${icon('users',16)}${t('admin.stat.customers')}</small><b>${Number(sum.customers || 0).toLocaleString(LOCALE_TAG[lang])}</b></div>
  </div>`;
  const quickLinks = [
    ['products', 'box', 'admin.quickProducts'],
    ['orders', 'receipt', 'admin.quickOrders'],
    ['promos', 'tag', 'admin.quickPromos'],
    ['rules', 'gift', 'admin.quickRules'],
  ];
  const transactions = recent.map(order => {
    const paymentTone = order.paymentStatus === 'paid' ? 'ok' : order.paymentStatus === 'pending' ? 'pending' : 'off';
    const statusTone = ['delivered', 'confirmed', 'paid'].includes(order.status) ? 'ok' : 'off';
    return `<article class="admin-transaction">
      <span class="admin-transaction-icon">${icon('receipt',19)}</span>
      <div class="admin-transaction-details"><b>#${esc(order.id)} · ${esc(order.customer || t('admin.customer'))}</b><small>${esc(when(order.createdAt))}</small></div>
      <div class="admin-transaction-result"><strong>${esc(money(order.totalKes))}</strong><div><span class="badge ${paymentTone}">${esc(t(`payment.${order.paymentStatus}`))}</span><span class="badge ${statusTone}">${esc(t(`status.${order.status}`))}</span></div></div>
    </article>`;
  }).join('') || `<div class="admin-transactions-empty">${icon('receipt',25)}<b>${t('admin.noTransactions')}</b><small>${t('admin.noTransactionsHint')}</small></div>`;
  return `<div class="admin-overview-content" data-admin-overview>
    ${stats}
    <div class="admin-dashboard-grid">
      <section class="admin-transactions">
        <div class="admin-section-heading"><div><p class="eyebrow">${t('admin.liveSubtitle')}</p><h2>${t('admin.recentTransactions')}</h2></div><span class="admin-live-pill" data-live-status><i></i>${t('admin.liveStatus')} · ${esc(updatedAt)}</span></div>
        <div class="admin-transaction-list">${transactions}</div>
        <a class="admin-view-transactions" href="#/admin?tab=orders">${t('admin.viewAllTransactions')}${icon('arrowRight',16)}</a>
      </section>
      <section class="admin-overview-actions">
        <div class="admin-section-heading"><div><p class="eyebrow">${t('admin.management')}</p><h2>${t('admin.quickActions')}</h2></div></div>
        <div class="admin-quick-grid">${quickLinks.map(([page, symbol, label]) => `<a class="admin-quick-card" href="#/admin?tab=${page}"><span>${icon(symbol,22)}</span><div><h3>${t(label)}</h3><small>${t('admin.openSection')}</small></div>${icon('arrowRight',17)}</a>`).join('')}</div>
      </section>
    </div>
  </div>`;
}
async function adminRules() {
  const s = (await api('GET', '/api/admin/settings')).settings;
  const [{rules},{products}]=await Promise.all([api('GET','/api/admin/product-rules'),api('GET',`/api/admin/products?lang=${lang}`)]);
  const scheme = s.mixed ? 'combined' : s.ownCounts ? 'repeat' : 'referral';
  const productOptions = products.map(p => {
    const price = Math.round(p.variants.reduce((total, v) => total + v.priceKes, 0) / Math.max(1, p.variants.length));
    return `<option value="${p.id}" data-price="${price}">${esc(p.name)}</option>`;
  }).join('');
  return `<section class="simulator box" data-simulator data-required="${s.required}" data-units="${s.rewardUnits}">
    <div class="page-head"><div><h2>${t('admin.simulatorTitle')}</h2><p class="muted">${t('admin.simulatorIntro')}</p></div></div>
    <div class="simulator-controls">
      <label>${t('admin.simProduct')}<select name="simProduct">${productOptions}</select></label>
      <label>${t('admin.simCustomers')}<input name="simCustomers" type="number" min="1" max="100000" value="100"></label>
      <label>${t('admin.simOwn')}<input name="simOwn" type="number" min="0" max="100" value="3"></label>
      <label>${t('admin.simReferrals')}<input name="simReferrals" type="number" min="0" max="100" value="2"></label>
    </div>
    <div class="scheme-results">
      ${[['repeat','admin.schemeRepeat'],['referral','admin.schemeReferral'],['combined','admin.schemeCombined']].map(([method,label])=>`<article class="scheme-result"><small>${t(label)}</small><b data-sim-rewards="${method}">—</b><span class="muted">${t('admin.simFreeUnits')}: <span data-sim-units="${method}">—</span> · ${t('admin.simRetailValue')}: <span data-sim-value="${method}">—</span></span></article>`).join('')}
    </div>
    <p class="sim-note">${t('admin.simNote')}</p>
  </section>
  <form class="box form" data-form="rules">
    <h2>${t('admin.activeScheme')}</h2>
    <div class="simulator-grid">
      ${[['referral','admin.schemeReferral','admin.schemeReferralHint'],['repeat','admin.schemeRepeat','admin.schemeRepeatHint'],['combined','admin.schemeCombined','admin.schemeCombinedHint']].map(([value,label,hint])=>`<label class="scheme-card"><input type="radio" name="scheme" value="${value}" ${scheme===value?'checked':''}><span><b>${t(label)}</b><small>${t(hint)}</small></span></label>`).join('')}
    </div>
    <div class="grid2"><label>${t('admin.required')}<input name="required" type="number" min="1" max="100" value="${s.required}" required></label>
    <label>${t('admin.units')}<input name="rewardUnits" type="number" min="1" max="50" value="${s.rewardUnits}" required></label></div>
    <label>${t('admin.max')}<input name="maxRewards" type="number" min="0" max="1000" value="${s.maxRewards}" required></label>
    <label class="chk"><input name="enabled" type="checkbox" ${s.enabled ? 'checked' : ''}> ${t('admin.enabled')}</label>
    <label>${t('admin.paymentInstructions')}<textarea name="paymentInstructions" maxlength="1000">${esc(s.paymentInstructions)}</textarea></label>
    <p class="sim-note">${t('admin.schemeOverrides')}</p>
    <div><button class="primary">${t('admin.activateScheme')}</button></div>
  </form>
  <h2 class="section-title">${t('admin.productRules')}</h2><div class="grid">${products.map(p=>{const r=rules.find(x=>x.product_id===p.id)||{};return `<form class="box form" data-form="productRule" data-id="${p.id}"><h3>${esc(p.name)}</h3><label>${t('admin.required')}<input name="required" type="number" min="1" max="100" value="${r.required??''}" placeholder="${t('admin.inherit')}"></label><label>${t('admin.units')}<input name="rewardUnits" type="number" min="1" max="50" value="${r.reward_units??''}" placeholder="${t('admin.inherit')}"></label>${[['enabled','enabled'],['ownCounts','own_counts']].map(([k,f])=>`<label>${t(k==='enabled'?'admin.enabled':'admin.own')}<select name="${k}">${[[null,'admin.inherit'],[1,'admin.start'],[0,'admin.pause']].map(([v,l])=>`<option value="${v??''}" ${(r[f]??null)===v?'selected':''}>${t(l)}</option>`).join('')}</select></label>`).join('')}<button>${t('admin.save')}</button></form>`}).join('')}</div>`;
}
async function adminLoyalty() {
  const [data, productsResponse, customersResponse] = await Promise.all([
    api('GET', '/api/admin/loyalty'),
    api('GET', `/api/admin/products?lang=${lang}`),
    api('GET', `/api/admin/customers?lang=${lang}`),
  ]);
  const { config: c, analytics: a, rules, campaigns, rewards } = data;
  const products = productsResponse.products;
  const customers = customersResponse.customers;
  const productOptions = `<option value="">${t('loyalty.allProducts')}</option>${products.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}`;
  const productRewardOptions = products.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
  const metrics = [
    ['loyalty.participants', a.participants], ['loyalty.issued', a.pointsIssued],
    ['loyalty.redeemedPoints', a.pointsRedeemed], ['loyalty.outstanding', Math.max(0, a.pointsIssued - a.pointsRedeemed - a.pointsReversed)],
    ['loyalty.activeVouchers', a.activeVouchers], ['loyalty.qualifiedReferrals', a.referralsQualified],
  ];
  const chartMax = Math.max(1, ...a.monthly.map(month => Number(month.earned || 0)));
  const months = a.monthly.map(month => `<div class="loyalty-month"><span>${esc(month.month)}</span><i><b style="width:${Math.max(3, Number(month.earned || 0) / chartMax * 100)}%"></b></i><small>${Number(month.earned || 0).toLocaleString(LOCALE_TAG[lang])}</small></div>`).join('');
  const ruleLabels = Object.fromEntries(['purchase','registration','first_purchase','referral_registration','referral_purchase'].map(event => [event, t(`loyalty.event.${event}`)]));
  const ruleRows = rules.map(rule => `<article class="loyalty-admin-row"><div><b>${esc(rule.name)}</b><small>${esc(ruleLabels[rule.event_type] || rule.event_type)} · ${Number(rule.points).toLocaleString(LOCALE_TAG[lang])} ${t('loyalty.points')} · ${esc(rule.category || t('loyalty.allProducts'))}</small></div><div class="loyalty-admin-row-actions"><span class="badge ${rule.active ? 'ok' : 'off'}">${rule.active ? t('admin.live') : t('admin.paused')}</span><button type="button" class="ghost" data-act="loyaltyToggle" data-kind="rules" data-id="${rule.id}" data-on="${rule.active ? 0 : 1}">${rule.active ? t('admin.pause') : t('admin.start')}</button><button type="button" class="ghost danger" data-act="loyaltyDelete" data-kind="rules" data-id="${rule.id}">${t('admin.delete')}</button></div></article>`).join('');
  const campaignRows = campaigns.map(item => `<article class="loyalty-admin-row"><div><b>${esc(item.name)}</b><small>+${Number(item.bonus_points).toLocaleString(LOCALE_TAG[lang])} ${t('loyalty.points')} · ×${Number(item.multiplier)} · ${esc(item.category || t('loyalty.allProducts'))}</small></div><div class="loyalty-admin-row-actions"><span class="badge ${item.active ? 'ok' : 'off'}">${item.active ? t('admin.live') : t('admin.paused')}</span><button type="button" class="ghost" data-act="loyaltyToggle" data-kind="campaigns" data-id="${item.id}" data-on="${item.active ? 0 : 1}">${item.active ? t('admin.pause') : t('admin.start')}</button><button type="button" class="ghost danger" data-act="loyaltyDelete" data-kind="campaigns" data-id="${item.id}">${t('admin.delete')}</button></div></article>`).join('');
  const rewardRows = rewards.map(reward => `<article class="loyalty-admin-row"><div><b>${esc(reward.name)}</b><small>${Number(reward.points_cost).toLocaleString(LOCALE_TAG[lang])} ${t('loyalty.points')} · ${t(`loyalty.rewardType.${reward.reward_type}`)}</small></div><div class="loyalty-admin-row-actions"><span class="badge ${reward.active ? 'ok' : 'off'}">${reward.active ? t('admin.live') : t('admin.paused')}</span><button type="button" class="ghost" data-act="loyaltyToggle" data-kind="rewards" data-id="${reward.id}" data-on="${reward.active ? 0 : 1}">${reward.active ? t('admin.pause') : t('admin.start')}</button></div></article>`).join('');
  return `<section class="loyalty-admin">
    <header class="loyalty-admin-intro"><div><p class="eyebrow">${t('loyalty.adminEyebrow')}</p><h2>${t('loyalty.adminTitle')}</h2><p>${t('loyalty.adminIntro')}</p></div><a class="btn primary" href="/api/admin/loyalty/export">${icon('upload',17)}${t('loyalty.exportCsv')}</a></header>
    <div class="stats loyalty-admin-stats">${metrics.map(([label,value]) => `<article class="box stat"><small>${t(label)}</small><b>${Number(value || 0).toLocaleString(LOCALE_TAG[lang])}</b></article>`).join('')}</div>
    <section class="box loyalty-chart"><div class="loyalty-section-title"><div><p class="eyebrow">${t('loyalty.analytics')}</p><h3>${t('loyalty.earnedByMonth')}</h3></div></div>${months || `<p class="muted">${t('loyalty.noAnalytics')}</p>`}</section>
    <form class="box form loyalty-config-form" data-form="loyaltyConfig">
      <div class="loyalty-section-title"><div><p class="eyebrow">${t('loyalty.programControl')}</p><h3>${t('loyalty.settings')}</h3></div><label class="chk"><input type="checkbox" name="enabled" ${c.enabled ? 'checked' : ''}>${t('admin.enabled')}</label></div>
      <p class="loyalty-muted">${t('loyalty.safeDefaults')}</p>
      <div class="grid2">
        <label>${t('loyalty.spendThreshold')}<input name="earnSpendKes" type="number" min="1" max="1000000" value="${c.earn_spend_kes}" required></label>
        <label>${t('loyalty.pointsPerSpend')}<input name="earnPoints" type="number" min="0" max="1000000" value="${c.earn_points}" required></label>
        <label>${t('loyalty.purchaseBonus')}<input name="purchaseBonusPoints" type="number" min="0" value="${c.purchase_bonus_points}" required></label>
        <label>${t('loyalty.registrationBonus')}<input name="registrationPoints" type="number" min="0" value="${c.registration_points}" required></label>
        <label>${t('loyalty.firstPurchaseBonus')}<input name="firstPurchasePoints" type="number" min="0" value="${c.first_purchase_points}" required></label>
        <label>${t('loyalty.referrerBonus')}<input name="referrerPoints" type="number" min="0" value="${c.referrer_points}" required></label>
        <label>${t('loyalty.referredBonus')}<input name="referredPoints" type="number" min="0" value="${c.referred_points}" required></label>
        <label>${t('loyalty.purchaseQualify')}<select name="purchaseQualification"><option value="payment" ${c.purchase_qualification === 'payment' ? 'selected' : ''}>${t('loyalty.onPayment')}</option><option value="delivery" ${c.purchase_qualification === 'delivery' ? 'selected' : ''}>${t('loyalty.onDelivery')}</option></select></label>
        <label>${t('loyalty.referralQualify')}<select name="referralQualification"><option value="registration" ${c.referral_qualification === 'registration' ? 'selected' : ''}>${t('loyalty.onRegistration')}</option><option value="first_purchase" ${c.referral_qualification === 'first_purchase' ? 'selected' : ''}>${t('loyalty.onFirstPurchase')}</option></select></label>
        <label>${t('loyalty.referralMinimum')}<input name="referralMinOrderKes" type="number" min="0" value="${c.referral_min_order_kes}"></label>
        <label>${t('loyalty.referralCap')}<input name="referralMaxPerCustomer" type="number" min="0" value="${c.referral_max_per_customer}"><small>${t('loyalty.zeroUnlimited')}</small></label>
        <label>${t('loyalty.referralWindow')}<input name="referralValidDays" type="number" min="0" value="${c.referral_valid_days}"><small>${t('loyalty.zeroUnlimited')}</small></label>
        <label>${t('loyalty.pointsExpiry')}<input name="pointsExpireDays" type="number" min="0" value="${c.points_expire_days}"><small>${t('loyalty.zeroUnlimited')}</small></label>
        <label>${t('loyalty.redemptionCap')}<input name="maxRedemptionsPerUser" type="number" min="0" value="${c.max_redemptions_per_user}"><small>${t('loyalty.zeroUnlimited')}</small></label>
        <label>${t('loyalty.deliveryFee')}<input name="deliveryFeeKes" type="number" min="0" value="${c.delivery_fee_kes}" required><small>${t('loyalty.deliveryFeeHint')}</small></label>
      </div>
      <button class="primary">${t('admin.save')}</button>
    </form>
    <div class="loyalty-admin-columns">
      <section class="box"><div class="loyalty-section-title"><div><p class="eyebrow">${t('loyalty.rulesEyebrow')}</p><h3>${t('loyalty.earningRules')}</h3></div></div>
        <form class="form loyalty-compact-form" data-form="loyaltyRule">
          <label>${t('auth.name')}<input name="name" required maxlength="100"></label>
          <div class="grid2"><label>${t('loyalty.eventType')}<select name="eventType">${Object.entries(ruleLabels).map(([event,label]) => `<option value="${event}">${label}</option>`).join('')}</select></label><label>${t('loyalty.points')}<input name="points" type="number" min="0" value="0" required></label></div>
          <div class="grid2"><label>${t('loyalty.productScope')}<select name="productId">${productOptions}</select></label><label>${t('loyalty.categoryScope')}<input name="category" list="loyalty-categories" maxlength="100"><datalist id="loyalty-categories">${[...new Set(products.map(p=>p.category).filter(Boolean))].map(category=>`<option value="${esc(category)}">${esc(categoryLabel(category))}</option>`).join('')}</datalist></label></div>
          <div class="grid2"><label>${t('loyalty.multiplier')}<input name="multiplier" type="number" min="0" max="1000" step="0.1" value="1"></label><label>${t('loyalty.referralMinimum')}<input name="minOrderKes" type="number" min="0" value="0"></label></div>
          <div class="grid2"><label>${t('admin.starts')}<input name="startsAt" type="datetime-local"></label><label>${t('admin.ends')}<input name="endsAt" type="datetime-local"></label></div>
          <button>${t('loyalty.addRule')}</button>
        </form><div class="loyalty-admin-list">${ruleRows || `<p class="muted">${t('loyalty.noRules')}</p>`}</div>
      </section>
      <section class="box"><div class="loyalty-section-title"><div><p class="eyebrow">${t('loyalty.campaignEyebrow')}</p><h3>${t('loyalty.campaigns')}</h3></div></div>
        <form class="form loyalty-compact-form" data-form="loyaltyCampaign">
          <label>${t('auth.name')}<input name="name" required maxlength="100"></label>
          <div class="grid2"><label>${t('loyalty.productScope')}<select name="productId">${productOptions}</select></label><label>${t('loyalty.categoryScope')}<input name="category" list="loyalty-categories" maxlength="100"><datalist id="loyalty-categories">${[...new Set(products.map(p=>p.category).filter(Boolean))].map(category=>`<option value="${esc(category)}">${esc(categoryLabel(category))}</option>`).join('')}</datalist></label></div>
          <div class="grid2"><label>${t('loyalty.bonusPoints')}<input name="bonusPoints" type="number" min="0" value="0" required></label><label>${t('loyalty.multiplier')}<input name="multiplier" type="number" min="1" max="1000" step="0.1" value="1"></label></div>
          <div class="grid2"><label>${t('admin.starts')}<input name="startsAt" type="datetime-local"></label><label>${t('admin.ends')}<input name="endsAt" type="datetime-local"></label></div>
          <button>${t('loyalty.addCampaign')}</button>
        </form><div class="loyalty-admin-list">${campaignRows || `<p class="muted">${t('loyalty.noCampaigns')}</p>`}</div>
      </section>
      <section class="box"><div class="loyalty-section-title"><div><p class="eyebrow">${t('loyalty.marketplace')}</p><h3>${t('loyalty.rewardCatalog')}</h3></div></div>
        <form class="form loyalty-compact-form" data-form="loyaltyReward">
          <label>${t('auth.name')}<input name="name" required maxlength="100"></label><label>${t('admin.description')}<textarea name="description" maxlength="500"></textarea></label>
          <div class="grid2"><label>${t('loyalty.rewardTypeLabel')}<select name="rewardType"><option value="fixed_discount">${t('loyalty.rewardType.fixed_discount')}</option><option value="percentage_discount">${t('loyalty.rewardType.percentage_discount')}</option><option value="free_product">${t('loyalty.rewardType.free_product')}</option><option value="free_delivery">${t('loyalty.rewardType.free_delivery')}</option></select></label><label>${t('loyalty.pointsCost')}<input name="pointsCost" type="number" min="1" required></label></div>
          <div class="grid2"><label>${t('loyalty.discountValue')}<input name="discountValue" type="number" min="0" value="0"></label><label>${t('loyalty.productScope')}<select name="productId"><option value="">—</option>${productRewardOptions}</select></label></div>
          <div class="grid2"><label>${t('loyalty.inventoryLimit')}<input name="inventoryLimit" type="number" min="0" value="0"></label><label>${t('loyalty.voucherValidity')}<input name="validDays" type="number" min="1" max="3650" value="30"></label></div>
          <button>${t('loyalty.addReward')}</button>
        </form><div class="loyalty-admin-list">${rewardRows || `<p class="muted">${t('loyalty.noRewards')}</p>`}</div>
      </section>
      <section class="box"><div class="loyalty-section-title"><div><p class="eyebrow">${t('loyalty.customerControl')}</p><h3>${t('loyalty.manualAdjustment')}</h3></div></div>
        <form class="form loyalty-compact-form" data-form="loyaltyAdjust">
          <label>${t('admin.customer')}<select name="userId" required>${customers.map(customer=>`<option value="${customer.id}">${esc(customer.name)} · ${esc(customer.email)}</option>`).join('')}</select></label>
          <div class="grid2"><label>${t('loyalty.pointsAdjustment')}<input name="points" type="number" min="-1000000" max="1000000" required></label><label>${t('loyalty.reason')}<input name="reason" maxlength="240" required></label></div>
          <button>${t('loyalty.applyAdjustment')}</button>
        </form><div class="loyalty-customer-controls">${customers.map(customer=>`<div class="loyalty-admin-row"><div><b>${esc(customer.name)}</b><small>${Number(customer.loyaltyPoints||0).toLocaleString(LOCALE_TAG[lang])} ${t('loyalty.points')}</small></div><button type="button" class="ghost ${customer.loyaltySuspended?'':'danger'}" data-act="suspendLoyalty" data-id="${customer.id}" data-suspended="${customer.loyaltySuspended?'1':'0'}">${t(customer.loyaltySuspended?'loyalty.unsuspend':'loyalty.suspend')}</button></div>`).join('')}</div>
      </section>
    </div>
  </section>`;
}
function updateRewardSimulator(root) {
  const values = name => Math.max(0, Number(root.querySelector(`[name="${name}"]`)?.value) || 0);
  const customers = values('simCustomers');
  const ownPurchases = values('simOwn');
  const referredBuyers = values('simReferrals');
  const product = root.querySelector('[name="simProduct"]');
  const price = Number(product?.selectedOptions[0]?.dataset.price) || 0;
  const required = Math.max(1, Number(root.dataset.required) || 1);
  const unitsPerReward = Math.max(1, Number(root.dataset.units) || 1);
  const estimates = {
    repeat: Math.floor(ownPurchases / required) * customers,
    referral: Math.floor(referredBuyers / required) * customers,
    combined: Math.floor((ownPurchases + referredBuyers) / required) * customers,
  };
  for (const [scheme, rewards] of Object.entries(estimates)) {
    root.querySelector(`[data-sim-rewards="${scheme}"]`).textContent = rewards.toLocaleString(LOCALE_TAG[lang]);
    root.querySelector(`[data-sim-units="${scheme}"]`).textContent = (rewards * unitsPerReward).toLocaleString(LOCALE_TAG[lang]);
    root.querySelector(`[data-sim-value="${scheme}"]`).textContent = money(rewards * unitsPerReward * price);
  }
}
async function distributorApplicationView(){
 if (!state.user) return `<section class="box pickup-application-hero"><p class="eyebrow">${icon('store',16)}${t('pickup.network')}</p><h1>${t('pickup.becomeTitle')}</h1><p class="distributor-copy">${t('pickup.introGuest')}</p><a class="btn primary" href="#/login">${t('ui.extra27')}</a></section>`;
 const data = await api('GET','/api/pickup-point/application');
 const a = data.application || {};
 const op = a.operational_information || {};
 const savedConsents = a.consents || op.consents || {};
 const agreementIsDefault = /pick-?up point operating agreement/i.test(data.activeAgreement?.title || '');
 const input = (name, label, value = '', type = 'text', extra = '') => `<label>${esc(label)}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
 const textarea = (name, label, value = '', extra = '') => `<label>${esc(label)}<textarea name="${name}" ${extra}>${esc(value)}</textarea></label>`;
 const dayOptions = [['mon','Mon'],['tue','Tue'],['wed','Wed'],['thu','Thu'],['fri','Fri'],['sat','Sat'],['sun','Sun']];
 const savedDayText = String(a.operating_days || '').toLowerCase().replace(/[–—]/g,'-');
 const savedDayKeys = new Set();
 if (/mon\s*-\s*sat/.test(savedDayText)) ['mon','tue','wed','thu','fri','sat'].forEach(key => savedDayKeys.add(key));
 dayOptions.forEach(([key, short]) => { if (savedDayText.includes(key) || savedDayText.includes(short.toLowerCase()) || savedDayText.includes(t('pickup.day.'+key).toLowerCase())) savedDayKeys.add(key); });
 const dayPicker = `<fieldset class="pickup-day-picker"><legend>${t('pickup.selectDays')}</legend><div>${dayOptions.map(([key, short]) => `<label><input type="checkbox" data-operating-day value="${short}" ${savedDayKeys.has(key) ? 'checked' : ''}><span>${t('pickup.day.'+key)}</span></label>`).join('')}</div><input type="hidden" name="operatingDays" value="${esc(dayOptions.filter(([key])=>savedDayKeys.has(key)).map(([,short])=>short).join(', '))}"></fieldset>`;
 const consent = (key, label) => `<label class="pickup-consent"><input type="checkbox" data-consent="${key}" ${savedConsents[key] ? 'checked' : ''}> <span>${esc(label)}</span></label>`;
 const status = a.status ? `<span class="badge ${a.status === 'approved' ? 'ok' : a.status === 'rejected' ? 'off' : ''}">${esc(t('pickup.status.'+a.status))}</span>` : `<span class="badge">${t('pickup.notStarted')}</span>`;
 const locked = a.status === 'approved';
 const isBusiness = a.applicant_type === 'business';
 const canReapply = ['rejected','information_required','withdrawn'].includes(a.status);
 return `<section class="pickup-application-page">
   <header class="box pickup-application-hero"><div><p class="eyebrow">${icon('store',16)}${t('pickup.network')}</p><h1>${t('pickup.becomeTitle')}</h1><p class="distributor-copy">${t('pickup.intro')}</p></div><div class="pickup-status-block"><small>${t('pickup.applicationStatus')}</small>${status}${a.application_reference ? `<small>${esc(a.application_reference)}</small>` : ''}</div></header>
   ${a.applicant_message ? `<aside class="pickup-review-message"><b>${t('pickup.messageFromCharm')}</b><p>${esc(a.applicant_message)}</p>${canReapply ? `<strong>${t('pickup.reapplyHint')}</strong>` : ''}</aside>` : ''}
   <form class="box pickup-application-form" data-form="pickupPointApplication" data-application-status="${esc(a.status || '')}" novalidate ${locked ? 'aria-disabled="true"' : ''}>
     <nav class="pickup-stepper" aria-label="${t('pickup.applicationSections')}">${[['applicant','pickup.applicant'],['station','pickup.station'],['location','pickup.location'],['operations','pickup.operations'],['agreement','pickup.agreement']].map((step,i)=>`<button type="button" data-pickup-step="${step[0]}" aria-selected="${i === 0}"><span>${String(i+1).padStart(2,'0')}</span>${t(step[1])}</button>`).join('')}</nav>
     <section data-pickup-step-panel="applicant"><div class="pickup-panel-heading"><div><p class="eyebrow">01 · ${t('pickup.applicant')}</p><h2>${t('pickup.applicantQuestion')}</h2></div><p class="muted">${t('pickup.legalNameHint')}</p></div><div class="grid2"><label>${t('pickup.applicantType')}<select name="applicantType"><option value="individual" ${!isBusiness ? 'selected' : ''}>${t('pickup.individual')}</option><option value="business" ${isBusiness ? 'selected' : ''}>${t('pickup.business')}</option></select></label>${input('applicantName',t('pickup.fullLegalName'),a.applicant_name || state.user.name || '', 'text', 'required maxlength="150"')}${input('applicantPhone',t('pickup.primaryPhone'),a.applicant_phone || '', 'tel', 'required maxlength="40"')}${input('applicantAltPhone',t('pickup.alternativePhone'),a.applicant_alt_phone || '', 'tel', 'maxlength="40"')}${input('applicantIdentifier',t('pickup.idRegistration'),a.applicant_identifier || '', 'text', 'required maxlength="80"')}</div><div class="grid2 pickup-business-fields" data-business-fields ${isBusiness ? '' : 'hidden'}>${input('businessName',t('pickup.businessName'),a.business_name || '', 'text', 'maxlength="180"')}${input('businessRegistrationNumber',t('pickup.businessRegistration'),a.business_registration_number || '', 'text', 'maxlength="100"')}${input('businessContactName',t('pickup.businessContact'),a.business_contact_name || '', 'text', 'maxlength="150"')}${input('businessPhone',t('pickup.businessPhone'),a.business_phone || '', 'tel', 'maxlength="40"')}</div></section>
     <section data-pickup-step-panel="station" hidden><div class="pickup-panel-heading"><div><p class="eyebrow">02 · ${t('pickup.station')}</p><h2>${t('pickup.stationQuestion')}</h2></div><p class="muted">${t('pickup.customerDeliveryHint')}</p></div><div class="grid2">${input('proposedStationName',t('pickup.proposedStationName'),a.proposed_station_name || '', 'text', 'required maxlength="150"')}${input('stationPhone',t('pickup.stationPhone'),a.station_phone || a.applicant_phone || '', 'tel', 'maxlength="40"')}${input('stationEmail',t('pickup.stationEmail'),a.station_email || state.user.email || '', 'email', 'maxlength="254"')}${input('alternativeContact',t('pickup.alternativeContact'),a.alternative_contact || '', 'text', 'maxlength="150"')}</div>${textarea('stationDescription',t('pickup.stationDescription'),a.station_description || '', 'maxlength="2000" rows="3"')}<div class="grid2">${input('physicalAddress',t('pickup.physicalAddress'),a.physical_address || '', 'text', 'required maxlength="500"')}${input('buildingUnit',t('pickup.buildingUnit'),a.building_unit || '', 'text', 'maxlength="100"')}${input('neighbourhood',t('pickup.neighbourhood'),a.neighbourhood || '', 'text', 'maxlength="150"')}${input('county',t('pickup.county'),a.county || '', 'text', 'required maxlength="100"')}${input('town',t('pickup.town'),a.town || '', 'text', 'required maxlength="100"')}${dayPicker}${input('openingTime',t('pickup.openingTime'),a.opening_time || '', 'time')}${input('closingTime',t('pickup.closingTime'),a.closing_time || '', 'time')}</div></section>
     <section data-pickup-step-panel="location" hidden><div class="pickup-panel-heading"><div><p class="eyebrow">03 · ${t('pickup.location')}</p><h2>${t('pickup.locationQuestion')}</h2></div><p class="muted">${t('pickup.locationHint')}</p></div><div class="pickup-gps-card"><div class="pickup-gps-icon">${icon('grid',24)}</div><div><b>${t('pickup.captureDevice')}</b><p data-gps-status>${a.latitude != null && a.longitude != null ? t('pickup.locationCaptured',{lat:a.latitude,lon:a.longitude}) : t('pickup.locationAllow')}</p><small data-gps-preview>${a.location_accuracy != null ? t('pickup.locationAccuracy',{accuracy:a.location_accuracy}) : ''}</small></div><button type="button" class="ghost" data-act="capturePickupGps">${t('pickup.useLocation')}</button></div><div class="grid3 pickup-coordinates">${input('latitude',t('pickup.latitude'),a.latitude ?? '', 'number', 'step="any" min="-90" max="90" readonly')}${input('longitude',t('pickup.longitude'),a.longitude ?? '', 'number', 'step="any" min="-180" max="180" readonly')}${input('locationAccuracy',t('pickup.accuracy'),a.location_accuracy ?? '', 'number', 'step="any" min="0" readonly')}</div></section>
     <section data-pickup-step-panel="operations" hidden><div class="pickup-panel-heading"><div><p class="eyebrow">04 · ${t('pickup.operations')}</p><h2>${t('pickup.operationsQuestion')}</h2></div><p class="muted">${t('pickup.operationsHint')}</p></div><div class="grid2">${input('capacity',t('pickup.capacity'),op.capacity || '', 'number', 'min="0" max="100000"')}${input('attendant',t('pickup.attendant'),op.attendant || a.applicant_name || '', 'text', 'maxlength="150"')}${textarea('storageSecurity',t('pickup.storage'),op.storageSecurity || '', 'maxlength="1500" rows="4"')}${textarea('additional',t('pickup.reviewerInfo'),op.additional || '', 'maxlength="1500" rows="4"')}</div><label class="pickup-toggle"><input type="checkbox" name="canReceiveDeliveries" ${op.canReceiveDeliveries ? 'checked' : ''}> <span>${t('pickup.canReceive')}</span></label></section>
     <section data-pickup-step-panel="agreement" hidden><div class="pickup-panel-heading"><div><p class="eyebrow">05 · ${t('pickup.agreement')}</p><h2>${t('pickup.agreementQuestion')}</h2></div><p class="muted">${t('pickup.agreementHint')}</p></div>${data.activeAgreement ? `<details class="pickup-agreement" open><summary>${esc(agreementIsDefault ? t('pickup.defaultAgreementTitle') : data.activeAgreement.title)} · v${esc(data.activeAgreement.version)}</summary><p>${esc(agreementIsDefault ? t('pickup.defaultAgreementContent') : data.activeAgreement.content)}</p><small>${t('pickup.effective',{date:data.activeAgreement.effective_date || ''})}</small></details>` : `<p class="pickup-warning">${t('pickup.noAgreement')}</p>`}<div class="pickup-consent-list">${['responsibility','handling','accountability','verification','evidence','discrepancies','replenishment','privacy','suspension','policies'].map(key=>consent(key,t('pickup.consent.'+key))).join('')}</div></section>
     <footer class="pickup-application-actions"><button type="button" class="ghost" data-pickup-prev>${t('pickup.back')}</button><div><button type="button" class="ghost" data-pickup-next>${t('pickup.next')}</button><button type="submit" name="intent" value="draft">${t('pickup.saveDraft')}</button><button type="submit" name="intent" value="submit" class="primary" ${!data.activeAgreement || locked ? 'disabled' : ''}>${t(canReapply ? 'pickup.submitAgain' : 'pickup.submit')}</button></div></footer>
   </form>
 </section>`;
}
async function adminDistributors(){const d=await api('GET','/api/admin/distributors');return `<form class="box form" data-form="distributorConfig"><h2>${t('ui.extra17')}</h2><label>${t('ui.extra32')}<input name="title" required value="${esc(d.config.title)}"></label><label>${t('ui.extra18')}<textarea name="content">${esc(d.config.content)}</textarea></label><label>${t('ui.extra33')}<textarea name="terms">${esc(d.config.terms)}</textarea></label><label>Questions (JSON: id, label, required; array order controls display)<textarea name="questions" rows="10">${esc(JSON.stringify(d.config.questions,null,2))}</textarea></label><label><input type="checkbox" name="accepting" ${d.config.accepting?'checked':''}>${t('ui.extra19')}</label><button>${t('ui.extra24')}</button></form><div class="grid">${d.applications.map(a=>`<form class="box form" data-form="distributorReview" data-id="${a.id}"><h3>Application #${a.id} · Customer #${a.user_id}</h3><p>${esc(a.status)}</p><pre class="distributor-copy">${esc(JSON.stringify(a.answers,null,2))}</pre>${!['draft','approved'].includes(a.status)?`<label>${t('ui.extra20')}<select name="status">${['under_verification','information_requested','approved','rejected'].map(s=>`<option>${s}</option>`).join('')}</select></label><label>${t('ui.extra21')}<textarea name="message">${esc(a.applicant_message)}</textarea></label><label>${t('ui.extra22')}<textarea name="notes">${esc(a.internal_notes)}</textarea></label><button>${t('ui.extra23')}</button>`:''}</form>`).join('')}</div>`;}
function pickupDeliveryRate(status) {
 return ['received','ready_for_collection','collection_in_progress','collected'].includes(status);
}
function pickupCommissionTrend(deliveries) {
 const days = Array.from({length:14},(_,i)=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-(13-i));return d.toISOString().slice(0,10);});
 const values = days.map(day => {const rows=deliveries.filter(row=>String(row.created_at||'').slice(0,10)===day && !['cancelled','returned'].includes(row.status));return rows.length ? Math.round(rows.filter(row=>pickupDeliveryRate(row.status)).length/rows.length*100) : 0;});
 const points = values.map((value,index)=>`${(index/(values.length-1))*100},${100-value}`).join(' ');
 const circles = values.map((value,index)=>`<circle cx="${(index/(values.length-1))*100}" cy="${100-value}" r="1.4" data-value="${value}" tabindex="0"><title>${esc(days[index])}: ${value}%</title></circle>`).join('');
 return `<div class="pickup-rate-chart"><svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="${esc(t('pickup.deliveryRateTrend'))}"><line x1="0" y1="0" x2="100" y2="0"></line><line x1="0" y1="50" x2="100" y2="50"></line><line x1="0" y1="100" x2="100" y2="100"></line><polyline points="${points}"></polyline>${circles}</svg><div class="pickup-chart-labels"><span>${esc(days[0].slice(5))}</span><span>${esc(days[6].slice(5))}</span><span>${esc(days[13].slice(5))}</span></div></div>`;
}
async function adminCommissions(){
 const c=await api('GET','/api/admin/pickup-commissions');
 const stations=(c.stations||[]).filter(station=>station.status!=='inactive'), products=c.products||[], entries=c.entries||[], settlements=c.settlements||[], deliveries=c.deliveries||[];
 const globalByProduct=new Map((c.globalRules||[]).map(rule=>[String(rule.product_id),rule]));
 const accruedByPoint=new Map(), salesByPoint=new Map(), earnedByPoint=new Map(), settledByPoint=new Map();
 for(const entry of entries){const key=String(entry.pickup_point_id);if(entry.status==='accrued') accruedByPoint.set(key,(accruedByPoint.get(key)||0)+Number(entry.commission_amount_kes||0));if(entry.status!=='voided'){salesByPoint.set(key,(salesByPoint.get(key)||0)+Number(entry.sales_amount_kes||0));earnedByPoint.set(key,(earnedByPoint.get(key)||0)+Number(entry.commission_amount_kes||0));}}
 for(const settlement of settlements){const key=String(settlement.pickup_point_id);settledByPoint.set(key,(settledByPoint.get(key)||0)+Number(settlement.amount_kes||0));}
 const globalRules=products.map(product=>{const rule=globalByProduct.get(String(product.id)),name=product[`name_${lang}`]||product.name_en;return `<form class="pickup-global-rule" data-form="pickupCommissionGlobalRule" data-product-id="${product.id}"><b>${esc(name)}</b><select name="rateType" aria-label="${t('pickup.commissionType')}"><option value="percentage" ${rule?.rate_type==='percentage'||!rule?'selected':''}>${t('pickup.percentage')}</option><option value="fixed_per_unit" ${rule?.rate_type==='fixed_per_unit'?'selected':''}>${t('pickup.fixedPerUnit')}</option></select><label><span>${t('pickup.rate')}</span><input name="rateValue" type="number" min="0" step="0.01" value="${rule?.rate_value??''}" placeholder="0" required></label><label class="pickup-rule-active"><input name="active" type="checkbox" ${rule?.active===true?'checked':''}>${t('pickup.ruleActive')}</label><button class="primary" type="submit">${t('admin.save')}</button></form>`;}).join('')||`<p class="muted">${t('pickup.noProductsForCommission')}</p>`;
 const stationRows=stations.map(station=>{const key=String(station.id),due=accruedByPoint.get(key)||0,sales=salesByPoint.get(key)||0,earned=earnedByPoint.get(key)||0,rate=sales?earned/sales*100:0,stationDeliveries=deliveries.filter(row=>String(row.station_id)===key&&!['cancelled','returned'].includes(row.status)),delivered=stationDeliveries.filter(row=>pickupDeliveryRate(row.status)).length,deliveryRate=stationDeliveries.length?delivered/stationDeliveries.length*100:0;return `<article class="pickup-commission-station"><header class="row"><div><p class="eyebrow">${t('pickup.commissions')}</p><h3>${esc(station.station_name)}</h3><small>${esc(station.station_reference||'')}</small></div><div class="pickup-commission-balance"><b>${money(due)}</b><small>${t('pickup.pendingDue')}</small><button type="button" class="ghost" data-act="settlePickupPointCommissions" data-point-id="${station.id}" ${due<=0?'disabled':''}>${t('pickup.clearDue')}</button></div></header><div class="grid3 pickup-commission-stat-grid"><div><b>${money(sales)}</b><small>${t('pickup.salesThroughPoint')}</small></div><div><b>${rate.toFixed(2)}%</b><small>${t('pickup.effectiveRate')}</small></div><div><b>${deliveryRate.toFixed(1)}%</b><small>${t('pickup.deliveryRate')}</small></div></div><div class="pickup-commission-meta"><span>${t('pickup.totalSettled')}: ${money(settledByPoint.get(key)||0)}</span><span>${delivered}/${stationDeliveries.length} ${t('pickup.deliveriesCompleted')}</span></div></article>`;}).join('')||`<p class="muted">${t('pickup.noActiveStations')}</p>`;
 return `<section class="pickup-commission-page"><section class="box pickup-commission-hero"><div><p class="eyebrow">${icon('receipt',16)}${t('pickup.commissions')}</p><h2>${t('pickup.commissionRules')}</h2><p class="muted">${t('pickup.commissionAdminIntro')}</p></div><button type="button" class="primary" data-act="settlePickupCommissions">${t('pickup.settleDue')}</button></section><section class="box"><div class="row"><div><p class="eyebrow">${t('pickup.globalRule')}</p><h2>${t('pickup.globalRuleTitle')}</h2><p class="muted">${t('pickup.globalRuleHint')}</p></div><span class="badge ok">${t('pickup.appliesToAll')}</span></div><div class="pickup-global-rule-list">${globalRules}</div></section><section class="box"><div class="row"><div><p class="eyebrow">${t('pickup.deliveryPerformance')}</p><h2>${t('pickup.deliveryRateTrend')}</h2></div><span class="badge">${deliveries.length} ${t('pickup.deliveryRecords')}</span></div>${pickupCommissionTrend(deliveries)}</section><section class="box"><div class="row"><div><p class="eyebrow">${t('pickup.network')}</p><h2>${t('pickup.pickupPointCommissions')}</h2><p class="muted">${t('pickup.commissionExplanation')}</p></div><small>${stations.length} ${t('pickup.stationCount')}</small></div><div class="pickup-commission-stations">${stationRows}</div></section></section>`;
}
async function pickupPointAdminView(){
 try {
   const d = await api('GET','/api/admin/pickup-points');
   const pending = d.applications.filter(a => ['submitted','under_review','information_required'].includes(a.status)).length;
   const applicationField = (label, value) => `<div class="pickup-detail"><small>${esc(label)}</small><b>${esc(value || '—')}</b></div>`;
   const applicationCard = a => `<article class="box pickup-application-card pickup-admin-application">
     <header class="row"><div><p class="eyebrow">${t('pickup.application')} ${esc(a.application_reference || `#${a.id}`)}</p><h3>${esc(a.proposed_station_name || t('pickup.station'))}</h3></div><span class="badge ${a.status === 'approved' ? 'ok' : a.status === 'rejected' ? 'off' : ''}">${esc(t('pickup.status.'+(a.status || 'draft')))}</span></header>
     <div class="pickup-detail-grid">${applicationField(t('pickup.applicantDetail'), `${a.applicant_name || '—'} · ${a.applicant_type || 'individual'}`)}${applicationField(t('pickup.primaryPhone'), a.applicant_phone)}${applicationField(t('pickup.email'), a.applicant_email)}${applicationField(t('pickup.idDetail'), a.applicant_identifier)}${applicationField(t('pickup.businessName'), a.business_name)}${applicationField(t('pickup.addressDetail'), [a.physical_address,a.building_unit,a.neighbourhood,a.town,a.county].filter(Boolean).join(', '))}${applicationField(t('pickup.hoursDetail'), [a.operating_days,[a.opening_time,a.closing_time].filter(Boolean).join('–')].filter(Boolean).join(' · '))}${applicationField(t('pickup.gpsDetail'), a.latitude != null && a.longitude != null ? `${a.latitude}, ${a.longitude}${a.location_accuracy != null ? ` (±${a.location_accuracy} m)` : ''}` : t('pickup.notCaptured'))}${applicationField(t('pickup.created'), a.created_at ? when(a.created_at) : '')}</div>
     ${a.station_description ? `<p class="pickup-admin-notes"><b>${t('pickup.stationDescriptionDetail')}</b><br>${esc(a.station_description)}</p>` : ''}
     ${a.operational_information && Object.keys(a.operational_information).length ? `<details class="pickup-admin-details"><summary>${t('pickup.readiness')}</summary><pre>${esc(JSON.stringify(a.operational_information,null,2))}</pre></details>` : ''}
     ${a.reviewer_notes ? `<p class="pickup-admin-notes"><b>${t('pickup.reviewerNotes')}</b><br>${esc(a.reviewer_notes)}</p>` : ''}${a.applicant_message ? `<p class="pickup-admin-message"><b>${t('pickup.applicantMessage')}</b><br>${esc(a.applicant_message)}</p>` : ''}
     ${a.status !== 'approved' ? `<div class="pickup-admin-actions">${['submitted','under_review','information_required'].includes(a.status) ? `<form data-form="pickupApprove" data-id="${a.id}"><button class="primary" type="submit">${t('pickup.approve')}</button></form>` : ''}<form class="pickup-review-form" data-form="pickupReview" data-id="${a.id}"><div class="grid2"><label>${t('pickup.reviewAction')}<select name="status"><option value="under_review">${t('pickup.markReview')}</option><option value="information_required">${t('pickup.requestInfo')}</option><option value="rejected">${t('pickup.reject')}</option></select></label><label>${t('pickup.message')}<input name="message" maxlength="2000" placeholder="${t('pickup.messagePlaceholder')}" required></label></div><label>${t('pickup.internalNotes')}<textarea name="notes" maxlength="4000" rows="2" placeholder="${t('pickup.internalNotesPlaceholder')}"></textarea></label><button type="submit">${t('pickup.saveReview')}</button></form></div>` : ''}
   </article>`;
   return `<section class="box pickup-admin-summary"><p class="eyebrow">${icon('store',16)}${t('pickup.network')}</p><div class="pickup-admin-heading"><div><h2>${t('pickup.adminTitle')}</h2><p class="muted">${t('pickup.adminIntro')}</p></div><span class="badge">${d.applications.length} ${t('pickup.totalApplications')}</span></div><div class="grid3"><article><b>${pending}</b><small>${t('pickup.needsReview')}</small></article><article><b>${d.applications.filter(a=>a.status==='approved').length}</b><small>${t('pickup.approvedApplications')}</small></article><article><b>${d.stations.filter(s=>s.status==='active').length}</b><small>${t('pickup.activeStations')}</small></article></div></section><section class="pickup-admin-applications"><div class="row"><div><p class="eyebrow">${t('pickup.inbox')}</p><h2>${t('pickup.application')} · ${t('pickup.network')}</h2></div><small>${d.applications.length ? t('pickup.newestFirst') : t('pickup.noSubmissions')}</small></div><div class="pickup-admin-application-list">${d.applications.map(applicationCard).join('') || `<div class="box pickup-empty-state"><span>${icon('store',30)}</span><h3>${t('pickup.noApplications')}</h3><p class="muted">${t('pickup.noApplicationsHint')}</p></div>`}</div></section><section class="box pickup-admin-stations"><div class="row"><div><p class="eyebrow">${t('pickup.approvedNetwork')}</p><h2>${t('pickup.activeStations')}</h2></div><small>${d.stations.length} ${t('pickup.stationCount')}</small></div><div class="stack">${d.stations.filter(s=>s.status==='active').map(s=>`<div class="row pickup-admin-station-row"><span><b>${esc(s.station_name)}</b><small>${esc(s.station_reference)} · ${esc([s.physical_address,s.town,s.county].filter(Boolean).join(', '))}</small></span><span class="pickup-admin-station-actions"><span class="badge ok">${s.accepting_orders?t('pickup.acceptingOrders'):t('pickup.unavailable')}</span><button type="button" class="ghost danger" data-act="deletePickupPoint" data-id="${s.id}">${t('pickup.deletePoint')}</button></span></div>`).join('') || `<p class="muted">${t('pickup.noActiveStations')}</p>`}</div></section>`;
 } catch { const d=await api('GET','/api/admin/distributors');return `<section class="box"><h2>${t('pickup.adminTitle')}</h2><p class="muted">${t('pickup.migrationRequired')}</p><pre class="distributor-copy">${esc(JSON.stringify(d.applications || [],null,2))}</pre></section>`; }
}
async function pickupPointDashboardView(){
 const data=await api('GET','/api/pickup-point/dashboard');
 const stations=Array.isArray(data.stations)?data.stations:[], inventory=Array.isArray(data.inventory)?data.inventory:[], deliveries=Array.isArray(data.deliveries)?data.deliveries:[], requests=Array.isArray(data.requests)?data.requests:[];
 const deliveryLinesById=new Map();for(const line of (data.deliveryLines||[])){const lines=deliveryLinesById.get(String(line.delivery_id))||[];lines.push(line);deliveryLinesById.set(String(line.delivery_id),lines);}
 const stationById=new Map(stations.map(station=>[String(station.id),station]));
 const orderById=new Map((data.orders||[]).map(order=>[String(order.id),order]));
 const customerById=new Map((data.customers||[]).map(customer=>[String(customer.id),customer]));
 const variantInfo=variantId=>{for(const product of state.products){const variant=(product.variants||[]).find(item=>String(item.id)===String(variantId));if(variant)return {product,variant};}return null;};
 const statusLabel=(prefix,status)=>{const key=`${prefix}.${status}`,label=t(key);return label===key?String(status||'—').replaceAll('_',' '):label;};
 const stationTitle=stations.length===1?stations[0].station_name:t('pickup.stationCountLabel',{n:stations.length});
 const activeDeliveries=deliveries.filter(row=>!['collected','cancelled','returned'].includes(row.status));
 const readyDeliveries=deliveries.filter(row=>row.status==='ready_for_collection');
 const lowStock=inventory.filter(row=>Number(row.available_quantity||0)<=Number(row.reorder_threshold||0)).length;
 const stationCards=stations.map(station=>`<article class="pickup-station-card"><div><p class="eyebrow">${t('pickup.station')}</p><h3>${esc(station.station_name)}</h3><small>${esc(station.station_reference)}</small></div><span class="badge ${station.status==='active'?'ok':'off'}">${esc(t('pickup.stationStatus.'+station.status))}</span><p>${esc([station.physical_address,station.building_unit,station.neighbourhood,station.town,station.county].filter(Boolean).join(', ')||'—')}</p><small>${esc([station.operating_days,[station.opening_time,station.closing_time].filter(Boolean).join('–')].filter(Boolean).join(' · ')||t('pickup.hoursNotSet'))}</small></article>`).join('');
 const inventoryRows=inventory.map(row=>{const info=variantInfo(row.variant_id),station=stationById.get(String(row.pickup_point_id));const available=Number(row.available_quantity||0);return `<div class="pickup-ops-row"><span><b>${esc(info?`${info.product.name} · ${info.variant.label}`:`${t('pickup.variantId')} #${row.variant_id}`)}</b><small>${esc(station?.station_name||'')} · ${t('pickup.availableUnits')} ${available} · ${t('cart.reserved')} ${Number(row.reserved_quantity||0)}</small></span><span class="badge ${available<=Number(row.reorder_threshold||0)?'off':'ok'}">${available<=Number(row.reorder_threshold||0)?t('pickup.lowStock'):t('pickup.inStock')}</span></div>`;}).join('')||`<p class="muted">${t('pickup.noReceivedStock')}</p>`;
 const deliveryRows=deliveries.map(row=>{const order=orderById.get(String(row.order_id)),customer=order?customerById.get(String(order.user_id)):null,station=stationById.get(String(row.station_id)),lines=deliveryLinesById.get(String(row.id))||[],lineSummary=lines.map(line=>{const info=variantInfo(line.variant_id);return info?`${info.product.name} · ${info.variant.label} × ${line.expected_quantity}`:`${t('pickup.variantId')} #${line.variant_id} × ${line.expected_quantity}`;}).join(' · ');return `<article class="pickup-delivery-row"><div><b>${esc(row.dispatch_reference||`#${row.id}`)}</b><small>${esc(station?.station_name||'')} · ${row.created_at?esc(when(row.created_at)):''}</small></div><div><b>${esc(customer?.name||t('pickup.customerOrder'))}</b><small>${esc(customer?.phone||'')}${order?.id?` · ${t('pickup.orderNumber')} #${order.id}`:''}</small></div><span class="badge ${['ready_for_collection','received'].includes(row.status)?'ok':row.status==='cancelled'?'off':''}">${esc(statusLabel('pickup.deliveryStatus',row.status))}</span><small>${lineSummary?esc(lineSummary)+' · ':''}${t('pickup.receivedQuantity')}: ${Number(row.received_quantity||0)} / ${Number(row.expected_quantity||0)}</small></article>`;}).join('')||`<p class="muted">${t('pickup.noDeliveries')}</p>`;
 const requestRows=requests.map(row=>{const info=variantInfo(row.variant_id),station=stationById.get(String(row.station_id));return `<div class="pickup-ops-row"><span><b>${esc(info?`${info.product.name} · ${info.variant.label}`:`${t('pickup.variantId')} #${row.variant_id}`)}</b><small>${esc(station?.station_name||'')} · ${t('pickup.quantity')}: ${Number(row.requested_quantity||0)}${row.reason?` · ${esc(row.reason)}`:''}</small></span><span class="badge ${['approved','dispatched','received'].includes(row.status)?'ok':row.status==='rejected'?'off':''}">${esc(statusLabel('pickup.requestStatus',row.status))}</span></div>`;}).join('')||`<p class="muted">${t('pickup.noRequests')}</p>`;
 const commissionEntries=Array.isArray(data.commissionEntries)?data.commissionEntries:[],commissionSettlements=Array.isArray(data.commissionSettlements)?data.commissionSettlements:[];
 const accruedCommission=commissionEntries.filter(entry=>entry.status==='accrued').reduce((sum,entry)=>sum+Number(entry.commission_amount_kes||0),0),settledCommission=commissionSettlements.reduce((sum,entry)=>sum+Number(entry.amount_kes||0),0);
 const commissionRows=commissionEntries.filter(entry=>entry.status==='accrued').map(entry=>{const info=variantInfo(entry.variant_id),station=stationById.get(String(entry.pickup_point_id)),rate=entry.rate_type==='percentage'?`${entry.rate_value}%`:money(entry.rate_value)+' / '+t('pickup.units');return `<div class="pickup-ops-row"><span><b>${esc(info?`${info.product.name} · ${info.variant.label}`:`${t('pickup.variantId')} #${entry.variant_id}`)}</b><small>${esc(station?.station_name||'')} · ${t('pickup.orderNumber')} #${entry.order_id} · ${Number(entry.quantity||0)} ${t('pickup.units')} · ${esc(rate)}</small></span><strong>${money(entry.commission_amount_kes)}</strong></div>`;}).join('')||`<p class="muted">${t('pickup.noAccruedCommission')}</p>`;
 const settlementRows=commissionSettlements.slice(0,6).map(entry=>`<div class="pickup-ops-row"><span><b>${esc(entry.period_start)} – ${esc(entry.period_end)}</b><small>${entry.settled_at?esc(when(entry.settled_at)):''}</small></span><strong>${money(entry.amount_kes)}</strong></div>`).join('')||`<p class="muted">${t('pickup.noSettlements')}</p>`;
 const stationOptions=stations.map(station=>`<option value="${station.id}">${esc(station.station_name)}</option>`).join('');
 const variantOptions=state.products.flatMap(product=>(product.variants||[]).map(variant=>`<option value="${variant.id}">${esc(product.name)} · ${esc(variant.groupName||'')} · ${esc(variant.label)}</option>`)).join('');
 return `<section class="pickup-dashboard"><header class="pickup-dashboard-head"><div><p class="eyebrow">${icon('store',16)}${t('pickup.operator')}</p><h1>${esc(stationTitle)}</h1><p class="muted">${t('pickup.dashboardIntro')}</p></div><div class="pickup-dashboard-actions"><span class="badge ok">${t('pickup.accountRole')}</span><button type="button" class="ghost" data-act="logout">${icon('logout',16)}${t('nav.logout')}</button></div></header><div class="grid3 pickup-metrics"><article class="box"><b>${inventory.reduce((n,row)=>n+Math.max(0,Number(row.available_quantity||0)),0)}</b><small>${t('pickup.availableUnits')}</small></article><article class="box"><b>${activeDeliveries.length}</b><small>${t('pickup.incomingDeliveries')}</small></article><article class="box"><b>${readyDeliveries.length}</b><small>${t('pickup.readyCollections')}</small></article><article class="box"><b>${requests.filter(row=>['pending','under_review'].includes(row.status)).length}</b><small>${t('pickup.openRequests')}</small></article><article class="box"><b>${lowStock}</b><small>${t('pickup.lowStockItems')}</small></article><article class="box pickup-commission-metric"><b>${money(accruedCommission)}</b><small>${t('pickup.accruedCommission')}</small></article></div><section class="pickup-station-grid">${stationCards}</section><section class="box pickup-commission-panel"><div class="row"><div><p class="eyebrow">${t('pickup.commissions')}</p><h2>${t('pickup.accruedCommission')}</h2></div><span class="badge ${accruedCommission?'ok':'off'}">${accruedCommission? t('pickup.awaitingMonday'):t('pickup.noAccruedCommission')}</span></div><p class="muted">${t('pickup.commissionExplanation')}</p><div class="pickup-dashboard-columns"><div class="pickup-ops-list">${commissionRows}</div><div><h3>${t('pickup.settlementHistory')}</h3><div class="pickup-ops-list">${settlementRows}</div>${settledCommission?`<small class="muted">${t('pickup.totalSettled')}: ${money(settledCommission)}</small>`:''}</div></div></section><div class="pickup-dashboard-columns"><section class="box"><div class="row"><div><p class="eyebrow">${t('pickup.stockControl')}</p><h2>${t('pickup.inventory')}</h2></div><small>${t('pickup.ledgerBalance')}</small></div><div class="pickup-ops-list">${inventoryRows}</div></section><section class="box"><div class="row"><div><p class="eyebrow">${t('pickup.dispatch')}</p><h2>${t('pickup.deliveries')}</h2></div><small>${deliveries.length} ${t('pickup.deliveryRecords')}</small></div><div class="pickup-delivery-list">${deliveryRows}</div></section></div><section class="pickup-dashboard-columns"><section class="box"><div class="row"><div><p class="eyebrow">${t('pickup.replenishment')}</p><h2>${t('pickup.stockRequests')}</h2></div></div><div class="pickup-ops-list">${requestRows}</div></section><section class="box"><h2>${t('pickup.requestReplenishment')}</h2><p class="muted">${t('pickup.replenishmentHint')}</p><form class="form" data-form="pickupStockRequest"><label>${t('pickup.station')}<select name="stationId" required>${stationOptions}</select></label><label>${t('pickup.variantId')}<select name="variantId" required><option value="">${t('pickup.chooseVariant')}</option>${variantOptions}</select></label><label>${t('pickup.quantity')}<input name="quantity" type="number" min="1" required></label><label>${t('pickup.reason')}<textarea name="reason" maxlength="1000" required></textarea></label><button class="primary">${t('pickup.submitRequest')}</button></form></section></div></section>`;
}

async function adminLocations() {
 const data = await api('GET', '/api/admin/locations');
 const form = location => `<form class="box form" data-form="businessLocation" data-id="${location.id || 'new'}"><h3>${esc(location.name || t('locations.new'))}</h3><label>${t('locations.name')}<input name="locationName" required maxlength="150" value="${esc(location.name || '')}"></label><label>${t('locations.address')}<textarea name="address" maxlength="1000">${esc(location.address || '')}</textarea></label><fieldset class="location-class-options"><legend>${t('locations.classes')}</legend>${data.classifications.map(c=>`<label><input type="checkbox" name="classification" value="${c.id}" ${data.assignments.some(a=>a.location_id===location.id && a.classification_id===c.id)?'checked':''}><span><b>${esc(c.name)}</b><small>${esc(c.description)}</small></span></label>`).join('')}</fieldset><label><input type="checkbox" name="active" ${location.active?'checked':''}>${t('locations.active')}</label><button class="primary">${t('admin.save')}</button></form>`;
 return `<section class="box"><h2>${t('locations.heading')}</h2><p>${t('locations.help')}</p></section><div class="two location-management">${form({})}${data.locations.map(form).join('')}</div><form class="box form" data-form="locationClassification"><h3>${t('locations.addClass')}</h3><label>${t('locations.name')}<input name="className" required maxlength="100"></label><label>${t('locations.description')}<textarea name="description" maxlength="1000"></textarea></label><button class="primary">${t('admin.save')}</button></form>`;
}

async function adminProducts() {
  const { products } = await api('GET', `/api/admin/products?lang=${lang}`);
  const matches = products.filter(p => `${p.name} ${p.description}`.toLowerCase().includes(adminProductQuery));
  const categories = [...new Set(products.map(p => String(p.category || '').trim()).filter(Boolean))].sort((a, b) => categoryLabel(a).localeCompare(categoryLabel(b), LOCALE_TAG[lang]));
  const categoryList = `<datalist id="admin-categories">${categories.map(c => `<option value="${esc(c)}">${esc(categoryLabel(c))}</option>`).join('')}</datalist>`;
  const otherLanguages = ['en', 'sw', 'zh'].filter(language => language !== lang);
  const create = `<section class="admin-product-tools">
      <div class="product-management-toolbar">
        <label class="admin-product-search">${icon('search',19)}<input type="search" data-product-search aria-label="${t('admin.productSearch')}" placeholder="${t('admin.productSearch')}" value="${esc(adminProductQuery)}"></label>
        <span class="product-count" data-product-count>${t('admin.productCount',{n:matches.length})}</span>
        <div class="product-toolbar-actions"><button type="button" data-act="openPriceSheet">${icon('grid',17)}${t('sheet.shortTitle')}</button><button type="button" class="primary add-product-button" data-act="openAddProduct">${icon('plus',18)}${t('admin.addProduct')}</button></div>
      </div>
      <div id="product-price-sheet"></div>
      <details class="add-product-panel" id="new-product-panel">
        <summary>${icon('plus', 18)}${t('admin.addProduct')}<small>${t('admin.addProductHint')}</small></summary>
        <form class="new-product-form" data-form="newProduct" id="new-product-form">
          <div class="new-product-fields">
            <label>${t('auth.name')}<input name="name" required maxlength="100"></label>
            <label>${t('admin.description')}<textarea name="description" maxlength="2000"></textarea></label>
            <div class="grid2"><label>${t('shop.categories')}<input name="category" list="admin-categories" required maxlength="100" placeholder="${t('shop.categories')}"></label><label>${t('shop.small')}<input name="label" required maxlength="100"></label></div>
            <div class="grid2"><label>${t('admin.price')}<input name="priceKes" type="number" min="1" required></label><label>${t('admin.stock')}<input name="stock" type="number" min="0" required></label></div>
          </div>
          <div class="new-product-image">
            <div class="image-preview" id="image-preview-new">${icon('box', 32)}</div>
            <label>${t('admin.image')}<input name="imageUrl" type="url" placeholder="https://..."></label>
            ${imageUploadField('imageFile', 'new', t('admin.imageUpload'))}
          </div>
          <button class="primary">${icon('plus', 18)}${t('admin.addProduct')}</button>
        </form>
      </details>
    </section>${categoryList}
    <div class="admin-product-grid">${products.map(p => `<article class="product-editor-card" data-product-card data-product-name="${esc(`${p.name} ${p.description}`.toLowerCase())}" ${`${p.name} ${p.description}`.toLowerCase().includes(adminProductQuery) ? '' : 'hidden'}>
      <form class="product-editor-form" data-form="product" data-id="${p.id}">
        <div class="product-editor-head">
          <div class="product-admin-image" id="image-preview-${p.id}">${p.imageUrl ? `<img data-product-image data-fallback="${productIcon(p)}" src="${esc(p.imageUrl)}" alt="" loading="lazy">` : icon(productIcon(p), 36)}</div>
          <div class="product-heading"><div class="row"><span class="badge off">#${p.id}</span><label class="chk"><input name="active" type="checkbox" ${p.active ? 'checked' : ''}>${t('admin.visible')}</label></div>
            <h3>${esc(p.name)}</h3><small>${esc(categoryLabel(p.category))} · ${t('admin.variantCount', { n: p.variants.length })}</small><div class="product-class-summary">${[...new Set(p.variants.map(v=>v.groupName||t('showroom.defaultGroup')))].map(name=>`<span>${esc(name)}</span>`).join('')}</div><button type="button" class="primary product-open-editor" data-act="toggleProductEditor">${t('showroom.edit')}</button>
          </div>
        </div>
        <div class="product-image-fields">
          <label>${t('admin.image')}<input name="imageUrl" type="url" value="${esc(p.imageUrl || '')}" placeholder="https://..."></label>
          ${imageUploadField('imageFile', String(p.id), t('admin.imageUpload'))}
        </div>
        <div class="product-edit-fields">
          <label>${t('auth.name')}<input name="name-${lang}" value="${esc(p.names[lang])}" required maxlength="100"></label>
          <label>${t('shop.categories')}<input name="category" list="admin-categories" required maxlength="100" value="${esc(p.category || '')}"></label>
          <label class="product-description-field">${t('admin.description')}<textarea name="description-${lang}" maxlength="2000">${esc(p.descriptions[lang])}</textarea></label>
        </div>
        ${otherLanguages.map(language => `<input type="hidden" name="name-${language}" value="${esc(p.names[language])}"><input type="hidden" name="description-${language}" value="${esc(p.descriptions[language])}">`).join('')}
        <datalist id="fragrances-${p.id}">${[...new Set(p.variants.map(v=>v.groupName).filter(Boolean))].map(name=>`<option value="${esc(name)}"></option>`).join('')}</datalist><div class="product-classification-help">${icon('droplet',20)}<p>${t('admin.fragranceHelp')}</p></div><div class="product-variants"><div class="product-section-heading"><h4>${t('admin.variants')}</h4><small>${t('admin.priceAndStock')}</small></div>
          ${[...p.variants].sort((a,b)=>(a.groupName||'').localeCompare(b.groupName||'')||a.label.localeCompare(b.label)).map((v,index,items) => `${index===0||v.groupName!==items[index-1].groupName?`<div class="variant-group-heading"><h4>${icon('droplet',18)}${esc(v.groupName||t('showroom.defaultGroup'))}</h4><span>${p.variants.filter(item=>item.groupName===v.groupName).length} ${t('showroom.options')}</span><button type="button" data-act="addFragranceSize" data-group="${esc(v.groupName||'')}">${icon('plus',15)}${t('admin.addVariant')}</button></div>`:''}<div class="variant-editor">
            <div class="variant-editor-image" id="image-preview-variant-${v.id}">${v.imageUrl ? `<img data-product-image data-fallback="${productIcon(p)}" src="${esc(v.imageUrl)}" alt="" loading="lazy">` : icon(productIcon(p), 26)}</div>
            <div class="variant-identification"><label>${t('sheet.groupName')}<input name="group-${v.id}" list="fragrances-${p.id}" maxlength="200" value="${esc(v.groupName||'')}" placeholder="${t('admin.fragrancePlaceholder')}"></label><label>${t('sheet.label')}<input name="size-${v.id}" required maxlength="100" value="${esc(v.labels?.en||v.label)}"></label></div><label class="variant-price">${t('admin.price')}<input name="price-${v.id}" type="number" min="1" value="${v.priceKes}"></label>
            <label class="variant-stock">${t('admin.stock')}<input name="stock-${v.id}" type="number" min="0" value="${v.stock}"></label>
            ${imageUploadField(`variantImage-${v.id}`, `variant-${v.id}`, t('admin.variantImageUpload'), { variant: true })}
            <button type="button" class="ghost danger variant-delete-button" data-act="deleteVariant" data-id="${p.id}" data-variant-id="${v.id}">${t('admin.delete')}</button>
          </div>`).join('')}
        </div>
        <button class="primary save-product-button">${icon('save', 18)}${t('admin.save')}</button>
      </form>
      <details class="add-variant-panel"><summary>${icon('plus', 16)}${t('admin.addVariant')}</summary><form class="new-variant-form" data-form="newVariant" data-id="${p.id}"><label>${t('sheet.groupName')}<input name="groupName" list="fragrances-${p.id}" required maxlength="200" placeholder="${t('admin.fragrancePlaceholder')}"></label><label>${t('shop.small')}<input name="label" required maxlength="100"></label><label>${t('admin.price')}<input name="priceKes" type="number" min="1" required></label><label>${t('admin.stock')}<input name="stock" type="number" min="0" step="1" required></label><label>${t('sheet.imageUrl')}<input name="imageUrl" type="url" placeholder="https://..."></label><div class="new-variant-media"><div class="variant-editor-image" id="image-preview-new-variant-${p.id}">${icon('bottle',26)}</div>${imageUploadField('imageFile',`new-variant-${p.id}`,t('admin.variantImageUpload'))}</div><details class="new-variant-translations"><summary>${t('admin.sizeTranslations')}</summary><label>Kiswahili<input name="labelSw" maxlength="100"></label><label>中文<input name="labelZh" maxlength="100"></label></details><p class="new-variant-help">${t('admin.completeVariantHint')}</p><button class="primary">${t('admin.addVariant')}</button></form></details>
    </article>`).join('')}</div>
    <div class="empty" data-product-empty ${matches.length ? 'hidden' : ''}>${icon('search', 36)}<p>${t('admin.noProductsMatch')}</p></div>`;
  return create;
}
async function adminPromos() {
  const [{ promotions }, { products }] = await Promise.all([api('GET', '/api/admin/promotions'), api('GET', `/api/admin/products?lang=${lang}`)]);
  const name = id => products.find(p => p.id === id)?.name || '';
  return `<form class="box form" data-form="promo" style="margin-bottom:16px;max-width:640px">
      <div class="grid2"><label>${t('admin.promoProduct')}<select name="productId">${products.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>
      <label>${t('admin.pct')}<input name="pct" type="number" min="1" max="90" value="10"></label></div>
      <div class="grid2"><label>${t('admin.starts')}<input name="startsAt" type="datetime-local"></label><label>${t('admin.ends')}<input name="endsAt" type="datetime-local"></label></div><div><button class="primary">${t('admin.addPromo')}</button></div></form>
    <div class="table"><table><tbody>${promotions.map(x => `<tr><td><b>${esc(name(x.product_id))}</b> · ${x.pct}%<br><small>${x.starts_at?esc(new Date(x.starts_at).toLocaleString(LOCALE_TAG[lang])):'—'} → ${x.ends_at?esc(new Date(x.ends_at).toLocaleString(LOCALE_TAG[lang])):'—'}</small></td>
      <td>${x.active ? `<span class="badge ok">${t('admin.live')}</span>` : `<span class="badge off">${t('admin.paused')}</span>`}</td>
      <td style="text-align:right"><button class="ghost" data-act="promo" data-id="${x.id}" data-on="${x.active ? 0 : 1}">${x.active ? t('admin.pause') : t('admin.start')}</button>
      <button class="ghost danger" data-act="promoDel" data-id="${x.id}">${t('admin.delete')}</button></td></tr>`).join('') || `<tr><td class="muted">—</td></tr>`}</tbody></table></div>`;
}
async function adminOrders() {
  const { orders } = await api('GET', `/api/admin/orders?lang=${lang}`);
  return `<div class="stack">${orders.map(o=>`<article class="box order-admin"><div class="row"><h3>#${o.id} · ${esc(o.customer)}</h3><b>${money(o.totalKes)}</b></div><small>${when(o.createdAt)}</small><div class="row"><span class="badge off">${t('status.'+o.status)}</span><span class="badge off">${t('payment.'+o.paymentStatus)}</span></div><div class="dispatch-items">${o.items.map(i=>`<article class="dispatch-item">${i.imageUrl?`<img src="${esc(i.imageUrl)}" alt="${esc(i.productName)}" loading="lazy">`:icon('bottle',28)}<div><b>${esc(i.productName)}</b><p>${t('sheet.groupName')}: ${esc(i.fragrance||t('showroom.defaultGroup'))}</p><p>${t('sheet.sizeShort')}: ${esc(i.variantLabel)}</p><small>${t('sheet.optionRef')}: #${i.variantId||'—'} ${i.isFree?t('acc.free'):''}</small></div><strong>${i.qty} ×</strong></article>`).join('')}</div>
    ${orderFulfillmentMarkup(o)}${o.deliveryKes || o.discountKes ? `<div class="loyalty-order-metadata"><span>${t('cart.deliveryFee')}: ${money(o.deliveryKes)}</span><span>${t('loyalty.discount')}: ${money(o.discountKes)}</span></div>` : ''}
    ${o.paymentStatus==='pending'?`<form class="form" data-form="confirmPayment" data-id="${o.id}"><p class="muted">${t('admin.verify')}</p><div class="grid2"><label>${t('order.reference')}<input name="reference" value="${esc(o.paymentRef||'')}" required></label><label>${t('admin.amount')}<input type="number" name="amount" required min="1"></label></div><button class="primary">${t('admin.confirmPayment')}</button><button type="button" data-act="adminStatus" data-id="${o.id}" data-status="cancelled">${t('order.cancel')}</button></form>`:({confirmed:'packed',packed:'dispatched',dispatched:'delivered'}[o.status]?`<button data-act="adminStatus" data-id="${o.id}" data-status="${{confirmed:'packed',packed:'dispatched',dispatched:'delivered'}[o.status]}">${t('status.'+({confirmed:'packed',packed:'dispatched',dispatched:'delivered'}[o.status]))}</button>`:'')}
    ${o.paymentStatus==='paid'&&!['cancelled','refunded'].includes(o.status)?`<button type="button" class="ghost danger" data-act="refundOrder" data-id="${o.id}">${t('loyalty.recordRefund')}</button>`:''}
    </article>`).join('')||t('acc.noOrders')}</div>`;
}
async function adminCustomers() {
  const { customers } = await api('GET', `/api/admin/customers?lang=${lang}`);
  return `<div class="table"><table><thead><tr><th>${t('admin.customer')}</th><th>${t('admin.code')}</th><th>${t('admin.referrer')}</th><th>${t('admin.referrals')}</th><th>${t('admin.progress')}</th><th>${t('admin.claimed')}</th><th>${t('loyalty.points')}</th><th>${t('loyalty.status')}</th></tr></thead><tbody>
    ${customers.map(c => `<tr><td><b>${esc(c.name)}</b><br><small>${esc(c.email)}</small></td><td>${esc(c.code)}</td><td>${esc(c.referrer || '—')}</td><td>${c.referredCount}</td>
      <td>${c.progress.map(p => `${esc(p.name)}: ${p.count}/${c.required}`).join('<br>') || '—'}</td><td>${c.rewardsClaimed}</td>
      <td>${Number(c.loyaltyPoints || 0).toLocaleString(LOCALE_TAG[lang])}</td><td><button type="button" class="ghost ${c.loyaltySuspended ? '' : 'danger'}" data-act="suspendLoyalty" data-id="${c.id}" data-suspended="${c.loyaltySuspended ? '1' : '0'}">${t(c.loyaltySuspended ? 'loyalty.unsuspend' : 'loyalty.suspend')}</button></td></tr>`).join('') || `<tr><td colspan="8" class="muted">—</td></tr>`}
    </tbody></table></div>`;
}

async function adminAudit(){const {events,rewards}=await api('GET','/api/admin/audit');return `<div class="two"><div class="box"><h3>${t('admin.auditActions')}</h3>${events.map(e=>`<p><b>${esc(e.action)}</b><br><small>${when(e.created_at)} · #${e.admin_id} · ${esc(e.details)}</small></p>`).join('')||'—'}</div><div class="box"><h3>${t('admin.auditRewards')}</h3>${rewards.map(e=>`<p><b>${esc(e.kind)} ${e.units}</b><br><small>#${e.user_id} · #${e.product_id} · ${t('admin.order')} #${e.order_id}</small></p>`).join('')||'—'}</div></div>`;}
async function showroomView(id,variantId){
 const p=state.products.find(p=>p.id===id);if(!p)return `<section class="box">${t('err.not_found')}</section>`;
 const {records}=await api('GET','/api/showroom');const record=records.find(r=>r.product_id===id);const content=record?.content||{};const generalFields=content.translations?.[lang]||{};
 const v=p.variants.find(v=>v.id===variantId)||p.variants.find(v=>v.stock>0)||p.variants[0];if(!v)return '';
 const exactSelected=p.variants.some(option=>option.id===variantId);
 const details=exactSelected?(content.variantDetails?.[v.id]||{}):{};
 const fields={...generalFields,...details.translations?.[lang]};const media=(content.media||[]).filter(m=>!m.variantId||(exactSelected&&m.variantId===v.id));
 const image=exactSelected?(media.find(m=>m.type==='image'&&m.variantId===v.id)?.url||v.imageUrl||''):(p.imageUrl||media.find(m=>m.type==='image')?.url||'');
 const related=(content.related||[]).map(id=>state.products.find(p=>p.id===id)).filter(p=>p&&p.variants.some(v=>v.stock>0));
 const pricePer=details.volumeMl?`${money(v.priceNowKes/(details.volumeMl/1000))} / L`:details.weightGrams?`${money(v.priceNowKes/(details.weightGrams/1000))} / kg`:'';
 const fragranceOf=option=>option.groupName?.trim()||content.variantDetails?.[option.id]?.fragrance?.trim()||content.variantDetails?.[option.id]?.groupName?.trim()||t('showroom.defaultGroup');
 const groups=new Map();
 p.variants.forEach(option=>{const name=fragranceOf(option);if(!groups.has(name))groups.set(name,[]);groups.get(name).push(option);});
 const requestedGroup=currentRoute().params.get('group');
 const selectedGroup=exactSelected?fragranceOf(v):(requestedGroup&&groups.has(requestedGroup)?requestedGroup:null);
 const hierarchy=`<div class="showroom-option-builder"><div class="showroom-option-step"><span>01</span><h3>${t('showroom.chooseGroup')}</h3></div><div class="showroom-group-choices">${[...groups].map(([name,options])=>{const first=options.find(o=>o.stock>0)||options[0];return `<button type="button" class="showroom-group-choice ${name===selectedGroup?'selected':''}" data-act="selectShowroomOption" data-id="${p.id}" data-group="${esc(name)}" aria-pressed="${name===selectedGroup}">${first.imageUrl?`<img src="${esc(first.imageUrl)}" alt="" loading="lazy">`:icon('droplet',24)}<b>${esc(name)}</b><small>${options.length} ${t('showroom.options')}</small></button>`;}).join('')}</div><div class="showroom-option-step"><span>02</span><h3>${t('showroom.chooseOption')}</h3></div><div class="showroom-leaf-choices">${(groups.get(selectedGroup)||[]).map(option=>`<button type="button" class="showroom-leaf-choice ${exactSelected&&option.id===v.id?'selected':''}" data-act="selectShowroomOption" data-id="${p.id}" data-variant="${option.id}" aria-pressed="${exactSelected&&option.id===v.id}">${option.imageUrl?`<img src="${esc(option.imageUrl)}" alt="" loading="lazy">`:''}<span><b>${esc(option.label)}</b><small>${option.stock?t('cart.stockAvailable',{n:option.stock}):t('shop.soldout')}</small></span></button>`).join('')}</div><p class="showroom-selection-trail">${esc(p.name)} ${icon('chevronRight',12)} ${selectedGroup?esc(selectedGroup):t('showroom.chooseGroup')} ${icon('chevronRight',12)} <b>${exactSelected?esc(v.label):t('showroom.chooseOption')}</b></p></div>`;
 let recent=[];try{recent=JSON.parse(localStorage.getItem('sokogo_recent')||localStorage.getItem('charm_recent')||'[]');}catch{}localStorage.setItem('sokogo_recent',JSON.stringify([id,...recent.filter(x=>x!==id)].slice(0,12)));
 return `<div class="showroom-page"><nav class="showroom-breadcrumb" aria-label="${t('nav.primary')}"><a href="#/shop">${icon('store',16)}${t('nav.shop')}</a>${icon('chevronRight',14)}<span>${esc(p.name)}</span></nav><section class="showroom-main product-card"><div class="showroom-gallery">${image?`<button class="art" data-act="openProductGallery"><img src="${esc(image)}" alt="${esc(p.name)}${exactSelected?' · '+esc(fragranceOf(v))+' · '+esc(v.label):''}"></button>`:`<div class="showroom-image-empty">${icon('bottle',48)}<p>${t(exactSelected?'showroom.noOptionImage':'showroom.chooseGroup')}</p></div>`}<div class="showroom-thumbnails">${media.filter(m=>m.type==='image').map(m=>`<button data-act="showroomImage" data-image="${esc(m.url)}"><img loading="lazy" src="${esc(m.url)}" alt="${esc(m.title)}"></button>`).join('')}</div><section class="showroom-image-details"><h2>${t('showroom.selectedDetails')}</h2><p class="distributor-copy">${esc(fields.overview||p.description)}</p><div class="showroom-education">${['benefits','usage','applications','ingredients','safety','storage','faq'].filter(k=>fields[k]).map(k=>`<details><summary>${t('showroom.'+k)}</summary><p>${esc(fields[k])}</p></details>`).join('')}</div></section></div><div class="showroom-purchase"><div class="showroom-product-meta"><span class="cat">${t('cat.'+p.category)}</span><span class="badge ${v.stock?'ok':'off'}">${v.stock?t('cart.stockAvailable',{n:v.stock}):t('shop.soldout')}</span></div><h1>${esc(p.name)}</h1><p class="showroom-variant-title">${exactSelected?esc(v.label):t('showroom.chooseOption')}</p><div class="showroom-price-line" ${exactSelected?'':'hidden'}><strong class="price">${money(v.priceNowKes)}</strong>${v.priceNowKes<v.priceKes?`<span class="was">${money(v.priceKes)}</span><span class="badge">${t('shop.off',{pct:p.promoPct})}</span>`:''}</div>${exactSelected&&pricePer?`<p class="showroom-unit-price">${esc(pricePer)}</p>`:''}${hierarchy}<select hidden aria-hidden="true" tabindex="-1" data-showroom-variant data-product="${p.id}" data-variant-select>${p.variants.map(x=>`<option value="${x.id}" ${x.id===v.id?'selected':''} data-image="${esc(x.imageUrl||p.imageUrl)}" data-label="${esc(x.label)}">${esc(x.label)} · ${money(x.priceNowKes)} · ${x.stock}</option>`).join('')}</select><p>${Object.entries(details).filter(([k])=>!['groupName','volumeMl','weightGrams','translations'].includes(k)).map(([k,value])=>`${esc(t('showroom.'+k))}: ${esc(value)}`).join(' · ')}</p><label>${t('showroom.quantity')}<input data-showroom-qty type="number" value="1" min="1" max="${Math.min(50,v.stock)}" ${exactSelected&&v.stock?'':'disabled'}></label><p>${t('showroom.selected')} <span data-showroom-total>${exactSelected?money(v.priceNowKes):t('showroom.chooseOption')}</span></p><button class="primary block" data-act="add" data-id="${p.id}" ${exactSelected&&v.stock?'':'disabled'}>${t('shop.add')}</button><div class="showroom-secondary-actions"><button data-act="compareProduct" data-id="${p.id}">${icon('grid',16)}${t('showroom.compare')}</button><button data-act="reviews" data-id="${p.id}">${icon('user',16)}${t('ui.extra0')}</button></div></div></section><section class="showroom-videos">${media.filter(m=>m.type==='video').map(m=>`<article><h3>${esc(m.title)}</h3><video controls preload="none" src="${esc(m.url)}"></video></article>`).join('')}${media.filter(m=>m.type==='youtube').map(m=>{const url=new URL(m.url);const id=url.hostname==='youtu.be'?url.pathname.slice(1):url.searchParams.get('v')||url.pathname.split('/').pop();return /^[A-Za-z0-9_-]{11}$/.test(id||'')?`<article><h3>${esc(m.title)}</h3><iframe loading="lazy" src="https://www.youtube-nocookie.com/embed/${id}" title="${esc(m.title)}" allow="fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe></article>`:'';}).join('')}${media.filter(m=>m.type==='guide').map(m=>`<a href="${esc(m.url)}" target="_blank" rel="noopener">${esc(m.title)}</a>`).join('')}</section>${related.length?`<h2>${t('showroom.related')}</h2><div class="grid">${related.map(p=>productCard(p)).join('')}</div>`:''}</div>`;
}
let comparisonIds=[];
async function compareView(ids){
 const chosen=(ids||'').split(',').map(Number).slice(0,4);comparisonIds=chosen.filter(id=>state.products.some(p=>p.id===id));
 const products=state.products.filter(p=>chosen.includes(p.id));const {records}=await api('GET','/api/showroom');
 const rows=['overview','benefits','applications','usage','safety'];
 return `<section class="box"><h1>${t('showroom.compare')}</h1><label>${t('showroom.addComparison')}<select data-compare-select><option value="">${t('showroom.choose')}</option>${state.products.filter(p=>!chosen.includes(p.id)).map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label><div class="showroom-comparison">${products.map(p=>{const c=records.find(r=>r.product_id===p.id)?.content||{};const fields=c.translations?.[lang]||{};return `<article><h2>${esc(p.name)}</h2>${p.imageUrl?`<img src="${esc(p.imageUrl)}" alt="${esc(p.name)}" loading="lazy">`:''}${p.variants.map(v=>{const d=c.variantDetails?.[v.id]||{};const rate=d.volumeMl?`${money(v.priceNowKes/(d.volumeMl/1000))}/L`:d.weightGrams?`${money(v.priceNowKes/(d.weightGrams/1000))}/kg`:'';return `<section><b>${esc(v.label)}</b><p>${money(v.priceNowKes)} · ${v.stock}</p><p>${esc(rate)}</p>${['fragrance','formulation','packaging'].filter(k=>d[k]).map(k=>`<p>${t('showroom.'+k)}: ${esc(d[k])}</p>`).join('')}</section>`;}).join('')}${rows.map(key=>`<section><h3>${t('showroom.'+key)}</h3><p>${esc(fields[key]||(key==='overview'?p.description:t('showroom.notProvided')))}</p></section>`).join('')}<a href="#/product?id=${p.id}">${t('showroom.details')}</a></article>`;}).join('')}</div><a href="#/shop">${t('nav.shop')}</a></section>`;
}
document.addEventListener('change',e=>{if(e.target.matches('[data-compare-select]')&&e.target.value){comparisonIds.push(+e.target.value);location.hash=`#/compare?ids=${comparisonIds.slice(-4).join(',')}`;}});
async function merchandiserView(){const {records}=await api('GET','/api/showroom');const purposes=[...new Set(records.flatMap(r=>r.content.purposes||[]))];return `<section class="box showroom-assistant"><span class="chip">SOKOGO</span><h1>${t('showroom.assistant')}</h1><p>${t('showroom.guidance')}</p><form class="form" data-form="merchandiser"><label>${t('showroom.purpose')}<select name="purpose"><option value="">${t('loyalty.allProducts')}</option>${purposes.map(p=>`<option>${esc(p)}</option>`).join('')}</select></label><label>${t('showroom.budget')}<input name="budget" type="number" min="0" step="1"></label><label>${t('showroom.fragrance')}<input name="fragrance" maxlength="200"></label><button class="primary">${t('showroom.find')}</button></form><div data-merchandiser-results aria-live="polite"></div></section>`;}
async function adminShowroom(){
 const [{products},{records}]=await Promise.all([api('GET','/api/admin/products'),api('GET','/api/admin/showrooms')]);
 return `<section class="showroom-admin"><header class="showroom-admin-hero"><div><p class="eyebrow">${icon('sparkle',16)} SOKOGO STUDIO</p><h2>${t('admin.tab.showroom')}</h2><p>${t('showroom.studioIntro')}</p></div><span class="showroom-studio-count">${products.length} ${t('showroom.products')}</span></header><div class="showroom-admin-toolbar"><label>${icon('search',18)}<input data-showroom-search type="search" placeholder="${t('showroom.search')}" aria-label="${t('showroom.search')}"></label><a class="text-link" href="#/shop">${t('admin.viewStore')}${icon('arrowRight',16)}</a></div><div class="showroom-admin-grid">${products.map(p=>{const record=records.find(r=>r.product_id===p.id);return `<article class="showroom-admin-card" data-showroom-card data-name="${esc(p.name.toLowerCase())}"><div class="showroom-admin-card-art">${p.imageUrl||p.variants.find(v=>v.imageUrl)?.imageUrl?`<img src="${esc(p.imageUrl||p.variants.find(v=>v.imageUrl).imageUrl)}" alt="${esc(p.name)}" loading="lazy">`:icon(productIcon(p),44)}<span class="badge ${record?.published?'ok':'off'}">${t(record?.published?'showroom.published':'showroom.draft')}</span></div><div class="showroom-admin-card-body"><span class="cat">${t('cat.'+p.category)}</span><h3>${esc(p.name)}</h3><p class="muted">${p.variants.length} ${t('showroom.variantsCount')}</p><div class="row"><button class="primary" data-act="editShowroom" data-id="${p.id}">${icon('settings',16)}${t('showroom.edit')}</button><a class="btn" href="#/product?id=${p.id}">${icon('eye',17)}${t('showroom.details')}</a></div></div></article>`;}).join('')}</div><p data-showroom-search-empty hidden>${t('shop.empty')}</p><div id="showroom-editor"></div></section>`;
}

// ---------- actions ----------
const ACTIONS = {
  async logout(){try{await api('POST','/api/auth/logout');state.user=null;claimKeys={};checkoutKey=null;location.hash='#/home';render();}catch(e){fail(e);}},
  async settlePickupCommissions(){if(!confirm(t('pickup.settleConfirm')))return;try{const result=await api('POST','/api/admin/pickup-commissions/settle',{});toast(result.settlements?.length?t('pickup.settledSuccess'):t('pickup.noDueSettlements'));await refreshCurrentView();}catch(e){fail(e);}},
  async settlePickupPointCommissions(_,el){const pointId=el?.dataset.pointId;if(!pointId||!confirm(t('pickup.clearConfirm')))return;try{const result=await api('POST',`/api/admin/pickup-commissions/settle/${pointId}`,{});toast(result.settlements?.length?t('pickup.settledSuccess'):t('pickup.noDueSettlements'));await refreshCurrentView();}catch(e){fail(e);}},
  async deletePickupPoint(id){if(!id||!confirm(t('pickup.deletePointConfirm')))return;try{await api('DELETE',`/api/admin/pickup-points/${id}`);toast(t('pickup.deletedPoint'));await refreshCurrentView();}catch(e){fail(e);}},
  async cancelOrder(id){if(!confirm(t('order.cancelAsk')))return;try{await api('PATCH',`/api/orders/${id}`,{cancel:true});render();}catch(e){fail(e);}},
  async adminStatus(id,el){if(!confirm(t('admin.confirmChange')))return;try{await api('PATCH',`/api/admin/orders/${id}`,{status:el.dataset.status});await refreshCurrentView();}catch(e){fail(e);}},
  viewProduct(id,el) {
    const selected=el.closest('.product-card')?.querySelector('[data-variant-select]')?.value;
    location.hash=`#/product?id=${id}${selected?`&variant=${selected}`:''}`;
  },
  add(id, el) {
    const vid = +el.closest('.product-card').querySelector('[data-variant-select]').value;
    const quantityInput = el.closest('.product-card').querySelector('[data-showroom-qty]');
    const requestedQty = quantityInput ? Number(quantityInput.value) : 1;
    if (!Number.isInteger(requestedQty) || requestedQty < 1 || requestedQty > 50) return toast(t('err.invalid_input'),true);
    const line = state.cart.find(c => c.variantId === vid);
    const selectedVariant=state.products.flatMap(p=>p.variants).find(v=>v.id===vid);
    const nextQty=(line?.qty||0)+requestedQty;
    if (!selectedVariant || nextQty>Math.min(50,selectedVariant.stock)) return toast(t('err.out_of_stock'),true);
    if (line) line.qty=nextQty; else state.cart.push({variantId:vid,qty:requestedQty});
    checkoutKey=null;saveCart(); renderChrome(); toast(t('shop.add') + ' ✓');
  },
  carouselPrev() { showHeroSlide(heroIndex - 1); },
  carouselNext() { showHeroSlide(heroIndex + 1); },
  carouselGo(id) { showHeroSlide(Number(id)); },
  setCategory(id) { location.hash = `#/shop?category=${encodeURIComponent(id)}`; },
  openAddProduct() {
    const panel = document.getElementById('new-product-panel');
    if (!panel) return;
    panel.open = true;
    panel.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    panel.querySelector('input[name="name"]')?.focus({ preventScroll: true });
  },
  qty(id, el) {
    const line = state.cart.find(c => c.variantId === +id); if (!line) return;
    line.qty = Math.min(50, Math.max(1, line.qty + +el.dataset.d));
    checkoutKey=null;saveCart(); render();
  },
  rm(id) { state.cart = state.cart.filter(c => c.variantId !== +id); checkoutKey=null;saveCart(); render(); },
  togglePassword(_, el) {
    const input = el.closest('.password-control')?.querySelector('input');
    if (!input) return;
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    el.innerHTML = icon(visible ? 'eyeOff' : 'eye', 19);
    el.setAttribute('aria-label', t(visible ? 'auth.hidePassword' : 'auth.showPassword'));
    el.setAttribute('aria-pressed', String(visible));
  },
  copy(_, el) {
    navigator.clipboard?.writeText(el.dataset.text).then(() => toast(t('acc.copied') + ' ✓'), () => toast(el.dataset.text));
  },
  async share(_, el) {
    const url = el.dataset.text;
    if (navigator.share) { try { await navigator.share({ url, title: BRAND_NAME }); } catch {} }
    else navigator.clipboard?.writeText(url).then(() => toast(t('acc.copied') + ' ✓'), () => toast(url));
  },
  async promo(id, el) {
    try { await api('PATCH', `/api/admin/promotions/${id}`, { active: el.dataset.on === '1' }); await refreshCurrentView(); } catch (e) { fail(e); }
  },
  async promoDel(id) {
    try { await api('DELETE', `/api/admin/promotions/${id}`); await refreshCurrentView(); } catch (e) { fail(e); }
  },
  async loyaltyToggle(id, el) {
    const endpoint = `/api/admin/loyalty/${el.dataset.kind}/${id}`;
    try { await api('PATCH', endpoint, { active: el.dataset.on === '1' }); toast(t('admin.saved')); await refreshCurrentView(); }
    catch (e) { fail(e); }
  },
  async loyaltyDelete(id, el) {
    if (!confirm(t('loyalty.deleteConfirm'))) return;
    try { await api('DELETE', `/api/admin/loyalty/${el.dataset.kind}/${id}`); toast(t('admin.saved')); await refreshCurrentView(); }
    catch (e) { fail(e); }
  },
  async suspendLoyalty(id, el) {
    const suspended = el.dataset.suspended !== '1';
    if (!confirm(t(suspended ? 'loyalty.suspendConfirm' : 'loyalty.unsuspendConfirm'))) return;
    try { await api('PATCH', `/api/admin/customers/${id}/loyalty`, { suspended }); toast(t('admin.saved')); await refreshCurrentView(); }
    catch (e) { fail(e); }
  },
  async markLoyaltyRead(id) {
    try { await api('PATCH', `/api/loyalty/notifications/${id}`, {}); await refreshCurrentView(); }
    catch (e) { fail(e); }
  },
  async refundOrder(id) {
    const reason = prompt(t('loyalty.refundReason'));
    if (!reason?.trim()) return;
    if (!confirm(t('loyalty.refundConfirm'))) return;
    try { await api('POST', `/api/admin/orders/${id}/refund`, { reason: reason.trim() }); toast(t('loyalty.refundRecorded')); await refreshCurrentView(); }
    catch (e) { fail(e); }
  },
  async deleteVariant(id, el) {
    if (!confirm(t('admin.deleteVariantConfirm'))) return;
    try {
      await api('DELETE', `/api/admin/products/${id}/variants/${el.dataset.variantId}`);
      toast(t('admin.saved'));
      await loadProducts();
      await refreshCurrentView();
    } catch (e) { fail(e); }
  },
  openProductGallery(_, el) {
    const card = el.closest('.product-card');
    const select = card?.querySelector('[data-variant-select]');
    if (!card || !select) return;
    const seen = new Set();
    const selectedPhoto=card.querySelector('.art img')?.src;
    const images = [...(selectedPhoto?[{src:selectedPhoto,label:select.selectedOptions[0]?.dataset.label,variantId:select.value}]:[]), ...[...select.options].map(option => ({
      src: option.dataset.image,
      label: option.dataset.label,
      variantId: option.value,
    }))].filter(item => item.src && !seen.has(item.src) && seen.add(item.src));
    if (!images.length) return;
    const selectedIndex = Math.max(0, images.findIndex(item => item.variantId === select.value));
    productGallery = { card, select, images, index: selectedIndex };
    let dialog = document.getElementById('product-image-gallery');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'product-image-gallery';
      dialog.className = 'product-image-gallery';
      dialog.innerHTML = `<button type="button" class="gallery-close" data-act="closeProductGallery" aria-label="${esc(t('common.close'))}">&#215;</button>
        <button type="button" class="gallery-nav gallery-prev" data-act="galleryPrev" aria-label="${esc(t('shop.previousImage'))}">${icon('chevronLeft', 26)}</button>
        <img class="gallery-image" alt=""><p class="gallery-caption"></p>
        <button type="button" class="gallery-nav gallery-next" data-act="galleryNext" aria-label="${esc(t('shop.nextImage'))}">${icon('chevronRight', 26)}</button>
        <p class="gallery-count" aria-live="polite"></p>`;
      dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
      dialog.addEventListener('close', () => { productGallery = null; });
      dialog.addEventListener('keydown', event => {
        if (event.key === 'ArrowLeft') { event.preventDefault(); moveProductGallery(-1); }
        if (event.key === 'ArrowRight') { event.preventDefault(); moveProductGallery(1); }
      });
      document.body.append(dialog);
    }
    dialog.querySelector('.gallery-close').setAttribute('aria-label', t('common.close'));
    dialog.querySelector('.gallery-prev').setAttribute('aria-label', t('shop.previousImage'));
    dialog.querySelector('.gallery-next').setAttribute('aria-label', t('shop.nextImage'));
    renderProductGallery();
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('.gallery-close').focus();
  },
  closeProductGallery() { document.getElementById('product-image-gallery')?.close(); },
  galleryPrev() { moveProductGallery(-1); },
  galleryNext() { moveProductGallery(1); },
};

function renderProductGallery() {
  const dialog = document.getElementById('product-image-gallery');
  if (!dialog || !productGallery) return;
  const { images, index } = productGallery;
  const item = images[index];
  dialog.querySelector('.gallery-image').src = item.src;
  dialog.querySelector('.gallery-image').alt = item.label;
  dialog.querySelector('.gallery-caption').textContent = item.label;
  dialog.querySelector('.gallery-count').textContent = `${index + 1} / ${images.length}`;
  dialog.querySelector('.gallery-prev').disabled = images.length < 2;
  dialog.querySelector('.gallery-next').disabled = images.length < 2;
  if (productGallery.select.value !== item.variantId) {
    productGallery.select.value = item.variantId;
    productGallery.select.dispatchEvent(new Event('change', { bubbles: true }));
  }
}
function moveProductGallery(direction) {
  if (!productGallery) return;
  const count = productGallery.images.length;
  productGallery.index = (productGallery.index + direction + count) % count;
  renderProductGallery();
}

const FORMS = {
  search(f){search=f.elements.namedItem('q').value.trim();updateShopFilters();},
  async checkout(f){try{const fulfillmentType=f.elements.fulfillmentType.value;const pickupLocationId=f.elements.pickupLocationId?.value||'';const location=state.pickupLocations.find(item=>String(item.id)===String(pickupLocationId));const details={phone:f.elements.deliveryPhone?.value.trim()||'',town:f.elements.deliveryTown?.value.trim()||'',address:f.elements.deliveryAddress?.value.trim()||'',instructions:f.elements.deliveryInstructions?.value.trim()||''};if(fulfillmentType==='pickup'){if(!location)throw new Error('err.invalid_input');f.elements.delivery.value=`Pickup · ${location.name}${location.address?` · ${location.address}`:''}`;}else{f.elements.delivery.value=`Delivery · ${details.phone} · ${details.town} · ${details.address}${details.instructions?` · ${details.instructions}`:''}`;}checkoutKey ||= key();const r=await api('POST','/api/orders',{lines:state.cart,delivery:f.delivery.value,fulfillmentType,pickupLocationId:fulfillmentType==='pickup'?Number(pickupLocationId):null,deliveryDetails:details,ref:f.elements.ref?.value.trim(),requestKey:checkoutKey,voucherId:f.elements.voucherId?.value||null});state.cart=[];saveCart();checkoutKey=null;state.selectedVoucherId='';state.loyaltyData=null;clearReferral();toast(t(r.paymentStatus==='paid'?'cart.placed':r.paymentStatus==='free'?'loyalty.orderApplied':'order.pending'));location.hash='#/account';render();}catch(e){fail(e);}},
  async claim(f){try{const id=f.dataset.id;claimKeys[id] ||= key();await api('POST','/api/rewards/claim',{productId:+id,variantId:+f.variantId.value,delivery:f.delivery.value,requestKey:claimKeys[id]});delete claimKeys[id];toast(t('acc.claimed.ok'));render();}catch(e){fail(e);}},
  async paymentRef(f){try{await api('PATCH',`/api/orders/${f.dataset.id}`,{reference:f.reference.value});toast(t('admin.saved'));await refreshCurrentView();}catch(e){fail(e);}},
  async confirmPayment(f){if(!confirm(t('admin.verify')))return;try{await api('POST',`/api/admin/orders/${f.dataset.id}/confirm`,{reference:f.reference.value,amount:+f.amount.value});toast(t('admin.saved'));await refreshCurrentView();}catch(e){fail(e);}},
  async productRule(f){try{const n=k=>f[k].value===''?null:+f[k].value,b=k=>f[k].value===''?null:f[k].value==='1';await api('PUT',`/api/admin/product-rules/${f.dataset.id}`,{required:n('required'),rewardUnits:n('rewardUnits'),enabled:b('enabled'),ownCounts:b('ownCounts')});toast(t('admin.saved'));await refreshCurrentView();}catch(e){fail(e);}},
  async newProduct(f){
    const imageFile = f.elements.namedItem('imageFile').files[0];
    if (imageFile && !validProductImage(imageFile)) { toast(t('err.invalid_image'), true); return; }
    try {
      const { id } = await api('POST', '/api/admin/products', {
        name: f.elements.namedItem('name').value, description: f.description.value,
        category: f.category.value, label: f.label.value, priceKes: +f.priceKes.value,
        stock: +f.stock.value, imageUrl: f.imageUrl.value,
      });
      if (imageFile) await api('PUT', `/api/admin/products/${id}/image`, imageFile);
      adminProductQuery = '';
      toast(t('admin.saved')); await refreshCurrentView();
    } catch (e) { fail(e); }
  },
  async newVariant(f){
    try {
      const file=f.elements.imageFile.files[0];
      if(file&&!validProductImage(file))throw new Error('err.invalid_image');
      let imageUrl=f.elements.imageUrl.value.trim();
      if(file){const uploaded=await api('PUT',`/api/admin/showroom/${f.dataset.id}/media`,file);imageUrl=uploaded.url;}
      await api('POST',`/api/admin/products/${f.dataset.id}/variants`,{groupName:f.groupName.value.trim(),label:f.label.value.trim(),labelSw:f.labelSw.value.trim(),labelZh:f.labelZh.value.trim(),imageUrl,priceKes:+f.priceKes.value,stock:+f.stock.value});
      catalogCache.clear();await loadProducts(true);toast(t('admin.saved'));await refreshCurrentView();
    }catch(e){fail(e);}
  },
  async invite(f) {
    const emails = f.emails.value.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
    try {
      const r = await api('POST', '/api/referrals/invite', { emails });
      toast(r.demo?t('acc.mailDemo'):t('acc.invited', { n: r.sent })); f.reset();
    } catch (e) { fail(e); }
  },
  async login(f) {
    try {
      const r = await api('POST', '/api/auth/login', { email: f.email.value, password: f.password.value });
      state.user = r.user; state.meLoaded = true; location.hash = landingRouteFor(r.user); render();
    } catch (e) { fail(e); }
  },
  async register(f) {
    try {
      const v = n => f.elements.namedItem(n)?.value ?? '';
      const r = await api('POST', '/api/auth/register', {
        name: v('name'), email: v('email'), password: v('password'),
        phone: v('phone'), lang, ref: v('ref').trim(),
      });
      if (r.verificationRequired) { toast(t('auth.verifyEmail')); location.hash = '#/login'; return; }
      state.user = r.user; state.meLoaded = true;
      clearReferral();
      toast(r.referredByApplied ? t('auth.refApplied') : t('auth.register') + ' ✓');
      location.hash = state.cart.length?'#/cart':'#/account'; render();
    } catch (e) { fail(e); }
  },
  async adminLogin(f) {
    try {
      const r = await api('POST', '/api/auth/login', { email: f.email.value, password: f.password.value });
      state.user = r.user; state.meLoaded = true;
      if (r.user.role !== 'admin') { toast(t('err.forbidden'), true); return; }
      location.hash = landingRouteFor(r.user); render();
    } catch (e) { fail(e); }
  },
  async rules(f) {
    try {
      const scheme = f.elements.namedItem('scheme').value;
      await api('PUT', '/api/admin/settings', {
        required: +f.required.value, rewardUnits: +f.rewardUnits.value, maxRewards: +f.maxRewards.value,
        ownCounts: scheme !== 'referral', enabled: f.enabled.checked, mixed: scheme === 'combined', paymentInstructions:f.paymentInstructions.value,
      });
      toast(t('admin.saved')); await refreshCurrentView();
    } catch (e) { fail(e); }
  },
  async product(f) {
    const id = f.dataset.id;
    const imageFile = f.elements.namedItem('imageFile').files[0];
    const variantImageFiles = [...f.querySelectorAll('[data-variant-image-file]')].filter(input => input.files[0]);
    if (imageFile && !validProductImage(imageFile)) {
      toast(t('err.invalid_image'), true); return;
    }
    if (variantImageFiles.some(input => !validProductImage(input.files[0]))) {
      toast(t('err.invalid_image'), true); return;
    }
    const variants = [...f.querySelectorAll('input[name^="price-"]')].map(inp => {
      const vid = inp.name.slice(6);
      return { id: +vid, groupName:f.elements.namedItem(`group-${vid}`).value.trim(), label:f.elements.namedItem(`size-${vid}`).value.trim(), priceKes: +inp.value, stock: +f[`stock-${vid}`].value };
    });
    try {
      await api('PUT', `/api/admin/products/${id}`, {
        active: f.active.checked, variants,
        names: {
          en: f.elements.namedItem('name-en').value,
          sw: f.elements.namedItem('name-sw').value,
          zh: f.elements.namedItem('name-zh').value,
        },
        descriptions: {
          en: f.elements.namedItem('description-en').value,
          sw: f.elements.namedItem('description-sw').value,
          zh: f.elements.namedItem('description-zh').value,
        },
        category: f.category.value, ...(imageFile ? {} : { imageUrl: f.imageUrl.value }),
      });
      if (imageFile) await api('PUT', `/api/admin/products/${id}/image`, imageFile);
      for (const input of variantImageFiles) {
        const variantId = input.name.slice('variantImage-'.length);
        await api('PUT', `/api/admin/products/${id}/variants/${variantId}/image`, input.files[0]);
      }
      toast(t('admin.saved')); await loadProducts(true); await refreshCurrentView();
    } catch (e) { fail(e); }
  },
  async promo(f) {
    try {
      await api('POST', '/api/admin/promotions', { productId: +f.productId.value, pct: +f.pct.value,startsAt:f.startsAt.value?new Date(f.startsAt.value).toISOString():null,endsAt:f.endsAt.value?new Date(f.endsAt.value).toISOString():null });
      toast(t('admin.saved')); await refreshCurrentView();
    } catch (e) { fail(e); }
  },
  async loyaltyRedeem(f) {
    try {
      const id = f.dataset.id;
      redeemKeys[id] ||= key();
      await api('POST', '/api/loyalty/redeem', {
        rewardId: Number(id),
        variantId: f.elements.namedItem('variantId')?.value || null,
        requestKey: redeemKeys[id],
      });
      delete redeemKeys[id];
      state.loyaltyData = null;
      toast(t('loyalty.redeemed'));
      render();
    } catch (e) { fail(e); }
  },
  async loyaltyConfig(f) {
    const value = name => Number(f.elements.namedItem(name).value);
    try {
      await api('PUT', '/api/admin/loyalty/config', {
        enabled: f.enabled.checked,
        earnSpendKes: value('earnSpendKes'), earnPoints: value('earnPoints'),
        purchaseBonusPoints: value('purchaseBonusPoints'), registrationPoints: value('registrationPoints'),
        firstPurchasePoints: value('firstPurchasePoints'), referrerPoints: value('referrerPoints'),
        referredPoints: value('referredPoints'), referralQualification: f.referralQualification.value,
        purchaseQualification: f.purchaseQualification.value, referralMinOrderKes: value('referralMinOrderKes'),
        referralMaxPerCustomer: value('referralMaxPerCustomer'), referralValidDays: value('referralValidDays'),
        pointsExpireDays: value('pointsExpireDays'), maxRedemptionsPerUser: value('maxRedemptionsPerUser'),
        deliveryFeeKes: value('deliveryFeeKes'),
      });
      toast(t('admin.saved')); await refreshCurrentView();
    } catch (e) { fail(e); }
  },
  async loyaltyReward(f) {
    try {
      await api('POST', '/api/admin/loyalty/rewards', {
        name: f.name.value, description: f.description.value, rewardType: f.rewardType.value,
        pointsCost: Number(f.pointsCost.value), discountValue: Number(f.discountValue.value || 0),
        productId: f.rewardType.value === 'free_product' ? (f.productId.value || null) : null, inventoryLimit: Number(f.inventoryLimit.value || 0),
        validDays: Number(f.validDays.value || 30),
      });
      toast(t('admin.saved')); await refreshCurrentView();
    } catch (e) { fail(e); }
  },
  async loyaltyRule(f) {
    try {
      await api('POST', '/api/admin/loyalty/rules', {
        name: f.name.value, eventType: f.eventType.value, productId: f.productId.value || null,
        category: f.category.value || null, points: Number(f.points.value),
        multiplier: Number(f.multiplier.value || 1), minOrderKes: Number(f.minOrderKes.value || 0),
        startsAt: f.startsAt.value ? new Date(f.startsAt.value).toISOString() : null,
        endsAt: f.endsAt.value ? new Date(f.endsAt.value).toISOString() : null,
      });
      toast(t('admin.saved')); await refreshCurrentView();
    } catch (e) { fail(e); }
  },
  async loyaltyCampaign(f) {
    try {
      await api('POST', '/api/admin/loyalty/campaigns', {
        name: f.name.value, productId: f.productId.value || null, category: f.category.value || null,
        bonusPoints: Number(f.bonusPoints.value), multiplier: Number(f.multiplier.value || 1),
        startsAt: f.startsAt.value ? new Date(f.startsAt.value).toISOString() : null,
        endsAt: f.endsAt.value ? new Date(f.endsAt.value).toISOString() : null,
      });
      toast(t('admin.saved')); await refreshCurrentView();
    } catch (e) { fail(e); }
  },
  async loyaltyAdjust(f) {
    try {
      await api('POST', '/api/admin/loyalty/adjustments', {
        userId: Number(f.userId.value), points: Number(f.points.value), reason: f.reason.value,
      });
      toast(t('admin.saved')); await refreshCurrentView();
    } catch (e) { fail(e); }
  },
};

// Shared dynamic button feedback, adapted from the supplied DynamicButton.
function buttonFeedback(button, label, symbol) {
  const original = button.innerHTML;
  const disabled = button.disabled;
  const previousBusy = button.getAttribute('aria-busy');
  const full = button.classList.contains('block') || button.offsetWidth >= button.parentElement?.clientWidth;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const originalWidth = button.style.width;
  function update(text, glyph) {
    const before = button.getBoundingClientRect().width;
    button.classList.add('dynamic-button');
    button.innerHTML = `<span class="dynamic-button-content">${glyph ? icon(glyph, 15) : ''}<span>${esc(text)}</span></span>`;
    if (!full) {
      button.style.width = 'auto';
      const after = button.getBoundingClientRect().width;
      button.animate([{width: `${before}px`}, {width: `${after}px`}], {duration: reduced ? 0 : 260, easing: 'cubic-bezier(.23,1,.32,1)'});
    }
  }
  update(label, symbol);
  return () => {
    if (!button.isConnected) return;
    button.innerHTML = original;
    button.style.width = originalWidth;
    button.classList.remove('dynamic-button');
    button.disabled = disabled;
    if (previousBusy === null) button.removeAttribute('aria-busy');
    else button.setAttribute('aria-busy', previousBusy);
  };
}
function busyButton(button) {
  const restore = buttonFeedback(button, t('common.processing'), 'history');
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  return restore;
}

function closeAdminMenu(restoreFocus = false) {
  const toggle = document.querySelector('[data-admin-menu]');
  document.body.classList.remove('admin-menu-open');
  toggle?.setAttribute('aria-expanded', 'false');
  if (restoreFocus) toggle?.focus();
}
document.addEventListener('click', event => {
  if (event.target.closest('[data-admin-menu]')) {
    const open = !document.body.classList.contains('admin-menu-open');
    document.body.classList.toggle('admin-menu-open', open);
    event.target.closest('[data-admin-menu]').setAttribute('aria-expanded', String(open));
    if (open) document.querySelector('[data-admin-close].admin-menu-close')?.focus();
  } else if (event.target.closest('[data-admin-close], .admin-sidebar a')) closeAdminMenu(true);
});
document.addEventListener('keydown', event => {
  if (!document.body.classList.contains('admin-menu-open')) return;
  if (event.key === 'Escape') closeAdminMenu(true);
  if (event.key === 'Tab') {
    const items = [...document.querySelectorAll('.admin-sidebar button, .admin-sidebar a')].filter(el => !el.disabled);
    const first = items[0], last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
});
window.addEventListener('hashchange', () => closeAdminMenu());
matchMedia('(max-width: 760px)').addEventListener('change', () => closeAdminMenu());

ACTIONS.reviews=async id=>{
 const data=await api('GET',`/api/products/${id}/reviews`);
 const reviews=Array.isArray(data.reviews)?data.reviews:[];
 document.getElementById('reviews-dialog')?.remove();
 const d=document.createElement('dialog');d.id='reviews-dialog';d.className='reviews-dialog';
 const headingFor=rating=>rating>=5?t('reviews.title5'):rating>=4?t('reviews.title4'):rating>=3?t('reviews.title3'):t('reviews.titleLow');
 const stars=rating=>`${'★'.repeat(Math.max(0,Math.min(5,Number(rating)||0)))}${'☆'.repeat(5-Math.max(0,Math.min(5,Number(rating)||0)))}`;
 const mediaOf=review=>(Array.isArray(review.media)?review.media:[]).map(media=>media.type?.startsWith('video/')?`<video controls preload="none" src="${esc(media.url)}"></video>`:`<img loading="lazy" src="${esc(media.url)}" alt="${t('ui.extra15')}">`).join('');
 const card=review=>`<article class="review-testimonial-card"><span class="review-quote" aria-hidden="true">“</span><h3>${headingFor(Number(review.rating))}</h3><p class="review-testimonial-body">${esc(review.body)}</p>${mediaOf(review)?`<div class="review-testimonial-media">${mediaOf(review)}</div>`:''}<strong class="review-author">${esc(review.authorName||t('reviews.customer'))}</strong><div class="review-stars" aria-label="${esc(review.rating)}/5">${stars(review.rating)}</div><small class="review-verified">${icon('check',13)}${t('reviews.verified')}</small></article>`;
 d.innerHTML=`<form method="dialog" class="reviews-close"><button aria-label="${t('ui.extra16')}">${t('common.close')}</button></form><header class="reviews-header"><p class="eyebrow">${icon('sparkle',15)}${t('reviews.eyebrow')}</p><h2>${t('reviews.heading')}</h2><p>${t('reviews.subheading')}</p></header><section class="reviews-carousel" aria-live="polite"><div class="reviews-carousel-track"></div><div class="reviews-carousel-controls"><button type="button" class="review-nav" data-review-prev aria-label="${t('reviews.previous')}">${icon('chevronLeft',23)}</button><span data-review-page></span><button type="button" class="review-nav" data-review-next aria-label="${t('reviews.next')}">${icon('chevronRight',23)}</button></div></section>${reviews.length?'':`<p class="reviews-empty">${t('reviews.empty')}</p>`}${data.eligible?.length?`<details class="reviews-contribute"><summary>${icon('sparkle',16)}${t('reviews.write')}</summary><form class="form" data-form="review" data-id="${id}"><label>${t('ui.extra9')}<select name="orderId">${data.eligible.map(n=>`<option value="${n}">#${n}</option>`).join('')}</select></label><label>${t('ui.extra31')}<select name="rating">${[5,4,3,2,1].map(n=>`<option value="${n}">${n}/5</option>`).join('')}</select></label><label>${t('ui.extra10')}<textarea name="body" required maxlength="2000"></textarea></label><label>${t('ui.extra11')}<input type="file" name="media" multiple accept="image/jpeg,image/png,image/webp,video/mp4"></label><p>${t('ui.extra12')}</p><button>${t('ui.extra13')}</button></form></details>`:`<p class="reviews-sign-in-note">${t('ui.extra14')}</p>`}`;
 document.body.append(d);
 const pages=Math.max(1,Math.ceil(reviews.length/3));let page=0;
 const paint=()=>{const track=d.querySelector('.reviews-carousel-track');if(track)track.innerHTML=reviews.slice(page*3,page*3+3).map(card).join('');const pageLabel=d.querySelector('[data-review-page]');if(pageLabel)pageLabel.textContent=reviews.length>3?`${page+1} / ${pages}`:'';d.querySelector('[data-review-prev]').disabled=pages<2;d.querySelector('[data-review-next]').disabled=pages<2;};
 d.querySelector('[data-review-prev]').addEventListener('click',()=>{page=(page-1+pages)%pages;paint();});d.querySelector('[data-review-next]').addEventListener('click',()=>{page=(page+1)%pages;paint();});paint();d.showModal();
};
FORMS.review=async f=>{try{const files=[...f.elements.media.files];if(files.length>3||files.some(x=>x.size>4194304))throw new Error('Maximum 3 files, 4 MB each.');const media=await Promise.all(files.map(file=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);})));await api('POST',`/api/products/${f.dataset.id}/reviews`,{orderId:+f.orderId.value,rating:+f.rating.value,body:f.body.value,media});document.getElementById('reviews-dialog').close();toast(t('admin.saved'));}catch(e){fail(e);}};

FORMS.businessLocation = async f => {
 try { const classifications = [...f.querySelectorAll('[name="classification"]:checked')].map(c=>+c.value);
 if (!classifications.length) throw new Error(t('locations.required'));
 await api('PUT', `/api/admin/locations/${f.dataset.id}`, {name:f.elements.locationName.value,address:f.elements.address.value,active:f.elements.active.checked,classifications});toast(t('admin.saved'));await refreshCurrentView();
 } catch(e) { fail(e); }
};
FORMS.locationClassification = async f => {try {await api('POST','/api/admin/location-classifications',{name:f.elements.className.value,description:f.elements.description.value});toast(t('admin.saved'));await refreshCurrentView();}catch(e){fail(e);}};

document.addEventListener('click',e=>{const b=e.target.closest('[data-form="distributorApplication"] button,[data-form="pickupPointApplication"] button[name="intent"]');if(b)b.form.dataset.intent=b.value;});
FORMS.distributorApplication=async f=>{try{const submit=f.dataset.intent==='submit';const answers=Object.fromEntries([...f.querySelectorAll('[data-question]')].map(x=>[x.dataset.question,x.value]));await api('PUT','/api/distributor-application',{answers,submit,acceptTerms:f.acceptTerms.checked});toast(submit?t('admin.saved'):t('admin.saved'));if(submit)await refreshCurrentView();}catch(e){fail(e);}};
FORMS.pickupPointApplication=async f=>{try{
 const value=name=>f.elements[name]?.value?.trim()||'';
 const consents=Object.fromEntries([...f.querySelectorAll('[data-consent]')].map(el=>[el.dataset.consent,el.checked]));
 const business=value('applicantType')==='business';
 const body={submit:f.dataset.intent==='submit',applicantType:value('applicantType'),applicantName:value('applicantName'),applicantPhone:value('applicantPhone'),applicantAltPhone:value('applicantAltPhone'),applicantIdentifier:value('applicantIdentifier'),businessName:business?value('businessName'):'',businessRegistrationNumber:business?value('businessRegistrationNumber'):'',businessContactName:business?value('businessContactName'):'',businessPhone:business?value('businessPhone'):'',proposedStationName:value('proposedStationName'),stationDescription:value('stationDescription'),physicalAddress:value('physicalAddress'),county:value('county'),town:value('town'),neighbourhood:value('neighbourhood'),buildingUnit:value('buildingUnit'),operatingDays:value('operatingDays'),openingTime:value('openingTime'),closingTime:value('closingTime'),alternativeContact:value('alternativeContact'),stationPhone:value('stationPhone'),stationEmail:value('stationEmail'),latitude:value('latitude'),longitude:value('longitude'),locationAccuracy:value('locationAccuracy'),consents,operationalInformation:{capacity:value('capacity'),attendant:value('attendant'),storageSecurity:value('storageSecurity'),additional:value('additional'),canReceiveDeliveries:Boolean(f.elements.canReceiveDeliveries?.checked)}};
 if(body.submit){const missing=[['applicantName','full legal name'],['applicantPhone','primary phone'],['applicantIdentifier','ID or registration number'],['proposedStationName','station name'],['physicalAddress','physical address'],['county','county'],['town','town'],['latitude','GPS location'],['longitude','GPS location']].filter(([name])=>!body[name]);if(missing.length||Object.values(consents).some(value=>value!==true)){toast(t('pickup.completeRequired'),true);return;}}
 await api('PUT','/api/pickup-point/application',body);toast(body.submit?t('pickup.submitted'):t('pickup.draftSaved'));if(body.submit)await refreshCurrentView();
 }catch(e){fail(e);}};
FORMS.distributorConfig=async f=>{try{await api('PUT','/api/admin/distributor-recruitment',{title:f.title.value,content:f.content.value,terms:f.terms.value,accepting:f.accepting.checked,questions:JSON.parse(f.questions.value)});toast(t('admin.saved'));await refreshCurrentView();}catch(e){fail(e);}};
FORMS.distributorReview=async f=>{try{await api('PATCH',`/api/admin/distributor-applications/${f.dataset.id}`,{status:f.status.value,message:f.message.value,notes:f.notes.value});toast(t('admin.saved'));await refreshCurrentView();}catch(e){fail(e);}};
FORMS.pickupApprove=async f=>{try{await api('POST',`/api/admin/pickup-point-applications/${f.dataset.id}/approve`,{});toast(t('admin.saved'));await refreshCurrentView();}catch(e){fail(e);}};
FORMS.pickupReview=async f=>{try{await api('PATCH',`/api/admin/pickup-point-applications/${f.dataset.id}`,{status:f.status.value,message:f.message.value,notes:f.notes.value});toast(t('admin.saved'));await refreshCurrentView();}catch(e){fail(e);}};
FORMS.pickupStockRequest=async f=>{try{await api('POST','/api/pickup-point/stock-requests',{stationId:+f.stationId.value,variantId:+f.variantId.value,quantity:+f.quantity.value,reason:f.reason.value});toast(t('admin.saved'));await refreshCurrentView();}catch(e){fail(e);}};
FORMS.pickupCommissionRule=async f=>{try{await api('PUT','/api/admin/pickup-commissions/rules',{pickupPointId:+f.dataset.pointId,productId:+f.dataset.productId,rateType:f.rateType.value,rateValue:Number(f.rateValue.value),active:f.active.checked});toast(t('admin.saved'));await refreshCurrentView();}catch(e){fail(e);}};
FORMS.pickupCommissionGlobalRule=async f=>{try{await api('PUT','/api/admin/pickup-commissions/global-rule',{productId:+f.dataset.productId,rateType:f.rateType.value,rateValue:Number(f.rateValue.value),active:f.active.checked});toast(t('admin.saved'));await refreshCurrentView();}catch(e){fail(e);}};

ACTIONS.capturePickupGps=(_,el)=>{const f=el.form,status=f.querySelector('[data-gps-status]'),preview=f.querySelector('[data-gps-preview]');if(!navigator.geolocation){status.textContent=t('pickup.locationUnsupported');return;}status.textContent=t('pickup.locationRequesting');el.disabled=true;navigator.geolocation.getCurrentPosition(position=>{f.elements.latitude.value=position.coords.latitude.toFixed(7);f.elements.longitude.value=position.coords.longitude.toFixed(7);f.elements.locationAccuracy.value=Number(position.coords.accuracy||0).toFixed(1);status.textContent=t('pickup.locationCaptured',{lat:f.elements.latitude.value,lon:f.elements.longitude.value});preview.textContent=t('pickup.locationAccuracy',{accuracy:f.elements.locationAccuracy.value});el.disabled=false;},()=>{status.textContent=t('pickup.locationFailed');el.disabled=false;},{enableHighAccuracy:true,timeout:15000,maximumAge:0});};
document.addEventListener('click',e=>{const step=e.target.closest('[data-pickup-step]');if(step){const form=step.form;form.querySelectorAll('[data-pickup-step]').forEach(button=>button.setAttribute('aria-selected',String(button===step)));form.querySelectorAll('[data-pickup-step-panel]').forEach(panel=>panel.hidden=panel.dataset.pickupStepPanel!==step.dataset.pickupStep);return;}const next=e.target.closest('[data-pickup-next],[data-pickup-prev]');if(!next)return;const form=next.form,steps=[...form.querySelectorAll('[data-pickup-step]')],current=Math.max(0,steps.findIndex(button=>button.getAttribute('aria-selected')==='true')),direction=next.hasAttribute('data-pickup-next')?1:-1;steps[Math.min(steps.length-1,Math.max(0,current+direction))]?.click();});
document.addEventListener('change',e=>{if(!e.target.matches('[data-form="pickupPointApplication"] [name="applicantType"]'))return;const form=e.target.form,business=e.target.value==='business',panel=form.querySelector('[data-business-fields]');if(panel)panel.hidden=!business;if(!business)for(const name of ['businessName','businessRegistrationNumber','businessContactName','businessPhone'])if(form.elements[name])form.elements[name].value='';});
document.addEventListener('change',e=>{if(!e.target.matches('[data-operating-day]'))return;const form=e.target.form,selected=[...form.querySelectorAll('[data-operating-day]:checked')].map(input=>input.value);if(form.elements.operatingDays)form.elements.operatingDays.value=selected.join(', ');});

ACTIONS.resendVerification = async () => {
 const form = document.querySelector('form[data-form="login"], form[data-form="adminLogin"]');
 const email = form?.elements.email?.value;
 if (!email) { toast(t('auth.enterEmail'), true); return; }
 try { await api('POST','/api/auth/resend-verification',{email}); toast(t('auth.verifyEmail')); } catch(e) { fail(e); }
};

ACTIONS.selectShowroomOption=(id,el)=>{location.hash=el.dataset.group?`#/product?id=${id}&group=${encodeURIComponent(el.dataset.group)}`:`#/product?id=${id}&variant=${el.dataset.variant}`;};
function priceSheetRow(v={}){return `<tr data-sheet-row data-id="${v.id||''}"><td><input data-sheet="groupName" maxlength="200" value="${esc(v.groupName||'')}"></td><td><input data-sheet="label" required maxlength="100" value="${esc(v.labels?.en||v.label||'')}"></td><td><input data-sheet="priceKes" type="number" min="1" step="1" required value="${v.priceKes||''}"></td><td><input data-sheet="stock" type="number" min="0" step="1" required value="${v.stock??0}"></td><td class="price-sheet-image-cell"><div class="price-sheet-image-preview" ${v.imageUrl?'':'hidden'}><img data-sheet-image-preview src="${esc(v.imageUrl||'')}" alt="${t('sheet.imagePreview')}"></div><input data-sheet="imageUrl" aria-label="${t('sheet.imageUrl')}" type="url" value="${esc(v.imageUrl||'')}" placeholder="https://..."><input type="file" data-sheet-image-upload aria-label="${t('admin.variantImageUpload')}" accept="image/png,image/jpeg,image/webp" data-max-size="4194304"><small data-sheet-upload-status role="status" aria-live="polite">${t('sheet.uploadHelp')}</small></td></tr>`;}
function updatePriceSheetPreview(row){const input=row.querySelector('[data-sheet="imageUrl"]');const container=row.querySelector('.price-sheet-image-preview');const image=row.querySelector('[data-sheet-image-preview]');container.hidden=!input.value;image.src=input.value||'';}
document.addEventListener('input',e=>{if(e.target.matches('[data-sheet="imageUrl"]'))updatePriceSheetPreview(e.target.closest('[data-sheet-row]'));});
document.addEventListener('change',async e=>{
 const input=e.target;if(!input.matches('[data-sheet-image-upload]'))return;
 const row=input.closest('[data-sheet-row]'),form=input.form,status=row.querySelector('[data-sheet-upload-status]'),urlInput=row.querySelector('[data-sheet="imageUrl"]');
 const file=input.files?.[0];if(!file){urlInput.value='';updatePriceSheetPreview(row);status.textContent=t('sheet.uploadHelp');return;}
 if(!validProductImage(file)){status.textContent=t('err.invalid_image');return;}
 row.dataset.uploading='1';input.disabled=true;urlInput.readOnly=true;row.setAttribute('aria-busy','true');status.textContent=t('sheet.uploading');
 const save=form.querySelector('button:not([type]),button[type="submit"]');if(save)save.disabled=true;
 try{const result=await api('PUT',`/api/admin/showroom/${form.dataset.id}/media`,file);if(!result.url||result.type!=='image')throw new Error('err.invalid_image');urlInput.value=result.url;updatePriceSheetPreview(row);status.textContent=t('sheet.uploadReady');}
 catch(error){status.textContent=t(error.message||'err.server_error');fail(error);}
 finally{delete row.dataset.uploading;row.removeAttribute('aria-busy');input.disabled=false;urlInput.readOnly=false;if(save&&!form.querySelector('[data-uploading]'))save.disabled=false;}
});
ACTIONS.openPriceSheet=async()=>{const {products}=await api('GET','/api/admin/products');document.getElementById('product-price-sheet').innerHTML=products.map(p=>`<details class="box"><summary>${esc(p.name)}</summary><form class="form" data-form="priceSheet" data-id="${p.id}"><div class="price-sheet-scroll"><table class="price-sheet"><thead><tr>${['groupName','label','priceKes','stock','imageUrl'].map(k=>`<th>${t('sheet.'+k)}</th>`).join('')}</tr></thead><tbody>${p.variants.map(priceSheetRow).join('')}</tbody></table></div><div class="row"><button type="button" data-act="addPriceSheetRow">${t('sheet.add')}</button><button class="primary">${t('admin.save')}</button></div></form></details>`).join('');};
ACTIONS.addPriceSheetRow=(_,el)=>el.form.querySelector('tbody').insertAdjacentHTML('beforeend',priceSheetRow());
FORMS.priceSheet=async f=>{try{if(f.querySelector('[data-sheet-row][data-uploading]'))throw new Error('common.processing');const rows=[...f.querySelectorAll('[data-sheet-row]')].map(row=>{const value=key=>row.querySelector(`[data-sheet="${key}"]`).value;return {id:Number(row.dataset.id)||null,groupName:value('groupName'),label:value('label'),priceKes:Number(value('priceKes')),stock:Number(value('stock')),imageUrl:value('imageUrl')};});await api('PUT',`/api/admin/products/${f.dataset.id}/price-sheet`,{rows});catalogCache.clear();await loadProducts(true);toast(t('admin.saved'));await ACTIONS.openPriceSheet();}catch(e){fail(e);}};
ACTIONS.addFragranceSize=(_,el)=>{const panel=el.closest('.product-editor-card').querySelector('.add-variant-panel');panel.open=true;panel.querySelector('[name="groupName"]').value=el.dataset.group;panel.scrollIntoView({block:'center'});panel.querySelector('[name="label"]').focus();};
ACTIONS.toggleProductEditor=(_,el)=>{const card=el.closest('.product-editor-card');const open=!card.classList.contains('is-open');document.querySelectorAll('.product-editor-card.is-open').forEach(other=>{if(other!==card)other.classList.remove('is-open');});card.classList.toggle('is-open',open);el.textContent=t(open?'common.close':'showroom.edit');if(open)card.scrollIntoView({block:'start'});};
ACTIONS.showroomImage=(_,el)=>{el.closest('.showroom-gallery').querySelector('.art img').src=el.dataset.image;};
ACTIONS.compareProduct=id=>{if(!comparisonIds.includes(+id))comparisonIds.push(+id);comparisonIds=comparisonIds.slice(-4);location.hash=`#/compare?ids=${comparisonIds.join(',')}`;};
let showroomEditorProducts=[];
function showroomMediaRow(media={}) {return `<div class="showroom-media-row"><label>${t('showroom.mediaType')}<select data-media-type>${['image','video','youtube','guide'].map(type=>`<option ${media.type===type?'selected':''}>${type}</option>`).join('')}</select></label><label>${t('showroom.mediaTitle')}<input data-media-title maxlength="200" value="${esc(media.title||'')}"></label><label>HTTPS URL<input data-media-url type="url" required value="${esc(media.url||'')}"></label><label>${t('showroom.variantId')}<input data-media-variant type="number" min="1" value="${media.variantId||''}"></label><div class="row"><button type="button" data-act="mediaUp" aria-label="${t('showroom.moveUp')}">↑</button><button type="button" data-act="mediaDown" aria-label="${t('showroom.moveDown')}">↓</button><button type="button" data-act="removeMedia">${t('cart.remove')}</button></div></div>`;}
ACTIONS.editShowroom=async id=>{
 const [{record},{products},{draft}]=await Promise.all([api('GET',`/api/admin/showroom/${id}`),api('GET','/api/admin/products'),api('GET',`/api/admin/showroom/${id}/draft`)]);showroomEditorProducts=products;
 const content=draft?.content||record?.content||{};const p=products.find(p=>p.id===+id);if(!p)return;
 const language=draft?.language||lang;const fields=content.translations?.[language]||{};
 const sections={education:['overview','benefits','usage','applications','ingredients','safety','storage','faq'],seo:['seoTitle','seoDescription']};
 const textFields=keys=>keys.map(key=>`<label>${t('showroom.'+key)}<textarea data-content-field="${key}" maxlength="10000" rows="4">${esc(fields[key]||'')}</textarea></label>`).join('');
 const tabs=['education','variants','media','merchandising','seo','preview'];
 document.getElementById('showroom-editor').innerHTML=`<form class="form showroom-editor" data-form="showroom" data-id="${id}" data-language="${language}"><header class="showroom-editor-header"><div><p class="eyebrow">${t('showroom.edit')}</p><h2>${esc(p.name)} <span>${language.toUpperCase()}</span></h2><p class="muted">${t('showroom.closeHint')}</p></div><button type="button" class="showroom-editor-close" data-act="closeShowroomEditor" aria-label="${t('showroom.closeDraft')}">${icon('chevronLeft',18)}<span>${t('showroom.closeDraft')}</span></button></header><div class="tabs" role="tablist">${tabs.map((tab,i)=>`<button type="button" role="tab" id="editor-tab-${tab}" aria-controls="editor-panel-${tab}" aria-selected="${!i}" data-editor-tab="${tab}">${t('showroom.tab.'+tab)}</button>`).join('')}</div><section role="tabpanel" id="editor-panel-education" aria-labelledby="editor-tab-education" data-editor-panel="education">${textFields(sections.education)}</section><section role="tabpanel" id="editor-panel-variants" aria-labelledby="editor-tab-variants" data-editor-panel="variants" hidden>${p.variants.map(v=>`<fieldset data-editor-variant="${v.id}"><legend>${esc(v.label)} · #${v.id}</legend>${['groupName','sku','fragrance','formulation','packaging','volumeMl','weightGrams','packQuantity'].map(key=>`<label>${t('showroom.'+key)}<input data-variant-field="${key}" ${['volumeMl','weightGrams','packQuantity'].includes(key)?'type="number" min="0.001" step="any"':'maxlength="200"'} value="${esc(content.variantDetails?.[v.id]?.[key]??'')}"></label>`).join('')}${['overview','benefits','usage','applications','ingredients','safety','storage','faq'].map(key=>`<label>${t('showroom.'+key)}<textarea data-variant-education="${key}" maxlength="10000">${esc(content.variantDetails?.[v.id]?.translations?.[language]?.[key]||'')}</textarea></label>`).join('')}</fieldset>`).join('')}<a href="#/admin?tab=products">${t('showroom.priceInventory')}</a></section><section role="tabpanel" id="editor-panel-media" aria-labelledby="editor-tab-media" data-editor-panel="media" hidden><label>${t('showroom.upload')}<input type="file" data-showroom-upload accept="image/jpeg,image/png,image/webp,video/mp4,application/pdf"></label><p class="muted">${t('showroom.uploadHint')}</p><div data-media-list>${(content.media||[]).map(showroomMediaRow).join('')}</div><button type="button" data-act="addMedia">${t('showroom.addMedia')}</button></section><section role="tabpanel" id="editor-panel-merchandising" aria-labelledby="editor-tab-merchandising" data-editor-panel="merchandising" hidden><label>${t('showroom.purposes')}<textarea name="purposes">${esc((content.purposes||[]).join('\n'))}</textarea></label><fieldset><legend>${t('showroom.related')}</legend>${products.filter(x=>x.id!==p.id).map(x=>`<label><input type="checkbox" name="related" value="${x.id}" ${(content.related||[]).includes(x.id)?'checked':''}>${esc(x.name)}</label>`).join('')}</fieldset></section><section role="tabpanel" id="editor-panel-seo" aria-labelledby="editor-tab-seo" data-editor-panel="seo" hidden>${textFields(sections.seo)}</section><section role="tabpanel" id="editor-panel-preview" aria-labelledby="editor-tab-preview" data-editor-panel="preview" hidden><div data-showroom-preview></div></section><label><input type="checkbox" name="published" ${record?.published?'checked':''}>${t('showroom.publish')}</label><button class="primary">${t('admin.save')}</button></form>`;
 document.querySelector('[data-form="showroom"]')._originalContent=content;
 document.querySelector('.showroom-admin').classList.add('is-editing');
 document.body.classList.add('showroom-editing');
 const resume=document.querySelector(`[data-editor-tab="${draft?.editor_tab||'education'}"]`);resume?.click();
 document.querySelector('.showroom-editor-close').focus();
 document.getElementById('showroom-editor').scrollIntoView({block:'start'});
};
function readShowroomEditor(f){const content=structuredClone(f._originalContent||{});content.translations||={};content.translations[f.dataset.language]=Object.fromEntries([...f.querySelectorAll('[data-content-field]')].map(el=>[el.dataset.contentField,el.value]));content.variantDetails=Object.fromEntries([...f.querySelectorAll('[data-editor-variant]')].map(row=>[row.dataset.editorVariant,Object.fromEntries([...row.querySelectorAll('[data-variant-field]')].filter(el=>el.value!=='').map(el=>[el.dataset.variantField,el.type==='number'?Number(el.value):el.value]))]));f.querySelectorAll('[data-editor-variant]').forEach(row=>{const id=row.dataset.editorVariant;const previous=f._originalContent?.variantDetails?.[id]?.translations||{};const fields=Object.fromEntries([...row.querySelectorAll('[data-variant-education]')].filter(el=>el.value.trim()).map(el=>[el.dataset.variantEducation,el.value]));if(Object.keys(previous).length||Object.keys(fields).length)content.variantDetails[id].translations={...previous,[f.dataset.language]:fields};});content.media=[...f.querySelectorAll('.showroom-media-row')].map(row=>({type:row.querySelector('[data-media-type]').value,title:row.querySelector('[data-media-title]').value,url:row.querySelector('[data-media-url]').value,variantId:Number(row.querySelector('[data-media-variant]').value)||null}));content.purposes=f.purposes.value.split('\n').map(s=>s.trim()).filter(Boolean);content.related=[...f.querySelectorAll('[name="related"]:checked')].map(el=>+el.value);return content;}
document.addEventListener('change',async e=>{if(!e.target.matches('[data-showroom-upload]'))return;const input=e.target;const file=input.files?.[0];if(!file)return;if(file.size>4194304){toast(t('showroom.uploadHint'),true);input.value='';return;}input.disabled=true;try{const f=input.form;const media=await api('PUT',`/api/admin/showroom/${f.dataset.id}/media`,file);f.querySelector('[data-media-list]').insertAdjacentHTML('beforeend',showroomMediaRow({...media,title:file.name}));}catch(error){fail(error);}finally{input.disabled=false;input.value='';}});
document.addEventListener('input',e=>{if(!e.target.matches('[data-showroom-search]'))return;const query=e.target.value.toLowerCase().trim();let shown=0;document.querySelectorAll('[data-showroom-card]').forEach(card=>{card.hidden=!card.dataset.name.includes(query);if(!card.hidden)shown++;});document.querySelector('[data-showroom-search-empty]').hidden=shown>0;});
ACTIONS.addMedia=(_,el)=>el.form.querySelector('[data-media-list]').insertAdjacentHTML('beforeend',showroomMediaRow());
ACTIONS.removeMedia=(_,el)=>el.closest('.showroom-media-row').remove();
ACTIONS.mediaUp=(_,el)=>{const row=el.closest('.showroom-media-row');if(row.previousElementSibling)row.before(row.previousElementSibling);};
ACTIONS.mediaDown=(_,el)=>{const row=el.closest('.showroom-media-row');if(row.nextElementSibling)row.after(row.nextElementSibling);};
document.addEventListener('click',e=>{const tab=e.target.closest('[data-editor-tab]');if(!tab)return;const f=tab.form;f.querySelectorAll('[data-editor-tab]').forEach(t=>t.setAttribute('aria-selected',String(t===tab)));f.querySelectorAll('[data-editor-panel]').forEach(panel=>panel.hidden=panel.dataset.editorPanel!==tab.dataset.editorTab);if(tab.dataset.editorTab==='preview'){renderShowroomPreview(f);}});
ACTIONS.closeShowroomEditor=async(_,el)=>{
 const f=el.form;if(f.dataset.closing)return;if(f.querySelector('[data-showroom-upload]:disabled')){toast(t('common.processing'));return;}f.dataset.closing='1';
 try{const content=readShowroomEditor(f);const tab=f.querySelector('[data-editor-tab][aria-selected="true"]')?.dataset.editorTab||'education';await api('PUT',`/api/admin/showroom/${f.dataset.id}/draft`,{content,tab,language:f.dataset.language});document.body.classList.remove('showroom-editing');document.querySelector('.showroom-admin')?.classList.remove('is-editing');document.getElementById('showroom-editor').replaceChildren();toast(t('showroom.draftSaved'));document.querySelector(`[data-act="editShowroom"][data-id="${f.dataset.id}"]`)?.focus();}catch(error){fail(error);}finally{delete f.dataset.closing;}
};
function renderShowroomPreview(f,variantId){
 const c=readShowroomEditor(f);const p=showroomEditorProducts.find(p=>p.id===+f.dataset.id);if(!p)return;
 const v=p.variants.find(v=>v.id===+variantId)||p.variants[0];if(!v)return;
 const fields={...c.translations?.[f.dataset.language],...c.variantDetails?.[v.id]?.translations?.[f.dataset.language]};
 const image=c.media.find(m=>m.type==='image'&&m.variantId===v.id)?.url||v.imageUrl||c.media.find(m=>m.type==='image'&&!m.variantId)?.url||p.imageUrl;
 const safeImage=image&&/^https:\/\//i.test(image)?image:'';
 f.querySelector('[data-showroom-preview]').innerHTML=`<div class="showroom-preview-banner">${icon('eye',18)}<span>${t('showroom.previewHint')}</span></div><section class="showroom-preview-hero"><div class="showroom-preview-image">${safeImage?`<img src="${esc(safeImage)}" alt="${esc(p.name)}">`:icon(productIcon(p),60)}</div><div><span class="cat">${t('cat.'+p.category)}</span><h2>${esc(p.name)}</h2><p class="showroom-variant-title">${esc(v.label)}</p><strong class="price">${money(v.priceNowKes)}</strong><p class="distributor-copy">${esc(fields.overview||p.description)}</p><label>${t('shop.small')}<select data-preview-variant>${p.variants.map(vv=>`<option value="${vv.id}" ${vv.id===v.id?'selected':''}>${esc(vv.label)}</option>`).join('')}</select></label><span class="badge ${v.stock?'ok':'off'}">${v.stock?t('cart.stockAvailable',{n:v.stock}):t('shop.soldout')}</span></div></section><div class="showroom-preview-sections">${['benefits','usage','applications','ingredients','safety','storage','faq'].filter(k=>fields[k]).map(key=>`<section><h3>${t('showroom.'+key)}</h3><p class="distributor-copy">${esc(fields[key])}</p></section>`).join('')}</div>`;
}
document.addEventListener('change',e=>{if(e.target.matches('[data-preview-variant]'))renderShowroomPreview(e.target.form,e.target.value);});
FORMS.showroom=async f=>{try{const content=readShowroomEditor(f);await api('PUT',`/api/admin/showroom/${f.dataset.id}`,{published:f.published.checked,content});f._originalContent=content;await api('DELETE',`/api/admin/showroom/${f.dataset.id}/draft`);toast(t('admin.saved'));}catch(e){fail(e);}};
FORMS.merchandiser=async f=>{try{const query=new URLSearchParams({purpose:f.purpose.value,budget:f.budget.value,fragrance:f.fragrance.value});const {recommendations}=await api('GET',`/api/merchandiser?${query}`);document.querySelector('[data-merchandiser-results]').innerHTML=recommendations.map(r=>{const p=state.products.find(p=>p.id===r.productId);const v=p?.variants.find(v=>v.id===r.variantId);return p&&v?`<article class="box"><h3>${esc(p.name)} · ${esc(v.label)}</h3><p>${money(v.priceNowKes)}</p><a href="#/product?id=${p.id}&variant=${v.id}">${t('showroom.details')}</a></article>`:'';}).join('')||`<p>${t('shop.empty')}</p>`;}catch(e){fail(e);}};
document.addEventListener('change',e=>{if(e.target.matches('[data-showroom-variant]'))location.hash=`#/product?id=${e.target.dataset.product}&variant=${e.target.value}`;});
document.addEventListener('input',e=>{if(e.target.matches('[data-showroom-qty]')){const route=currentRoute();const p=state.products.find(p=>p.id===+route.params.get('id'));const id=+document.querySelector('[data-showroom-variant]').value;const v=p?.variants.find(v=>v.id===id);if(v)document.querySelector('[data-showroom-total]').textContent=money(v.priceNowKes*Number(e.target.value));}});

// Delegated events: works for elements rendered later.
document.addEventListener('click', e => {
  if (e.target.closest('[data-retry-app]')) {
    e.preventDefault();
    api('GET', '/api/me')
      .then(result => { state.user = result.user; state.apiIssue = null; })
      .catch(error => { state.apiIssue = error.message; })
      .finally(() => render().catch(error => {
        const app = document.getElementById('app');
        app.setAttribute('aria-busy', 'false');
        app.innerHTML = systemErrorView(error);
      }));
    return;
  }
  const el = e.target.closest('[data-act]');
  if (!el || el.tagName === 'SELECT' || el.disabled) return;
  const fn = ACTIONS[el.dataset.act];
  if (fn) {
    e.preventDefault();
    const result = fn(el.dataset.id, el, e);
    if (el.matches('button') && result && typeof result.then === 'function') {
      const restore = busyButton(el);
      result.then(restore, restore);
    }
  }
});
document.addEventListener('submit', e => {
  const name = e.target.dataset.form;
  if (!name || !FORMS[name]) return;
  e.preventDefault(); const f=e.target;if(f.dataset.busy)return;f.dataset.busy='1';const buttons=[...f.querySelectorAll('button')];const states=buttons.map(b=>b.disabled);const submitter=e.submitter || f.querySelector('button[type=submit], button:not([type])');if(submitter?.name==='intent')f.dataset.intent=submitter.value;const restore=submitter ? busyButton(submitter) : ()=>{};buttons.forEach(b=>b.disabled=true);Promise.resolve().then(()=>FORMS[name](f)).finally(()=>{delete f.dataset.busy;restore();buttons.forEach((b,i)=>b.disabled=states[i]);});
});
document.getElementById('lang').addEventListener('change', e => {
  const next = e.target.value;
  lang = next; hasSavedLanguage = true; localStorage.setItem('sokogo_lang', lang);
  if (state.user) api('PATCH', '/api/me', { lang }).catch(error => console.error('Unable to save language preference:', error));
  // Render from the in-memory locale immediately. If this is a cold locale,
  // the English fallback paints first and the translated copy replaces it when ready.
  render().catch(fail);
  if (!I18N[next]) loadLang(next).then(() => render().catch(fail)).catch(fail);
});
document.addEventListener('input',e=>{
  if (e.target.matches('form[data-form="search"] input[name="q"]')) {
    search = e.target.value;
    updateShopFilters();
  }
  const productSearch = e.target.closest('[data-product-search]');
  if (productSearch) {
    adminProductQuery = productSearch.value.trim().toLowerCase();
    const cards = [...document.querySelectorAll('[data-product-card]')];
    let visible = 0;
    for (const card of cards) {
      const matches = card.dataset.productName.includes(adminProductQuery);
      card.hidden = !matches;
      if (matches) visible++;
    }
    const count = document.querySelector('[data-product-count]');
    if (count) count.textContent = t('admin.productCount', { n: visible });
    const empty = document.querySelector('[data-product-empty]');
    if (empty) empty.hidden = visible > 0;
  }
  const sim=e.target.closest('[data-simulator]');
  if(sim)updateRewardSimulator(sim);
  if(e.target.form?.dataset.form==='rules'&&['required','rewardUnits'].includes(e.target.name)){
    const preview=document.querySelector('[data-simulator]');
    if(preview){
      preview.dataset.required=e.target.form.elements.namedItem('required').value;
      preview.dataset.units=e.target.form.elements.namedItem('rewardUnits').value;
      updateRewardSimulator(preview);
    }
  }
});
document.addEventListener('change',e=>{
  if(e.target.matches('[name="pickupLocationId"]')){const form=e.target.form;form?.querySelectorAll('[data-pickup-map-select]').forEach(marker=>{const selected=String(marker.dataset.pickupMapSelect)===String(e.target.value);marker.classList.toggle('selected',selected);marker.setAttribute('aria-pressed',String(selected));});}
  if(e.target.id==='category'){
    category=e.target.value;
    const route = category === 'all' ? '#/shop' : `#/shop?category=${encodeURIComponent(category)}`;
    if (location.hash !== route) location.hash = route;
    updateShopFilters();
  }
  if(e.target.matches('[data-voucher-select]')){state.selectedVoucherId=e.target.value;checkoutKey=null;render();}
  if(e.target.matches('[data-fulfillment-mode]')){
    const form=e.target.closest('.cart-checkout-form');
    if(form){
      const mode=e.target.value;
      form.querySelectorAll('[data-fulfillment-panel]').forEach(panel=>{const active=panel.dataset.fulfillmentPanel===mode;panel.hidden=!active;panel.querySelectorAll('[data-delivery-field]').forEach(field=>{field.required=active&&field.dataset.deliveryField!==undefined&&mode==='delivery';});panel.querySelectorAll('input[name="pickupLocationId"]').forEach(field=>{field.required=active&&mode==='pickup';});});
      form.querySelectorAll('.fulfillment-mode').forEach(label=>label.classList.toggle('selected',label.querySelector('input')?.checked));
      const summary=form.closest('.cart-summary');
      if(summary){
        const subtotal=Number(summary.dataset.cartSubtotal||0),fee=mode==='delivery'?Number(summary.dataset.cartConfigFee||0):0,voucher=(state.loyaltyData?.wallet?.vouchers||[]).find(item=>String(item.id)===String(state.selectedVoucherId));
        const discount=!voucher?0:voucher.type==='fixed_discount'?Math.min(subtotal+fee,voucher.value):voucher.type==='percentage_discount'?Math.min(subtotal,Math.round(subtotal*voucher.value/100)):voucher.type==='free_delivery'?fee:0;
        const feeRow=summary.querySelector('[data-delivery-fee-row]'),discountRow=summary.querySelector('[data-cart-discount-row]');
        if(feeRow){feeRow.hidden=!fee;summary.querySelector('[data-delivery-fee-value]').textContent=money(fee);}
        if(discountRow){discountRow.hidden=!discount;summary.querySelector('[data-cart-discount-value]').textContent=`−${money(discount)}`;}
        summary.querySelector('[data-cart-grand-total]').textContent=money(Math.max(0,subtotal+fee-discount));
      }
    }
  }
  const sim=e.target.closest('[data-simulator]');if(sim)updateRewardSimulator(sim);
  if(e.target.matches('[data-variant-select]')){
    const card=e.target.closest('.product-card'), option=e.target.selectedOptions[0];
    if(card&&option){
      const price=card.querySelector('[data-selected-price]'),was=card.querySelector('[data-selected-was]');
      if(price)price.textContent=money(option.dataset.priceNow);
      if(was){was.textContent=money(option.dataset.price);was.hidden=Number(option.dataset.priceNow)>=Number(option.dataset.price);}
      const addButton=card.querySelector('[data-act="add"]');
      if(addButton){const unavailable=Number(option.dataset.stock)<=0;addButton.disabled=unavailable;addButton.textContent=unavailable?t('shop.soldout'):t('shop.add');}
      const art=card.querySelector('.art');
      if(art){
        if(option.dataset.image)art.innerHTML=`<img data-product-image data-fallback="${art.dataset.fallback||'box'}" src="${esc(option.dataset.image)}" alt="" loading="lazy">`;
        else art.innerHTML=icon(art.dataset.fallback||'box',48);
      }
    }
    if(productGallery?.select===e.target){
      const current=productGallery.images.findIndex(item=>item.variantId===e.target.value);
      if(current>=0){productGallery.index=current;renderProductGallery();}
    }
  }
  if(e.target.matches('input[type="file"][data-preview]')){
    const file=e.target.files[0],preview=document.getElementById(`image-preview-${e.target.dataset.preview}`);
    if(file&&preview){
      if(preview.dataset.objectUrl)URL.revokeObjectURL(preview.dataset.objectUrl);
      const url=URL.createObjectURL(file);preview.dataset.objectUrl=url;preview.innerHTML=`<img src="${url}" alt="">`;
    }
  }
});
document.addEventListener('click',e=>{const marker=e.target.closest('[data-pickup-map-select]');if(!marker)return;const form=marker.closest('form'),radio=[...(form?.querySelectorAll('input[name="pickupLocationId"]')||[])].find(input=>String(input.value)===String(marker.dataset.pickupMapSelect));if(radio){radio.checked=true;radio.dispatchEvent(new Event('change',{bubbles:true}));}});
document.addEventListener('error', e => {
  const image = e.target;
  if (image instanceof HTMLImageElement && image.matches('.pickup-map-tile')) {
    const fallback = Number(image.dataset.tileFallback || 0);
    const z = image.dataset.tileZ, x = image.dataset.tileX, y = image.dataset.tileY;
    if (fallback === 0) {
      image.dataset.tileFallback = '1';
      image.src = `https://tile.openstreetmap.de/${z}/${x}/${y}.png`;
    } else if (fallback === 1) {
      image.dataset.tileFallback = '2';
      image.src = `https://tile.openstreetmap.fr/osmfr/${z}/${x}/${y}.png`;
    } else {
      image.remove();
    }
    return;
  }
  if (!(image instanceof HTMLImageElement) || !image.matches('[data-product-image]')) return;
  const container = image.closest('.art, .cart-product-art, .product-admin-image, .variant-editor-image');
  if (!container) return;
  const fallback = image.dataset.fallback || 'box';
  image.remove();
  if (!container.querySelector('img')) container.innerHTML = icon(fallback, container.classList.contains('product-admin-image') ? 36 : container.classList.contains('variant-editor-image') ? 26 : 48);
}, true);
function scrollToPageTop() {
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
}

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
let previousNavigationRoute=currentRoute();
window.addEventListener('hashchange', () => {
  const next=currentRoute();
  const choosingOption=next.name==='product'&&previousNavigationRoute.name==='product'&&next.params.get('id')===previousNavigationRoute.params.get('id');
  previousNavigationRoute=next;
  if(!choosingOption)scrollToPageTop();
  render().catch(fail);
});

// ---------- boot ----------
(async function boot() {
  // Start independent startup requests together; do not cache private responses.
  const catalogReady = loadProducts().catch(() => {});
  await Promise.all([
    Promise.all([...new Set(['en', lang])].map(loadLang)).catch(() => { I18N.en ||= {}; }),
    api('GET', '/api/me').then(result => { state.user = result.user; }).catch(error => { state.apiIssue = error.message; }),
  ]);
  state.meLoaded = true;
  if (!hasSavedLanguage && ['en', 'sw', 'zh'].includes(state.user?.lang) && state.user.lang !== lang) {
    lang = state.user.lang;
    localStorage.setItem('sokogo_lang', lang);
    hasSavedLanguage = true;
    await loadLang(lang);
  }
  // Keep the first paint fast; cache the remaining languages without blocking it.
  Promise.all(['en','sw','zh'].filter(locale => !I18N[locale]).map(loadLang)).catch(() => {});
  if (!location.hash) location.hash = landingRouteFor(state.user);
  scrollToPageTop();
  render().catch(error => {
    const app = document.getElementById('app');
    app.setAttribute('aria-busy', 'false');
    app.innerHTML = systemErrorView(error);
  });
})();
})();

if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(()=>{});
