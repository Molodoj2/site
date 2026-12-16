// --- Константи ---
const DISCOUNT_ACTIVE = false; // <-- ставиш true або false
const DISCOUNT = DISCOUNT_ACTIVE ? 0.2 : 0;
const BOOKING_URL = 'https://twojmasazystagdynia.booksy.com/a/';

const prices = {
  "masaz-normal-price": [{ time: "1h", price: 150 }, { time: "1h 30min", price: 200 }],
  "masaz-price-40min": [{ time: "40min", price: 120 }, { time: "1h", price: 150 }],
  "masaz-dla-dwojga": [{ time: "1h", price: 300 }, { time: "1h 30min", price: 400 }],
  "masaz-stop": [{ time: "40min", price: 100 }, { time: "1h", price: 140 }],
  "masaz-twarzy": [{ time: "1h 30min", price: 200 }],
  "masaz-price-1h": [{ time: "1h", price: 150 }],
  "masaz-glowy": [{ time: "30min", price: 90 }],
  "masaz-stop-40min": [{ time: "30min", price: 90 }],
  "TAILORED": [{ time: "1h", price: 150 }, { time: "1h 30min", price: 200 }, { time: "2h", price: 300 }],
  "bambusami": [{ time: "1h", price: 230 }],
  "masaż relaksacyjny +": [{ time: "1h 15min", price: 170 }],
};

// --- Ініціалізація ---
document.addEventListener('DOMContentLoaded', async () => {
  await loadServices();
  initPrices();
  initServiceClicks();
  initGallery();
  initMenu();
  initScrollToTop();
});

// --- Завантаження та рендерування сервісів з JSON (сторінка з повним прайсом) ---
async function loadServices() {
  const grid = document.getElementById('services-grid');
  if (!grid) return;

  try {
    const response = await fetch('assets/data/services.json');
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    const data = await response.json();

    grid.innerHTML = data.services.map(service => `
      <div class="service ${service.clickable ? 'clickable' : ''}" data-service="${service.id}">
        <h3>${service.name}</h3>
        <p>${service.description}</p>
        <div class="price-list"></div>
      </div>
    `).join('');
  } catch (error) {
    console.error('Помилка завантаження сервісів:', error);
  }
}

// --- Клік по послузі відкриває Booksy ---
function initServiceClicks() {
  document.querySelectorAll('.service.clickable').forEach(service => {
    service.addEventListener('click', e => {
      if (e.target.closest('a')) return;
      window.open(BOOKING_URL, '_blank', 'noopener');
    });
  });
}

// --- Ціни ---
const formatPrice = value => `${Number.isInteger(value) ? value : value.toFixed(2).replace('.', ',')} zł`;

function initPrices() {
  document.querySelectorAll('.service').forEach(service => {
    const list = service.querySelector('.price-list');
    const items = prices[service.dataset.service];
    if (!items || !list) return;

    list.innerHTML = items.map(({ time, price }) => {
      const discounted = Math.round(price * (1 - DISCOUNT) * 100) / 100;
      return `
        <div class="price-item">
          <span class="time">${time}</span>
          <span class="leader" aria-hidden="true"></span>
          ${DISCOUNT_ACTIVE ? `<span class="old-price">${formatPrice(price)}</span>` : ''}
          <span class="${DISCOUNT_ACTIVE ? 'new-price' : 'price'}">${formatPrice(discounted)}</span>
        </div>
      `;
    }).join('');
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
  if (!images.length) return;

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
  menu.querySelectorAll('a, button').forEach(el => el.addEventListener('click', () => setOpen(false)));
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
