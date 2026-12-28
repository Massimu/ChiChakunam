// Optional browser smoke test. Requires Playwright and a Chromium executable.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 try{
 for(const viewport of [{width:390,height:844},{width:1280,height:900}]){
  const page=await browser.newPage({viewport}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.TEST_URL||'http://127.0.0.1:8765/',{waitUntil:'networkidle'});
  await page.getByRole('button',{name:'Meal studio',exact:true}).click();
  await page.getByRole('button',{name:'Use soon',exact:true}).click();
  await page.getByRole('button',{name:'Surprise me',exact:true}).click();
  assert.equal(await page.locator('.studio-result').count(),1);
  await page.getByRole('button',{name:'Show all matches'}).click();
  await page.getByRole('button',{name:'View recipe',exact:true}).first().click();
  await page.getByRole('button',{name:'Adjust portions'}).click();
  await page.getByLabel('Original portions',{exact:true}).fill('4');
  await page.getByLabel('Desired portions',{exact:true}).fill('6');
  await page.getByRole('button',{name:'Save original yield'}).click();
  await page.locator('#close').click();
  await page.getByRole('button',{name:'Plan',exact:true}).click();
  await page.getByRole('button',{name:'Suggest empty days'}).click();
  await page.getByRole('button',{name:'Save suggested meals'}).click();
  await page.getByRole('button',{name:'Portion-aware shopping'}).click();
  await page.getByRole('button',{name:'Preview shopping quantities'}).click();
  await page.locator('#close').click();
  assert.deepEqual(errors,[]);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  console.log('Browser smoke passed',viewport.width);
  await page.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
