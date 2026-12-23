const assert=require('node:assert/strict');
const device=require('./device.js');
(async()=>{
 const original={username:'test',id:'a'.repeat(64),repo:'test/private',token:'fake-token'};
 const code=await device.pair(original),restored=await device.unpair(code);
 for(const key of Object.keys(original))assert.equal(restored[key],original[key]);
 await assert.rejects(device.unpair('chicha1.invalid.invalid'));
 const now=Date.now;Date.now=()=>now()+16*60*1000;
 try{await assert.rejects(device.unpair(code))}finally{Date.now=now}
 console.log('Pairing tests passed');
})().catch(e=>{console.error(e);process.exitCode=1});
