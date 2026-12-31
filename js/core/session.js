// حالة المستخدم الحالي وبياناته الخاصة
import { configured, au, auth, fs, ref, col, list, read } from './firebase.js';
import { prefs, savePrefs } from './prefs.js';

export const session = { user:null, isAdmin:false, userView:false };
try { session.userView = sessionStorage.getItem('userView') === '1'; } catch {}
export function setUserView(v) {
  session.userView = v;
  try { sessionStorage.setItem('userView', v ? '1' : ''); } catch {}
}

export const auth_ready = () => !!auth;
export function watchAuth(onChange) {
  if (!configured || !auth) { onChange(); return Promise.resolve(); }
  return new Promise(ready => au.onAuthStateChanged(auth, async user => {
    session.user = user; session.isAdmin = false;
    if (user) {
      try { session.isAdmin = !!(await read('admins', user.uid)); } catch {}
      try {
        const u = await read('users', user.uid);
        if (u?.settings) savePrefs(u.settings);
      } catch {}
    }
    onChange(); ready();
  }));
}

export const signIn = (e, p) => au.signInWithEmailAndPassword(auth, e, p);
export async function register(name, email, password) {
  const c = await au.createUserWithEmailAndPassword(auth, email, password);
  await au.updateProfile(c.user, { displayName: name });
  await fs.setDoc(ref('users', c.user.uid), { name, createdAt: fs.serverTimestamp() }, { merge:true });
}
export const signOut = () => au.signOut(auth);
export const resetPassword = e => au.sendPasswordResetEmail(auth, e);

const mine = (...p) => ['users', session.user.uid, ...p];
export const favorites = () => list(col(...mine('favorites')));
export const isFavorite = async id => !!(await read(...mine('favorites', id)));
export const setFavorite = (p, on) => on
  ? fs.setDoc(ref(...mine('favorites', p.id)), { title:p.title, at: fs.serverTimestamp() })
  : fs.deleteDoc(ref(...mine('favorites', p.id)));

// آخر مكان قراءة: محليًا دائمًا، وعلى الحساب إن وجد
export function lastRead() { try { return JSON.parse(localStorage.getItem('last')); } catch { return null; } }
export function saveLast(entry) {
  try { localStorage.setItem('last', JSON.stringify(entry)); } catch {}
  if (session.user && navigator.onLine) fs.setDoc(ref('users', session.user.uid), { lastRead: entry }, { merge:true }).catch(()=>{});
}
export function syncSettings() {
  if (session.user) fs.setDoc(ref('users', session.user.uid), { settings: prefs }, { merge:true }).catch(()=>{});
}
export async function remoteLast() {
  if (!session.user) return lastRead();
  try { return (await read('users', session.user.uid))?.lastRead || lastRead(); } catch { return lastRead(); }
}
export const sendSuggestion = text => fs.addDoc(col('suggestions'),
  { text, uid: session.user.uid, email: session.user.email, status:'new', at: fs.serverTimestamp() });
