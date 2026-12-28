(function(root){
'use strict';
const aliases={eggs:'egg',eier:'egg',ei:'egg',tomatoes:'tomato',tomaten:'tomato',potatoes:'potato',kartoffeln:'potato',kartoffel:'potato',onions:'onion',zwiebel:'onion',zwiebeln:'onion',reis:'rice',milch:'milk',garlics:'garlic',knoblauch:'garlic',lentil:'lentils',linsen:'lentils',chickpea:'chickpeas',kichererbsen:'chickpeas',bean:'beans',bohnen:'beans',yoghurt:'yogurt',joghurt:'yogurt',butter:'butter',parsley:'parsley',petersilie:'parsley',kurkuma:'turmeric',safran:'saffron',gurke:'cucumber',apfel:'apple',haferflocken:'oats',روغن:'oil','برنج':'rice','پیاز':'onion','گوجه فرنگی':'tomato','تخم مرغ':'egg','عدس':'lentils','سیب زمینی':'potato'};
function fold(s){return String(s||'').normalize('NFKC').toLowerCase().replace(/ي|ى/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200d\u200e\u200f\u064b-\u065f]/g,' ').replace(/\s+/g,' ').trim()}
const canonical=new Map(),memo=new Map(),rawMemo=new Map(),ingredientAliases=new Map();let taxonomyReady=false;
function norm(s){let x=fold(s);x=ingredientAliases.get(x)||x;let raw=x;if(rawMemo.has(raw))return rawMemo.get(raw);if(root.ChichaIntel){let c=root.ChichaIntel.classify(s);if(c.known)x=fold(c.en)}if(memo.has(x)){let v=memo.get(x);rawMemo.set(raw,v);return v}
 if(!taxonomyReady){if(root.ChichaCatalog)for(let i of root.ChichaCatalog.ingredients)for(let v of [i.id,i.en,i.fa])canonical.set(fold(v),fold(i.en));
 if(root.ChichaTaxonomy)for(let [en,fa,de,alt] of root.ChichaTaxonomy)for(let v of [en,...fa,...alt])if(!canonical.has(fold(v)))canonical.set(fold(v),fold(en));
 taxonomyReady=true;}
 let value=canonical.get(x)||x;value=aliases[value]||value;memo.set(x,value);rawMemo.set(raw,value);return value}
// Explicit aliases from reviewed recipe metadata connect new ingredients
// across English and Persian. The registry is rebuilt when catalogs change.
function registerIngredients(entries){
 ingredientAliases.clear();rawMemo.clear();memo.clear();
 for(let e of entries){
  if(!e||!e.en)continue;
  const en=fold(e.en);
  for(let alias of [e.fa,...(e.aliases||[])])if(alias&&fold(alias)!==en&&!ingredientAliases.has(fold(alias)))
   ingredientAliases.set(fold(alias),en);
 }
}
function ingredientMeta(raw){
 const out={};if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
 for(let [name,v] of Object.entries(raw)){
  if(!name||name.length>150||['__proto__','constructor','prototype'].includes(name)||!v||typeof v!=='object')continue;
  const str=(s,n)=>typeof s==='string'?s.trim().slice(0,n):'';
  out[name]={fa:str(v.fa,150),category:str(v.category,80),tags:Array.isArray(v.tags)?v.tags.map(x=>str(x,80)).filter(Boolean).slice(0,12):[]};
 }
 return out;
}
function search(s,q){let words=fold(q).split(' ').filter(Boolean);let text=fold(s);return words.every(w=>text.includes(w))}
const studio=()=>typeof module!=='undefined'&&module.exports?require('./meal-studio.js'):root.MealStudio;
const blank=()=>({version:2,profileId:'',favorites:[],notes:[],pantry:[],shopping:[],plan:{},cooked:[],customRecipes:[],hiddenRecipes:[],ingredients:[],preferences:studio().preferences(),servingBases:{},shoppingDetails:{}});
function item(x){
 if(typeof x==='string')x={name:x};if(!x||typeof x!=='object')return null;
 let name=String(x.name||x.ingredient||x.title||'').trim();
 let info=root.ChichaIntel?.classify(name),category=String(x.category||'');
 if(!category||category==='Other'||category==='Unclassified')category=info?.category||category||'Unclassified';
 let tags=[...new Set([...(Array.isArray(x.tags)?x.tags.map(String):[]),...(info?.tags||[])])];
 return {name,qty:String(x.qty??x.quantity??''),category,expiry:String(x.expiry||''),tags};
}
function recipe(x,id){if(!x||typeof x!=='object')return null;let name=String(x.name||x.title||'').trim();let raw=x.ingredients;if(!name||!Array.isArray(raw))return null;let ingredients=raw.map(i=>typeof i==='string'?i:String(i?.name||i?.ingredient||'')).filter(Boolean);if(!ingredients.length)return null;return {id:String(x.id??id),name,type:String(x.type||x.cuisine||'Other'),time:Number(x.time||x.minutes)>0?Number(x.time||x.minutes):null,ingredients,steps:Array.isArray(x.steps)?x.steps.join('\n'):String(x.steps||x.instructions||''),fa:x.fa||'',faSteps:x.faSteps||'',amounts:Array.isArray(x.amounts)?x.amounts.map(String):[],tags:Array.isArray(x.tags)?x.tags.map(String):[],ingredientMeta:ingredientMeta(x.ingredientMeta),source:x.source||null,targetId:typeof x.targetId==='string'&&/^[a-zA-Z0-9:_-]{1,160}$/.test(x.targetId)?x.targetId:null,reference:/^https?:\/\//i.test(String(x.reference||''))?String(x.reference):''}}
function mergeItems(a,b){let m=new Map();for(let x of [...a,...b]){let v=item(x);if(v?.name)m.set(norm(v.name),v)}return [...m.values()]}
function normalize(data){let d=blank();if(!data||typeof data!=='object')return d;d.favorites=Array.isArray(data.favorites)?data.favorites.map(String):[];d.profileId=typeof data.profileId==='string'?data.profileId:'';d.notes=Array.isArray(data.notes)?data.notes.filter(n=>typeof n?.text==='string'):[];d.pantry=mergeItems([],Array.isArray(data.pantry)?data.pantry:[]);d.shopping=[...new Set((Array.isArray(data.shopping)?data.shopping:[]).map(x=>typeof x==='string'?x:x?.name).filter(Boolean))];d.plan=data.plan&&typeof data.plan==='object'&&!Array.isArray(data.plan)?data.plan:{};d.cooked=Array.isArray(data.cooked)?data.cooked:[];d.hiddenRecipes=Array.isArray(data.hiddenRecipes)?data.hiddenRecipes.map(String):[];d.customRecipes=(Array.isArray(data.customRecipes)?data.customRecipes:[]).map((r,i)=>recipe(r,'import-'+i)).filter(Boolean);d.ingredients=mergeItems([],Array.isArray(data.ingredients)?data.ingredients:[]);
d.preferences=studio().preferences(data.preferences);d.servingBases=studio().bases(data.servingBases);
d.shoppingDetails=Object.fromEntries(Object.entries(studio().details(data.shoppingDetails)).filter(([k])=>d.shopping.some(x=>norm(x)===k)));return d}
// Match explicit alternatives and preparation words without treating different foods as equivalent.
function ingredientKeys(s){
 return String(s).split(/\s+or\s+|\s+یا\s+/i).map(part=>{
  let cleaned=part.trim().replace(/^((finely|roughly|freshly)\s+)?(chopped|diced|sliced|grated|crushed|peeled|rinsed|drained)\s+/i,'');
  return norm(cleaned);
 }).filter(Boolean);
}
function match(r,pantry){
 let p=new Set(pantry.map(x=>norm(x.name)));
 let unique=[...new Map(r.ingredients.map(i=>[norm(i),i])).values()];
 let missing=unique.filter(i=>!ingredientKeys(i).some(k=>p.has(k)));
 let matched=unique.length-missing.length;
 return {...r,missing,matched,coverage:unique.length?matched/unique.length:0}
}
// Build a review from real pantry entries only. Temporary selections are never inventory.
function cookingInventory(recipe,pantry,today){
 let seen=new Set(),rows=[];
 for(let ingredient of recipe.ingredients||[]){
  let keys=ingredientKeys(ingredient);
  let p=pantry.find(x=>(!x.expiry||x.expiry>=today)&&keys.includes(norm(x.name)));
  if(!p||seen.has(norm(p.name)))continue;
  seen.add(norm(p.name));rows.push({key:norm(p.name),ingredient,original:JSON.parse(JSON.stringify(p)),state:'keep',quantity:''});
 }return rows;
}
// Validate the complete review before changing any inventory. A remote edit can
// arrive while the cooking screen is open, so never overwrite changed entries.
function applyCooking(pantry,rows){
 for(let row of rows){
  if(!['finished','remaining'].includes(row.state))continue;
  let current=pantry.find(p=>norm(p.name)===row.key);
  if(!current||JSON.stringify(current)!==JSON.stringify(row.original))throw Error('Pantry changed while cooking. Reopen the cooking review.');
  if(row.state==='remaining'&&!String(row.quantity||'').trim())throw Error('Enter the remaining quantity or choose Leave unchanged.');
 }
 return pantry.flatMap(p=>{
  let row=rows.find(r=>r.key===norm(p.name));
  if(!row||row.state==='keep'||row.state==='unused')return [p];
  if(row.state==='finished')return [];
  return [{...p,qty:String(row.quantity).trim()}];
 });
}
// Explain recommendations using actual pantry matches and recorded cooking history.
function recommend(recipes,pantry,history,today,mode='Best match'){
 let now=Date.parse(today+'T00:00:00Z'),soon=new Set();
 for(let p of pantry){
  let days=(Date.parse(p.expiry+'T00:00:00Z')-now)/86400000;
  if(p.expiry&&days>=0&&days<=3)soon.add(norm(p.name));
 }
 let recent=new Set((history||[]).filter(c=>Number(c.at)>=now-7*86400000).map(c=>String(c.id)));
 let list=rank(recipes,pantry).map(r=>{
  let soonItems=[...new Set(r.ingredients.flatMap(ingredientKeys).filter(k=>soon.has(k)))];
  return {...r,soonItems,recentlyCooked:recent.has(String(r.id))};
 });
 let best=(a,b)=>b.coverage-a.coverage||a.missing.length-b.missing.length||b.matched-a.matched;
 if(mode==='Fewest missing')list.sort((a,b)=>a.missing.length-b.missing.length||best(a,b));
 if(mode==='Use soon')list.sort((a,b)=>Number(b.soonItems.length>0)-Number(a.soonItems.length>0)||best(a,b)||b.soonItems.length-a.soonItems.length);
 if(mode==='More variety')list.sort((a,b)=>Number(a.recentlyCooked)-Number(b.recentlyCooked)||best(a,b));
 return list;
}
function rank(recipes,pantry){return recipes.map(r=>match(r,pantry)).sort((a,b)=>b.coverage-a.coverage||a.missing.length-b.missing.length||b.matched-a.matched||(a.time||30)-(b.time||30))}
function parseImport(raw,filename=''){let result={pantry:[],shopping:[],customRecipes:[],hiddenRecipes:[],ingredients:[],plan:{},cooked:[]};if(raw&&typeof raw==='object'&&!Array.isArray(raw)&&('pantry'in raw||'customRecipes'in raw)){return normalize(raw)}
let arr=Array.isArray(raw)?raw:raw?.recipes||raw?.ingredients||[];if(!Array.isArray(arr))throw Error('Unsupported JSON structure');let kind=/recipe|cuisine/i.test(filename)||arr.some(x=>x&&Array.isArray(x.ingredients))?'recipes':/pantry/i.test(filename)?'pantry':'ingredients';
if(kind==='recipes')result.customRecipes=arr.map((r,i)=>recipe(r,'import-'+norm(r?.name||r?.title||i))).filter(Boolean);
else result[kind]=mergeItems([],arr);return normalize(result)}
function merge(a,b){let d=normalize(a),v=normalize(b);d.profileId=v.profileId||d.profileId;d.hiddenRecipes=[...new Set([...d.hiddenRecipes,...v.hiddenRecipes])];d.favorites=[...new Set([...d.favorites,...v.favorites])];d.notes=[...new Map([...d.notes,...v.notes].map(n=>[noteKey(n),n])).values()];d.pantry=mergeItems(d.pantry,v.pantry);d.ingredients=mergeItems(d.ingredients,v.ingredients);d.shopping=[...new Set([...d.shopping,...v.shopping])];let m=new Map([...d.customRecipes,...v.customRecipes].map(r=>[norm(r.name),r]));d.customRecipes=[...m.values()];d.plan={...d.plan,...v.plan};d.cooked=[...new Map([...d.cooked,...v.cooked].map(c=>[JSON.stringify(c),c])).values()];
 if(b?.preferences)d.preferences=v.preferences;
 d.servingBases={...d.servingBases,...v.servingBases};d.shoppingDetails={...d.shoppingDetails,...v.shoppingDetails};return d}
// Three-way merge retains deletions made since the last successful sync.
function reconcile(base,local,remote){
 let b=normalize(base),l=normalize(local),r=normalize(remote),out=normalize(l);
 function combine(ba,la,ra,key){
  let bm=new Map(ba.map(x=>[key(x),x])),lm=new Map(la.map(x=>[key(x),x])),rm=new Map(ra.map(x=>[key(x),x])),result=[];
  let eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  for(let id of new Set([...bm.keys(),...lm.keys(),...rm.keys()])){
   let bv=bm.get(id),lv=lm.get(id),rv=rm.get(id),value=eq(lv,bv)?rv:lv;
   if(value!==undefined)result.push(value);
  }return result;
 }
 out.hiddenRecipes=combine(b.hiddenRecipes,l.hiddenRecipes,r.hiddenRecipes,x=>x);
 out.favorites=combine(b.favorites,l.favorites,r.favorites,x=>x);
 out.pantry=combine(b.pantry,l.pantry,r.pantry,x=>norm(x.name));
 out.ingredients=combine(b.ingredients,l.ingredients,r.ingredients,x=>norm(x.name));
 out.customRecipes=combine(b.customRecipes,l.customRecipes,r.customRecipes,x=>String(x.id));
 out.shopping=combine(b.shopping,l.shopping,r.shopping,norm);
 out.cooked=combine(b.cooked,l.cooked,r.cooked,x=>JSON.stringify(x));
 out.notes=combine(b.notes,l.notes,r.notes,noteKey);
 let entries=o=>Object.entries(o.plan);
 out.plan=Object.fromEntries(combine(entries(b),entries(l),entries(r),x=>x[0]));
 // Plan entries are pairs, so convert the merged pairs to an object.
 const pick=(bv,lv,rv)=>JSON.stringify(lv)===JSON.stringify(bv)?rv:lv;
 out.preferences=studio().preferences(Object.fromEntries(Object.keys(l.preferences).map(k=>[k,pick(b.preferences[k],l.preferences[k],r.preferences[k])])));
 const combineMap=(bm,lm,rm)=>Object.fromEntries(combine(Object.entries(bm),Object.entries(lm),Object.entries(rm),x=>x[0]));
 out.servingBases=combineMap(b.servingBases,l.servingBases,r.servingBases);
 out.shoppingDetails=Object.fromEntries(Object.entries(combineMap(b.shoppingDetails,l.shoppingDetails,r.shoppingDetails)).filter(([k])=>out.shopping.some(x=>norm(x)===k)));
 out.profileId=r.profileId||l.profileId;return out;
}
// Avoid consecutive repeats whenever the filtered list contains another recipe.
function pickRandom(items,previousId=null,rng=Math.random){
 if(!items.length)return null;
 let pool=items.filter(r=>String(r.id)!==String(previousId));
 if(!pool.length)pool=items;
 return pool[Math.min(pool.length-1,Math.max(0,Math.floor(rng()*pool.length)))];
}
// Calendar dates are handled in UTC so daylight-saving changes cannot shift a day.
function shiftDate(date,days){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
 let d=new Date(date+'T00:00:00Z');
 if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==date)return null;
 d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);
}
function weekDates(date,offset=0){
 let valid=shiftDate(date,0);if(!valid)return [];
 let day=new Date(valid+'T00:00:00Z').getUTCDay(),start=shiftDate(valid,-((day+6)%7)+offset*7);
 return Array.from({length:7},(_,i)=>shiftDate(start,i));
}
function expiringItems(pantry,date,days=3){
 let end=shiftDate(date,days);if(!end)return [];
 return pantry.filter(p=>p.expiry&&shiftDate(p.expiry,0)&&p.expiry>=date&&p.expiry<=end).sort((a,b)=>a.expiry.localeCompare(b.expiry));
}
function dailyPick(list,date){
 let pool=list.filter(r=>!r.historical&&!r.catalog&&String(r.steps||'').trim());
 if(!pool.length)return null;
 // Stable daily tie-breaking keeps the suggestion consistent on refresh.
 function hash(id){let h=2166136261;for(let c of date+'|'+id)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
 return [...pool].sort((a,b)=>Number(a.missing.length>0)-Number(b.missing.length>0)
  ||Number(b.soonItems?.length>0)-Number(a.soonItems?.length>0)||Number(a.recentlyCooked)-Number(b.recentlyCooked)
  ||b.coverage-a.coverage||a.missing.length-b.missing.length||hash(a.id)-hash(b.id))[0];
}
function plannedShopping(plan,recipes,pantry,dates,date){
 let byId=new Map(recipes.map(r=>[String(r.id),r])),missing=new Map();
 let stock=pantry.filter(p=>!p.expiry||p.expiry>=date);
 for(let day of dates){
  let id=String(plan[day]??''),r=byId.get(id)||byId.get('starter-'+id);
  if(!r)continue;
  for(let i of match(r,stock).missing){let k=norm(i);if(!missing.has(k))missing.set(k,i)}
 }
 return [...missing.values()];
}
// Split explicit method lines first, then sentences for compact cooking mode.
function cookingSteps(method){
 let lines=String(method||'').split(/\n+/).map(x=>x.replace(/^\s*(?:\d+[.)]|[-•])\s*/,'').trim()).filter(Boolean);
 if(lines.length===1)lines=lines[0].split(/(?<=[.!?؟])\s+/).map(x=>x.trim()).filter(Boolean);
 return lines.length?lines:['No method provided.'];
}
// Source links are displayed as external navigation, never as executable URLs.
function safeUrl(value){
 try{let u=new URL(String(value||''));return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null}
 catch{return null}
}
function noteKey(n){return String(n.name||'').startsWith('recipe:')?String(n.name):String(n.name)+'|'+String(n.text)}
// Suggest only empty future days. Existing plans are never replaced.
function suggestWeek(list,dates,plan,today,notes=[],seed=0){
 let used=new Set(dates.filter(day=>plan[day]).map(day=>String(plan[day]))),types=new Map(),ratings=new Map(notes.filter(n=>String(n.name||'').startsWith('recipe:')).map(n=>[n.name.slice(7),Number(n.rating)||0]));
 for(let day of dates){let r=list.find(x=>String(x.id)===String(plan[day]));if(r)types.set(r.type,(types.get(r.type)||0)+1)}
 let proposed={};
 function tie(id,day){let h=2166136261;for(let c of String(seed)+'|'+day+'|'+id)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)/4294967296}
 for(let day of dates){
  if(day<today||plan[day])continue;
  let candidates=list.filter(r=>!r.catalog&&r.steps&&!used.has(String(r.id)));
  if(!candidates.length)break;
  function score(r){return (r.coverage||0)*100-(r.missing?.length||0)*2+(r.soonItems?.length?8:0)-(r.recentlyCooked?18:0)+(ratings.get(String(r.id))||0)*3-(types.get(r.type)||0)*10+tie(r.id,day)*4}
  let best=candidates.reduce((a,b)=>score(b)>score(a)?b:a);
  proposed[day]=best.id;used.add(String(best.id));types.set(best.type,(types.get(best.type)||0)+1);
 }
 return proposed;
}
const api={registerIngredients,ingredientMeta,match,safeUrl,noteKey,suggestWeek,cookingSteps,shiftDate,weekDates,expiringItems,dailyPick,plannedShopping,pickRandom,reconcile,fold,search,norm,ingredientKeys,recommend,cookingInventory,applyCooking,blank,item,recipe,normalize,parseImport,merge,rank};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Kitchen=api;
})(globalThis);
