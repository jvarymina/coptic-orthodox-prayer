import { $, toast } from './core/ui.js';
import { t } from './core/i18n.js';
import { applyPrefs } from './core/prefs.js';
import { configured, initFirebase } from './core/firebase.js';
import { session, setUserView, watchAuth } from './core/session.js';
import * as P from './views/pages.js';
import { katameros } from './views/katameros.js';
import { synaxarion } from './views/synaxarion.js';
import { closeDrawer } from './views/drawer.js';

const routes = { katameros, synaxarion, '':P.home, c:P.category, s:P.sub, read:P.reader, search:P.search, favorites:P.favorites, downloads:P.downloads, account:P.account };
const adminMode = () => session.isAdmin && !session.userView;

function chrome() {
  const tabs = [['#/','🏠','home'],['#/search','🔍','search'],['#/favorites','★','favorites'],['#/downloads','⬇','downloads'],['#/account','👤','account']];
  $('#tabs').innerHTML = tabs.map(([h,i,k]) => `<a href="${h}" class="${(location.hash || '#/') === h ? 'on' : ''}"><b>${i}</b>${t(k)}</a>`).join('');
  const inAdmin = location.hash.startsWith('#/admin') && adminMode();
  $('#tabs').hidden = inAdmin;
  document.body.classList.toggle('admin', inAdmin);
  const m = $('#mode');
  m.hidden = !session.isAdmin;
  m.textContent = adminMode() && location.hash.startsWith('#/admin') ? '👁 ' + t('toUser') : '🛠 ' + t('toAdmin');
  $('#install').textContent = t('install');
  $('#banner').textContent = !configured ? t('setup') : !navigator.onLine ? t('offline') : '';
}

let turn = 0;
async function render() {
  const mine = ++turn;
  chrome();
  closeDrawer();
  const [name = '', ...args] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  try {
    if (name === 'admin') {
      if (!adminMode()) return P.notFound();
      const { admin } = await import('./admin/admin.js');
      if (mine === turn) await admin(...args);
    } else await (routes[name] || P.notFound)(...args);
  } catch (e) { console.error(e); toast(t('error')); }
  if (mine !== turn) return;
  // عنوان الصفحة ينتقل للشريط العلوي
  const h1 = $('#app h1');
  $('#title').textContent = h1 ? h1.textContent : '☩ Coptic Orthodox Prayer';
  if (h1) h1.hidden = true;
  scrollTo(0, 0);
}

$('#back').onclick = () => history.length > 1 ? history.back() : location.hash = '#/';
$('#mode').onclick = () => {
  const goUser = location.hash.startsWith('#/admin') && !session.userView;
  setUserView(goUser);
  const target = goUser ? '#/' : '#/admin';
  location.hash === target ? render() : location.hash = target;
};

let promptEvent;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptEvent = e; $('#install').hidden = false; });
$('#install').onclick = async () => { promptEvent?.prompt(); $('#install').hidden = true; };
addEventListener('hashchange', render);
addEventListener('rerender', render);
addEventListener('online', render);
addEventListener('offline', render);

applyPrefs();
new ResizeObserver(() => document.documentElement.style.setProperty('--top', $('.bar').offsetHeight + 'px')).observe($('.bar'));
if ('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js').catch(()=>{});
try { await initFirebase(); } catch (e) { console.error(e); }
let first = true;
await watchAuth(() => {
  applyPrefs();
  if (first) { first = false; return; }
  render();
});
render();
