// Service worker TEMPLATE. The build (vite.config.ts) fills in the version, file lists and
// writes the result to dist/sw.js. All URLs are relative to this file, so a sub-path deploy works.
//
// How it works:
//  - install:  download every file of the app into a cache named after the build version.
//  - fetch:    cached files are served from the cache first (works offline); page loads (navigations)
//              try the network first and fall back to the cached index.html.
//  - activate: delete caches from older versions.
//  - update:   a new version waits until all tabs close (or the page asks it to take over), so a running
//              page never has its files swapped under it.

const VERSION = "__VERSION__";
const CACHE = "gesture-looper-" + VERSION;
const REQUIRED = __REQUIRED__;
const OPTIONAL = __OPTIONAL__;

const abs = (p) => new URL(p, self.location).href;
const PRECACHED = new Set([...REQUIRED, ...OPTIONAL].map(abs));
const INDEX = abs("./");

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Required files: if any fails, install fails and the old version keeps running.
      await cache.addAll(REQUIRED.map((p) => new Request(abs(p), { cache: "reload" })));
      // Optional files (big model, wasm): one by one, a failure is only logged.
      for (const p of OPTIONAL) {
        try {
          const res = await fetch(abs(p), { cache: "reload" });
          if (!res.ok) throw new Error("HTTP " + res.status);
          await cache.put(abs(p), res);
        } catch (err) {
          console.warn("[sw] optional file not cached:", p, err);
        }
      }
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith("gesture-looper-") && name !== CACHE) await caches.delete(name);
      }
      await self.clients.claim();
    })()
  );
});

// The page can send {type: "SKIP_WAITING"} to activate a waiting update.
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

// Serve a Range request (206) out of a full cached response.
async function rangeResponse(request, res) {
  const m = /bytes=(\d*)-(\d*)/.exec(request.headers.get("range") || "");
  if (!m) return res;
  const buf = await res.arrayBuffer();
  const size = buf.byteLength;
  let start = m[1] === "" ? size - Number(m[2]) : Number(m[1]);
  let end = m[1] === "" || m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  if (start > end || start >= size) {
    return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + size } });
  }
  const headers = new Headers(res.headers);
  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(buf.slice(start, end + 1), { status: 206, statusText: "Partial Content", headers });
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const url = request.url.split("#")[0];
  let res = await cache.match(url);
  if (!res) {
    // Not cached yet (e.g. optional file that failed at install): fetch, and keep it if OK.
    res = await fetch(new Request(request.url, { headers: request.headers.has("range") ? undefined : request.headers }));
    if (res.ok && res.status === 200) await cache.put(url, res.clone());
    return res;
  }
  return request.headers.has("range") ? rangeResponse(request, res) : res;
}

async function navigation(request) {
  try {
    const res = await fetch(request);
    return res;
  } catch {
    const cache = await caches.open(CACHE);
    return (await cache.match(INDEX)) || (await cache.match(abs("index.html"))) || Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  if (request.mode === "navigate") {
    event.respondWith(navigation(request));
    return;
  }
  const url = request.url.split("?")[0].split("#")[0];
  if (PRECACHED.has(url) || PRECACHED.has(request.url)) {
    event.respondWith(cacheFirst(request));
  }
  // Anything else (other origins, unknown URLs): normal network behaviour.
});
