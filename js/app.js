import { firebaseConfig } from "./firebase-settings.js";
import { shrink } from "./image.js";
import { T, C, WORDS } from "./logo.js";

const useDemo = !firebaseConfig.apiKey || new URLSearchParams(location.search).has("demo");
let api;

// ---------- small helpers ----------
const PATHS = {
  swap: "M7 3L2.500 8H6v9h2V8h3.500L7 3zm10 18l4.500-5H18V7h-2v9h-3.500L17 21z",
  thumb: "M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z",
  plus: "M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z",
  check: "M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z",
  clock: "M12 2a10 10 0 100 20 10 10 0 000-20zm0 18a8 8 0 110-16 8 8 0 010 16zm1-13h-2v6l5 3 1-1.7-4-2.3V7z",
  shield: "M12 1L3 5v6c0 5.5 3.8 10.7 9 12 5.200-1.300 9-6.500 9-12V5l-9-4zm-1.500 16L6 12.500l1.400-1.400 3.100 3.100 6.100-6.100L18 9.500 10.500 17z",
  more: "M6 10a2 2 0 100 4 2 2 0 000-4zm6 0a2 2 0 100 4 2 2 0 000-4zm6 0a2 2 0 100 4 2 2 0 000-4z",
  close: "M19 6.400L17.600 5 12 10.600 6.400 5 5 6.400 10.600 12 5 17.600 6.400 19 12 13.400 17.600 19 19 17.600 13.400 12z",
  expand: "M5 5h6v2H7v4H5V5zm8 0h6v6h-2V7h-4V5zM5 13h2v4h4v2H5v-6zm12 0h2v6h-6v-2h4v-4z",
  photo: "M21 19V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14c0 1.100.9 2 2 2h14a2 2 0 002-2zM8.500 13.500l2.500 3 3.500-4.500 4.500 6H5l3.500-4.500z",
  person: "M12 12a4 4 0 100-8 4 4 0 000 8zm0 2c-2.700 0-8 1.300-8 4v2h16v-2c0-2.700-5.300-4-8-4z",
};
const icon = (name, cls = "") => {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("class", `i ${cls}`);
  s.setAttribute("aria-hidden", "true");
  const p = document.createElementNS(s.namespaceURI, "path");
  p.setAttribute("d", PATHS[name]);
  s.append(p);
  return s;
};
const logoShape = (label, box, ...paths) => {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", box);
  s.setAttribute("class", "tc");
  if (label) { s.setAttribute("role", "img"); s.setAttribute("aria-label", label); } else s.setAttribute("aria-hidden", "true");
  for (const d of paths) {
    const p = document.createElementNS(s.namespaceURI, "path");
    p.setAttribute("d", d);
    p.setAttribute("fill-rule", "evenodd");
    s.append(p);
  }
  return s;
};
const mark = () => logoShape("", "0 0 456 344", T, C);
const logo = () => h("div.logo", {}, logoShape("Taylor Customs", "0 0 1204 344", T, C, WORDS), mark());
// Builds elements. Text always goes in as text, never as HTML.
const h = (tag, props = {}, ...kids) => {
  const [name, ...classes] = tag.split(".");
  const el = document.createElement(name || "div");
  if (classes.length) el.className = classes.join(" ");
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k in el && !k.includes("-")) el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...kids.flat().filter((k) => k != null && k !== false));
  return el;
};
const $ = (id) => document.getElementById(id);
const money = (n) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: n % 1 ? 2 : 0 });
const sum = (items) => items.reduce((t, i) => t + (Number(i.cost) || 0), 0);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const ago = (ms) => {
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (m < 2) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${plural(Math.round(m / 60), "hour")} ago`;
  if (m < 10080) return `${plural(Math.round(m / 1440), "day")} ago`;
  return new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric" });
};
const avatar = (name) => h("div.avatar", { "aria-hidden": "true" }, (name.trim()[0] || "?").toUpperCase());

function toast(text, action) {
  const box = $("toasts");
  // Sit above an open dialog, which would otherwise cover messages.
  const host = [...document.querySelectorAll("dialog[open]")].at(-1) || document.body;
  if (box.parentElement !== host) host.append(box);
  const el = h("div.toast", {}, h("span", {}, text));
  const close = () => { clearTimeout(timer); el.remove(); };
  if (action) el.append(h("button", { onclick: () => { close(); action.run(); } }, action.label));
  const timer = setTimeout(close, action ? 7000 : 4500);
  while (box.children.length > 1) box.firstChild.remove();
  box.append(el);
}
function explain(error) {
  const code = error?.code || "";
  if (/popup-closed|cancelled-popup/.test(code)) return null;
  console.error(error);
  if (/popup-blocked/.test(code)) return "Your browser blocked the sign-in window. Allow pop-ups for this page and try again.";
  if (/unauthorized-domain/.test(code)) return "This web address isn't on Firebase's list of authorized domains yet.";
  if (/email-already-in-use/.test(code)) return "That email already has an account. Sign in instead, or use the Google button if that's how you joined.";
  if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(code)) return "That email and password don't match. Try again, or reset your password.";
  if (/weak-password|password-does-not-meet/.test(code)) return "Pick a stronger password, with at least 8 characters.";
  if (/invalid-email/.test(code)) return "Check the email address. It doesn't look right.";
  if (/too-many-requests/.test(code)) return "Too many tries. Wait a few minutes, then try again.";
  if (/operation-not-allowed/.test(code)) return "Email sign-in isn't turned on yet. Use Google for now.";
  if (/unavailable|network/.test(code)) return "You seem to be offline. Try again when you're connected.";
  if (/resource-exhausted/.test(code)) return "The free daily limit is used up. It resets overnight.";
  if (/permission-denied/.test(code)) return "That wasn't allowed. The idea may have changed or been removed.";
  if (code) return "Something went wrong. Please try again.";
  return error?.message || "Something went wrong. Please try again.";
}
const fail = (error) => { const text = explain(error); if (text) toast(text); };
// Runs a button's job once at a time, and reports any problem.
const busy = (job) => async (event) => {
  const b = event.currentTarget;
  if (b.disabled) return;
  b.disabled = true;
  try { await job(event); } catch (e) { fail(e); } finally { b.disabled = false; }
};

function openDialog(cls, title, content, { onclose, foot } = {}) {
  const d = h(`dialog${cls ? "." + cls : ""}`, { "aria-label": title });
  const close = () => d.close();
  d.append(
    cls === "light" ? h("button.icon", { "aria-label": "Close", onclick: close }, icon("close"))
      : h("div.dh", {}, h("h2", {}, title), h("button.icon", { "aria-label": "Close", onclick: close }, icon("close"))),
    ...[content, foot].flat().filter(Boolean));
  d.addEventListener("click", (e) => { if (e.target === d) close(); });
  d.addEventListener("close", () => {
    if (d.contains($("toasts"))) document.body.append($("toasts"));
    d.remove();
    onclose?.();
  });
  document.body.append(d);
  d.showModal();
  return d;
}
// One block per thumbs up needed, or a plain bar when there are too many to count.
function gauge(up, need) {
  if (need > 12) return h("div.gauge.bar", {}, h("i.on", { style: `width:${Math.min(100, (up / need) * 100)}%` }));
  return h("div.gauge", {}, Array.from({ length: need }, (_, n) => h(n < up ? "i.on" : "i")));
}
function celebrate() {
  const el = h("div.win", { "aria-hidden": "true" }, h("i"), h("i"), mark(), h("b", {}, "Up for review"));
  document.body.append(el);
  setTimeout(() => el.remove(), 1900);
}
const ask = (title, text, label, run) => {
  const d = openDialog("sheet", title, h("div.body", {}, h("p", {}, text),
    h("button.btn.no", { onclick: busy(async () => { await run(); d.close(); }) }, label),
    h("button.btn", { onclick: () => d.close() }, "Cancel")));
};

// ---------- state ----------
const PAGE = 10;
const S = {
  user: null, settings: { threshold: 5, deleteAfterDays: 30 }, view: "vote", filter: "all",
  ideas: [], loaded: false, count: PAGE, cards: new Map(), pending: new Map(), keep: new Set(),
  people: [], queue: [], sort: "new", rank: new Map(), active: null, adminTab: "queue",
};
let stopIdeas = () => {};
let stopQueue = () => {};
let stopAdmin = [];
const isAdmin = () => S.user?.role === "admin";
const VIEWS = {
  vote: { label: "Vote", icon: "thumb", status: "voting" },
  review: { label: "In review", icon: "clock", status: "review", title: "In review", intro: "These got enough thumbs up. Admins are working out cost and method." },
  approved: { label: "Approved", icon: "check", status: "approved", title: "Approved", intro: "These are going ahead, with the plan for each one." },
};

// ---------- install on a phone or computer ----------
const isPhone = matchMedia("(pointer: coarse)").matches;
const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const installed = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const canInstall = () => !api.demo && !installed() && (isPhone || !!window.installOffer);
async function install() {
  const offer = window.installOffer;
  if (offer) {
    window.installOffer = null; // each offer works once
    offer.prompt();
    if ((await offer.userChoice).outcome === "accepted") $("install-tip")?.remove();
    return;
  }
  const steps = isApple
    ? ["Tap the Share button in your browser. It's a square with an arrow pointing up.", "Scroll down and tap Add to Home Screen.", "Tap Add."]
    : ["Open your browser's menu, usually three dots or lines.", "Tap Install app or Add to Home screen.", "Tap Install or Add."];
  openDialog("sheet", "Install the app", h("div.body", {}, h("ol.steps", {}, steps.map((s) => h("li", {}, s))),
    isApple && h("p.dim", {}, "You'll need to sign in once more inside the app.")));
}
const tipHidden = () => { try { return localStorage.getItem("install-tip") === "hidden"; } catch { return false; } };
const installTip = () => canInstall() && isPhone && !tipHidden() && h("div.tip", { id: "install-tip" },
  mark(), h("span", {}, "Put this on your home screen"), h("button.btn.main", { onclick: () => install() }, "Install"),
  h("button.icon", { "aria-label": "Hide", onclick: () => { $("install-tip").remove(); try { localStorage.setItem("install-tip", "hidden"); } catch { /* shows again next time */ } } }, icon("close")));

// ---------- sign-in screens ----------
function gate(title, text, button) {
  document.body.append($("toasts"));
  $("app").replaceChildren(h("div.gate", {},
    mark(), h("h1", {}, title), h("p", {}, text), h("div.gatebtns", {}, ...[button].flat(),
      canInstall() && isPhone && h("button.btn.alt", { onclick: () => install() }, "Install the app"))));
}

function emailForm(joining = false) {
  const field = (id, label, props) => h("label.f", {}, label, h("input", { id, name: id, required: true, ...props }));
  const error = h("p.err-text", { role: "alert" });
  const draw = () => {
    error.textContent = "";
    const kept = $("email")?.value || "";
    const password = field("password", "Password", { type: "password", minLength: joining ? 8 : 1, autocomplete: joining ? "new-password" : "current-password" });
    const go = h("button.btn.main", { type: "submit" }, joining ? "Create account" : "Sign in");
    const form = h("form.body", { onsubmit: async (e) => {
      e.preventDefault();
      if (go.disabled) return;
      go.disabled = true;
      error.textContent = "";
      const [email, secret] = [$("email").value.trim(), $("password").value];
      try {
        if (joining) await api.signUpEmail($("name").value.trim(), email, secret);
        else await api.signInEmail(email, secret);
      } catch (x) {
        // Once the account exists this form is gone, so say it on the page if the email couldn't be sent.
        if (form.isConnected) error.textContent = explain(x) || "";
        else { console.warn(x); toast("We couldn't send the email. Wait a few minutes, then tap Send it again."); }
      } finally { go.disabled = false; }
    } },
    joining && field("name", "Your name", { type: "text", autocomplete: "name", maxLength: 100, pattern: ".*\\S.*" }),
    field("email", "Email", { type: "email", autocomplete: "username", value: kept }),
    password,
    h("label.check", {}, h("input", { type: "checkbox", onchange: (e) => { $("password").type = e.target.checked ? "text" : "password"; } }), "Show password"),
    joining && h("p.small.dim", {}, "Use at least 8 characters. We'll email you a link to confirm your address."),
    error, go,
    !joining && h("button.link", { type: "button", onclick: busy(async () => {
      if (!$("email").reportValidity()) return;
      try { await api.resetPassword($("email").value.trim()); } catch (x) { if (!/user-not-found/.test(x.code)) throw x; }
      toast("If that email has an account, a reset link is on its way. Check your spam folder too.");
    }) }, "Forgot your password?"),
    h("button.link", { type: "button", onclick: () => { joining = !joining; draw(); } }, joining ? "Already have an account? Sign in" : "New here? Create an account"));
    d.querySelector(".body")?.remove();
    d.querySelector("h2").textContent = joining ? "Create your account" : "Sign in with email";
    d.append(form);
  };
  const d = openDialog("sheet", "Sign in with email");
  draw();
}
// While someone is confirming their email, look for it now and then and open the page by itself.
let watching;
function waitForEmail() {
  clearInterval(watching);
  let left = 120;
  watching = setInterval(() => {
    if (document.hidden) return;
    if (!left--) return clearInterval(watching);
    api.checkEmail().catch((e) => console.warn(e));
  }, 5000);
}

// ---------- frame ----------
function frame() {
  const item = (id, label, ic, cls = "") =>
    h(`button${cls}`, { id: `nav-${id}`, onclick: () => go(id) }, icon(ic), h("span", {}, label));
  $("app").replaceChildren(
    h("div.top", {}, logo(),
      h("button.avatar", { "aria-label": "Your account", onclick: account }, S.user.name[0].toUpperCase())),
    h("div.shell", {},
      h("nav", { "aria-label": "Main" }, logo(),
        item("vote", "Vote", "thumb"), item("review", "Review", "clock"),
        h("button.add", { id: "nav-add", onclick: () => compose() }, icon("plus"), h("span", {}, "Add")),
        item("approved", "Approved", "check"),
        isAdmin() && item("admin", "Admin", "shield"),
        h("button.me", { id: "nav-me", onclick: account }, icon("person"), h("span", {}, "Account"))),
      h("main", { id: "main" }), h("aside", { id: "aside" })));
}
function account() {
  const d = openDialog("sheet", "Your account", h("div.body", {},
    h("p", {}, h("b", {}, S.user.name), h("br"), h("span.dim", {}, `${S.user.email}${isAdmin() ? " (admin)" : ""}`)),
    canInstall() && h("button.btn.main", { onclick: () => { d.close(); install(); } }, "Install the app"),
    h("button.btn", { onclick: busy(async () => { await api.signOut(); d.close(); }) }, "Sign out")));
}
function go(view) {
  if (location.hash === `#${view}`) scrollTo({ top: 0, behavior: "smooth" });
  else location.hash = view;
}
function route() {
  if (!S.user) return;
  let view = location.hash.slice(1);
  if (!(view in VIEWS) && !(view === "admin" && isAdmin())) view = "vote";
  S.view = view;
  document.querySelectorAll("nav button").forEach((b) => {
    if (b.id === `nav-${view}`) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  });
  stopIdeas();
  stopIdeas = () => {};
  S.active = null;
  scrollTo(0, 0);
  if (view === "admin") return admin();
  S.count = view === "vote" ? 500 : PAGE; // sorting and counting need every idea; photos still load as you reach them
  S.rank = new Map();
  S.loaded = false;
  S.ideas = [];
  S.filter = "all";
  S.keep.clear();
  S.cards.clear();
  feed();
}

