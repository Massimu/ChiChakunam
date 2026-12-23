(function(root){
'use strict';
const fold=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/ي|ى/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200d\u200e\u200f\u064b-\u065f]/g,' ').replace(/\s+/g,' ').trim();
// Each entry has a stable English name, Persian name and several independent labels.
// These labels describe ingredients and support filtering, never allergy certification.
const groups={
 'Vegetables':`Tomato|گوجه فرنگی
Potato|سیب زمینی
Onion|پیاز
Garlic|سیر
Carrot|هویج
Cucumber|خیار
Eggplant|بادمجان
Zucchini|کدو سبز
Pumpkin|کدو حلوایی
Spinach|اسفناج
Broccoli|بروکلی
Cauliflower|گل کلم
Cabbage|کلم
Bell pepper|فلفل دلمه ای
Leek|تره فرنگی
Celery|کرفس
Mushrooms|قارچ
Peas|نخود فرنگی
Corn|ذرت
Beetroot|چغندر
Turnip|شلغم
Radish|تربچه
Asparagus|مارچوبه
Okra|بامیه
Green beans|لوبیا سبز`,
 'Fruit':`Apple|سیب
Banana|موز
Orange|پرتقال
Lemon|لیمو
Lime|لایم
Grapes|انگور
Pomegranate|انار
Strawberries|توت فرنگی
Blueberries|بلوبری
Raspberries|تمشک
Peach|هلو
Apricot|زردآلو
Cherry|گیلاس
Pear|گلابی
Mango|انبه
Pineapple|آناناس
Kiwi|کیوی
Persimmon|خرمالو
Quince|به
Dates|خرما
Watermelon|هندوانه
Fig|انجیر`,
 'Grains & flour':`Rice|برنج
Basmati rice|برنج باسماتی
Flour|آرد
Whole wheat flour|آرد سبوس دار
Semolina|سمولینا
Oats|جو دوسر
Barley|جو
Bulgur|بلغور
Couscous|کوسکوس
Pasta|پاستا
Vermicelli|رشته
Bread|نان
Breadcrumbs|آرد سوخاری
Cornstarch|نشاسته ذرت
Rice flour|آرد برنج`,
 'Protein':`Chicken|مرغ
Beef|گوشت گوساله
Lamb|گوشت بره
Minced meat|گوشت چرخ کرده
Egg|تخم مرغ
Fish|ماهی
Salmon|سالمون
Tuna|تن ماهی
Shrimp|میگو
Lentils|عدس
Chickpeas|نخود
Kidney beans|لوبیا قرمز
White beans|لوبیا سفید
Split peas|لپه
Tofu|توفو`,
 'Dairy':`Milk|شیر
Yogurt|ماست
Cream|خامه
Butter|کره
Cheese|پنیر
Mozzarella|موزارلا
Kashk|کشک
Quark|کوارک
Condensed milk|شیر تغلیظ شده
Greek yogurt|ماست یونانی`,
 'Herbs & spices':`Parsley|جعفری
Mint|نعناع
Dill|شوید
Cilantro|گشنیز
Chives|پیازچه
Basil|ریحان
Thyme|آویشن
Turmeric|زردچوبه
Cinnamon|دارچین
Saffron|زعفران
Cardamom|هل
Black pepper|فلفل سیاه
Cumin|زیره
Paprika|پاپریکا
Sumac|سماق
Rosewater|گلاب
Vanilla|وانیل
Ginger|زنجبیل
Nutmeg|جوز هندی
Chili powder|پودر فلفل`,
 'Nuts & seeds':`Walnuts|گردو
Almonds|بادام
Pistachios|پسته
Hazelnuts|فندق
Peanuts|بادام زمینی
Sesame|کنجد
Chia seeds|دانه چیا
Sunflower seeds|تخمه آفتابگردان
Coconut|نارگیل`,
 'Baking & sweets':`Sugar|شکر
Brown sugar|شکر قهوه ای
Honey|عسل
Baking powder|بکینگ پودر
Baking soda|جوش شیرین
Yeast|خمیر مایه
Cocoa|کاکائو
Dark chocolate|شکلات تلخ
Corn syrup|شربت ذرت
Gelatin|ژلاتین
Syrup|شربت
Raisins|کشمش
Barberries|زرشک`,
 'Oils & condiments':`Cooking oil|روغن
Olive oil|روغن زیتون
Salt|نمک
Soy sauce|سس سویا
Vinegar|سرکه
Tomato paste|رب گوجه فرنگی
Mustard|خردل
Tahini|ارده
Dried lime|لیمو عمانی
Pomegranate molasses|رب انار
Lemon juice|آب لیمو`
};
const bank=Object.entries(groups).flatMap(([category,lines])=>lines.split('\n').map(l=>{let [en,fa]=l.split('|');return {en,fa,category,tags:[category]}}));
const aliases={'eggs':'Egg','tomatoes':'Tomato','potatoes':'Potato','onions':'Onion','walnuts':'Walnuts','almond':'Almonds','pistachio':'Pistachios','yoghurt':'Yogurt','chickpea':'Chickpeas','garlic cloves':'Garlic','all purpose flour':'Flour','plain flour':'Flour','olive oil':'Olive oil','تخم مرغ':'Egg','سیب زمینی':'Potato'};
const index=new Map();for(let x of bank){index.set(fold(x.en),x);index.set(fold(x.fa),x)}for(let [a,n] of Object.entries(aliases)){let x=bank.find(i=>i.en===n);if(x)index.set(fold(a),x)}
const patterns=[
 [/\b(apple|pear|fruit|berry|berries|mango|peach|cherry)\b|سیب|میوه|توت/,'Fruit'],
 [/\b(pepper|spice|cumin|herb|mint|parsley|basil|cinnamon)\b|فلفل|ادویه|دارچین|نعناع/,'Herbs & spices'],
 [/\b(flour|rice|oats|grain|pasta|bread|barley)\b|آرد|برنج|پاستا/,'Grains & flour'],
 [/\b(milk|cheese|yogurt|cream|butter)\b|شیر|پنیر|ماست|خامه/,'Dairy'],
 [/\b(chicken|beef|lamb|fish|egg|lentils|beans|tofu|shrimp)\b|مرغ|گوشت|ماهی|عدس/,'Protein'],
 [/\b(nuts|walnuts|almonds|seeds|pistachios)\b|گردو|بادام|پسته/,'Nuts & seeds'],
 [/\b(sugar|honey|chocolate|baking|cocoa)\b|شکر|عسل|شکلات/,'Baking & sweets'],
 [/\b(oil|sauce|salt|vinegar)\b|روغن|سس|نمک/,'Oils & condiments'],
 [/\b(vegetable|tomato|carrot|potato|onion|garlic|spinach|mushroom)\b|سبزی|پیاز|سیر|قارچ/,'Vegetables']
];
let taxonomyIndex=null;
function taxonomyLookup(key){
 if(!taxonomyIndex){taxonomyIndex=new Map();for(let [en,fa,de,alt,parents] of (root.ChichaTaxonomy||[])){
  let item={en,fa:fa[0]||'',category:parents?.[0]||'Food taxonomy',tags:(parents||[]).slice(0,5),known:true};
  for(let n of [en,...fa,...alt])if(!taxonomyIndex.has(fold(n)))taxonomyIndex.set(fold(n),item);
 }}
 return taxonomyIndex.get(key);
}
const classificationCache=new Map();
function classify(name){
 let key=fold(name);if(classificationCache.has(key))return classificationCache.get(key);
 let x=index.get(key),tax=x?null:taxonomyLookup(key),result;
 if(x)result={...x,known:true};
 else if(tax)result={...tax};
 else {let tags=patterns.filter(([re])=>re.test(key)).map(([,tag])=>tag);
  result={en:String(name).trim(),fa:'',category:tags[0]||'Unclassified',tags:tags.length?tags:['Unclassified'],known:false};}
 classificationCache.set(key,result);return result;
}
const courseNames=['Appetizers','Main dishes','Side dishes','Soups','Desserts','Cakes','Salads','Bread','Stews','Breakfast','Pasta & noodles','Rice dishes','Sandwiches','Snacks','Sauces & dips','Drinks'];
const courses=[
 [/\b(appetizer|starter|mezze|meze|hummus|bruschetta|stuffed mushrooms|dolmeh)\b|پیش غذا|حمص|دلمه/,'Appetizers'],
 [/\b(main dish|main dishes|dinner|entrée|entree)\b|غذای اصلی/,'Main dishes'],
 [/\b(side|side dish|side dishes)\b|دورچین/,'Side dishes'],
 [/\b(pilaf|polo|rice dish|rice dishes|rice bowl)\b|پلو|کته/,'Rice dishes'],
 [/\b(sandwich|sandwiches|wrap)\b|ساندویچ/,'Sandwiches'],
 [/\b(snack|snacks|energy bites)\b|میان وعده/,'Snacks'],
 [/\b(sauce|dip|hummus|baba ghanoush|tahini dressing)\b|سس|دیپ/,'Sauces & dips'],
 [/\b(cake|cupcake|torte|cheesecake|loaf)\b|کیک|چیزکیک/,'Cakes'],
 [/\b(soup|ash|broth)\b|سوپ|آش/,'Soups'],
 [/\b(dessert|pudding|halva|ice cream|custard|panna cotta|sorbet|baklava|cookies|cookie|cake|brownie|tiramisu)\b|دسر|حلوا|بستنی|کیک|باقلوا/,'Desserts'],
 [/\b(salad|tabbouleh)\b|سالاد/,'Salads'],
 [/\b(bread|naan|flatbread|rolls)\b|نان/,'Bread'],
 [/\b(stew|khoresh|ghormeh|gheimeh|fesenjan)\b|خورش|قورمه|قیمه|فسنجان/,'Stews'],
 [/\b(pasta|noodles|spaghetti)\b|پاستا|رشته/,'Pasta & noodles'],
 [/\b(breakfast|omelette|omelet|porridge)\b|صبحانه|املت/,'Breakfast'],
 [/\b(drink|tea|juice|smoothie|sherbet)\b|نوشیدنی|چای|شربت/,'Drinks']
];
function foodTags(r){
 let title=fold([r.name,r.fa,r.type,...(r.tags||[])].join(' '));
 let categories=(r.ingredients||[]).map(i=>classify(i).category).filter(t=>Object.hasOwn(groups,t));
 let labels=[...(r.tags||[]),...courses.filter(([re])=>re.test(title)).map(([,t])=>t)];
 if(labels.some(t=>['Stews','Pasta & noodles','Rice dishes'].includes(t))&&!labels.some(t=>['Desserts','Cakes','Side dishes','Appetizers'].includes(t)))labels.push('Main dishes');
 return [...new Set([...labels,...categories])];
}
function matchName(s,normalizer){let raw=fold(s);let exact=index.get(raw);return normalizer(exact?exact.en:raw)}
const api={bank,classify,foodTags,matchName,fold,courseNames};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ChichaIntel=api;
})(globalThis);
