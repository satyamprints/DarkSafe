const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('fs'),http=require('http'),path=require('path');
const root=path.resolve(process.env.EXTENSION_DIR||'.');
const server=http.createServer((req,res)=>{
 const name=req.url.split('?')[0];
 if(name==='/ridge.svg') res.setHeader('Content-Type','image/svg+xml');
 else if(name!=='/') return res.writeHead(404).end();
 res.end(fs.readFileSync('demo/'+(name==='/'?'index.html':'ridge.svg')));
});
server.listen(0,'127.0.0.1',async()=>{
 let context;
 try{
 context=await chromium.launchPersistentContext('',{executablePath:process.env.CHROMIUM,
   headless:true,args:['--disable-extensions-except='+root,'--load-extension='+root]});
 const page=await context.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error') console.log(m.text())});
 const base='http://127.0.0.1:'+server.address().port+'/?';
 const id=require('crypto').createHash('sha256').update(Buffer.from(root,process.platform==='win32'?'utf16le':'utf8')).digest('hex').slice(0,32).replace(/./g,x=>String.fromCharCode(97+parseInt(x,16)));
 const popup=await context.newPage();
 await popup.goto('chrome-extension://'+id+'/popup/popup.html');
 await page.bringToFront();
 async function state(action='state',value){
   await page.waitForTimeout(350);
   const s=await popup.evaluate(async({action,value})=>{
     const tabs=await chrome.tabs.query({active:true,currentWindow:true});
     return chrome.tabs.sendMessage(tabs[0].id,{action,value});
   },{action,value});
   console.log(s.status,s.detected,s.repaired,s.left,s.message||'');
   return s;
 }
 for(const [scenario,status] of Object.entries({a:'Partially Protected',b:'Partially Protected',c:'Automatically Reverted'})){
   await page.goto(base+scenario);
   const s=await state();
   assert.equal(s.status,status);
   await popup.reload();
   await popup.waitForFunction(expected=>document.querySelector('#status').textContent===expected,status,{timeout:2500});
   assert.equal(await popup.locator('#current').textContent(),String(s.current));
   assert.equal(await popup.locator('#metrics strong').nth(2).textContent(),String(s.detected));
   if(scenario==='a'){
     assert.equal(await page.locator('img').evaluate(e=>getComputedStyle(e).filter),'none');
     await page.click('button');
     await page.waitForTimeout(500);
     assert.notEqual(await page.locator('#news p').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)');
     await state('site',false);
     assert.equal(await page.locator('body').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(241, 244, 246)');
     await page.reload();
     assert.equal((await state()).status,'Disabled');
     await state('retry');
   }
   if(scenario==='b') assert.ok(s.repaired>=3);
   if(scenario==='c'){
     await page.reload();
     assert.ok((await state()).remembered);
     await page.goto(base+'a');
     assert.equal((await state('retry')).status,'Partially Protected');
     await page.evaluate(()=>{document.body.style.cssText='background:#121212;color:white';document.querySelectorAll('article,aside').forEach(e=>e.style.background='#121212')});
     assert.equal((await state()).status,'Native Dark Mode Detected');
   }
 }
 const ds=require('vm').runInNewContext(fs.readFileSync(path.join(root,'engine/validator.js'),'utf8')+';DS');
 assert.equal(ds.ratio([0,0,0],[255,255,255]),21);
 assert.equal(ds.ratio([10,10,10],[10,10,10]),1);
 assert.deepEqual(errors,[]);
 console.log('PASS');
 }catch(e){console.error(e);process.exitCode=1}
 finally{await context?.close();server.close()}
});