// ---------- feed ----------
const seen = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { seen.unobserve(e.target); e.target.load(); }
}, { rootMargin: "900px" });
const more = new IntersectionObserver((entries) => {
  if (entries[0].isIntersecting) loadMore();
}, { rootMargin: "1200px" });

function feed() {
  const v = VIEWS[S.view];
  // The first button shows the order in use. Tapping it while it's on switches to the other order.
  const order = () => (S.sort === "most" ? ["Most", icon("thumb"), icon("swap")] : ["Newest", icon("swap")]);
  const chip = (id, label) => h("button", {
    "aria-pressed": String(S.filter === id), "data-filter": id,
    onclick: (e) => {
      if (id === "all") {
        if (S.filter === "all") S.sort = S.sort === "most" ? "new" : "most";
        rank();
        e.currentTarget.replaceChildren(...order());
        e.currentTarget.setAttribute("aria-label", orderName());
        scrollTo(0, 0);
      }
      S.filter = id;
      S.keep.clear();
      document.querySelectorAll("[data-filter]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === id)));
      paint();
      loadMoreIfShort();
    },
  }, label);
  $("main").replaceChildren(...[
    api.demo && h("p.demo", {}, "Demo with sample ideas. Try anything: nothing is saved."),
    v.title && h("div.pagehead", {}, h("h1", {}, v.title), h("p.dim", {}, v.intro)),
    S.view === "vote" && installTip(),
    S.view === "vote" && h("div.chips", { role: "group", "aria-label": "Show" }, chip("all", order()), chip("todo", "Needs your vote"), chip("mine", "My ideas")),
    S.view === "vote" && h("div", { id: "progress", hidden: true }),
    h("div", { id: "list" }, h("div.skeleton"), h("div.skeleton")),
    h("div", { id: "end" }),
    S.view === "vote" && h("div", { id: "missed", hidden: true, role: "region", "aria-label": "Ideas you passed without voting" }),
  ].filter(Boolean));
  document.querySelector('[data-filter="all"]')?.setAttribute("aria-label", orderName());
  subscribe();
  more.disconnect();
  more.observe($("end"));
}
const orderName = () => (S.sort === "most" ? "Most thumbs up first. Tap for newest" : "Newest first. Tap for most thumbs up");
// The order is fixed when it's picked, so an idea doesn't move away while someone votes on it.
function rank() {
  S.rank = new Map([...S.ideas].sort((a, b) => tally(b).up - tally(a).up || b.createdAt - a.createdAt).map((i, n) => [i.id, n]));
}

// ---------- getting a vote on every idea ----------
const openIdeas = () => S.ideas.filter((i) => !expired(i));
function paintProgress() {
  const bar = $("progress");
  if (!bar) return;
  const all = openIdeas(), left = all.filter((i) => !myVote(i)).length;
  bar.hidden = !all.length;
  bar.classList.toggle("done", !left);
  bar.replaceChildren(
    h("div", {}, h("b", {}, left ? `${all.length - left} of ${all.length} voted` : "You voted on every idea"), gauge(all.length - left, all.length)),
    ...(left ? [h("button.btn.main", { onclick: nextUp }, `Next (${left})`)] : [icon("check")]));
  paintMissed();
}
// Goes to the next idea without a vote, starting below where you are.
function nextUp() {
  const waiting = [...$("list").children].filter((c) => c.idea && !myVote(c.idea()));
  const next = waiting.find((c) => c.getBoundingClientRect().top > 150) || waiting[0];
  if (next) return next.scrollIntoView({ behavior: "smooth", block: "start" });
  S.filter === "all" ? scrollTo({ top: 0, behavior: "smooth" }) : document.querySelector('[data-filter="todo"]').click();
}
// An idea that scrolls away without a vote waits in a bar at the bottom, ready to be voted on right there.
let answering = false;
function paintMissed() {
  const bar = $("missed");
  if (!bar || answering) return;
  const missed = [...$("list").children].filter((c) => c.idea && !myVote(c.idea()) && c.querySelector(".votes").getBoundingClientRect().bottom < 120);
  const c = missed.at(-1);
  bar.hidden = !c;
  document.body.classList.toggle("missing", !!c);
  const key = c ? `${c.id}/${missed.length}` : "";
  if (bar.dataset.key === key) return;
  bar.dataset.key = key;
  if (!c) return;
  const i = c.idea(), img = h("img", { alt: "" });
  api.imageUrl(i.id).then((u) => { img.src = u; }, () => {});
  const say = (value, label) => h(`button.vote.${value === 1 ? "up" : "down"}`, { "aria-label": `${label}: ${i.title}`, onclick: (e) => {
    answering = true;
    e.currentTarget.setAttribute("aria-pressed", "true");
    c.cast(value);
    setTimeout(() => { answering = false; paintMissed(); }, 550);
  } }, icon("thumb", value === 1 ? "" : "flip"));
  bar.replaceChildren(
    h("button.what", { "aria-label": `Go back to ${i.title}`, onclick: () => c.scrollIntoView({ behavior: "smooth", block: "start" }) }, img,
      h("span", {}, h("span.small", {}, missed.length > 1 ? `${missed.length} without your vote` : "No vote from you yet"), h("b", {}, i.title))),
    h("div.votes", {}, say(1, "Thumbs up"), say(-1, "Thumbs down")));
}
let ticking = false;
addEventListener("scroll", () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => { ticking = false; paintMissed(); });
}, { passive: true });

