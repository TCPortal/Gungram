import { firebaseConfig, emulators } from "./firebase-settings.js";
const CDN = "https://www.gstatic.com/firebasejs/12.19.0";
const { initializeApp } = await import(`${CDN}/firebase-app.js`);
const A = await import(`${CDN}/firebase-auth.js`);
const F = await import(`${CDN}/firebase-firestore.js`);

const app = initializeApp(firebaseConfig);
const auth = A.getAuth(app);
const db = F.initializeFirestore(app, {
  localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }),
});
if (emulators) {
  A.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  F.connectFirestoreEmulator(db, "127.0.0.1", 8080);
}

const DAY = 86400000;
const urls = new Map();
const ideaRef = (id) => F.doc(db, "ideas", id);
const imageRef = (id) => F.doc(db, "images", id);
const reviewRef = (id) => F.doc(db, "reviews", id);
// Ids count down over time, so the database's own id order is newest first
// and no custom index has to be set up.
const idAt = (ms) => String(9999999999999 - ms);
const toIdea = (snap) => {
  const d = snap.data({ serverTimestamps: "estimate" });
  return { ...d, id: snap.id, createdAt: d.createdAt.toMillis() };
};

export const demo = false;
export const mailDomain = firebaseConfig.authDomain; // where Firebase sends its emails from

let enter = () => {};
export function onSession(callback, onError) {
  let stop = () => {};
  let turn = 0;
  enter = async (user) => {
    const mine = ++turn;
    stop();
    stop = () => {};
    if (!user) return callback({ state: "signedout" });
    // An admin approves people by their address, so it has to be proven first.
    if (!user.emailVerified) return callback({ state: "verify", user: { email: user.email } });
    // The saved sign-in can still say "not confirmed" for up to an hour after the link
    // is used, and the access rules go by that, so get a new one.
    try {
      if (!(await user.getIdTokenResult()).claims.email_verified) await user.getIdToken(true);
    } catch (e) { console.warn("Couldn't refresh the sign-in", e); } // offline: carry on with saved data
    if (mine !== turn) return;
    const ref = F.doc(db, "users", user.uid);
    const refused = (e) => (e.code === "permission-denied"
      ? callback({ state: "refused", user: { email: user.email } }) : onError(e));
    stop = F.onSnapshot(ref, { includeMetadataChanges: true }, (snap) => {
      if (!snap.exists()) {
        if (snap.metadata.fromCache) return;
        F.setDoc(ref, {
          name: (user.displayName || user.email).slice(0, 100),
          email: user.email,
          status: "pending",
          role: "member",
          createdAt: F.serverTimestamp(),
        }).catch(refused);
        return;
      }
      const d = snap.data();
      callback({
        state: d.status === "approved" ? "member" : d.status,
        user: { uid: user.uid, name: d.name, email: d.email, role: d.role },
      });
    }, refused);
  };
  A.onAuthStateChanged(auth, (user) => enter(user));
}

export const signIn = () => {
  const provider = new A.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return A.signInWithPopup(auth, provider);
};

const back = () => ({ url: location.origin + location.pathname });
export const signInEmail = (email, password) => A.signInWithEmailAndPassword(auth, email, password);
export async function signUpEmail(name, email, password) {
  const { user } = await A.createUserWithEmailAndPassword(auth, email, password);
  await A.updateProfile(user, { displayName: name });
  await A.sendEmailVerification(user, back());
}
export const resetPassword = (email) => A.sendPasswordResetEmail(auth, email, back());
export const resendEmail = () => A.sendEmailVerification(auth.currentUser, back());
// Resolves to true, and opens the page, once the link in the email has been used.
export async function checkEmail() {
  const user = auth.currentUser;
  if (!user) return false;
  await user.reload();
  if (!user.emailVerified) return false;
  await enter(user);
  return true;
}

export async function signOut() {
  await A.signOut(auth);
  // Remove cached ideas and photos, in case this is a shared computer.
  await F.terminate(db);
  await F.clearIndexedDbPersistence(db).catch(() => {});
  location.reload();
}

export const watchSettings = (callback, onError) =>
  F.onSnapshot(F.doc(db, "config", "settings"), (s) =>
    callback({ threshold: 5, deleteAfterDays: 30, ...s.data() }), onError);

