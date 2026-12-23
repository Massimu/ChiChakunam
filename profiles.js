/* Private profiles. A random share ID and six-digit PIN jointly encrypt each vault.
   The share ID is a credential. It is never persisted unencrypted by this module. */
(function(root){
'use strict';
const enc=new TextEncoder(),dec=new TextDecoder(),prefix='chicha/profile-vault/';
const hex=a=>Array.from(a,x=>x.toString(16).padStart(2,'0')).join('');
const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
function b64(a){let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)}
function id(){return hex(crypto.getRandomValues(new Uint8Array(32)))}
function validate(id,pin){if(!/^[a-f0-9]{64}$/i.test(id)||!/^\d{6}$/.test(pin))throw Error('Enter a 64-character profile ID and a six-digit PIN.')}
async function locator(id){return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(id.toLowerCase()))))}
async function derive(id,pin,salt){validate(id,pin);let m=await crypto.subtle.importKey('raw',enc.encode(id.toLowerCase()+':'+pin),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},m,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function seal(value,id,pin){let salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));let ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode('chicha-profile-v1')},await derive(id,pin,salt),enc.encode(JSON.stringify(value)));return {format:'chicha-profile-v1',salt:b64(salt),iv:b64(iv),ciphertext:b64(new Uint8Array(ciphertext))}}
async function unseal(v,id,pin){if(v?.format!=='chicha-profile-v1')throw Error('Unsupported profile backup.');try{let raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(v.iv),additionalData:enc.encode('chicha-profile-v1')},await derive(id,pin,bytes(v.salt)),bytes(v.ciphertext));return JSON.parse(dec.decode(raw))}catch{throw Error('Incorrect profile ID or PIN, or damaged backup.')}}
function repo(s){s=String(s).trim().replace(/^https:\/\/github\.com\//i,'').replace(/\.git$/,'').replace(/\/$/,'');if(!/^[a-z0-9-]+\/[a-z0-9_.-]+$/i.test(s)||s.includes('..'))throw Error('Enter owner/private-repository.');return s}
async function request(r,t,path,options={}){if(!t)throw Error('A GitHub token is required.');let res=await fetch('https://api.github.com/repos/'+repo(r)+path,{...options,cache:'no-store',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+t,'X-GitHub-Api-Version':'2022-11-28',...(options.body?{'Content-Type':'application/json'}:{})}});if(res.status===404&&options.method!=='PUT')return null;if(!res.ok)throw Error('GitHub '+res.status+'. Check token permissions or retry after a conflict.');return res.json()}
async function check(r,t){let info=await request(r,t,'');if(!info?.private)throw Error('Choose an accessible private GitHub repository.');return info}
async function path(id){return '/contents/chichakunam/profiles/'+await locator(id)+'.enc.json'}
async function read(r,t,id,pin){validate(id,pin);await check(r,t);let f=await request(r,t,await path(id));if(!f)return null;if(!f.content)throw Error('Profile backup exceeds the supported size.');let env=JSON.parse(dec.decode(bytes(f.content.replace(/\s/g,''))));return {value:await unseal(env,id,pin),sha:f.sha}}
async function write(r,t,id,pin,value,sha){await check(r,t);let envelope=await seal(value,id,pin);let body={message:'Save encrypted kitchen profile',content:b64(enc.encode(JSON.stringify(envelope))),...(sha?{sha}:{})};let result=await request(r,t,await path(id),{method:'PUT',body:JSON.stringify(body)});return result.content.sha}
async function localSave(id,pin,value){let k=prefix+await locator(id),old=localStorage.getItem(k);let sealed=JSON.stringify(await seal(value,id,pin));if(old)localStorage.setItem(k+'/previous',old);localStorage.setItem(k,sealed)}
async function localRead(id,pin){let v=localStorage.getItem(prefix+await locator(id));return v?unseal(JSON.parse(v),id,pin):null}
async function previous(id,pin){let v=localStorage.getItem(prefix+await locator(id)+'/previous');return v?unseal(JSON.parse(v),id,pin):null}
const api={previous,id,validate,seal,unseal,read,write,localSave,localRead,repo,locator};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ChichaProfile=api;
})(globalThis);