function subscribe() {
  stopIdeas();
  const view = S.view;
  stopIdeas = api.watchIdeas(VIEWS[view].status, S.count, (ideas) => {
    if (S.view !== view) return;
    S.ideas = ideas;
    S.loaded = true;
    if (!S.rank.size) rank();
    for (const i of ideas) {
      if (S.pending.has(i.id) && (i.votes[S.user.uid] || 0) === S.pending.get(i.id)) S.pending.delete(i.id);
    }
    paint();
    loadMoreIfShort();
  }, fail);
}
function loadMore() {
  if (!S.loaded || S.ideas.length < S.count) return;
  S.loaded = false;
  S.count += PAGE;
  subscribe();
}
const loadMoreIfShort = () => {
  if ($("end") && $("end").getBoundingClientRect().top < innerHeight + 600) loadMore();
};

const myVote = (i) => (S.pending.has(i.id) ? S.pending.get(i.id) : i.votes[S.user.uid] || 0);
function tally(i) {
  const saved = i.votes[S.user.uid] || 0;
  const mine = myVote(i);
  return { mine, up: i.up + (mine === 1) - (saved === 1), down: i.down + (mine === -1) - (saved === -1) };
}
const expired = (i) => i.status === "voting" && Date.now() > i.createdAt + S.settings.deleteAfterDays * 86400000;
function visible() {
  const sorted = S.view === "vote" && S.filter === "all" && S.sort === "most"
    ? [...S.ideas].sort((a, b) => (S.rank.get(a.id) ?? 1e9) - (S.rank.get(b.id) ?? 1e9)) : S.ideas;
  return sorted.filter((i) => {
    if (expired(i)) return false;
    if (S.filter === "mine") return i.authorUid === S.user.uid;
    if (S.filter === "todo") {
      if (!myVote(i)) S.keep.add(i.id); // stays put after voting, so the page doesn't jump
      return S.keep.has(i.id);
    }
    return true;
  });
}