export const saveSettings = (s) => F.setDoc(F.doc(db, "config", "settings"), s);

export const watchIdeas = (status, count, callback, onError) =>
  F.onSnapshot(
    F.query(F.collection(db, "ideas"), F.where("status", "==", status), F.limit(count)),
    (snap) => callback(snap.docs.map(toIdea)), onError);

export function imageUrl(id) {
  if (!urls.has(id)) {
    const load = (async () => {
      const snap = await F.getDocFromCache(imageRef(id)).catch(() => F.getDoc(imageRef(id)));
      if (!snap.exists()) throw new Error("This photo is no longer available.");
      return URL.createObjectURL(new Blob([snap.data().jpeg.toUint8Array()], { type: "image/jpeg" }));
    })();
    load.catch(() => urls.delete(id));
    urls.set(id, load);
  }
  return urls.get(id);
}

export async function addIdea({ title, brand, model, description, photo, user }) {
  const jpeg = F.Bytes.fromUint8Array(new Uint8Array(await photo.blob.arrayBuffer()));
  const post = async (text) => {
    const id = `${idAt(Date.now())}-${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`;
    const batch = F.writeBatch(db);
    batch.set(ideaRef(id), {
      ...text, w: photo.w, h: photo.h,
      authorUid: user.uid, authorName: user.name,
      createdAt: F.serverTimestamp(), status: "voting", votes: {}, up: 0, down: 0,
    });
    batch.set(imageRef(id), { jpeg });
    await batch.commit();
    return id;
  };
  const make = { ...(brand && { brand }), ...(model && { model }) };
  try {
    return await post({ title, ...make, description });
  } catch (e) {
    // Access rules published before Brand and Model existed refuse those fields.
    // Until the current rules are published, keep them as the first lines of the comments.
    if (e.code !== "permission-denied" || !(brand || model)) throw e;
    const lines = [brand && `Brand: ${brand}`, model && `Model: ${model}`, description].filter(Boolean).join("\n");
    if (lines.length > 1000) throw new Error("Please shorten the comments a little, then post again.");
    return post({ title, description: lines });
  }
}

export const vote = (id, value, user) =>
  F.runTransaction(db, async (tx) => {
    const [snap, settings] = [await tx.get(ideaRef(id)), await tx.get(F.doc(db, "config", "settings"))];
    if (!snap.exists()) throw new Error("This idea was removed.");
    const d = snap.data();
    const was = d.votes[user.uid] || 0;
    const up = d.up + (value === 1) - (was === 1);
    const down = d.down + (value === -1) - (was === -1);
    const threshold = settings.exists() ? settings.data().threshold : 5;
    const status = d.status === "voting" && up >= threshold ? "review" : d.status;
    tx.update(ideaRef(id), {
      [`votes.${user.uid}`]: value || F.deleteField(), up, down, status,
    });
    return { promoted: status !== d.status };
  });

export function deleteIdea(idea) {
  const batch = F.writeBatch(db);
  batch.delete(ideaRef(idea.id));
  batch.delete(imageRef(idea.id));
  if (idea.status !== "voting") batch.delete(reviewRef(idea.id));
  return batch.commit();
}

export const setStatus = (id, status) => F.updateDoc(ideaRef(id), { status });

export async function getReview(id) {
  const snap = await F.getDoc(reviewRef(id));
  return snap.exists() ? snap.data() : null;
}
export const saveReview = (id, review, user) =>
  F.setDoc(reviewRef(id), { ...review, updatedBy: user.name, updatedAt: F.serverTimestamp() });

export const watchPeople = (callback, onError) =>
  F.onSnapshot(F.collection(db, "users"), (snap) =>
    callback(snap.docs.map((d) => ({ uid: d.id, ...d.data() }))), onError);
export const setPerson = (uid, change) => F.updateDoc(F.doc(db, "users", uid), change);

// Automatic clean-up: runs whenever a member has the page open.
export async function sweep(days) {
  const snap = await F.getDocsFromServer(F.query(
    F.collection(db, "ideas"),
    F.where("status", "==", "voting"),
    F.where(F.documentId(), ">", idAt(Date.now() - days * DAY)),
    F.limit(25)));
  await Promise.allSettled(snap.docs.map((d) => deleteIdea(toIdea(d))));
}
