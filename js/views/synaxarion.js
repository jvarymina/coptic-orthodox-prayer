// سنكسار اليوم حسب التاريخ القبطي؛ الملفات ثابتة في data/synaxarion
import { $, esc } from '../core/ui.js';
import { coptic, MONTHS } from '../core/dates.js';
import { prefs, savePrefs } from '../core/prefs.js';
import { dayPicker, bindDayPicker } from './daypicker.js';

export async function synaxarion(chosen) {
  const date = dayPicker.date(chosen), c = coptic(date);
  let lines = [], failed = false;
  try {
    const res = await fetch(`data/synaxarion/${String(c.month + 1).padStart(2, '0')}.json`);
    if (!res.ok) throw new Error(res.status);
    lines = (await res.json())[c.day] || [];
  } catch { failed = true; }

  // كل سيرة تبدأ بسطر مرقم بعد قائمة التذكارات
  const titles = [], stories = [];
  let listing = true, last = 0;
  for (const line of lines.slice(1)) {
    const n = Number(/^(\d+)\s*[–\-]/.exec(line)?.[1] || 0);
    if (listing && n > last) { titles.push(line); last = n; continue; }
    listing = false;
    if (n || !stories.length) stories.push([]);
    stories[stories.length - 1].push(line);
  }
  $('#app').innerHTML = `<h1>السنكسار</h1>
    ${dayPicker(date, `<b style="color:var(--accent)">${c.day} ${MONTHS[c.month]} ${c.year} للشهداء</b>`)}
    ${failed ? '<div class="box center">تعذر تحميل السنكسار. تأكد من الاتصال.</div>' : !lines.length ? '<div class="box center">لا يوجد سنكسار لهذا اليوم في الملف.</div>' : ''}
    ${lines.length ? `<div class="actions"><button class="btn alt" id="minus" dir="ltr">A-</button><button class="btn alt" id="plus" dir="ltr">A+</button></div>
      <section class="part"><h2>${esc(lines[0])}</h2>${titles.map(x => `<p>${esc(x)}</p>`).join('')}</section>` : ''}
    ${stories.map(s => `<section class="part">${s.map(x => `<p>${esc(x)}</p>`).join('')}</section>`).join('')}`;
  bindDayPicker('synaxarion', date, chosen);
  const size = d => savePrefs({ size: Math.min(34, Math.max(15, prefs.size + d)) });
  if ($('#plus')) { $('#plus').onclick = () => size(2); $('#minus').onclick = () => size(-2); }
}
