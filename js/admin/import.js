import { $, esc, toast } from '../core/ui.js';
import * as P from './parsers.js';
import * as A from './store.js';
import { picker, blocksEditor, fail } from './admin.js';

export async function importPage(page) {
  page('رفع محتوى (نسخة 10)', `<div class="box"><label>نوع الملف</label><select id="type">
      <option value="json">JSON</option><option value="txt">TXT</option><option value="pdf">PDF</option><option value="sqlite">SQLite (.db)</option></select>
    <label>الملف</label><input type="file" id="file"><div id="pick"></div></div>
    <div id="map"></div><div id="preview"></div>`);
  const pick = await picker($('#pick'));
  let items = [], database = null;
  $('#type').onchange = () => { $('#file').value = ''; $('#map').innerHTML = $('#preview').innerHTML = ''; };
  $('#file').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    const ext = file.name.split('.').pop().toLowerCase();
    if (['json','txt','pdf'].includes(ext)) $('#type').value = ext;
    if (['db','sqlite','sqlite3'].includes(ext)) $('#type').value = 'sqlite';
    const type = $('#type').value, name = file.name.replace(/\.[^.]+$/, '');
    $('#map').innerHTML = ''; $('#preview').innerHTML = '<p class="muted">جارٍ قراءة الملف…</p>';
    try {
      database?.close(); database = null;
      if (type === 'sqlite') {
        database = await P.openSqlite(file); $('#preview').innerHTML = '';
        const ready = database.auto();
        if (!ready) {
          // لا نعرض ربط الأعمدة إلا لو طلبه الأدمن
          $('#map').innerHTML = '<div class="box">⚠️ هذا الملف غير مدعوم تلقائيًا بعد. المدعوم الآن: agpeya.db و core.db و bible.db.<div class="actions"><button class="btn alt" id="manual">ربط يدوي (متقدم)</button></div></div>';
          $('#manual').onclick = mapping;
          return;
        }
        items = ready;
        $('#map').innerHTML = '<div class="box">✅ تم التعرف على الملف: كل صلاة ستنزل في قسمها تلقائيًا، ولا تحتاج لاختيار القسم.</div>';
        return preview();
      }
      items = type === 'pdf' ? await P.parsePdf(file) : type === 'json' ? P.parseJson(await file.text(), name) : P.parseTxt(await file.text(), name);
      preview();
    } catch (err) { $('#preview').innerHTML = ''; fail(err); }
  };

  function mapping() {
    $('#map').innerHTML = `<div class="box"><h2>اربط أعمدة قاعدة البيانات</h2><label>الجدول</label>
      <select id="table">${database.tables.map(t => `<option>${esc(t)}</option>`).join('')}</select><div id="cols"></div>
      <div class="actions"><button class="btn" id="extract">استخراج ومعاينة</button></div></div>`;
    const cols = () => {
      const t = $('#table').value, names = database.columns(t);
      const sel = (id, txt) => `<label>${txt}</label><select id="${id}"><option value="">— لا يوجد —</option>${names.map(n => `<option>${esc(n)}</option>`).join('')}</select>`;
      $('#cols').innerHTML = `<p class="small muted">عدد الصفوف: ${database.count(t)}</p><pre class="small" dir="ltr" style="overflow:auto;max-height:180px">${esc(
        [names.join(' | '), ...database.sample(t).map(r => r.map(v => String(v).slice(0, 60)).join(' | '))].join('\n'))}</pre>` +
        sel('group', 'عمود العنوان (الصفوف المتشابهة تصبح صلاة واحدة)') + sel('group2', 'عمود عنوان ثانٍ (مثل رقم الإصحاح)') +
        sel('order', 'عمود الترتيب') + sel('ar', 'النص العربي') + sel('cop', 'النص القبطي') + sel('arcop', 'القبطي المعرّب') + sel('en', 'النص الإنجليزي') + sel('speaker', 'القائل');
    };
    $('#table').onchange = cols; cols();
    $('#extract').onclick = () => {
      const v = id => $('#' + id).value;
      if (!v('ar') && !v('arcop') && !v('cop') && !v('en')) return toast('اختر عمود نص واحد على الأقل');
      try {
        items = database.extract({ table: v('table'), group: [v('group'), v('group2')], order: v('order'), ar: v('ar'), cop: v('cop'), arcop: v('arcop'), en: v('en'), speaker: v('speaker') });
        preview();
      } catch (e) { fail(e); }
    };
  }

  function preview(limit = 50) {
    const box = $('#preview');
    if (!items.length) return box.innerHTML = '<p class="muted center">لم يتم استخراج أي نص</p>';
    box.innerHTML = `<h2>معاينة: ${items.length} عنصر</h2>
      <p class="small muted">راجع النصوص قبل النشر، خصوصًا ملفات PDF لأن ترتيب العربي فيها قد يتغير. الخطة المجانية تسمح بحوالي 20 ألف كتابة يوميًا (كل عنصر 3 إلى 4 كتابات).</p>
      ${items.slice(0, limit).map((p, i) => `<div class="box" data-i="${i}"><input class="ttl" value="${esc(p.title)}">
        <div class="actions"><button class="btn alt" data-a="edit">تعديل النص (${p.blocks.length})</button><button class="btn alt" data-a="up">↑</button>
        <button class="btn alt" data-a="down">↓</button><button class="btn danger" data-a="del">استبعاد</button></div><div class="ed"></div></div>`).join('')}
      ${items.length > limit ? `<button class="btn alt" data-a="more">عرض المزيد</button>` : ''}
      <div class="actions"><button class="btn" data-a="pending">حفظ الكل للمراجعة</button><button class="btn alt" data-a="publish">نشر الكل الآن</button></div>
      <p id="progress"></p>`;
    box.oninput = e => { if (e.target.classList.contains('ttl')) items[e.target.closest('[data-i]').dataset.i].title = e.target.value; };
    box.onclick = async e => {
      const a = e.target.dataset.a, card = e.target.closest('[data-i]');
      if (!a || e.target.closest('.ed')) return;
      const i = Number(card?.dataset.i);
      if (a === 'edit') return blocksEditor(card.querySelector('.ed'), items[i].blocks);
      if (a === 'more') return preview(limit + 50);
      if (a === 'del') { items.splice(i, 1); return preview(limit); }
      if (a === 'up' || a === 'down') {
        const j = a === 'up' ? i - 1 : i + 1;
        if (items[j]) [items[i], items[j]] = [items[j], items[i]];
        return preview(limit);
      }
      const where = pick();
      if (!where.subId && !items.every(p => p.target)) return toast('اختر القسم الفرعي');
      if (a === 'publish' && !confirm(`هل راجعت النصوص وتريد نشر ${items.length} عنصر؟`)) return;
      box.querySelectorAll('button').forEach(b => b.disabled = true);
      const total = items.length; let done = 0;
      try {
        if (a === 'publish' && items.every(p => p.target && p.id)) {
          await A.publishMany(items.map(p => ({ ...p, ...p.target })), (n, all) => $('#progress').textContent = `تم ${n} من ${all} — لا تغلق الصفحة`);
          items = [];
        }
        while (items.length) {
          const p = { ...items[0], ...where, order: done, ...(items[0].target && { ...items[0].target, order: items[0].order }) };
          await (a === 'publish' ? A.publish(p) : A.savePending(p));
          items.shift();
          $('#progress').textContent = `تم ${++done} من ${total}`;
        }
        toast('تم'); location.hash = a === 'publish' ? '#/admin/content' : '#/admin/pending';
      } catch (err) { fail(err); preview(limit); }
    };
  }
}
