(function(root){
'use strict';
// Local parsing only. Every imported recipe is reviewed before it is saved.
const fold=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/ي|ى/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200d\u064b-\u065f]/g,' ').replace(/\s+/g,' ').trim();
const digits=s=>s.replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)-(c>='۰'&&c<='۹'?1776:1632)));
const strip=s=>String(s||'').trim().replace(/^[\s•●▪*–—-]+/,'').replace(/^\d+[.)]\s+/,'').trim();
const units='cups?|tablespoons?|teaspoons?|tbsp\\.?|tsp\\.?|grams?|kilograms?|kg|g|ml|liters?|litres?|ounces?|oz|pounds?|lbs?|cloves?|slices?|pinch(?:es)?|پیمانه|لیوان|قاشق غذاخوری|قاشق چای خوری|قاشق چایخوری|قاشق|گرم|کیلوگرم|کیلو|میلی لیتر|عدد|حبه|کمی';
const amountPattern=new RegExp('^((?:\\d+(?:[.,]\\d+)?(?:\\s*[/⁄]\\s*\\d+)?(?:\\s*[½¼¾⅓⅔])?|[½¼¾⅓⅔])(?:\\s*(?:'+units+'))?)(?=\\s|$)\\s*(?:of\\s+)?(.+)$','i');
function ingredient(line){
 let raw=strip(line),m=digits(raw).match(amountPattern);
 if(!m)return {name:raw,amount:''};
 // Slice the original text so Persian numerals are preserved for display.
 return {name:m[2].trim(),amount:raw.slice(0,raw.length-m[2].length).trim().replace(/\s+of$/i,'')};
}
function section(line){
 let k=fold(strip(line)).replace(/[:：]+$/,'').trim();
 if(/^(ingredients?|what you need|مواد لازم|مواد اولیه|مواد مورد نیاز)$/.test(k))return 'ingredients';
 if(/^(instructions?|directions?|method|steps?|preparation|cooking instructions|طرز تهیه|روش تهیه|دستور پخت|دستور تهیه|مراحل پخت)$/.test(k))return 'steps';
 return '';
}
function duration(s){
 if(typeof s==='number')return s>0?Math.round(s):0;
 let m=String(s||'').match(/^PT(?:(\d+)H)?(?:(\d+)M)?/i);
 if(m)return (+m[1]||0)*60+(+m[2]||0);
 m=digits(String(s||'')).match(/\d+/);return m?+m[0]:0;
}
function instructions(x){
 if(!x)return '';
 if(typeof x==='string')return x.trim();
 if(Array.isArray(x))return x.map(instructions).filter(Boolean).join('\n');
 if(typeof x==='object')return [x.text||'',instructions(x.itemListElement||x.steps||[])].filter(Boolean).join('\n');
 return '';
}
function ingList(x){
 if(Array.isArray(x))return x.map(v=>typeof v==='string'?ingredient(v):{name:String(v?.name||v?.ingredient||'').trim(),amount:String(v?.amount||v?.quantity||'')}).filter(v=>v.name);
 if(typeof x==='string')return x.split(/[\n;؛]+|,(?=\s*[\d۰-۹٠-٩½¼¾⅓⅔])/).map(ingredient).filter(v=>v.name);
 return [];
}
function normalizeRecipe(x){
 if(!x||typeof x!=='object')return null;
 let name=String(x.name||x.title||'').trim(),ings=ingList(x.recipeIngredient||x.ingredients);
 let steps=instructions(x.recipeInstructions||x.steps||x.instructions||x.method);
 if(!name||!ings.length||!steps)return null;
 let tags=[x.recipeCategory,x.tags,x.keywords].flat().filter(Boolean).flatMap(v=>String(v).split(/[,،;]/)).map(t=>t.trim()).filter(Boolean);
 let ref=String(x.url||x.reference||'');if(!/^https?:\/\//i.test(ref))ref='';
 return {name,fa:String(x.fa||''),type:String(x.recipeCuisine||x.cuisine||x.type||'Personal'),time:duration(x.totalTime||x.time||x.minutes),
  ingredients:ings.map(i=>i.name),amounts:Array.isArray(x.amounts)?x.amounts.map(String):ings.map(i=>i.amount),steps,faSteps:String(x.faSteps||''),tags,reference:ref};
}
function structured(value){
 let found=[];
 function visit(x,depth=0){
  if(!x||depth>8)return;
  if(Array.isArray(x)){x.forEach(v=>visit(v,depth+1));return}
  if(typeof x!=='object')return;
  if(x['@graph'])visit(x['@graph'],depth+1);
  if(x.recipes)visit(x.recipes,depth+1);
  if(x.recipeIngredient||x.ingredients){let r=normalizeRecipe(x);if(r)found.push(r)}
 }
 visit(value);return found.slice(0,50);
}
function csv(text){
 let rows=[],row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){
  let c=text[i];
  if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++}else quoted=!quoted}
  else if(c===','&&!quoted){row.push(cell);cell=''}
  else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(v=>v.trim()))rows.push(row);row=[];cell=''}
  else cell+=c;
 }
 if(quoted)throw Error('CSV has an unclosed quoted field.');
 row.push(cell);if(row.some(v=>v.trim()))rows.push(row);
 let headers=(rows.shift()||[]).map(fold);
 if(!headers.includes('name')&&!headers.includes('title'))throw Error('CSV needs a name, ingredients and steps header.');
 return structured(rows.map(r=>Object.fromEntries(headers.map((h,i)=>[h,r[i]||'']))));
}
function textRecipe(text){
 let lines=String(text).replace(/\r/g,'').split('\n').map(l=>l.trim().replace(/^#{1,6}\s*/,'').replace(/\*\*/g,'')).filter(Boolean);
 let title='',mode='',ings=[],steps=[],tags=[],time=0,reference='';
 for(let line of lines){
  let marker=section(line);if(marker){mode=marker;continue}
  let meta=line.match(/^(?:title|name|نام|عنوان)\s*[:：]\s*(.+)$/i);if(meta&&!title){title=meta[1];continue}
  meta=line.match(/^(?:tags|labels|category|برچسب|دسته)\s*[:：]\s*(.+)$/i);if(meta){tags.push(...meta[1].split(/[,،;]/).map(x=>x.trim()).filter(Boolean));continue}
  meta=line.match(/^(?:time|total time|زمان)\s*[:：]\s*(.+)$/i);if(meta){time=duration(meta[1]);continue}
  meta=line.match(/^(?:source|url|منبع)\s*[:：]\s*(https?:\/\/\S+)$/i);if(meta){reference=meta[1];continue}
  if(!title&&!mode){title=strip(line);continue}
  if(mode==='ingredients'){ings.push(...line.split(/[;؛]/).map(ingredient).filter(i=>i.name))}
  else if(mode==='steps')steps.push(line.replace(/^[\s•●▪*–—-]+/,''));
  else if(/^\d+[.)]\s/.test(digits(line)))steps.push(line);
  else if(!steps.length)ings.push(ingredient(line));
  else steps.push(line);
 }
 return normalizeRecipe({name:title,ingredients:ings.map(i=>i.name),amounts:ings.map(i=>i.amount),steps:steps.join('\n'),tags,time,reference});
}
function parse(text,filename=''){
 text=String(text||'').replace(/^\uFEFF/,'').trim();if(!text)throw Error('Paste a recipe or choose a file first.');
 if(text.length>1000000)throw Error('Please use a file smaller than 1 MB.');
 if(/\.csv$/i.test(filename))return csv(text);
 if(/^[\[{]/.test(text)){
  try{let out=structured(JSON.parse(text));if(out.length)return out}catch(e){throw Error('Invalid JSON: '+e.message)}
  throw Error('No complete recipes found. Include a name, ingredients and instructions.');
 }
 let recipe=textRecipe(text);
 if(!recipe)throw Error('Could not find a name, ingredients and method. Add Ingredients and Instructions headings.');
 return [recipe];
}
function duplicates(draft,recipes){
 const clean=s=>fold(s).replace(/[\p{P}\p{S}]+/gu,' ').replace(/\s+/g,' ').trim();
 const keys=[draft.name,draft.fa].filter(Boolean).map(clean).filter(Boolean);
 function close(a,b){
  if(a===b)return true;
  let x=new Set(a.split(' ')),y=new Set(b.split(' '));
  let common=[...x].filter(w=>y.has(w)).length;
  return common>=2&&common/Math.max(x.size,y.size)>=0.8;
 }
 return recipes.filter(r=>[r.name,r.fa].filter(Boolean).map(clean).some(n=>keys.some(k=>close(k,n)))).slice(0,5);
}
function labels(draft,intel){
 let inferred=intel.foodTags(draft),courses=inferred.filter(t=>intel.courseNames.includes(t));
 let groups=[...new Set((draft.ingredients||[]).map(i=>intel.classify(i).category).filter(t=>t&&t!=='Unclassified'&&t!=='Food taxonomy'))];
 return {courses:[...new Set(courses)],groups};
}
const api={parse,ingredient,normalizeRecipe,duplicates,labels,fold};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ChichaIntake=api;
})(globalThis);
