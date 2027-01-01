// Drives the real page in a browser against the local Firebase emulators.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc, updateDoc, setDoc, Timestamp, Bytes, collection, getDocs } from "firebase/firestore";

const SHOTS = process.env.SHOTS || "/tmp/shots";
const TYPES = { html: "text/html", js: "text/javascript", css: "text/css", png: "image/png", webmanifest: "application/manifest+json" };
let server, browser, env, base;
const problems = [];
before(async () => {
  await mkdir(SHOTS, { recursive: true });
  server = createServer(async (q, s) => {
    const p = q.url.split("?")[0].replace(/^\/$/, "/index.html");
    try { const b = await readFile("." + p); s.writeHead(200, { "content-type": TYPES[p.split(".").pop()] || "text/plain" }); s.end(b); } catch { s.writeHead(404); s.end(); }
  }).listen(5055);
  base = "http://127.0.0.1:5055/";
  browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome" });
  env = await initializeTestEnvironment({ projectId: "demo-ideas", firestore: { host: "127.0.0.1", port: 8080, rules: await readFile(process.env.RULES || "firestore.rules", "utf8") } });
  await env.clearFirestore();
});
after(async () => { await browser?.close(); await env?.cleanup(); server?.close(); });
const raw = async (fn) => { let out; await env.withSecurityRulesDisabled(async (c) => { out = await fn(c.firestore()); }); return out; };

async function open(who, opts = {}, live = !!who) {
  const ctx = await browser.newContext(opts);
  await ctx.route("https://www.gstatic.com/firebasejs/**", async (r) => r.fulfill({ body: await readFile("node_modules/firebase/" + r.request().url().split("/").pop()), contentType: "text/javascript", headers: { "access-control-allow-origin": "*" } }));
  if (live) await ctx.route("**/js/firebase-settings.js", (r) => r.fulfill({ contentType: "text/javascript", body: 'export const firebaseConfig={apiKey:"x",authDomain:"demo-ideas.firebaseapp.com",projectId:"demo-ideas",appId:"1"};export const emulators=true;' }));
  const page = await ctx.newPage();
  page.setDefaultTimeout(9000);
  page.on("pageerror", (e) => problems.push(`${who}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/404/.test(m.text())) problems.push(`${who}: ${m.text()}`); });
  await page.goto(live ? base : base + "?demo");
  if (who) {
    await page.locator("#sign-in").waitFor();
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${SHOTS}/gate-${who}.png` });
    await page.evaluate(async (n) => {
      const A = await import("https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js");
      await A.signInWithCredential(A.getAuth(), A.GoogleAuthProvider.credential(JSON.stringify({ sub: n, email: `${n}@x.com`, email_verified: true, name: n })));
    }, who);
  }
  return page;
}
const users = () => raw(async (d) => Object.fromEntries((await getDocs(collection(d, "users"))).docs.map((x) => [x.data().name, x.id])));
const photo = async (page) => Buffer.from((await page.evaluate(() => { const c = document.createElement("canvas"); c.width = 3000; c.height = 2000; const x = c.getContext("2d"); for (let i = 0; i < 900; i++) { x.fillStyle = `hsl(${i * 7} 60% 50%)`; x.fillRect((i * 97) % 3000, (i * 61) % 2000, 160, 120); } return c.toDataURL("image/png").split(",")[1]; })), "base64");
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };

