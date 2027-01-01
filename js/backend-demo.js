// Sample data held in memory. Used until Firebase is connected, or with ?demo.
const DAY = 86400000;
const me = { uid: "me", name: "You", email: "you@example.com", role: "admin" };
const svg = (bg, body) => "data:image/svg+xml," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800"><rect width="800" height="800" fill="${bg}"/>${body}</svg>`);

const art = {
  firepit: svg("#263a52", `<circle cx="640" cy="150" r="54" fill="#f3e6c0"/><path d="M0 520Q220 430 430 500T800 470V800H0z" fill="#1a2b3e"/><ellipse cx="400" cy="672" rx="270" ry="42" fill="#101c29"/>
    <path d="M400 230C470 330 520 380 505 470 498 530 455 560 400 560S300 530 296 470C292 400 350 370 400 230z" fill="#ee7a2c"/><path d="M405 350C445 410 462 440 455 490 448 530 430 552 400 552S350 530 348 490C346 446 385 420 405 350z" fill="#ffd36a"/>
    <path d="M180 530H620L560 668H240z" fill="#59636d"/><path d="M430 530H620L560 668H430z" fill="#444d56"/><rect x="164" y="512" width="472" height="30" rx="8" fill="#7d8892"/>
    <g fill="#ee7a2c"><path d="M270 575h36l-8 58h-22zM345 575h36v58h-32zM420 575h36l-4 58h-32zM495 575h36l-14 58h-22z"/></g>`),
  sign: svg("#b8583a", `<g stroke="#a04a2f" stroke-width="6"><path d="M0 130H800M0 260H800M0 390H800M0 520H800M0 650H800M130 0V130M400 0V130M670 0V130M260 130V260M530 130V260M130 260V390M400 260V390M670 260V390M260 390V520M530 390V520M130 520V650M400 520V650M670 520V650M260 650V800M530 650V800"/></g>
    <circle cx="418" cy="418" r="252" fill="#7c351f"/><circle cx="400" cy="400" r="252" fill="#22272b"/><circle cx="400" cy="400" r="222" fill="none" stroke="#e8e2d4" stroke-width="10"/>
    <path d="M232 420h32l34-68h204l44 68h22q14 0 14 16v44H232z" fill="#e8e2d4"/><path d="M318 372h76v48H294zM410 372h78l30 48H410z" fill="#22272b"/><g fill="#22272b" stroke="#e8e2d4" stroke-width="14"><circle cx="312" cy="482" r="36"/><circle cx="496" cy="482" r="36"/></g>
    <path d="M250 560H550" stroke="#e8e2d4" stroke-width="10"/>`),
  bench: svg("#a9cfe0", `<path d="M0 470Q200 400 400 450T800 430V800H0z" fill="#6f9a58"/><path d="M0 600H800V800H0z" fill="#d6c7a5"/><ellipse cx="400" cy="702" rx="310" ry="26" fill="#b9a983"/>
    <g fill="#8a5a33"><rect x="120" y="330" width="560" height="42" rx="6"/><rect x="120" y="386" width="560" height="42" rx="6"/><rect x="96" y="500" width="608" height="38" rx="6"/></g><rect x="96" y="538" width="608" height="14" fill="#6b4322"/>
    <g fill="#2b3035"><path d="M150 320h24v380h-24zM626 320h24v380h-24zM100 552h22v148h-22zM678 552h22v148h-22z"/></g><g fill="#a87344"><rect x="120" y="330" width="560" height="10" rx="5"/><rect x="120" y="386" width="560" height="10" rx="5"/><rect x="96" y="500" width="608" height="10" rx="5"/></g>`),
  shelf: svg("#e6ded0", `<rect y="700" width="800" height="100" fill="#b98d5f"/><g fill="none" stroke="#3a4046" stroke-width="22"><path d="M170 90V640M630 90V640"/></g><g fill="#3a4046"><circle cx="170" cy="90" r="24"/><circle cx="630" cy="90" r="24"/><circle cx="170" cy="640" r="24"/><circle cx="630" cy="640" r="24"/></g>
    <g fill="#8b5a30"><rect x="100" y="230" width="600" height="34" rx="4"/><rect x="100" y="410" width="600" height="34" rx="4"/><rect x="100" y="590" width="600" height="34" rx="4"/></g><g fill="#6d4421"><rect x="100" y="254" width="600" height="10"/><rect x="100" y="434" width="600" height="10"/><rect x="100" y="614" width="600" height="10"/></g>
    <path d="M230 120h34v110h-34z" fill="#1f5c99"/><path d="M266 100h28v130h-28z" fill="#c8452f"/><path d="M296 130h40v100h-40z" fill="#e2b23c"/><path d="M480 180h90l-12 50h-66z" fill="#d97a4a"/><path d="M525 180Q470 150 480 105 520 120 525 180 530 110 575 100 585 150 525 180" fill="#4d8a4c"/>
    <circle cx="290" cy="365" r="45" fill="#4a7f93"/><rect x="440" y="340" width="130" height="70" rx="6" fill="#d3c19c"/><path d="M250 500h110v90H250z" fill="#59636d"/><path d="M470 520h38v70h-38zM515 500h30v90h-30z" fill="#7d4b8a"/>`),
  bikerack: svg("#f0c04c", `<path d="M0 560H800V800H0z" fill="#8d9297"/><path d="M0 560H800V580H0z" fill="#74797e"/><g fill="none" stroke="#24313d" stroke-width="26"><path d="M120 690V400a70 70 0 01140 0V690M330 690V400a70 70 0 01140 0V690M540 690V400a70 70 0 01140 0V690"/></g>
    <g fill="none" stroke="#1d5fa8" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"><path d="M240 560L330 420H500L400 560zM330 420L400 560M320 385L330 420M500 420L560 560M490 370L500 420M490 370H540"/></g><path d="M285 382H355" stroke="#24313d" stroke-width="18" stroke-linecap="round"/>
    <g fill="none" stroke="#111a22" stroke-width="14"><circle cx="240" cy="560" r="98"/><circle cx="560" cy="560" r="98"/></g>`),
  table: svg("#34424a", `<path d="M0 560H800V800H0z" fill="#8a6a4c"/><g stroke="#785a3e" stroke-width="5"><path d="M0 640H800M0 720H800"/></g><ellipse cx="400" cy="712" rx="300" ry="28" fill="#674c33"/>
    <path d="M110 390H690L730 450H70z" fill="#b57a42"/><path d="M340 390H470Q430 420 480 450H310Q370 420 340 390z" fill="#2a94a8"/><path d="M365 390H440Q410 420 445 450H350Q392 420 365 390z" fill="#57bccb"/><rect x="70" y="450" width="660" height="26" fill="#8c5a2c"/><path d="M310 450H480V476H310z" fill="#1f7687"/>
    <g fill="none" stroke="#14191d" stroke-width="22"><path d="M170 476L130 700H270L230 476M570 476L530 700H670L630 476"/></g><path d="M400 0V170" stroke="#14191d" stroke-width="8"/><path d="M330 240Q340 160 400 160T470 240z" fill="#e6b84a"/><ellipse cx="400" cy="240" rx="70" ry="12" fill="#fff0bd"/>`),
};

