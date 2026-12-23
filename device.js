/* Trusted browser storage. The non-exportable key protects credentials at rest
   against casual storage inspection. Same-origin scripts and anyone using this
   unlocked browser can access the session. Pairing codes are bearer secrets. */
(function(root){
'use strict';
const enc=new TextEncoder(),dec=new TextDecoder();
function encode(a){let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function decode(s){return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))}
let dbPromise,keyPromise;
function db(){
 if(!root.indexedDB)throw Error('Trusted-device storage is unavailable in this browser.');
 if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
  let scope=location.pathname.replace(/[^/]*$/,'');
  let r=indexedDB.open('chichakunam-device:'+scope,1);
  r.onupgradeneeded=()=>r.result.createObjectStore('vault');
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Device storage is blocked.'));
 });return dbPromise;
}
async function op(mode,action){
 let d=await db();return new Promise((resolve,reject)=>{
  let tx=d.transaction('vault',mode),req=action(tx.objectStore('vault')),value;
  req.onsuccess=()=>{value=req.result};tx.oncomplete=()=>resolve(value);tx.onerror=()=>reject(tx.error||req.error);tx.onabort=()=>reject(tx.error||Error('Device storage transaction aborted.'));
 });
}
const get=k=>op('readonly',s=>s.get(k));
const put=(k,v)=>op('readwrite',s=>s.put(v,k));
const del=k=>op('readwrite',s=>s.delete(k));
async function key(){
 if(!keyPromise)keyPromise=(async()=>{
  let k=await get('key');if(k)return k;
  let fresh=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  try{await op('readwrite',s=>s.add(fresh,'key'));return fresh}catch(e){let saved=await get('key');if(saved)return saved;throw e}
 })().catch(e=>{keyPromise=null;throw e});
 return keyPromise;
}
async function seal(value,k){
 let iv=crypto.getRandomValues(new Uint8Array(12));
 let ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode('chicha-device-v1')},k,enc.encode(JSON.stringify(value)));
 return {iv:encode(iv),ct:encode(new Uint8Array(ct))};
}
async function open(box,k){
 let raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(box.iv),additionalData:enc.encode('chicha-device-v1')},k,decode(box.ct));
 return JSON.parse(dec.decode(raw));
}
const recordKey=name=>'profile:'+name;
async function remember(record){let box=await seal(record,await key());await put(recordKey(record.username),box);await put('active',record.username)}
async function read(name){let box=await get(recordKey(name));return box?open(box,await key()):null}
async function active(){let name=await get('active');return name?read(name):null}
async function lock(){await del('active')}
async function forget(name){await del(recordKey(name));await del('baseline:'+name);if(await get('active')===name)await del('active')}
async function saveBaseline(name,value){await put('baseline:'+name,await seal(value,await key()))}
async function readBaseline(name){let box=await get('baseline:'+name);return box?open(box,await key()):null}

async function pair(record){
 // The random key travels with the encrypted payload. Treat the entire string
 // as a secret, and transfer it through a private channel.
 let secret=crypto.getRandomValues(new Uint8Array(32));
 let k=await crypto.subtle.importKey('raw',secret,'AES-GCM',false,['encrypt','decrypt']);
 let box=await seal({username:record.username,id:record.id,repo:record.repo,token:record.token,expires:Date.now()+15*60*1000},k);
 return 'chicha1.'+encode(secret)+'.'+encode(enc.encode(JSON.stringify(box)));
}
async function unpair(code){
 try{
  let [format,secret,payload,...rest]=String(code).trim().split('.');
  if(format!=='chicha1'||rest.length)throw Error();
  let k=await crypto.subtle.importKey('raw',decode(secret),'AES-GCM',false,['decrypt']);
  let record=await open(JSON.parse(dec.decode(decode(payload))),k);
  if(!record.expires||record.expires<Date.now()||!record.username||!record.id||!record.repo||!record.token)throw Error();
  return record;
 }catch{throw Error('Invalid or expired pairing code. Create a new code on your signed-in device.')}
}
const api={remember,read,active,lock,forget,saveBaseline,readBaseline,pair,unpair};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ChichaDevice=api;
})(globalThis);
