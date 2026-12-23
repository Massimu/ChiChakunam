/* Original bilingual discovery metadata. Ingredient lists are indicative. */
(function(root){
const ingredients=`rice|Rice|برنج
onion|Onion|پیاز
garlic|Garlic|سیر
tomato|Tomato|گوجه فرنگی
potato|Potato|سیب زمینی
egg|Egg|تخم مرغ
chicken|Chicken|مرغ
beef|Beef|گوشت گوساله
lamb|Lamb|گوشت بره
mince|Minced meat|گوشت چرخ کرده
lentils|Lentils|عدس
chickpeas|Chickpeas|نخود
beans|Beans|لوبیا
kidneybeans|Kidney beans|لوبیا قرمز
herbs|Mixed herbs|سبزی
parsley|Parsley|جعفری
mint|Mint|نعناع
dill|Dill|شوید
cilantro|Cilantro|گشنیز
leek|Leek|تره
saffron|Saffron|زعفران
turmeric|Turmeric|زردچوبه
cinnamon|Cinnamon|دارچین
salt|Salt|نمک
pepper|Black pepper|فلفل سیاه
oil|Cooking oil|روغن
oliveoil|Olive oil|روغن زیتون
butter|Butter|کره
yogurt|Yogurt|ماست
milk|Milk|شیر
cream|Cream|خامه
flour|Flour|آرد
sugar|Sugar|شکر
yeast|Yeast|خمیر مایه
bakingpowder|Baking powder|بکینگ پودر
vanilla|Vanilla|وانیل
walnut|Walnuts|گردو
almond|Almonds|بادام
pistachio|Pistachios|پسته
dates|Dates|خرما
barberry|Barberries|زرشک
raisins|Raisins|کشمش
eggplant|Eggplant|بادمجان
zucchini|Zucchini|کدو سبز
pumpkin|Pumpkin|کدو حلوایی
carrot|Carrot|هویج
cucumber|Cucumber|خیار
mushroom|Mushrooms|قارچ
spinach|Spinach|اسفناج
broccoli|Broccoli|بروکلی
lemon|Lemon|لیمو
lime|Dried lime|لیمو عمانی
pasta|Pasta|پاستا
cheese|Cheese|پنیر
mozzarella|Mozzarella|موزارلا
bread|Bread|نان
fish|Fish|ماهی
tuna|Tuna|تن ماهی
salmon|Salmon|سالمون
shrimp|Shrimp|میگو
apple|Apple|سیب
blueberry|Blueberries|بلوبری
coconut|Coconut|نارگیل
cocoa|Cocoa|کاکائو
oats|Oats|جو دوسر
coffee|Coffee|قهوه
cardamom|Cardamom|هل
sesame|Sesame|کنجد
vermicelli|Vermicelli|رشته
kashk|Kashk|کشک
pomegranate|Pomegranate|انار
walnutpaste|Walnut paste|گردوی آسیاب شده
tomatopaste|Tomato paste|رب گوجه فرنگی
splitpeas|Split peas|لپه
quark|Quark|کوارک
quince|Quince|به
paprika|Paprika|پاپریکا
soy|Soy sauce|سس سویا
corn|Corn|ذرت
peas|Peas|نخود فرنگی
water|Water|آب`.split('\n').map(l=>{let [id,en,fa]=l.split('|');return {id,en,fa}});
const recipes=`Zereshk polo ba morgh|زرشک پلو با مرغ|Persian|rice chicken barberry saffron onion turmeric
Tahchin morgh|ته چین مرغ|Persian|rice chicken yogurt egg saffron oil
Ghormeh sabzi|قورمه سبزی|Persian|beef herbs kidneybeans lime onion turmeric
Gheimeh|قیمه|Persian|beef splitpeas onion tomatopaste potato lime
Fesenjan|فسنجان|Persian|chicken walnut pomegranate onion
Kashk e bademjan|کشک بادمجان|Persian|eggplant kashk onion garlic mint
Mirza ghasemi|میرزا قاسمی|Persian|eggplant tomato egg garlic oil
Kuku sabzi|کوکو سبزی|Persian|herbs egg walnut oil
Kuku sibzamini|کوکو سیب زمینی|Persian|potato egg onion oil
Adas polo|عدس پلو|Persian|rice lentils raisins onion cinnamon
Loobia polo|لوبیا پلو|Persian|rice beans beef tomato onion
Baghali polo|باقالی پلو|Persian|rice dill beans saffron
Ash reshteh|آش رشته|Persian|vermicelli herbs beans chickpeas lentils kashk onion
Ash e doogh|آش دوغ|Persian|yogurt herbs chickpeas rice
Adasi|عدسی|Persian|lentils onion turmeric oil
Abgoosht|آبگوشت|Persian|lamb chickpeas beans potato tomato onion
Dolmeh|دلمه|Persian|rice mince herbs onion
Kotlet Lahijan|کتلت لاهیجان|Persian|potato mince egg onion bread
Kabab koobideh|کباب کوبیده|Persian|mince onion salt pepper
Joojeh kabab|جوجه کباب|Persian|chicken lemon onion saffron yogurt
Sabzi polo ba mahi|سبزی پلو با ماهی|Persian|rice herbs fish garlic
Shir berenj|شیر برنج|Persian|rice milk sugar cardamom
Sholeh zard|شله زرد|Persian|rice sugar saffron cardamom almond
Halva|حلوا|Persian|flour sugar oil saffron cardamom
Kuku kadoo|کوکو کدو|Persian|zucchini egg onion
Nan barbari|نان بربری|Persian|flour yeast salt water
Nan shirmal|نان شیرمال|Persian|flour milk yeast sugar egg oil
Nan quark|نان کوارک|Bakery|quark flour egg bakingpowder salt
Pizza dough|خمیر پیتزا|Bakery|flour yeast oliveoil salt water
Carrot cake|کیک هویج|Dessert|carrot flour egg sugar oil cinnamon walnut bakingpowder
Coconut cake|کیک نارگیل|Dessert|coconut flour egg sugar milk bakingpowder
Zebra cake|کیک زبرا|Dessert|flour milk sugar egg oil cocoa bakingpowder
Apple cake|کیک سیب|Dessert|apple flour milk egg sugar cinnamon oil
Birthday sponge cake|کیک تولد|Dessert|egg sugar flour bakingpowder vanilla
Pumpkin cupcakes|کاپ کیک کدو حلوایی|Dessert|pumpkin egg sugar flour oil cinnamon bakingpowder
Date walnut cake|کیک خرما و گردو|Dessert|dates walnut coffee flour egg yogurt bakingpowder sugar oil
Blueberry lemon loaf|کیک بلوبری و لیمو|Dessert|blueberry lemon flour egg butter sugar yogurt bakingpowder
Quince jam|مربای به|Preserve|quince sugar water lemon
Date cookies|شیرینی خرمایی|Dessert|dates flour sugar egg oil walnut cardamom
Swiss roll|رولت خامه ای|Dessert|flour cream egg sugar vanilla
Pasta al pomodoro|پاستا گوجه فرنگی|Italian|pasta tomato garlic oliveoil
Spaghetti meat sauce|اسپاگتی با گوشت|Italian|pasta mince onion tomatopaste
Margherita pizza|پیتزا مارگاریتا|Italian|flour yeast tomato mozzarella oliveoil
Lasagna|لازانیا|Italian|pasta mince tomato cheese milk butter flour
Béchamel sauce|سس بشامل|French|butter flour milk pepper
Mushroom risotto|ریزوتو قارچ|Italian|rice mushroom onion butter cheese
Greek salad|سالاد یونانی|Greek|tomato cucumber cheese onion oliveoil
Omelette|املت|International|egg butter salt pepper
Chickpea skillet|خوراک نخود|International|chickpeas tomato onion garlic oil
Lentil soup|سوپ عدس|International|lentils carrot onion garlic water
Roasted vegetables|سبزیجات تنوری|International|potato carrot zucchini oliveoil
Spinach egg skillet|تخم مرغ و اسفناج|International|spinach egg garlic oil
Salmon with lemon|سالمون با لیمو|International|salmon lemon oliveoil pepper
Chicken rice bowl|کاسه برنج و مرغ|International|chicken rice cucumber yogurt
Vegetable stir fry|سبزیجات تفت داده|Asian|broccoli carrot soy garlic oil
Egg fried rice|برنج سرخ شده با تخم مرغ|Asian|rice egg peas carrot soy oil
Chickpea curry|کاری نخود|Indian|chickpeas tomato onion turmeric garlic
Lentil dal|دال عدس|Indian|lentils onion garlic turmeric
Potato yogurt salad|سالاد سیب زمینی و ماست|International|potato yogurt cucumber
Apple oats|صبحانه جو دوسر و سیب|Breakfast|oats apple milk cinnamon
Quark rolls|نان کوارک|German|quark flour bakingpowder salt
Turkish ramazan pide|پیده رمضان ترکی|Turkish|flour yeast milk water oil sugar salt egg yogurt sesame
Tuna pasta|پاستا تن ماهی|Italian|tuna pasta lemon oliveoil
Eggplant tomato pasta|پاستا بادمجان|Italian|eggplant tomato pasta garlic oliveoil
Carrot soup|سوپ هویج|International|carrot onion potato water cream
Pumpkin soup|سوپ کدو حلوایی|International|pumpkin onion potato water cream
Mushroom omelette|املت قارچ|Breakfast|mushroom egg butter
Hummus|حمص|Middle Eastern|chickpeas lemon garlic oliveoil sesame
Kateh gojeh|کته گوجه|Persian|rice tomato onion oil
Morg kuku|کوکوی مرغ|Persian|chicken egg potato onion
Macaroni salad|سالاد ماکارونی|Persian|pasta potato egg cucumber peas
Reshteh khoshkar|رشته خشکار|Persian|flour rice walnut sugar cinnamon
Halva pumpkin bread|نون کلوبیج کدویی|Persian|pumpkin flour rice egg sugar milk cinnamon
Lahijan cookies|کوکی لاهیجان|Persian|flour sugar butter egg
Carrot jam|مربای هویج|Persian|carrot sugar lemon water
Sour cherry jam|مربای آلبالو|Persian|sugar water lemon
Apple pie|پای سیب|International|apple flour butter sugar cinnamon
Barley soup|سوپ جو|Persian|carrot onion chicken water
Indian flatbread|نان هندی|Indian|flour yogurt oil salt water
Pumpkin yogurt fritters|کوکو کدو با ماست|Persian|pumpkin yogurt egg flour sugar
Sweet barbari|بربری ترش|Persian|flour yeast water salt
Date pastries|شیرینی خرمایی|Persian|dates flour walnut sugar egg oil
Seeded rolls|نان کنجدی|Bakery|flour yeast sesame water salt
Walnut cookies|شیرینی گردویی|Persian|walnut sugar egg
Bahar spring rice|برنج سبزیجات|Persian|rice herbs carrot peas
Chicken cutlet|کتلت مرغ|Persian|chicken potato egg onion bread
Apple cinnamon loaf|کیک سیب و دارچین|Dessert|apple flour cinnamon egg sugar milk
Pumpkin yogurt cake|کیک ماست و کدو|Dessert|pumpkin yogurt flour egg sugar oil`.split('\n').map((l,i)=>{let [en,fa,type,ids]=l.split('|');return {id:'catalog-'+i,name:en,fa,type,time:35,ingredients:ids.split(' ').map(id=>ingredients.find(x=>x.id===id)?.en.toLowerCase()||id),steps:'',catalog:true}});
const api={ingredients,recipes:recipes.filter(r=>r.type!=='German')};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ChichaCatalog=api;
})(globalThis);