test("whole journey: join, approve, post, vote, review, approve, clean up", { timeout: 90000 }, async () => {
  const boss = await open("Boss", { viewport: { width: 1280, height: 860 } });
  await boss.getByText("You're on the list").waitFor();
  // The page shows this from its local copy, a moment before the server has it.
  let uid;
  for (let i = 0; !uid && i < 50; i++) { uid = (await users()).Boss; if (!uid) await boss.waitForTimeout(100); }
  await raw((d) => updateDoc(doc(d, "users", uid), { status: "approved", role: "admin" }));
  await boss.getByText("No ideas yet").waitFor();

  const ann = await open("Ann", phone);
  await ann.getByText("You're on the list").waitFor();
  await boss.locator("#nav-admin").click();
  await boss.getByRole("button", { name: /People \(1 waiting\)/ }).click();
  await boss.getByRole("button", { name: "Approve", exact: true }).click();
  await ann.getByText("No ideas yet").waitFor();
  await ann.locator("#install-tip").getByRole("button", { name: "Install", exact: true }).tap();
  await ann.getByText("Tap Install app or Add to Home screen.").waitFor();
  await ann.waitForTimeout(400);
  await ann.screenshot({ path: `${SHOTS}/install.png` });
  await ann.getByRole("button", { name: "Close" }).tap();

  await boss.waitForFunction(() => document.querySelector("#stats").innerText.replace(/\s+/g, " ") === "Users 2 Admins 1 Waiting to join 0");
  await boss.getByRole("button", { name: "Settings" }).click();
  await boss.locator("#threshold").fill("2");
  await boss.locator("#save-settings").click();
  await boss.getByText("Settings saved.").waitFor();

  await ann.locator("#nav-add").tap();
  assert.equal(await ann.locator("#idea-post").isDisabled(), true);
  await ann.locator("#photo-input").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: await photo(ann) });
  await ann.locator("#idea-title").fill("<b>Fire pit</b>");
  await ann.locator("#idea-brand").fill("Acme");
  await ann.locator("#idea-model").fill("X200");
  await ann.screenshot({ path: `${SHOTS}/add-filled.png` });
  await ann.locator("#idea-post").tap();
  await ann.getByText("Your idea is up").waitFor();
  await ann.locator(".card img.on").waitFor();
  const size = await raw(async (d) => (await getDocs(collection(d, "images"))).docs[0].data().jpeg.toUint8Array().length);
  assert.ok(size > 5000 && size <= 409600, `stored ${size}`);
  assert.equal(await ann.locator(".card h3").textContent(), "<b>Fire pit</b>");

  assert.match(await ann.locator(".card").innerText(), /Brand:?\s+Acme\s+Model:?\s+X200/);
  await ann.screenshot({ path: `${SHOTS}/card-make.png`, fullPage: true });

  // Double-tap votes up; the other person sees it live.
  await boss.locator("#nav-vote").click();
  await boss.locator(".card").waitFor();
  const box = await ann.locator(".card .photo").boundingBox();
  await ann.touchscreen.tap(box.x + 150, box.y + 100);
  await ann.touchscreen.tap(box.x + 150, box.y + 100);
  await boss.locator('.vote.up[aria-label="Thumbs up, 1"]').waitFor();
  await ann.waitForTimeout(400);
  await ann.locator(".vote.down").tap();
  await boss.locator('.vote.down[aria-label="Thumbs down, 1"]').waitFor();
  await ann.waitForTimeout(400);
  await ann.locator(".vote.up").tap();
  await boss.locator('.vote.up[aria-label="Thumbs up, 1"]').waitFor();

  await boss.keyboard.press("u");
  await boss.getByText(/off to the admins/).waitFor();
  await boss.waitForTimeout(500);
  await boss.screenshot({ path: `${SHOTS}/win.png` });
  await ann.getByText("No ideas yet").waitFor();

  await boss.locator("#nav-admin").click();
  await boss.getByRole("button", { name: /To review/ }).click();
  await boss.locator("#panel button.row").click();
  await boss.getByRole("button", { name: "Doable", exact: true }).click();
  await boss.getByLabel("Item 1", { exact: true }).fill("Steel");
  await boss.getByLabel("Cost of item 1 in dollars").fill("120.50");
  await boss.locator("#method").fill("Cut plate\nWeld");
  await boss.locator("#timeframe").fill("1 weekend");
  await boss.getByText("All changes saved.").waitFor();
  await boss.screenshot({ path: `${SHOTS}/review-desktop.png` });
  await boss.getByRole("button", { name: "Approve", exact: true }).click();
  await boss.getByText(/Approved! The team/).waitFor();

  await ann.locator("#nav-approved").tap();
  await ann.getByText("$120.50").waitFor();
  await ann.getByText("Weld").waitFor();
  assert.equal(await ann.locator("#nav-admin").count(), 0);

  // An idea past its date disappears by itself.
  const old = String(9999999999999 - (Date.now() - 31 * 86400000)) + "-abcdefgh";
  await raw(async (d) => {
    await setDoc(doc(d, "ideas", old), { title: "Old", description: "", authorUid: "z", authorName: "Z", createdAt: Timestamp.fromMillis(Date.now() - 31 * 86400000), status: "voting", votes: {}, up: 0, down: 0, w: 9, h: 9 });
    await setDoc(doc(d, "images", old), { jpeg: Bytes.fromUint8Array(new Uint8Array(4)) });
  });
  await ann.reload();
  await ann.waitForTimeout(6000);
  assert.equal(await raw(async (d) => (await getDoc(doc(d, "ideas", old))).exists() || (await getDoc(doc(d, "images", old))).exists()), false);

  // Sign out clears the device.
  await ann.getByRole("button", { name: "Your account" }).tap();
  await ann.getByRole("button", { name: "Sign out" }).tap();
  await ann.locator("#sign-in").waitFor();
  assert.deepEqual(problems, []);
});

