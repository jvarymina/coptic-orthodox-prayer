// اختيار اليوم المشترك بين القطمارس والسنكسار، مع التغيير التلقائي بعد منتصف الليل
import { $ } from '../core/ui.js';

const DAY = 86400000;
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dayPicker = (date, caption) => `<div class="box"><input type="date" id="day" value="${iso(date)}">
  <div class="actions" style="justify-content:space-between"><button class="btn alt" id="prev">→ السابق</button>
  <button class="btn" id="now">اليوم</button><button class="btn alt" id="next">التالي ←</button></div><div class="center">${caption}</div></div>`;
dayPicker.date = chosen => /^\d{4}-\d\d-\d\d$/.test(chosen || '') ? new Date(chosen + 'T12:00') : new Date();

let timer;
export function bindDayPicker(route, date, chosen) {
  clearTimeout(timer);
  const go = d => location.hash = `#/${route}` + (iso(d) === iso(new Date()) ? '' : '/' + iso(d));
  $('#day').onchange = e => e.target.value && go(new Date(e.target.value + 'T12:00'));
  $('#prev').onclick = () => go(new Date(date.getTime() - DAY));
  $('#next').onclick = () => go(new Date(date.getTime() + DAY));
  $('#now').onclick = () => go(new Date());
  if (chosen) return;
  const opened = iso(new Date());
  const check = () => {
    if (location.hash.replace(/\/$/, '') !== '#/' + route) return;
    if (iso(new Date()) !== opened) return dispatchEvent(new Event('rerender'));
    timer = setTimeout(check, 30000);
  };
  timer = setTimeout(check, 30000);
}
