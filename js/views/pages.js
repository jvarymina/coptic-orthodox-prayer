import { $, esc, toast, normalize, safeUrl } from '../core/ui.js';
import { t, label } from '../core/i18n.js';
import { prefs, savePrefs } from '../core/prefs.js';
import * as C from '../core/content.js';
import { dateCard } from '../core/dates.js';
import * as S from '../core/session.js';

const app = () => $('#app');
const empty = () => `<p class="muted center">${t('empty')}</p>`;
const rows = items => items.map(i => `<div class="row"><a href="#/read/${esc(i.id)}">${esc(i.title)}</a></div>`).join('') || empty();

export async function home() {
  const [cats, last] = await Promise.all([C.categories(), S.remoteLast()]);
  app().innerHTML = dateCard(prefs.lang) + (last ? `<div class="row">📌<a href="#/read/${esc(last.id)}">${t('continue')}: ${esc(last.title)}</a></div>` : '') +
    `<div class="grid">${cats.map(c => `<a class="tile" href="#/c/${esc(c.id)}"><b>${esc(c.icon)}</b>${esc(label(c))}</a>`).join('')}</div>`;
}

export async function category(catId) {
  if (catId === 'synaxarion') return location.replace('#/synaxarion');
  if (catId === 'katameros') return location.replace('#/katameros');
  const c = (await C.categories()).find(x => x.id === catId);
  if (!c) return notFound();
  app().innerHTML = `<h1>${esc(label(c))}</h1>` +
    (c.subs.length ? `<div class="grid">${c.subs.map(s => `<a class="tile" href="#/s/${esc(c.id)}/${esc(s.id)}"><b>${esc(c.icon)}</b>${esc(label(s))}</a>`).join('')}</div>` : empty());
}

export async function sub(catId, subId) {
  if (catId === 'synaxarion') return location.replace('#/synaxarion');
  if (catId === 'katameros') return location.replace('#/katameros');
  const c = (await C.categories()).find(x => x.id === catId), s = c?.subs.find(x => x.id === subId);
  if (!s) return notFound();
  const items = (await C.getIndex(catId)).filter(i => i.sub === subId);
  if (items.length && items.every(i => /^bible_\d+_\d+$/.test(i.id))) {
    const books = new Map();
    for (const i of items) {
      const [, b, ch] = i.id.split('_');
      if (!books.has(b)) books.set(b, { name: i.title.replace(/ \d+$/, ''), chapters:[] });
      books.get(b).chapters.push([ch, i.id]);
    }
    app().innerHTML = `<h1>${esc(label(s))}</h1><div class="actions" id="dl"></div>` + [...books.values()].map(b =>
      `<details name="book"><summary>${esc(b.name)}</summary><div class="chapters">${b.chapters.map(([n, id]) => `<a href="#/read/${esc(id)}">${esc(n)}</a>`).join('')}</div></details>`).join('');
    return downloadBar(catId, subId);
  }
  let shown = 50;
  app().innerHTML = `<h1>${esc(label(s))}</h1><div class="actions" id="dl"></div><div id="list"></div>
    <button class="btn alt" id="more">+</button>`;
  const draw = () => { $('#list').innerHTML = rows(items.slice(0, shown)); $('#more').hidden = shown >= items.length; };
  $('#more').onclick = () => { shown += 50; draw(); };
  draw();
  if (items.length) downloadBar(catId, subId);
}

async function downloadBar(catId, subId) {
  const state = await C.downloadState(catId, subId), box = $('#dl');
  if (!box) return;
  box.innerHTML = (state !== 'done' ? `<button class="btn" data-a="get">⬇ ${state === 'outdated' ? t('update') : t('download')}</button>` : `<span>✅ ${t('downloaded')}</span>`)
    + (state !== 'none' ? `<button class="btn alt" data-a="del">${t('remove')}</button>` : '');
  box.onclick = async e => {
    const a = e.target.dataset.a;
    if (!a) return;
    e.target.disabled = true;
    try {
      if (a === 'get') await C.downloadSub(catId, subId, (n, all) => e.target.textContent = `${t('downloading')} ${n}/${all}`);
      else await C.removeDownload(catId, subId);
    } catch { toast(t('error')); }
    downloadBar(catId, subId);
  };
}

