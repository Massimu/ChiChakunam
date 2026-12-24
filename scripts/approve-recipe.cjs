const fs=require('node:fs');
const event=JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH,'utf8'));
const issue=event.issue;
if(!issue || !Number.isSafeInteger(issue.number))throw Error('Missing issue');
const match=String(issue.body||'').match(/```json\s*([\s\S]*?)```/i);
if(!match)throw Error('Missing recipe JSON');
const p=JSON.parse(match[1]);
function text(v,max){return typeof v==='string'?v.trim().slice(0,max):''}
function list(v,max){return Array.isArray(v)?v.slice(0,max).map(x=>text(x,150)).filter(Boolean):[]}
const name=text(p.name,150),ingredients=list(p.ingredients,100),steps=text(p.steps,12000);
if(!name||!ingredients.length||!steps)throw Error('Recipe needs a name, ingredients and method');
const reference=text(p.reference,1000);
if(reference&&!/^https?:\/\//i.test(reference))throw Error('Invalid reference URL');
const recipe={id:'community-issue-'+issue.number,name,fa:text(p.fa,150),type:text(p.type,80)||'Other',
 time:Number(p.time)>0?Math.min(1440,Math.round(Number(p.time))):null,ingredients,
 amounts:list(p.amounts,100),steps,faSteps:text(p.faSteps,12000),tags:list(p.tags,30),reference};
const path='community-recipes.json',items=JSON.parse(fs.readFileSync(path,'utf8'));
if(!Array.isArray(items))throw Error('Invalid catalog');
const i=items.findIndex(x=>x.id===recipe.id);
if(i<0)items.push(recipe);else items[i]=recipe;
fs.writeFileSync(path,JSON.stringify(items,null,2)+'\n');
