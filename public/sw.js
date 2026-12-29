// NISHI: generated, content-versioned offline shell. Large audio and models are not precached.
const CACHE_VERSION = 'nishi-shell-template';
const SHELL_ASSETS = /*__NISHI_CORE__*/ ["/","/index.html"];
const CORE = new Set(SHELL_ASSETS);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_VERSION).then(cache => cache.addAll(SHELL_ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('nishi-shell-') && key !== CACHE_VERSION).map(key => caches.delete(key)),
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const req=event.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==self.location.origin)return;
  if(req.mode==='navigate'&&(url.pathname==='/'||url.pathname==='/index.html')){
    // Online always checks the server; offline uses this cache's matching bundle.
    event.respondWith(fetch(req,{cache:'no-store'}).catch(()=>caches.open(CACHE_VERSION).then(c=>c.match('/index.html'))));
    return;
  }
  if(url.search||!CORE.has(url.pathname))return;
  event.respondWith(caches.open(CACHE_VERSION).then(async cache=>{
    const hit=await cache.match(url.pathname);
    if(hit)return hit;
    const response=await fetch(req);
    if(response.ok&&response.type==='basic')await cache.put(url.pathname,response.clone());
    return response;
  }));
});
