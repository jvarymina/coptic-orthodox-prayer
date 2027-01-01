// تحويل الملفات إلى قائمة صلوات: [{title, order, blocks:[{speaker, ar, cop, en}]}]
const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/';
const block = b => typeof b === 'string' ? { ar: b.trim() } : {
  speaker: String(b.speaker ?? ''), ar: String(b.ar ?? b.arabic ?? b.text ?? ''), cop: String(b.cop ?? b.coptic ?? ''), en: String(b.en ?? b.english ?? ''), arcop: String(b.arcop ?? b.coptic_arabic ?? ''), note: String(b.note ?? '')
};
// قاعدة core: القداسات بترتيبها، وباقي الألحان كل واحد صلاة مستقلة
const tidy = v => String(v ?? '').replace(/\u00a0+/g, ' ').replace(/^\s*\*\s*/, '').trim();
function liturgy(rows) {
  const texts = new Map(), titles = new Map();
  for (const [id, folder, comment, silent, instruction, ar, arcop, cop, en] of rows('SELECT prayer_id, folder, is_title_or_comment, is_sary, instruction, arabic, arabic_coptic, coptic, english FROM prayer_contents ORDER BY prayer_id, folder, seq')) {
    const hint = /^[\d.]*$/.test(tidy(instruction)) ? '' : tidy(instruction);
    const b = { speaker:'', ar: tidy(ar), arcop: tidy(arcop), cop: tidy(cop), en: tidy(en), note: hint };
    if (Number(comment)) { b.note = [hint, b.ar].filter(Boolean).join(' - '); b.ar = b.arcop = b.cop = b.en = ''; }
    if (Number(silent)) b.note = ['(سرًّا)', b.note].filter(Boolean).join(' ');
    if (!b.ar && !b.arcop && !b.cop && !b.en && !b.note) continue;
    const key = folder + '/' + id;
    if (!texts.has(key)) texts.set(key, []);
    texts.get(key).push(b);
  }
  for (const [id, folder, title] of rows('SELECT prayer_id, folder, title_ar FROM prayers')) titles.set(folder + '/' + id, tidy(title));

  const order = new Map();
  for (const [index, title, path, note] of rows('SELECT index_id, title, resolved_path, instruction FROM index_prayers ORDER BY index_id, seq')) {
    const m = /prayers\/(\w+)\/(\w+)\.json/.exec(path || '');
    const found = m ? texts.get(m[1] + '/' + m[2]) : null;
    const blocks = found ? found.map(b => ({ ...b })) : [{ speaker:'', ar:'', arcop:'', cop:'', en:'', note: path ? 'النص غير متوفر في الملف' : 'تُقرأ من القطمارس أو السنكسار حسب اليوم' }];
    blocks[0].speaker = tidy(title) || titles.get(m?.[1] + '/' + m?.[2]) || 'صلاة';
    if (tidy(note)) blocks[0].note = [tidy(note), blocks[0].note].filter(Boolean).join(' - ');
    if (!order.has(index)) order.set(index, []);
    order.get(index).push(...blocks);
  }

  const out = [];
  // قداس واحد لكل نوع: ترتيب الأيام السنوية العادية
  [['basily','القداس الباسيلي','basil'], ['gergory','القداس الغريغوري','gregory'], ['hamal','تقديم الحمل','offering']].forEach(([prefix, name, subId]) => {
    const blocks = order.get(`${prefix}_sanawy_others`)?.filter(b => b.ar || b.arcop || b.cop || b.en || !/النص غير متوفر|تُقرأ من القطمارس/.test(b.note));
    if (blocks) out.push({ id:`lit_${prefix}_others`, title:name, order:0, blocks, target:{ categoryId:'kholagy', subId } });
  });
  const folders = { baker:'doxologies', monasbat:'occasion_hymns', normal:'general' };
  for (const [key, blocks] of texts) {
    const [folder, id] = key.split('/');
    if (folders[folder]) out.push({ id:`kh_${folder}_${id}`, title: titles.get(key) || `صلاة ${id}`, order: Number(id) || 0, blocks, target:{ categoryId:'kholagy', subId: folders[folder] } });
  }
  return out;
}
// الكتاب المقدس: كل إصحاح عنصر واحد
function bible(rows) {
  const books = new Map(rows('SELECT book_num, name_ar, testament FROM bible_books').map(([n, name, t]) => [n, { name, sub: t === 'new' ? 'new' : 'old' }]));
  const chapters = new Map();
  for (const [b, c, v, text] of rows('SELECT book_num, chapter, verse, text FROM bible_verses ORDER BY book_num, chapter, verse')) {
    const id = `bible_${b}_${c}`, book = books.get(b);
    if (!book) continue;
    if (!chapters.has(id)) chapters.set(id, { id, title:`${book.name} ${c}`, order: Number(b) * 1000 + Number(c), blocks:[], target:{ categoryId:'bible', subId: book.sub } });
    chapters.get(id).blocks.push(block({ ar: `(${v}) ${text}` }));
  }
  return [...chapters.values()];
}
const paragraphs = text => text.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean).map(block);
const baseName = f => f.name.replace(/\.[^.]+$/, '');

