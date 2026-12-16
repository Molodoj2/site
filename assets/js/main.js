// Twój Masażysta — спільний скрипт для всіх сторінок.
// Ціни та послуги редагуються в assets/data/services.json.

const BOOKING_URL = 'https://twojmasazystagdynia.booksy.com/a/';

document.addEventListener('DOMContentLoaded', async () => {
  // Кожна частина окремо: помилка в одній не зупиняє інші.
  [initMenu, initGallery, initScrollToTop, initScrollers, initReviewClamp, initCookieBanner, initPrerenderedFilters]
    .forEach(fn => { try { fn(); } catch (e) { console.error(fn.name, e); } });

  // Прайс зазвичай уже є в HTML (data-rendered). Якщо ні — завантажуємо з JSON.
  const empty = [...document.querySelectorAll('[data-services]:not([data-rendered])')];
  if (!empty.length) return;
  const data = await loadServices();
  if (data) renderServices(data);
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

function serviceCard(service, discount, level) {
  return `
    <article class="service" data-category="${escapeHtml(service.category)}">
      <h${level} class="service-name"><a class="service-link" href="${BOOKING_URL}" target="_blank" rel="noopener">${escapeHtml(service.name)}</a></h${level}>
      <p>${escapeHtml(service.description)}</p>
      <div class="price-list">${priceRows(service, discount)}</div>
    </article>`;
}

// data-services="featured" — лише вибрані; data-services="all" — усі послуги за категоріями.
// data-heading="3" — рівень заголовка категорії (послуга на рівень нижче); data-filter — кнопки категорій.
function renderServices(data) {
  const discount = data.discount || 0;
  document.querySelectorAll('[data-services]:not([data-rendered])').forEach(el => {
    const level = Number(el.dataset.heading) || 2;
    if (el.dataset.services === 'featured') {
      el.innerHTML = data.services.filter(s => s.featured).map(s => serviceCard(s, discount, level)).join('');
      return;
    }

    const cats = data.categories.filter(cat => data.services.some(s => s.category === cat));
    const filter = 'filter' in el.dataset ? `
      <div class="cat-filter" role="group" aria-label="Kategorie zabiegów">
        <button type="button" class="chip" aria-pressed="true" data-cat="">Wszystkie (${data.services.length})</button>
        ${cats.map(cat => `<button type="button" class="chip" aria-pressed="false" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`).join('')}
      </div>` : '';

    el.innerHTML = filter + cats.map(cat => `
      <section class="price-category" data-category="${escapeHtml(cat)}" aria-label="${escapeHtml(cat)}">
        <h${level} class="cat-title">${escapeHtml(cat)}</h${level}>
        <div class="services-grid">${data.services.filter(s => s.category === cat).map(s => serviceCard(s, discount, level + 1)).join('')}</div>
      </section>`).join('');

    bindFilter(el);
  });
}

function bindFilter(el) {
  el.querySelectorAll('.chip').forEach(chip => chip.addEventListener('click', () => {
    const cat = chip.dataset.cat;
    el.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', String(c === chip)));
    el.querySelectorAll('.price-category').forEach(sec => { sec.hidden = Boolean(cat) && sec.dataset.category !== cat; });
  }));
}

function initPrerenderedFilters() {
  document.querySelectorAll('[data-services][data-rendered]').forEach(bindFilter);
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

// --- Стрілки для горизонтальних стрічок (data-scroll="селектор", data-dir="1|-1") ---
function initScrollers() {
  document.querySelectorAll('[data-scroll]').forEach(btn => {
    const track = document.querySelector(btn.dataset.scroll);
    if (!track) return;
    btn.addEventListener('click', () => {
      const item = track.firstElementChild;
      const step = item ? item.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 0) : track.clientWidth;
      track.scrollBy({ left: step * Number(btn.dataset.dir), behavior: 'smooth' });
    });
  });
}

// --- Довгі відгуки: 6 рядків + "Czytaj całość" ---
function initReviewClamp() {
  document.querySelectorAll('.review-card blockquote').forEach(q => {
    q.classList.add('clamped');
    if (q.scrollHeight <= q.clientHeight + 2) { q.classList.remove('clamped'); return; }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'read-more';
    btn.textContent = 'Czytaj całość';
    btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', () => {
      const open = q.classList.toggle('clamped') === false;
      btn.textContent = open ? 'Zwiń' : 'Czytaj całość';
      btn.setAttribute('aria-expanded', String(open));
    });
    q.after(btn);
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