test("joining with an email and password", { timeout: 60000 }, async () => {
  const codes = async (type) => (await (await fetch("http://127.0.0.1:9099/emulator/v1/projects/demo-ideas/oobCodes")).json()).oobCodes.filter((c) => c.requestType === type && c.email === "cara@work.test");
  const page = await open(null, phone, true);
  await page.locator("#use-email").tap();
  await page.getByRole("button", { name: "New here? Create an account" }).tap();
  await page.locator("#name").fill("Cara");
  await page.locator("#email").fill("cara@work.test");
  await page.locator("#password").fill("first-pass-1");
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/join.png` });
  await page.getByRole("button", { name: "Create account" }).tap();
  await page.getByText("Check your email").waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/verify.png` });
  await page.getByRole("button", { name: "I've confirmed it" }).tap();
  await page.getByText("Not confirmed yet").waitFor();
  assert.equal((await users()).Cara, undefined);
  await fetch((await codes("VERIFY_EMAIL"))[0].oobLink);
  await page.getByText("You're on the list").waitFor(); // by itself
  let uid;
  for (let i = 0; !uid && i < 50; i++) { uid = (await users()).Cara; if (!uid) await page.waitForTimeout(100); }
  await raw((d) => updateDoc(doc(d, "users", uid), { status: "approved" }));
  await page.locator("#nav-vote").waitFor();
  await page.getByRole("button", { name: "Your account" }).tap();
  await page.getByRole("button", { name: "Sign out" }).tap();

  await page.locator("#use-email").tap();
  await page.locator("#email").fill("cara@work.test");
  await page.locator("#password").fill("wrong-pass");
  await page.getByRole("button", { name: "Sign in", exact: true }).tap();
  await page.getByText("don't match").waitFor();
  await page.getByRole("button", { name: "Forgot your password?" }).tap();
  await page.getByText("reset link is on its way").waitFor();
  assert.equal((await codes("PASSWORD_RESET")).length, 1);
  await page.locator("#password").fill("first-pass-1");
  await page.getByRole("button", { name: "Sign in", exact: true }).tap();
  await page.locator("#nav-vote").waitFor();
  assert.deepEqual(problems.filter((p) => !/auth\/(wrong-password|invalid-credential)|status of 400/.test(p)), []);
  problems.length = 0; // those two come from the wrong password on purpose
});