export function parseJson(text, name) {
  const data = JSON.parse(text);
  const items = Array.isArray(data) ? data : data.prayers || data.items || [data];
  return items.map((p, i) => ({
    title: String(p.title ?? p.name ?? `${name} ${i + 1}`), order: Number(p.order ?? i),
    blocks: (p.blocks || p.verses || (p.text ? paragraphs(p.text) : [p])).map(block)
  }));
}
// في ملف TXT: السطر الذي يبدأ بـ # يبدأ صلاة جديدة، والسطر الفارغ يفصل الفقرات
export function parseTxt(text, name) {
  const out = []; let title = name, lines = [];
  const flush = () => { const blocks = paragraphs(lines.join('\n')); if (blocks.length) out.push({ title, order: out.length, blocks }); lines = []; };
  for (const line of text.replace(/\r/g, '').split('\n')) {
    if (line.startsWith('#')) { flush(); title = line.replace(/^#+\s*/, '') || name; } else lines.push(line);
  }
  flush();
  return out;
}
export async function parsePdf(file) {
  const pdfjs = await import(CDN + 'pdf.js/4.4.168/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = CDN + 'pdf.js/4.4.168/pdf.worker.min.mjs';
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const blocks = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const content = await (await doc.getPage(n)).getTextContent();
    const text = content.items.map(i => i.str + (i.hasEOL ? '\n' : '')).join('').normalize('NFKC').trim();
    if (text) blocks.push({ ar: text });
  }
  return blocks.length ? [{ title: baseName(file), order: 0, blocks }] : [];
}

async function sqlite() {
  if (!window.initSqlJs) await new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = CDN + 'sql.js/1.10.3/sql-wasm.js'; s.onload = ok; s.onerror = no; document.head.append(s);
  });
  return window.initSqlJs({ locateFile: f => CDN + 'sql.js/1.10.3/' + f });
}
const q = name => '"' + String(name).replace(/"/g, '""') + '"';
// يفتح القاعدة في ذاكرة المتصفح فقط؛ الملف الأصلي لا يتغير
export async function openSqlite(file) {
  const SQL = await sqlite();
  const db = new SQL.Database(new Uint8Array(await file.arrayBuffer()));
  const rows = sql => db.exec(sql)[0]?.values || [];
  const tables = rows("SELECT name FROM sqlite_master WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%' ORDER BY name").map(r => r[0]);
  return {
    tables,
    columns: t => rows(`PRAGMA table_info(${q(t)})`).map(r => r[1]),
    sample: t => rows(`SELECT * FROM ${q(t)} LIMIT 3`),
    count: t => rows(`SELECT COUNT(*) FROM ${q(t)}`)[0][0],
    // تعرّف تلقائي على قاعدة الأجبية: كل ساعة تصبح صلاة في قسمها
    auto() {
      if (tables.includes('bible_books') && tables.includes('bible_verses')) return bible(rows);
      if (tables.includes('prayer_contents') && tables.includes('index_prayers')) return liturgy(rows);
      if (!tables.includes('agpeya_hours') || !tables.includes('agpeya_sections')) return null;
      const subs = ['prime','third','sixth','ninth','vespers','compline','veil','midnight1','midnight2','midnight3','other'];
      const sections = rows('SELECT hour_id, title, body FROM agpeya_sections ORDER BY hour_id, seq');
      return rows('SELECT hour_id, seq, title, intro FROM agpeya_hours ORDER BY seq').map(([id, seq, title, intro]) => {
        const n = Number(String(id).split('_')[1]) - 1;
        const blocks = sections.filter(r => r[0] === id && r[2]).map(r => block({ speaker: r[1], ar: r[2] }));
        if (intro) blocks.unshift(block({ speaker: 'مقدمة', ar: intro }));
        return { id, title, order: Number(seq), blocks, target: { categoryId: 'agpeya', subId: subs[n] || 'other' } };
      });
    },
    // map: {table, group:[أعمدة], order, ar, cop, en, speaker}
    extract(map) {
      const names = this.columns(map.table), groups = new Map();
      const res = rows(`SELECT * FROM ${q(map.table)}${map.order ? ' ORDER BY ' + q(map.order) : ''}`);
      for (const r of res) {
        const row = Object.fromEntries(names.map((n, i) => [n, r[i]]));
        const title = map.group.filter(Boolean).map(g => row[g]).filter(v => v !== null && v !== '').join(' - ') || map.table;
        if (!groups.has(title)) groups.set(title, []);
        const b = block({ speaker: row[map.speaker], ar: row[map.ar], cop: row[map.cop], en: row[map.en], arcop: row[map.arcop] });
        if (b.ar || b.arcop || b.cop || b.en) groups.get(title).push(b);
      }
      return [...groups].filter(([, b]) => b.length).map(([title, blocks], order) => ({ title, order, blocks }));
    },
    close: () => db.close()
  };
}
