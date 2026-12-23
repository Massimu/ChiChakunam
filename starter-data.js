const starterRecipes=[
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
