// Генератор ваучерів для власника салону (voucher.html).
// Ваучер дійсний лише тоді, коли його код записано в реєстр (історія нижче
// або ваша таблиця Google). Сама сторінка нічого не продає і не перевіряє.

const VALID_MONTHS = 4;
const HISTORY_KEY = 'voucher-history';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // без 0/O та 1/I

const $ = id => document.getElementById(id);
const fmtPrice = v => `${Number.isInteger(v) ? v : v.toFixed(2).replace('.', ',')} zł`;
const isoDate = d => d.toISOString().slice(0, 10);
const plDate = iso => iso ? iso.split('-').reverse().join('.') : '';

function randomCode(len) {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return [...bytes].map(b => CODE_CHARS[b % CODE_CHARS.length]).join('');
}
const newVoucherCode = () => `TM-${randomCode(4)}-${randomCode(4)}`;

let services = [];

document.addEventListener('DOMContentLoaded', async () => {
  const form = $('voucher-form');
  if (!form) return;

  try {
    const res = await fetch('assets/data/services.json');
    const data = await res.json();
    services = data.services;
    form.elements.service.innerHTML = data.categories.map(cat => `
      <optgroup label="${cat}">
        ${services.filter(s => s.category === cat).map(s => `<option value="${s.id}">${s.name}</option>`).join('')}
      </optgroup>`).join('');
    form.elements.service.value = 'dla-dwojga';
  } catch (e) {
    console.error(e);
    $('tool-error').hidden = false;
  }

  const today = new Date();
  const until = new Date(today);
  until.setMonth(until.getMonth() + VALID_MONTHS);
  form.elements.issued.value = isoDate(today);
  form.elements.valid.value = isoDate(until);
  form.elements.code.value = newVoucherCode();
  form.elements.security.value = randomCode(6);

  const fillTimes = () => {
    const s = currentService();
    if (!s) return;
    form.elements.time.innerHTML = s.prices.map((p, i) => `<option value="${i}">${p.time}</option>`).join('');
    form.elements.price.value = s.prices[0].price;
    render();
  };

  form.elements.service.addEventListener('change', fillTimes);
  form.elements.time.addEventListener('change', () => {
    form.elements.price.value = currentService().prices[form.elements.time.value].price;
    render();
  });
  form.elements.issued.addEventListener('change', () => {
    const d = new Date(form.elements.issued.value);
    if (isNaN(d)) return;
    d.setMonth(d.getMonth() + VALID_MONTHS);
    form.elements.valid.value = isoDate(d);
    render();
  });
  form.addEventListener('input', render);

  $('new-code').addEventListener('click', () => {
    form.elements.code.value = newVoucherCode();
    form.elements.security.value = randomCode(6);
    render();
  });
  $('download-pdf').addEventListener('click', downloadPdf);
  $('copy-row').addEventListener('click', copyRow);
  $('export-csv').addEventListener('click', exportCsv);

  fillTimes();
  renderHistory();
  fitPreview();
  window.addEventListener('resize', fitPreview);
});

// Картка має фіксований розмір 840×592 (A5); у прев'ю масштабуємо під ширину колонки.
function fitPreview() {
  const box = document.querySelector('.voucher-preview');
  const card = $('voucher-card');
  if (!box || !card) return;
  const scale = Math.min(1, box.clientWidth / 840);
  card.style.transform = `scale(${scale})`;
  box.style.height = `${592 * scale}px`;
}

function currentService() {
  return services.find(s => s.id === $('voucher-form').elements.service.value);
}

function readForm() {
  const f = $('voucher-form').elements;
  const s = currentService();
  return {
    code: f.code.value.trim(),
    security: f.security.value.trim(),
    service: s ? s.name : '',
    time: s ? s.prices[f.time.value]?.time || '' : '',
    price: Number(f.price.value) || 0,
    recipient: f.recipient.value.trim(),
    from: f.from.value.trim(),
    issued: f.issued.value,
    valid: f.valid.value,
  };
}

