const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.value='';this.dataset={};this.style={};this.classList={toggle(){}}}
 append(...n){this.children.push(...n)} replaceChildren(...n){this.children=n} setAttribute(){} addEventListener(){} showModal(){this.open=true} close(){this.open=false}
}
const ids=new Map(),storage=new Map(),doc={getElementById(id){if(!ids.has(id))ids.set(id,new Element(id));return ids.get(id)},createElement:t=>new Element(t),createTextNode:t=>t,querySelectorAll:()=>[],addEventListener(){}};
const ctx=vm.createContext({document:doc,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},navigator:{onLine:true},fetch:async()=>({ok:true,json:async()=>[]}),addEventListener(){},setInterval(){},setTimeout(){},clearTimeout(){},console,crypto:require('node:crypto').webcrypto,TextEncoder,TextDecoder,atob,btoa});
for(let file of ['taxonomy.js','intelligence.js','recipes-collection.js','recipes-extra.js','profiles.js','catalog.js','starter-data.js','kitchen.js','sync.js','app.js'])vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
assert.ok(ids.get('view').children.length);
for(let tab of ['pantry','discover','recipes','shop','plan','history'])vm.runInContext('go('+JSON.stringify(tab)+')',ctx);
console.log('All main views rendered');

vm.runInContext('editRecipe()',ctx);assert.ok(ids.get('dialog').children.length>10);

// A background update must defer replacing a view with an unfinished draft.
vm.runInContext('viewDraft=true;refreshView()',ctx);
assert.equal(vm.runInContext('refreshPending',ctx),true);
vm.runInContext('render()',ctx);
assert.equal(vm.runInContext('viewDraft',ctx),false);
vm.runInContext("cookDish({id:'test',name:'Rice',ingredients:['Rice'],steps:'Cook'});reviewCooking({id:'test',name:'Rice',ingredients:['Rice']})",ctx);
assert.ok(ids.get('dialog').children.length>=3);
console.log('Draft deferral and cooking views passed');