const isRole = v => /^(ال)?(كاهن|شماس|شعب|مرتل|أسقف)$/.test(v);
const short = v => v.length > 24 ? v.split(':')[0].slice(0, 24) : v;
// النص المصدر كتل طويلة: نقسمه لفقرات قصيرة عند نهايات الجمل (للعرض فقط)
export function paragraphs(text) {
  return String(text).replace(/\*\*/g, "").split(/\n+/).flatMap(line => {
    const out = []; let cur = '';
    for (const sentence of line.split(/(?<=[.؟!])\s+/)) {
      cur += (cur ? ' ' : '') + sentence;
      if (cur.length >= 90) { out.push(cur); cur = ''; }
    }
    if (cur) out.push(cur);
    return out;
  }).filter(x => x.trim());
}
function bindToc() {
  const menu = $('#list'), toggle = $('#menu'), now = $('#now');
  const open = v => { menu.hidden = !v; toggle.setAttribute('aria-expanded', v); };
  toggle.onclick = () => open(menu.hidden);
  menu.onclick = e => {
    const go = e.target.dataset.go;
    if (go === undefined) return;
    open(false);
    now.textContent = e.target.textContent;
    document.getElementById('part-' + go).scrollIntoView({ behavior:'smooth' });
  };
  // القايمة تعرض القسم الذي تقرؤه الآن
  const seen = new IntersectionObserver(entries => {
    for (const en of entries) if (en.isIntersecting) {
      const item = menu.querySelector(`[data-go="${en.target.id.slice(5)}"]`);
      if (!item) continue;
      menu.querySelector('.on')?.classList.remove('on');
      item.classList.add('on'); now.textContent = item.textContent;
    }
  }, { rootMargin:'-35% 0px -60% 0px' });
  app().querySelectorAll('.part').forEach(el => seen.observe(el));
}

export async function reader(id) {
  const p = await C.getPrayer(id);
  if (!p) return notFound();
  S.saveLast({ id: p.id, title: p.title });
  // نخفي الأجزاء التي لا نص لها في الملف
  const data = (p.blocks || []).filter(b => b.ar || b.arcop || b.cop || b.en || !/النص غير متوفر|تُقرأ من القطمارس/.test(b.note || ''));
  const title = /^lit_[a-z]+_others/.test(p.id) ? p.title.replace(/ - سنوي \([^)]*\)/, '') : p.title;
  // اللغات الموجودة فعلًا في هذه الصلاة؛ لو لغة واحدة لا نعرض اختيارات
  const langs = ['ar','arcop','cop','en'].filter(l => data.some(b => b[l]));
  const shown = langs.filter(l => prefs.show[l]);
  const visible = shown.length ? shown : langs;
  const toc = [];
  // الفقرات التي بلا عنوان تنضم لكارت القسم السابق
  const cards = [];
  data.forEach((b, i) => {
    const who = (b.speaker || '').trim(), role = isRole(who);
    if (who && !role) toc.push({ i, title: who });
    const body = visible.filter(l => b[l]).map(l => `<div lang="${l}">${paragraphs(b[l]).map(x => `<p>${esc(x)}</p>`).join('')}</div>`);
    const html = (role ? `<span class="who">${esc(who)}</span>` : '') + (b.note ? `<span class="who">${esc(b.note)}</span>` : '')
      + (body.length ? `<div class="cols n${body.length}">${body.join('')}</div>` : '');
    if ((who && !role) || !cards.length) cards.push(`<section class="part" id="part-${i}">${who && !role ? `<h2>${esc(who)}</h2>` : ''}<div class="line">${html}</div>`);
    else cards[cards.length - 1] += `<div class="line">${html}</div>`;
  });
  const sections = cards.map(c => c + '</section>').join('');
  app().innerHTML = `<h1>${esc(title)}</h1>
    <div class="panel">
      ${toc.length > 1 ? `<button id="menu" class="select" aria-expanded="false"><span id="now">${esc(toc[0].title)}</span><i>⌄</i></button>
        <div class="menu" id="list" hidden>${toc.map(x => `<button data-go="${x.i}">${esc(x.title)}</button>`).join('')}</div>` : ''}
      <div class="pills">
        ${[['ar','ع'],['arcop','م'],['cop','ق'],['en','E']].map(([l, ch]) => `<button data-l="${l}" title="${t({ar:'arabic',arcop:'arcop',cop:'coptic',en:'english'}[l])}"
          class="${visible.includes(l) ? 'on' : ''}" aria-pressed="${visible.includes(l)}" ${langs.includes(l) ? '' : 'disabled'}>${ch}</button>`).join('')}
        <button id="minus" dir="ltr">A-</button><button id="plus" dir="ltr">A+</button><button id="fav" hidden></button>
      </div>
    </div>
    ${safeUrl(p.fileUrl) ? `<a class="btn" href="${esc(p.fileUrl)}" target="_blank" rel="noopener">📄 ${t('openBook')}</a>` : ''}
    ${sections}<div class="actions" id="around"></div>`;
  const m = /^bible_(\d+)_(\d+)$/.exec(p.id);
  if (m) C.getIndex('bible').then(all => {
    const at = all.findIndex(i => i.id === p.id), box = $('#around');
    if (at < 0 || !box) return;
    box.innerHTML = [[all[at - 1], '→ '], [all[at + 1], '← ']].filter(([i]) => i).map(([i, arrow]) => `<a class="btn" href="#/read/${esc(i.id)}">${arrow}${esc(i.title)}</a>`).join('');
  });
  app().querySelectorAll('[data-l]').forEach(btn => btn.onclick = () => {
    const l = btn.dataset.l;
    if (visible.length === 1 && visible[0] === l) return; // لازم لغة واحدة على الأقل
    savePrefs({ show:{ ...prefs.show, [l]: !visible.includes(l) } }); S.syncSettings(); reader(id);
  });
  if (toc.length > 1) bindToc();
  const resize = d => { savePrefs({ size: Math.min(34, Math.max(15, prefs.size + d)) }); S.syncSettings(); };
  $('#minus').onclick = () => resize(-2); $('#plus').onclick = () => resize(2);
  if (S.session.user) {
    let on = false;
    try { on = await S.isFavorite(p.id); } catch {}
    const b = $('#fav'); if (!b) return;
    const draw = () => { b.textContent = on ? '★' : '☆'; b.title = on ? t('unfav') : t('fav'); b.classList.toggle('on', on); };
    b.hidden = false; draw();
    b.onclick = async () => { try { await S.setFavorite(p, !on); on = !on; draw(); } catch { toast(t('error')); } };
  }
}

