const assert=require('node:assert/strict'),fs=require('node:fs');
const I=require('./intelligence.js'),K=require('./kitchen.js');
let recipes=['recipes-persian','recipes-bakery','recipes-home','recipes-collection','recipes-extra'].flatMap(x=>require('./'+x));
recipes.push(...require('./catalog.js').recipes);
for(let i=0;i<16;i++)recipes.push(...JSON.parse(fs.readFileSync('data/recipes-'+String(i).padStart(2,'0')+'.json','utf8')));
assert.equal(new Set(recipes.map(r=>r.id)).size,recipes.length,'Duplicate IDs');
for(let r of recipes){
 let f=I.recipeFacets(r);
 assert.ok(f.courses.length&&f.cuisines.length,r.name);
 assert.ok(f.courses.every(c=>I.courseNames.includes(c)||c==='Uncategorized'),r.name);
 assert.ok(!f.cuisines.some(c=>/free|vegan|protein/i.test(c)),r.name);
}
let cake=I.recipeFacets({name:'Persian rice flour cookies',type:'Persian',tags:['gluten_free']});
assert.ok(cake.courses.includes('Cookies')&&cake.courses.includes('Desserts'));
assert.ok(!cake.courses.includes('Bread')&&!cake.cuisines.includes('gluten_free'));
let soup=I.recipeFacets({name:'Chicken noodle soup',type:'polish',tags:['soup','dinner']});
assert.ok(soup.courses.includes('Soups')&&!soup.courses.includes('Pasta & noodles'));
assert.ok(I.matchesFacets(soup,new Set(['Soups','Cakes']),new Set(['Polish','Persian'])));
assert.ok(!I.matchesFacets(soup,new Set(['Cakes']),new Set(['Polish'])));
assert.equal(K.pickRandom([],null),null);
assert.equal(K.pickRandom([{id:'a'}],'a',()=>0).id,'a');
assert.equal(K.pickRandom([{id:'a'},{id:'b'}],'a',()=>0).id,'b');
let regional=require('./recipes-persian.js');
assert.equal(regional.length,32);
assert.ok(regional.every(r=>r.steps&&r.faSteps&&r.ingredients.length===r.amounts.length));
console.log(JSON.stringify({recipes:recipes.length,unclassifiedCourses:recipes.filter(r=>I.recipeFacets(r).courses.includes('Uncategorized')).length,unspecifiedCuisine:recipes.filter(r=>I.recipeFacets(r).cuisines.includes('Unspecified')).length,regional:regional.length},null,2));
