import { esc, uid, openModal, toast, confirmBox, personPicker, bindPicker } from '../ui.js';

const QUICK = ['Torno tardi ⏰', 'Ho fatto la spesa 🛒', 'Chiamatemi 📞', 'Cena alle 20 🍝', 'Vi voglio bene ❤️'];

function ago(t) {
  const m = Math.round((Date.now() - t) / 6e4);
  if (m < 1) return 'ora';
  if (m < 60) return `${m} min fa`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h fa`;
  return `${Math.round(h / 24)} g fa`;
}

export default {
  title: 'Bacheca', icon: '📌', span: 1,

  async mount({ head, body }, ctx) {
    let notes = await ctx.store.get('notes', []);
    const save = async () => { await ctx.store.set('notes', notes); render(); };

    head.innerHTML = `<button class="add-btn" aria-label="Nuovo messaggio">＋</button>`;
    head.querySelector('button').onclick = () => form();

    function render() {
      const list = notes.filter(n => ctx.matches(n.author)).sort((a, b) => b.at - a.at);
      if (!list.length) {
        body.innerHTML = `<div class="empty"><div class="big">📝</div>Nessun messaggio.<br>Lasciate un post-it alla famiglia!</div>`;
        return;
      }
      body.innerHTML = `<div class="notes">${list.map((n, i) => {
        const p = ctx.person(n.author);
        const rot = (i % 2 ? 1 : -1) * (0.8 + (i % 3) * 0.6);
        return `<div class="note" data-id="${n.id}" style="--c:${p.color};--rot:${rot}deg">
          <p>${esc(n.text)}</p>
          <div class="note-foot"><b>${p.emoji} ${esc(p.name)}</b><span>${ago(n.at)}</span></div></div>`;
      }).join('')}</div>`;
      body.querySelectorAll('.note').forEach(el => el.onclick = async () => {
        if (await confirmBox('Togliere questo post-it?')) {
          notes = notes.filter(n => n.id !== el.dataset.id);
          save();
        }
      });
    }

    function form() {
      const people = ctx.people.filter(p => p.bar);
      openModal('Nuovo post-it', `
        <div class="field"><span>Chi scrive?</span></div>
        ${personPicker(people, ctx.filter !== 'all' ? ctx.filter : people[0].id)}
        <label class="field"><span>Messaggio</span><textarea id="tx" rows="3" maxlength="160"></textarea></label>
        <div class="chips" id="quick">${QUICK.map(q => `<button type="button" class="chip">${q}</button>`).join('')}</div>
        <div class="row end"><button class="btn ghost" data-close>Annulla</button>
          <button class="btn primary" id="ok">Attacca</button></div>`,
      (m, close) => {
        const who = bindPicker(m, 'person');
        const tx = m.querySelector('#tx');
        m.querySelector('#quick').onclick = e => {
          const b = e.target.closest('.chip');
          if (b) tx.value = b.textContent;
        };
        m.querySelector('#ok').onclick = () => {
          const text = tx.value.trim();
          if (!text) return tx.focus();
          notes.push({ id: uid(), author: who.get(), text, at: Date.now() });
          close();
          save();
          toast('📌 Attaccato!');
        };
      });
    }

    ctx.on('filter', render);
    ctx.on('tick', render);
    render();
  },
};//
//  board.js
//  
//
//  Created by Enzo Lavolta on 13/12/2026.
//

