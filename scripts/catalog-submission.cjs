// Validation runs only after a maintainer labels a public issue. Private
// profile data is never read. Keep attribution when correcting existing items.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),Intel=require('../intelligence.js'),Intake=require('../recipe-intake.js');
const {safeUrl,ingredientMeta}=require('../kitchen.js'),{key}=require('./build-expanded-catalog.cjs');
function publicRecords(){
 let rows=['recipes-persian','recipes-persian-table','recipes-bakery','recipes-home','recipes-collection','recipes-extra'].flatMap(x=>require(path.join(root,x+'.js')));
 rows.push(...require('../catalog.js').recipes);
 const ctx={};vm.runInNewContext(fs.readFileSync(path.join(root,'starter-data.js'),'utf8')+';globalThis.rows=starterRecipes',ctx);
 rows.push(...ctx.rows.map(r=>({...r,id:'starter-'+r.id})));
 const manifest=require('../data/catalog-manifest.json');
 for(let file of [...Array.from({length:16},(_,i)=>'data/recipes-'+String(i).padStart(2,'0')+'.json'),...manifest.world.files,...manifest.heritage.files])
  rows.push(...JSON.parse(fs.readFileSync(path.join(root,file),'utf8')));
 rows.push(...JSON.parse(fs.readFileSync(path.join(root,'community-recipes.json'),'utf8')));
 return new Map(rows.map(r=>[String(r.id),r]));
}
function text(v,n){return typeof v==='string'?v.trim().slice(0,n):''}
function list(v,n,size){return Array.isArray(v)?v.slice(0,n).map(x=>text(x,size)):[]}
function sourceInfo(s){
 if(!s||typeof s!=='object')return null;
 let url=safeUrl(s.url),credit=text(s.credit,500),license=text(s.license,120);
 if(!url||!credit||!license)throw Error('Source attribution needs a valid URL, credit and license.');
 return {url,credit,license,...(safeUrl(s.history)?{history:safeUrl(s.history)}:{}),
  ...(safeUrl(s.archive)?{archive:safeUrl(s.archive)}:{}),...(text(s.changes,500)?{changes:text(s.changes,500)}:{}),
  ...(s.translated===true?{translated:true}:{})};
}
function prepare(p,issueNumber,records){
 if(!p||typeof p!=='object'||!Number.isSafeInteger(issueNumber)||issueNumber<1)throw Error('Invalid proposal.');
 const operation=p.operation||'add';
 if(!['add','update'].includes(operation))throw Error('Unknown operation.');
 const target=operation==='update'?text(p.targetId,160):null,original=target?records.get(target):null;
 if(operation==='update'&&!original)throw Error('Correction target is not in the public databank.');
 const name=text(p.name,150),fa=text(p.fa,150),ingredients=list(p.ingredients,100,150).filter(Boolean),steps=text(p.steps,12000);
 if(!name||!ingredients.length||!steps)throw Error('Recipe needs a name, ingredients and method.');
 const names=[name,fa].filter(Boolean).map(key);
 const duplicate=[...records.values()].find(r=>String(r.id)!==target&&[r.name,r.fa].filter(Boolean).some(n=>names.includes(key(n))));
 // Existing collections can already contain variants with the same title.
 if(duplicate&&(!original||![original.name,original.fa].filter(Boolean).some(n=>names.includes(key(n)))))
  throw Error('A matching public title exists. Submit a correction to '+duplicate.id+' or use a distinct title.');
 const reference=text(p.reference,1000);if(reference&&!safeUrl(reference))throw Error('Invalid reference URL.');
 const type=text(p.type,80)||'Unspecified',tags=list(p.tags,30,80).filter(Boolean);
 const inferred=Intake.labels({name,fa,type,ingredients,tags},Intel);
 const source=original?.source||sourceInfo(p.source);
 const meta=ingredientMeta(p.ingredientMeta),allowedCategories=new Set(Intel.bank.map(i=>i.category));
 const labels=Object.fromEntries(ingredients.filter(n=>meta[n]).map(n=>{
  let m=meta[n];return [n,{...m,category:allowedCategories.has(m.category)?m.category:Intel.classify(n).category}];
 }));
 const recipe={id:target||'community-issue-'+issueNumber,name,fa,type,
  time:Number(p.time)>0?Math.min(1440,Math.round(Number(p.time))):null,ingredients,
  amounts:list(p.amounts,100,150),ingredientMeta:labels,steps,faSteps:text(p.faSteps,12000),
  tags:[...new Set([...tags,...inferred.courses,...inferred.groups])],reference};
 if(source)recipe.source={...source,...(operation==='update'?{changes:'Community correction reviewed by a maintainer.'}:{})};
 // Preserve source-specific metadata when a public record is corrected.
 if(original?.historical)recipe.historical=true;
 if(Number.isInteger(original?.baseServings))recipe.baseServings=original.baseServings;
 return recipe;
}
module.exports={publicRecords,prepare};
