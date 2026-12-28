/* Local, explainable meal planning. Quantities are scaled only when the
   recipe's original yield is explicitly supplied by the user. */
(function(root){
'use strict';
const K=typeof module!=='undefined'&&module.exports?require('./kitchen.js'):root.Kitchen;
const modes=['Best match','Use soon','More variety','Quickest'];
const number=s=>Number(s);
function preferences(raw={}){
 raw=raw&&typeof raw==='object'?raw:{};
 const bounded=(v,min,max,fallback)=>Number.isInteger(Number(v))&&Number(v)>=min&&Number(v)<=max?Number(v):fallback;
 const strings=(a,n)=>Array.isArray(a)?[...new Set(a.filter(x=>typeof x==='string').map(x=>x.trim().slice(0,80)).filter(Boolean))].slice(0,n):[];
 return {servings:bounded(raw.servings,1,12,4),maxMinutes:[0,15,30,45,60,90].includes(Number(raw.maxMinutes))?Number(raw.maxMinutes):0,
  maxMissing:bounded(raw.maxMissing,0,100,20),mode:modes.includes(raw.mode)?raw.mode:'Best match',
  exclusions:strings(raw.exclusions,20),cuisines:strings(raw.cuisines,12),courses:strings(raw.courses,12)};
}
function bases(raw){
 const out={};if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
 for(const [id,n] of Object.entries(raw))if(!['__proto__','constructor','prototype'].includes(id)&&/^[a-zA-Z0-9:_-]{1,160}$/.test(id)&&Number.isInteger(n)&&n>=1&&n<=50)out[id]=n;
 return out;
}
function details(raw){
 const out={};if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
 for(const [key,value] of Object.entries(raw))if(key&&!['__proto__','constructor','prototype'].includes(key)&&key.length<=160&&typeof value==='string')out[key]=value.slice(0,250);
 return out;
}
function digits(s){return String(s).replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)))}
const fractions={'¼':.25,'½':.5,'¾':.75,'⅓':1/3,'⅔':2/3,'⅛':.125};
const units={g:'g',gram:'g',grams:'g',kg:'kg',kilogram:'kg',kilograms:'kg',ml:'ml',l:'l',litre:'l',liter:'l',
 tsp:'tsp',teaspoon:'tsp',teaspoons:'tsp',tbsp:'tbsp',tablespoon:'tbsp',tablespoons:'tbsp',cup:'cup',cups:'cup',
 clove:'clove',cloves:'clove',pinch:'pinch',pinches:'pinch',can:'can',cans:'can',piece:'piece',pieces:'piece',
 slice:'slice',slices:'slice',bunch:'bunch',bunches:'bunch'};
