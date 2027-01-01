// عمليات الكتابة الخاصة بالأدمن. الحماية الفعلية في firestore.rules
import { fs, db, ref, col, list, read } from '../core/firebase.js';
import { session } from '../core/session.js';

const stamp = () => fs.serverTimestamp();
const log = (batch, action, target) =>
  batch.set(fs.doc(col('adminLogs')), { action, target, uid: session.user.uid, email: session.user.email, at: stamp() });
export const newId = () => fs.doc(col('prayers')).id;

const MAX = 800000; // حد المستند في Firestore حوالي 1 ميجا
const size = v => new TextEncoder().encode(JSON.stringify(v)).length;
// يقسم الصلاة الطويلة إلى أجزاء
export function split(item) {
  if (size(item) <= MAX) return [item];
  const parts = [[]]; let used = 0;
  for (const b of item.blocks) {
    const n = size(b);
    if (n > MAX) throw new Error('فقرة واحدة أكبر من الحد المسموح: قسّمها يدويًا');
    if (used + n > MAX) { parts.push([]); used = 0; }
    parts.at(-1).push(b); used += n;
  }
  return parts.map((blocks, i) => ({ ...item, id: i ? `${item.id}_${i + 1}` : item.id, title: `${item.title} (${i + 1})`, order: (item.order || 0) + i / 1000, blocks }));
}

const clean = p => ({
  title: p.title.trim(), categoryId: p.categoryId, subId: p.subId, order: Number(p.order) || 0,
  blocks: p.blocks || [], fileUrl: p.fileUrl || ''
});

// النشر: الصلاة + الفهرس + السجل في عملية واحدة
export async function publish(item) {
  for (const p of split({ ...item, id: item.id || newId() })) {
    const old = await read('prayers', p.id), version = (old?.version || 0) + 1, data = clean(p);
    const b = fs.writeBatch(db);
    if (old) {
      b.set(fs.doc(col('contentVersions')), { prayerId: p.id, version: old.version || 1, data: clean(old), at: stamp() });
      if (old.published && old.categoryId !== data.categoryId)
        b.set(ref('index', old.categoryId), { items: { [p.id]: fs.deleteField() } }, { merge:true });
    }
    b.set(ref('prayers', p.id), { ...data, published:true, version, updatedAt: stamp() });
    b.set(ref('index', data.categoryId), { items: { [p.id]: JSON.stringify({ title: data.title, sub: data.subId, order: data.order, version }) } }, { merge:true });
    b.delete(ref('pendingContent', p.id));
    log(b, old ? 'update' : 'publish', data.title);
    await b.commit();
  }
}

// نشر جماعي للملفات المعروفة: معرفات ثابتة، فإعادة الرفع تحدّث ولا تكرر
export async function publishMany(items, onProgress) {
  const queue = items.flatMap(split);
  let done = 0;
  // دفعات صغيرة لأن حد العملية في Firestore يشمل الفهارس أيضًا؛ ولو رُفضت دفعة نصغّرها
  let max = 20;
  while (done < queue.length) {
    const group = []; let bytes = 0;
    while (done + group.length < queue.length && group.length < max) {
      const p = queue[done + group.length], n = size(p);
      if (group.length && bytes + n > 900000) break;
      group.push(p); bytes += n;
    }
    const b = fs.writeBatch(db), indexes = {}, version = Date.now();
    for (const p of group) {
      const data = clean(p);
      b.set(ref('prayers', p.id), { ...data, published:true, version, updatedAt: stamp() });
      (indexes[data.categoryId] ||= {})[p.id] = JSON.stringify({ title: data.title, sub: data.subId, order: data.order, version });
    }
    for (const [cat, entries] of Object.entries(indexes)) b.set(ref('index', cat), { items: entries }, { merge:true });
    log(b, 'bulk-publish', `${group.length} عنصر`);
    try { await b.commit(); }
    catch (e) {
      if (group.length === 1 || e.code === 'permission-denied' || e.code === 'resource-exhausted') throw e;
      max = Math.ceil(group.length / 2);
      continue;
    }
    onProgress(done += group.length, queue.length);
  }
}

export async function savePending(item) {
  for (const p of split({ ...item, id: item.id || newId() })) {
    const b = fs.writeBatch(db);
    b.set(ref('pendingContent', p.id), { ...clean(p), updatedAt: stamp() });
    log(b, 'pending', p.title);
    await b.commit();
  }
}

export async function unpublish(p) {
  const b = fs.writeBatch(db);
  b.set(ref('prayers', p.id), { published:false, updatedAt: stamp() }, { merge:true });
  b.set(ref('index', p.categoryId), { items: { [p.id]: fs.deleteField() } }, { merge:true });
  log(b, 'unpublish', p.title);
  await b.commit();
}

export async function remove(p, collection = 'prayers') {
  const b = fs.writeBatch(db);
  b.delete(ref(collection, p.id));
  if (collection === 'prayers') b.set(ref('index', p.categoryId), { items: { [p.id]: fs.deleteField() } }, { merge:true });
  log(b, 'delete', p.title);
  await b.commit();
}

export const listBy = (collection, catId, subId) => list(fs.query(col(collection), fs.where('categoryId', '==', catId), fs.where('subId', '==', subId), fs.limit(500)));
export const get = (collection, id) => read(collection, id);
export const pending = () => list(fs.query(col('pendingContent'), fs.limit(100)));
export const suggestions = () => list(fs.query(col('suggestions'), fs.orderBy('at', 'desc'), fs.limit(100)));
export const logs = () => list(fs.query(col('adminLogs'), fs.orderBy('at', 'desc'), fs.limit(100)));
export const markSuggestion = (id, status) => fs.updateDoc(ref('suggestions', id), { status });
export const removeSuggestion = id => fs.deleteDoc(ref('suggestions', id));
export async function addCategory(id, ar, en) {
  const b = fs.writeBatch(db); b.set(ref('categories', id), { ar, en }); log(b, 'add-category', ar); await b.commit();
}
export async function addSub(categoryId, subId, ar, en) {
  const b = fs.writeBatch(db); b.set(ref('subcategories', `${categoryId}_${subId}`), { categoryId, subId, ar, en }); log(b, 'add-subcategory', ar); await b.commit();
}
export async function removeCustom(collection, id, name) {
  const b = fs.writeBatch(db); b.delete(ref(collection, id)); log(b, 'delete-category', name); await b.commit();
}
