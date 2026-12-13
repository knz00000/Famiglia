import { openModal, toast, esc, isoDate, confirmBox } from './ui.js';

export async function openSettings(ctx) {
  const s = await ctx.store.get('settings', {});
  const persisted = await navigator.storage?.persisted?.();

  openModal('Impostazioni', `
    <section class="set-sec">
      <h4>📅 Google Calendar</h4>
      <label class="field"><span>Indirizzo dello script (finisce con /exec)</span>
        <input id="s-url" value="${esc(s.scriptUrl || '')}" placeholder="https://script.google.com/macros/s/…/exec"></label>
      <label class="field"><span>Codice segreto</span>
        <input id="s-secret" type="password" value="${esc(s.secret || '')}"></label>
      <div class="row"><button class="btn primary" id="s-save">Salva e prova</button><span id="s-res" class="muted"></span></div>
    </section>
    <section class="set-sec">
      <h4>💾 Backup</h4>
      <p class="muted small">I dati (scadenze, bacheca, stelline) vivono solo su questo iPad. Salvate un backup su iCloud Drive ogni tanto.</p>
      <div class="row" style="margin-top:10px">
        <button class="btn" id="s-exp">Esporta backup</button>
        <label class="btn ghost">Ripristina…<input type="file" id="s-imp" accept=".json,application/json" class="vh"></label>
      </div>
      <p class="muted small" id="s-last" style="margin-top:8px"></p>
    </section>
    <section class="set-sec">
      <h4>ℹ️ App</h4>
      <p class="muted small">Archivio protetto dalla pulizia automatica: ${persisted ? '✅ sì' : '⚠️ no (aprite l\'app dall\'icona sulla Home)'}</p>
      <div class="row" style="margin-top:10px"><button class="btn ghost" id="s-reload">Ricarica app</button></div>
    </section>`,
  async (m) => {
    const res = m.querySelector('#s-res');
    const showLast = async () => {
      const t = await ctx.store.get('lastBackup');
      m.querySelector('#s-last').textContent = t ? `Ultimo backup: ${new Date(t).toLocaleDateString('it-IT')}` : 'Nessun backup ancora.';
    };
    showLast();

    m.querySelector('#s-save').onclick = async () => {
      await ctx.store.set('settings', {
        ...s,
        scriptUrl: m.querySelector('#s-url').value.trim(),
        secret: m.querySelector('#s-secret').value.trim(),
      });
      res.textContent = 'Verifico…';
      try {
        await ctx.calendar.ping();
        res.textContent = '✅ Collegato!';
        ctx.refreshEvents();
      } catch (e) {
        res.textContent = '❌ ' + e.message;
      }
    };

    m.querySelector('#s-exp').onclick = async () => {
      const all = await ctx.store.exportAll();
      Object.keys(all).filter(k => k.startsWith('cache-')).forEach(k => delete all[k]);
      const name = `casa-backup-${isoDate(new Date())}.json`;
      const file = new File([JSON.stringify({ app: 'casa', version: 1, at: new Date().toISOString(), data: all })],
        name, { type: 'application/json' });
      try {
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: name }); // → "Salva su File" → iCloud Drive
        } else {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(file);
          a.download = name;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        }
        await ctx.store.set('lastBackup', Date.now());
        showLast();
        toast('💾 Backup pronto');
      } catch (e) {
        if (e.name !== 'AbortError') toast('❌ ' + e.message);
      }
    };

    m.querySelector('#s-imp').onchange = async e => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        const j = JSON.parse(await f.text());
        if (j.app !== 'casa' || !j.data) throw new Error('File di backup non valido');
        const when = new Date(j.at).toLocaleDateString('it-IT');
        if (!(await confirmBox(`Sostituire tutti i dati attuali con il backup del ${when}?`))) return;
        await ctx.store.importAll(j.data);
        location.reload();
      } catch (err) {
        toast('❌ ' + err.message);
      }
    };

    m.querySelector('#s-reload').onclick = () => location.reload();
  });
}//
//  settings.js
//  
//
//  Created by Enzo Lavolta on 13/12/2026.
//

