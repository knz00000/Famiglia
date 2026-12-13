import * as store from './store.js';

const settings = () => store.get('settings', {});

export async function isConfigured() {
  const s = await settings();
  return !!(s.scriptUrl && s.secret);
}

async function call(action, payload = {}) {
  const s = await settings();
  if (!s.scriptUrl || !s.secret) throw new Error('Google Calendar non collegato');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    // text/plain evita i blocchi CORS con Google Apps Script
    const res = await fetch(s.scriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ secret: s.secret, action, ...payload }),
      signal: ctrl.signal,
    });
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); }
    catch { throw new Error('Risposta non valida: lo script è pubblicato con accesso "Chiunque"?'); }
    if (!data.ok) throw new Error(data.error || 'Errore sconosciuto');
    return data;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Tempo scaduto: la rete è lenta?');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

const revive = e => ({ ...e, start: new Date(e.start), end: new Date(e.end) });

export const ping = () => call('ping');

export async function getEvents(from, to) {
  const d = await call('list', { from: from.toISOString(), to: to.toISOString() });
  await store.set('cache-events', d.events);
  return d.events.map(revive);
}

export async function getCached() {
  return (await store.get('cache-events', [])).map(revive);
}

export async function createEvent(ev) {
  return (await call('create', ev)).id;
}

export const deleteEvent = (person, id) => call('delete', { person, id });//
//  calendar.js
//  
//
//  Created by Enzo Lavolta on 13/12/2026.
//