const now = Date.now();
const votes = (up, down, mine) => {
  const v = {};
  for (let i = 0; i < up; i++) v["u" + i] = 1;
  for (let i = 0; i < down; i++) v["d" + i] = -1;
  if (mine) v.me = mine;
  return v;
};
const seed = (n, image, title, description, authorName, days, up, down, mine, status = "voting") => ({
  id: "demo-" + n, image, title, description, authorName, authorUid: "x" + n, w: 800, h: 800,
  createdAt: now - days * DAY, status, votes: votes(up, down, mine),
  up: up + (mine === 1), down: down + (mine === -1),
});
let ideas = [
  seed(1, art.firepit, "Laser-cut steel fire pit", "Quarter-inch plate, bolts flat for shipping. The side slots could be swapped for a customer's logo.", "Sam", 0.1, 2, 1, 0),
  seed(2, art.table, "River table with teal epoxy", "Walnut slabs with a poured centre and welded trapezoid legs.", "Riley", 0.8, 1, 0, 0),
  seed(3, art.bikerack, "Storefront bike rack", "Three hoops, powder coated. Would look great out front of the shop.", "Jordan", 3, 4, 2, -1),
  seed(4, art.shelf, "Pipe and plank shelving", "Black pipe with reclaimed boards. Easy to size for any wall.", "Casey", 9, 2, 0, 1),
  seed(7, art.bench, "Two-seat porch bench", "A shorter bench for a front porch, same flat bar frame.", "Alex", 6, 3, 1, 0),
  seed(8, art.sign, "Garage name sign", "Round plasma cut sign with the family name around the edge.", "Morgan", 12, 0, 0, 0),
  seed(5, art.sign, "Round truck sign", "Two-layer plasma cut sign with standoffs so it casts a shadow.", "Morgan", 5, 7, 1, 1, "review"),
  seed(6, art.bench, "Park bench with steel frame", "Oak slats on a flat bar frame, no visible fasteners.", "Alex", 16, 6, 0, 1, "approved"),
];
const reviews = new Map([
  ["demo-5", { feasibility: "doable", items: [{ name: "Steel sheet", cost: 85 }, { name: "Paint and standoffs", cost: 40 }], method: "", timeframe: "", updatedBy: "You" }],
  ["demo-6", { feasibility: "easy", items: [{ name: "Oak boards", cost: 140 }, { name: "Flat bar steel", cost: 65 }, { name: "Finish and hardware", cost: 35 }],
    method: "Cut and weld both end frames.\nPlane, sand and oil the slats.\nFix the slats from underneath.", timeframe: "2 weekends", updatedBy: "You" }],
]);
let people = [
  { uid: "p1", name: "Taylor (sample)", email: "taylor@example.com", status: "pending", role: "member" },
  { ...me, status: "approved" },
  { uid: "p2", name: "Sam (sample)", email: "sam@example.com", status: "approved", role: "member" },
];
let settings = { threshold: 5, deleteAfterDays: 30 };

