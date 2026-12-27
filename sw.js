importScripts('./part.js')
self.oninstall=()=>self.skipWaiting()
self.onactivate=e=>e.waitUntil(self.clients.claim())
self.onfetch=e=>{
 const path=new URL(e.request.url)
 if(!path.href.startsWith(self.registration.scope))return
 const mobile=path.pathname.match(/\/([ab](?:\.m3u8|-init\.mp4|\d+\.m4s))$/)
 if(mobile){e.respondWith(serve(e,mobile[1],true));return}
 const m=path.pathname.match(/\/([ab])\.mp4$/)
 if(m)e.respondWith(serve(e,m[1]))
}
async function serve(e,f,mobile){
 const client=(e.clientId&&await clients.get(e.clientId))||(await clients.matchAll()).find(c=>c.url.startsWith(self.registration.scope))
 if(!client)return new Response(null,{status:403})
 const channel=new MessageChannel()
 const key=await new Promise(resolve=>{
 channel.port1.onmessage=x=>resolve(x.data)
 client.postMessage('video-key',[channel.port2])
 setTimeout(()=>resolve(null),4000)
 })
 if(!key)return new Response(null,{status:403})
 if(mobile){
 const bytes=await readPart('m'+f.replace(/\.m4s$|\.mp4$/,''),key)
 return new Response(bytes,{headers:{'Content-Type':f.endsWith('m3u8')?'application/vnd.apple.mpegurl':'video/mp4','Cache-Control':'no-store'}})
 }
 const n=f==='a'?424456964:126712909, size=2097152
 const r=e.request.headers.get('range')?.match(/^bytes=(\d*)-(\d*)$/)
 let pos=r&&!r[1]?Math.max(0,n-Number(r[2])):Number(r?.[1]||0)
 const end=r?.[1]&&r[2]?Math.min(n-1,Number(r[2])):n-1
 if(pos>end)return new Response(null,{status:416})
 const headers={'Content-Type':'video/mp4','Accept-Ranges':'bytes','Content-Length':end-pos+1,'Cache-Control':'no-store'}
 if(r)headers['Content-Range']='bytes '+pos+'-'+end+'/'+n
 let done=false,nextPart
 const body=new ReadableStream({async pull(c){
 const index=Math.floor(pos/size)
 const part=(await nextPart)||await readPart(f+index,key)
 if(!done&&(index+1)*size<=end)nextPart=readPart(f+(index+1),key).catch(()=>null)
 if(done)return
 const start=pos%size,chunk=part.subarray(start,start+end-pos+1)
 pos+=chunk.length
 c.enqueue(chunk)
 if(pos>end)c.close()
 },cancel(){done=true}})
 return new Response(e.request.method==='HEAD'?null:body,{status:r?206:200,headers})
}
