// FORGE service worker: network first, saved copy when the signal is poor.
const CACHE='forge-shell-1';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.add(new Request('./',{cache:'no-store'}))).catch(()=>{}));});
self.addEventListener('activate',e=>e.waitUntil(
  caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{
  const req=e.request,url=new URL(req.url);
  if(req.method!=='GET')return;
  if(req.mode==='navigate'&&url.pathname.startsWith(new URL('./',self.location).pathname)){
    const key=url.origin+url.pathname;
    const net=fetch(req.url,{cache:'no-store'}).then(async res=>{
      // only keep a page that really is FORGE
      // a redirected response can't answer a page load (blank screen), so pass the redirect on instead
      if(res.redirected)return Response.redirect(res.url);
      // a full phone or a cache error must never stop the live page loading
      try{if(res.ok&&(await res.clone().text()).includes('FORGE build'))await(await caches.open(CACHE)).put(key,res.clone());}catch(err){}
      return res;
    });
    e.waitUntil(net.catch(()=>{}));
    e.respondWith((async()=>{
      const saved=await caches.match(key)||await caches.match('./');
      if(!saved)return net;
      return Promise.race([net.then(r=>r.ok?r:saved),new Promise(done=>setTimeout(()=>done(saved),3000))]).catch(()=>saved);
    })());
  }else if(/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)){
    e.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(res=>{const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy));return res;})));
  }
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>l.length?l[0].focus():clients.openWindow('./')));
});
