'use strict';
const recipes=[
['Chickpea tomato skillet','Vegetarian',25,['chickpeas','tomato','onion','garlic','olive oil'],'Sauté onion and garlic in oil. Add tomato and chickpeas. Simmer 15 minutes; season to taste.'],
['Herb omelette','Breakfast',12,['egg','parsley','butter'],'Beat eggs with chopped parsley. Melt butter, add eggs and cook until set.'],
['Persian saffron rice','Persian',40,['rice','saffron','butter','salt'],'Rinse rice. Bloom saffron in warm water. Cook rice according to package, then fluff with butter and saffron.'],
['Lentil soup','Vegetarian',35,['lentils','carrot','onion','garlic','water'],'Sauté onion and garlic. Add carrot, rinsed lentils and water. Simmer until tender.'],
['Pasta al pomodoro','Italian',25,['pasta','tomato','garlic','olive oil','basil'],'Boil pasta. Sauté garlic in oil, add tomato and simmer. Toss with pasta and basil.'],
['Potato yogurt salad','Vegetarian',25,['potato','yogurt','cucumber','salt'],'Boil potatoes until tender. Cool, chop and mix with yogurt and cucumber.'],
['Rice and beans','Quick',25,['rice','beans','onion','tomato'],'Cook rice. Sauté onion, add tomato and cooked beans, simmer and serve over rice.'],
['Apple oats','Breakfast',10,['oats','apple','milk','cinnamon'],'Simmer oats in milk until soft. Add chopped apple and cinnamon.'],
['Cucumber yogurt dip','Persian',10,['cucumber','yogurt','mint','salt'],'Chop cucumber and mix with yogurt, mint and salt. Chill before serving.'],
['Roasted vegetables','Vegetarian',35,['potato','carrot','olive oil','onion'],'Chop vegetables, toss with oil and roast at 210°C until tender.'],
['Tuna pasta','Quick',20,['tuna','pasta','lemon','olive oil'],'Boil pasta. Drain and mix with canned tuna, oil and lemon juice.'],
['Lentil rice','Persian',40,['rice','lentils','onion','cinnamon'],'Cook lentils and rice separately. Brown onion, combine with lentils and rice, season with cinnamon.']
].map(([name,type,time,ingredients,steps],id)=>({id,name,type,time,ingredients,steps}));
const aliases={eggs:'egg',tomatoes:'tomato',potatoes:'potato',onions:'onion',lentil:'lentils',bean:'beans',chickpea:'chickpeas',yoghurt:'yogurt',garlics:'garlic',tomaten:'tomato',kartoffeln:'potato',zwiebel:'onion',reis:'rice',eier:'egg',milch:'milk'};
const norm=s=>{let v=String(s||'').trim().toLowerCase();return aliases[v]||v};
const blank=()=>({pantry:[],shopping:[],plan:{},cooked:[]});
let data=blank();try{data={...data,...JSON.parse(localStorage.getItem('chicha-kitchen')||'{}')}}catch{}
let tab='discover',query='',filter='All';
const $=id=>document.getElementById(id);
function save(){try{localStorage.setItem('chicha-kitchen',JSON.stringify(data))}catch{toast('Storage unavailable. Export a backup.')}}
let toastTimer;function toast(s){$('toast').textContent=s;$('toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.display='none',2300)}
function el(tag,txt,cls){let n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n}
function button(txt,fn,cls){let b=el('button',txt,cls);b.onclick=fn;return b}
function modal(title){let d=$('dialog');d.replaceChildren(el('h2',title));if(!$('modal').open)$('modal').showModal();return d}
$('close').onclick=()=>$('modal').close();
function pantrySet(){return new Set(data.pantry.map(p=>norm(p.name)))}
function ranked(){let p=pantrySet();return recipes.map(r=>({...r,missing:r.ingredients.filter(i=>!p.has(norm(i)))})).sort((a,b)=>a.missing.length/a.ingredients.length-b.missing.length/b.ingredients.length||a.time-b.time)}
function addShop(name){if(!data.shopping.some(x=>norm(x)===norm(name)))data.shopping.push(name);save()}
function recipeDetail(r){let d=modal(r.name);d.append(el('p',r.type+' · '+r.time+' min','muted'));let p=pantrySet();for(let i of r.ingredients)d.append(el('div',(p.has(norm(i))?'✓ ':'○ ')+i,p.has(norm(i))?'pill':'pill warn'));d.append(el('h3','Method'),el('p',r.steps));let a=el('div',null,'actions');a.append(button('Add missing to shopping',()=>{r.ingredients.filter(i=>!p.has(norm(i))).forEach(addShop);toast('Shopping list updated')}),button('Plan meal',()=>{let date=prompt('Date (YYYY-MM-DD)',new Date().toLocaleDateString('sv-SE'));if(date&&/^\d{4}-\d{2}-\d{2}$/.test(date)){data.plan[date]=r.id;save();toast('Meal planned')}}),button('Mark cooked',()=>{data.cooked.push({id:r.id,at:Date.now()});save();toast('Cooking recorded');$('modal').close()}));d.append(a)}
function recipeCard(r){let c=el('article',null,'card recipe');c.append(el('span',r.type,'pill'),el('h3',r.name),el('p',r.time+' min · '+(r.ingredients.length-r.missing.length)+'/'+r.ingredients.length+' ingredients','muted'));let bar=el('div',null,'bar'),i=el('i');i.style.width=((r.ingredients.length-r.missing.length)/r.ingredients.length*100)+'%';bar.append(i);c.append(bar,el('p',r.missing.length?'Missing: '+r.missing.join(', '):'Ready to cook',r.missing.length?'muted':'pill'),button('View recipe',()=>recipeDetail(r),'primary'));return c}
function render(){
 $('stats').replaceChildren(...[[data.pantry.length,'pantry items'],[ranked().filter(r=>!r.missing.length).length,'ready meals'],[data.shopping.length,'shopping items']].map(([n,t])=>el('span',n+' '+t,'stat')));
 document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));
 let v=$('view');v.replaceChildren();
 if(tab==='discover'||tab==='recipes'){
 v.append(el('h2',tab==='discover'?'Best matches for your pantry':'Recipe collection'));
 let f=el('div',null,'filters'),s=el('input');s.placeholder='Search recipes or ingredients';s.value=query;s.setAttribute('aria-label','Search recipes');let sel=el('select');sel.setAttribute('aria-label','Cuisine filter');for(let x of ['All',...new Set(recipes.map(r=>r.type)),'Ready to cook']){let o=el('option',x);sel.append(o)}sel.value=filter;f.append(s,sel);v.append(f);let grid=el('div',null,'grid');v.append(grid);
 function draw(){let list=ranked().filter(r=>(filter==='All'||filter===r.type||filter==='Ready to cook'&&!r.missing.length)&&[r.name,...r.ingredients].join(' ').toLowerCase().includes(query.toLowerCase()));grid.replaceChildren(...list.map(recipeCard));if(!list.length)grid.append(el('p','No matching recipes. Try another filter.','empty'))}s.oninput=()=>{query=s.value;draw()};sel.onchange=()=>{filter=sel.value;draw()};draw();
 }else if(tab==='pantry'){
 v.append(el('h2','Your pantry'));let f=el('form',null,'filters'),n=el('input'),q=el('input');n.placeholder='Ingredient name';n.required=true;q.placeholder='Quantity (optional)';let b=el('button','Add ingredient','primary');f.append(n,q,b);f.onsubmit=e=>{e.preventDefault();let name=n.value.trim();if(!name)return;let old=data.pantry.find(p=>norm(p.name)===norm(name));if(old)old.qty=q.value||old.qty;else data.pantry.push({name,qty:q.value});save();render()};v.append(f);
 for(let [idx,p] of data.pantry.entries()){let c=el('div',null,'card line item');c.append(el('strong',p.name+(p.qty?' · '+p.qty:'')),button('Remove',()=>{data.pantry.splice(idx,1);save();render()}));v.append(c)}if(!data.pantry.length)v.append(el('p','Add ingredients to start matching meals.','empty'));v.append(button('Find meals',()=>go('discover'),'primary'));
 }else if(tab==='shop'){
 v.append(el('h2','Shopping list'));let f=el('form',null,'filters'),n=el('input');n.placeholder='Add shopping item';n.required=true;f.append(n,el('button','Add'));f.onsubmit=e=>{e.preventDefault();if(n.value.trim())addShop(n.value.trim());render()};v.append(f);
 data.shopping.forEach((s,i)=>{let c=el('div',null,'card line item');c.append(el('span',s),button('Move to pantry',()=>{if(!pantrySet().has(norm(s)))data.pantry.push({name:s,qty:''});data.shopping.splice(i,1);save();render()}),button('Remove',()=>{data.shopping.splice(i,1);save();render()}));v.append(c)});
 }else{
 v.append(el('h2','Meal plan'));for(let [date,id] of Object.entries(data.plan).sort()){let r=recipes.find(r=>r.id===id);if(!r)continue;let c=el('div',null,'card line item');c.append(el('strong',date+' · '+r.name),button('View',()=>recipeDetail(r)),button('Remove',()=>{delete data.plan[date];save();render()}));v.append(c)}v.append(el('p','Choose Plan meal on any recipe to add it here.','muted'),button('Explore recipes',()=>go('recipes')));
 }
}
function go(t){tab=t;query='';filter='All';render()}
$('nav').onclick=e=>{if(e.target.dataset.tab)go(e.target.dataset.tab)};
$('backup').onclick=()=>{let d=modal('Backup & import');d.append(el('p','Your kitchen data is stored in this browser. Export a backup to move it to another device.'));d.append(button('Export kitchen JSON',()=>{let a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='chichakunam-backup.json';a.click();URL.revokeObjectURL(a.href)}));let l=el('label','Import pantry or kitchen JSON'),f=el('input');f.type='file';f.accept='.json,application/json';l.append(f);d.append(l);f.onchange=async()=>{try{let x=JSON.parse(await f.files[0].text());let arr=Array.isArray(x)?x:x.pantry;if(!Array.isArray(arr))throw Error('Expected pantry array');let items=arr.map(p=>typeof p==='string'?{name:p,qty:''}:{name:String(p.name||p.ingredient||p.title||''),qty:String(p.qty||p.quantity||'')}).filter(p=>p.name.trim());if(!items.length)throw Error('No recognizable items');if(!confirm('Merge '+items.length+' items into pantry?'))return;for(let p of items)if(!pantrySet().has(norm(p.name)))data.pantry.push(p);save();render();$('modal').close();toast('Pantry imported')}catch(e){toast(e.message)}}};
render();
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