function render() {
  const v = readForm();
  $('v-service').textContent = v.service;
  $('v-time').textContent = v.time;
  $('v-price').textContent = v.price ? fmtPrice(v.price) : '';
  $('v-recipient-row').hidden = !v.recipient;
  $('v-recipient').textContent = v.recipient;
  $('v-from-row').hidden = !v.from;
  $('v-from').textContent = v.from;
  $('v-code').textContent = v.code;
  $('v-security').textContent = v.security;
  $('v-valid').textContent = plDate(v.valid);

  const qr = qrcode(0, 'M');
  qr.addData(`Twój Masażysta Gdynia | Voucher ${v.code} | Kod: ${v.security} | ${v.service} ${v.time} | Ważny do ${plDate(v.valid)}`);
  qr.make();
  $('v-qr').src = qr.createDataURL(4, 2);
}

async function downloadPdf() {
  const btn = $('download-pdf');
  const v = readForm();
  if (!v.code || !v.service) return;
  btn.disabled = true;
  btn.textContent = 'Tworzę PDF…';

  try {
    await document.fonts.ready;
    // Знімаємо копію в повному розмірі, без масштабування прев'ю.
    const card = $('voucher-card');
    const clone = card.cloneNode(true);
    clone.id = 'voucher-card-print';
    clone.style.transform = 'none';
    clone.style.borderRadius = '0';
    const holder = document.createElement('div');
    holder.style.cssText = 'position:fixed;left:-10000px;top:0;';
    holder.appendChild(clone);
    document.body.appendChild(holder);

    const canvas = await html2canvas(clone, { scale: 3, backgroundColor: null, useCORS: true });
    holder.remove();

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a5' });
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 148);
    pdf.setProperties({ title: `Voucher ${v.code}`, author: 'Twój Masażysta Gdynia' });
    pdf.save(`voucher_${v.code}.pdf`);

    saveToHistory(v);
  } catch (e) {
    console.error(e);
    alert('Nie udało się utworzyć PDF. Spróbuj ponownie.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Pobierz PDF';
  }
}

// --- Реєстр ---
function getHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch { return []; }
}

function saveToHistory(v) {
  const list = getHistory().filter(x => x.code !== v.code);
  list.unshift(v);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  renderHistory();
}

const COLUMNS = [
  ['issued', 'Data wystawienia'], ['code', 'Kod vouchera'], ['security', 'Kod zabezpieczający'],
  ['service', 'Usługa'], ['time', 'Czas'], ['price', 'Cena (zł)'], ['recipient', 'Dla'],
  ['from', 'Od'], ['valid', 'Ważny do'],
];

function renderHistory() {
  const list = getHistory();
  const body = $('history-body');
  $('history-empty').hidden = list.length > 0;
  $('history-table').hidden = list.length === 0;
  body.innerHTML = list.map(v => `<tr>${COLUMNS.map(([k]) => `<td>${String(v[k] ?? '').replace(/</g, '&lt;')}</td>`).join('')}</tr>`).join('');
}

async function copyRow() {
  const v = readForm();
  const row = COLUMNS.map(([k]) => v[k]).join('\t');
  try {
    await navigator.clipboard.writeText(row);
    flash($('copy-row'), 'Skopiowano');
  } catch {
    prompt('Skopiuj wiersz:', row);
  }
}

function exportCsv() {
  const list = getHistory();
  const esc = x => `"${String(x ?? '').replace(/"/g, '""')}"`;
  const csv = [COLUMNS.map(([, h]) => esc(h)).join(';'), ...list.map(v => COLUMNS.map(([k]) => esc(v[k])).join(';'))].join('\r\n');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `vouchery_${isoDate(new Date())}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function flash(el, text) {
  const old = el.textContent;
  el.textContent = text;
  setTimeout(() => { el.textContent = old; }, 1500);
}
