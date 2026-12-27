'use strict';
const $=id=>document.getElementById(id);
const key='chicha-kitchen';let legacy=null;try{let raw=localStorage.getItem(key);if(raw)legacy=Kitchen.normalize(JSON.parse(raw))}catch{}
let data=Kitchen.blank(),session=null,connection=null,syncTimer=null,syncBusy=false,syncAgain=false,lastSynced=null,baseline=null,saveQueue=Promise.resolve(),retryDelay=15000,firstDirtyAt=0,syncMessage='Sign in to sync',syncKind='locked',syncStamp=null;
let courseFilter=new Set(),cuisineFilter=new Set(),lastRandomId=null,includePantry=true,pantryFocused=false,nearOnly=false,refreshPending=false,appUpdate=false,sortMode='Best match';let favoritesOnly=false;let tab='discover',query='',ready=false,maxTime=120,toastTimer,selected=[],selectionMode=false;
const norm=Kitchen.norm;
function el(tag,txt,cls){let n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n}
function btn(txt,fn,cls){let b=el('button',txt,cls);b.type='button';b.onclick=fn;return b}
// Button-based choices expose their state to assistive technology without checkboxes.
function choiceButton(label,initial=false,onChange=()=>{}){
 let b=btn(label,()=>{b.checked=!b.checked;onChange(b.checked)},'choice');
 let state=false;
 Object.defineProperty(b,'checked',{get:()=>state,set:v=>{
  state=!!v;b.className='choice toggle-choice'+(state?' selected':'');b.setAttribute('aria-pressed',String(state));
 }});
 b.checked=initial;return b;
}
// Single-choice card groups keep the selected option visible and keyboard accessible.
function optionButtons(values,initial,onChange=()=>{}){
 let node=el('div',null,'actions choice-grid'),buttons=[],value=String(initial);
 function update(){for(let [v,b] of buttons){let active=v===value;b.className='choice'+(active?' selected':'');b.setAttribute('aria-pressed',String(active))}}
 for(let [v,label] of values){
  v=String(v);let b=btn(label,()=>{value=v;update();onChange(value)},'choice');
  buttons.push([v,b]);node.append(b);
 }
 update();return {node,get value(){return value}};
}


