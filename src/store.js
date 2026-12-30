import { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, onAuthStateChanged, signInWithEmailAndPassword, signOut, connectAuthEmulator } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, connectFirestoreEmulator, collection, doc, onSnapshot, setDoc, deleteDoc } from 'firebase/firestore';
import { tonight, addDays, birthdayPlush, suggestions } from './logic.js';

export const createStore = (config, on) => (config ? cloudStore(config, on) : demoStore(on));

function cloudStore(config, on) {
  const app = initializeApp(config);
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  const db = initializeFirestore(app, { localCache: persistentLocalCache() });
  if (config.emulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  let stop = [];
  onAuthStateChanged(auth, user => {
    stop.forEach(f => f()); stop = [];
    on.user(user);
    if (!user) return;
    stop = [
      onSnapshot(collection(db, 'plush'), s => on.plush(s.docs.map(d => ({ ...d.data(), id: d.id }))), on.error),
      onSnapshot(collection(db, 'nights'), s => on.nights(Object.fromEntries(s.docs.map(d => [d.id, d.data().ids]))), on.error)
    ];
  });
  // Nicht auf den Server warten: ohne Netz wird später abgeglichen.
  const send = p => { p.catch(on.error); };
  return {
    login: (email, pw) => signInWithEmailAndPassword(auth, email, pw),
    logout: () => signOut(auth),
    savePlush: ({ id, ...data }) => send(setDoc(id ? doc(db, 'plush', id) : doc(collection(db, 'plush')), data)),
    deletePlush: id => send(deleteDoc(doc(db, 'plush', id))),
    saveNight: (k, ids) => send(setDoc(doc(db, 'nights', k), { ids })),
    clearNight: k => send(deleteDoc(doc(db, 'nights', k)))
  };
}

// Demo: Beispieldaten, nur auf diesem Gerät.
function demoStore(on) {
  const KEY = 'bettgefluester-demo';
  let data = null;
  try { data = JSON.parse(localStorage.getItem(KEY)); } catch { /* kein Speicher verfügbar */ }
  if (!data) {
    const names = ['Bruno', 'Emma', 'Flöckli', 'Oskar', 'Mimi', 'Paulchen', 'Schnuff', 'Lotte', 'Balu', 'Hopsi', 'Karlo', 'Pünktli', 'Zottel'];
    const today = tonight(), t = addDays(today, 5);
    const plush = names.map((name, i) => {
      const d = addDays(t, i * 28);
      return { id: `demo${i}`, name, year: 2012 + i, month: +d.slice(5, 7), day: +d.slice(8), photo: null };
    });
    const nights = {};
    for (let k = addDays(today, -40); k < today; k = addDays(k, 1)) {
      const b = birthdayPlush(plush, k);
      nights[k] = b.length ? b.map(p => p.id) : [suggestions(plush, nights, k)[0].id];
    }
    data = { plush, nights };
  }
  const push = () => {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* egal in der Demo */ }
    on.plush([...data.plush]); on.nights({ ...data.nights });
  };
  setTimeout(() => { on.user({ demo: true }); push(); });
  return {
    savePlush: p => { data.plush = p.id ? data.plush.map(x => (x.id === p.id ? p : x)) : [...data.plush, { ...p, id: `demo${Date.now()}` }]; push(); },
    deletePlush: id => { data.plush = data.plush.filter(p => p.id !== id); push(); },
    saveNight: (k, ids) => { data.nights[k] = ids; push(); },
    clearNight: k => { delete data.nights[k]; push(); }
  };
}
