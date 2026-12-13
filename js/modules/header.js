import { CITY } from '../config.js';
import { fmtTime, fmtDate } from '../ui.js';

function wmo(c, isDay = 1) {
  if (c === 0) return [isDay ? '☀️' : '🌙', 'Sereno'];
  if (c <= 2) return [isDay ? '🌤️' : '🌙', 'Poco nuvoloso'];
  if (c === 3) return ['☁️', 'Nuvoloso'];
  if (c <= 48) return ['🌫️', 'Nebbia'];
  if (c <= 57) return ['🌦️', 'Pioviggine'];
  if (c <= 67) return ['🌧️', 'Pioggia'];
  if (c <= 77) return ['❄️', 'Neve'];
  if (c <= 82) return ['🌧️', 'Rovesci'];
  if (c <= 86) return ['🌨️', 'Neve'];
  return ['⛈️', 'Temporale'];
}

const greeting = h => h < 5 ? 'Buonanotte' : h < 12 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera';

function renderWeather(box, w) {
  const [ic, label] = wmo(w.current.weather_code, w.current.is_day);
  const d = w.daily;
  const tip =
    d.precipitation_probability_max[0] >= 50 ? '☂️ Serve l\'ombrello' :
    d.temperature_2m_min[0] <= 2 ? '🧣 Fa freddo: sciarpa e guanti' :
    d.temperature_2m_max[0] >= 30 ? '💧 Fa caldo: bevete tanto' : '';
  const days = [1, 2, 3].map(i => {
    const [e] = wmo(d.weather_code[i]);
    const name = new Date(d.time[i] + 'T12:00').toLocaleDateString('it-IT', { weekday: 'short' });
    return `<div class="wd"><span>${name}</span><b>${e}</b>
      <span>${Math.round(d.temperature_2m_max[i])}° / ${Math.round(d.temperature_2m_min[i])}°</span></div>`;
  }).join('');
  box.innerHTML = `
    <div class="w-now"><span class="w-ic">${ic}</span>
      <div><div class="w-temp">${Math.round(w.current.temperature_2m)}°</div>
      <div class="w-label">${label} · ${CITY.name}</div>
      ${tip ? `<div class="w-tip">${tip}</div>` : ''}</div></div>
    <div class="w-days">${days}</div>`;
}

export default {
  mount(el, ctx) {
    el.className = 'header';
    el.innerHTML = `
      <div class="h-left">
        <div class="clock"></div>
        <div><div class="greet"></div><div class="date"></div></div>
      </div>
      <div class="h-right">
        <div class="weather"></div>
        <button class="icon-btn status" aria-label="Impostazioni">⚙️</button>
      </div>`;

    const tick = () => {
      const n = new Date();
      el.querySelector('.clock').textContent = fmtTime(n);
      el.querySelector('.greet').textContent = `${greeting(n.getHours())}, famiglia!`;
      el.querySelector('.date').textContent = fmtDate(n);
    };
    tick();
    setInterval(tick, 10e3);

    const status = el.querySelector('.status');
    status.onclick = () => ctx.openSettings();
    ctx.on('events', () => { status.dataset.state = ctx.calendarStatus; });

    const loadWeather = async () => {
      let w;
      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${CITY.lat}&longitude=${CITY.lon}` +
          `&current=temperature_2m,weather_code,is_day` +
          `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
          `&timezone=Europe%2FRome&forecast_days=4`;
        w = await (await fetch(url)).json();
        if (!w.current) throw new Error('meteo non valido');
        ctx.store.set('cache-weather', w);
      } catch {
        w = await ctx.store.get('cache-weather');
      }
      if (w) renderWeather(el.querySelector('.weather'), w);
    };
    loadWeather();
    setInterval(loadWeather, 30 * 60e3);
  },
};//
//  header.js
//  
//
//  Created by Enzo Lavolta on 13/12/2026.
//

