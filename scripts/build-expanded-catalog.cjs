// Rebuild the public expansion with Node 18+. Sources are pinned and each
// downloaded Git blob is verified before it is parsed. No credentials needed.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),lock=require('./expanded-sources.json');
const types={'cocina-mexicana':'Mexican','cocina-espanola':'Spanish','japanese-kitchen':'Japanese','filipino-kitchen':'Filipino','chinese-kitchen':'Chinese','victorian-britain':'British','jewish-kitchen':'Jewish','cucina-italiana':'Italian','indian-kitchen':'Indian','ottoman-turkish':'Turkish','west-indies':'Caribbean','louisiana-creole':'American','cocina-argentina':'Argentinian','cocina-chilena':'Chilean','cozinha-brasileira':'Brazilian','cuisine-francaise':'French','kuchnia-polska':'Polish','cocina-guatemalteca':'Guatemalan'};
const courses={main:'Main dishes',soup:'Soups',bread:'Bread',snack:'Snacks',salad:'Salads',sauce:'Sauces & dips',breakfast:'Breakfast',dessert:'Desserts',side:'Side dishes',drink:'Drinks'};
async function source(repo,commit,file,blob){
 const url='https://raw.githubusercontent.com/'+repo+'/'+commit+'/'+file;
 const response=await fetch(url);if(!response.ok)throw Error('Download failed: '+url);
 const bytes=Buffer.from(await response.arrayBuffer());
 const hash=crypto.createHash('sha1').update('blob '+bytes.length).update(Buffer.from([0])).update(bytes).digest('hex');
 if(hash!==blob)throw Error('Source checksum mismatch: '+file);
 return bytes.toString('utf8');
}
function world(u){
 const countries=new Map(u.countries.map(c=>[c.code,c.cuisine.en.replace(/ cuisine$/i,'')]));
 return u.recipes.filter(r=>r.country!=='DE').map(r=>({
  id:'unitools-'+r.slug,name:r.name.en,type:countries.get(r.country)||'International',
  tags:[courses[r.category]||'Main dishes'],time:(r.prepMinutes||0)+(r.cookMinutes||0)||null,
  baseServings:r.baseServings,ingredients:r.ingredients.map(i=>i.name.en),
  amounts:r.ingredients.map(i=>i.quantity==null?'To taste':[i.quantity,i.unit==='piece'?'piece':i.unit].filter(Boolean).join(' ')),
  steps:r.steps.map(s=>s.text.en).join('\n'),
  source:{url:'https://github.com/'+lock.world.repo+'/blob/'+lock.world.commit+'/'+lock.world.path,credit:'UniTools — theunitools.com · '+r.slug,license:'CC BY-SA 4.0',changes:'Structured fields adapted for ChiChakunam'}
 }));
}
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
function heritage(rows,p){
 const blocked=/\b(borax|saltpetre|saltpeter|salt-petre|alum|lead|arsenic|belladonna|peach.leaves|bitter almonds|laudanum|ammonia|soda for washing|raw milk|uncooked pork|wild mushroom|live coals|red.hot iron|red hot iron|live turtle|turtle|calomel)\b/i;
 const refs=/\b(as (?:in|for|above|before|directed)|previous (?:recipe|soup|sauce)|preceding|see (?:recipe|no\.?|number)|no\.\s*\d+|number\s+\d+|recipe\s+(?:for|above|below)|same (?:way|manner)|as directed|as explained)\b/i;
 let out=[];
 for(let r of rows){
  if(r.license!=='public-domain'||!r.source_url?.startsWith('https://')||Number(r.source_year)>1920||Number(r.source_year)<1500)continue;
  let m=/^## Ingredients\s*([\s\S]*?)\s*## Directions\s*([\s\S]*)$/i.exec(r.body||'');if(!m)continue;
  let ingredients=m[1].split('\n').map(x=>x.replace(/^\s*[-*]\s*/,'').trim()).filter(Boolean);
  let steps=m[2].split('\n').map(x=>x.replace(/^\s*\d+[.)]\s*/,'').trim()).filter(Boolean).join('\n');
  if(ingredients.length<3||ingredients.length>25||steps.length<90||steps.length>5000||!r.title||r.title.length>110||blocked.test(r.body)||refs.test(r.body)||/[<>]/.test(r.body)||/\b(see page|recipe above|as follows|in the foregoing)\b/i.test(r.body))continue;
  let id='archive-'+p+'-'+r.slug;if(id.length>160)continue;
  out.push({id,name:r.title,type:types[p],ingredients,steps,tags:[types[p]],historical:true,source:{
   url:r.source_url,archive:'https://github.com/'+lock.heritage.repo+'/blob/'+lock.heritage.commit+'/collections/'+p+'/recipes.jsonl',
   credit:[r.author,r.source_title,r.source_year,'Open Recipe Archive'].filter(Boolean).join(' · '),
   license:'Public domain source · historical adaptation',year:Number(r.source_year)}});
 }
 return out.sort((a,b)=>hash(a.id)-hash(b.id)).slice(0,400);
}
function key(s){return String(s).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()}
function existingTitles(){
 let rows=['recipes-persian','recipes-persian-table','recipes-bakery','recipes-home','recipes-collection','recipes-extra'].flatMap(x=>require(path.join(root,x+'.js')));
 rows.push(...require(path.join(root,'catalog.js')).recipes);
 const ctx={};vm.runInNewContext(fs.readFileSync(path.join(root,'starter-data.js'),'utf8')+';globalThis.rows=starterRecipes',ctx);rows.push(...ctx.rows);
 for(let i=0;i<16;i++)rows.push(...JSON.parse(fs.readFileSync(path.join(root,'data','recipes-'+String(i).padStart(2,'0')+'.json'))));
 return new Set(rows.map(r=>key(r.name)));
}
function writeShelf(name,rows,size,seen){
 let unique=rows.filter(r=>{let k=key(r.name);if(!k||seen.has(k))return false;seen.add(k);return true}),files=[];
 for(let i=0;i<unique.length;i+=size){
  let file=name+'-'+String(i/size).padStart(2,'0')+'.json';
  fs.writeFileSync(path.join(root,'data',file),JSON.stringify(unique.slice(i,i+size))+'\n');files.push('data/'+file);
 }
 return {count:unique.length,files};
}
// Search metadata is small enough to load with the app. Full historical
// instructions stay in their source shards and are fetched when opened.
function writeIndex(manifest){
 const index=[];
 for(let file of manifest.heritage.files){
  for(let r of JSON.parse(fs.readFileSync(path.join(root,file),'utf8')))
   index.push({id:r.id,name:r.name,fa:r.fa||'',type:r.type,tags:r.tags||[],ingredients:r.ingredients,historical:true,detailFile:file});
 }
 manifest.index=[];
 for(let i=0;i<index.length;i+=350){
  let file='data/catalog-index-'+String(i/350).padStart(2,'0')+'.json';
  fs.writeFileSync(path.join(root,file),JSON.stringify(index.slice(i,i+350))+'\n');manifest.index.push(file);
 }
}
async function main(){
 const w=world(JSON.parse(await source(lock.world.repo,lock.world.commit,lock.world.path,lock.world.blob)));
 let h=[];
 for(let c of lock.heritage.collections){
  let file='collections/'+c.name+'/recipes.jsonl';
  let raw=await source(lock.heritage.repo,lock.heritage.commit,file,c.blob);
  h.push(...heritage(raw.trim().split('\n').map(JSON.parse),c.name));
 }
 const seen=existingTitles(),manifest={world:writeShelf('world',w,125,seen),heritage:writeShelf('heritage',h,240,seen)};
 writeIndex(manifest);
 fs.writeFileSync(path.join(root,'data/catalog-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 console.log(manifest.world.count+' world and '+manifest.heritage.count+' historical recipes');
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={key,world,heritage,existingTitles,writeShelf,writeIndex};
