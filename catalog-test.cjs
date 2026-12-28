const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const I=require('./intelligence.js'),K=require('./kitchen.js'),S=require('./meal-studio.js');
const manifest=require('./data/catalog-manifest.json');
const {existingTitles,key}=require('./scripts/build-expanded-catalog.cjs');
const seen=existingTitles(),ids=new Set();
for(const [kind,shelf] of Object.entries(manifest).filter(([k])=>k!=='index')){
 let rows=shelf.files.flatMap(p=>JSON.parse(fs.readFileSync(p,'utf8')));
 assert.equal(rows.length,shelf.count,kind+' count');
 for(let r of rows){
  assert.ok(r.id&&r.name&&r.ingredients.length&&r.steps&&r.source?.url&&r.source?.credit,r.id);
  assert.ok(!ids.has(r.id),'Duplicate ID '+r.id);ids.add(r.id);
  assert.ok(!seen.has(key(r.name)),'Duplicate title '+r.name);seen.add(key(r.name));
  let f=I.recipeFacets(r);assert.ok(f.courses.length&&f.cuisines.length,r.id);
  if(kind==='world'){
   assert.equal(r.source.license,'CC BY-SA 4.0');assert.ok(Number.isInteger(r.baseServings)&&r.baseServings>0);
   assert.ok(!r.historical&&r.type!=='German');
  }else assert.ok(r.historical&&r.source.archive);
 }
 console.log(kind,rows.length,'records');
}
assert.ok(manifest.world.count>400&&manifest.heritage.count>4000);
assert.equal(S.recommend([{id:'h',historical:true,ingredients:['Rice'],steps:'Cook'}],[],[],{},'2026-12-28').length,0);
class E{
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.value='';this.dataset={};this.style={};this.classList={toggle(){},add(){}}}
 append(...x){this.children.push(...x)} replaceChildren(...x){this.children=x}
 setAttribute(){} removeAttribute(){} addEventListener(){} showModal(){this.open=true} close(){this.open=false}
}
const nodes=new Map(),doc={getElementById(id){if(!nodes.has(id))nodes.set(id,new E(id));return nodes.get(id)},createElement:t=>new E(t),querySelectorAll:()=>[],addEventListener(){}};
const context=vm.createContext({document:doc,navigator:{onLine:true},localStorage:{getItem(){return null}},addEventListener(){},setInterval(){},setTimeout(){},clearTimeout(){},console,URL,TextEncoder,TextDecoder,crypto:require('node:crypto').webcrypto,atob,btoa,
 fetch:async p=>{try{return {ok:true,json:async()=>JSON.parse(fs.readFileSync(p,'utf8'))}}catch{return {ok:false}}}});
const run=s=>vm.runInContext(s,context);
(async()=>{
 for(let f of ['intelligence','taxonomy','recipe-intake','recipes-persian','recipes-persian-table','recipes-bakery','recipes-home','recipes-collection','recipes-extra','profiles','catalog','starter-data','kitchen','meal-studio','sync','app'])
  vm.runInContext(fs.readFileSync(f+'.js','utf8'),context,{filename:f+'.js'});
 await run('loadCollection()');
 assert.equal(run('importedCatalog.length'),1551+manifest.world.count);
 assert.equal(run('catalogStatus'),'Catalog loaded');
 assert.equal(run('indexedCatalog.length'),manifest.heritage.count);
 assert.ok(run('allRecipes().some(r=>r.historical)'));
 run("go('recipes')");
 assert.ok(run('allRecipes().length>7000'));
 let full=await run('hydrateRecipe(indexedCatalog[0])');
 assert.ok(full.steps&&full.source?.credit);
 await run("recipeDetail(indexedCatalog[0])");
 console.log('Unified catalog loading, attribution and on-demand details passed');
})().catch(e=>{console.error(e);process.exitCode=1});
