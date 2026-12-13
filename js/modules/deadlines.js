import { esc, uid, openModal, toast, confirmBox, isoDate, parseDate, daysBetween, fmtDate,
  personPicker, bindPicker } from '../ui.js';

const CATS = {
  auto:   { e: '🚗', n: 'Auto' },
  casa:   { e: '🏠', n: 'Casa' },
  doc:    { e: '🪪', n: 'Documenti' },
  salute: { e: '🏥', n: 'Salute' },
  scuola: { e: '🎒', n: 'Scuola' },
  soldi:  { e: '💶', n: 'Pagamenti' },
  altro:  { e: '📌', n: 'Altro' },
};
const REPEAT = { none: 'Una volta', monthly: 'Ogni mese', yearly: 'Ogni anno', biennial: 'Ogni 2 anni' };
const TEMPLATES = [
  ['Bollo auto', 'auto', 'yearly'], ['Assicurazione auto', 'auto', 'yearly'],
  ['Revisione auto', 'auto', 'biennial'], ['Tagliando auto', 'auto', 'yearly'],
  ['Manutenzione caldaia', 'casa', 'yearly'], ['TARI', 'casa', 'none'],
  ['Carta d\'identità', 'doc', 'none'], ['Passaporto', 'doc', 'none'],
  ['Abbonamento GTT Neda', 'soldi', 'yearly'], ['Vaccino Anna', 'salute', 'none'],
  ['Iscrizione scuola', 'scuola', 'yearly'],
];

