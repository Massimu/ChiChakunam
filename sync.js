/* Private GitHub Contents backup. Credentials remain in memory. */
(function(root){
'use strict';
const enc=new TextEncoder(),dec=new TextDecoder();
function b64(a){let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)}
function bytes(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
async function key(p,s){if(p.length<10)throw Error('Use a backup passphrase of at least 10 characters.');let k=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt:s,iterations:600000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function encrypt(data,p){let salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));let ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(p,salt),enc.encode(JSON.stringify(data)));return {format:'chicha-encrypted-1',salt:b64(salt),iv:b64(iv),ciphertext:b64(new Uint8Array(ct))}}
async function decrypt(e,p){if(e?.format!=='chicha-encrypted-1')throw Error('Unknown encrypted backup');let plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(e.iv)},await key(p,bytes(e.salt)),bytes(e.ciphertext));return JSON.parse(dec.decode(plain))}
function repo(s){s=s.trim().replace(/^https:\/\/github\.com\//i,'').replace(/\.git$/,'').replace(/\/$/,'');if(!/^[a-z0-9-]+\/[a-z0-9_.-]+$/i.test(s)||s.includes('..'))throw Error('Enter owner/repository');return s}
async function req(r,t,path,opt={}){let res=await fetch('https://api.github.com/repos/'+repo(r)+path,{...opt,cache:'no-store',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+t,'X-GitHub-Api-Version':'2022-11-28',...(opt.body?{'Content-Type':'application/json'}:{})}});if(res.status===404&&opt.method!=='PUT')return null;if(!res.ok)throw Error('GitHub request failed ('+res.status+'). Check repository access or retry after a conflict.');return res.json()}
async function read(r,t,p){let info=await req(r,t,'');if(!info?.private)throw Error('Use an accessible private repository.');let f=await req(r,t,'/contents/chichakunam/kitchen.enc.json');if(!f)return {sha:null,data:null};if(!f.content)throw Error('Backup is too large for this connection.');return {sha:f.sha,data:await decrypt(JSON.parse(dec.decode(bytes(f.content.replace(/\s/g,'')))),p)}}
async function write(r,t,p,data,sha){let info=await req(r,t,'');if(!info?.private)throw Error('Private repository required.');let content=b64(enc.encode(JSON.stringify(await encrypt(data,p))));return req(r,t,'/contents/chichakunam/kitchen.enc.json',{method:'PUT',body:JSON.stringify({message:'Save encrypted kitchen backup',content,...(sha?{sha}:{})})})}
const api={encrypt,decrypt,read,write};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.KitchenSync=api;
})(globalThis);
