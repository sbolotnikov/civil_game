const version = "architect-1";
const files = [/* precache */];
const assets = new Set(files);
self.addEventListener("install",event=>event.waitUntil((async()=>{
  const cache=await caches.open(version);
  try {
    await cache.add(new Request("/",{cache:"reload"}));
    for(let i=0;i<files.length;i+=16){
      await cache.addAll(files.slice(i,i+16).map(path=>new Request(path,{cache:"reload"})));
    }
    await self.skipWaiting();
  } catch(error){
    await caches.delete(version);
    throw error;
  }
})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
  await self.clients.claim();
  for(const key of await caches.keys()){
    if(key.startsWith("architect-")&&key!==version)await caches.delete(key);
  }
})()));
self.addEventListener("fetch",event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=="GET"||url.origin!==location.origin)return;
  const page=req.mode==="navigate"&&url.pathname==="/";
  if(!page&&!assets.has(url.pathname))return;
  event.respondWith((async()=>{
    const cache=await caches.open(version);
    const hit=await cache.match(page?"/":url.pathname);
    if(hit)return hit;
    const response=await fetch(req);
    if(response.ok)await cache.put(page?"/":url.pathname,response.clone());
    return response;
  })());
});
