import test, { before, beforeEach, after } from "node:test";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertFails as no, assertSucceeds as yes } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp, deleteField, Bytes, Timestamp, collection, getDocs, query, where, limit } from "firebase/firestore";

let env;
const ID = "8000000000000-abcdefgh", DAY = 86400000;
const db = (uid, extra = {}) => env.authenticatedContext(uid, { email: `${uid}@x.com`, email_verified: true, firebase: { sign_in_provider: "google.com" }, ...extra }).firestore();
const person = (name, status, role) => ({ name, email: `${name}@x.com`, status, role, createdAt: Timestamp.now() });
const idea = (o = {}) => ({ title: "T", description: "", authorUid: "ann", authorName: "ann", createdAt: Timestamp.now(), status: "voting", votes: {}, up: 0, down: 0, w: 10, h: 10, ...o });
const seed = (fn) => env.withSecurityRulesDisabled((c) => fn(c.firestore()));
const put = (o) => seed(async (d) => { await setDoc(doc(d, "ideas", ID), idea(o)); await setDoc(doc(d, "images", ID), { jpeg: Bytes.fromUint8Array(new Uint8Array(9)) }); });

before(async () => { env = await initializeTestEnvironment({ projectId: "demo-rules", firestore: { host: "127.0.0.1", port: 8080, rules: readFileSync("firestore.rules", "utf8") } }); });
beforeEach(async () => {
  await env.clearFirestore();
  await seed(async (d) => {
    for (const [n, s, r] of [["ann", "approved", "member"], ["bob", "approved", "member"], ["boss", "approved", "admin"], ["pat", "pending", "member"], ["bad", "blocked", "admin"]]) await setDoc(doc(d, "users", n), person(n, s, r));
  });
});
after(() => env.cleanup());

const post = (uid, { i = {}, size = 100, image = true, id = ID } = {}) => {
  const d = db(uid), b = writeBatch(d);
  b.set(doc(d, "ideas", id), idea({ authorUid: uid, authorName: uid, createdAt: serverTimestamp(), ...i }));
  if (image) b.set(doc(d, "images", id), { jpeg: Bytes.fromUint8Array(new Uint8Array(size)) });
  return b.commit();
};
const vote = (uid, change) => updateDoc(doc(db(uid), "ideas", ID), change);

