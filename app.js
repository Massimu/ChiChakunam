'use strict';
const $=id=>document.getElementById(id);
const key='chicha-kitchen';let legacy=null;try{let raw=localStorage.getItem(key);if(raw)legacy=Kitchen.normalize(JSON.parse(raw))}catch{}
let data=Kitchen.blank(),session=null,connection=null,syncTimer=null,syncBusy=false,syncAgain=false,lastSynced=null,baseline=null,saveQueue=Promise.resolve(),retryDelay=15000,firstDirtyAt=0,syncMessage='Sign in to sync',syncKind='locked',syncStamp=null;
let courseFilter=new Set(),cuisineFilter=new Set(),lastRandomId=null,includePantry=true,pantryFocused=false,nearOnly=false,refreshPending=false,appUpdate=false,sortMode='Best match';let planWeekOffset=0,soonOnly=false,focusedDiscovery=false;let favoritesOnly=false;let tab='discover',query='',ready=false,maxTime=120,toastTimer,selected=[],selectionMode=false;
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
    data=merged;data.profileId=u.id;rebuildIngredientNetwork();await persist();queueViewUpdate();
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
let importedCatalog=[],communityCatalog=[],indexedCatalog=[],detailShelves=new Map(),catalogStatus='Loading collection…',catalogManifest=null;const base=[...ChichaPersian,...ChichaPersianTable,...ChichaBakery,...ChichaHome,...ChichaCollection,...ChichaExtra,...ChichaCatalog.recipes,...starterRecipes.map(r=>({...r,id:'starter-'+r.id}))];
function allRecipes(){let m=new Map();for(let r of [...base,...importedCatalog,...indexedCatalog,...communityCatalog,...data.customRecipes])m.set(String(r.id),{...m.get(String(r.id)),...r,...(r.steps?{catalog:false}:{})});return [...m.values()].filter(r=>!data.hiddenRecipes.includes(String(r.id)))}
function today(){let d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function available(){let pantry=data.pantry.filter(p=>!p.expiry||p.expiry>=today());return selectionMode?[...selected.map(Kitchen.item),...(includePantry?pantry:[])]:pantry}
function ranked(){return Kitchen.recommend(allRecipes(),available(),data.cooked,today(),sortMode).map(r=>({...r,selectionMatches:selectionMode?Kitchen.rank([r],selected.map(Kitchen.item))[0].matched:0,searchText:recipeText(r)}))}
const taxIndex=(globalThis.ChichaTaxonomy||[]).map(([en,fa,de,aliases,parents])=>({en,fa:fa[0]||'',aliases,parents,search:Kitchen.fold([en,...fa,...aliases].join(' '))}));
function taxSuggest(q){let words=Kitchen.fold(q).split(' ').filter(Boolean);if(!words.length)return [];let out=[];for(let i of taxIndex){if(words.every(w=>i.search.includes(w)))out.push(i);if(out.length>=12)break}return out}
let ingredientNetwork=new Map(),ingredientLookup=new Map();
function rebuildIngredientNetwork(){
 const next=new Map(),lookup=new Map(),aliases=[];
 // Classify each distinct name once. Private draft labels never leave the device.
 for(let r of [...base,...importedCatalog,...indexedCatalog,...communityCatalog,...data.customRecipes]){
  for(let name of r.ingredients||[]){
   let key=Kitchen.fold(name),meta=r.ingredientMeta?.[name];
   if(next.has(key)&&!meta)continue;
   let info=ChichaIntel.classify(name);
   let entry={en:name,fa:meta?.fa||info.fa||'',category:meta?.category||info.category,tags:meta?.tags?.length?meta.tags:(info.tags||[])};
   if(!next.has(key)||meta?.fa)next.set(key,entry);
  }
 }
 for(let entry of next.values()){
  lookup.set(Kitchen.fold(entry.en),entry);
  if(entry.fa){let fa=Kitchen.fold(entry.fa);if(!lookup.has(fa))lookup.set(fa,entry);aliases.push(entry)}
 }
 ingredientNetwork=next;ingredientLookup=lookup;Kitchen.registerIngredients(aliases);ingredientLabels=null;searchCache.clear();
}
function categoryFor(n){let linked=ingredientLookup.get(Kitchen.fold(n));if(linked?.category&&linked.category!=='Unclassified')return linked.category;let classified=ChichaIntel.classify(n);if(classified.known||classified.category!=='Unclassified')return classified.category;let found=taxIndex.find(i=>Kitchen.fold(i.en)===Kitchen.fold(n)||i.fa&&Kitchen.fold(i.fa)===Kitchen.fold(n));if(found?.parents?.length)return found.parents[0];
 let q=Kitchen.fold(n);for(let [pattern,label] of [[/rice|برنج|grain|flour|آرد/,'Grains'],[/milk|cheese|yogurt|شیر|پنیر|ماست/,'Dairy'],[/pepper|spice|فلفل|ادویه/,'Spices'],[/chicken|beef|lamb|مرغ|گوشت/,'Meat'],[/fruit|apple|سیب|میوه/,'Fruit']])if(pattern.test(q))return label;
 return 'Unclassified'}
function bilingual(i){return i?[i.en,i.fa].filter(Boolean).join(' · '):''}
let ingredientLabels=null;
function ingredientText(name){let linked=ingredientLookup.get(Kitchen.fold(name));if(linked?.fa)return bilingual(linked);if(!ingredientLabels){ingredientLabels=new Map(ChichaCatalog.ingredients.map(i=>[norm(i.en),bilingual(i)]));for(let i of taxIndex){if(i.fa&&!ingredientLabels.has(norm(i.en)))ingredientLabels.set(norm(i.en),i.en+' · '+i.fa)}}return ingredientLabels.get(norm(name))||name}
const searchCache=new Map();
function recipeText(r){
 if(r.searchText)return r.searchText;
 // Catalog records are copied for ranking. Cache by content so edits invalidate
 // the index while repeated renders reuse the bilingual search text.
 let signature=JSON.stringify([r.name,r.fa,r.type,r.tags,r.ingredients,r.ingredientMeta]),id=String(r.id),entry=searchCache.get(id);
 if(entry?.signature===signature)return entry.text;
 let value=[r.name,r.fa,r.type,...(r.tags||[]),...r.ingredients,...r.ingredients.map(ingredientText),...Object.values(r.ingredientMeta||{}).flatMap(m=>[m.fa,m.category,...(m.tags||[])]),...ChichaIntel.foodTags(r)].filter(Boolean).join(' ');
 if(searchCache.size>16000)searchCache.clear();searchCache.set(id,{signature,text:value});return value;
}
// Do not rebuild suggestion lists while a mobile keyboard is composing text.
function suggest(input,holder,onPick){
 let timer,composing=false;
 input.autocomplete='off';input.setAttribute('autocapitalize','off');input.setAttribute('spellcheck','false');
 function draw(){
  if(input.isConnected===false)return;
  holder.replaceChildren();let q=input.value.trim();if(q.length<2)return;
  let curated=[...data.ingredients.map(i=>({en:i.name,fa:''})),...ChichaCatalog.ingredients,...ChichaIntel.bank].filter(i=>Kitchen.search([i.en,i.fa,i.id].join(' '),q)||norm(i.en)===norm(q));
  let linked=[];
  for(let i of ingredientNetwork.values()){
   if(Kitchen.search([i.en,i.fa,i.category,...i.tags].join(' '),q))linked.push(i);
   if(linked.length>=12)break;
  }
  let found=[...new Map([...curated,...linked,...taxSuggest(q)].map(i=>[norm(i.en),i])).values()].slice(0,6);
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
 render();if(typeof window!=='undefined')window.scrollTo(0,0);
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
function externalLink(label,value){
 let url=Kitchen.safeUrl(value);if(!url)return null;
 let a=el('a',label,'source-link');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
}
function sourcePanel(d,r){
 let links=el('section',null,'source-panel'),seen=new Set();
 function add(label,value){
  let url=Kitchen.safeUrl(value);if(!url||seen.has(url))return;
  seen.add(url);links.append(externalLink(label,url));
 }
 add('Recipe reference ↗',r.reference);
 if(r.source){
  add('Read original source ↗',r.source.url);
  add('Source revision history ↗',r.source.history);
  add('Dataset attribution ↗',r.source.archive);
  if(r.source.credit)links.append(el('p',r.source.credit,'muted'));
  if(r.source.license==='CC BY-SA 4.0')add('CC BY-SA 4.0 license ↗','https://creativecommons.org/licenses/by-sa/4.0/');
  else if(r.source.license)links.append(el('p',r.source.license,'muted'));
  if(r.source.changes)links.append(el('p',r.source.changes,'muted'));
  if(r.source.translated)links.append(el('p','English machine translation · adapted for display','muted'));
 }
 if(links.children.length)d.append(el('h3','Sources & attribution'),links);
}
function recipeNote(r){return data.notes.find(n=>n.name==='recipe:'+String(r.id))}
function editRecipeNote(r){
 let old=recipeNote(r),d=modal('Your notes · '+r.name),text=el('textarea');
 text.rows=5;text.placeholder='What worked, substitutions, or changes for next time';text.value=old?.text||'';
 let rating=optionButtons([['0','No rating'],...[1,2,3,4,5].map(n=>[String(n),n+' / 5'])],old?.rating||0);
 d.append(el('p','Private to your profile and included in your encrypted sync.','muted'),el('h3','Rating'),rating.node,el('h3','Cooking notes'),text,
  btn('Save notes',()=>{
   let name='recipe:'+String(r.id),value=text.value.trim(),score=Number(rating.value);
   data.notes=data.notes.filter(n=>n.name!==name);
   if(value||score)data.notes.push({name,text:value,rating:score});
   save();$('modal').close();render();toast('Recipe notes saved');
  },'primary'));
}
async function recipeDetail(r){
 // Search results contain lightweight metadata. Load the selected method on
 // demand without discarding the user's position or exposing private data.
 if(r.detailFile&&!r.steps){
  let d=modal(r.name),status=el('p','Loading recipe details…','muted');d.append(status);
  try{
   let full=await hydrateRecipe(r);
   if(!$('modal').open||status.isConnected===false)return;
   r=full;
  }catch(e){status.textContent='Recipe details are unavailable. Connect and try again.';d.append(btn('Retry',()=>recipeDetail(r),'choice'));return}
 }
 r=Kitchen.rank([r],currentPantry())[0];let d=modal(r.name);d.className='recipe-detail';
 let p=new Set(currentPantry().map(i=>norm(i.name))),facets=ChichaIntel.recipeFacets(r);
 if(r.fa)d.append(el('p',r.fa,'persian'));
 if(r.original&&!r.amounts?.length)d.append(el('p','Home-style outline · quantities are not recorded. Adjust to your taste and check cooking times.','muted'));
 if(r.historical)d.append(el('p','This recipe comes from an older source. Review its measures, temperatures and food safety before cooking.','pill warn'));
 let badges=el('div',null,'detail-badges');
 for(let label of [...facets.courses,...facets.cuisines.filter(x=>x!=='Unspecified'),...(r.catalog?['Ingredient guide']:r.time?[r.time+' min']:[])])
  badges.append(el('span',label,'pill'));
 d.append(badges);
 let primary=el('div',null,'detail-primary');
 if(r.historical)primary.append(btn('Adapt recipe',()=>editRecipe(r,{adaptHistorical:true}),'primary'));
 else primary.append(btn('Cook this dish',()=>cookDish(r),'primary'),btn('Plan meal',()=>planRecipe(r)),btn('Adjust portions',()=>showPortions(r)));
 primary.append(btn('Your notes',()=>editRecipeNote(r)));
 d.append(primary,el('h3','Ingredients'));
 let rows=el('div',null,'ingredient-rows');
 for(let [idx,i] of r.ingredients.entries()){
  let inPantry=Kitchen.ingredientKeys(i).some(k=>p.has(k)),row=el('div',null,'ingredient-row'),name=el('div');
  name.append(el('strong',ingredientText(i)));
  if(r.amounts?.[idx])name.append(el('p',r.amounts[idx],'muted'));
  row.append(name,el('span',inPantry?'In pantry':'Needed',inPantry?'pill':'pill warn'));rows.append(row);
 }
 d.append(rows);
 let related=el('div',null,'actions');
 for(let t of ChichaIntel.foodTags(r).filter(x=>ChichaIntel.courseNames.includes(x)))related.append(btn('Explore '+t,()=>{
  $('modal').close();selectionMode=false;selected=[];go('discover');focusedDiscovery=true;courseFilter.add(t);render();
 },'pill'));
 if(related.children.length)d.append(related);
 let explore=el('div',null,'actions');explore.append(el('small','Explore recipes by ingredient','muted'));
 for(let ingredient of r.ingredients.slice(0,12))explore.append(btn(ingredientText(ingredient),()=>{
  $('modal').close();selected=[ingredient];selectionMode=true;pantryFocused=false;includePantry=true;go('discover',true);
 },'pill'));
 d.append(explore);
 sourcePanel(d,r);
 d.append(el('h3','Method'));let method=el('p',r.steps||(r.catalog?'Ingredient guide only. Add your own tested method.':'No instructions provided.'));d.append(method);if(r.faSteps){let fa=false;d.append(btn('فارسی / English',()=>{fa=!fa;method.textContent=fa?r.faSteps:r.steps;method.className=fa?'persian':''},'pill'))}let actions=el('div',null,'actions');
 actions.append(btn('Review shopping needs',()=>shoppingPreview(r.missing,'Shopping for '+r.name)));actions.append(btn(data.favorites.includes(String(r.id))?'Remove favorite':'Save favorite',()=>{let id=String(r.id);data.favorites=data.favorites.includes(id)?data.favorites.filter(x=>x!==id):[...data.favorites,id];save();$('modal').close();render()}));
 let isPrivate=data.customRecipes.some(x=>String(x.id)===String(r.id));
 if(r.historical)actions.append(btn('Adapt recipe',()=>editRecipe(r,{adaptHistorical:true})),btn('Suggest correction',()=>editRecipe(r)));
 else actions.append(btn('Edit or complete recipe',()=>editRecipe(r)),btn('Submit correction',()=>proposeRecipe(r,{targetId:String(r.id).startsWith('custom-')?r.targetId:String(r.id)})));
 actions.append(btn(isPrivate?'Remove private recipe or edit':'Hide from my recipes',()=>{
  if(!confirm(isPrivate?'Remove this private recipe or correction?':'Hide this recipe on your profile?'))return;
  data.customRecipes=data.customRecipes.filter(x=>String(x.id)!==String(r.id));
  if(!isPrivate||base.some(x=>String(x.id)===String(r.id))||importedCatalog.some(x=>String(x.id)===String(r.id))||communityCatalog.some(x=>String(x.id)===String(r.id)))data.hiddenRecipes=[...new Set([...data.hiddenRecipes,String(r.id)])];
  data.favorites=data.favorites.filter(id=>String(id)!==String(r.id));
  for(let date of Object.keys(data.plan))if(String(data.plan[date])===String(r.id))delete data.plan[date];
  rebuildIngredientNetwork();save();$('modal').close();render();toast('Removed from your profile');
 }));
 if(isPrivate&&String(r.id).startsWith('custom-')){} 
 d.append(actions);
 let relatedPool=allRecipes().filter(x=>String(x.id)!==String(r.id)&&!x.catalog&&(x.steps||x.detailFile));
 let common=new Set(['salt','water','oil','vegetable oil','olive oil','black pepper','pepper']);
 let ingredients=new Set(r.ingredients.flatMap(Kitchen.ingredientKeys).filter(k=>!common.has(k))),fac=ChichaIntel.recipeFacets(r);
 let relatedRecipes=relatedPool.map(x=>{
  let shared=[...new Set(x.ingredients.flatMap(Kitchen.ingredientKeys).filter(k=>ingredients.has(k)))];
  if(shared.length<2)return {x,shared,score:0};
  let xf=ChichaIntel.recipeFacets(x),sameCuisine=xf.cuisines.some(c=>c!=='Unspecified'&&fac.cuisines.includes(c));
  let sameCourse=xf.courses.some(c=>c!=='Uncategorized'&&fac.courses.includes(c));
  return {x,shared,score:shared.length*3+(sameCuisine?2:0)+(sameCourse?1:0)};
 }).filter(x=>x.shared.length>=2).sort((a,b)=>b.score-a.score).slice(0,4);
 if(relatedRecipes.length){
  let links=el('div',null,'related-recipes');d.append(el('h3','Related recipes'));
  for(let {x,shared} of relatedRecipes){
   let card=btn('',()=>recipeDetail(x),'choice related-recipe');
   card.append(el('strong',x.name),el('small','Shared ingredients: '+shared.slice(0,3).join(', '),'muted'));links.append(card);
  }d.append(links);
 }
}
// Cooking uses the saved pantry even when discovery used a temporary selection.
function cookDish(r){
 let d=modal('Cooking · '+r.name);
 if(r.historical){d.append(el('p','Review and adapt historical methods before cooking.','muted'),btn('Adapt privately',()=>editRecipe(r,{adaptHistorical:true}),'primary'));return}
 if(!r.steps||r.catalog){
  d.append(el('p','This recipe has no cooking method yet. Add one before starting.','muted'),
   btn('Add cooking method',()=>editRecipe(r),'primary'));return;
 }
 // Keep the cooking view in the dialog so the recipe remains one tap away.
 let steps=Kitchen.cookingSteps(r.steps),index=0,stage=el('div',null,'cook-stage');
 function draw(){
  stage.replaceChildren();
  let progress=el('div',null,'bar'),fill=el('i');fill.style.width=((index+1)/steps.length*100)+'%';progress.append(fill);
  stage.append(el('span','STEP '+(index+1)+' OF '+steps.length,'eyebrow'),progress,el('p',steps[index],'cook-instruction'));
  let controls=el('div',null,'actions'),back=btn('Previous',()=>{index--;draw()});
  back.disabled=index===0;controls.append(back);
  if(index<steps.length-1)controls.append(btn('Next step',()=>{index++;draw()},'primary'));
  else controls.append(btn('Finish · review pantry',()=>reviewCooking(r),'primary'));
  stage.append(controls);
 }
 d.append(stage);
 let ingredients=el('details');ingredients.append(el('summary','Ingredients & amounts'));
 for(let [i,name] of r.ingredients.entries())ingredients.append(el('p',ingredientText(name)+(r.amounts?.[i]?' · '+r.amounts[i]:''),'pill'));
 d.append(ingredients,portionPanel(r),btn('Back to recipe',()=>recipeDetail(r)));draw();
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
 let d=modal(options.adaptHistorical?'Adapt historical recipe':options.imported?'Review imported recipe':existing?'Edit or complete recipe':'New recipe');
 if(options.adaptHistorical)d.append(el('p','Review measurements, modern food safety and the original source before sharing an adaptation.','muted'));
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
 let autoBox=choiceButton('Automatic labels',true);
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
  let line=el('div',null,'filters'),n=el('input'),q=el('input'),hints=el('div',null,'suggestions');
  let extra=el('details',null,'ingredient-labels'),faName=el('input'),category=el('select'),tagInput=el('input');
  let entry={n,q,line,extra,faName,category,tagInput};
  n.placeholder='Ingredient / ماده غذایی';n.value=ingredient;n.setAttribute('aria-label','Ingredient');
  q.placeholder='Amount, e.g. 2 cups';q.value=amount;q.setAttribute('aria-label','Amount');
  faName.placeholder='Persian name or alias';faName.setAttribute('aria-label','Persian ingredient name');tagInput.placeholder='Tags, comma separated';tagInput.setAttribute('aria-label','Ingredient tags');
  category.setAttribute('aria-label','Ingredient category');
  let auto=el('option','Automatic category');auto.value='';category.append(auto);
  for(let c of [...new Set(ChichaIntel.bank.map(x=>x.category))].sort()){
   let opt=el('option',c);opt.value=c;category.append(opt);
  }
  let meta=existing?.ingredientMeta?.[ingredient]||{};
  faName.value=meta.fa||'';category.value=meta.category||'';tagInput.value=(meta.tags||[]).join(', ');
  extra.append(el('summary','Ingredient labels'),faName,category,tagInput);
  suggest(n,hints,v=>{n.value=v;let info=ChichaIntel.classify(v);if(!faName.value)faName.value=info.fa||''});
  line.append(n,q,btn('Remove',()=>{fields=fields.filter(x=>x!==entry);line.remove();hints.remove();extra.remove()}));
  rows.append(line,hints,extra);fields.push(entry);
 }
 if(existing?.ingredients.length)existing.ingredients.forEach((v,i)=>addRow(v,existing.amounts?.[i]||''));else addRow();
 d.append(rows,btn('Add ingredient',()=>addRow()));
 if(options.imported)suggestLabels();
 let method=el('textarea'),persianMethod=el('textarea');
 method.placeholder='Cooking steps, temperatures and timing';method.value=existing?.steps||'';
 persianMethod.placeholder='Optional Persian instructions';persianMethod.value=existing?.faSteps||'';
 d.append(el('h3','Cooking method'),method,el('h3','Persian method (optional)'),persianMethod);
 let publicTarget=options.adaptHistorical||options.imported?null:
  (existing?.targetId||((existing?.id&&!String(existing.id).startsWith('custom-'))?String(existing.id):null));
 let draftId=String(existing?.id||'').startsWith('custom-')?existing.id:'custom-'+crypto.randomUUID();
 function buildRecipe(){
  let entries=fields.filter(x=>x.n.value.trim()),title=name.value.trim();
  if(!title||!entries.length){toast('Add a name and at least one ingredient');return null}
  let url=reference.value.trim();
  if(url&&!Kitchen.safeUrl(url)){toast('Use an http or https source URL.');return null}
  let proposed=ChichaIntake.labels({name:title,fa:fa.value,type:cuisineField.value,ingredients:entries.map(x=>x.n.value.trim()),tags:[]},ChichaIntel);
  let chosen=checks.filter(([t,i])=>i.checked||(autoBox.checked&&!touchedCourses.has(t)&&proposed.courses.includes(t))).map(([t])=>t);
  return {id:draftId,...(publicTarget?{targetId:publicTarget}:{}),name:title,fa:fa.value.trim(),type:cuisineField.value.trim()||'Personal',time:Number(time.value)>0?Math.round(Number(time.value)):null,reference:url,source:existing?.source||null,
   ingredients:entries.map(x=>x.n.value.trim()),amounts:entries.map(x=>x.q.value.trim()),
   ingredientMeta:Kitchen.ingredientMeta(Object.fromEntries(entries.map(x=>{
    let n=x.n.value.trim(),info=ChichaIntel.classify(n);
    return [n,{fa:x.faName.value.trim()||info.fa||'',category:x.category.value||info.category||'Unclassified',tags:x.tagInput.value.split(/[,،]/).map(t=>t.trim()).filter(Boolean)}];
   }))),steps:method.value.trim(),faSteps:persianMethod.value.trim(),
   tags:[...new Set([...chosen,...tags.value.split(/[,،]/).map(x=>x.trim()).filter(Boolean),...(autoBox.checked?proposed.groups:[])])]};
 }
 d.append(el('p','Shared submissions go to the public recipe databank after maintainer review. Your pantry, plans and profile stay private.','muted'));
 d.append(btn(publicTarget?'Submit correction to databank':'Submit to shared databank',()=>{
  let recipe=buildRecipe();if(!recipe)return;
  if(!recipe.steps){toast('Add cooking instructions before submitting.');return}
  proposeRecipe(recipe,{targetId:publicTarget});
 },'primary'),btn('Save private draft',()=>{
  if(!session){toast('Sign in to save a private draft.');return}
  let recipe=buildRecipe();if(!recipe)return;
  let index=data.customRecipes.findIndex(x=>x.id===recipe.id);
  if(index<0)data.customRecipes.push(recipe);else data.customRecipes[index]=recipe;
  rebuildIngredientNetwork();save();$('modal').close();render();toast('Private draft saved');
  if(options.onSaved)options.onSaved();
 },'choice'));
}

// Parse locally, then let the user review each recipe before anything is saved.
// Public proposals contain only the fields explicitly shown in the preview.
function proposeRecipe(r,options={}){
 let d=modal('Submit to shared databank');
 let target=options.targetId||r.targetId||null;
 let payload={operation:target?'update':'add',...(target?{targetId:target}:{}),name:r.name,fa:r.fa||'',type:r.type||'Other',time:r.time||null,
  ingredients:r.ingredients,amounts:r.amounts||[],ingredientMeta:Kitchen.ingredientMeta(r.ingredientMeta),steps:r.steps||'',faSteps:r.faSteps||'',tags:r.tags||[],reference:r.reference||'',
  source:r.source?Object.fromEntries(['url','history','archive','credit','license','changes','translated'].filter(k=>r.source[k]!=null).map(k=>[k,r.source[k]])):null};
 if(!payload.steps.trim()){d.append(el('p','Add cooking instructions before submitting.','muted'),btn('Edit recipe',()=>editRecipe(r),'primary'));return}
 d.append(el('p','This opens a public GitHub issue for maintainer review. Only the recipe shown below is included. No pantry, plans, credentials or profile data are sent.','muted'));
 let json=JSON.stringify(payload,null,2),preview=el('pre',json);d.append(preview);
 let consent=choiceButton('I have permission to share this recipe publicly',false);
 let body='Recipe proposal\n\n\u0060\u0060\u0060json\n'+json+'\n\u0060\u0060\u0060';
 let baseUrl='https://github.com/Massimu/ChiChakunam/issues/new';
 let url=baseUrl+'?'+new URLSearchParams({title:(target?'Recipe correction: ':'Recipe proposal: ')+payload.name,body});
 d.append(consent,btn('Open GitHub submission',()=>{
  if(!consent.checked){toast('Confirm public sharing first');return}
  if(url.length>7500){toast('Copy the recipe JSON and paste it into a new GitHub issue.');window.open(baseUrl,'_blank','noopener,noreferrer');return}
  window.open(url,'_blank','noopener,noreferrer');
 },'primary'),btn('Copy submission JSON',async()=>{
  try{await navigator.clipboard.writeText(body);toast('Submission copied')}
  catch{let box=el('textarea');box.value=body;d.append(box);box.select()}
 },'choice'));
}

function openPrivateDrafts(){
 let d=modal('Private recipe drafts');
 d.append(el('p','Drafts stay in your encrypted profile until you explicitly submit them to the shared databank.','muted'));
 if(!data.customRecipes.length)d.append(el('p','No private drafts.','empty'));
 for(let r of data.customRecipes){
  let card=el('div',null,'card');
  card.append(el('h3',r.name),btn('Edit or submit',()=>editRecipe(r),'primary'),btn('Remove draft',()=>{
   if(!confirm('Remove this private draft? Shared recipes will remain.'))return;
   data.customRecipes=data.customRecipes.filter(x=>x.id!==r.id);rebuildIngredientNetwork();save();openPrivateDrafts();render();
  },'choice'));d.append(card);
 }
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
 let facets=ChichaIntel.recipeFacets(r);
 meta.append(el('span',facets.courses[0]||r.type||'Recipe','pill'));
 let cuisine=facets.cuisines.find(c=>c!=='Unspecified');if(cuisine)meta.append(el('span',cuisine,'pill'));
 if(r.time)meta.append(el('span',r.time+' min','muted'));
 
 body.append(meta,el('h3',r.name));
 if(r.fa)body.append(el('p',r.fa,'persian'));
 let status=r.historical?'Review method before cooking':r.missing.length?r.missing.length+' ingredients needed':r.catalog?'Ingredients matched':'Ready to cook';
 if(!available().length)status='Add pantry items to match';
 body.append(el('p',status,r.missing.length?'match-note':'match-ready'));
 let note=recipeNote(r);if(note?.rating)body.append(el('span','Your rating · '+note.rating+'/5','pill'));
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
function go(t,preserveSelection=false){focusedDiscovery=false;if((t==='discover'||t==='recipes')&&!preserveSelection){selectionMode=false;pantryFocused=false;selected=[];includePantry=true}sortMode='Best match';favoritesOnly=false;soonOnly=false;courseFilter.clear();cuisineFilter.clear();nearOnly=false;tab=t;query='';ready=false;maxTime=120;render();if(typeof window!=='undefined')window.scrollTo(0,0)}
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
// The dashboard uses the same pantry matching as the recipe browser.
function startDiscovery(mode){
 go('discover');focusedDiscovery=true;
 if(mode==='ready')ready=true;
 if(mode==='soon'){soonOnly=true;sortMode='Use soon'}
 if(mode==='quick')maxTime=30;
 if(mode==='persian')cuisineFilter.add('Persian');
 if(mode==='sweet')courseFilter.add('Desserts');
 render();
}
function showUseSoon(){
 let items=Kitchen.expiringItems(data.pantry,today());
 let d=modal('Use soon');
 d.append(el('p','Items with a recorded date in the next three days. Check their condition and packaging before use.','muted'));
 for(let p of items)d.append(el('p',ingredientText(p.name)+' · '+p.expiry,'card'));
 if(!items.length)d.append(el('p','No upcoming dates recorded.','empty'));
 d.append(btn('Find meals using these items',()=>{$('modal').close();startDiscovery('soon')},'primary'));
}
// The studio keeps its draft in the dialog until explicitly saved. No private
// preferences or shopping changes are sent to a public catalog.
function openMealStudio(){
 let prefs=MealStudio.preferences(data.preferences),d=modal('Meal studio'),pool=allRecipes().filter(r=>!r.historical);
 d.className='meal-studio-content';
 let facets=new Map(pool.map(r=>[String(r.id),ChichaIntel.recipeFacets(r)]));
 let results=el('div',null,'studio-results'),summary=el('p','','muted'),limit=8,previous=null,random=null;
 d.append(el('p','Build a meal around your pantry, available time and preferences. Results explain their matches.','muted'));
 let controls=el('section',null,'studio-controls');
 function group(title,node){let box=el('div',null,'studio-group');box.append(el('h3',title),node);controls.append(box)}
 function changed(){limit=8;random=null;draw()}
 group('Default portions',optionButtons([1,2,3,4,5,6,8,10,12].map(x=>[x,String(x)]),prefs.servings,v=>{prefs.servings=Number(v)}).node);
 group('Recommendation priority',optionButtons(MealStudio.modes.map(x=>[x,x]),prefs.mode,v=>{prefs.mode=v;changed()}).node);
 group('Maximum time',optionButtons([[0,'Any time'],...[15,30,45,60,90].map(x=>[x,x+' min'])],prefs.maxMinutes,v=>{prefs.maxMinutes=Number(v);changed()}).node);
 group('Missing ingredients',optionButtons([[0,'Ready now'],[2,'Up to 2'],[5,'Up to 5'],[20,'Up to 20'],[100,'Any']],prefs.maxMissing,v=>{prefs.maxMissing=Number(v);changed()}).node);
 function multi(title,key,values){
  let node=el('div',null,'actions choice-grid');
  for(let value of values)node.append(choiceButton(value,prefs[key].includes(value),on=>{
   prefs[key]=on?[...prefs[key],value]:prefs[key].filter(x=>x!==value);changed();
  }));
  group(title,node);
 }
 multi('Cuisine · select any','cuisines',[...new Set([...facets.values()].flatMap(f=>f.cuisines))].filter(x=>x!=='Unspecified').sort());
 multi('Course · select any','courses',ChichaIntel.courseNames);
 let exclusion=el('div'),input=el('input'),hints=el('div',null,'suggestions'),chips=el('div',null,'actions choice-grid');
 input.placeholder='Ingredient to avoid / ماده غذایی';input.setAttribute('aria-label','Ingredient to exclude');
 function drawExclusions(){chips.replaceChildren(...prefs.exclusions.map(x=>btn(x+' ×',()=>{prefs.exclusions=prefs.exclusions.filter(y=>y!==x);drawExclusions();changed()},'choice selected')))}
 function addExclusion(x){x=x.trim();if(x&&!prefs.exclusions.some(y=>norm(y)===norm(x))&&prefs.exclusions.length<20)prefs.exclusions.push(x);input.value='';hints.replaceChildren();drawExclusions();changed()}
 suggest(input,hints,addExclusion);exclusion.append(input,hints,btn('Add exclusion',()=>addExclusion(input.value),'choice'),chips,
 el('p','Matches ingredient names only. Check full recipes and packaging for allergens.','muted'));drawExclusions();group('Ingredient exclusions',exclusion);
 d.append(controls,btn('Save preferences to profile',()=>{data.preferences=MealStudio.preferences(prefs);save();toast('Meal preferences saved')},'primary'),
 el('h3','Your matches'),summary,btn('Surprise me',()=>{let list=matches();random=Kitchen.pickRandom(list,previous);previous=random?.id??null;draw()},'choice'),results);
 function matches(){return MealStudio.recommend(pool,currentPantry(),data.cooked,prefs,today(),r=>facets.get(String(r.id)))}
 function card(r){
  let c=el('article',null,'studio-result'),body=el('div',null,'studio-result-body');
  c.append(body);body.append(el('span',Math.round(r.coverage*100)+'% PANTRY MATCH','eyebrow'),el('h3',r.name));
  if(r.fa)body.append(el('p',r.fa,'persian'));
  let badges=el('div',null,'actions');
  for(let s of [r.time?r.time+' min':'Time not recorded',r.missing.length?r.missing.length+' to get':'Ready by ingredient name',
   ...(r.usedSoon.length?['Uses dated items']:[]),...(r.recent?['Cooked recently']:[])])badges.append(el('span',s,'pill'));
  body.append(badges);
  if(r.missing.length)body.append(el('p','Missing: '+r.missing.slice(0,6).map(ingredientText).join(', ')+(r.missing.length>6?' …':''),'muted'));
  let actions=el('div',null,'actions');actions.append(btn('View recipe',()=>recipeDetail(r),'primary'),btn('Plan',()=>planRecipe(r),'choice'));
  body.append(actions);return c;
 }
 function draw(){
  let list=matches();summary.textContent=list.length+' complete recipes match your filters'+(random?' · Random pick':'');
  results.replaceChildren(...(random?[random]:list.slice(0,limit)).map(card));
  if(!list.length)results.append(el('p','No matches. Try relaxing the time, course or ingredient filters.','empty'));
  if(!random&&list.length>limit)results.append(btn('Show more',()=>{limit+=8;draw()},'choice'));
  if(random)results.append(btn('Show all matches',()=>{random=null;draw()},'choice'));
 }
 draw();
}
// Yield is user-supplied because not every catalog recipe records servings.
function portionPanel(r){
 let panel=el('section',null,'studio-controls'),base=el('input'),target=el('input'),preview=el('div',null,'studio-amounts');
 base.type=target.type='number';base.min=target.min='1';base.max=target.max='50';base.step=target.step='1';
 base.value=data.servingBases[String(r.id)]||r.baseServings||'';target.value=data.preferences.servings;
 function label(text,i){let l=el('label',text);l.append(i);return l}
 function draw(){
  let b=Number(base.value),t=Number(target.value),valid=Number.isInteger(b)&&b>=1&&b<=50&&Number.isInteger(t)&&t>=1&&t<=50;
  preview.replaceChildren();
  if(!valid){preview.append(el('p','Enter the original yield and desired portions to scale quantities.','muted'));return}
  for(let [i,name] of r.ingredients.entries()){
   let scaled=MealStudio.scaleAmount(r.amounts?.[i],b,t),row=el('div',null,'ingredient-row');
   row.append(el('strong',ingredientText(name)),el('span',scaled.text+(scaled.scaled?'':' · check quantity'),'pill'));preview.append(row);
  }
 }
 base.oninput=target.oninput=draw;
 panel.append(el('h3','Adjust portions'),el('p','Enter the yield of the original recipe. Only recognizable quantities are scaled. Cooking times and temperatures need separate review.','muted'),
 label('Original portions',base),label('Desired portions',target),preview,btn('Save original yield',()=>{
  let n=Number(base.value);if(!Number.isInteger(n)||n<1||n>50){toast('Enter a yield from 1 to 50.');return}
  data.servingBases[String(r.id)]=n;save();toast('Recipe yield saved');
 },'choice'));draw();return panel;
}
function showPortions(r){let d=modal('Portions · '+r.name);d.className='meal-studio-content';d.append(portionPanel(r),btn('Back to recipe',()=>recipeDetail(r),'choice'))}
// Build a consolidated shopping list from explicit yields. Unknown quantities
// are retained as review items and pantry quantities are never assumed.
function sizedShopping(days){
 let meals=days.map(day=>({day,recipe:recipeById(data.plan[day]),servings:data.preferences.servings})).filter(m=>m.recipe);
 let d=modal('Portion-aware shopping'),preview=el('div'),inputs=new Map(),yieldInputs=new Map();
 d.className='meal-studio-content';
 if(!meals.length){d.append(el('p','Plan a meal first.','empty'));return}
 d.append(el('p','Set portions for each meal and the original recipe yield. Pantry matching checks names only. Review quantities before shopping.','muted'));
 for(let m of meals){
  let n=el('input');n.type='number';n.min='1';n.max='50';n.step='1';n.value=m.servings;inputs.set(m.day,n);
  let l=el('label',m.day+' · '+m.recipe.name);l.append(n);d.append(l);
  let id=String(m.recipe.id);if(!yieldInputs.has(id)){
   let b=el('input');b.type='number';b.min='1';b.max='50';b.step='1';b.value=data.servingBases[id]||m.recipe.baseServings||'';b.placeholder='Unknown';
   let bl=el('label','Original portions · '+m.recipe.name);bl.append(b);d.append(bl);yieldInputs.set(id,b);
  }
 }
 let rows=[],chosen=new Set(),add=btn('Add selected to shopping',()=>{
  let existing=new Set(data.shopping.map(norm));
  for(let row of rows)if(chosen.has(norm(row.name))&&!existing.has(norm(row.name))){
   data.shopping.push(row.name);existing.add(norm(row.name));
   data.shoppingDetails[norm(row.name)]=[row.amount,row.review?'Check quantity':''].filter(Boolean).join(' · ');
  }
  for(let [id,input] of yieldInputs){let n=Number(input.value);if(Number.isInteger(n)&&n>=1&&n<=50)data.servingBases[id]=n}
  save();$('modal').close();render();toast('Shopping list updated');
 },'primary');
 function generate(){
  for(let m of meals){let n=Number(inputs.get(m.day).value);if(!Number.isInteger(n)||n<1||n>50){toast('Enter valid portions for each meal.');return}m.servings=n}
  let bases={...Object.fromEntries(meals.filter(m=>Number.isInteger(m.recipe.baseServings)).map(m=>[String(m.recipe.id),m.recipe.baseServings])),...data.servingBases};for(let [id,i] of yieldInputs){let n=Number(i.value);if(Number.isInteger(n)&&n>=1&&n<=50)bases[id]=n;else delete bases[id]}
  rows=MealStudio.shopping(meals,currentPantry(),bases,today());chosen=new Set();preview.replaceChildren();
  let existing=new Set(data.shopping.map(norm));
  for(let row of rows){
   let key=norm(row.name);if(existing.has(key)){preview.append(el('p',ingredientText(row.name)+' · Already listed','pill'));continue}
   chosen.add(key);preview.append(choiceButton(ingredientText(row.name)+' · '+(row.amount||'Quantity to check')+(row.review?' · Review':''),true,on=>{
    on?chosen.add(key):chosen.delete(key);add.disabled=!chosen.size;
   }));
  }
  if(!rows.length)preview.append(el('p','All ingredient names are in your pantry. Check quantities separately.','muted'));
  add.disabled=!chosen.size;
 }
 function invalidate(){rows=[];chosen.clear();preview.replaceChildren();add.disabled=true}
 for(let input of [...inputs.values(),...yieldInputs.values()])input.oninput=invalidate;
 add.disabled=true;d.append(btn('Preview shopping quantities',generate,'choice'),preview,add);
}

function renderDashboard(list){
 let soon=Kitchen.expiringItems(data.pantry,today()),pick=Kitchen.dailyPick(list,today()),panel=$('daily-pick');
 panel.replaceChildren();
 let art=el('img');art.src='art/kitchen-table.svg';art.alt='';art.className='daily-art';
 let content=el('div',null,'daily-content');
 content.append(el('span','TODAY’S PICK','eyebrow'));
 if(pick){
  content.append(el('h2',pick.name));
  if(pick.fa)content.append(el('p',pick.fa,'persian'));
  let reason=pick.soonItems?.length?'Uses ingredients dated soon':pick.missing.length?pick.missing.length+' ingredients to get':'Matches your pantry';
  if(!data.pantry.length)reason='Explore a recipe from the collection';
  content.append(el('p',reason,'muted'),btn('Open recipe',()=>recipeDetail(pick),'primary'));
 }else content.append(el('p','Add a recipe with a method to get a daily pick.','muted'));
 panel.append(art,content);
 let shelf=$('home-shelf');shelf.replaceChildren();
 let heading=el('div',null,'shelf-heading');heading.append(el('span','EXPLORE','eyebrow'),el('h2','Find your next dish'));
 let cards=el('div',null,'shelf-cards');
 for(let [mode,title,subtitle,style] of [
  ['ready','Ready now','Match your pantry','ready'],
  ['quick','30 minutes','Quick recipes','quick'],
  ['persian','Persian kitchen','Explore the collection','persian'],
  ['sweet','Something sweet','Desserts and baking','sweet']
 ]){
  let card=btn('',()=>startDiscovery(mode),'shelf-card shelf-'+style);
  card.append(el('span',subtitle,'shelf-caption'),el('strong',title),el('span','Explore →','shelf-link'));cards.append(card);
 }
 shelf.append(heading,cards);
 let collection=el('section',null,'card collection-overview');
 collection.append(el('span','RECIPE LIBRARY','eyebrow'),el('h3','Explore the full collection'),
  el('p',list.length+' searchable recipes and guides in one library.','muted'),
  btn('Browse all recipes',()=>go('recipes'),'choice'),btn('Add to shared databank',()=>editRecipe(),'choice'));
 if(catalogStatus.startsWith('Partial')||catalogStatus.includes('unavailable'))
  collection.append(btn('Retry loading catalog',()=>loadCollection(),'choice'));
 shelf.append(collection);
 $('home-actions').replaceChildren(
  btn('Meal studio',openMealStudio,'primary'),
  btn('Cook with pantry',()=>{selected=[];useMyPantry()},'choice'),
  btn('Plan the week',()=>{planWeekOffset=0;go('plan')},'choice'),
  btn('Use soon · '+soon.length,showUseSoon,'choice'));
}
function recipeById(id){
 return allRecipes().find(r=>String(r.id)===String(id)||String(r.id)==='starter-'+String(id));
}
function planRecipe(r,date=today()){
 let d=modal('Plan · '+r.name),input=field(d,'Meal date','date');
 input.value=date;input.required=true;
 d.append(btn('Save to meal plan',()=>{
  let day=Kitchen.shiftDate(input.value,0);
  if(!day){toast('Choose a valid date.');return}
  if(data.plan[day]&&String(data.plan[day])!==String(r.id)&&!confirm('Replace the meal already planned for this date?'))return;
  data.plan[day]=r.id;save();$('modal').close();toast('Meal planned');if(tab==='plan')render();
 },'primary'));
}
function choosePlanRecipe(day){
 let d=modal('Choose a meal'),input=el('input'),results=el('div',null,'plan-search-results');
 input.placeholder='Search recipes in English or Persian';input.setAttribute('aria-label','Search recipes');
 let pool=allRecipes().filter(r=>!r.catalog&&!r.historical&&r.steps);
 function draw(){
  let matches=pool.filter(r=>Kitchen.search(recipeText(r),input.value));
  results.replaceChildren(...matches.slice(0,20).map(r=>btn(r.name+(r.fa?' · '+r.fa:''),()=>planRecipe(r,day),'choice')));
  if(!matches.length)results.append(el('p','No recipes found.','muted'));
  if(matches.length>20)results.append(el('p','Type more to narrow the results.','muted'));
 }
 input.oninput=draw;d.append(el('p',day,'muted'),input,results);draw();
}
function shoppingPreview(missing,title){
 let existing=new Set(data.shopping.map(norm)),items=[...new Map(missing.map(i=>[norm(i),i])).values()];
 let chosen=new Set(items.filter(i=>!existing.has(norm(i))).map(norm)),d=modal(title);
 d.append(el('p','Choose the ingredients to add. Quantities are not combined.','muted'));
 let group=el('div',null,'actions choice-grid'),add=btn('',()=>{
  let seen=new Set(data.shopping.map(norm));
  for(let i of items)if(chosen.has(norm(i))&&!seen.has(norm(i))){data.shopping.push(i);seen.add(norm(i))}
  save();$('modal').close();toast('Shopping list updated');if(tab==='shop')render();
 },'primary');
 function update(){add.textContent='Add '+chosen.size+' to shopping';add.disabled=!chosen.size}
 for(let i of items){
  let key=norm(i);
  if(existing.has(key)){group.append(el('span',ingredientText(i)+' · Already listed','pill'));continue}
  group.append(choiceButton(ingredientText(i),true,on=>{on?chosen.add(key):chosen.delete(key);update()}));
 }
 if(!items.length)d.append(el('p','No missing ingredients found.','empty'));
 d.append(group,add);update();
}
function planShoppingPreview(days){
 shoppingPreview(Kitchen.plannedShopping(data.plan,allRecipes(),currentPantry(),days,today()),'Shopping for this week');
}
// Receiving a shopping item records the actual quantity and date, if known.
function receiveShopping(name){
 let d=modal('Move to pantry'),qty=field(d,'Quantity (optional)'),expiry=field(d,'Date on packaging (optional)','date');
 d.append(el('p',ingredientText(name),'muted'),btn('Confirm received',()=>{
  let idx=data.shopping.findIndex(x=>norm(x)===norm(name));
  if(idx<0){toast('This item is no longer on the shopping list.');return}
  let existing=data.pantry.find(p=>norm(p.name)===norm(name));
  if(existing){
   if(!confirm('This item is already in your pantry. Replace its quantity and date?'))return;
   existing.qty=qty.value.trim();existing.expiry=expiry.value;
  }else data.pantry.push(Kitchen.item({name,qty:qty.value.trim(),expiry:expiry.value}));
  data.shopping.splice(idx,1);delete data.shoppingDetails[norm(name)];save();$('modal').close();render();toast('Moved to pantry');
 },'primary'));
}
// Preview a varied plan before making any changes to the saved calendar.
function suggestPlan(days){
 let seed=0,proposed={},list=MealStudio.recommend(allRecipes(),currentPantry(),data.cooked,data.preferences,today(),ChichaIntel.recipeFacets).map(r=>({...r,soonItems:r.usedSoon,recentlyCooked:r.recent}));
 let d=modal('Suggest meals for this week'),preview=el('div',null,'plan-preview');
 function draw(){
  proposed=Kitchen.suggestWeek(list,days,data.plan,today(),data.notes,seed);
  preview.replaceChildren();
  for(let [day,id] of Object.entries(proposed)){
   let r=list.find(x=>String(x.id)===String(id));
   let row=el('div',null,'card');row.append(el('span',day,'eyebrow'),el('h3',r?.name||'Recipe'));
   if(r)row.append(el('p',r.missing.length?r.missing.length+' ingredients missing':'Matches your pantry','muted'));
   preview.append(row);
  }
  if(!Object.keys(proposed).length)preview.append(el('p','No empty upcoming days in this week.','empty'));
  apply.disabled=!Object.keys(proposed).length;
 }
 let apply=btn('Save suggested meals',()=>{
  let entries=Object.entries(proposed);
  if(entries.some(([day])=>data.plan[day])){toast('The plan changed. Generate suggestions again.');draw();return}
  for(let [day,id] of entries)data.plan[day]=id;
  save();$('modal').close();render();toast('Meal plan updated');
 },'primary');
 d.append(el('p','Suggestions use your meal studio filters, pantry matches, recent meals, ratings and variety. Existing meals stay unchanged.','muted'),
  preview,btn('Try different suggestions',()=>{seed++;draw()}),apply);draw();
}
function renderPlan(v){
 let days=Kitchen.weekDates(today(),planWeekOffset),bar=el('div',null,'week-toolbar');
 v.append(el('span','MEAL PLANNER','eyebrow'),el('h2','Your week'));
 let label=new Date(days[0]+'T12:00:00Z').toLocaleDateString(undefined,{month:'short',day:'numeric',timeZone:'UTC'})+' – '+new Date(days[6]+'T12:00:00Z').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
 bar.append(btn('Previous',()=>{planWeekOffset--;render()}),el('strong',label),btn('Next',()=>{planWeekOffset++;render()}),btn('This week',()=>{planWeekOffset=0;render()}));
 v.append(bar,btn('Portion-aware shopping',()=>sizedShopping(days),'primary'),btn('Basic shopping list',()=>planShoppingPreview(days),'choice'),btn('Suggest empty days',()=>suggestPlan(days),'choice'));
 let grid=el('div',null,'week-grid');
 for(let day of days){
  let card=el('article',null,'card day-card'+(day===today()?' current-day':''));
  let date=new Date(day+'T12:00:00Z').toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric',timeZone:'UTC'});
  card.append(el('span',day===today()?'TODAY':'MEAL DAY','eyebrow'),el('h3',date));
  let r=recipeById(data.plan[day]);
  if(r){
   card.append(el('p',r.name,'day-meal'),btn('View',()=>recipeDetail(r),'primary'),btn('Change',()=>choosePlanRecipe(day)),btn('Remove',()=>{
    if(confirm('Remove this planned meal?')){delete data.plan[day];save();render()}
   }));
  }else card.append(el('p','No meal planned','muted'),btn('Choose a meal',()=>choosePlanRecipe(day),'choice'));
  grid.append(card);
 }
 v.append(grid);
}
function renderHistory(v){
 let entries=[...data.cooked].sort((a,b)=>Number(b.at)-Number(a.at)),weekAgo=Date.now()-7*86400000;
 v.append(el('span','KITCHEN ACTIVITY','eyebrow'),el('h2','Cooking history'));
 let summary=el('div',null,'actions');
 for(let [n,label] of [[entries.length,'Meals cooked'],[entries.filter(c=>Number(c.at)>=weekAgo).length,'Last 7 days'],[new Set(entries.map(c=>String(c.id))).size,'Different dishes']])
  summary.append(el('span',n+' · '+label,'stat'));
 v.append(summary);
 if(!entries.length){v.append(el('p','Meals you mark cooked appear here.','empty'));return}
 let search=el('input'),grid=el('div',null,'history-grid'),cards=[];
 search.placeholder='Search cooked dishes';search.setAttribute('aria-label','Search cooking history');
 for(let c of entries){
  let card=el('article',null,'card history-card'),r=recipeById(c.id),date=new Date(Number(c.at));
  card.append(el('span',Number.isFinite(date.getTime())?date.toLocaleDateString(undefined,{dateStyle:'medium'}):'Date unavailable','eyebrow'),
   el('h3',c.name||r?.name||'Meal'));
  if(r){
   card.append(btn('View recipe',()=>recipeDetail(r),'primary'));
   let note=recipeNote(r);if(note?.rating)card.append(el('span','Your rating · '+note.rating+'/5','pill'));
  }
  card.append(btn('Remove history entry',()=>{
   if(!confirm('Remove this history entry? Pantry quantities will not change.'))return;
   let index=data.cooked.indexOf(c);if(index>=0){data.cooked.splice(index,1);save();render()}
  }));
  cards.push([c,card]);grid.append(card);
 }
 search.oninput=()=>{for(let [c,card] of cards)card.hidden=!Kitchen.search(c.name||'',search.value)};
 v.append(search,grid);
}
// Rendering is reserved for explicit user actions or initial startup.
function render(){
 refreshPending=false;
 let notice=$('view-update');if(notice&&!appUpdate)notice.style.visibility='hidden';
 $('hero').hidden=tab!=='discover'||pantryFocused||selectionMode||focusedDiscovery;$('home-shelf').hidden=$('hero').hidden;let list=ranked();$('stats').replaceChildren(...[[data.pantry.length,'pantry items'],[list.filter(r=>!r.catalog&&!r.historical&&!r.missing.length).length,'ready meals'],[data.shopping.length,'shopping items']].map(([n,t])=>el('span',n+' '+t,'stat')));if(tab==='discover'&&!pantryFocused&&!selectionMode&&!focusedDiscovery)renderDashboard(list);
 document.querySelectorAll('#nav button').forEach(b=>{b.classList.toggle('active',b.dataset.tab===tab);if(b.dataset.tab===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});let v=$('view');v.replaceChildren();
 if(tab==='discover'||tab==='recipes'){
 if(tab==='discover'&&(focusedDiscovery||pantryFocused||selectionMode))v.append(btn('← Kitchen dashboard',()=>go('discover'),'back-dashboard'));
 v.append(el('h2',tab==='discover'?'Find a meal':'Recipe collection'));if(tab==='discover'&&!data.pantry.length&&!selectionMode)v.append(el('p','Add pantry items or choose ingredients below to personalize your results.','muted'));if(tab==='discover')v.append(picker(),el('p',pantryFocused?'Matching your saved pantry'+(selected.length?' and selected extras':''):selectionMode?(includePantry?'Matching selected ingredients and saved pantry':'Matching selected ingredients only'):'Matching your saved pantry','muted'));if(tab==='recipes'&&data.hiddenRecipes.length)v.append(btn('Restore hidden recipes · '+data.hiddenRecipes.length,()=>{
  if(confirm('Restore all recipes hidden on this profile?')){data.hiddenRecipes=[];save();render()}
 }));if(tab==='discover')v.append(el('h2','Recipe matches'));if(tab==='recipes')v.append(btn('Favorites',()=>{favoritesOnly=!favoritesOnly;render()},favoritesOnly?'primary':''),btn('Add to shared databank',()=>editRecipe(),'primary'),btn('Private drafts · '+data.customRecipes.length,openPrivateDrafts),btn('Import or paste recipes',()=>importRecipes(),'primary'));let f=el('div',null,'recipe-search'),s=el('input');
 s.placeholder='Search dishes or ingredients';s.value=query;bindDraft(s,tab+'-search');s.setAttribute('aria-label','Search recipes');
 let facetMap=new Map(list.map(r=>[String(r.id),ChichaIntel.recipeFacets(r)]));
 let cuisineNames=[...new Set([...facetMap.values()].flatMap(f=>f.cuisines))].sort();
 function openFilters(){
  let d=modal('Recipe filters');
  function selectField(label,values,current){
   let group=optionButtons(values,current);d.append(el('h3',label),group.node);return group;
  }
  let cuisineDraft=new Set(cuisineFilter),cuisineGroup=el('div',null,'actions choice-grid'),cuisineSearch=el('input');
  cuisineSearch.placeholder='Search cuisines';cuisineSearch.setAttribute('aria-label','Search cuisines');
  cuisineSearch.oninput=()=>drawCuisines();
  function drawCuisines(){
   cuisineGroup.replaceChildren();
   let all=btn('All cuisines',()=>{cuisineDraft.clear();drawCuisines()},cuisineDraft.size?'choice':'primary');
   all.setAttribute('aria-pressed',String(!cuisineDraft.size));cuisineGroup.append(all);
   for(let c of cuisineNames.filter(c=>Kitchen.search(c,cuisineSearch.value))){
    let on=cuisineDraft.has(c),b=btn(c,()=>{on?cuisineDraft.delete(c):cuisineDraft.add(c);drawCuisines()},on?'primary':'choice');
    b.setAttribute('aria-pressed',String(on));cuisineGroup.append(b);
   }
  }
  d.append(el('h3','Cuisines'),el('p','Choose any cuisines. Other filters still apply.','muted'),cuisineSearch,cuisineGroup);drawCuisines();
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
  if(soonOnly)activeFilters.append(btn('Use soon ×',()=>{soonOnly=false;draw()},'choice'));
  if(courseFilter.size||cuisineFilter.size||ready||nearOnly||soonOnly||maxTime!==120){
   activeFilters.append(btn('Clear filters',()=>{
    courseFilter.clear();cuisineFilter.clear();ready=false;nearOnly=false;soonOnly=false;readyButton.checked=false;nearButton.checked=false;
    if(maxTime!==120){maxTime=120;render();return}
    updateCategoryButtons();draw();
   }));
  }
  filterButton.textContent=cuisineFilter.size?'Filters · '+cuisineFilter.size:'Filters';categoryMenu.textContent=courseFilter.size?'Categories · '+courseFilter.size:'All categories';let found=list.filter(r=>(tab!=='recipes'||!favoritesOnly||data.favorites.includes(String(r.id)))&&ChichaIntel.matchesFacets(facetMap.get(String(r.id)),courseFilter,cuisineFilter)&&(!pantryFocused||r.matched>0)&&(!selectionMode||r.selectionMatches>0||(includePantry&&r.matched>0))&&(!soonOnly||r.soonItems.length>0)&&(!ready||(!r.catalog&&!r.historical&&!!r.steps&&!r.missing.length))&&(!nearOnly||r.missing.length<=2)&&(maxTime===120||(!r.catalog&&r.time&&r.time<=maxTime))&&Kitchen.search(recipeText(r),query));filtered=found;randomButton.disabled=!found.length;resultCount.textContent=found.length+' recipes · '+catalogStatus;grid.replaceChildren(...found.slice(0,48).map(recipeCard));if(found.length>48){let offset=48;let more=btn('Show more · '+(found.length-offset)+' remaining',()=>{grid.append(...found.slice(offset,offset+48).map(recipeCard));offset+=48;if(offset>=found.length)more.remove();else more.textContent='Show more · '+(found.length-offset)+' remaining'});grid.append(more)}if(!found.length)grid.append(el('p','No matches. Check your pantry or adjust the filters.','empty'),btn('Browse all recipes',()=>{selectionMode=false;pantryFocused=false;selected=[];go('recipes')},'primary'))}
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
 let pantrySearch=el('input'),pantryList=el('div',null,'inventory-grid'),pantryCards=[],pantryCount=el('p','','muted');
 pantrySearch.placeholder='Search your pantry / جستجوی مواد';pantrySearch.setAttribute('aria-label','Search pantry');
 bindDraft(pantrySearch,'pantry-search');
 function filterPantry(){
  let count=0;for(let [p,c] of pantryCards){
   let visible=Kitchen.search([p.name,ingredientText(p.name),p.category,...(p.tags||[])].join(' '),pantrySearch.value);
   c.hidden=!visible;if(visible)count++;
  }
  pantryCount.textContent=count+' of '+data.pantry.length+' pantry items';
 }
 pantrySearch.oninput=filterPantry;
 v.append(pantrySearch,pantryCount,pantryList);
 data.pantry.forEach((p,i)=>{let c=el('div',null,'card line item');c.append(el('strong',ingredientText(p.name)+(p.qty?' · '+p.qty:'')),el('span',[p.category||categoryFor(p.name),...(p.tags||[])].filter((x,i,a)=>a.indexOf(x)===i).join(' · ')+(p.expiry?' · Use by '+p.expiry:''),'muted'),btn('Edit',()=>{let d=modal('Edit ingredient'),a=el('input'),q=el('input'),e=el('input'),tag=el('input'),tags=el('input');tags.placeholder='Labels, comma separated';tags.value=(p.tags||[]).join(', ');a.value=p.name;q.value=p.qty;e.type='date';e.value=p.expiry;tag.value=p.category||categoryFor(p.name);tag.setAttribute('aria-label','Category');d.append(a,q,e,tag,tags,btn('Save',()=>{if(!a.value.trim())return;let current=data.pantry.find(x=>norm(x.name)===norm(p.name));
 if(!current||JSON.stringify(current)!==JSON.stringify(p)){toast('Pantry changed during editing. Reopen this item before saving.');return}
 Object.assign(current,{name:a.value.trim(),qty:q.value,expiry:e.value,category:tag.value||categoryFor(a.value),tags:tags.value.split(',').map(x=>x.trim()).filter(Boolean)});save();$('modal').close();render()}))}),btn('Remove',()=>{data.pantry.splice(i,1);save();render()}));pantryList.append(c);pantryCards.push([p,c])});
 filterPantry();
 let expired=data.pantry.filter(p=>p.expiry&&p.expiry<today()).length;if(expired)v.append(el('p',expired+' past-date items are excluded from matching. Check them before updating your pantry.','pill warn'));
 if(!data.pantry.length)v.append(el('p','Add ingredients above to build your pantry.','empty'));v.append(btn('Find meals',()=>{selected=[];useMyPantry()},'primary'));
 }else if(tab==='shop'){
 v.append(el('h2','Shopping list'));let f=el('form',null,'filters'),n=el('input');bindDraft(n,'shopping-name');n.placeholder='Add shopping item';n.required=true;f.append(n,el('button','Add'));f.onsubmit=e=>{e.preventDefault();if(n.value.trim()){addShop(n.value.trim());clearDraft('shopping-name')}render()};v.append(f);
 let groups=new Map();
 for(let name of data.shopping){let category=categoryFor(name);if(!groups.has(category))groups.set(category,[]);groups.get(category).push(name)}
 let shoppingGrid=el('div',null,'shopping-grid');
 for(let [category,names] of [...groups].sort(([a],[b])=>a.localeCompare(b))){
  let group=el('section',null,'card shopping-group');group.append(el('span',names.length+' ITEMS','eyebrow'),el('h3',category));
  for(let name of names){
   let row=el('div',null,'shopping-row'),label=el('div');label.append(el('strong',ingredientText(name)));if(data.shoppingDetails[norm(name)])label.append(el('p',data.shoppingDetails[norm(name)],'muted'));row.append(label,
    btn('Mark received',()=>receiveShopping(name),'primary'),btn('Remove',()=>{
     data.shopping=data.shopping.filter(x=>norm(x)!==norm(name));delete data.shoppingDetails[norm(name)];save();render();
    }));group.append(row);
  }
  shoppingGrid.append(group);
 }
 if(!data.shopping.length)v.append(el('p','Your shopping list is empty. Add an item or build a list from your meal plan.','empty'));
 v.append(shoppingGrid);
 }else if(tab==='plan'){
 renderPlan(v);
 }else{renderHistory(v)}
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
   session={id:share,pin:p,username:name,remembered};connection={repo:repoName,token:t};data=Kitchen.normalize(initial);rebuildIngredientNetwork();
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
  connection={repo:saved.repo,token:saved.token};data=Kitchen.normalize(local.kitchen);data.profileId=saved.id;baseline=checkpoint;rebuildIngredientNetwork();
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
  await saveQueue.catch(()=>{});try{await ChichaDevice.lock()}catch{}clearTimeout(syncTimer);firstDirtyAt=0;syncStamp=null;connection=null;session=null;baseline=null;pantryFocused=false;drafts.clear();data=Kitchen.blank();rebuildIngredientNetwork();selected=[];selectionMode=false;$('modal').close();$('profile-btn').textContent='Sign in';profileStatus('Locked','locked');render();openProfile();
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
function refreshCatalogView(){
 const active=document.activeElement,editing=active&&['INPUT','TEXTAREA','SELECT'].includes(active.tagName);
 if((tab==='discover'||tab==='recipes')&&!editing&&!$('modal').open&&!drafts.size){
  let y=typeof window!=='undefined'?window.scrollY:0;render();
  if(typeof window!=='undefined')window.scrollTo(0,y);
 }else queueViewUpdate();
}
async function readCatalogFiles(paths){
 let all=[];
 for(let i=0;i<paths.length;i+=4){
  let group=await Promise.all(paths.slice(i,i+4).map(async path=>{
   let response=await fetch(path);if(!response.ok)throw Error('Collection unavailable');
   let rows=await response.json();if(!Array.isArray(rows))throw Error('Invalid collection');return rows;
  }));all.push(...group.flat());
 }return all;
}
async function getCatalogManifest(){
 if(!catalogManifest){let r=await fetch('data/catalog-manifest.json');if(!r.ok)throw Error('Catalog unavailable');catalogManifest=await r.json()}
 return catalogManifest;
}
async function loadCollection(){
 let failures=0,all=[];
 try{
  // Existing and new shelves load independently. A failed shelf must not hide
  // the successfully loaded recipes or silently claim the catalog is complete.
  let manifest=await getCatalogManifest().catch(()=>{failures++;return null});
  let paths=[...Array.from({length:16},(_,i)=>'data/recipes-'+String(i).padStart(2,'0')+'.json'),...(manifest?.world?.files||[])];
  for(let i=0;i<paths.length;i+=4){
   let group=await Promise.allSettled(paths.slice(i,i+4).map(p=>readCatalogFiles([p])));
   for(let r of group)if(r.status==='fulfilled')all.push(...r.value);else failures++;
  }
  importedCatalog=all;
  try{
   if(!Array.isArray(manifest?.index))throw Error('Missing index');
   indexedCatalog=await readCatalogFiles(manifest.index);
  }catch(e){failures++}
  catalogStatus=failures?'Partial catalog · reconnect to retry':'Catalog loaded';rebuildIngredientNetwork();
 }catch(e){catalogStatus='Catalog unavailable';console.warn(e)}
 refreshCatalogView();
}
async function hydrateRecipe(r){
 if(!r.detailFile||r.steps)return r;
 // Only allow paths from the published catalog manifest.
 let manifest=await getCatalogManifest();
 if(!manifest.heritage?.files.includes(r.detailFile))throw Error('Unknown recipe shelf');
 if(!detailShelves.has(r.detailFile)){
  let pending=readCatalogFiles([r.detailFile]).then(rows=>new Map(rows.map(x=>[String(x.id),x])))
   .catch(e=>{detailShelves.delete(r.detailFile);throw e});
  detailShelves.set(r.detailFile,pending);
 }
 let full=(await detailShelves.get(r.detailFile)).get(String(r.id));
 if(!full)throw Error('Recipe not found');
 return {...r,...full};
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
  if(JSON.stringify(next)!==JSON.stringify(communityCatalog)){communityCatalog=next;rebuildIngredientNetwork();refreshCatalogView()}
 }catch(e){console.warn('Public catalog unavailable',e)}
}
loadCommunity();setInterval(()=>{if(navigator.onLine)loadCommunity()},300000);
addEventListener('online',loadCommunity);
