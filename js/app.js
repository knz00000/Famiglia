import { PEOPLE, MODULES, NIGHT } from './config.js';
import * as store from './store.js';
import * as calendar from './calendar.js';
import { $, startOfDay, addDays, fmtTime, fmtDate, toast } from './ui.js';
import { openSettings } from './settings.js';
import header from './modules/header.js';
import today from './modules/today.js';
import week from './modules/week.js';
import deadlines from './modules/deadlines.js';
import board from './modules/board.js';
import routine from './modules/routine.js';

// Registro dei moduli: per aggiungerne uno nuovo, importalo qui e aggiungilo a MODULES in config.js
const REGISTRY = { today, week, deadlines, board, routine };

const bus = new EventTarget();
const ctx = {
  store, calendar, people: PEOPLE,
  filter: 'all',
  events: [],
  calendarStatus: 'loading', // loading | off | ok | offline
  person: id => PEOPLE.find(p => p.id === id) || PEOPLE.find(p => p.id === 'famiglia'),
  matches: id => ctx.filter === 'all' || !id || id === ctx.filter || id === 'famiglia' || id === 'scadenze',
  emit: (name, detail) => bus.dispatchEvent(new CustomEvent(name, { detail })),
  on: (name, fn) => bus.addEventListener(name, e => fn(e.detail)),
  refreshEvents: () => loadEvents(),
  openSettings: () => openSettings(ctx),
};

/* ---- Barra delle persone ---- */
let resetTimer;
function setFilter(id) {
  ctx.filter = id;
  renderPeople();
  ctx.emit('filter');
  clearTimeout(resetTimer);
  if (id !== 'all') resetTimer = setTimeout(() => setFilter('all'), 3 * 60e3);
}

function renderPeople() {
  const items = [{ id: 'all', name: 'Tutti', emoji: '✨', color: '#ffffff' }, ...PEOPLE.filter(p => p.bar)];
  $('#people').innerHTML = items.map(p =>
    `<button class="person ${ctx.filter === p.id ? 'on' : ''}" data-id="${p.id}" style="--c:${p.color}">
       <span class="avatar">${p.emoji}</span>${p.name}</button>`).join('');
}
$('#people').addEventListener('click', e => {
  const b = e.target.closest('.person');
  if (b) setFilter(b.dataset.id);
});

/* ---- Moduli ---- */
function mountModules() {
  const grid = $('#grid');
  MODULES.forEach((id, i) => {
    const mod = REGISTRY[id];
    if (!mod) return console.warn('Modulo sconosciuto:', id);
    const card = document.createElement('section');
    card.className = `card span-${mod.span || 1} mod-${id}`;
    card.style.animationDelay = `${i * 70}ms`;
    card.innerHTML = `<div class="card-head"><h3 class="card-title">${mod.icon} ${mod.title}</h3>
      <div class="card-actions"></div></div><div class="card-body"></div>`;
    grid.append(card);
    mod.mount({ card, head: card.querySelector('.card-actions'), body: card.querySelector('.card-body') }, ctx);
  });
}

/* ---- Google Calendar ---- */
async function loadEvents() {
  if (!(await calendar.isConfigured())) {
    ctx.calendarStatus = 'off';
    ctx.emit('events');
    return;
  }
  const from = startOfDay(new Date());
  try {
    ctx.events = await calendar.getEvents(from, addDays(from, 8));
    ctx.calendarStatus = 'ok';
  } catch (e) {
    console.warn(e);
    ctx.events = await calendar.getCached();
    ctx.calendarStatus = 'offline';
  }
  ctx.emit('events');
}

/* ---- Notte e fasi del giorno ---- */
let awakeUntil = 0;
function checkNight() {
  const now = new Date(), h = now.getHours();
  const isNight = h >= NIGHT.start || h < NIGHT.end;
  const n = $('#night');
  if (isNight && Date.now() > awakeUntil) {
    n.hidden = false;
    n.innerHTML = `<div class="night-clock">${fmtTime(now)}</div><div class="night-date">${fmtDate(now)}</div>`;
  } else {
    n.hidden = true;
  }
  document.body.dataset.phase = h < 7 ? 'night' : h < 11 ? 'morning' : h < 17 ? 'day' : h < 21 ? 'evening' : 'night';
}
$('#night').addEventListener('click', () => { awakeUntil = Date.now() + 5 * 60e3; checkNight(); });

/* ---- Avvio ---- */
async function init() {
  navigator.storage?.persist?.();
  header.mount($('#header'), ctx);
  renderPeople();
  mountModules();
  checkNight();

  setInterval(checkNight, 15e3);
  let lastDay = new Date().toDateString();
  setInterval(() => {
    ctx.emit('tick');
    const d = new Date().toDateString();
    if (d !== lastDay) { lastDay = d; ctx.emit('day'); loadEvents(); }
  }, 60e3);

  await loadEvents();
  setInterval(loadEvents, 5 * 60e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loadEvents(); });

  const lastBackup = await store.get('lastBackup');
  if (!lastBackup || Date.now() - lastBackup > 30 * 864e5) {
    setTimeout(() => toast('💾 Ricordatevi di fare un backup (⚙️)'), 5000);
  }

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
}

init();//
//  app.js
//  
//
//  Created by Enzo Lavolta on 13/12/2026.
//