function paint() {
  const list = $("list");
  if (!list || S.view === "admin") return;
  const ideas = visible();
  const held = scrollY > 200 && [...list.children].find((c) => c.getBoundingClientRect().bottom > 140);
  const at = held && held.getBoundingClientRect().top;
  const wanted = ideas.map((i) => {
    if (!S.cards.has(i.id)) S.cards.set(i.id, card(i));
    const c = S.cards.get(i.id);
    c.update(i);
    return c;
  });
  for (const id of S.cards.keys()) if (!S.ideas.some((i) => i.id === id)) S.cards.delete(id);
  // Only touch what moved, so photos and scroll position stay put.
  [...list.children].forEach((el) => { if (!wanted.includes(el)) el.remove(); });
  wanted.forEach((el, n) => { if (list.children[n] !== el) list.insertBefore(el, list.children[n] || null); });
  if (!wanted.length && S.loaded) list.replaceChildren(empty());
  // Keep what's on screen where it is when an idea above it leaves.
  if (held?.isConnected) { const moved = held.getBoundingClientRect().top - at; if (Math.abs(moved) > 1) scrollBy({ top: moved, behavior: "instant" }); }
  paintProgress();
  paintAside();
}
function empty() {
  const add = h("button.btn.main", { onclick: () => compose() }, icon("plus"), "Add an idea");
  if (S.view === "review") return h("div.empty", {}, icon("clock"), h("h2", {}, "Nothing in review"), h("p.dim", {}, `Ideas land here at ${S.settings.threshold} thumbs up.`));
  if (S.view === "approved") return h("div.empty", {}, icon("check"), h("h2", {}, "Nothing approved yet"), h("p.dim", {}, "Approved ideas show their cost and method here."));
  if (S.filter === "todo") return h("div.empty", {}, icon("check"), h("h2", {}, "You're all caught up"), h("p.dim", {}, "You've voted on every idea."), add);
  return h("div.empty", {}, icon("thumb"), h("h2", {}, S.filter === "mine" ? "You haven't added an idea yet" : "No ideas yet"), h("p.dim", {}, "Share a photo and see what the team thinks."), add);
}

function photoBox(i, { fit } = {}) {
  const img = h("img", { alt: i.title, draggable: false });
  const box = h("div.photo", {}, img);
  if (!fit) box.style.aspectRatio = Math.min(1.91, Math.max(0.8, i.w / i.h));
  box.load = async () => {
    box.querySelector(".err")?.remove();
    try {
      img.src = await api.imageUrl(i.id);
      await img.decode().catch(() => {});
      img.classList.add("on");
    } catch {
      box.append(h("button.btn.err", { onclick: () => box.load() }, "Photo didn't load. Retry"));
    }
  };
  seen.observe(box);
  return box;
}
async function zoom(i) {
  try { openDialog("light", i.title, h("img", { alt: i.title, src: await api.imageUrl(i.id) })); } catch (e) { fail(e); }
}