const listeners = new Set();
const watch = (read, callback) => {
  const run = () => callback(structuredClone(read()));
  listeners.add(run);
  queueMicrotask(run);
  return () => listeners.delete(run);
};
const changed = () => listeners.forEach((run) => run());
const find = (id) => ideas.find((i) => i.id === id);

export const demo = true;
let session;
export const onSession = (callback) => { session = callback; signIn(); };
export const signIn = async () => session({ state: "member", user: me });
export const signInEmail = signIn;
export const signUpEmail = signIn;
export const resetPassword = async () => {};
export const signOut = async () => session({ state: "signedout" });
export const watchSettings = (cb) => watch(() => settings, cb);
export const saveSettings = async (s) => { settings = s; changed(); };
export const watchIdeas = (status, count, cb) =>
  watch(() => ideas.filter((i) => i.status === status).sort((a, b) => b.createdAt - a.createdAt).slice(0, count), cb);
export const imageUrl = async (id) => find(id).image;
export async function addIdea({ title, brand, model, description, photo, user }) {
  const id = "demo-" + Date.now();
  ideas.push({ id, title, brand, model, description, image: URL.createObjectURL(photo.blob), w: photo.w, h: photo.h, authorUid: user.uid,
    authorName: user.name, createdAt: Date.now(), status: "voting", votes: {}, up: 0, down: 0 });
  changed();
  return id;
}
export async function vote(id, value) {
  const i = find(id);
  const was = i.votes.me || 0;
  i.up += (value === 1) - (was === 1);
  i.down += (value === -1) - (was === -1);
  if (value) i.votes.me = value; else delete i.votes.me;
  const promoted = i.status === "voting" && i.up >= settings.threshold;
  if (promoted) i.status = "review";
  changed();
  return { promoted };
}
export const deleteIdea = async (idea) => { ideas = ideas.filter((i) => i.id !== idea.id); changed(); };
export const setStatus = async (id, status) => { find(id).status = status; changed(); };
export const getReview = async (id) => structuredClone(reviews.get(id) || null);
export const saveReview = async (id, r, user) => { reviews.set(id, structuredClone({ ...r, updatedBy: user.name })); };
export const watchPeople = (cb) => watch(() => people, cb);
export const setPerson = async (uid, change) => { Object.assign(people.find((p) => p.uid === uid), change); changed(); };
export const sweep = async () => {};
