const KEY = 'cop-prefs';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
export const prefs = { lang:'ar', theme:'dark', size:19, show:{ar:true,arcop:true,cop:true,en:true}, ...saved };
export function applyPrefs() {
  const r = document.documentElement;
  r.lang = prefs.lang; r.dir = prefs.lang === 'en' ? 'ltr' : 'rtl';
  r.dataset.theme = prefs.theme; r.style.setProperty('--size', prefs.size + 'px');
}
export function savePrefs(patch) {
  Object.assign(prefs, patch);
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch {}
  applyPrefs();
}