function card(first) {
  let idea = first;
  const box = photoBox(first);
  box.append(h("button.icon.zoom", { "aria-label": "View full photo", onclick: () => zoom(idea) }, icon("expand")));
  const open = () => ["voting", "review"].includes(idea.status);
  // Double-tap or double-click gives a thumbs up. It never takes one away.
  let last = 0;
  box.addEventListener("click", (e) => {
    if (e.target.closest("button") || !open()) return;
    const now = Date.now();
    if (now - last < 320) { last = 0; myVote(idea) === 1 ? burst(1) : cast(1); } else last = now;
  });
  function burst(value) {
    box.querySelector(".burst")?.remove();
    const b = h(`div.burst.${value === 1 ? "up" : "down"}`, {}, h("i"), h("i"), h("i"), h("span", {}, icon("thumb", value === 1 ? "" : "flip")));
    box.append(b);
    setTimeout(() => b.remove(), 800);
  }
  const cast = (value) => vote(idea, value, burst);
  const prompt = h("p.prompt");
  const upN = h("span"), downN = h("span");
  const up = h("button.vote.up", { onclick: () => cast(1) }, icon("thumb"), upN);
  const down = h("button.vote.down", { onclick: () => cast(-1) }, icon("thumb", "flip"), downN);
  let level = h("div.gauge");
  const goalText = h("span.small.dim"), goal = h("div.goal", {}, level, goalText);
  const when = h("span.small.dim");
  const plan = h("div");
  const el = h("article.card", { id: `idea-${first.id}`, "aria-label": first.title },
    h("header", {}, avatar(first.authorName), h("div", {}, h("h3", {}, first.title), when),
      h("button.icon", { "aria-label": "More options", onclick: () => menu(idea) }, icon("more"))),
    box,
    first.status !== "approved" && prompt,
    first.status === "approved" ? h("div.votes", { style: "display:block" }, counts(first)) : h("div.votes", {}, up, down),
    goal,
    makeOf(first), first.description && h("div.text", {}, h("p", {}, first.description)), plan);
  if (first.status === "approved") showPlan(first.id, plan);
  el.cast = cast;
  el.idea = () => idea;
  el.update = (i) => {
    idea = i;
    const t = tally(i);
    prompt.textContent = t.mine ? `You voted ${t.mine === 1 ? "yes" : "no"}` : "Should we build this?";
    prompt.classList.toggle("open", !t.mine);
    upN.textContent = t.up;
    downN.textContent = t.down;
    up.setAttribute("aria-pressed", String(t.mine === 1));
    down.setAttribute("aria-pressed", String(t.mine === -1));
    up.setAttribute("aria-label", `Thumbs up, ${t.up}`);
    down.setAttribute("aria-label", `Thumbs down, ${t.down}`);
    goal.hidden = i.status !== "voting";
    const need = Math.max(0, S.settings.threshold - t.up);
    if (el.level !== `${t.up}/${S.settings.threshold}`) {
      el.level = `${t.up}/${S.settings.threshold}`;
      const next = gauge(t.up, S.settings.threshold);
      level.replaceWith(next);
      level = next;
    }
    goal.classList.toggle("hot", need === 1);
    goalText.textContent = need ? (need === 1 ? "One more thumbs up sends it to the admins" : `${need} more thumbs up to reach admin review`) : "Enough thumbs up for admin review";
    const left = Math.ceil((i.createdAt + S.settings.deleteAfterDays * 86400000 - Date.now()) / 86400000);
    when.textContent = `${i.authorName}, ` + ago(i.createdAt) + (i.status === "voting" && left <= 7 ? `, ${plural(Math.max(left, 1), "day")} left` : "");
  };
  return el;
}
const makeOf = (i) => (i.brand || i.model) && h("dl.make", {},
  i.brand && h("div", {}, h("dt", {}, "Brand"), h("dd", {}, i.brand)),
  i.model && h("div", {}, h("dt", {}, "Model"), h("dd", {}, i.model)));
const counts = (i) => h("span.counts", {}, h("span.u", {}, `${i.up} up`), h("span.d", {}, `${i.down} down`));

async function vote(idea, value, burst) {
  if (S.pending.has(idea.id)) return;
  const was = myVote(idea);
  const next = was === value ? 0 : value;
  S.pending.set(idea.id, next);
  if (next) { burst?.(next); navigator.vibrate?.(12); }
  paint();
  try {
    const { promoted } = await api.vote(idea.id, next, S.user);
    if (promoted) celebrate();
    if (promoted) toast(`"${idea.title}" is off to the admins!`, { label: "See it", run: () => go("review") });
  } catch (e) {
    fail(e);
    S.pending.delete(idea.id);
    paint();
    return;
  }
  // The live update normally clears this first.
  setTimeout(() => { if (S.pending.delete(idea.id)) paint(); }, 1500);
}

function menu(idea) {
  const own = idea.authorUid === S.user.uid && idea.status === "voting";
  const d = openDialog("sheet", idea.title, h("div.body", {},
    h("button.btn", { onclick: () => { d.close(); zoom(idea); } }, "View full photo"),
    isAdmin() && idea.status === "voting" && h("button.btn.main", { onclick: busy(async () => { await api.setStatus(idea.id, "review"); d.close(); toast("Sent to admin review."); }) }, "Send to admin review now"),
    isAdmin() && idea.status !== "voting" && h("button.btn.main", { onclick: () => { d.close(); review(idea); } }, "Open cost and method"),
    (own || isAdmin()) && h("button.btn.no", { onclick: () => { d.close(); remove(idea); } }, "Delete idea")));
}
const remove = (idea, done) => ask("Delete this idea?", `"${idea.title}" and its photo will be removed for everyone. This can't be undone.`, "Delete idea",
  async () => { await api.deleteIdea(idea); toast("Idea deleted."); done?.(); });

async function showPlan(id, el) {
  try {
    const r = await api.getReview(id);
    if (!r) return;
    const steps = r.method.split("\n").map((s) => s.trim()).filter(Boolean);
    el.replaceChildren(h("div.plan", {},
      h("dl", {}, h("div", {}, h("dt", {}, "Estimated cost"), h("dd", {}, money(sum(r.items)))),
        r.timeframe && h("div", {}, h("dt", {}, "Time needed"), h("dd", {}, r.timeframe))),
      steps.length > 0 && h("ol", {}, steps.map((s) => h("li", {}, s)))));
  } catch (e) { console.error(e); }
}

