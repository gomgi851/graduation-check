// Google 로그인과 계정별 기록 보관(Firebase). 접근 권한은 firestore.rules가 지킨다.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import { doc, getDoc, getFirestore, runTransaction, serverTimestamp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore-lite.js';
import { firebaseConfig } from './firebase-config.js';

const app = initializeApp(firebaseConfig), auth = getAuth(app), db = getFirestore(app);
auth.languageCode = 'ko';
const textOf = snapshot => snapshot.exists() ? snapshot.data().record : null;

export const watchUser = callback => onAuthStateChanged(auth, callback);
export function login() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, provider);
}
export const logout = () => signOut(auth);

export const load = async uid => textOf(await getDoc(doc(db, 'records', uid)));
export const commit = (uid, expected, record) => runTransaction(db, async t => {
  const ref = doc(db, 'records', uid);
  if (textOf(await t.get(ref)) !== expected) return false;
  t.set(ref, { record, updatedAt: serverTimestamp() });
  return true;
});
