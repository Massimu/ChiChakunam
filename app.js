'use strict';
const $=id=>document.getElementById(id);
const key='chicha-kitchen';let data;try{data=Kitchen.normalize(JSON.parse(localStorage.getItem(key)))}catch{data=Kitchen.blank()}
let tab='discover',query='',cuisine='All',ready=false,maxTime=120,toastTimer,selected=[],selectionMode=false;
const norm=Kitchen.norm;
function el(tag,txt,cls){let n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n}
function btn(txt,fn,cls){let b=el('button',txt,cls);b.type='button';b.onclick=fn;return b}
let connection=null,syncTimer=null,syncBusy=false,syncAgain=false,lastSynced=null,baseline=null;
function save(){try{let old=localStorage.getItem(key);if(old)localStorage.setItem(key+'-previous',old);localStorage.setItem(key,JSON.stringify(data));scheduleSync()}catch{toast('Storage full. Export a backup now.')}}
// Only sync after explicit connection. Never store credentials in browser storage.
function scheduleSync(){if(!connection)return;clearTimeout(syncTimer);syncTimer=setTimeout(()=>syncKitchen(),5000)}
async function syncKitchen(){
 if(!connection||!navigator.onLine)return;
 if(syncBusy){syncAgain=true;return}
 const c=connection;syncBusy=true;
 try{
  const snapshot=JSON.stringify(data),remote=await KitchenSync.read(c.repo,c.token,c.pass);
  if(connection===c&&snapshot===lastSynced&&remote.sha===c.sha)return;
  if(connection!==c)return;
  // Preserve remote records, and let current local values win for matching items.
  if(remote.data){if(data.profileId&&remote.data.profileId&&data.profileId!==remote.data.profileId)throw Error('Profile mismatch. Reconnect to restore the repository profile.');const merged=baseline?Kitchen.reconcile(baseline,JSON.parse(snapshot),remote.data):Kitchen.merge(remote.data,JSON.parse(snapshot));if(JSON.stringify(data)!==snapshot){syncAgain=true;return}data=merged;localStorage.setItem(key,JSON.stringify(data));render()}
  const sent=JSON.stringify(data);
  if(remote.data&&sent===JSON.stringify(remote.data)){lastSynced=sent;baseline=JSON.parse(sent);c.sha=remote.sha;return}
  const result=await KitchenSync.write(c.repo,c.token,c.pass,data,remote.sha);
  if(connection===c){lastSynced=sent;baseline=JSON.parse(sent);c.sha=result.content?.sha||null}
  if(connection===c)toast('Private backup synced');
 }catch(e){if(connection===c)toast('Sync paused: '+e.message)}
 finally{syncBusy=false;if(syncAgain){syncAgain=false;scheduleSync()}}
}
addEventListener('online',()=>syncKitchen());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncKitchen()});
setInterval(()=>syncKitchen(),300000);
function toast(s){$('toast').textContent=s;$('toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.display='none',2800)}
function modal(title){let d=$('dialog');d.replaceChildren(el('h2',title));if(!$('modal').open)$('modal').showModal();return d}
$('close').onclick=()=>$('modal').close();
const base=[...ChichaCatalog.recipes,...starterRecipes.map(r=>({...r,id:'starter-'+r.id}))];
function allRecipes(){let m=new Map([...base,...data.customRecipes].map(r=>[String(r.id),r]));return [...m.values()]}
function ranked(){return Kitchen.rank(allRecipes(),selectionMode?selected.map(Kitchen.item):data.pantry)}
function bilingual(i){return i?i.en+' · '+i.fa:''}
function ingredientText(name){let i=ChichaCatalog.ingredients.find(x=>norm(x.en)===norm(name));return i?bilingual(i):name}
function recipeText(r){return [r.name,r.fa,r.type,...r.ingredients,...r.ingredients.map(ingredientText)].filter(Boolean).join(' ')}
function suggest(input,holder,onPick){
 function draw(){holder.replaceChildren();let q=input.value.trim();if(!q)return;
 let found=ChichaCatalog.ingredients.filter(i=>Kitchen.search([i.en,i.fa,i.id].join(' '),q)||norm(i.en)===norm(q)).slice(0,8);
 for(let i of found)holder.append(btn(bilingual(i),()=>{onPick(i.en);input.value='';holder.replaceChildren()},'suggestion'));
 if(!found.length)holder.append(el('small','No suggestion. You can add your own ingredient.','muted'));
 }
 input.addEventListener('input',draw);
}
function picker(){
 let wrap=el('section',null,'card picker'),title=el('h3','Choose ingredients'),input=el('input'),hints=el('div',null,'suggestions'),chips=el('div',null,'actions');
 input.placeholder='Search rice / برنج';input.setAttribute('aria-label','Find ingredients in English or Persian');
 function draw(){chips.replaceChildren(...selected.map(n=>btn(ingredientText(n)+' ×',()=>{selected=selected.filter(x=>norm(x)!==norm(n));draw()},'pill')))}
 function add(n){n=n.trim();if(n&&!selected.some(x=>norm(x)===norm(n)))selected.push(n);input.value='';hints.replaceChildren();draw()}
 suggest(input,hints,add);wrap.append(title,el('p','Pick ingredients to explore meals without changing your pantry.','muted'),input,hints,btn('Add typed ingredient',()=>add(input.value)),chips,
 btn('Find meals with selection',()=>{if(!selected.length){toast('Choose at least one ingredient');return}selectionMode=true;tab='discover';ready=false;render()},'primary'),
 btn('Use my pantry instead',()=>{selectionMode=false;selected=[];render()}));draw();return wrap
}

function addShop(s){if(!data.shopping.some(x=>norm(x)===norm(s)))data.shopping.push(s);save()}
function recipeDetail(r){let d=modal(r.name);let p=new Set(data.pantry.map(i=>norm(i.name)));if(r.fa)d.append(el('p',r.fa,'persian'));d.append(el('p',r.type+(r.catalog?' · Ingredient guide':' · '+r.time+' min'),'muted'),el('h3','Ingredients'));for(let i of r.ingredients)d.append(el('span',(p.has(norm(i))?'✓ ':'○ ')+i,p.has(norm(i))?'pill':'pill warn'));d.append(el('h3','Method'),el('p',r.steps||(r.catalog?'Ingredient guide only. Add your own tested method.':'No instructions provided.')));let actions=el('div',null,'actions');
 actions.append(btn('Add missing to shopping',()=>{r.ingredients.filter(i=>!p.has(norm(i))).forEach(addShop);toast('Shopping list updated')}),btn('Plan meal',()=>{let date=prompt('Date (YYYY-MM-DD)',new Date().toLocaleDateString('sv-SE'));if(date&&/^\d{4}-\d{2}-\d{2}$/.test(date)){data.plan[date]=r.id;save();toast('Meal planned')}}),btn('Mark cooked',()=>{data.cooked.push({id:r.id,at:Date.now(),name:r.name});save();$('modal').close();toast('Cooking recorded')}));if(r.catalog)actions.append(btn('Save with my method',()=>{let m=modal('Save '+r.name),method=el('textarea');m.append(el('p','Add your own preparation instructions.'),method,btn('Save private recipe',()=>{if(!method.value.trim())return;data.customRecipes.push({...r,id:'custom-'+crypto.randomUUID(),catalog:false,steps:method.value});save();$('modal').close();render();toast('Recipe saved')},'primary'))}));d.append(actions)}
function recipeCard(r){let c=el('article',null,'card recipe');c.append(el('span',r.type,'pill'),el('h3',r.name),el('p',r.fa||'','persian'),el('p',(r.catalog?'Ingredient guide':r.time+' min')+' · '+Math.round(r.coverage*100)+'% available','muted'));let bar=el('div',null,'bar'),i=el('i');i.style.width=r.coverage*100+'%';bar.append(i);c.append(bar,el('p',r.missing.length?'Missing: '+r.missing.join(', '):'Ready to cook',r.missing.length?'muted':'pill'),btn('View recipe',()=>recipeDetail(r),'primary'));return c}
function go(t){tab=t;query='';cuisine='All';ready=false;maxTime=120;render()}
function render(){
 let list=ranked();$('stats').replaceChildren(...[[data.pantry.length,'pantry items'],[list.filter(r=>!r.missing.length).length,'ready meals'],[data.shopping.length,'shopping items']].map(([n,t])=>el('span',n+' '+t,'stat')));
 document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));let v=$('view');v.replaceChildren();
 if(tab==='discover'||tab==='recipes'){
 v.append(el('h2',tab==='discover'?'Best matches for your pantry':'Recipe collection'));if(tab==='discover')v.append(picker(),el('p',selectionMode?'Matching your selected ingredients':'Matching your saved pantry','muted'));if(tab==='recipes')v.append(btn('Add your recipe',()=>{
 let d=modal('New recipe'),name=field(d,'Recipe name'),type=field(d,'Cuisine'),time=field(d,'Minutes','number'),ings=field(d,'Ingredients separated by commas'),method=el('textarea');d.append(el('label','Method'),method);
 d.append(btn('Save recipe',()=>{let ingredients=ings.value.split(',').map(x=>x.trim()).filter(Boolean);if(!name.value.trim()||!ingredients.length){toast('Add a name and ingredients');return}data.customRecipes.push({id:'custom-'+crypto.randomUUID(),name:name.value.trim(),type:type.value||'Other',time:Math.max(1,Number(time.value)||30),ingredients,steps:method.value});save();$('modal').close();render();toast('Recipe saved')},'primary'));
 }));let f=el('div',null,'filters'),s=el('input');s.placeholder='Search dishes or ingredients';s.value=query;s.setAttribute('aria-label','Search recipes');let sel=el('select');sel.setAttribute('aria-label','Cuisine');for(let x of ['All',...new Set(list.map(r=>r.type))]){let o=el('option',x);sel.append(o)}sel.value=cuisine;let time=el('select');time.setAttribute('aria-label','Maximum cooking time');for(let n of [15,30,45,60,120]){let o=el('option',n===120?'Any time':'≤ '+n+' min');o.value=n;time.append(o)}time.value=maxTime;let label=el('label',null,'pill'),check=el('input');check.type='checkbox';check.checked=ready;label.append(check,document.createTextNode(' Ready only'));f.append(s,sel,time,label);let suggestions=el('div',null,'suggestions');v.append(f,suggestions);let grid=el('div',null,'grid');v.append(grid);
 function draw(){let found=list.filter(r=>(cuisine==='All'||r.type===cuisine)&&(!selectionMode||r.coverage>0)&&(!ready||!r.missing.length)&&(r.catalog||r.time<=maxTime)&&Kitchen.search(recipeText(r),query));grid.replaceChildren(...found.map(recipeCard));if(!found.length)grid.append(el('p','No matches. Adjust the filters.','empty'))}
 s.oninput=()=>{query=s.value;draw();suggestions.replaceChildren();if(query.trim())for(let r of list.filter(r=>Kitchen.search(recipeText(r),query)).slice(0,6))suggestions.append(btn(r.name+(r.fa?' · '+r.fa:''),()=>{suggestions.replaceChildren();recipeDetail(r)},'suggestion'))};sel.onchange=()=>{cuisine=sel.value;draw()};time.onchange=()=>{maxTime=Number(time.value);draw()};check.onchange=()=>{ready=check.checked;draw()};draw();
 }else if(tab==='pantry'){
 v.append(el('h2','Your pantry'));let f=el('form',null,'filters'),n=el('input'),q=el('input'),exp=el('input');n.placeholder='Ingredient / ماده غذایی';n.required=true;q.placeholder='Quantity';exp.type='date';exp.setAttribute('aria-label','Expiry date');let b=el('button','Add ingredient','primary');let hints=el('div',null,'suggestions');suggest(n,hints,name=>{n.value=name});f.append(n,q,exp,b);f.onsubmit=e=>{e.preventDefault();let x=Kitchen.item({name:n.value,qty:q.value,expiry:exp.value});if(!x.name)return;let old=data.pantry.find(p=>norm(p.name)===norm(x.name));if(old)Object.assign(old,x);else data.pantry.push(x);save();render()};v.append(f,hints);
 data.pantry.forEach((p,i)=>{let c=el('div',null,'card line item');c.append(el('strong',ingredientText(p.name)+(p.qty?' · '+p.qty:'')),el('span',p.expiry?'Use by '+p.expiry:'','muted'),btn('Edit',()=>{let d=modal('Edit ingredient'),a=el('input'),q=el('input'),e=el('input');a.value=p.name;q.value=p.qty;e.type='date';e.value=p.expiry;d.append(a,q,e,btn('Save',()=>{if(!a.value.trim())return;Object.assign(p,{name:a.value.trim(),qty:q.value,expiry:e.value});save();$('modal').close();render()}))}),btn('Remove',()=>{data.pantry.splice(i,1);save();render()}));v.append(c)});
 if(!data.pantry.length)v.append(el('p','Add ingredients or import your pantry JSON in Backup & sync.','empty'));v.append(btn('Find meals',()=>go('discover'),'primary'));
 }else if(tab==='shop'){
 v.append(el('h2','Shopping list'));let f=el('form',null,'filters'),n=el('input');n.placeholder='Add shopping item';n.required=true;f.append(n,el('button','Add'));f.onsubmit=e=>{e.preventDefault();if(n.value.trim())addShop(n.value.trim());render()};v.append(f);
 data.shopping.forEach((s,i)=>{let c=el('div',null,'card line item');c.append(el('span',s),btn('Move to pantry',()=>{if(!data.pantry.some(p=>norm(p.name)===norm(s)))data.pantry.push(Kitchen.item(s));data.shopping.splice(i,1);save();render()}),btn('Remove',()=>{data.shopping.splice(i,1);save();render()}));v.append(c)});
 }else if(tab==='plan'){
 v.append(el('h2','Meal plan'));for(let [date,id] of Object.entries(data.plan).sort()){let r=allRecipes().find(x=>String(x.id)===String(id)||String(x.id)==='starter-'+String(id));if(!r)continue;let c=el('div',null,'card line item');c.append(el('strong',date+' · '+r.name),btn('View',()=>recipeDetail(r)),btn('Remove',()=>{delete data.plan[date];save();render()}));v.append(c)}v.append(el('p','Open a recipe and choose Plan meal.','muted'),btn('Explore recipes',()=>go('recipes')));
 }else{v.append(el('h2','Cooking history'));for(let c of [...data.cooked].reverse())v.append(el('p',(c.name||'Meal')+' · '+new Date(c.at).toLocaleDateString(),'card'));if(!data.cooked.length)v.append(el('p','Meals you mark cooked appear here.','empty'))}
}
$('nav').onclick=e=>{if(e.target.dataset.tab)go(e.target.dataset.tab)};
function download(name,obj){let a=el('a'),url=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function field(d,label,type='text'){let l=el('label',label),i=el('input');i.type=type;l.append(i);d.append(l);return i}
$('backup').onclick=()=>{let d=modal('Backup & sync');d.append(el('p','Kitchen data is stored on this device. Export regularly to keep an independent copy.'));d.append(btn('Export full kitchen backup',()=>download('chichakunam-backup.json',data),'primary'));
 let l=el('label','Import JSON or private Markdown notes'),f=el('input');f.type='file';f.accept='.json,.md,.txt,application/json,text/plain';f.multiple=true;l.append(f);d.append(l);
 f.onchange=async()=>{try{let incoming=Kitchen.blank(),count=0;for(let file of f.files){let content=await file.text();if(/\.(md|txt)$/i.test(file.name)){incoming.notes.push({name:file.name,text:content});continue}let raw=JSON.parse(content);let parsed=Kitchen.parseImport(raw,file.name);count+=parsed.pantry.length+parsed.customRecipes.length+parsed.ingredients.length+parsed.shopping.length;incoming=Kitchen.merge(incoming,parsed)}if(!count&&!incoming.notes.length&&!incoming.cooked.length&&!Object.keys(incoming.plan).length)throw Error('No recognized records. Check JSON format.');if(!confirm('Merge '+count+' records and '+incoming.notes.length+' private notes into your current kitchen?'))return;data=Kitchen.merge(data,incoming);save();render();$('modal').close();toast('Import complete')}catch(e){toast(e.message)}};
 if(data.notes.length){d.append(el('h3','Private imported notes'));for(let note of data.notes){let details=el('details');details.append(el('summary',note.name||'Recipe notes'),el('pre',note.text),btn('Create recipe from notes',()=>{let m=modal('Create recipe from notes'),name=field(m,'Recipe name'),ings=field(m,'Ingredients, comma separated'),method=el('textarea');method.value=note.text;m.append(method,btn('Save private recipe',()=>{let ingredients=ings.value.split(',').map(x=>x.trim()).filter(Boolean);if(!name.value.trim()||!ingredients.length)return;data.customRecipes.push({id:'custom-'+crypto.randomUUID(),name:name.value.trim(),type:'Personal',time:30,ingredients,steps:method.value});save();$('modal').close();toast('Recipe saved')},'primary'))}));d.append(details)}}
 d.append(btn('Restore previous local snapshot',()=>{try{let prev=JSON.parse(localStorage.getItem(key+'-previous'));if(!prev)throw Error('No previous snapshot');if(confirm('Replace current kitchen with the previous snapshot?')){data=Kitchen.normalize(prev);save();render();$('modal').close();toast('Restored')}}catch(e){toast(e.message)}}));
 d.append(el('h3','Private GitHub backup'),el('p','Use a private repository and a fine-grained token limited to its Contents read/write permission. Token and passphrase stay in memory until you close or reload the app. Use the same repository and passphrase on each device to recover the profile ID.'));let r=field(d,'Private repository (owner/name)'),t=field(d,'GitHub token','password'),p=field(d,'Backup passphrase (10+ characters)','password');t.autocomplete='off';p.autocomplete='off';
 let profile=el('p','Profile ID: '+(data.profileId||'Assigned when you connect'));d.append(profile);
 let expected=field(d,'Existing profile ID (optional on first connection)');expected.value='';expected.placeholder='Paste ID from your other device';
 let state=el('p',connection?'Connected to '+connection.repo+' for this session.':'Sync is disconnected.');d.append(state);
 d.append(btn('Connect automatic sync',async()=>{try{let c={repo:r.value.trim(),token:t.value.trim(),pass:p.value};if(!c.token||!c.repo||c.pass.length<10)throw Error('Enter repository, token and a 10+ character passphrase.');let remote=await KitchenSync.read(c.repo,c.token,c.pass);if(expected.value.trim()&&remote.data?.profileId!==expected.value.trim())throw Error('Profile ID does not match this repository.');if(remote.data){if(!confirm('Connect to the repository profile and merge this device’s entries? Matching local entries take priority.'))return;data=Kitchen.merge(remote.data,data);data.profileId=remote.data.profileId||data.profileId;save();render()}data.profileId=data.profileId||crypto.randomUUID();save();connection=c;lastSynced=null;baseline=remote.data?JSON.parse(JSON.stringify(remote.data)):null;t.value=p.value='';state.textContent='Connected for this session. Syncing…';await syncKitchen();profile.textContent='Profile ID: '+data.profileId;state.textContent='Connected to '+c.repo+' for this session.'}catch(e){state.textContent=e.message}}),btn('Disconnect sync',()=>{connection=null;clearTimeout(syncTimer);state.textContent='Disconnected.'}));
 d.append(btn('Upload encrypted backup',async()=>{try{let remote=await KitchenSync.read(r.value,t.value,p.value);if(remote.data&&!confirm('Replace the current GitHub backup with this device’s data? Git history retains the earlier copy.'))return;await KitchenSync.write(r.value,t.value,p.value,data,remote.sha);toast('Encrypted backup uploaded')}catch(e){toast(e.message)}}),btn('Restore from GitHub',async()=>{try{let remote=await KitchenSync.read(r.value,t.value,p.value);if(!remote.data)throw Error('No backup found');if(confirm('Merge the GitHub backup into this device?')){data=Kitchen.merge(data,remote.data);save();render();$('modal').close();toast('Backup merged')}}catch(e){toast(e.message)}}));
}
render();if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