function parseAmount(value){
 let s=digits(value||'').trim().toLowerCase().replace(/(\d)([¼½¾⅓⅔⅛])/g,'$1 $2');
 if(!s||/[–—]|\d\s*[-–]\s*\d|\b(to|or|about|approximately)\b/.test(s))return null;
 const m=/^(?:(\d+(?:\.\d+)?)\s+([¼½¾⅓⅔⅛]|\d+\/\d+)|([¼½¾⅓⅔⅛]|\d+\/\d+|\d+(?:\.\d+)?))(?:\s*([a-z]+))?\s*(.*)$/.exec(s);
 if(!m)return null;
 const fraction=x=>fractions[x]??(x.includes('/')?Number(x.split('/')[0])/Number(x.split('/')[1]):Number(x));
 const qty=m[1]?Number(m[1])+fraction(m[2]):fraction(m[3]),unit=m[4]?units[m[4]]:'';
 if(!Number.isFinite(qty)||qty<=0||qty>100000||m[4]&&!unit)return null;
 return {qty,unit,qualifier:m[5].trim()};
}
function format(q,unit='',qualifier=''){
 const n=Number(q.toFixed(2));return [String(n),unit,qualifier].filter(Boolean).join(' ');
}
function scaleAmount(value,base,target){
 const a=parseAmount(value);if(!a||!Number.isInteger(base)||base<1||base>50||!Number.isInteger(target)||target<1||target>50)return {text:String(value||'Quantity not recorded'),scaled:false};
 return {text:format(a.qty*target/base,a.unit,a.qualifier),scaled:true};
}
function matchesExclusion(recipe,exclusion){
 const key=K.norm(exclusion);if(!key)return false;
 const words=s=>K.norm(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
 const target=words(key).join(' ');
 return (recipe.ingredients||[]).some(i=>K.ingredientKeys(i).some(k=>{
  const text=words(k).join(' ');return text===target||(' '+text+' ').includes(' '+target+' ');
 }));
}
// Unknown time is excluded when a time limit is set. Ingredient presence is
// not proof of quantity sufficiency or absence of allergens.
function recommend(recipes,pantry,history,prefs,date,facets=()=>({courses:[],cuisines:[]})){
 const p=preferences(prefs),stock=pantry.filter(x=>!x.expiry||x.expiry>=date),soon=new Set(K.expiringItems(stock,date,3).map(x=>K.norm(x.name)));
 const last=new Map();for(const h of history||[])if(Number.isFinite(Number(h.at)))last.set(String(h.id),Math.max(last.get(String(h.id))||0,Number(h.at)));
 const today=Date.parse(date+'T00:00:00Z');
 return recipes.filter(r=>{
  if(r.historical||r.catalog||!String(r.steps||'').trim()||!r.ingredients?.length)return false;
  if(p.maxMinutes&&(!Number(r.time)||Number(r.time)>p.maxMinutes))return false;
  if(p.exclusions.some(x=>matchesExclusion(r,x)))return false;
  const f=facets(r);
  if(p.cuisines.length&&!p.cuisines.some(x=>(f.cuisines||[]).includes(x)))return false;
  if(p.courses.length&&!p.courses.some(x=>(f.courses||[]).includes(x)))return false;
  return true;
 }).map(r=>{
  const m=K.match(r,stock),usedSoon=[...new Set(r.ingredients.flatMap(K.ingredientKeys).filter(k=>soon.has(k)))];
  const recent=(last.get(String(r.id))||0)>=today-7*86400000;
  const score=m.coverage*100-m.missing.length*3+(p.mode==='Use soon'?usedSoon.length*12:usedSoon.length*2)
   -(p.mode==='More variety'&&recent?30:0)+(p.mode==='Quickest'&&r.time?Math.max(0,90-r.time)*.8:0);
  return {...m,usedSoon,recent,score};
 }).filter(r=>r.missing.length<=p.maxMissing)
 .sort((a,b)=>b.score-a.score||a.missing.length-b.missing.length||(a.time||999)-(b.time||999)||String(a.id).localeCompare(String(b.id)));
}
// Consolidate only compatible units. Unknown yields, amounts and alternatives
// remain explicit review items. Pantry matching checks presence, not quantity.
function shopping(meals,pantry,baseYields,date){
 const stock=pantry.filter(x=>!x.expiry||x.expiry>=date),groups=new Map();
 for(const {recipe:r,servings} of meals){
  if(!r)continue;const base=baseYields[String(r.id)];
  for(const [i,name] of (r.ingredients||[]).entries()){
   const keys=K.ingredientKeys(name);if(keys.some(k=>stock.some(p=>K.norm(p.name)===k)))continue;
   const key=K.norm(name);if(!key)continue;
   let g=groups.get(key);if(!g){g={name,parts:new Map(),review:false,recipes:new Set()};groups.set(key,g)}
   g.recipes.add(String(r.id));const a=parseAmount(r.amounts?.[i]);
   if(!a||!Number.isInteger(base)||!Number.isInteger(servings)||servings<1||servings>50||keys.length!==1){g.review=true;continue}
   let unit=a.unit,qty=a.qty*servings/base;if(unit==='kg'){unit='g';qty*=1000}if(unit==='l'){unit='ml';qty*=1000}
   const k=unit+'|'+a.qualifier,old=g.parts.get(k)||{unit,qualifier:a.qualifier,qty:0};old.qty+=qty;g.parts.set(k,old);
  }
 }
 return [...groups.values()].map(g=>({name:g.name,amount:[...g.parts.values()].map(a=>format(a.qty,a.unit,a.qualifier)).join(' + '),
  review:g.review||g.parts.size>1,recipes:[...g.recipes]})).sort((a,b)=>a.name.localeCompare(b.name));
}
const api={modes,preferences,bases,details,parseAmount,scaleAmount,matchesExclusion,recommend,shopping};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MealStudio=api;
})(globalThis);
