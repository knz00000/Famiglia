import { esc, fmtTime, fmtDate, startOfDay, addDays, relMinutes, openModal, confirmBox, toast,
  isoDate, personPicker, bindPicker } from '../ui.js';

export function newEventForm(ctx, presetDate) {
  const people = ctx.people.filter(p => !p.system);
  const d = presetDate || new Date();
  const nextHour = new Date(); nextHour.setHours(nextHour.getHours() + 1, 0, 0, 0);

  openModal('Nuovo impegno', `
    <div class="field"><span>Per chi?</span></div>
    ${personPicker(people, ctx.filter !== 'all' ? ctx.filter : 'famiglia')}
    <label class="field"><span>Cosa</span><input id="f-title" placeholder="Es. Dentista Anna" autocomplete="off"></label>
    <div class="row2">
      <label class="field"><span>Giorno</span><input id="f-date" type="date" value="${isoDate(d)}"></label>
      <label class="field"><span>Ora</span><input id="f-time" type="time" value="${fmtTime(nextHour)}"></label>
      <label class="field"><span>Durata</span><select id="f-dur">
        <option value="30">30 min</option><option value="60" selected>1 ora</option>
        <option value="90">1 h 30</option><option value="120">2 ore</option><option value="180">3 ore</option>
        <option value="allday">Tutto il giorno</option></select></label>
    </div>
    <label class="field"><span>Dove (facoltativo)</span><input id="f-loc" autocomplete="off"></label>
    <label class="field"><span>Avviso</span><select id="f-rem">
      <option value="">Nessuno</option><option value="30">30 min prima</option>
      <option value="60" selected>1 ora prima</option><option value="1440">Il giorno prima</option></select></label>
    <div class="row end"><button class="btn ghost" data-close>Annulla</button>
      <button class="btn primary" id="f-ok">Salva su Google Calendar</button></div>`,
  (m, close) => {
    const who = bindPicker(m, 'person');
    m.querySelector('#f-ok').onclick = async () => {
      const titleEl = m.querySelector('#f-title');
      const title = titleEl.value.trim();
      if (!title) return titleEl.focus();
      const date = m.querySelector('#f-date').value;
      const time = m.querySelector('#f-time').value || '09:00';
      const dur = m.querySelector('#f-dur').value;
      const rem = m.querySelector('#f-rem').value;
      const payload = { person: who.get(), title, location: m.querySelector('#f-loc').value.trim() };

      if (dur === 'allday') {
        payload.allDay = true;
        payload.date = date;
        payload.reminders = rem ? [rem === '1440' ? 900 : +rem] : []; // "giorno prima" = alle 9:00
      } else {
        const start = new Date(`${date}T${time}`);
        payload.start = start.toISOString();
        payload.end = new Date(start.getTime() + dur * 6e4).toISOString();
        payload.reminders = rem ? [+rem] : [];
      }

      const btn = m.querySelector('#f-ok');
      btn.disabled = true; btn.textContent = 'Salvo…';
      try {
        await ctx.calendar.createEvent(payload);
        close();
        toast('✅ Impegno salvato');
        ctx.refreshEvents();
      } catch (e) {
        btn.disabled = false; btn.textContent = 'Riprova';
        toast('❌ ' + e.message);
      }
    };
  });
}

function eventDetail(ctx, e) {
  const p = ctx.person(e.person);
  const when = e.allDay ? fmtDate(e.start) : `${fmtDate(e.start)} · ${fmtTime(e.start)}–${fmtTime(e.end)}`;
  openModal(e.title, `
    <p><span class="chip on" style="--c:${p.color}">${p.emoji} ${esc(p.name)}</span></p>
    <p class="muted" style="margin-top:14px">🕒 ${when}</p>
    ${e.location ? `<p class="muted" style="margin-top:6px">📍 ${esc(e.location)}</p>` : ''}
    <div class="row end">
      ${e.recurring ? '<span class="muted small">Evento ricorrente: si modifica da Google Calendar</span>'
                    : '<button class="btn danger" id="del">Elimina</button>'}
      <button class="btn ghost" data-close>Chiudi</button>
    </div>`,
  (m, close) => {
    m.querySelector('#del')?.addEventListener('click', async () => {
      close();
      if (!(await confirmBox(`Eliminare "${e.title}" da Google Calendar?`))) return;
      try {
        await ctx.calendar.deleteEvent(e.person, e.id);
        toast('🗑️ Eliminato');
        ctx.refreshEvents();
      } catch (err) {
        toast('❌ ' + err.message);
      }
    });
  });
}

export default {
  title: 'Oggi', icon: '📅', span: 1,

  mount({ head, body }, ctx) {
    head.innerHTML = `<button class="add-btn" aria-label="Nuovo impegno">＋</button>`;
    head.querySelector('button').onclick = () =>
      ctx.calendarStatus === 'off' ? ctx.openSettings() : newEventForm(ctx);

    const render = () => {
      if (ctx.calendarStatus === 'loading') {
        body.innerHTML = `<div class="empty"><div class="big">⏳</div>Carico gli impegni…</div>`;
        return;
      }
      if (ctx.calendarStatus === 'off') {
        body.innerHTML = `<div class="empty"><div class="big">🔗</div>Collegate Google Calendar
          <button class="btn small" id="go">Apri impostazioni</button></div>`;
        body.querySelector('#go').onclick = () => ctx.openSettings();
        return;
      }

      const now = new Date(), t0 = startOfDay(now), t1 = addDays(t0, 1), t2 = addDays(t0, 2);
      const evs = ctx.events.filter(e => ctx.matches(e.person));
      const todayEv = evs.filter(e => e.end > now && e.start < t1);
      const tomorrowEv = evs.filter(e => e.start >= t1 && e.start < t2);
      const next = todayEv.find(e => !e.allDay && e.start > now);
      const shown = [...todayEv, ...tomorrowEv];

      const list = (label, arr) => {
        if (!arr.length) return `<h4 class="sub">${label}</h4>
          <p class="muted pad">${label === 'Oggi' ? 'Nessun altro impegno 🎈' : 'Niente in programma'}</p>`;
        return `<h4 class="sub">${label}</h4><ul class="evlist">${arr.map(e => {
          const p = ctx.person(e.person);
          const live = !e.allDay && e.start <= now && e.end > now;
          const tag = live ? '<span class="tag live">in corso</span>'
                    : e === next ? `<span class="tag">${relMinutes(Math.round((e.start - now) / 6e4))}</span>` : '';
          return `<li class="ev ${e === next ? 'next' : ''}" style="--c:${p.color}" data-i="${shown.indexOf(e)}">
            <span class="ev-time">${e.allDay ? 'Tutto il giorno' : fmtTime(e.start)}</span>
            <span class="ev-title">${esc(e.title)}</span><span>${p.emoji}</span>${tag}</li>`;
        }).join('')}</ul>`;
      };

      body.innerHTML = list('Oggi', todayEv) + list('Domani', tomorrowEv) +
        (ctx.calendarStatus === 'offline' ? '<p class="muted small">⚠️ Senza rete: mostro gli ultimi dati salvati</p>' : '');
      body.querySelectorAll('.ev').forEach(li => li.onclick = () => eventDetail(ctx, shown[li.dataset.i]));
    };

    ctx.on('events', render);
    ctx.on('filter', render);
    ctx.on('tick', render);
    render();
  },
};//
//  today.js
//  
//
//  Created by Enzo Lavolta on 13/12/2026.
//