function nextDate(iso, rep) {
  const months = { monthly: 1, yearly: 12, biennial: 24 }[rep];
  if (!months) return null;
  const d = parseDate(iso), day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return isoDate(d);
}
const stateOf = days => days < 0 ? 'late' : days <= 7 ? 'red' : days <= 30 ? 'yellow' : 'green';
function relText(days) {
  if (days < 0) return `scaduta da ${-days} g`;
  if (days === 0) return 'oggi!';
  if (days === 1) return 'domani';
  if (days < 60) return `tra ${days} g`;
  return `tra ${Math.round(days / 30)} mesi`;
}
const longDate = iso => fmtDate(parseDate(iso), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const shortDate = iso => fmtDate(parseDate(iso), { day: 'numeric', month: 'short', year: 'numeric' });

export default {
  title: 'Scadenze', icon: '⏰', span: 1,

  async mount({ head, body }, ctx) {
    let list = await ctx.store.get('deadlines', []);
    const save = async () => { await ctx.store.set('deadlines', list); render(); };

    head.innerHTML = `<span class="badge" hidden></span><button class="add-btn" aria-label="Nuova scadenza">＋</button>`;
    head.querySelector('.add-btn').onclick = () => form();

    function render() {
      const now = new Date();
      const items = list.filter(d => ctx.matches(d.person))
        .map(d => ({ ...d, days: daysBetween(now, parseDate(d.date)) }))
        .sort((a, b) => a.days - b.days);

      const urgent = items.filter(i => i.days <= 7).length;
      const badge = head.querySelector('.badge');
      badge.hidden = !urgent;
      badge.textContent = urgent;

      if (!items.length) {
        body.innerHTML = `<div class="empty"><div class="big">🗂️</div>Nessuna scadenza.<br>Aggiungete bollo, assicurazione, documenti…</div>`;
        return;
      }
      body.innerHTML = items.map(d => `
        <div class="dl" data-s="${stateOf(d.days)}" data-id="${d.id}">
          <div class="dl-ic">${CATS[d.cat]?.e || '📌'}</div>
          <div class="dl-main"><div class="dl-title">${esc(d.title)}</div>
            <div class="dl-date">${shortDate(d.date)}${d.repeat !== 'none' ? ' · 🔁' : ''}${d.person ? ' · ' + ctx.person(d.person).emoji : ''}</div></div>
          <div class="dl-rel">${relText(d.days)}</div>
        </div>`).join('');
      body.querySelectorAll('.dl').forEach(el => el.onclick = () => detail(list.find(x => x.id === el.dataset.id)));
    }

    // Avvisi per eventi "tutto il giorno": minuti prima della mezzanotte.
    // 900 = giorno prima alle 9:00 · 9540 = 7 giorni prima alle 9:00
    async function syncCreate(d) {
      if (!d.sync || !(await ctx.calendar.isConfigured())) return;
      try {
        d.eventId = await ctx.calendar.createEvent({
          person: 'scadenze', title: `${CATS[d.cat]?.e || '📌'} ${d.title}`,
          allDay: true, date: d.date, description: d.notes || '',
          reminders: [9540, 900], emailReminders: [9540],
        });
        ctx.refreshEvents();
      } catch (e) {
        toast('⚠️ Salvata solo sull\'iPad: ' + e.message);
      }
    }
    async function syncDelete(d) {
      if (d.eventId) { try { await ctx.calendar.deleteEvent('scadenze', d.eventId); } catch {} }
      d.eventId = null;
    }

    function detail(d) {
      const nx = nextDate(d.date, d.repeat);
      openModal(`${CATS[d.cat]?.e || '📌'} ${d.title}`, `
        <p class="muted">Scade <b>${longDate(d.date)}</b><br>${REPEAT[d.repeat]}${d.eventId ? ' · 📅 su Google Calendar' : ''}</p>
        ${d.notes ? `<p style="margin-top:10px">${esc(d.notes)}</p>` : ''}
        <div class="row end">
          <button class="btn danger" id="del">Elimina</button>
          <button class="btn ghost" id="edit">Modifica</button>
          <button class="btn primary" id="done">${nx ? `✓ Fatto · rinnova al ${shortDate(nx)}` : '✓ Fatto'}</button>
        </div>`,
      (m, close) => {
        m.querySelector('#done').onclick = async () => {
          close();
          await syncDelete(d);
          if (nx) { d.date = nx; await syncCreate(d); toast('🔁 Rinnovata'); }
          else { list = list.filter(x => x !== d); toast('✅ Completata'); }
          save();
        };
        m.querySelector('#edit').onclick = () => { close(); form(d); };
        m.querySelector('#del').onclick = async () => {
          close();
          if (await confirmBox(`Eliminare "${d.title}"?`)) {
            await syncDelete(d);
            list = list.filter(x => x !== d);
            save();
          }
        };
      });
    }

    function form(ex) {
      const d = ex || { cat: 'auto', repeat: 'yearly', date: isoDate(new Date()), person: '', sync: true, title: '', notes: '' };
      const cats = Object.entries(CATS).map(([id, c]) => ({ id, name: c.n, emoji: c.e, color: '#6C8CFF' }));
      const people = [{ id: '', name: 'Tutti', emoji: '🏡', color: '#2ED3A0' },
        ...ctx.people.filter(p => p.bar)];

      openModal(ex ? 'Modifica scadenza' : 'Nuova scadenza', `
        ${ex ? '' : `<div class="field"><span>Suggerimenti</span></div>
          <div class="chips" id="tpl">${TEMPLATES.map((t, i) =>
            `<button type="button" class="chip" data-i="${i}">${CATS[t[1]].e} ${t[0]}</button>`).join('')}</div>`}
        <label class="field"><span>Cosa scade</span><input id="t" value="${esc(d.title)}" autocomplete="off"></label>
        <div class="field"><span>Categoria</span></div>${personPicker(cats, d.cat, 'cat')}
        <div class="row2">
          <label class="field"><span>Data di scadenza</span><input id="dt" type="date" value="${d.date}"></label>
          <label class="field"><span>Si ripete</span><select id="rp">${Object.entries(REPEAT).map(([k, v]) =>
            `<option value="${k}" ${k === d.repeat ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        </div>
        <div class="field"><span>Riguarda</span></div>${personPicker(people, d.person || '', 'who')}
        <label class="field"><span>Note (facoltative)</span>
          <input id="nt" value="${esc(d.notes || '')}" placeholder="Es. targa, numero di polizza…"></label>
        <label class="check"><input type="checkbox" id="sy" ${d.sync !== false ? 'checked' : ''}>
          Aggiungi a Google Calendar con avvisi (7 giorni prima e il giorno prima)</label>
        <div class="row end"><button class="btn ghost" data-close>Annulla</button>
          <button class="btn primary" id="ok">Salva</button></div>`,
      (m, close) => {
        const cat = bindPicker(m, 'cat'), who = bindPicker(m, 'who');
        m.querySelector('#tpl')?.addEventListener('click', e => {
          const b = e.target.closest('.chip');
          if (!b) return;
          const [t, c, r] = TEMPLATES[b.dataset.i];
          m.querySelector('#t').value = t;
          m.querySelector('#rp').value = r;
          cat.set(c);
        });

        m.querySelector('#ok').onclick = async () => {
          const title = m.querySelector('#t').value.trim();
          const date = m.querySelector('#dt').value;
          if (!title || !date) return toast('Inserite nome e data');
          m.querySelector('#ok').disabled = true;

          const item = ex || { id: uid() };
          if (ex) await syncDelete(ex);
          Object.assign(item, {
            title, date, cat: cat.get(), repeat: m.querySelector('#rp').value,
            person: who.get(), notes: m.querySelector('#nt').value.trim(),
            sync: m.querySelector('#sy').checked,
          });
          if (item.sync) await syncCreate(item);
          if (!ex) list.push(item);
          close();
          save();
          toast('✅ Scadenza salvata');
        };
      });
    }

    ctx.on('filter', render);
    ctx.on('day', render);
    render();
  },
};//
//  deadlines.js
//  
//
//  Created by Enzo Lavolta on 13/12/2026.
//