test("outsiders, pending and blocked people see nothing", async () => {
  await put();
  await no(getDoc(doc(env.unauthenticatedContext().firestore(), "ideas", ID)));
  for (const u of ["new", "pat", "bad"]) {
    await no(getDoc(doc(db(u), "ideas", ID)));
    await no(getDoc(doc(db(u), "images", ID)));
    await no(post(u, { id: "8000000000001-abcdefgh" }));
  }
  await no(getDoc(doc(db("ann", { firebase: { sign_in_provider: "anonymous" } }), "ideas", ID)));
  await yes(getDoc(doc(db("ann"), "ideas", ID)));
});
test("email sign-in works like Google, once the address is confirmed", async () => {
  await put();
  const email = (o) => ({ firebase: { sign_in_provider: "password" }, ...o });
  await yes(getDoc(doc(db("ann", email()), "ideas", ID)));
  await no(getDoc(doc(db("ann", email({ email_verified: false })), "ideas", ID)));
  const me = { name: "New", email: "new@x.com", status: "pending", role: "member", createdAt: serverTimestamp() };
  await no(setDoc(doc(db("new", email({ email_verified: false })), "users", "new"), me));
  await yes(setDoc(doc(db("new", email()), "users", "new"), me));
});
test("joining only works as a pending member", async () => {
  const me = (o) => ({ name: "New", email: "new@x.com", status: "pending", role: "member", createdAt: serverTimestamp(), ...o });
  await no(setDoc(doc(db("new"), "users", "new"), me({ status: "approved" })));
  await no(setDoc(doc(db("new"), "users", "new"), me({ role: "admin" })));
  await no(setDoc(doc(db("new"), "users", "new"), me({ email: "boss@x.com" })));
  await no(setDoc(doc(db("new"), "users", "other"), me()));
  await yes(setDoc(doc(db("new"), "users", "new"), me()));
  await no(updateDoc(doc(db("new"), "users", "new"), { status: "approved" }));
});
test("only admins manage people, and never themselves", async () => {
  await no(updateDoc(doc(db("ann"), "users", "ann"), { role: "admin" }));
  await no(getDocs(collection(db("ann"), "users")));
  await no(updateDoc(doc(db("boss"), "users", "boss"), { role: "member" }));
  await no(updateDoc(doc(db("bad"), "users", "bad"), { status: "approved" }));
  await yes(updateDoc(doc(db("boss"), "users", "pat"), { status: "approved" }));
});
test("posting needs a matching photo and honest fields", async () => {
  await no(post("ann", { image: false }));
  await no(post("ann", { i: { up: 3 } }));
  await no(post("ann", { i: { authorUid: "bob" } }));
  await no(post("ann", { i: { authorName: "boss" } }));
  await no(post("ann", { i: { status: "approved" } }));
  await no(post("ann", { i: { createdAt: Timestamp.fromMillis(Date.now() + DAY) } }));
  await no(post("ann", { size: 409601 }));
  await no(post("ann", { i: { brand: "x".repeat(61) } }));
  await no(post("ann", { i: { model: 5 } }));
  await no(post("ann", { i: { extra: "x" } }));
  await yes(post("ann", { i: { brand: "Acme", model: "X200" }, id: "8000000000002-abcdefgh" }));
  await yes(post("ann"));
  await no(setDoc(doc(db("ann"), "images", ID), { jpeg: Bytes.fromUint8Array(new Uint8Array(5)) }));
});
test("votes count once and can change or be removed", async () => {
  await put();
  await no(vote("bob", { "votes.bob": 1, up: 2 }));
  await no(vote("bob", { up: 1 }));
  await no(vote("bob", { "votes.ann": 1, up: 1 }));
  await no(vote("bob", { "votes.bob": 5, up: 1 }));
  await no(vote("bob", { "votes.bob": 1, up: 1, title: "x" }));
  await yes(vote("bob", { "votes.bob": 1, up: 1 }));
  await no(vote("bob", { "votes.bob": 1, up: 2 }));
  await yes(vote("bob", { "votes.bob": -1, up: 0, down: 1 }));
  await yes(vote("bob", { "votes.bob": deleteField(), down: 0 }));
});
test("the vote that reaches the target must move the idea to review", async () => {
  await put({ votes: { a: 1, b: 1, c: 1, d: 1 }, up: 4 });
  await no(vote("bob", { "votes.bob": 1, up: 5 }));
  await yes(vote("bob", { "votes.bob": 1, up: 5, status: "review" }));
  await put();
  await no(vote("bob", { "votes.bob": 1, up: 1, status: "review" }));
  await yes(setDoc(doc(db("boss"), "config", "settings"), { threshold: 1, deleteAfterDays: 7 }));
  await yes(vote("bob", { "votes.bob": 1, up: 1, status: "review" }));
  await no(setDoc(doc(db("bob"), "config", "settings"), { threshold: 1, deleteAfterDays: 1 }));
  await no(setDoc(doc(db("boss"), "config", "settings"), { threshold: 0, deleteAfterDays: 7 }));
});
test("voting closes after a decision", async () => {
  await put({ status: "approved" });
  await no(vote("bob", { "votes.bob": 1, up: 1 }));
});
const wipe = (uid) => { const d = db(uid), b = writeBatch(d); b.delete(doc(d, "ideas", ID)); b.delete(doc(d, "images", ID)); return b.commit(); };
test("clean-up only removes ideas past the limit that never reached review", async () => {
  await put({ createdAt: Timestamp.fromMillis(Date.now() - 29 * DAY) });
  await no(wipe("bob"));
  await no(deleteDoc(doc(db("bob"), "images", ID)));
  await put({ createdAt: Timestamp.fromMillis(Date.now() - 31 * DAY), status: "review" });
  await no(wipe("bob"));
  await put({ createdAt: Timestamp.fromMillis(Date.now() - 31 * DAY) });
  await no(vote("bob", { "votes.bob": 1, up: 1 }));
  await yes(wipe("bob"));
  await put(); await yes(wipe("ann"));
  await put({ status: "review" }); await no(wipe("ann")); await yes(wipe("boss"));
});
test("cost and method stay with admins until approval", async () => {
  const r = { feasibility: "easy", items: [], method: "", timeframe: "", updatedBy: "boss", updatedAt: serverTimestamp() };
  await put({ status: "review" });
  await yes(setDoc(doc(db("boss"), "reviews", ID), r));
  await no(setDoc(doc(db("ann"), "reviews", ID), r));
  await no(getDoc(doc(db("ann"), "reviews", ID)));
  await no(updateDoc(doc(db("ann"), "ideas", ID), { status: "approved" }));
  await yes(updateDoc(doc(db("boss"), "ideas", ID), { status: "approved" }));
  await yes(getDoc(doc(db("ann"), "reviews", ID)));
  await no(updateDoc(doc(db("boss"), "ideas", ID), { status: "voting" }));
});
