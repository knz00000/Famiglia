import { isoDate, say, confetti, openModal } from '../ui.js';

const ROUTINES = {
  mattina: { icon: '☀️', steps: [
    ['denti', '🪥', 'Lavare i denti'], ['vestiti', '👕', 'Vestirsi'], ['colazione', '🥣', 'Fare colazione'],
    ['capelli', '🎀', 'Pettinarsi'], ['scarpe', '👟', 'Mettere le scarpe'], ['zaino', '🎒', 'Prendere lo zainetto'],
  ]},
  sera: { icon: '🌙', steps: [
    ['giochi', '🧸', 'Mettere a posto i giochi'], ['bagno', '🛁', 'Fare il bagnetto'], ['pigiama', '👚', 'Mettere il pigiama'],
    ['denti', '🪥', 'Lavare i denti'], ['storia', '📖', 'Leggere la storia'], ['nanna', '😴', 'A nanna!'],
  ]},
};
const autoRoutine = () => new Date().getHours() < 14 ? 'mattina' : 'sera';

export default {
  title: 'Routine di Anna', icon: '🌻', span: 1,

  async mount({ head, body }, ctx) {
    const load = async () => {
      const s = await ctx.store.get('routine-today', null);
      const today = isoDate(new Date());
      return s && s.date === today ? s : { date: today, mattina: [], sera: [], rewarded: {} };
    };
    let st = await load();
    let stars = await ctx.store.get('anna-stars', 0);
    let current = autoRoutine(), lastAuto = current;

    function renderHead() {
      head.innerHTML = `<div class="r-tabs">${Object.entries(ROUTINES).map(([k, r]) =>
        `<button class="r-tab ${k === current ? 'on' : ''}" data-k="${k}">${r.icon}</button>`).join('')}</div>
        <button class="stars">⭐ ${stars}</button>`;
      head.querySelectorAll('.r-tab').forEach(b => b.onclick = () => { current = b.dataset.k; renderHead(); render(); });
      head.querySelector('.stars').onclick = starsModal;
    }

    function render() {
      const r = ROUTINES[current], done = st[current];
      body.innerHTML = `<div class="r-wrap">
        <div class="r-grid">${r.steps.map(([id, e, label]) =>
          `<button class="r-step ${done.includes(id) ? 'done' : ''}" data-id="${id}" aria-label="${label}">${e}</button>`).join('')}</div>
        <div class="r-progress"><i style="width:${done.length / r.steps.length * 100}%"></i></div></div>`;
      body.querySelectorAll('.r-step').forEach(b => b.onclick = () => toggle(b.dataset.id));
    }

    function toggle(id) {
      const r = ROUTINES[current];
      const step = r.steps.find(s => s[0] === id);
      if (st[current].includes(id)) {
        st[current] = st[current].filter(x => x !== id);
      } else {
        st[current].push(id);
        const complete = st[current].length === r.steps.length;
        if (complete && !st.rewarded[current]) {
          st.rewarded[current] = true;
          stars++;
          ctx.store.set('anna-stars', stars);
          setTimeout(() => { confetti(); say('Bravissima Anna! Hai vinto una stellina!'); }, 350);
          renderHead();
        } else {
          say(step[2]);
        }
      }
      ctx.store.set('routine-today', st);
      render();
    }

    function starsModal() {
      openModal('Le stelline di Anna', `
        <div class="stars-big">⭐ ${stars}</div>
        <p class="muted" style="text-align:center">Una stellina per ogni routine completata.<br>Il premio lo decidete voi! 🎁</p>
        <div class="row end"><button class="btn ghost" id="minus">−1</button>
          <button class="btn danger" id="zero">Azzera</button><button class="btn" data-close>Chiudi</button></div>`,
      (m, close) => {
        const update = v => { stars = v; ctx.store.set('anna-stars', stars); close(); renderHead(); };
        m.querySelector('#minus').onclick = () => update(Math.max(0, stars - 1));
        m.querySelector('#zero').onclick = () => update(0);
      });
    }

    ctx.on('tick', () => {
      const a = autoRoutine();
      if (a !== lastAuto) { lastAuto = current = a; renderHead(); render(); }
    });
    ctx.on('day', async () => { st = await load(); current = lastAuto = autoRoutine(); renderHead(); render(); });

    renderHead();
    render();
  },
};//
//  routine.js
//  
//
//  Created by Enzo Lavolta on 13/12/2026.
//