export async function search() {
  app().innerHTML = `<h1>${t('search')}</h1><input id="q" type="search" placeholder="${t('search')}"><div id="res" style="margin-top:12px"></div>`;
  const cats = await C.categories();
  const all = (await Promise.all(cats.map(c => C.getIndex(c.id)))).flat();
  const q = $('#q'); if (!q) return;
  const run = () => {
    const n = normalize(q.value.trim());
    $('#res').innerHTML = n ? rows(all.filter(i => normalize(i.title).includes(n)).slice(0, 100)) : '';
  };
  q.oninput = run; q.focus(); run();
}

export async function favorites() {
  if (!S.session.user) return account();
  const items = await S.favorites();
  app().innerHTML = `<h1>${t('favorites')}</h1>${rows(items)}`;
}

export async function downloads() {
  const [list, cats] = await Promise.all([C.downloads(), C.categories()]);
  app().innerHTML = `<h1>${t('downloads')}</h1>` + (list.map(d => {
    const c = cats.find(x => x.id === d.catId), s = c?.subs.find(x => x.id === d.subId);
    return `<div class="row"><a href="#/s/${esc(d.catId)}/${esc(d.subId)}">${esc(c ? label(c) : d.catId)} — ${esc(s ? label(s) : d.subId)} (${d.items.length})</a></div>`;
  }).join('') || empty());
}

export async function account() {
  const u = S.session.user;
  if (!S.auth_ready()) { app().innerHTML = `<div class="box">${t('setup')}</div>${settingsHtml()}`; return bindSettings(); }
  if (!u) {
    app().innerHTML = `<h1>${t('login')}</h1><form class="box" id="f">
      <label>${t('name')} (${t('register')})</label><input name="name" autocomplete="name">
      <label>${t('email')}</label><input name="email" type="email" required autocomplete="email">
      <label>${t('password')}</label><input name="password" type="password" minlength="6" autocomplete="current-password">
      <div class="actions"><button class="btn" value="in">${t('login')}</button><button class="btn alt" value="up">${t('register')}</button>
      <button class="btn alt" value="reset">${t('forgot')}</button></div></form>${settingsHtml()}`;
    $('#f').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, a = e.submitter?.value || 'in', email = f.email.value.trim(), pass = f.password.value;
      try {
        if (a === 'reset') { await S.resetPassword(email); return toast(t('resetSent')); }
        if (a === 'up') await S.register(f.elements.name.value.trim() || email.split('@')[0], email, pass);
        else await S.signIn(email, pass);
        location.hash = '#/';
      } catch (err) { toast(t('error') + ': ' + (err.code || err.message)); }
    };
    return bindSettings();
  }
  app().innerHTML = `<h1>${t('account')}</h1><div class="box"><b>${esc(u.displayName || '')}</b><br><span class="muted">${esc(u.email)}</span>
    <div class="actions"><button class="btn alt" id="out">${t('logout')}</button></div></div>
    <form class="box" id="sg"><label>${t('suggest')}</label><textarea required maxlength="2000"></textarea>
    <div class="actions"><button class="btn">${t('send')}</button></div></form>${settingsHtml()}`;
  $('#out').onclick = async () => { await S.signOut(); location.hash = '#/'; };
  $('#sg').onsubmit = async e => {
    e.preventDefault();
    try { await S.sendSuggestion(e.target.querySelector('textarea').value.trim()); e.target.reset(); toast(t('sent')); }
    catch { toast(t('error')); }
  };
  bindSettings();
}

const opt = (v, cur, txt) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${txt}</option>`;
const settingsHtml = () => `<div class="box"><h2>${t('settings')}</h2>
  <label>${t('theme')}</label><select id="theme">${opt('light', prefs.theme, t('light'))}${opt('warm', prefs.theme, t('warm'))}${opt('dark', prefs.theme, t('dark'))}</select>
  <label>${t('language')}</label><select id="lang">${opt('ar', prefs.lang, 'العربية')}${opt('en', prefs.lang, 'English')}</select></div>`;
function bindSettings() {
  $('#theme').onchange = e => { savePrefs({ theme: e.target.value }); S.syncSettings(); };
  $('#lang').onchange = e => { savePrefs({ lang: e.target.value }); S.syncSettings(); dispatchEvent(new Event('rerender')); };
}
export function notFound() { app().innerHTML = `<p class="muted center">${t('notFound')}</p>`; }
