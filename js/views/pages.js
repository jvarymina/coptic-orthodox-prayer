import { $, esc, toast, normalize, safeUrl } from '../core/ui.js';
import { t, label } from '../core/i18n.js';
import { prefs, savePrefs } from '../core/prefs.js';
import * as C from '../core/content.js';
import * as S from '../core/session.js';

const app = () => $('#app');
const empty = () => `<p class="muted center">${t('empty')}</p>`;
const rows = items => items.map(i => `<div class="row"><a href="#/read/${esc(i.id)}">${esc(i.title)}</a></div>`).join('') || empty();

export async function home() {
  const [cats, last] = await Promise.all([C.categories(), S.remoteLast()]);
  app().innerHTML = (last ? `<div class="row">📌<a href="#/read/${esc(last.id)}">${t('continue')}: ${esc(last.title)}</a></div>` : '') +
    `<div class="grid">${cats.map(c => `<a class="tile" href="#/c/${esc(c.id)}"><b>${esc(c.icon)}</b>${esc(label(c))}</a>`).join('')}</div>`;
}

export async function category(catId) {
  const c = (await C.categories()).find(x => x.id === catId);
  if (!c) return notFound();
  app().innerHTML = `<h1>${esc(label(c))}</h1>` +
    (c.subs.map(s => `<div class="row"><a href="#/s/${esc(c.id)}/${esc(s.id)}">${esc(label(s))}</a></div>`).join('') || empty());
}

export async function sub(catId, subId) {
  const c = (await C.categories()).find(x => x.id === catId), s = c?.subs.find(x => x.id === subId);
  if (!s) return notFound();
  const items = (await C.getIndex(catId)).filter(i => i.sub === subId);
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

export async function reader(id) {
  const p = await C.getPrayer(id);
  if (!p) return notFound();
  S.saveLast({ id: p.id, title: p.title });
  const blocks = (p.blocks || []).map(b => `<div class="verse">${b.speaker ? `<span class="who">${esc(b.speaker)}</span>` : ''}${
    ['ar','cop','en'].filter(l => prefs.show[l] && b[l]).map(l => `<div lang="${l}">${esc(b[l])}</div>`).join('')}</div>`).join('');
  app().innerHTML = `<h1>${esc(p.title)}</h1>
    <div class="actions">
      ${['ar','cop','en'].map(l => `<label class="check"><input type="checkbox" data-l="${l}" ${prefs.show[l] ? 'checked' : ''}>${t({ar:'arabic',cop:'coptic',en:'english'}[l])}</label>`).join('')}
      <button class="btn alt" id="minus" dir="ltr">A-</button><button class="btn alt" id="plus" dir="ltr">A+</button>
      <button class="btn alt" id="fav" hidden></button>
    </div>
    ${safeUrl(p.fileUrl) ? `<a class="btn" href="${esc(p.fileUrl)}" target="_blank" rel="noopener">📄 ${t('openBook')}</a>` : ''}
    ${blocks}`;
  app().querySelectorAll('[data-l]').forEach(i => i.onchange = () => { savePrefs({ show:{ ...prefs.show, [i.dataset.l]: i.checked } }); S.syncSettings(); reader(id); });
  const resize = d => { savePrefs({ size: Math.min(34, Math.max(15, prefs.size + d)) }); S.syncSettings(); };
  $('#minus').onclick = () => resize(-2); $('#plus').onclick = () => resize(2);
  if (S.session.user) {
    let on = false;
    try { on = await S.isFavorite(p.id); } catch {}
    const b = $('#fav'); if (!b) return;
    const draw = () => b.textContent = (on ? '★ ' + t('unfav') : '☆ ' + t('fav'));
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
  <label>${t('theme')}</label><select id="theme">${opt('light', prefs.theme, t('light'))}${opt('dark', prefs.theme, t('dark'))}</select>
  <label>${t('language')}</label><select id="lang">${opt('ar', prefs.lang, 'العربية')}${opt('en', prefs.lang, 'English')}</select></div>`;
function bindSettings() {
  $('#theme').onchange = e => { savePrefs({ theme: e.target.value }); S.syncSettings(); };
  $('#lang').onchange = e => { savePrefs({ lang: e.target.value }); S.syncSettings(); dispatchEvent(new Event('rerender')); };
}
export function notFound() { app().innerHTML = `<p class="muted center">${t('notFound')}</p>`; }