test("saying so when the confirmation email can't be sent", { timeout: 60000 }, async () => {
  const page = await open(null, phone, true);
  await page.route("**/accounts:sendOobCode*", (r) => r.fulfill({ status: 400, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: '{"error":{"code":400,"message":"TOO_MANY_ATTEMPTS_TRY_LATER"}}' }));
  await page.locator("#use-email").tap();
  await page.getByRole("button", { name: "New here? Create an account" }).tap();
  await page.locator("#name").fill("Eli");
  await page.locator("#email").fill("eli@work.test");
  await page.locator("#password").fill("first-pass-1");
  await page.getByRole("button", { name: "Create account" }).tap();
  await page.getByText("We couldn't send the email").waitFor();
  problems.length = 0; // the refused request, on purpose
});
// Firebase remembers a sign-in for up to an hour, "not confirmed" included.
test("confirming the email while the page is closed", { timeout: 60000 }, async () => {
  const page = await open(null, phone, true);
  await page.locator("#use-email").tap();
  await page.getByRole("button", { name: "New here? Create an account" }).tap();
  await page.locator("#name").fill("Drew");
  await page.locator("#email").fill("drew@work.test");
  await page.locator("#password").fill("first-pass-1");
  await page.getByRole("button", { name: "Create account" }).tap();
  await page.getByText("Check your email").waitFor();
  let link; // the email goes out a moment after the screen changes
  for (let i = 0; !link && i < 50; i++) {
    const { oobCodes } = await (await fetch("http://127.0.0.1:9099/emulator/v1/projects/demo-ideas/oobCodes")).json();
    link = oobCodes.find((c) => c.requestType === "VERIFY_EMAIL" && c.email === "drew@work.test")?.oobLink;
    if (!link) await page.waitForTimeout(100);
  }
  await page.goto("about:blank");
  await fetch(link);
  await page.goto(base);
  await page.locator("h1", { hasText: /on the list|not ready yet/i }).waitFor();
  assert.match(await page.locator("h1").innerText(), /on the list/i);
  let uid;
  for (let i = 0; !uid && i < 50; i++) { uid = (await users()).Drew; if (!uid) await page.waitForTimeout(100); }
  assert.ok(uid);
  assert.deepEqual(problems, []);
});

test("sorting, and voting on ideas that were passed", { timeout: 60000 }, async () => {
  const page = await open(null, phone);
  await page.locator(".card img.on").first().waitFor();
  const titles = () => page.locator(".card h3").evaluateAll((l) => l.map((e) => e.textContent));
  const order = page.locator('[data-filter="all"]');
  const newest = await titles();
  await order.tap();
  const ups = await page.locator(".card .vote.up").evaluateAll((l) => l.map((e) => Number(e.textContent)));
  assert.deepEqual(ups, [...ups].sort((a, b) => b - a));
  assert.notDeepEqual(await titles(), newest);
  await order.tap();
  assert.deepEqual(await titles(), newest);

  const third = page.locator(".card").nth(2);
  await third.evaluate((c) => c.scrollIntoView());
  await page.locator("#missed").getByText(newest[1]).waitFor();
  const before = (await third.boundingBox()).y;
  await page.locator("#missed .up").tap();
  await page.locator("#missed").getByText(newest[0]).waitFor();
  assert.ok(Math.abs((await third.boundingBox()).y - before) < 2, "the page stays put");
  assert.equal(await page.locator(".card").nth(1).locator(".vote.up").getAttribute("aria-pressed"), "true");
  await page.locator("#missed .down").tap();
  await page.locator("#missed").waitFor({ state: "hidden" });
  while (await page.locator("#progress button").count()) {
    const was = await page.locator("#progress").innerText();
    await page.locator("#progress button").tap();
    await page.locator('.card:not(:has([aria-pressed="true"])) .vote.down').first().tap();
    await page.waitForFunction((t) => document.querySelector("#progress").innerText !== t, was);
  }
  await page.getByText("You voted on every idea").waitFor();
  assert.deepEqual(problems, []);
});

test("demo works and fits every screen", { timeout: 60000 }, async () => {
  for (const [name, opts] of [["phone", phone], ["small", { ...phone, viewport: { width: 360, height: 640 }, colorScheme: "dark" }], ["tablet", { viewport: { width: 820, height: 1000 } }], ["desktop", { viewport: { width: 1360, height: 900 } }]]) {
    const page = await open(null, opts);
    await page.locator(".card img.on").first().waitFor();
    for (const v of ["vote", "review", "approved", "admin"]) {
      await page.locator(`#nav-${v}`).click();
      await page.waitForTimeout(350);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(over <= 0, `${name} ${v} overflows by ${over}`);
      await page.screenshot({ path: `${SHOTS}/${name}-${v}.png` });
    }
    await page.locator("#panel .row").first().click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/${name}-cost.png` });
    await page.keyboard.press("Escape");
    await page.locator("#nav-add").click();
    await page.screenshot({ path: `${SHOTS}/${name}-add.png` });
    await page.context().close();
  }
  assert.deepEqual(problems, []);
});
