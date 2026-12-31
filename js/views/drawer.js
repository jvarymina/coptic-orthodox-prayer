// القايمة الجانبية: الحساب، والأقسام المطوية، والمظهر
import { $, esc } from '../core/ui.js';
import { t, label } from '../core/i18n.js';
import { prefs, savePrefs } from '../core/prefs.js';
import { categories } from '../core/content.js';
import { session, syncSettings } from '../core/session.js';

const box = $('#drawer'), shade = $('#shade');
export function closeDrawer() { box.classList.remove('open'); shade.hidden = true; box.inert = true; }
export async function openDrawer() {
  const cats = await categories();
  const u = session.user;
  box.innerHTML = `<div class="head"><div class="top"><b>${t('appName')}</b><button id="moon" aria-label="${t('theme')}">${prefs.theme === 'dark' ? '☀' : '☾'}</button></div>
      <a class="account" href="#/account"><span>👤</span><div><b>${esc(u ? u.displayName || u.email : t('login'))}</b><small>${esc(u ? u.email : t('loginHint'))}</small></div></a></div>
    <p class="muted">${t('sections')}</p>
    ${cats.map(c => `<details name="acc"><summary><i>${esc(c.icon)}</i>${esc(label(c))}</summary>
      ${c.subs.map(s => `<a href="#/s/${esc(c.id)}/${esc(s.id)}">${esc(label(s))}</a>`).join('')}</details>`).join('')}
    <details name="acc"><summary><i>⚙️</i>${t('settings')}</summary>
      <a href="#/account">${t('settingsHint')}</a><a href="#/favorites">${t('favorites')}</a><a href="#/downloads">${t('downloads')}</a></details>`;
  box.inert = false; box.classList.add('open'); shade.hidden = false;
  $('#moon').onclick = () => { savePrefs({ theme: prefs.theme === 'dark' ? 'light' : 'dark' }); syncSettings(); openDrawer(); };
  box.onclick = e => { if (e.target.closest('a')) closeDrawer(); };
}
$('#burger').onclick = openDrawer;
shade.onclick = closeDrawer;
addEventListener('keydown', e => e.key === 'Escape' && closeDrawer());