function paintAside() {
  const near = S.view === "vote" ? S.ideas.filter((i) => !expired(i)).map((i) => ({ i, up: tally(i).up })).filter((x) => x.up).sort((a, b) => b.up - a.up).slice(0, 5) : [];
  $("aside").replaceChildren(...[
    near.length > 0 && h("section", {}, h("h3", {}, "Closest to review"), near.map(({ i, up }) =>
      h("button.near", { onclick: () => activate(S.cards.get(i.id)) }, h("span", {}, h("span", {}, i.title), h("span.dim", {}, `${up}/${S.settings.threshold}`)),
        gauge(up, S.settings.threshold)))),
    S.view !== "admin" && h("section", {}, h("h3", {}, "Keyboard"),
      h("div.keys", {}, h("span", {}, h("kbd", {}, "J"), " ", h("kbd", {}, "K")), "Next, previous",
        h("span", {}, h("kbd", {}, "U"), " ", h("kbd", {}, "D")), "Thumbs up, down", h("span", {}, h("kbd", {}, "N")), "Add an idea")),
  ].filter(Boolean));
}

// ---------- keyboard, drag and paste ----------
function activate(el) {
  if (!el?.isConnected) return;
  document.querySelector(".card.active")?.classList.remove("active");
  el.classList.add("active");
  S.active = el;
  el.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
addEventListener("keydown", (e) => {
  if (!S.user || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]") || e.target.closest?.("input,textarea")) return;
  const key = e.key.toLowerCase();
  if (key === "n") { e.preventDefault(); return compose(); }
  if (S.view === "admin") return;
  const cards = [...document.querySelectorAll(".card")];
  const at = cards.indexOf(S.active);
  const nearest = () => cards.find((c) => c.getBoundingClientRect().bottom > innerHeight / 3);
  if (key === "j") activate(at < 0 ? nearest() : cards[at + 1]);
  else if (key === "k") activate(at < 0 ? nearest() : cards[at - 1]);
  else if ((key === "u" || key === "d") && S.view !== "approved") {
    const c = at < 0 ? nearest() : S.active;
    if (!c) return;
    if (c !== S.active) activate(c);
    c.cast(key === "u" ? 1 : -1);
  }
});
let draft = null;
const hasFile = (e) => [...(e.dataTransfer?.types || [])].includes("Files");
addEventListener("dragover", (e) => { if (S.user && hasFile(e)) e.preventDefault(); });
addEventListener("drop", (e) => { if (S.user && hasFile(e)) { e.preventDefault(); offer(e.dataTransfer.files[0]); } });
addEventListener("paste", (e) => {
  const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith("image/"));
  if (S.user && file) { e.preventDefault(); offer(file); }
});
function offer(file) {
  if (!file) return;
  if (draft) draft.pick(file);
  else if (!document.querySelector("dialog[open]")) compose(file);
}

// ---------- add an idea ----------
const unsent = { title: "", brand: "", model: "", description: "", photo: null };
function compose(file) {
  if (draft) return;
  let photo = unsent.photo;
  const input = h("input", { id: "photo-input", type: "file", accept: "image/jpeg,image/png,image/webp,image/gif", hidden: true, onchange: () => { pick(input.files[0]); input.value = ""; } });
  const drop = h("button.drop", { type: "button", onclick: () => input.click() });
  const error = h("p.err-text", { role: "alert" });
  const title = h("input", { id: "idea-title", maxLength: 80, placeholder: "What is it?", value: unsent.title, oninput: () => { unsent.title = title.value; check(); } });
  const small = (key, name) => {
    const el = h("input", { id: `idea-${key}`, maxLength: 60, autocomplete: "off", value: unsent[key], oninput: () => { unsent[key] = el.value; } });
    return h("label.f", {}, name, el);
  };
  const description = h("textarea", { id: "idea-description", maxLength: 1000, placeholder: "Size, materials, where it would go", value: unsent.description, oninput: () => { unsent.description = description.value; } });
  const post = h("button.btn.main", { id: "idea-post", onclick: busy(async () => {
    post.textContent = "Posting…";
    try {
      await api.addIdea({ title: title.value.trim(), brand: unsent.brand.trim(), model: unsent.model.trim(), description: description.value.trim(), photo, user: S.user });
      Object.assign(unsent, { title: "", brand: "", model: "", description: "", photo: null });
      d.close();
      toast("Your idea is up. Time to collect some thumbs!");
      go("vote");
    } finally { post.textContent = "Post idea"; }
  }) }, "Post idea");
  const check = () => { post.disabled = !(photo && title.value.trim()); };
  const show = () => {
    drop.classList.toggle("has", !!photo);
    drop.setAttribute("aria-label", photo ? "Change photo" : "Choose a photo");
    if (photo) drop.replaceChildren(h("img", { alt: "Your photo", src: URL.createObjectURL(photo.blob) }));
    else drop.replaceChildren(icon("photo"), h("b", {}, "Choose a photo"), h("span.dim.small", {}, matchMedia("(pointer: fine)").matches ? "or drag one here, or paste it" : "From your camera or library"));
    check();
  };
  async function pick(f) {
    if (!f) return;
    error.textContent = "";
    drop.classList.remove("has");
    drop.replaceChildren(h("b", {}, "Getting your photo ready…"));
    try { photo = unsent.photo = await shrink(f); if (matchMedia("(pointer: fine)").matches) title.focus(); } catch (e) { error.textContent = e.message; }
    show();
  }
  for (const [type, on] of [["dragenter", true], ["dragover", true], ["dragleave", false], ["drop", false]]) drop.addEventListener(type, () => drop.classList.toggle("over", on));
  draft = { pick };
  const d = openDialog("", "Add an idea", h("div.body", {}, input, drop, error,
    h("label.f", {}, "Title", title), h("div.make-in", {}, h("div.pair", {}, small("brand", "Brand"), small("model", "Model")),
      h("p.small.dim", {}, "Please add these if you can. Leave them blank if you don't know.")),
    h("label.f", {}, "Comments or details", description)),
  { foot: h("div.df", {}, post), onclose: () => { draft = null; } });
  show();
  if (file) pick(file);
}

