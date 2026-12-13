export const $ = (s, r = document) => r.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---- Date ---- */
export const startOfDay = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const isoDate = d =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const fmtTime = d => d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
export const fmtDate = (d, opt = { weekday: 'long', day: 'numeric', month: 'long' }) => d.toLocaleDateString('it-IT', opt);
export const daysBetween = (a, b) => Math.round((startOfDay(b) - startOfDay(a)) / 864e5);
export function relMinutes(min) {
  if (min < 60) return `tra ${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return `tra ${h} h${m ? ' ' + m + ' min' : ''}`;
}

/* ---- Finestre ---- */
export function openModal(title, html, onMount) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `<div class="modal">
      <div class="modal-head"><h2>${esc(title)}</h2><button class="icon-btn" data-close>✕</button></div>
      <div class="modal-body">${html}</div>
    </div>`;
  $('#modal-root').append(wrap);
  const close = () => { wrap.classList.add('out'); setTimeout(() => wrap.remove(), 200); };
  wrap.addEventListener('click', e => {
    if (e.target === wrap || e.target.closest('[data-close]')) close();
  });
  onMount?.(wrap.querySelector('.modal'), close);
  return close;
}

export function confirmBox(msg) {
  return new Promise(res => {
    openModal('Sei sicuro?', `<p class="muted">${esc(msg)}</p>
      <div class="row end"><button class="btn ghost" data-close>Annulla</button>
      <button class="btn danger" id="ok">Conferma</button></div>`,
      (m, close) => {
        m.querySelector('#ok').onclick = () => { close(); res(true); };
        m.parentElement.addEventListener('click', e => {
          if (e.target === m.parentElement || e.target.closest('[data-close]')) res(false);
        });
      });
  });
}

export function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), 2800);
}

/* ---- Selettore a "chip" ---- */
export function personPicker(items, selected, name = 'person') {
  return `<div class="chips" data-picker="${name}">${items.map(p =>
    `<button type="button" class="chip ${p.id === selected ? 'on' : ''}" data-val="${p.id}" style="--c:${p.color}">
      ${p.emoji} ${esc(p.name)}</button>`).join('')}</div>`;
}

export function bindPicker(root, name) {
  const box = root.querySelector(`[data-picker="${name}"]`);
  const set = v => box.querySelectorAll('.chip').forEach(b => b.classList.toggle('on', b.dataset.val === v));
  box.addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) set(b.dataset.val); });
  return { get: () => box.querySelector('.chip.on')?.dataset.val ?? '', set };
}

/* ---- Voce e festa (per Anna) ---- */
export function say(text) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'it-IT'; u.rate = 0.95; u.pitch = 1.15;
  speechSynthesis.speak(u);
}

export function confetti(colors = ['#FF6F61', '#3B9BFF', '#A66CFF', '#FFC93C', '#2ED3A0']) {
  for (let i = 0; i < 90; i++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = colors[i % colors.length];
    c.style.animationDuration = 2 + Math.random() * 2 + 's';
    c.style.animationDelay = Math.random() * 0.5 + 's';
    document.body.append(c);
    setTimeout(() => c.remove(), 5000);
  }
}//
//  ui.js
//  
//
//  Created by Enzo Lavolta on 13/12/2026.
//

