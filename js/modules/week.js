import { esc, fmtTime, startOfDay, addDays, isoDate, parseDate } from '../ui.js';
import { newEventForm } from './today.js';

export default {
  title: 'Settimana', icon: '🗓️', span: 2,

  mount({ body }, ctx) {
    const render = () => {
      const t0 = startOfDay(new Date());
      const days = [...Array(7)].map((_, i) => addDays(t0, i));
      body.innerHTML = `<div class="week">${days.map((d, i) => {
        const dEnd = addDays(d, 1);
        const evs = ctx.events.filter(e => ctx.matches(e.person) && e.start < dEnd && e.end > d);
        const weekend = d.getDay() === 0 || d.getDay() === 6;
        return `<div class="wday ${i === 0 ? 'today' : ''} ${weekend ? 'weekend' : ''}" data-d="${isoDate(d)}">
          <div class="wday-h"><span>${d.toLocaleDateString('it-IT', { weekday: 'short' })}</span><b>${d.getDate()}</b></div>
          ${evs.slice(0, 5).map(e => {
            const p = ctx.person(e.person);
            return `<div class="wev" style="--c:${p.color}">${e.allDay ? '' : `<i>${fmtTime(e.start)}</i>`}${esc(e.title)}</div>`;
          }).join('')}
          ${evs.length > 5 ? `<div class="more">+${evs.length - 5} altri</div>` : ''}
        </div>`;
      }).join('')}</div>`;

      body.querySelectorAll('.wday').forEach(el => el.onclick = () =>
        ctx.calendarStatus === 'off' ? ctx.openSettings() : newEventForm(ctx, parseDate(el.dataset.d)));
    };

    ctx.on('events', render);
    ctx.on('filter', render);
    ctx.on('day', render);
    render();
  },
};//
//  week.js
//  
//
//  Created by Enzo Lavolta on 13/12/2026.
//