// ---------- admin ----------
// Users are the people who can get in. Anyone still waiting is counted apart.
function headcount() {
  const count = (test) => S.people.filter(test).length;
  const stat = (n, label) => h("div", {}, h("dt", {}, label), h("dd", {}, S.people.length ? n : "–"));
  const users = count((p) => p.status === "approved");
  return h("dl.stats", { id: "stats" }, stat(users, users === 1 ? "User" : "Users"),
    stat(count((p) => p.status === "approved" && p.role === "admin"), "Admins"), stat(count((p) => p.status === "pending"), "Waiting to join"));
}
function admin() {
  const pending = S.people.filter((p) => p.status === "pending").length;
  const tab = (id, label) => h("button", { "aria-current": String(S.adminTab === id), onclick: () => { S.adminTab = id; admin(); } }, label);
  $("main").replaceChildren(h("div.pagehead", {}, h("h1", {}, "Admin")), headcount(),
    h("div.chips", {}, tab("queue", `To review${S.queue.length ? ` (${S.queue.length})` : ""}`), tab("people", `People${pending ? ` (${pending} waiting)` : ""}`), tab("declined", "Declined"), tab("options", "Settings")),
    h("div", { id: "panel" }));
  $("aside").replaceChildren();
  stopIdeas();
  stopIdeas = () => {};
  if (S.adminTab === "queue") ideaRows(S.queue, "Nothing waiting", "Ideas arrive here once they have enough thumbs up.");
  if (S.adminTab === "declined") stopIdeas = api.watchIdeas("declined", 100, (list) => ideaRows(list, "Nothing declined", "Declined ideas are kept here until you delete them."), fail);
  if (S.adminTab === "people") peopleRows();
  if (S.adminTab === "options") options();
}
function ideaRows(list, title, text) {
  if (!list.length) return $("panel").replaceChildren(h("div.empty", {}, icon("check"), h("h2", {}, title), h("p.dim", {}, text)));
  $("panel").replaceChildren(...list.map((i) => {
    const img = h("img", { alt: "" });
    api.imageUrl(i.id).then((u) => { img.src = u; }, () => {});
    return h("button.row", { onclick: () => review(i) }, img, h("div", {}, h("b", {}, i.title), h("span.small.dim", {}, `${i.authorName}, ${ago(i.createdAt)}`), h("br"), counts(i)));
  }));
}
function peopleRows() {
  const act = (p, label, change, cls = "") => h(`button.btn${cls}`, { onclick: busy(() => api.setPerson(p.uid, change)) }, label);
  const row = (p) => h("div.row.person", {}, avatar(p.name), h("div", {}, h("b", {}, p.name), h("span.small.dim", { style: "overflow-wrap:anywhere" }, p.email)),
    h("div.acts", {}, p.uid === S.user.uid ? h("span.dim", {}, "You (admin)")
      : p.status !== "approved" ? [act(p, "Approve", { status: "approved" }, ".go"), p.status === "pending" && act(p, "Block", { status: "blocked" }, ".no")]
      : [act(p, p.role === "admin" ? "Remove admin" : "Make admin", { role: p.role === "admin" ? "member" : "admin" }), act(p, "Block", { status: "blocked", role: "member" }, ".no")]));
  const group = (title, status) => {
    const list = S.people.filter((p) => p.status === status).sort((a, b) => a.name.localeCompare(b.name));
    return list.length ? [h("h2.sub", {}, title), ...list.map(row)] : [];
  };
  $("panel").replaceChildren(...group("Waiting to join", "pending"), ...group("Team", "approved"), ...group("Blocked", "blocked"));
}
function options() {
  const stepper = (id, value, max) => {
    const input = h("input", { id, type: "number", inputMode: "numeric", min: 1, max, value });
    const step = (n) => () => { input.value = Math.min(max, Math.max(1, (parseInt(input.value) || 1) + n)); };
    return h("div.stepper", {}, h("button", { "aria-label": "Less", onclick: step(-1) }, "−"), input, h("button", { "aria-label": "More", onclick: step(1) }, "+"));
  };
  const read = (id, max) => {
    const n = Number($(id).value);
    if (!Number.isInteger(n) || n < 1 || n > max) throw new Error(`Enter a whole number from 1 to ${max}.`);
    return n;
  };
  $("panel").replaceChildren(h("div.settings", {},
    h("div", {}, h("label", { htmlFor: "threshold" }, h("b", {}, "Thumbs up needed for admin review")), stepper("threshold", S.settings.threshold, 1000)),
    h("div", {}, h("label", { htmlFor: "days" }, h("b", {}, "Days before an idea is deleted")), stepper("days", S.settings.deleteAfterDays, 365),
      h("p.small.dim", { style: "margin-top:8px" }, "Only ideas still in voting are deleted. Anything that reached review is kept. A shorter time applies to ideas already posted.")),
    h("button.btn.main", { id: "save-settings", onclick: busy(async () => { await api.saveSettings({ threshold: read("threshold", 1000), deleteAfterDays: read("days", 365) }); toast("Settings saved."); }) }, "Save settings")));
}

