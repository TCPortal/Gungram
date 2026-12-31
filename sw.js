// Lets phones offer to install the page, and shows a message when there's no connection.
// It deliberately saves nothing, so it can never bring back an old version.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
const OFFLINE = `<!DOCTYPE html><meta name="viewport" content="width=device-width"><title>Offline</title>
<body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:16px;text-align:center;background:#000;color:#fff;font:18px system-ui;padding:24px">
<b style="font-size:28px">You're offline</b><span>Connect to the internet, then try again.</span>
<button onclick="location.reload()" style="font:600 18px system-ui;padding:14px;border:0;background:#fff;color:#000">Try again</button>`;
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(() => new Response(OFFLINE, { headers: { "content-type": "text/html" } })));
});
