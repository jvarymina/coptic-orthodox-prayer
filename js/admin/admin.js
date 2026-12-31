import { $, esc, toast, safeUrl } from '../core/ui.js';
import { categories } from '../core/content.js';
import * as A from './store.js';
import { importPage } from './import.js';

const app = () => $('#app');
const nav = `<div class="actions">
  <a class="btn" href="#/admin/import">⬆ رفع محتوى</a><a class="btn" href="#/admin/new">＋ صلاة أو كتاب</a>
  <a class="btn alt" href="#/admin/content">المحتوى</a><a class="btn alt" href="#/admin/pending">للمراجعة</a>
  <a class="btn alt" href="#/admin/categories">الأقسام</a><a class="btn alt" href="#/admin/suggestions">الاقتراحات</a>
  <a class="btn alt" href="#/admin/logs">سجل العمليات</a></div>`;
const page = (title, body) => app().innerHTML = `<h1>🛠 ${title}</h1>${nav}${body}`;
const none = '<p class="muted center">لا يوجد شيء</p>';
const when = v => v?.toDate ? v.toDate().toLocaleString('ar-EG') : '';
export const fail = e => { console.error(e); toast('حدث خطأ: ' + (e.code || e.message)); };

// قوائم اختيار القسم الرئيسي والفرعي
export async function picker(el, catId, subId) {
  const cats = await categories();
  el.innerHTML = `<label>القسم الرئيسي</label><select class="cat">${cats.map(c => `<option value="${esc(c.id)}">${esc(c.ar)}</option>`).join('')}</select>
    <label>القسم الفرعي</label><select class="sub"></select>`;
  const c = $('.cat', el), s = $('.sub', el);
  const fill = () => s.innerHTML = (cats.find(x => x.id === c.value)?.subs || []).map(x => `<option value="${esc(x.id)}">${esc(x.ar)}</option>`).join('');
  if (catId) c.value = catId;
  fill(); if (subId) s.value = subId;
  c.addEventListener('change', fill);
  return () => ({ categoryId: c.value, subId: s.value });
}

// محرر فقرات: تعديل وترتيب وحذف
export function blocksEditor(el, blocks) {
  let shown = 30;
  const draw = () => {
    el.innerHTML = blocks.slice(0, shown).map((b, i) => `<div class="box" data-i="${i}">
      <input data-k="speaker" placeholder="القائل (كاهن / شماس / شعب)" value="${esc(b.speaker)}">
      <input data-k="note" placeholder="إرشاد طقسي (اختياري)" value="${esc(b.note)}">
      <label>عربي</label><textarea data-k="ar">${esc(b.ar)}</textarea>
      <label>قبطي</label><textarea data-k="cop" dir="ltr">${esc(b.cop)}</textarea>
      <label>قبطي معرّب</label><textarea data-k="arcop">${esc(b.arcop)}</textarea>
      <label>English</label><textarea data-k="en" dir="ltr">${esc(b.en)}</textarea>
      <div class="actions"><button type="button" class="btn alt" data-a="up">↑</button><button type="button" class="btn alt" data-a="down">↓</button>
      <button type="button" class="btn danger" data-a="del">حذف الفقرة</button></div></div>`).join('') +
      `<div class="actions">${blocks.length > shown ? `<button type="button" class="btn alt" data-a="more">عرض المزيد (${blocks.length - shown})</button>` : ''}
      <button type="button" class="btn alt" data-a="add">＋ فقرة</button></div>`;
  };
  el.oninput = e => { const box = e.target.closest('[data-i]'); if (box) blocks[box.dataset.i][e.target.dataset.k] = e.target.value; };
  el.onclick = e => {
    const a = e.target.dataset.a; if (!a) return;
    const i = Number(e.target.closest('[data-i]')?.dataset.i);
    if (a === 'more') shown += 30;
    if (a === 'add') { blocks.push({ speaker:'', ar:'', cop:'', en:'' }); shown = blocks.length; }
    if (a === 'del') blocks.splice(i, 1);
    if (a === 'up' && i > 0) [blocks[i - 1], blocks[i]] = [blocks[i], blocks[i - 1]];
    if (a === 'down' && i < blocks.length - 1) [blocks[i + 1], blocks[i]] = [blocks[i], blocks[i + 1]];
    draw();
  };
  draw();
}

