async function readPart(name,key){
 const response=await fetch('./'+name)
 if(!response.ok)throw Error(response.status)
 const data=new Uint8Array(await response.arrayBuffer())
 return decryptPart(name,key,data)
}
async function decryptPart(name,key,data){
 const secret=await crypto.subtle.importKey('raw',Uint8Array.from(key.match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['decrypt'])
 return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12),additionalData:new TextEncoder().encode(name)},secret,data.slice(12)))
}
