// قراءات القطمارس حسب التاريخ؛ الملفات ثابتة في data/katameros
import { $, esc } from '../core/ui.js';
import { coptic, MONTHS } from '../core/dates.js';
import { prefs, savePrefs } from '../core/prefs.js';
import { paragraphs } from './pages.js';

const DAY = 86400000;
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const pad = n => String(n).padStart(2, '0');
const serial = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY;
// عيد القيامة حسب الحساب الشرقي (صالح من 1900 إلى 2099)
export function pascha(y) {
  const d = (19 * (y % 19) + 15) % 30, e = (2 * (y % 4) + 4 * (y % 7) - d + 34) % 7, n = d + e + 114;
  return new Date(y, Math.floor(n / 31) - 1, n % 31 + 1 + 13);
}
// الأعياد السيدية الثابتة تُقرأ قراءاتها ولو جاءت يوم أحد
const LORD = ['01-17','01-18','01-19','04-29','05-06','05-11','05-13','06-08','07-29','09-24','12-13'];
export function pick(date) {
  const c = coptic(date), key = `${pad(c.month + 1)}-${pad(c.day)}`, from = serial(date) - serial(pascha(date.getFullYear()));
  if (from >= 0 && from < 50) return { file:'pentecost', key: String(from + 1), name:'الخمسين المقدسة' };
  if (from >= -55 && from < 0) return { missing:'قراءات الصوم الكبير وأسبوع الآلام غير موجودة في ملف القطمارس.' };
  const annual = { file:'annual-' + pad(c.month + 1), key, name:'أيام السنة' };
  if (date.getDay() === 0 && !LORD.includes(key))
    return { file:'sunday', key: `${pad(c.month + 1)}-${pad(Math.ceil(c.day / 7))}`, name:'قراءات الآحاد', fallback: annual };
  return annual;
}
async function load(p) {
  const res = await fetch(`data/katameros/${p.file}.json`);
  if (!res.ok) throw new Error(res.status);
  const found = (await res.json())[p.key];
  return found ? { rows: found, name: p.name } : p.fallback ? load(p.fallback) : { rows:[], name: p.name };
}

let timer;
export async function katameros(chosen) {
  clearTimeout(timer);
  const today = new Date(), date = /^\d{4}-\d\d-\d\d$/.test(chosen || '') ? new Date(chosen + 'T12:00') : today;
  const go = d => location.hash = iso(d) === iso(new Date()) ? '#/katameros' : '#/katameros/' + iso(d);
  const c = coptic(date), p = pick(date);
  let data = { rows:[], name: p.name }, failed = false;
  if (!p.missing) try { data = await load(p); } catch { failed = true; }

  const cards = [];
  for (const [slot, title, ref, text] of data.rows) {
    const body = paragraphs(text).map(x => `<p>${esc(x)}</p>`).join('');
    if (slot.endsWith('_end') && cards.length) cards[cards.length - 1].body += body;
    else if (slot.endsWith('_intro')) cards.push({ title:'', intro: body, body:'' });
    else if (cards.length && !cards[cards.length - 1].title) Object.assign(cards[cards.length - 1], { title, ref, body });
    else cards.push({ title, ref, body });
  }
  $('#app').innerHTML = `<h1>القطمارس</h1>
    <div class="box"><input type="date" id="day" value="${iso(date)}">
      <div class="actions" style="justify-content:space-between"><button class="btn alt" id="prev">→ السابق</button>
      <button class="btn" id="now">اليوم</button><button class="btn alt" id="next">التالي ←</button></div>
      <div class="center"><b style="color:var(--accent)">${c.day} ${MONTHS[c.month]} ${c.year} للشهداء</b><br><span class="small muted">${esc(data.name || '')}</span></div></div>
    ${p.missing ? `<div class="box center">${esc(p.missing)}</div>` : failed ? '<div class="box center">تعذر تحميل القراءات. تأكد من الاتصال.</div>' : ''}
    ${cards.length ? `<div class="actions"><button class="btn alt" id="minus" dir="ltr">A-</button><button class="btn alt" id="plus" dir="ltr">A+</button></div>` : ''}
    ${cards.map(k => `<section class="part">${k.title ? `<h2>${esc(k.title)}</h2>` : ''}${k.ref ? `<span class="who center">${esc(k.ref)}</span>` : ''}<div lang="ar">${(k.intro || '') + k.body}</div></section>`).join('')}`;

  $('#day').onchange = e => e.target.value && go(new Date(e.target.value + 'T12:00'));
  $('#prev').onclick = () => go(new Date(date.getTime() - DAY));
  $('#next').onclick = () => go(new Date(date.getTime() + DAY));
  $('#now').onclick = () => go(new Date());
  const size = d => savePrefs({ size: Math.min(34, Math.max(15, prefs.size + d)) });
  if ($('#plus')) { $('#plus').onclick = () => size(2); $('#minus').onclick = () => size(-2); }
  // عند منتصف الليل تتغير قراءات اليوم تلقائيًا
  if (!chosen) {
    const opened = iso(today);
    const check = () => {
      if (!/^#\/katameros\/?$/.test(location.hash)) return;
      if (iso(new Date()) !== opened) return dispatchEvent(new Event('rerender'));
      timer = setTimeout(check, 30000);
    };
    timer = setTimeout(check, 30000);
  }
}