async function editor(source, id) {
  const item = id ? await A.get(source, id) : { title:'', order:0, blocks:[{ speaker:'', ar:'', cop:'', en:'' }] };
  if (!item) return page('تعديل', none);
  const blocks = item.blocks || [];
  page(id ? 'تعديل' : 'إضافة جديدة', `<div class="box"><label>العنوان</label><input id="title" value="${esc(item.title)}">
    <label>الترتيب</label><input id="order" type="number" value="${Number(item.order) || 0}">
    <div id="pick"></div>
    <label>رابط ملف PDF (اختياري، يبدأ بـ https)</label><input id="file" dir="ltr" value="${esc(item.fileUrl)}"></div>
    <div id="blocks"></div>
    <div class="actions"><button class="btn" id="pub">نشر</button><button class="btn alt" id="draft">حفظ للمراجعة</button></div>`);
  const pick = await picker($('#pick'), item.categoryId, item.subId);
  blocksEditor($('#blocks'), blocks);
  const submit = async (publishIt, button) => {
    const fileUrl = $('#file').value.trim();
    const p = { id: id || undefined, title: $('#title').value.trim(), order: $('#order').value, fileUrl, ...pick(),
      blocks: blocks.filter(b => b.ar || b.arcop || b.cop || b.en || b.note || b.speaker) };
    if (!p.title || !p.subId) return toast('اكتب العنوان واختر القسم الفرعي');
    if (fileUrl && !safeUrl(fileUrl)) return toast('الرابط لازم يبدأ بـ https');
    if (!p.blocks.length && !fileUrl) return toast('أضف نصًا أو رابط ملف');
    button.disabled = true;
    try {
      // مسودة لصلاة منشورة تأخذ نفس المعرف فتظل المنشورة كما هي حتى النشر
      await (publishIt ? A.publish(p) : A.savePending(p));
      toast(publishIt ? 'تم النشر' : 'تم الحفظ للمراجعة');
      location.hash = publishIt ? '#/admin/content' : '#/admin/pending';
    } catch (e) { fail(e); button.disabled = false; }
  };
  $('#pub').onclick = e => submit(true, e.target);
  $('#draft').onclick = e => submit(false, e.target);
}

async function content() {
  page('المحتوى', `<div class="box" id="pick"></div><div id="list"></div>`);
  const pick = await picker($('#pick'));
  const load = async () => {
    const { categoryId, subId } = pick();
    const items = (await A.listBy('prayers', categoryId, subId)).sort((a, b) => a.order - b.order);
    const list = $('#list'); if (!list) return;
    list.innerHTML = items.map(p => `<div class="row" data-id="${esc(p.id)}"><a href="#/admin/edit/prayers/${esc(p.id)}">${esc(p.title)}${p.published ? '' : ' <span class="muted">(غير منشور)</span>'}</a>
      <button class="btn alt" data-a="toggle">${p.published ? 'إلغاء النشر' : 'نشر'}</button><button class="btn danger" data-a="del">حذف</button></div>`).join('') || none;
    list.onclick = async e => {
      const a = e.target.dataset.a; if (!a) return;
      const p = items.find(x => x.id === e.target.closest('[data-id]').dataset.id);
      if (a === 'del' && !confirm(`حذف «${p.title}» نهائيًا؟`)) return;
      e.target.disabled = true;
      try { await (a === 'del' ? A.remove(p) : p.published ? A.unpublish(p) : A.publish(p)); await load(); } catch (err) { fail(err); }
    };
  };
  $('#pick').addEventListener('change', load);
  await load();
}

