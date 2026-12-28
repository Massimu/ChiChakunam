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
const courseNames=['Appetizers','Main dishes','Side dishes','Soups','Desserts','Cakes','Salads','Bread','Stews','Breakfast','Pasta & noodles','Rice dishes','Sandwiches','Snacks','Sauces & dips','Drinks','Cookies','Pastries','Preserves','Doughs'];
// Keep cuisine, course and ingredient labels separate. Source dietary claims
// are deliberately excluded from verified facets.
const courseAliases={
 'appetizer':'Appetizers','appetizers':'Appetizers','starter':'Appetizers','starters':'Appetizers',
 'main':'Main dishes','main dishes':'Main dishes','main dish':'Main dishes','dinner':'Main dishes','lunch':'Main dishes',
 'side':'Side dishes','side dishes':'Side dishes','soup':'Soups','soups':'Soups',
 'dessert':'Desserts','desserts':'Desserts','cake':'Cakes','cakes':'Cakes',
 'salad':'Salads','salads':'Salads','bread':'Bread','bakery bread':'Bread',
 'stew':'Stews','stews':'Stews','khoresh':'Stews','breakfast':'Breakfast',
 'pasta':'Pasta & noodles','noodles':'Pasta & noodles','pasta & noodles':'Pasta & noodles',
 'rice dishes':'Rice dishes','pilaf':'Rice dishes','sandwich':'Sandwiches','sandwiches':'Sandwiches',
 'snack':'Snacks','snacks':'Snacks','sauce':'Sauces & dips','dip':'Sauces & dips','sauces & dips':'Sauces & dips',
 'drink':'Drinks','drinks':'Drinks','cookie':'Cookies','cookies':'Cookies',
 'pastry':'Pastries','pastries':'Pastries','preserve':'Preserves','preserves':'Preserves'
};
const cuisineNames=["Persian", "Persian inspired", "Italian", "French", "Greek", "Spanish", "American", "Chinese", "Russian", "Hungarian", "Middle Eastern", "Nordic", "Jewish", "Mexican", "Indian", "Thai", "British", "Turkish", "Asian", "Polish", "International", "Caribbean", "Georgian", "Japanese", "Vietnamese", "Peruvian", "Korean", "Israeli", "Brazilian", "Moroccan", "Austrian", "Portuguese", "Argentinian", "Indonesian", "Filipino", "Ukrainian", "Czech", "Swedish", "Egyptian", "Lebanese", "Uzbek", "Pakistani", "Malaysian", "Dutch", "Ethiopian", "Cuban", "Jamaican", "Nigerian", "Colombian", "Nepali", "Sri Lankan", "Serbian", "Danish", "Romanian", "Bulgarian", "Finnish", "Irish", "Croatian", "Norwegian", "Belgian", "Swiss", "Armenian", "Azerbaijani", "Kazakh", "Slovak", "Chilean", "Venezuelan", "Bolivian", "Ecuadorian", "Iraqi", "Jordanian", "Tunisian", "Algerian", "Lithuanian", "Latvian", "Estonian", "Belarusian", "Burmese", "Khmer", "Singaporean", "Taiwanese", "Kenyan", "Ghanaian", "Senegalese", "South African", "Icelandic", "Slovenian", "Bosnian", "Macedonian", "Australian", "New Zealand", "Canadian", "Costa Rican", "Mongolian", "Kyrgyz", "Tajik", "Afghan", "Syrian", "Omani", "Sudanese", "Tanzanian", "Bengali", "Lao", "Cypriot", "Maltese", "Uruguayan", "Guatemalan", "Dominican", "Trinidadian", "Albanian", "Moldovan", "Luxembourgish", "Turkmen", "Saudi", "Yemeni", "Emirati", "Kuwaiti", "Cameroonian", "Ivorian", "Mozambican", "Malagasy", "Honduran", "Nicaraguan", "Panamanian", "Paraguayan", "Kosovar", "Montenegrin", "Bhutanese", "Maldivian", "Ugandan", "Zimbabwean", "Congolese", "Malian"];
const cuisineMap=new Map(cuisineNames.map(n=>[fold(n),n]));
for(let [k,v] of [['iranian','Persian'],['persian cuisine','Persian'],['middle_eastern','Middle Eastern'],['persian-inspired','Persian inspired']])cuisineMap.set(k,v);
const titleRules=[
 ['Cookies',/\b(cookies?|biscuits?|biscotti|kolucheh|koloocheh)\b|کلوچه|کوکی|شیرینی نخود|شیرینی گردویی|نان برنجی/],
 ['Cakes',/\b(cakes?|cupcakes?|cheesecake|torte|muffins?|sponge cake)\b|کیک|کاپ کیک|مافین/],
 ['Pastries',/\b(pastry|pastries|baklava|pie|croissant|roll pastry)\b|باقلوا|پای سیب|شیرینی تر/],
 ['Preserves',/\b(jam|marmalade|preserves?|pickles?|pickled)\b|مربا|ترشی/],
 ['Soups',/\b(soup|ash|aash|broth)\b|آش|سوپ/],
 ['Salads',/\b(salad|slaw|tabbouleh)\b|سالاد/],
 ['Sauces & dips',/\b(dip|sauce|dressing|hummus|ghanoush)\b|سس|دیپ|حمص|باباغنوش/],
 ['Desserts',/\b(dessert|pudding|halva|custard|ice cream|sorbet|parfait)\b|دسر|پودینگ|شله زرد|شیر برنج|حلوا|بستنی/],
 ['Breakfast',/\b(omelette|omelet|porridge|oatmeal|overnight oats)\b|املت|صبحانه/],
 ['Bread',/\b(bread|flatbread|naan|barbari|shirmal)\b|^نان |^نون /],
 ['Sandwiches',/\b(sandwich|sandwiches|wrap)\b|ساندویچ/],
 ['Stews',/\b(stew|khoresh|khoresht|ghormeh|gheimeh|fesenjan)\b|خورش|قورمه|قیمه|فسنجان/],
 ['Rice dishes',/\b(pilaf|polo|polow|tahchin)\b|پلو|ته چین|کته/],
 ['Pasta & noodles',/\b(pasta|spaghetti|lasagna|noodles)\b|پاستا|اسپاگتی|لازانیا/],
 ['Drinks',/\b(tea|juice|smoothie|sherbet|lemonade)\b|نوشیدنی|شربت/]
];
// Catalog entries with traditional names or broad titles need explicit review.
const reviewedCourses={
 'catalog-5':['Appetizers','Sauces & dips'],'catalog-6':['Main dishes','Side dishes'],
 'catalog-7':['Main dishes'],'catalog-8':['Main dishes'],'catalog-14':['Breakfast','Main dishes'],
 'catalog-15':['Stews','Main dishes'],'catalog-16':['Main dishes','Appetizers'],
 'catalog-17':['Main dishes'],'catalog-18':['Main dishes'],'catalog-19':['Main dishes'],
 'catalog-24':['Main dishes'],'catalog-27':['Bread'],'catalog-28':['Doughs'],
 'catalog-42':['Main dishes'],'catalog-45':['Main dishes'],'catalog-48':['Main dishes'],
 'catalog-50':['Side dishes'],'catalog-51':['Breakfast','Main dishes'],'catalog-52':['Main dishes'],
 'catalog-53':['Main dishes','Rice dishes'],'catalog-54':['Side dishes'],'catalog-55':['Rice dishes'],
 'catalog-56':['Main dishes'],'catalog-57':['Main dishes'],'catalog-61':['Bread'],
 'catalog-69':['Main dishes'],'catalog-71':['Pastries','Desserts'],'catalog-79':['Main dishes'],
 'catalog-82':['Bread'],'catalog-84':['Rice dishes'],'catalog-85':['Main dishes'],
 'open-plwb:21738':['Doughs'],
 'starter-0':['Main dishes'],'starter-2':['Rice dishes'],'starter-6':['Rice dishes'],
 'starter-9':['Side dishes'],'starter-11':['Rice dishes']
};
// Historical titles often retain their original language. These conservative
// title rules add navigational labels only when a dish type is explicit.
const archiveCourseRules=[
 ['Soups',/\b(soup|soupe|sopa|zuppa|potage|consomm[eé]|bisque|chowder|borscht|gazpacho|broth)\b/i],
 ['Salads',/\b(salad|salade|ensalada|insalata|coleslaw)\b/i],
 ['Sauces & dips',/\b(sauce|salsa|sugo|gravy|chutney|relish|dressing|dip)\b/i],
 ['Preserves',/\b(pickle|pickles|jam|jelly|marmalade|preserve|preserves|chutney)\b/i],
 ['Drinks',/\b(ade|lemonade|punch|beverage|drink|sherbet|syrup|tea|coffee)\b/i],
 ['Cakes',/\b(cake|cakes|gateau|gâteau|torta|torte|cupcake|muffin)\b/i],
 ['Cookies',/\b(cookie|cookies|biscuit|biscuits|biscotti|macaroon|wafer)\b/i],
 ['Desserts',/\b(pudding|custard|compote|ice cream|sorbet|mousse|jelly|cream dessert|sweets|candy|fudge)\b/i],
 ['Bread',/\b(bread|rolls|flatbread|naan|loaf|brioche|focaccia|tortilla)\b/i],
 ['Pastries',/\b(pastry|pastries|pie|pasty|empanada|strudel|turnover|tart)\b/i],
 ['Pasta & noodles',/\b(pasta|noodles|spaghetti|macaroni|ravioli|lasagne|lasagna)\b/i],
 ['Rice dishes',/\b(pilaf|pilau|risotto|rice dish|paella)\b/i],
 ['Stews',/\b(stew|ragout|rag[uû]t|goulash|casserole|fricassee|curry)\b/i],
 ['Main dishes',/\b(roast|roasted|chicken|beef|lamb|pork|veal|duck|turkey|fish|salmon|cod|shrimp|prawns|omelet|omelette)\b/i]
];
const facetCache=new Map();
function recipeFacets(r){
 const signature=JSON.stringify([r.id,r.name,r.fa,r.type,r.tags,r.historical]);
 if(facetCache.has(signature))return facetCache.get(signature);
 let courses=new Set(),cuisines=new Set(),raw=[r.type,...(r.tags||[])].filter(Boolean);
 for(let t of raw){
  let k=fold(t),c=Object.hasOwn(courseAliases,k)?courseAliases[k]:null,cuisine=cuisineMap.get(k);
  if(c)courses.add(c);if(cuisine)cuisines.add(cuisine);
 }
 let title=fold([r.name,r.fa].join(' '));
 let inferred=titleRules.find(([,re])=>re.test(title))?.[0];
 // A specific title can correct broad source meal labels.
 if(inferred){
  if(['Cookies','Cakes','Pastries','Desserts','Preserves'].includes(inferred)){
   for(let c of ['Main dishes','Stews','Rice dishes','Bread','Soups','Pasta & noodles'])courses.delete(c);
  }
  courses.add(inferred);
 }
 if(courses.has('Cookies')||courses.has('Cakes')||courses.has('Pastries'))courses.add('Desserts');
 if(courses.has('Stews')||courses.has('Rice dishes'))courses.add('Main dishes');
 if(cuisines.has('Persian inspired'))cuisines.delete('Persian');
 if(Object.hasOwn(reviewedCourses,String(r.id))&&(!r.tags?.length||String(r.id).startsWith('open-'))){
  courses=new Set(reviewedCourses[String(r.id)]);
  if(courses.has('Stews')||courses.has('Rice dishes'))courses.add('Main dishes');
 }
 if(!courses.size&&r.historical){
  let match=archiveCourseRules.find(([,re])=>re.test(r.name||''));if(match)courses.add(match[0]);
 }
 if(!courses.size)courses.add('Uncategorized');
 if(!cuisines.size)cuisines.add('Unspecified');
 let result={courses:[...courses],cuisines:[...cuisines]};
 if(facetCache.size>16000)facetCache.clear();facetCache.set(signature,result);return result;
}
// Choices within a group are alternatives. Independent groups must all match.
function matchesFacets(f,courses,cuisines){
 return (!courses.size||[...courses].some(x=>f.courses.includes(x)))&&
        (!cuisines.size||[...cuisines].some(x=>f.cuisines.includes(x)));
}
function foodTags(r){
 let f=recipeFacets(r);
 let ingredients=(r.ingredients||[]).map(i=>classify(i).category).filter(t=>Object.hasOwn(groups,t));
 return [...new Set([...f.courses,...f.cuisines.filter(x=>x!=='Unspecified'),...ingredients])];
}
function matchName(s,normalizer){let raw=fold(s);let exact=index.get(raw);return normalizer(exact?exact.en:raw)}
const api={bank,classify,foodTags,recipeFacets,matchesFacets,matchName,fold,courseNames,cuisineNames};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ChichaIntel=api;
})(globalThis);