function persist(){
 if(!session)return Promise.resolve();
 let {id,pin,username}=session,snapshot=JSON.parse(JSON.stringify(data));
 let job=saveQueue.catch(()=>{}).then(()=>ChichaProfile.localSave(id,pin,{username,profileId:id,kitchen:snapshot}));
 saveQueue=job;job.catch(e=>toast('Local save failed: '+e.message));return job;
}
function save(){if(!session){toast('Unlock your profile first');return}persist().then(()=>scheduleSync()).catch(()=>{})}
// Save locally first. Debounce network writes, with a maximum delay during continuous edits.
function scheduleSync(delay=2500){
 if(!connection||!session)return;
 if(delay===2500){
  if(!firstDirtyAt)firstDirtyAt=Date.now();
  if(!navigator.onLine){profileStatus('Offline · saved on this device','offline');return}
  if(!syncBusy)profileStatus('Changes queued for sync','pending');
  delay=Math.min(delay,Math.max(0,30000-(Date.now()-firstDirtyAt)));
 }
 clearTimeout(syncTimer);syncTimer=setTimeout(()=>syncKitchen(),delay);
}
async function syncKitchen(){
 if(!connection||!session)return;
 if(!navigator.onLine){profileStatus('Offline · saved on this device','offline');return}
 if(syncBusy){syncAgain=true;return}
 const c=connection,u=session;syncBusy=true;profileStatus('Synchronizing…','busy');
 try{
  await saveQueue;let snapshot=JSON.parse(JSON.stringify(data));
  let remote=await ChichaProfile.read(c.repo,c.token,u.id,u.pin);
  if(session!==u||connection!==c)return;
  if(remote&&remote.value.username!==u.username)throw Error('Profile username mismatch.');
  if(JSON.stringify(data)!==JSON.stringify(snapshot)){syncAgain=true;return}
  if(remote){let merged=baseline?Kitchen.reconcile(baseline,snapshot,remote.value.kitchen):Kitchen.merge(remote.value.kitchen,snapshot);
   if(JSON.stringify(merged)!==JSON.stringify(snapshot)){
    data=merged;data.profileId=u.id;await persist();queueViewUpdate();
   }
  }
  if(session!==u||connection!==c)return;let sent=JSON.stringify(data);
  if(!remote||sent!==JSON.stringify(remote.value.kitchen)){
   c.sha=await ChichaProfile.write(c.repo,c.token,u.id,u.pin,{username:u.username,profileId:u.id,kitchen:data},remote?.sha||null);
  }else c.sha=remote.sha;
  if(session!==u||connection!==c)return;
  retryDelay=15000;baseline=JSON.parse(sent);lastSynced=sent;
  firstDirtyAt=0;syncStamp=new Date().toISOString();
  try{localStorage.setItem('chicha-sync-time:'+await ChichaProfile.locator(u.id),syncStamp)}catch{}
  profileStatus('Private backup up to date','ok');
  if(u.remembered&&session===u){try{await ChichaDevice.saveBaseline(u.username,baseline)}catch(e){console.warn('Device checkpoint unavailable',e)}}
  if(JSON.stringify(data)!==sent)syncAgain=true;
 }catch(e){
  if(session!==u||connection!==c)return;
  profileStatus('Sync paused · '+e.message,'error');
  if(e instanceof TypeError||/GitHub (409|422|429|5\d\d)/.test(e.message)){
   scheduleSync(retryDelay);retryDelay=Math.min(retryDelay*2,300000);
  }else toast('Sync paused: '+e.message);
 }
 finally{syncBusy=false;if(syncAgain){syncAgain=false;scheduleSync()}}
}
addEventListener('online',()=>syncKitchen());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncKitchen()});
setInterval(()=>syncKitchen(),300000);
function toast(s){$('toast').textContent=s;$('toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.display='none',2800)}
function modal(title){let d=$('dialog');d.className='';d.replaceChildren(el('h2',title));if(!$('modal').open)$('modal').showModal();return d}
$('close').onclick=()=>$('modal').close();
let importedCatalog=[],communityCatalog=[];const base=[...ChichaPersian,...ChichaBakery,...ChichaHome,...ChichaCollection,...ChichaExtra,...ChichaCatalog.recipes,...starterRecipes.map(r=>({...r,id:'starter-'+r.id}))];
function allRecipes(){let m=new Map();for(let r of [...base,...importedCatalog,...communityCatalog,...data.customRecipes])m.set(String(r.id),{...m.get(String(r.id)),...r,...(r.steps?{catalog:false}:{})});return [...m.values()].filter(r=>!data.hiddenRecipes.includes(String(r.id)))}
function today(){let d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function available(){let pantry=data.pantry.filter(p=>!p.expiry||p.expiry>=today());return selectionMode?[...selected.map(Kitchen.item),...(includePantry?pantry:[])]:pantry}
function ranked(){return Kitchen.recommend(allRecipes(),available(),data.cooked,today(),sortMode).map(r=>({...r,selectionMatches:selectionMode?Kitchen.rank([r],selected.map(Kitchen.item))[0].matched:0,searchText:recipeText(r)}))}
const taxIndex=(globalThis.ChichaTaxonomy||[]).map(([en,fa,de,aliases,parents])=>({en,fa:fa[0]||'',aliases,parents,search:Kitchen.fold([en,...fa,...aliases].join(' '))}));
function taxSuggest(q){let words=Kitchen.fold(q).split(' ').filter(Boolean);if(!words.length)return [];let out=[];for(let i of taxIndex){if(words.every(w=>i.search.includes(w)))out.push(i);if(out.length>=12)break}return out}
function categoryFor(n){let classified=ChichaIntel.classify(n);if(classified.known||classified.category!=='Unclassified')return classified.category;let found=taxIndex.find(i=>Kitchen.fold(i.en)===Kitchen.fold(n)||i.fa&&Kitchen.fold(i.fa)===Kitchen.fold(n));if(found?.parents?.length)return found.parents[0];
 let q=Kitchen.fold(n);for(let [pattern,label] of [[/rice|برنج|grain|flour|آرد/,'Grains'],[/milk|cheese|yogurt|شیر|پنیر|ماست/,'Dairy'],[/pepper|spice|فلفل|ادویه/,'Spices'],[/chicken|beef|lamb|مرغ|گوشت/,'Meat'],[/fruit|apple|سیب|میوه/,'Fruit']])if(pattern.test(q))return label;
 return 'Unclassified'}
function bilingual(i){return i?[i.en,i.fa].filter(Boolean).join(' · '):''}
let ingredientLabels=null;
function ingredientText(name){if(!ingredientLabels){ingredientLabels=new Map(ChichaCatalog.ingredients.map(i=>[norm(i.en),bilingual(i)]));for(let i of taxIndex){if(i.fa&&!ingredientLabels.has(norm(i.en)))ingredientLabels.set(norm(i.en),i.en+' · '+i.fa)}}return ingredientLabels.get(norm(name))||name}
const searchCache=new WeakMap();
function recipeText(r){if(r.searchText)return r.searchText;if(searchCache.has(r))return searchCache.get(r);let value=[r.name,r.fa,r.type,...(r.tags||[]),...r.ingredients,...r.ingredients.map(ingredientText),...ChichaIntel.foodTags(r)].filter(Boolean).join(' ');searchCache.set(r,value);return value}
// Do not rebuild suggestion lists while a mobile keyboard is composing text.
function suggest(input,holder,onPick){
 let timer,composing=false;
 input.autocomplete='off';input.setAttribute('autocapitalize','off');input.setAttribute('spellcheck','false');
 function draw(){
  if(input.isConnected===false)return;
  holder.replaceChildren();let q=input.value.trim();if(q.length<2)return;
  let curated=[...data.ingredients.map(i=>({en:i.name,fa:''})),...ChichaCatalog.ingredients,...ChichaIntel.bank].filter(i=>Kitchen.search([i.en,i.fa,i.id].join(' '),q)||norm(i.en)===norm(q));
  let found=[...curated,...taxSuggest(q).filter(i=>!curated.some(c=>norm(c.en)===norm(i.en)))].slice(0,6);
  for(let i of found){
   let choice=btn(bilingual(i),()=>{clearTimeout(timer);input.value='';holder.replaceChildren();onPick(i.en)},'suggestion');
   choice.addEventListener('mousedown',e=>e.preventDefault());holder.append(choice);
  }
  if(!found.length)holder.append(el('small','No suggestion. You can add your own ingredient.','muted'));
 }
 function schedule(){clearTimeout(timer);if(!composing)timer=setTimeout(draw,180)}
 input.addEventListener('compositionstart',()=>{composing=true;clearTimeout(timer)});
 input.addEventListener('compositionend',()=>{composing=false;schedule()});
 input.addEventListener('input',schedule);
}
function currentPantry(){return data.pantry.filter(p=>!p.expiry||p.expiry>=today())}
function useMyPantry(){
 // Keep any selected extras and include the actual saved pantry.
 selectionMode=selected.length>0;includePantry=true;pantryFocused=true;
 tab='discover';courseFilter.clear();cuisineFilter.clear();query='';clearDraft('discover-search');ready=false;nearOnly=false;sortMode='Best match';
 render();
 if(!currentPantry().length)toast('Your saved pantry is empty. Add items in Pantry.');
}
function picker(){
 let wrap=el('section',null,'card picker'),title=el('h3','Choose ingredients'),input=el('input'),hints=el('div',null,'suggestions'),chips=el('div',null,'actions');
 bindDraft(input,'picker');input.placeholder='Search rice / برنج';input.setAttribute('aria-label','Find ingredients in English or Persian');
 function draw(){chips.replaceChildren(...selected.map(n=>btn(ingredientText(n)+' ×',()=>{selected=selected.filter(x=>norm(x)!==norm(n));draw()},'pill')))}
 function add(n){n=n.trim();if(n&&!selected.some(x=>norm(x)===norm(n)))selected.push(n);draftValue(input,'');hints.replaceChildren();draw()}
 suggest(input,hints,add);
 let combine=choiceButton('Include saved pantry',includePantry,v=>{
  includePantry=v;if(selectionMode||pantryFocused){pantryFocused=false;render()}
 });
 let pantry=currentPantry();
 function pickSaved(){
  let d=modal('Choose from your pantry'),list=el('div',null,'actions choice-grid');
  for(let p of pantry){
   let b=choiceButton(ingredientText(p.name),selected.some(x=>norm(x)===norm(p.name)),v=>{
    if(v)add(p.name);else{selected=selected.filter(x=>norm(x)!==norm(p.name));draw()}
   });list.append(b);
  }
  d.append(list);
  if(!pantry.length)d.append(btn('Open pantry',()=>{$('modal').close();go('pantry')},'primary'));
  d.append(btn('Done',()=>$('modal').close(),'primary'));
 }
 function collectTyped(){if(input.value.trim())add(input.value)}
 let entry=el('div',null,'picker-entry');entry.append(input,btn('Add',()=>add(input.value)));
 let choices=el('div',null,'actions choice-grid');
 choices.append(combine,btn('Choose pantry items · '+pantry.length,pickSaved,'choice'));
 let actions=el('div',null,'actions picker-actions');
 actions.append(btn('Find meals',()=>{
  collectTyped();if(!selected.length&&!(includePantry&&currentPantry().length)){toast('Choose an ingredient or include your pantry.');return}
  if(!selected.length&&includePantry){useMyPantry();return}
  selectionMode=selected.length>0;pantryFocused=false;tab='discover';ready=false;render();
 },'primary'),btn('Use my pantry',()=>{collectTyped();useMyPantry()}));
 wrap.append(title,el('p','Search ingredients or choose from your saved pantry.','muted'),entry,hints,chips,choices,actions);
 draw();return wrap
}

function addShop(s){if(!data.shopping.some(x=>norm(x)===norm(s)))data.shopping.push(s);save()}
function recipeDetail(r){r=Kitchen.rank([r],available())[0];let d=modal(r.name);let p=new Set(available().map(i=>norm(i.name)));if(r.fa)d.append(el('p',r.fa,'persian'));let facets=ChichaIntel.recipeFacets(r);d.append(el('p',facets.courses.join(' · '),'muted'));d.append(el('p',ChichaIntel.recipeFacets(r).cuisines.filter(x=>x!=='Unspecified').join(' · ')+(r.catalog?' · Ingredient guide':r.time?' · '+r.time+' min':''),'muted'),el('h3','Ingredients'));for(let [idx,i] of r.ingredients.entries())d.append(el('span',(Kitchen.ingredientKeys(i).some(k=>p.has(k))?'In pantry · ':'Needed · ')+ingredientText(i)+(r.amounts?.[idx]?' · '+r.amounts[idx]:''),Kitchen.ingredientKeys(i).some(k=>p.has(k))?'pill':'pill warn'));
 let related=el('div',null,'actions');
 for(let t of ChichaIntel.foodTags(r).filter(x=>ChichaIntel.courseNames.includes(x)))related.append(btn('Explore '+t,()=>{
  $('modal').close();selectionMode=false;selected=[];go('discover');courseFilter.add(t);render();
 },'pill'));
 if(related.children.length)d.append(related);
 let explore=el('div',null,'actions');explore.append(el('small','Explore recipes by ingredient','muted'));
 for(let ingredient of r.ingredients.slice(0,12))explore.append(btn(ingredientText(ingredient),()=>{
  $('modal').close();selected=[ingredient];selectionMode=true;pantryFocused=false;includePantry=true;go('discover',true);
 },'pill'));
 d.append(explore);
 if(/^https?:\/\//i.test(r.reference||'')){
  let ref=el('a','Original recipe source');ref.href=r.reference;ref.target='_blank';ref.rel='noopener noreferrer';d.append(ref);
 }
 if(r.source){let a=el('a','Source & attribution · '+r.source.credit);if(/^https:\/\//i.test(r.source.url||''))a.href=r.source.url;a.target='_blank';a.rel='noopener noreferrer';d.append(a,el('p','CC BY-SA 4.0 · English machine translation','muted'))}
 d.append(el('h3','Method'));let method=el('p',r.steps||(r.catalog?'Ingredient guide only. Add your own tested method.':'No instructions provided.'));d.append(method);if(r.faSteps){let fa=false;d.append(btn('فارسی / English',()=>{fa=!fa;method.textContent=fa?r.faSteps:r.steps;method.className=fa?'persian':''},'pill'))}let actions=el('div',null,'actions');
 actions.append(btn('Add missing to shopping',()=>{r.missing.forEach(addShop);toast('Shopping list updated')}),btn('Plan meal',()=>{let date=prompt('Date (YYYY-MM-DD)',new Date().toLocaleDateString('sv-SE'));if(date&&/^\d{4}-\d{2}-\d{2}$/.test(date)){data.plan[date]=r.id;save();toast('Meal planned')}}),btn('Cook this dish',()=>cookDish(r),'primary'));actions.append(btn(data.favorites.includes(String(r.id))?'Remove favorite':'Save favorite',()=>{let id=String(r.id);data.favorites=data.favorites.includes(id)?data.favorites.filter(x=>x!==id):[...data.favorites,id];save();$('modal').close();render()}));
 let isPrivate=data.customRecipes.some(x=>String(x.id)===String(r.id));
 actions.append(btn('Edit or complete recipe',()=>editRecipe(r)),btn('Propose to public catalog',()=>proposeRecipe(r)));
 actions.append(btn(isPrivate?'Remove private recipe or edit':'Hide from my recipes',()=>{
  if(!confirm(isPrivate?'Remove this private recipe or correction?':'Hide this recipe on your profile?'))return;
  data.customRecipes=data.customRecipes.filter(x=>String(x.id)!==String(r.id));
  if(!isPrivate||base.some(x=>String(x.id)===String(r.id))||importedCatalog.some(x=>String(x.id)===String(r.id))||communityCatalog.some(x=>String(x.id)===String(r.id)))data.hiddenRecipes=[...new Set([...data.hiddenRecipes,String(r.id)])];
  data.favorites=data.favorites.filter(id=>String(id)!==String(r.id));
  for(let date of Object.keys(data.plan))if(String(data.plan[date])===String(r.id))delete data.plan[date];
  save();$('modal').close();render();toast('Removed from your profile');
 }));
 if(isPrivate&&String(r.id).startsWith('custom-')){} 
 d.append(actions)}
// Cooking uses the saved pantry even when discovery used a temporary selection.
function cookDish(r){
 let d=modal('Cooking · '+r.name);
 d.append(el('p','Follow the method below. After cooking, review what remains in your pantry.','muted'));
 let method=el('p',r.steps||(r.catalog?'This is an ingredient guide. Add a method before cooking.':'No method provided.'));
 d.append(method);
 if(r.faSteps){let fa=false;d.append(btn('فارسی / English',()=>{fa=!fa;method.textContent=fa?r.faSteps:r.steps;method.className=fa?'persian':''},'pill'))}
 d.append(btn('Finish cooking · review pantry',()=>reviewCooking(r),'primary'),btn('Back to recipe',()=>recipeDetail(r)));
}
function reviewCooking(r){
 let d=modal('Review pantry · '+r.name),rows=Kitchen.cookingInventory(r,data.pantry,today());
 d.append(el('p','Confirm what happened to each matching pantry item. Nothing changes until you save.','muted'));
 if(!rows.length)d.append(el('p','No current pantry items matched this recipe. You can still record the meal.','pill'));
 for(let row of rows){
  let card=el('div',null,'card'),title=el('strong',ingredientText(row.original.name)),note=el('p','Pantry quantity: '+(row.original.qty||'Not recorded'),'muted');
  let qty=el('input');qty.placeholder='Remaining quantity, e.g. 200 g';qty.hidden=true;
  let select=optionButtons([['keep','Still available'],['remaining','Update quantity'],['finished','Finished'],['unused','Not used']],row.state||'keep',v=>{
   row.state=v;qty.hidden=v!=='remaining';
  });
  qty.oninput=()=>{row.quantity=qty.value};
  card.append(title,note,select.node,qty);d.append(card);
 }
 let matched=new Set(rows.flatMap(x=>Kitchen.ingredientKeys(x.ingredient)));
 let unmatched=(r.ingredients||[]).filter(i=>!Kitchen.ingredientKeys(i).some(k=>matched.has(k)));
 if(unmatched.length)d.append(el('p','Not matched in current pantry: '+unmatched.join(', ')+'. These items will not be changed.','muted'));
 d.append(btn('Save cooking & pantry changes',()=>{
  try{
   let updated=Kitchen.applyCooking(data.pantry,rows);
   data.pantry=updated;
   data.cooked.push({id:r.id,at:Date.now(),name:r.name,pantryReview:rows.map(x=>({name:x.original.name,state:x.state,quantity:x.state==='remaining'?x.quantity:''}))});
   save();$('modal').close();render();toast('Cooking recorded and pantry updated');
  }catch(e){toast(e.message)}
 },'primary'),btn('Back to cooking',()=>cookDish(r)));
}
// A private recipe keeps ingredient amounts separate from names so pantry matching remains reliable.
function editRecipe(existing=null,options={}){
 let d=modal(options.imported?'Review imported recipe':existing?'Edit or complete recipe':'New recipe');
 let name=field(d,'Recipe name'),fa=field(d,'Persian name (optional)'),cuisineField=field(d,'Cuisine (optional)'),time=field(d,'Minutes','number');
 name.value=existing?.name||'';fa.value=existing?.fa||'';cuisineField.value=existing?.type||'';time.value=existing?.time||'';
 d.append(el('h3','Food labels'),el('p','Choose any that apply. Add your own labels below.','muted'));
 let touchedCourses=new Set(),checks=[],labelBox=el('div',null,'actions'),oldTags=existing?ChichaIntel.foodTags(existing):[];
 for(let courseName of ChichaIntel.courseNames){
  let choice=choiceButton(courseName,oldTags.includes(courseName),()=>touchedCourses.add(courseName));
  labelBox.append(choice);checks.push([courseName,choice]);
 }d.append(labelBox);
 let hint=el('p','','muted');
 function suggestLabels(){
  let draft={name:name.value,fa:fa.value,type:cuisineField.value,ingredients:fields.map(x=>x.n.value).filter(Boolean),tags:[]};
  let proposed=ChichaIntake.labels(draft,ChichaIntel);
  for(let [label,box] of checks)if(proposed.courses.includes(label))box.checked=true;
  let combined=[...new Set([...tags.value.split(/[,،]/).map(x=>x.trim()).filter(Boolean),...proposed.groups])];
  tags.value=combined.join(', ');hint.textContent='Suggestions added. Remove any labels that do not fit.';
 }
 d.append(btn('Suggest labels from recipe',suggestLabels,'pill'),hint);
 let autoBox=choiceButton('Automatic labels',!existing||!!options.imported);
 d.append(autoBox);
 let tags=field(d,'Additional labels, comma separated');
 tags.value=(existing?.tags||[]).filter(t=>!ChichaIntel.courseNames.includes(t)).join(', ');
 let reference=field(d,'Original source URL (optional)','url');reference.value=existing?.reference||'';
 let duplicateNotice=el('p','','muted');d.append(duplicateNotice);
 function checkDuplicates(){
  let matches=ChichaIntake.duplicates({name:name.value,fa:fa.value},allRecipes().filter(r=>r.id!==existing?.id));
  duplicateNotice.textContent=matches.length?'Possible existing recipes · '+matches.map(r=>r.name).join(', '):'';
  return matches;
 }
 let duplicateTimer;
 function scheduleDuplicateCheck(){clearTimeout(duplicateTimer);duplicateTimer=setTimeout(checkDuplicates,250)}
 name.addEventListener('input',scheduleDuplicateCheck);fa.addEventListener('input',scheduleDuplicateCheck);checkDuplicates();
 d.append(el('h3','Ingredients'),el('p','Enter each ingredient separately. Amounts are optional.','muted'));
 let rows=el('div'),fields=[];
 function addRow(ingredient='',amount=''){
  let line=el('div',null,'filters'),n=el('input'),q=el('input'),entry={n,q,line},hints=el('div',null,'suggestions');
  n.placeholder='Ingredient / ماده غذایی';n.value=ingredient;n.setAttribute('aria-label','Ingredient');
  q.placeholder='Amount, e.g. 2 cups';q.value=amount;q.setAttribute('aria-label','Amount');
  suggest(n,hints,v=>{n.value=v});line.append(n,q,btn('Remove',()=>{fields=fields.filter(x=>x!==entry);line.remove();hints.remove()}));
  rows.append(line,hints);fields.push(entry);
 }
 if(existing?.ingredients.length)existing.ingredients.forEach((v,i)=>addRow(v,existing.amounts?.[i]||''));else addRow();
 d.append(rows,btn('Add ingredient',()=>addRow()));
 if(options.imported)suggestLabels();
 let method=el('textarea'),persianMethod=el('textarea');
 method.placeholder='Cooking steps, temperatures and timing';method.value=existing?.steps||'';
 persianMethod.placeholder='Optional Persian instructions';persianMethod.value=existing?.faSteps||'';
 d.append(el('h3','Cooking method'),method,el('h3','Persian method (optional)'),persianMethod);
 d.append(btn('Save recipe',()=>{
  let entries=fields.filter(x=>x.n.value.trim()),title=name.value.trim();
  if(!title||!entries.length){toast('Add a name and at least one ingredient');return}
  let url=reference.value.trim();
  if(url&&!/^https?:\/\//i.test(url)){toast('Use an http or https source URL.');return}
  if(checkDuplicates().length&&!confirm('A similar recipe already exists. Save this as a separate recipe?'))return;
  let proposed=ChichaIntake.labels({name:title,fa:fa.value,type:cuisineField.value,ingredients:entries.map(x=>x.n.value.trim()),tags:[]},ChichaIntel);
  let chosen=checks.filter(([t,i])=>i.checked||(autoBox.checked&&!touchedCourses.has(t)&&proposed.courses.includes(t))).map(([t])=>t);
  let recipe={id:existing?.id||'custom-'+crypto.randomUUID(),name:title,fa:fa.value.trim(),type:cuisineField.value.trim()||'Personal',time:Number(time.value)>0?Math.round(Number(time.value)):null,reference:url,source:existing?.source||null,
   ingredients:entries.map(x=>x.n.value.trim()),amounts:entries.map(x=>x.q.value.trim()),steps:method.value.trim(),faSteps:persianMethod.value.trim(),
   tags:[...new Set([...chosen,...tags.value.split(',').map(x=>x.trim()).filter(Boolean),...(autoBox.checked?proposed.groups:[])])]};
  data.hiddenRecipes=data.hiddenRecipes.filter(id=>id!==String(recipe.id));
  let index=data.customRecipes.findIndex(x=>x.id===recipe.id);
  if(index<0)data.customRecipes.push(recipe);else data.customRecipes[index]=recipe;
  save();$('modal').close();render();toast('Recipe saved to your profile');
  if(options.onSaved)options.onSaved();
 },'primary'));
}
// Parse locally, then let the user review each recipe before anything is saved.
// Public proposals contain only the fields explicitly shown in the preview.
function proposeRecipe(r){
 let d=modal('Propose a public recipe');
 let payload={id:String(r.id).startsWith('custom-')?'community-'+String(r.id).slice(7):String(r.id),name:r.name,fa:r.fa||'',type:r.type||'Other',time:r.time||null,ingredients:r.ingredients,amounts:r.amounts||[],steps:r.steps||'',faSteps:r.faSteps||'',tags:r.tags||[],reference:r.reference||''};
 d.append(el('p','This proposal will be public on GitHub. Review every field. Pantry, shopping and profile data are excluded. A maintainer must approve it.'));
 let preview=el('pre',JSON.stringify(payload,null,2));d.append(preview);
 let box=choiceButton('I have permission to share this recipe publicly',false);
 d.append(box,btn('Open GitHub proposal',()=>{
  if(!box.checked){toast('Confirm public sharing first');return}
  if(!payload.steps.trim()){toast('Add cooking instructions before proposing');return}
  let body='Recipe proposal\n\n\u0060\u0060\u0060json\n'+JSON.stringify(payload,null,2)+'\n\u0060\u0060\u0060';
  let url='https://github.com/Massimu/ChiChakunam/issues/new?'+new URLSearchParams({title:'Recipe proposal: '+payload.name,body});
  if(url.length>7500){toast('Proposal too long for a link. Copy the preview and open a GitHub issue.');return}
  window.open(url,'_blank','noopener,noreferrer');
 },'primary'));
}
function importRecipes(){
 let d=modal('Import recipes');
 d.append(el('p','Paste English or Persian recipe text, recipe JSON, or choose a TXT, Markdown, JSON or CSV file. Nothing is saved until reviewed.','muted'));
 let input=el('textarea');input.placeholder='Recipe name\nIngredients\n2 cups rice\nInstructions\nCook until tender.';
 input.setAttribute('aria-label','Recipe text or JSON');d.append(input);
 let file=el('input');file.type='file';file.accept='.txt,.md,.json,.csv,text/plain,application/json,text/csv';d.append(file);
 let status=el('p','','muted'),preview=el('div');d.append(status,preview);
 let filename='';
 function show(list){
  preview.replaceChildren();status.textContent=list.length+' recipe(s) ready for review.';
  function draw(){
   preview.replaceChildren();
   list.forEach((r,index)=>{
    let card=el('div',null,'card'),labels=ChichaIntake.labels(r,ChichaIntel),dupes=ChichaIntake.duplicates(r,allRecipes());
    card.append(el('strong',r.name),el('p',r.ingredients.length+' ingredients · '+(labels.courses.join(', ')||'Labels to review'),'muted'));
    if(dupes.length)card.append(el('p','Possible duplicate · '+dupes.map(x=>x.name).join(', '),'pill warn'));
    card.append(btn('Review & edit',()=>editRecipe(r,{imported:true,onSaved:()=>{
     list.splice(index,1);
     if(list.length)show(list);else toast('Import complete');
    }}),'primary'),btn('Skip',()=>{list.splice(index,1);if(list.length)show(list);else $('modal').close()}));
    preview.append(card);
   });
  }draw();
 }
 file.onchange=async()=>{
  let f=file.files?.[0];if(!f)return;
  if(f.size>1000000){status.textContent='Choose a file smaller than 1 MB.';return}
  try{input.value=await f.text();filename=f.name;status.textContent='File loaded. Select Preview to review it.'}
  catch(e){status.textContent=e.message}
 };
 input.oninput=()=>{filename=''};
 d.append(btn('Preview recipes',()=>{
  try{let list=ChichaIntake.parse(input.value,filename);if(!list.length)throw Error('No complete recipes found.');show(list)}
  catch(e){preview.replaceChildren();status.textContent=e.message}
 },'primary'));
}
function recipeCard(r){
 let c=el('article',null,'card recipe'),tags=ChichaIntel.foodTags(r);
 let kind=tags.some(t=>['Cakes','Desserts'].includes(t))?'bake':tags.includes('Soups')?'soup':tags.some(t=>['Salads','Appetizers','Side dishes'].includes(t))?'plate':'bowl';
 let art=el('img');art.src='art/'+kind+'.svg';art.alt='';art.loading='lazy';art.className='recipe-art';
 let body=el('div',null,'recipe-body'),meta=el('div',null,'recipe-meta');
 meta.append(el('span',ChichaIntel.recipeFacets(r).courses[0]||r.type||'Recipe','pill'));
 if(r.time)meta.append(el('span',r.time+' min','muted'));
 body.append(meta,el('h3',r.name));
 if(r.fa)body.append(el('p',r.fa,'persian'));
 let status=r.missing.length?r.missing.length+' ingredients needed':r.catalog?'Ingredients matched':'Ready to cook';
 if(!available().length)status='Add pantry items to match';
 body.append(el('p',status,r.missing.length?'match-note':'match-ready'));
 if(r.soonItems?.length)body.append(el('p','Use soon: '+r.soonItems.map(ingredientText).join(', '),'muted'));
 let actions=el('div',null,'recipe-actions'),id=String(r.id);
 let favorite=btn(data.favorites.includes(id)?'Saved':'Save',()=>{
  let saved=data.favorites.includes(id);
  data.favorites=saved?data.favorites.filter(x=>x!==id):[...data.favorites,id];save();
  favorite.textContent=saved?'Save':'Saved';favorite.setAttribute('aria-pressed',String(!saved));
  if(favoritesOnly)render();
 });
 favorite.setAttribute('aria-pressed',String(data.favorites.includes(id)));
 actions.append(btn('View recipe',()=>recipeDetail(r),'primary'),favorite);
 c.append(art,body,actions);return c;
}
function go(t,preserveSelection=false){if((t==='discover'||t==='recipes')&&!preserveSelection){selectionMode=false;pantryFocused=false;selected=[];includePantry=true}sortMode='Best match';favoritesOnly=false;courseFilter.clear();cuisineFilter.clear();nearOnly=false;tab=t;query='';ready=false;maxTime=120;render()}
// Background tasks update data only. They never replace a live form or dialog.
// Draft values survive deliberate view rebuilds and navigation in this session.
const drafts=new Map();
function bindDraft(node,key){
 node.dataset.draft=key;
 if(drafts.has(key))node.value=drafts.get(key);
 node.addEventListener('input',()=>drafts.set(key,node.value));
 node.addEventListener('change',()=>drafts.set(key,node.value));
 return node;
}
function draftValue(node,value){node.value=value;if(node.dataset.draft)drafts.set(node.dataset.draft,value)}
function clearDraft(...keys){keys.forEach(k=>drafts.delete(k))}
function queueViewUpdate(){
 refreshPending=true;
 let b=$('view-update');if(b){b.style.visibility='visible';b.textContent=appUpdate?'Reload app update':'Show latest data'}
}
$('view-update').onclick=()=>{
 if(appUpdate){
  if((drafts.size||$('modal').open||$('profile-modal').open)&&!confirm('Reload the app? Unsaved form drafts will be lost.'))return;
  location.reload();return;
 }
 render();
};
// Rendering is reserved for explicit user actions or initial startup.
function render(){
 refreshPending=false;
 let notice=$('view-update');if(notice&&!appUpdate)notice.style.visibility='hidden';
 $('hero').hidden=tab!=='discover';let list=ranked();$('stats').replaceChildren(...[[data.pantry.length,'pantry items'],[list.filter(r=>!r.catalog&&!r.missing.length).length,'ready meals'],[data.shopping.length,'shopping items']].map(([n,t])=>el('span',n+' '+t,'stat')));
 document.querySelectorAll('#nav button').forEach(b=>{b.classList.toggle('active',b.dataset.tab===tab);if(b.dataset.tab===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});let v=$('view');v.replaceChildren();
 if(tab==='discover'||tab==='recipes'){
 v.append(el('h2',tab==='discover'?'Find a meal':'Recipe collection'));if(tab==='discover'&&!data.pantry.length&&!selectionMode)v.append(el('p','Add pantry items or choose ingredients below to personalize your results.','muted'));if(tab==='discover')v.append(picker(),el('p',pantryFocused?'Matching your saved pantry'+(selected.length?' and selected extras':''):selectionMode?(includePantry?'Matching selected ingredients and saved pantry':'Matching selected ingredients only'):'Matching your saved pantry','muted'));if(tab==='recipes'&&data.hiddenRecipes.length)v.append(btn('Restore hidden recipes · '+data.hiddenRecipes.length,()=>{
  if(confirm('Restore all recipes hidden on this profile?')){data.hiddenRecipes=[];save();render()}
 }));if(tab==='discover')v.append(el('h2','Recipe matches'));if(tab==='recipes')v.append(btn('Favorites',()=>{favoritesOnly=!favoritesOnly;render()},favoritesOnly?'primary':''),btn('Add your recipe',()=>editRecipe()),btn('Import or paste recipes',()=>importRecipes(),'primary'));let f=el('div',null,'recipe-search'),s=el('input');
 s.placeholder='Search dishes or ingredients';s.value=query;bindDraft(s,tab+'-search');s.setAttribute('aria-label','Search recipes');
 let facetMap=new Map(list.map(r=>[String(r.id),ChichaIntel.recipeFacets(r)]));
 let cuisineNames=[...new Set([...facetMap.values()].flatMap(f=>f.cuisines))].sort();
 function openFilters(){
  let d=modal('Recipe filters');
  function selectField(label,values,current){
   let group=optionButtons(values,current);d.append(el('h3',label),group.node);return group;
  }
  let cuisineDraft=new Set(cuisineFilter),cuisineGroup=el('div',null,'actions choice-grid');
  function drawCuisines(){
   cuisineGroup.replaceChildren();
   let all=btn('All cuisines',()=>{cuisineDraft.clear();drawCuisines()},cuisineDraft.size?'choice':'primary');
   all.setAttribute('aria-pressed',String(!cuisineDraft.size));cuisineGroup.append(all);
   for(let c of cuisineNames){
    let on=cuisineDraft.has(c),b=btn(c,()=>{on?cuisineDraft.delete(c):cuisineDraft.add(c);drawCuisines()},on?'primary':'choice');
    b.setAttribute('aria-pressed',String(on));cuisineGroup.append(b);
   }
  }
  d.append(el('h3','Cuisines'),el('p','Choose any cuisines. Other filters still apply.','muted'),cuisineGroup);drawCuisines();
  let timeChoice=selectField('Cooking time',[15,30,45,60,120].map(x=>[x,x===120?'Any time':'Up to '+x+' min']),maxTime);
  let order=selectField('Sort by',['Best match','Fewest missing','Use soon','More variety'].map(x=>[x,x]),sortMode);
  let availableChoice=choiceButton('Ready to cook',ready),nearChoice=choiceButton('Up to 2 missing',nearOnly);
  d.append(availableChoice,nearChoice,btn('Apply filters',()=>{
   cuisineFilter=cuisineDraft;maxTime=Number(timeChoice.value);sortMode=order.value;
   ready=availableChoice.checked;nearOnly=nearChoice.checked;$('modal').close();render();
  },'primary'));
 }
 let filterButton=btn('Filters',openFilters);f.append(s,btn('Search',()=>applySearch(),'primary'),filterButton);
 let courses=el('div',null,'category-strip');courses.setAttribute('aria-label','Food categories');
 let names=['All',...ChichaIntel.courseNames,'Uncategorized'];
 const bilingual={'Appetizers':'پیش غذا','Main dishes':'غذای اصلی','Side dishes':'دورچین','Rice dishes':'پلو','Sandwiches':'ساندویچ','Snacks':'میان وعده','Sauces & dips':'سس و دیپ',Desserts:'دسر',Cakes:'کیک',Soups:'سوپ',Salads:'سالاد',Bread:'نان',Stews:'خورش',Breakfast:'صبحانه',Drinks:'نوشیدنی',Cookies:'شیرینی',Pastries:'شیرینی تر',Preserves:'مربا و ترشی',Doughs:'خمیر',Uncategorized:'دسته‌بندی نشده'};
 let categoryButtons=new Map();
 function updateCategoryButtons(){
  for(let [t,b] of categoryButtons){
   let on=t==='All'?!courseFilter.size:courseFilter.has(t);
   b.className=on?'primary':'choice';b.setAttribute('aria-pressed',String(on));
  }
 }
 function toggleCategory(t){
  if(t==='All')courseFilter.clear();else if(courseFilter.has(t))courseFilter.delete(t);else courseFilter.add(t);
  updateCategoryButtons();draw();
 }
 for(let t of names.slice(0,6)){
  let b=btn(t,()=>toggleCategory(t),'choice');categoryButtons.set(t,b);courses.append(b);
 }
 updateCategoryButtons();
 let categoryMenu=btn('All categories',()=>{
  let d=modal('Food categories'),group=el('div',null,'actions choice-grid'),draft=new Set(courseFilter);
  function show(){
   group.replaceChildren();
   for(let t of names){
    let on=t==='All'?!draft.size:draft.has(t);
    let b=btn(t+(bilingual[t]?' · '+bilingual[t]:''),()=>{
     if(t==='All')draft.clear();else if(draft.has(t))draft.delete(t);else draft.add(t);show();
    },on?'primary':'choice');b.setAttribute('aria-pressed',String(on));group.append(b);
   }
  }
  show();d.append(el('p','Select multiple categories to include any of them.','muted'),group,
   btn('Apply categories',()=>{courseFilter=draft;$('modal').close();updateCategoryButtons();draw()},'primary'));
 });courses.append(categoryMenu);
 let quick=el('div',null,'actions quick-filters');
 let readyButton=choiceButton('Ready to cook',ready,v=>{ready=v;draw()}),nearButton=choiceButton('Up to 2 missing',nearOnly,v=>{nearOnly=v;draw()});
 quick.append(readyButton,nearButton);
 let activeFilters=el('div',null,'actions active-filters');
 let suggestions=el('div',null,'suggestions'),filtered=[];
 let randomButton=btn('Surprise me',()=>showRandom(),'primary');
 quick.append(randomButton);v.append(f,suggestions,courses,quick,activeFilters);
 function showRandom(){
  if(!filtered.length){toast('No recipes match these filters.');return}
  let d=modal('Random meal'),preview=el('div');
  d.append(el('p','A random pick from your current '+filtered.length+' matching recipes.','muted'),preview);
  function roll(){
   let r=Kitchen.pickRandom(filtered,lastRandomId);
   if(!r)return;
   lastRandomId=String(r.id);
   preview.replaceChildren(recipeCard(r));
   if(filtered.length===1)preview.append(el('p','Only one recipe matches these filters.','muted'));
  }
  d.append(btn('Pick another',roll,'primary'));roll();
 }let resultCount=el('p','','result-count'),grid=el('div',null,'grid');v.append(resultCount,grid);
 function draw(){
  activeFilters.replaceChildren();
  for(let t of courseFilter)activeFilters.append(btn('Category: '+t+' ×',()=>{courseFilter.delete(t);updateCategoryButtons();draw()},'choice'));
  for(let t of cuisineFilter)activeFilters.append(btn('Cuisine: '+t+' ×',()=>{cuisineFilter.delete(t);draw()},'choice'));
  if(courseFilter.size||cuisineFilter.size||ready||nearOnly||maxTime!==120){
   activeFilters.append(btn('Clear filters',()=>{
    courseFilter.clear();cuisineFilter.clear();ready=false;nearOnly=false;readyButton.checked=false;nearButton.checked=false;
    if(maxTime!==120){maxTime=120;render();return}
    updateCategoryButtons();draw();
   }));
  }
  filterButton.textContent=cuisineFilter.size?'Filters · '+cuisineFilter.size:'Filters';categoryMenu.textContent=courseFilter.size?'Categories · '+courseFilter.size:'All categories';let found=list.filter(r=>(tab!=='recipes'||!favoritesOnly||data.favorites.includes(String(r.id)))&&ChichaIntel.matchesFacets(facetMap.get(String(r.id)),courseFilter,cuisineFilter)&&(!pantryFocused||r.matched>0)&&(!selectionMode||r.selectionMatches>0||(includePantry&&r.matched>0))&&(!ready||!r.missing.length)&&(!nearOnly||r.missing.length<=2)&&(maxTime===120||(!r.catalog&&r.time&&r.time<=maxTime))&&Kitchen.search(recipeText(r),query));filtered=found;randomButton.disabled=!found.length;resultCount.textContent=found.length+' recipes';grid.replaceChildren(...found.slice(0,48).map(recipeCard));if(found.length>48){let offset=48;let more=btn('Show more · '+(found.length-offset)+' remaining',()=>{grid.append(...found.slice(offset,offset+48).map(recipeCard));offset+=48;if(offset>=found.length)more.remove();else more.textContent='Show more · '+(found.length-offset)+' remaining'});grid.append(more)}if(!found.length)grid.append(el('p','No matches. Check your pantry or adjust the filters.','empty'),btn('Browse all recipes',()=>{selectionMode=false;pantryFocused=false;selected=[];go('recipes')},'primary'))}
 // Typing only updates a small suggestion list. The result grid stays in place
 // until the user explicitly searches, avoiding keyboard/scroll jumps on phones.
 let searchTimer,composing=false;
 function applySearch(){
  if(composing)return;
  clearTimeout(searchTimer);query=s.value.trim();draftValue(s,s.value);
  suggestions.replaceChildren();draw();
 }
 function searchLater(){
  clearTimeout(searchTimer);if(composing)return;
  searchTimer=setTimeout(()=>{
   if(s.isConnected===false)return;
   suggestions.replaceChildren();let term=s.value.trim();
   if(term.length>=2)for(let r of list.filter(r=>Kitchen.search(recipeText(r),term)).slice(0,5))suggestions.append(btn(r.name+(r.fa?' · '+r.fa:''),()=>{suggestions.replaceChildren();recipeDetail(r)},'suggestion'));
  },220);
 }
 s.autocomplete='off';s.addEventListener('compositionstart',()=>{composing=true;clearTimeout(searchTimer)});
 s.addEventListener('compositionend',()=>{composing=false;searchLater()});
 s.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&!composing){e.preventDefault();applySearch()}});
 s.oninput=searchLater;draw();
 }else if(tab==='pantry'){
 v.append(el('h2','Your pantry'));let f=el('form',null,'filters'),n=el('input'),q=el('input'),exp=el('input'),labels=el('input');labels.placeholder='Extra labels (optional)';n.placeholder='Ingredient / ماده غذایی';n.required=true;q.placeholder='Quantity';exp.type='date';exp.setAttribute('aria-label','Expiry date');let b=el('button','Add ingredient','primary');let hints=el('div',null,'suggestions');bindDraft(n,'pantry-name');bindDraft(q,'pantry-qty');bindDraft(exp,'pantry-expiry');bindDraft(labels,'pantry-labels');suggest(n,hints,name=>{draftValue(n,name)});f.append(n,q,exp,labels,b);f.onsubmit=e=>{e.preventDefault();let x=Kitchen.item({name:n.value,qty:q.value,expiry:exp.value,category:categoryFor(n.value),tags:[...new Set([...ChichaIntel.classify(n.value).tags,...labels.value.split(',').map(x=>x.trim()).filter(Boolean)])]});if(!x.name)return;let old=data.pantry.find(p=>norm(p.name)===norm(x.name));if(old)Object.assign(old,x);else data.pantry.push(x);
 if(!data.ingredients.some(i=>norm(i.name)===norm(x.name)))data.ingredients.push(x);
 clearDraft('pantry-name','pantry-qty','pantry-expiry','pantry-labels');save();render()};v.append(f,hints);
 data.pantry.forEach((p,i)=>{let c=el('div',null,'card line item');c.append(el('strong',ingredientText(p.name)+(p.qty?' · '+p.qty:'')),el('span',[p.category||categoryFor(p.name),...(p.tags||[])].filter((x,i,a)=>a.indexOf(x)===i).join(' · ')+(p.expiry?' · Use by '+p.expiry:''),'muted'),btn('Edit',()=>{let d=modal('Edit ingredient'),a=el('input'),q=el('input'),e=el('input'),tag=el('input'),tags=el('input');tags.placeholder='Labels, comma separated';tags.value=(p.tags||[]).join(', ');a.value=p.name;q.value=p.qty;e.type='date';e.value=p.expiry;tag.value=p.category||categoryFor(p.name);tag.setAttribute('aria-label','Category');d.append(a,q,e,tag,tags,btn('Save',()=>{if(!a.value.trim())return;let current=data.pantry.find(x=>norm(x.name)===norm(p.name));
 if(!current||JSON.stringify(current)!==JSON.stringify(p)){toast('Pantry changed during editing. Reopen this item before saving.');return}
 Object.assign(current,{name:a.value.trim(),qty:q.value,expiry:e.value,category:tag.value||categoryFor(a.value),tags:tags.value.split(',').map(x=>x.trim()).filter(Boolean)});save();$('modal').close();render()}))}),btn('Remove',()=>{data.pantry.splice(i,1);save();render()}));v.append(c)});
 let expired=data.pantry.filter(p=>p.expiry&&p.expiry<today()).length;if(expired)v.append(el('p',expired+' past-date items are excluded from matching. Check them before updating your pantry.','pill warn'));
 if(!data.pantry.length)v.append(el('p','Add ingredients above to build your pantry.','empty'));v.append(btn('Find meals',()=>{selected=[];useMyPantry()},'primary'));
 }else if(tab==='shop'){
 v.append(el('h2','Shopping list'));let f=el('form',null,'filters'),n=el('input');bindDraft(n,'shopping-name');n.placeholder='Add shopping item';n.required=true;f.append(n,el('button','Add'));f.onsubmit=e=>{e.preventDefault();if(n.value.trim()){addShop(n.value.trim());clearDraft('shopping-name')}render()};v.append(f);
 data.shopping.forEach((s,i)=>{let c=el('div',null,'card line item');c.append(el('span',s),btn('Move to pantry',()=>{if(!data.pantry.some(p=>norm(p.name)===norm(s)))data.pantry.push(Kitchen.item(s));data.shopping.splice(i,1);save();render()}),btn('Remove',()=>{data.shopping.splice(i,1);save();render()}));v.append(c)});
 }else if(tab==='plan'){
 v.append(el('h2','Meal plan'));for(let [date,id] of Object.entries(data.plan).sort()){let r=allRecipes().find(x=>String(x.id)===String(id)||String(x.id)==='starter-'+String(id));if(!r)continue;let c=el('div',null,'card line item');c.append(el('strong',date+' · '+r.name),btn('View',()=>recipeDetail(r)),btn('Remove',()=>{delete data.plan[date];save();render()}));v.append(c)}v.append(el('p','Open a recipe and choose Plan meal.','muted'),btn('Explore recipes',()=>go('recipes')));
 }else{v.append(el('h2','Cooking history'));for(let c of [...data.cooked].reverse())v.append(el('p',(c.name||'Meal')+' · '+new Date(c.at).toLocaleDateString(),'card'));if(!data.cooked.length)v.append(el('p','Meals you mark cooked appear here.','empty'))}
}
$('nav').onclick=e=>{let b=e.target.closest('[data-tab]');if(b)go(b.dataset.tab)};
function download(name,obj){let a=el('a'),url=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function field(d,label,type='text'){let l=el('label',label),i=el('input');i.type=type;l.append(i);d.append(l);return i}
function profileStatus(s,kind){
 syncMessage=s;syncKind=kind||(!session?'locked':'pending');
 let n=$('profile-status');if(n)n.textContent=s;
 let indicator=$('sync-indicator');if(indicator){indicator.textContent={locked:'Sign in',ok:'Protected',busy:'Syncing',pending:'Queued',offline:'Offline',error:'Needs attention'}[syncKind]||s;indicator.dataset.state=syncKind}
 let detail=$('sync-detail');if(detail)detail.textContent=s;
 let stamp=$('sync-stamp');if(stamp)stamp.textContent=syncStamp?new Date(syncStamp).toLocaleString():'No sync recorded on this device yet';
}
async function loadSyncStamp(id){
 try{syncStamp=localStorage.getItem('chicha-sync-time:'+await ChichaProfile.locator(id))}catch{syncStamp=null}
 profileStatus(syncMessage,syncKind);
}
addEventListener('offline',()=>profileStatus('Offline · saved on this device','offline'));
function profileFields(d){
 let mode=optionButtons([['login','Sign in'],['create','Create profile']],'login');d.append(mode.node);
 let username=field(d,'Username'),pin=field(d,'Six-digit PIN','password');
 username.autocomplete='username';pin.autocomplete='current-password';pin.inputMode='numeric';pin.maxLength=6;
 let details=el('details');details.append(el('summary','New device or new profile setup'));
 let pairing=field(details,'Private pairing code (optional)','password');
 let repo=field(details,'Private GitHub repository'),token=field(details,'GitHub token','password'),id=field(details,'Existing profile ID (manual restore)');
 token.autocomplete='off';pairing.autocomplete='off';id.autocomplete='off';d.append(details);
 let remember=choiceButton('Keep me signed in on this device',true);d.append(remember);
 let status=el('p');status.id='profile-status';d.append(status);
 d.append(el('p','On a trusted browser, the app remembers your session. For a new browser, pair it privately once from a signed-in device, or enter your repository credentials.','muted'));
 let submit=btn('Continue securely',async()=>{
  submit.disabled=true;
  let name=username.value.trim(),p=pin.value,t=token.value.trim(),r=repo.value.trim(),share=id.value.trim().toLowerCase();
  try{
   if(!name||!/^\d{6}$/.test(p))throw Error('Enter your username and six-digit PIN.');
   let saved=null;
   if(mode.value==='login'){
    if(pairing.value.trim()){
     let paired=await ChichaDevice.unpair(pairing.value);
     if(paired.username!==name)throw Error('Pairing code belongs to a different username.');
     share=paired.id;r=paired.repo;t=paired.token;
    }else if(!r&&!t&&!share){
     try{saved=await ChichaDevice.read(name)}catch{}
     if(!saved)throw Error('This browser is not paired. Use a private pairing code or enter the repository, token and profile ID.');
     // Verify the PIN against the encrypted local profile before using saved credentials.
     let local=await ChichaProfile.localRead(saved.id,p);
     if(!local||local.username!==name)throw Error('Incorrect PIN or missing local profile.');
     share=saved.id;r=saved.repo;t=saved.token;
    }
   }
   if(!r||!t)throw Error('Open setup and enter the private repository and token, or use a pairing code.');
   if(mode.value==='create')share=ChichaProfile.id();else ChichaProfile.validate(share,p);
   status.textContent='Checking private profile…';
   let remote=null,local=null;
   try{local=await ChichaProfile.localRead(share,p)}catch(e){throw e}
   if(navigator.onLine){
    try{remote=await ChichaProfile.read(r,t,share,p)}catch(e){if(!saved||!local||!/^GitHub (5\d\d|429)/.test(e.message))throw e;status.textContent='Using local copy; sync will retry.'}
   }else if(!saved||!local)throw Error('Connect to the internet to pair or restore this profile.');
   if(mode.value==='login'&&!remote&&!local)throw Error('Profile not found in this repository.');
   if(mode.value==='create'&&!navigator.onLine)throw Error('Connect to create a profile.');
   if((remote&&remote.value.username!==name)||(local&&local.username!==name))throw Error('Username does not match the profile.');
   let initial=remote?.value.kitchen||local?.kitchen||Kitchen.blank();
   if(local&&remote){
    let checkpoint=null;try{checkpoint=await ChichaDevice.readBaseline(name)}catch{}
    initial=checkpoint&&saved?Kitchen.reconcile(checkpoint,local.kitchen,remote.value.kitchen):Kitchen.merge(remote.value.kitchen,local.kitchen);
   }
   if(mode.value==='create'&&legacy&&confirm('Import the existing kitchen on this device into your new private profile?'))initial=Kitchen.merge(initial,legacy);
   initial.profileId=share;
   let value={username:name,profileId:share,kitchen:initial};
   if(mode.value==='create')await ChichaProfile.write(r,t,share,p,value,null);
   await ChichaProfile.localSave(share,p,value);
   let repoName=ChichaProfile.repo(r),remembered=false;
   if(remember.checked){
    try{await ChichaDevice.remember({username:name,id:share,pin:p,repo:repoName,token:t});remembered=true}
    catch(e){toast('Device could not be remembered: '+e.message)}
   }
   session={id:share,pin:p,username:name,remembered};connection={repo:repoName,token:t};data=Kitchen.normalize(initial);
   baseline=remote?JSON.parse(JSON.stringify(remote.value.kitchen)):null;lastSynced=null;
   if(remembered&&baseline){try{await ChichaDevice.saveBaseline(name,baseline)}catch{}}
   pin.value=token.value=pairing.value='';$('profile-modal').close();$('profile-btn').textContent=name;profileStatus('Connected · syncing','pending');loadSyncStamp(share);render();scheduleSync();
   if(mode.value==='create')showShareId();
  }catch(e){status.textContent=e.message;details.open=true}
  finally{submit.disabled=false}
 },'primary');d.append(submit);
}
function openProfile(){
 let d=$('profile-content');d.replaceChildren(el('h2','Your kitchen profile'));profileFields(d);if(!$('profile-modal').open)$('profile-modal').showModal();
}
async function resumeDevice(){
 try{
  if(typeof ChichaDevice==='undefined')return false;
  let saved=await ChichaDevice.active();if(!saved)return false;
  let local=await ChichaProfile.localRead(saved.id,saved.pin);
  if(!local||local.username!==saved.username)throw Error('Remembered local profile is unavailable.');
  let checkpoint=await ChichaDevice.readBaseline(saved.username);
  session={id:saved.id,pin:saved.pin,username:saved.username,remembered:true};
  connection={repo:saved.repo,token:saved.token};data=Kitchen.normalize(local.kitchen);data.profileId=saved.id;baseline=checkpoint;
  $('profile-btn').textContent=saved.username;profileStatus(navigator.onLine?'Restored · syncing':'Restored · offline',navigator.onLine?'pending':'offline');await loadSyncStamp(saved.id);render();if(navigator.onLine)syncKitchen();return true;
 }catch(e){console.warn('Device restore unavailable',e);return false}
}
function showShareId(){
 let d=modal('Your private profile ID');d.append(el('p','Save this secret ID in your password manager. On another device enter it with your username, PIN, private repository and token.'));
 let box=el('input');box.value=session.id;box.readOnly=true;d.append(box,btn('Copy ID',async()=>{try{await navigator.clipboard.writeText(box.value);toast('Copied')}catch{box.select()}}));
}
$('profile-btn').onclick=()=>{
 if(!session){openProfile();return}
 let d=modal('Profile & backup');d.append(el('p',session.username),el('p',connection?'Connected to '+connection.repo:'Sync disconnected'),btn('Show secret profile ID',()=>showShareId()),btn('Sync now',()=>syncKitchen()),btn('Pair another device',async()=>{
  try{let code=await ChichaDevice.pair({username:session.username,id:session.id,repo:connection.repo,token:connection.token});
   let p=modal('Private device pairing'),box=el('textarea');p.append(el('p','Secret code grants repository access. Share privately within 15 minutes. On the other device enter your username, PIN and this code.'),box);box.value=code;box.readOnly=true;p.append(btn('Copy code',async()=>{try{await navigator.clipboard.writeText(code);toast('Copied')}catch{box.select()}}));
  }catch(e){toast(e.message)}
 }),btn('Reconnect GitHub',()=>{
  let form=modal('Reconnect private repository'),repo=field(form,'Private repository'),token=field(form,'New GitHub token','password');
  repo.value=connection.repo;token.autocomplete='off';
  form.append(btn('Verify and reconnect',async()=>{
   try{
    let r=ChichaProfile.repo(repo.value),t=token.value.trim(),remote=await ChichaProfile.read(r,t,session.id,session.pin);
    if(!remote||remote.value.username!==session.username)throw Error('This repository does not contain your profile.');
    connection={repo:r,token:t};if(session.remembered)await ChichaDevice.remember({username:session.username,id:session.id,pin:session.pin,repo:r,token:t});
    token.value='';$('modal').close();scheduleSync();toast('Repository reconnected');
   }catch(e){toast(e.message)}
  },'primary'));
 }),btn('Forget this device',async()=>{
  if(!confirm('Remove saved sign-in credentials from this browser?'))return;
  try{await ChichaDevice.forget(session.username);await lockSession()}catch(e){toast(e.message)}
 }),btn('Lock profile',async()=>{await lockSession()}));
};
async function lockSession(){
  await saveQueue.catch(()=>{});try{await ChichaDevice.lock()}catch{}clearTimeout(syncTimer);firstDirtyAt=0;syncStamp=null;connection=null;session=null;baseline=null;pantryFocused=false;drafts.clear();data=Kitchen.blank();selected=[];selectionMode=false;$('modal').close();$('profile-btn').textContent='Sign in';profileStatus('Locked','locked');render();openProfile();
}
// The normal backup experience is automatic. Recovery tools stay out of the
// cooking workflow, and no private data is published to the public catalog.
$('backup').onclick=()=>{
 if(!session){openProfile();return}
 let d=modal('Sync & protection');d.classList.add('sync-panel');
 let hero=el('div',null,'sync-hero'),icon=el('span','↻','sync-mark'),copy=el('div');
 let detail=el('strong',syncMessage);detail.id='sync-detail';
 copy.append(el('span','PRIVATE WORKSPACE','eyebrow'),detail);hero.append(icon,copy);d.append(hero);
 let info=el('div',null,'sync-facts'),stamp=el('span',syncStamp?new Date(syncStamp).toLocaleString():'No sync recorded on this device yet');stamp.id='sync-stamp';
 info.append(el('span','Last successful sync','muted'),stamp,el('span','Private repository','muted'),el('strong',connection?.repo||'Not connected'));d.append(info);
 d.append(el('p','Changes save on this device first and sync automatically to your private repository when connected. Sync resumes when you reopen the app or return online.','muted'));
 d.append(btn('Sync now',()=>syncKitchen(),'primary'));
 let manage=el('details');manage.append(el('summary','Device & connection settings'),btn('Open profile settings',()=>{$('modal').close();$('profile-btn').click()}));d.append(manage);
};
async function loadCollection(){
 try{let all=[];for(let start=0;start<16;start+=4){let group=await Promise.all(Array.from({length:Math.min(4,16-start)},(_,j)=>fetch('data/recipes-'+String(start+j).padStart(2,'0')+'.json').then(r=>{if(!r.ok)throw Error('Collection unavailable');return r.json()})));all.push(...group.flat())}importedCatalog=all;queueViewUpdate();}catch(e){console.warn('Additional collection unavailable',e)}
}
let installPrompt=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;let b=$('install');if(b)b.hidden=false});
$('install').onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;return}let d=modal('Install ChiChakunam');d.append(el('p','On iPhone or iPad, open in Safari, tap Share, then Add to Home Screen.'),el('p','On Android, open in Chrome, tap the menu, then Install app or Add to Home screen.'));};
addEventListener('appinstalled',()=>{installPrompt=null;toast('App installed')});
resumeDevice().then(ok=>{if(!ok){render();openProfile()}loadCollection()});
if('serviceWorker'in navigator){
 let controlled=!!navigator.serviceWorker.controller;
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
  if(controlled){appUpdate=true;queueViewUpdate()}controlled=true;
 });
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>reg.update().catch(()=>{})).catch(()=>{});
}

async function loadCommunity(){
 try{let r=await fetch('community-recipes.json',{cache:'no-store'});if(!r.ok)return;let list=await r.json();if(!Array.isArray(list))return;
  let next=list.filter(x=>x&&typeof x.id==='string'&&typeof x.name==='string'&&Array.isArray(x.ingredients)&&x.ingredients.every(i=>typeof i==='string'));
  if(JSON.stringify(next)!==JSON.stringify(communityCatalog)){communityCatalog=next;queueViewUpdate()}
 }catch(e){console.warn('Public catalog unavailable',e)}
}
loadCommunity();setInterval(()=>{if(navigator.onLine)loadCommunity()},300000);
addEventListener('online',loadCommunity);
