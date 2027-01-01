// قراءة المحتوى: الفهرس أولًا (قراءة واحدة لكل قسم) ثم الصلاة عند فتحها
import { configured, fs, col, list, read, db } from './firebase.js';
import { local } from './local.js';
import { CATEGORIES } from './categories.js';

let cats;
export async function categories(force) {
  if (cats && !force) return cats;
  const out = CATEGORIES.map(c => ({ ...c, subs:[...c.subs] }));
  if (db) {
    try {
      const [extra, subs] = await Promise.all([list(col('categories')), list(col('subcategories'))]);
      for (const c of extra) if (!out.some(x => x.id === c.id)) out.push({ icon:'📁', ...c, subs:[], custom:true });
      for (const s of subs) out.find(c => c.id === s.categoryId)?.subs.push({ ...s, id:s.subId, docId:s.id, custom:true });
      await local.put('meta', { id:'categories', value: out });
    } catch {
      const saved = await local.get('meta', 'categories');
      if (saved) return cats = saved.value;
    }
  }
  return cats = out;
}

export async function getIndex(catId) {
  if (configured && db && navigator.onLine) {
    try {
      const d = await read('index', catId);
      const items = Object.entries(d?.items || {}).map(([id, v]) => ({ id, ...JSON.parse(v) }));
      await local.put('meta', { id:'index:' + catId, value: items });
      return sort(items);
    } catch {}
  }
  return sort((await local.get('meta', 'index:' + catId))?.value || []);
}
// نسخ الأيام القديمة من القداسات لا تظهر، ويبقى قداس واحد باسمه فقط
const tidy = a => a.filter(i => !/^lit_[a-z]+_(sun_1|sun_2|sat)(_\d+)?$/.test(i.id))
  .map(i => /^lit_[a-z]+_others/.test(i.id) ? { ...i, title: i.title.replace(/ - سنوي \([^)]*\)/, '') } : i);
const sort = a => tidy(a).sort((x, y) => (x.order ?? 0) - (y.order ?? 0) || x.title.localeCompare(y.title, 'ar', { numeric:true }));

export async function getPrayer(id) {
  if (db && navigator.onLine) {
    try {
      const p = await read('prayers', id);
      if (p && await local.get('prayers', id)) await local.put('prayers', p);
      return p;
    } catch {}
  }
  return local.get('prayers', id);
}

export async function downloadSub(catId, subId, onProgress) {
  const items = (await getIndex(catId)).filter(i => i.sub === subId);
  let done = 0;
  for (const i of items) {
    const have = await local.get('prayers', i.id);
    if (!have || have.version !== i.version) {
      const p = await read('prayers', i.id);
      if (p) await local.put('prayers', p);
    }
    onProgress(++done, items.length);
  }
  await local.put('meta', { id:`dl:${catId}/${subId}`, catId, subId, items: items.map(i => ({ id:i.id, version:i.version })) });
}
export async function downloadState(catId, subId) {
  const d = await local.get('meta', `dl:${catId}/${subId}`);
  if (!d) return 'none';
  const now = (await getIndex(catId)).filter(i => i.sub === subId);
  const same = now.length === d.items.length && now.every(i => d.items.some(o => o.id === i.id && o.version === i.version));
  return same ? 'done' : 'outdated';
}
export async function removeDownload(catId, subId) {
  const d = await local.get('meta', `dl:${catId}/${subId}`);
  for (const i of d?.items || []) await local.del('prayers', i.id);
  await local.del('meta', `dl:${catId}/${subId}`);
}
export const downloads = async () => (await local.all('meta')).filter(m => m.id.startsWith('dl:'));
