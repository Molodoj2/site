// Twój Masażysta — спільний скрипт для всіх сторінок.
// Ціни та послуги редагуються в assets/data/services.json.

const BOOKING_URL = 'https://twojmasazystagdynia.booksy.com/a/';
const SALON_EMAIL = 'gdyniatwojmasazysta@gmail.com';

document.addEventListener('DOMContentLoaded', async () => {
  initMenu();
  initGallery();
  initScrollToTop();
  initCookieBanner();

  const needsData = document.querySelector('[data-services], #voucher-order');
  if (!needsData) return;
  const data = await loadServices();
  if (!data) return;
  renderServices(data);
  initVoucherOrder(data);
});

// --- Дані ---
async function loadServices() {
  try {
    const response = await fetch('assets/data/services.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (error) {
    console.error('Nie udało się wczytać cennika:', error);
    document.querySelectorAll('[data-services]').forEach(el => {
      el.innerHTML = `<p class="load-error">Nie udało się wczytać cennika. Zadzwoń: <a href="tel:+48519384960">519 384 960</a>.</p>`;
    });
    return null;
  }
}

const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const formatPrice = value => `${Number.isInteger(value) ? value : value.toFixed(2).replace('.', ',')} zł`;
const finalPrice = (price, discount) => Math.round(price * (1 - (discount || 0)) * 100) / 100;

function priceRows(service, discount) {
  return service.prices.map(({ time, price }) => `
    <div class="price-item">
      <span class="time">${escapeHtml(time)}</span>
      <span class="leader" aria-hidden="true"></span>
      ${discount ? `<span class="old-price">${formatPrice(price)}</span>` : ''}
      <span class="price">${formatPrice(finalPrice(price, discount))}</span>
    </div>`).join('');
}

function serviceCard(service, discount) {
  return `
    <article class="service">
      <h3><a class="service-link" href="${BOOKING_URL}" target="_blank" rel="noopener">${escapeHtml(service.name)}</a></h3>
      <p>${escapeHtml(service.description)}</p>
      <div class="price-list">${priceRows(service, discount)}</div>
    </article>`;
}

// data-services="featured" — головна; data-services="all" — повний прайс за категоріями
function renderServices(data) {
  const discount = data.discount || 0;
  document.querySelectorAll('[data-services]').forEach(el => {
    if (el.dataset.services === 'featured') {
      el.innerHTML = data.services.filter(s => s.featured).map(s => serviceCard(s, discount)).join('');
      return;
    }
    el.innerHTML = data.categories.map(cat => {
      const items = data.services.filter(s => s.category === cat);
      if (!items.length) return '';
      return `
        <section class="price-category" aria-label="${escapeHtml(cat)}">
          <h2 class="cat-title">${escapeHtml(cat)}</h2>
          <div class="services-grid">${items.map(s => serviceCard(s, discount)).join('')}</div>
        </section>`;
    }).join('');
  });
}

// --- Замовлення ваучера на подарунок (prezent.html) ---
function initVoucherOrder(data) {
  const form = document.getElementById('voucher-order');
  if (!form) return;

  const serviceSel = form.elements.service;
  const timeSel = form.elements.time;
  const priceOut = document.getElementById('order-price');
  const result = document.getElementById('order-result');
  const discount = data.discount || 0;

  serviceSel.innerHTML = data.categories.map(cat => `
    <optgroup label="${escapeHtml(cat)}">
      ${data.services.filter(s => s.category === cat).map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('')}
    </optgroup>`).join('');

  const preset = new URLSearchParams(location.search).get('usluga');
  serviceSel.value = data.services.some(s => s.id === preset) ? preset : 'dla-dwojga';

  const current = () => data.services.find(s => s.id === serviceSel.value);
  const fillTimes = () => {
    timeSel.innerHTML = current().prices.map((p, i) => `<option value="${i}">${escapeHtml(p.time)}</option>`).join('');
    updatePrice();
  };
  const updatePrice = () => {
    const p = current().prices[timeSel.value];
    priceOut.textContent = formatPrice(finalPrice(p.price, discount));
  };

  serviceSel.addEventListener('change', fillTimes);
  timeSel.addEventListener('change', updatePrice);
  fillTimes();

  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const s = current();
    const p = s.prices[timeSel.value];
    const f = form.elements;
    const opt = (label, value) => (value.trim() ? `${label}: ${value.trim()}` : null);
    const body = [
      'Dzień dobry, chcę zamówić voucher podarunkowy.',
      '',
      `Usługa: ${s.name}`,
      `Czas: ${p.time}`,
      `Cena: ${formatPrice(finalPrice(p.price, discount))}`,
      `Liczba voucherów: ${f.count.value}`,
      opt('Dla kogo (imię na voucherze)', f.recipient.value),
      '',
      `Imię i nazwisko: ${f.name.value.trim()}`,
      `Telefon: ${f.phone.value.trim()}`,
      opt('E-mail', f.email.value),
      opt('Wiadomość', f.message.value),
    ].filter(l => l !== null).join('\n');
    const subject = `Zamówienie vouchera: ${s.name} (${p.time})`;

    result.hidden = false;
    result.querySelector('pre').textContent = body;
    window.location.href = `mailto:${SALON_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });

  document.getElementById('order-copy')?.addEventListener('click', async () => {
    const text = result.querySelector('pre').textContent;
    try {
      await navigator.clipboard.writeText(text);
      document.getElementById('order-copy').textContent = 'Skopiowano';
    } catch { /* clipboard недоступний — текст видно на сторінці */ }
  });
}

// --- Галерея ---
function initGallery() {
  const galleryScroll = document.querySelector('.gallery-scroll');
  const galleryItems = [...document.querySelectorAll('.gallery-item')];
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const closeBtn = document.getElementById('close');
  const prevBtn = document.querySelector('.lightbox-prev');
  const nextBtn = document.querySelector('.lightbox-next');
  const currentSpan = document.getElementById('current-image');
  const totalSpan = document.getElementById('total-images');

  if (!galleryScroll || !galleryItems.length || !lightbox) return;

  const images = galleryItems.map(i => {
    const img = i.querySelector('img');
    return img?.dataset.full || img?.src;
  }).filter(Boolean);

  let currentIndex = 0;
  if (totalSpan) totalSpan.textContent = images.length;

  const showImage = i => {
    currentIndex = (i + images.length) % images.length;
    lightboxImg.src = images[currentIndex];
    if (currentSpan) currentSpan.textContent = currentIndex + 1;
  };
  const open = i => {
    showImage(i);
    lightbox.classList.add('visible');
    document.body.style.overflow = 'hidden';
    closeBtn?.focus();
  };
  const close = () => {
    lightbox.classList.remove('visible');
    document.body.style.overflow = '';
    galleryItems[currentIndex]?.focus();
  };

  galleryItems.forEach((item, i) => {
    item.tabIndex = 0;
    item.setAttribute('role', 'button');
    item.addEventListener('click', () => open(i));
    item.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(i); } });
  });

  const activate = (el, fn) => {
    el?.addEventListener('click', fn);
    el?.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } });
  };
  activate(closeBtn, close);
  activate(prevBtn, () => showImage(currentIndex - 1));
  activate(nextBtn, () => showImage(currentIndex + 1));
  lightbox.addEventListener('click', e => { if (e.target === lightbox) close(); });

  const step = () => (galleryItems[0].getBoundingClientRect().width + 14) * 2;
  document.getElementById('scroll-left')?.addEventListener('click', () => galleryScroll.scrollBy({ left: -step(), behavior: 'smooth' }));
  document.getElementById('scroll-right')?.addEventListener('click', () => galleryScroll.scrollBy({ left: step(), behavior: 'smooth' }));

  document.addEventListener('keydown', e => {
    if (!lightbox.classList.contains('visible')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') showImage(currentIndex - 1);
    if (e.key === 'ArrowRight') showImage(currentIndex + 1);
  });

  let startX = 0;
  lightbox.addEventListener('touchstart', e => { startX = e.touches[0].clientX; }, { passive: true });
  lightbox.addEventListener('touchend', e => {
    const diff = e.changedTouches[0].clientX - startX;
    if (Math.abs(diff) > 50) showImage(currentIndex + (diff > 0 ? -1 : 1));
  });
}

// --- Меню ---
function initMenu() {
  const hamburger = document.getElementById('hamburger');
  const menu = document.getElementById('menu');
  if (!hamburger || !menu) return;

  const setOpen = open => {
    hamburger.classList.toggle('active', open);
    menu.classList.toggle('active', open);
    hamburger.setAttribute('aria-expanded', String(open));
  };

  hamburger.addEventListener('click', () => setOpen(!menu.classList.contains('active')));
  menu.querySelectorAll('a').forEach(el => el.addEventListener('click', () => setOpen(false)));
  document.addEventListener('click', e => {
    if (!hamburger.contains(e.target) && !menu.contains(e.target)) setOpen(false);
  });
}

// --- Кнопка "Вгору" ---
function initScrollToTop() {
  const btn = document.createElement('button');
  btn.id = 'scroll-to-top';
  btn.textContent = '↑';
  btn.setAttribute('aria-label', 'Przewiń do góry');
  document.body.appendChild(btn);

  window.addEventListener('scroll', () => {
    btn.classList.toggle('visible', window.scrollY > 600);
  }, { passive: true });
  btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
}

// --- Згода на cookies (Google Analytics, Consent Mode v2) ---
function initCookieBanner() {
  let stored = null;
  try { stored = localStorage.getItem('cookie-consent'); } catch { /* приватний режим */ }
  if (stored) return;

  const banner = document.createElement('div');
  banner.className = 'cookie-banner';
  banner.setAttribute('role', 'region');
  banner.setAttribute('aria-label', 'Pliki cookie');
  banner.innerHTML = `
    <p>Używamy plików cookie Google Analytics, żeby wiedzieć, ile osób odwiedza stronę. Włączymy je tylko za Twoją zgodą. <a href="polityka-prywatnosci.html">Polityka prywatności</a></p>
    <div class="cookie-actions">
      <button class="btn btn--line" data-consent="denied">Odrzuć</button>
      <button class="btn btn--gold" data-consent="granted">Akceptuję</button>
    </div>`;
  document.body.appendChild(banner);

  banner.addEventListener('click', e => {
    const choice = e.target.closest('[data-consent]')?.dataset.consent;
    if (!choice) return;
    try { localStorage.setItem('cookie-consent', choice); } catch { /* ignore */ }
    if (typeof gtag === 'function') gtag('consent', 'update', { analytics_storage: choice });
    banner.remove();
  });
}
