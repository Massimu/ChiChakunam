const assert=require('node:assert/strict');
const K=require('./kitchen.js'),S=require('./meal-studio.js');
assert.deepEqual(S.parseAmount('1 ½ cups'),{qty:1.5,unit:'cup',qualifier:''});
assert.deepEqual(S.parseAmount('۲۵۰ g'),{qty:250,unit:'g',qualifier:''});
assert.equal(S.scaleAmount('200 g',4,6).text,'300 g');
assert.equal(S.scaleAmount('to taste',4,6).scaled,false);
assert.equal(S.scaleAmount('2–3 cups',4,6).scaled,false);
assert.equal(S.scaleAmount('1/0 cup',4,6).scaled,false);
assert.equal(S.scaleAmount('2 cups',0,6).scaled,false);
let recipes=[
 {id:'a',name:'Rice bowl',ingredients:['Rice','Egg'],amounts:['200 g','2 pieces'],steps:'Cook',time:20},
 {id:'b',name:'Soup',ingredients:['Rice','Milk'],amounts:['0.5 kg','1 l'],steps:'Simmer',time:40},
 {id:'c',name:'Guide',ingredients:['Rice'],catalog:true},
 {id:'d',name:'Eggplant',ingredients:['Eggplant'],steps:'Bake',time:30}
];
let pantry=[{name:'Rice',expiry:'2027-01-03'},{name:'Milk',expiry:'2026-12-01'}],date='2026-12-31';
let list=S.recommend(recipes,pantry,[],{maxMinutes:30,exclusions:['egg']},date);
assert.deepEqual(list.map(r=>r.id),['d']);
assert.equal(S.matchesExclusion(recipes[3],'egg'),false);
list=S.recommend(recipes,pantry,[],{mode:'Use soon'},date);
assert.equal(list[0].id,'a');assert.ok(list[0].usedSoon.includes('rice'));
assert.equal(S.recommend(recipes,pantry,[],{courses:['Soups']},date,()=>({courses:['Soups'],cuisines:[]})).length,3);
let shopping=S.shopping([{recipe:recipes[0],servings:4},{recipe:recipes[1],servings:2}],[],{a:2,b:2},date);
assert.equal(shopping.find(x=>x.name==='Rice').amount,'900 g');
assert.equal(shopping.find(x=>x.name==='Egg').amount,'4 piece');
assert.equal(S.shopping([{recipe:recipes[0],servings:4}],[],{},date)[0].review,true);
assert.equal(S.shopping([{recipe:{...recipes[0],ingredients:['Rice or Egg']},servings:4}],[],{a:2},date)[0].review,true);
let base=K.blank(),local=K.normalize(base),remote=K.normalize(base);
local.preferences.mode='Use soon';remote.preferences.servings=6;
local.servingBases.a=4;remote.servingBases.b=2;
local.shopping=['Rice'];local.shoppingDetails.rice='200 g';
remote.shopping=['Egg'];remote.shoppingDetails.egg='2 pieces';
let merged=K.reconcile(base,local,remote);
assert.equal(merged.preferences.mode,'Use soon');assert.equal(merged.preferences.servings,6);
assert.deepEqual(merged.servingBases,{a:4,b:2});assert.equal(merged.shopping.length,2);
assert.equal(merged.shoppingDetails.rice,'200 g');assert.equal(merged.shoppingDetails.egg,'2 pieces');
let removed=K.normalize(merged);removed.shopping=[];removed.shoppingDetails={};removed.servingBases={};
let deletion=K.reconcile(merged,removed,merged);
assert.deepEqual(deletion.shopping,[]);assert.deepEqual(deletion.shoppingDetails,{});assert.deepEqual(deletion.servingBases,{});
assert.equal(K.normalize({pantry:['Rice']}).preferences.servings,4);
console.log('Meal studio, portion scaling, shopping and private reconciliation tests passed');
