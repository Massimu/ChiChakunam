(function(root){
'use strict';
const aliases={eggs:'egg',eier:'egg',ei:'egg',tomatoes:'tomato',tomaten:'tomato',potatoes:'potato',kartoffeln:'potato',kartoffel:'potato',onions:'onion',zwiebel:'onion',zwiebeln:'onion',reis:'rice',milch:'milk',garlics:'garlic',knoblauch:'garlic',lentil:'lentils',linsen:'lentils',chickpea:'chickpeas',kichererbsen:'chickpeas',bean:'beans',bohnen:'beans',yoghurt:'yogurt',joghurt:'yogurt',butter:'butter',parsley:'parsley',petersilie:'parsley',kurkuma:'turmeric',safran:'saffron',gurke:'cucumber',apfel:'apple',haferflocken:'oats',روغن:'oil','برنج':'rice','پیاز':'onion','گوجه فرنگی':'tomato','تخم مرغ':'egg','عدس':'lentils','سیب زمینی':'potato'};
function fold(s){return String(s||'').normalize('NFKC').toLowerCase().replace(/ي|ى/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200d\u200e\u200f\u064b-\u065f]/g,' ').replace(/\s+/g,' ').trim()}
const canonical=new Map(),memo=new Map();let taxonomyReady=false;
function norm(s){let x=fold(s);if(root.ChichaIntel){let c=root.ChichaIntel.classify(s);if(c.known)x=fold(c.en)}if(memo.has(x))return memo.get(x);
 if(!taxonomyReady){if(root.ChichaCatalog)for(let i of root.ChichaCatalog.ingredients)for(let v of [i.id,i.en,i.fa])canonical.set(fold(v),fold(i.en));
 if(root.ChichaTaxonomy)for(let [en,fa,de,alt] of root.ChichaTaxonomy)for(let v of [en,...fa,...alt])if(!canonical.has(fold(v)))canonical.set(fold(v),fold(en));
 taxonomyReady=true;}
 let value=canonical.get(x)||x;value=aliases[value]||value;memo.set(x,value);return value}
function search(s,q){let words=fold(q).split(' ').filter(Boolean);let text=fold(s);return words.every(w=>text.includes(w))}
const blank=()=>({version:2,profileId:'',favorites:[],notes:[],pantry:[],shopping:[],plan:{},cooked:[],customRecipes:[],ingredients:[]});
function item(x){
 if(typeof x==='string')x={name:x};if(!x||typeof x!=='object')return null;
 let name=String(x.name||x.ingredient||x.title||'').trim();
 let info=root.ChichaIntel?.classify(name),category=String(x.category||'');
 if(!category||category==='Other'||category==='Unclassified')category=info?.category||category||'Unclassified';
 let tags=[...new Set([...(Array.isArray(x.tags)?x.tags.map(String):[]),...(info?.tags||[])])];
 return {name,qty:String(x.qty??x.quantity??''),category,expiry:String(x.expiry||''),tags};
}
function recipe(x,id){if(!x||typeof x!=='object')return null;let name=String(x.name||x.title||'').trim();let raw=x.ingredients;if(!name||!Array.isArray(raw))return null;let ingredients=raw.map(i=>typeof i==='string'?i:String(i?.name||i?.ingredient||'')).filter(Boolean);if(!ingredients.length)return null;return {id:String(x.id??id),name,type:String(x.type||x.cuisine||'Other'),time:Number(x.time||x.minutes)||30,ingredients,steps:Array.isArray(x.steps)?x.steps.join('\n'):String(x.steps||x.instructions||''),fa:x.fa||'',faSteps:x.faSteps||'',amounts:Array.isArray(x.amounts)?x.amounts.map(String):[],tags:Array.isArray(x.tags)?x.tags.map(String):[],source:x.source||null}}
function mergeItems(a,b){let m=new Map();for(let x of [...a,...b]){let v=item(x);if(v?.name)m.set(norm(v.name),v)}return [...m.values()]}
function normalize(data){let d=blank();if(!data||typeof data!=='object')return d;d.favorites=Array.isArray(data.favorites)?data.favorites.map(String):[];d.profileId=typeof data.profileId==='string'?data.profileId:'';d.notes=Array.isArray(data.notes)?data.notes.filter(n=>typeof n?.text==='string'):[];d.pantry=mergeItems([],Array.isArray(data.pantry)?data.pantry:[]);d.shopping=[...new Set((Array.isArray(data.shopping)?data.shopping:[]).map(x=>typeof x==='string'?x:x?.name).filter(Boolean))];d.plan=data.plan&&typeof data.plan==='object'&&!Array.isArray(data.plan)?data.plan:{};d.cooked=Array.isArray(data.cooked)?data.cooked:[];d.customRecipes=(Array.isArray(data.customRecipes)?data.customRecipes:[]).map((r,i)=>recipe(r,'import-'+i)).filter(Boolean);d.ingredients=mergeItems([],Array.isArray(data.ingredients)?data.ingredients:[]);return d}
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
function rank(recipes,pantry){return recipes.map(r=>match(r,pantry)).sort((a,b)=>b.coverage-a.coverage||a.missing.length-b.missing.length||b.matched-a.matched||(a.time||30)-(b.time||30))}
function parseImport(raw,filename=''){let result={pantry:[],shopping:[],customRecipes:[],ingredients:[],plan:{},cooked:[]};if(raw&&typeof raw==='object'&&!Array.isArray(raw)&&('pantry'in raw||'customRecipes'in raw)){return normalize(raw)}
let arr=Array.isArray(raw)?raw:raw?.recipes||raw?.ingredients||[];if(!Array.isArray(arr))throw Error('Unsupported JSON structure');let kind=/recipe|cuisine/i.test(filename)||arr.some(x=>x&&Array.isArray(x.ingredients))?'recipes':/pantry/i.test(filename)?'pantry':'ingredients';
if(kind==='recipes')result.customRecipes=arr.map((r,i)=>recipe(r,'import-'+norm(r?.name||r?.title||i))).filter(Boolean);
else result[kind]=mergeItems([],arr);return normalize(result)}
function merge(a,b){let d=normalize(a),v=normalize(b);d.profileId=v.profileId||d.profileId;d.favorites=[...new Set([...d.favorites,...v.favorites])];d.notes=[...new Map([...d.notes,...v.notes].map(n=>[n.name+'|'+n.text,n])).values()];d.pantry=mergeItems(d.pantry,v.pantry);d.ingredients=mergeItems(d.ingredients,v.ingredients);d.shopping=[...new Set([...d.shopping,...v.shopping])];let m=new Map([...d.customRecipes,...v.customRecipes].map(r=>[norm(r.name),r]));d.customRecipes=[...m.values()];d.plan={...d.plan,...v.plan};d.cooked=[...new Map([...d.cooked,...v.cooked].map(c=>[JSON.stringify(c),c])).values()];return d}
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
 out.favorites=combine(b.favorites,l.favorites,r.favorites,x=>x);
 out.pantry=combine(b.pantry,l.pantry,r.pantry,x=>norm(x.name));
 out.ingredients=combine(b.ingredients,l.ingredients,r.ingredients,x=>norm(x.name));
 out.customRecipes=combine(b.customRecipes,l.customRecipes,r.customRecipes,x=>String(x.id));
 out.shopping=combine(b.shopping,l.shopping,r.shopping,norm);
 out.cooked=combine(b.cooked,l.cooked,r.cooked,x=>JSON.stringify(x));
 out.notes=combine(b.notes,l.notes,r.notes,x=>x.name+'|'+x.text);
 let entries=o=>Object.entries(o.plan);
 out.plan=Object.fromEntries(combine(entries(b),entries(l),entries(r),x=>x[0]));
 // Plan entries are pairs, so convert the merged pairs to an object.
 out.profileId=r.profileId||l.profileId;return out;
}
const api={reconcile,fold,search,norm,ingredientKeys,blank,item,recipe,normalize,parseImport,merge,rank};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Kitchen=api;
})(globalThis);
