const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.value='';this.dataset={};this.style={};this.events={};this.classList={toggle(){}}}
 append(...n){this.children.push(...n)} replaceChildren(...n){this.children=n}
 setAttribute(){} removeAttribute(){} addEventListener(type,fn){(this.events[type]??=[]).push(fn)}
 fire(type){for(let fn of this.events[type]||[])fn({target:this})}
 showModal(){this.open=true} close(){this.open=false}
}
const ids=new Map(),storage=new Map(),doc={getElementById(id){if(!ids.has(id))ids.set(id,new Element(id));return ids.get(id)},createElement:t=>new Element(t),createTextNode:t=>t,querySelectorAll:()=>[],addEventListener(){}};
const ctx=vm.createContext({document:doc,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},navigator:{onLine:true},fetch:async()=>({ok:true,json:async()=>[]}),addEventListener(){},setInterval(){},setTimeout(){},clearTimeout(){},console,crypto:require('node:crypto').webcrypto,TextEncoder,TextDecoder,URL,atob,btoa});
function run(s){return vm.runInContext(s,ctx)}
function findDraft(node,key){if(!node||typeof node!=='object')return null;if(node.dataset?.draft===key)return node;for(let c of node.children||[]){let found=findDraft(c,key);if(found)return found}return null}
(async()=>{
 for(let file of ['taxonomy.js','intelligence.js','recipe-intake.js','recipes-persian.js','recipes-persian-table.js','recipes-bakery.js','recipes-home.js','recipes-collection.js','recipes-extra.js','profiles.js','catalog.js','starter-data.js','kitchen.js','meal-studio.js','sync.js','app.js'])vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
 await new Promise(resolve=>setImmediate(resolve));
 assert.ok(ids.get('view').children.length);
 for(let tab of ['pantry','discover','recipes','shop','plan','history'])run('go('+JSON.stringify(tab)+')');
 run("go('pantry')");
 const view=ids.get('view'),name=findDraft(view,'pantry-name'),qty=findDraft(view,'pantry-qty');
 name.value='Tomato';name.fire('input');qty.value='3 kg';qty.fire('input');
 const before=view.children,oldName=name;
 run('queueViewUpdate()');
 assert.equal(view.children,before);assert.equal(findDraft(view,'pantry-name'),oldName);
 assert.equal(name.value,'Tomato');assert.equal(qty.value,'3 kg');
 run('render()');
 assert.equal(findDraft(view,'pantry-name').value,'Tomato');assert.equal(findDraft(view,'pantry-qty').value,'3 kg');
 run("go('shop');go('pantry')");
 assert.equal(findDraft(view,'pantry-name').value,'Tomato');
 run("clearDraft('pantry-name','pantry-qty');render()");
 assert.equal(findDraft(view,'pantry-name').value,'');
 run('editRecipe()');assert.ok(ids.get('dialog').children.length>10);
 run('importRecipes()');assert.ok(ids.get('dialog').children.length>3);
 run("editRecipe({name:'Lentil soup',ingredients:['Lentils'],amounts:['1 cup'],steps:'Simmer',tags:[]},{imported:true})");
 run("cookDish({id:'test',name:'Rice',ingredients:['Rice'],steps:'Cook'});reviewCooking({id:'test',name:'Rice',ingredients:['Rice']})");
 assert.ok(ids.get('dialog').children.length>=3);
 run("data=Kitchen.normalize({pantry:[{name:'Rice'},{name:'Milk',expiry:'2000-01-01'}]});go('discover');selected=['Egg'];useMyPantry()");
 assert.equal(run('pantryFocused'),true);
 assert.equal(run('includePantry'),true);
 assert.deepEqual(Array.from(run('available().map(x=>x.name)'),x=>x).sort(),['Egg','Rice']);
 assert.equal(run("Kitchen.rank([{ingredients:['Rice','Egg']}],available())[0].missing.length"),0);
 run("go('discover')");assert.equal(run('pantryFocused'),false);assert.equal(run('selected.length'),0);
 run("var testToggle=choiceButton('Pantry',false);testToggle.onclick()");
 assert.equal(run('testToggle.checked'),true);
 run("testToggle.onclick()");assert.equal(run('testToggle.checked'),false);
 run("var testGroup=optionButtons([['a','A'],['b','B']],'a');testGroup.node.children[1].onclick()");
 assert.equal(run('testGroup.value'),'b');
 run("recipeDetail({id:'test',name:'Rice',type:'Persian',ingredients:['Rice'],steps:'Cook.',source:{url:'https://example.org/recipe',history:'https://example.org/history',credit:'Author',license:'CC BY-SA 4.0'}})");
 assert.ok(ids.get('dialog').children.length>=7);
 run("editRecipeNote({id:'test',name:'Rice'})");
 assert.ok(ids.get('dialog').children.length>=6);
 run("shoppingPreview(['Rice','Egg'],'Shopping')");
 assert.ok(ids.get('dialog').children.length>=4);
 run("openMealStudio()");assert.ok(ids.get('dialog').children.length>=5);
 run("data.plan[today()]='test';sizedShopping(Kitchen.weekDates(today()))");
 run("suggestPlan(Kitchen.weekDates(today()))");
 assert.ok(ids.get('dialog').children.length>=4);
 console.log('Recipe sources, notes, shopping preview and plan suggestions rendered');
 console.log('Pantry and selected ingredients match together');
 console.log('Background updates preserve DOM and drafts across navigation');
})().catch(e=>{console.error(e);process.exitCode=1});