async function pending() {
  const items = await A.pending();
  page('بانتظار المراجعة (أول 100)', (items.length ? `<div class="actions"><button class="btn" id="all">نشر كل المعروض بعد مراجعته</button></div>` : '') +
    (items.map(p => `<div class="row" data-id="${esc(p.id)}"><a href="#/admin/edit/pendingContent/${esc(p.id)}">${esc(p.title)}</a>
      <button class="btn danger" data-a="del">حذف</button></div>`).join('') || none));
  app().querySelectorAll('[data-a=del]').forEach(b => b.onclick = async () => {
    const p = items.find(x => x.id === b.closest('[data-id]').dataset.id);
    if (!confirm(`حذف «${p.title}»؟`)) return;
    try { await A.remove(p, 'pendingContent'); await pending(); } catch (e) { fail(e); }
  });
  $('#all')?.addEventListener('click', async e => {
    if (!confirm(`هل راجعت ${items.length} عنصرًا وتريد نشرها؟`)) return;
    e.target.disabled = true;
    try { let n = 0; for (const p of items) { await A.publish(p); e.target.textContent = `${++n}/${items.length}`; } toast('تم النشر'); await pending(); }
    catch (err) { fail(err); }
  });
}

async function cats() {
  const list = await categories(true);
  page('الأقسام', `<form class="box" id="c"><h2>قسم رئيسي جديد</h2><input name="ar" placeholder="الاسم بالعربي" required><input name="en" placeholder="English name" required>
    <div class="actions"><button class="btn">إضافة</button></div></form>
    <form class="box" id="s"><h2>قسم فرعي جديد</h2><select name="cat">${list.map(c => `<option value="${esc(c.id)}">${esc(c.ar)}</option>`).join('')}</select>
    <input name="ar" placeholder="الاسم بالعربي" required><input name="en" placeholder="English name" required><div class="actions"><button class="btn">إضافة</button></div></form>
    <h2>الأقسام المضافة</h2>${list.flatMap(c => [
      ...(c.custom ? [{ col:'categories', id:c.id, name:c.ar }] : []),
      ...c.subs.filter(s => s.custom).map(s => ({ col:'subcategories', id:s.docId, name:`${c.ar} / ${s.ar}` }))
    ]).map(x => `<div class="row"><a>${esc(x.name)}</a><button class="btn danger" data-col="${x.col}" data-id="${esc(x.id)}" data-name="${esc(x.name)}">حذف</button></div>`).join('') || none}`);
  const slug = () => 'x' + Date.now().toString(36);
  const done = async () => { await categories(true); await cats(); };
  $('#c').onsubmit = async e => { e.preventDefault(); const f = e.target.elements;
    try { await A.addCategory(slug(), f.ar.value.trim(), f.en.value.trim()); await done(); } catch (err) { fail(err); } };
  $('#s').onsubmit = async e => { e.preventDefault(); const f = e.target.elements;
    try { await A.addSub(f.cat.value, slug(), f.ar.value.trim(), f.en.value.trim()); await done(); } catch (err) { fail(err); } };
  app().querySelectorAll('[data-col]').forEach(b => b.onclick = async () => {
    if (!confirm(`حذف «${b.dataset.name}»؟ المحتوى الذي بداخله لن يظهر للمستخدمين.`)) return;
    try { await A.removeCustom(b.dataset.col, b.dataset.id, b.dataset.name); await done(); } catch (e) { fail(e); }
  });
}

async function suggestions() {
  const items = await A.suggestions();
  page('اقتراحات المستخدمين', items.map(s => `<div class="box" data-id="${esc(s.id)}"><p>${esc(s.text)}</p><div class="small muted">${esc(s.email)} · ${when(s.at)} · ${s.status === 'done' ? '✅ تمت' : 'جديد'}</div>
    <div class="actions"><button class="btn alt" data-a="done">تمت</button><button class="btn danger" data-a="del">حذف</button></div></div>`).join('') || none);
  app().querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
    const id = b.closest('[data-id]').dataset.id;
    try { await (b.dataset.a === 'done' ? A.markSuggestion(id, 'done') : A.removeSuggestion(id)); await suggestions(); } catch (e) { fail(e); }
  });
}

async function logs() {
  const items = await A.logs();
  page('سجل العمليات', items.map(l => `<div class="row"><a>${esc(l.action)} — ${esc(l.target)}<br><span class="small muted">${esc(l.email)} · ${when(l.at)}</span></a></div>`).join('') || none);
}

export async function admin(section, a, b) {
  const views = { import: () => importPage(page), new: () => editor('prayers'), edit: () => editor(a, b),
    content, pending, categories: cats, suggestions, logs };
  if (views[section]) return views[section]();
  page('لوحة التحكم', '<div class="box">من هنا ترفع الملفات، تراجع النصوص، ثم تنشرها.</div>');
}