// ---------- cost and method ----------
async function review(idea) {
  let r;
  try { r = await api.getReview(idea.id); } catch (e) { return fail(e); }
  const { feasibility = "", items = [], method = "", timeframe = "", updatedBy } = r || {};
  const data = { feasibility, items: items.length ? items : [{ name: "", cost: 0 }], method, timeframe };
  const clean = () => ({ ...data, items: data.items.filter((i) => i.name.trim() || i.cost).map((i) => ({ name: i.name.trim(), cost: Number(i.cost) || 0 })) });
  const status = h("p.small.dim", { role: "status" }, updatedBy ? `Last saved by ${updatedBy}. ` : "", "Saves as you type.");
  let timer, dirty = false, closing = false, chain = Promise.resolve();
  const save = () => {
    clearTimeout(timer);
    if (!dirty) return chain;
    dirty = false;
    status.textContent = "Saving…";
    chain = chain.catch(() => {}).then(() => api.saveReview(idea.id, clean(), S.user)).then(
      () => { status.textContent = "All changes saved."; },
      (e) => { dirty = true; status.textContent = "Not saved yet."; throw e; });
    return chain;
  };
  const touch = () => { dirty = true; status.textContent = "Saving…"; clearTimeout(timer); timer = setTimeout(() => save().catch(fail), 900); };
  const total = h("span");
  const lines = h("div");
  const drawTotal = () => { total.textContent = money(sum(data.items)); };
  const drawLines = (focus) => {
    lines.replaceChildren(...data.items.map((item, n) => h("div.cost", {},
      h("input", { "aria-label": `Item ${n + 1}`, placeholder: "Material or labor", maxLength: 100, value: item.name, oninput: (e) => { item.name = e.target.value; touch(); } }),
      h("input", { "aria-label": `Cost of item ${n + 1} in dollars`, placeholder: "$0", type: "number", inputMode: "decimal", min: 0, step: "any", value: item.cost || "", oninput: (e) => { item.cost = Math.max(0, Number(e.target.value) || 0); drawTotal(); touch(); } }),
      h("button.icon", { "aria-label": `Remove item ${n + 1}`, onclick: () => { data.items.splice(n, 1); drawLines(); touch(); } }, icon("close")))));
    drawTotal();
    if (focus) lines.lastElementChild.querySelector("input").focus();
  };
  drawLines();
  const seg = h("div.seg", { role: "group", "aria-label": "How doable is it?" }, [["easy", "Easy"], ["doable", "Doable"], ["tough", "Tough"], ["no", "Not feasible"]].map(([id, label]) =>
    h(`button${id === "no" ? ".bad" : ""}`, { "aria-pressed": String(data.feasibility === id), onclick: (e) => {
      data.feasibility = id;
      [...seg.children].forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget)));
      touch();
    } }, label)));
  const img = h("img", { alt: idea.title });
  api.imageUrl(idea.id).then((u) => { img.src = u; }, () => {});
  const decide = (to, text) => busy(async () => {
    await save();
    await api.setStatus(idea.id, to);
    closing = true;
    d.close();
    toast(text);
  });
  const label = { voting: "Voting", review: "In review", approved: "Approved", declined: "Declined" }[idea.status];
  const d = openDialog("wide", "Cost and method", h("div.body", {}, h("div.rv", {},
    h("div", {}, img, h("div", { style: "display:grid;gap:8px" }, h("h2", {}, idea.title), h("span.dim", {}, `By ${idea.authorName}`), counts(idea), h(`span.tag.${idea.status}`, {}, label), makeOf(idea), idea.description && h("p", { style: "overflow-wrap:anywhere;white-space:pre-line" }, idea.description))),
    h("div", {}, h("div", {}, h("h3", {}, "How doable is it?"), seg),
      h("div", {}, h("h3", {}, "Cost"), lines, h("button.btn", { style: "margin-top:10px", onclick: () => { data.items.push({ name: "", cost: 0 }); drawLines(true); } }, icon("plus"), "Add a line"), h("div.total", {}, "Total", total)),
      h("label.f", {}, h("h3", {}, "Method"), h("textarea", { id: "method", rows: 5, maxLength: 5000, placeholder: "One step per line", value: data.method, oninput: (e) => { data.method = e.target.value; touch(); } })),
      h("label.f", {}, h("h3", {}, "Time needed"), h("input", { id: "timeframe", maxLength: 100, placeholder: "2 weekends", value: data.timeframe, oninput: (e) => { data.timeframe = e.target.value; touch(); } })),
      status, h("p.small.dim", {}, "Only admins see this until the idea is approved. Then the whole team sees the cost, time and method."),
      h("button.btn.no", { onclick: () => remove(idea, () => { dirty = false; closing = true; d.close(); }) }, "Delete idea")))),
  { foot: h("div.df", {},
    idea.status !== "declined" && h("button.btn.no", { onclick: decide("declined", "Idea declined.") }, "Decline"),
    idea.status !== "review" && h("button.btn", { onclick: decide("review", "Back in review.") }, "Back to review"),
    idea.status !== "approved" && h("button.btn.go", { onclick: decide("approved", "Approved! The team can see the plan now.") }, "Approve")),
  onclose: () => { if (!closing) save().catch(fail); else clearTimeout(timer); } });
}

// ---------- start ----------
let shown = "";
function begin() {
  frame();
  stopAdmin.forEach((s) => s());
  stopAdmin = [];
  stopQueue();
  stopAdmin.push(api.watchSettings((s) => {
    S.settings = s;
    paint();
    clearTimeout(begin.sweep);
    begin.sweep = setTimeout(() => api.sweep(s.deleteAfterDays).catch((e) => console.warn("Clean-up skipped", e)), 3000);
  }, fail));
  if (isAdmin()) {
    const badge = () => {
      const n = S.queue.length + S.people.filter((p) => p.status === "pending").length;
      const nav = $("nav-admin");
      nav?.querySelector(".badge")?.remove();
      if (n && nav) nav.append(h("span.badge", { "aria-label": `${n} waiting` }, n));
      $("stats")?.replaceWith(headcount());
      if (S.view === "admin" && ["queue", "people"].includes(S.adminTab)) admin();
    };
    stopAdmin.push(api.watchPeople((p) => { S.people = p; badge(); }, fail));
    stopQueue = api.watchIdeas("review", 100, (q) => { S.queue = q; badge(); }, fail);
  }
  route();
}
function onSession({ state, user }) {
  const key = JSON.stringify([state, user]);
  if (key === shown) return;
  shown = key;
  clearInterval(watching);
  document.querySelectorAll("dialog").forEach((d) => d.remove());
  draft = null;
  if (state === "member") { S.user = user; return begin(); }
  stopIdeas(); stopQueue(); stopAdmin.forEach((s) => s()); stopAdmin = [];
  S.user = null;
  const out = () => h("button.btn", { onclick: busy(() => api.signOut()) }, "Use a different account");
  if (state === "signedout") gate("What do we build next?", "Post a photo of your idea, vote on the rest, and see which ones make the cut.", [
    h("button.btn", { id: "sign-in", onclick: busy(() => api.signIn()) }, "Sign in with Google"),
    h("button.btn.alt", { id: "use-email", onclick: () => emailForm() }, "Use email instead")]);
  if (state === "verify") {
    gate("Check your email", `Open the link we sent to ${user.email}, then come back here. It comes from noreply@${api.mailDomain} and often lands in spam or junk.`, [
      h("button.btn", { onclick: busy(async () => { if (!(await api.checkEmail())) toast("Not confirmed yet. Open the link in the email first."); }) }, "I've confirmed it"),
      h("button.btn.alt", { onclick: busy(async () => { await api.resendEmail(); toast("Sent again. It can take a minute."); }) }, "Send it again"),
      h("button.btn.alt", { onclick: busy(() => api.signOut()) }, "Use a different account")]);
    waitForEmail();
  }
  if (state === "refused") gate("Not ready yet", `We couldn't open the page for ${user.email}. Tell your admin, then try again.`, [
    h("button.btn", { onclick: () => location.reload() }, "Try again"), h("button.btn.alt", { onclick: busy(() => api.signOut()) }, "Use a different account")]);
  if (state === "pending") gate("You're on the list", `An admin needs to approve ${user.email}. This page opens by itself once they do.`, out());
  if (state === "blocked") gate("No access", `${user.email} doesn't have access. Ask an admin if that's a mistake.`, out());
}
addEventListener("hashchange", route);
try {
  api = await import(useDemo ? "./backend-demo.js" : "./backend-firebase.js");
  api.onSession(onSession, fail);
  if (!api.demo) navigator.serviceWorker?.register("sw.js").catch((e) => console.warn("Install support is off", e));
} catch (e) {
  console.error(e);
  gate("Couldn't load", "Check your connection, then try again.", h("button.btn", { onclick: () => location.reload() }, "Try again"));
}
