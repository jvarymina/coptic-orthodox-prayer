// الملف الوحيد الذي يتعامل مع Firebase مباشرة
import { firebaseConfig } from '../firebase-config.js';
const V = 'https://www.gstatic.com/firebasejs/10.12.5/';
export const configured = !!firebaseConfig.apiKey;
export let fs, db, au, auth;
export async function initFirebase() {
  if (!configured) return false;
  const [app, a, f] = await Promise.all(['firebase-app.js','firebase-auth.js','firebase-firestore.js'].map(n => import(V + n)));
  const instance = app.initializeApp(firebaseConfig);
  au = a; fs = f; auth = a.getAuth(instance); db = f.getFirestore(instance);
  return true;
}
export const ref = (...p) => fs.doc(db, ...p);
export const col = (...p) => fs.collection(db, ...p);
export const list = async q => (await fs.getDocs(q)).docs.map(d => ({ id: d.id, ...d.data() }));
export const read = async (...p) => { const d = await fs.getDoc(ref(...p)); return d.exists() ? { id: d.id, ...d.data() } : null; };
