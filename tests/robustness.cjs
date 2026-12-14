// Run from the project root. Set EXTENSION_DIR to test an extracted release.
const {chromium} = require('playwright-core');
const assert = require('node:assert/strict');
const {createServer} = require('node:http');
const {createHash} = require('node:crypto');
const path = require('node:path');
const {once} = require('node:events');

const extension = path.resolve(process.env.EXTENSION_DIR || '.');
const id = createHash('sha256').update(extension, process.platform === 'win32' ? 'utf16le' : 'utf8')
  .digest('hex').slice(0,32).replace(/./g, x => String.fromCharCode(97+parseInt(x,16)));
const fixtures = {
  basic: '<p id="card">Reading list</p>',
  footer: '<header id="masthead"><a href="#foot"><span>Train menu</span></a></header><main>Book tickets</main><footer id="foot">Help and support</footer>',
  transition: '<p id="card">Transitioned text</p>',
  native: '<main id="app"><h1>Letters</h1><p>Indigo night</p><p>Already dark</p></main>',
  long: '<p class="row">Article</p>'.repeat(3000),
  nested: '<main class="feed">' + '<p class="row">Update</p>'.repeat(300) + '</main>',
  isolated: '<p id="card">Team</p><p style="color:#111!important;-webkit-text-fill-color:#111!important;background:white" id="locked">Pinned ink</p>',
  blocked: '<button style="color:#111!important;-webkit-text-fill-color:#111!important;background:transparent!important;border:2px solid #666!important">Pinned button</button>',
  generated: '<ul><li id="marked">List item</li></ul><p id="before"></p>',
  opacity: '<p id="faded">Text at 99% opacity</p>',
  interaction: '<a id="hover" href="#target">Interactive link</a><button id="boundary">Go!</button>',
  boundary: '<button style="color:#fff!important;-webkit-text-fill-color:#fff!important;background:#555!important;border:2px solid #222!important">Go!</button>',
  hidden: '<p id="late" data-ready="false">Content revealed by an attribute</p>',
  cssom: '<p id="target">Stylesheet rule target</p>',
  animated: '<p id="animated">Text revealed by animation</p>',
  modern: '<p id="modern">CSS Color 4 text</p>',
  placeholder: '<input id="placeholder" placeholder="Search here">',
  pseudoGradient: '<p id="overlay">Gradient overlay content</p>',
  unmeasurable: '<p>Photo caption</p><canvas></canvas>',
};
const css = `
  body { margin:0; color:#111; background:white; }
  p { margin:0; }
  #masthead { position:sticky; top:0; background:#fff; padding:20px; }
  #masthead a span { color:#111!important; }
  .footer main { height:1200px; }
  #foot { height:700px; background:#262046; color:white; padding:20px; }
  #marked::marker, #before::before { color:#111; }
  #before::before { content:"Generated "; }
  #faded { opacity:.99; }
  #hover:hover, #hover:focus { background:white; color:#111; }
  #late[data-ready="false"] { color:#111; background:white; }
  @keyframes reveal { from { opacity:0; } to { opacity:1; } }
  #animated { color:#111; animation:reveal 350ms 80ms forwards; }
  .row { height:40px; background:white; color:black; }
  .feed { height:320px; overflow:auto; }
  .transition body, .transition p { transition:color 12s, background-color 12s; }
  .highlight { background:#fefefe; color:#141414; }
  #app { background:#10131f; color:#eeeeee; min-height:1400px; overflow:auto; }
  #modern { color:oklch(20% 0 0); }
  #placeholder::placeholder { color:#111!important; }
  #overlay::before { content:""; position:absolute; inset:0; background:linear-gradient(transparent,white); }
  html.unmeasurable, .unmeasurable body { background:linear-gradient(white,silver); }
`;
const server = createServer((req,res) => {
  const key = req.url.slice(1);
  if (key === 'styles.css') return res.writeHead(200,{'Content-Type':'text/css'}).end(css);
  if (!Object.hasOwn(fixtures,key)) return res.writeHead(204).end();
  if (key === 'basic') res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'self'");
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.end(`<!doctype html><html class="${key}"><head><link rel="stylesheet" href="/styles.css"></head><body>${fixtures[key]}</body></html>`);
});

async function run() {
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const port = server.address().port;
  const context = await chromium.launchPersistentContext('', {
    executablePath: process.env.CHROMIUM, headless:true, viewport:{width:1024,height:600},
    args:['--disable-extensions-except='+extension,'--load-extension='+extension,
      '--host-resolver-rules=MAP darksafe.test 127.0.0.1','--no-proxy-server'],
  });
  try {
    const page = await context.newPage();
    const popup = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', msg => { if(msg.type()==='error') errors.push(msg.text()); });
    await popup.goto('chrome-extension://'+id+'/popup/popup.html');
    await page.bringToFront();
    const storage = obj => popup.evaluate(values => chrome.storage.local.set(values), obj);
    const state = () => popup.evaluate(async () => {
      const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
      return chrome.tabs.sendMessage(tab.id,{action:'state'});
    });
    async function open(name,host='127.0.0.1') {
      await page.goto('http://'+host+':'+port+'/'+name);
      await page.waitForTimeout(450);
      return state();
    }
    const wait = (fn, arg) => page.waitForFunction(fn,arg,{timeout:3000});
    const dark = () => wait(() => getComputedStyle(document.body).backgroundColor !== 'rgb(255, 255, 255)');
    const light = () => wait(() => getComputedStyle(document.body).backgroundColor === 'rgb(255, 255, 255)');
    const cases = {
      async 'strict content security policy'() {
        const s = await open('basic');
        assert.equal(s.status,'Dark Mode Active');
        await dark();
        assert.notEqual(await page.locator('p').evaluate(e=>getComputedStyle(e).color),'rgb(17, 17, 17)');
      },
      async 'restoration, storage and dynamic classes'() {
        await open('basic');
        await dark();
        await page.locator('p').evaluate(e=>e.classList.add('highlight'));
        await wait(()=>getComputedStyle(document.querySelector('p')).backgroundColor.startsWith('rgb(')
          && parseInt(getComputedStyle(document.querySelector('p')).backgroundColor.slice(4))<128);
        await storage({enabled:false});
        await light();
        assert.equal(await page.locator('p').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(254, 254, 254)');
        assert.equal(await page.evaluate(()=>Array.from(document.querySelectorAll('*')).some(e=>
          e.getAttributeNames().some(a=>a.startsWith('data-ds-')))),false);
        await page.reload();
        await light();
        await storage({enabled:true});
        await dark();
        await storage({'site:127.0.0.1':{enabled:false}});
        await light();
        await popup.evaluate(()=>chrome.storage.local.remove('site:127.0.0.1'));
        await dark();
      },
      async 'sticky navigation stays readable above a dark footer'() {
        await open('footer');
        const ink=()=>page.locator('#masthead span').evaluate(e=>getComputedStyle(e).color);
        assert.notEqual(await ink(),'rgb(17, 17, 17)');
        await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
        await page.waitForTimeout(650);
        assert.notEqual((await state()).status,'Native Dark Mode Detected');
        await dark();
        assert.notEqual(await ink(),'rgb(17, 17, 17)');
      },
      async 'native dark app on white body'() {
        const s = await open('native');
        assert.equal(s.status,'Native Dark Mode Detected');
        assert.equal(await page.locator('main').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(16, 19, 31)');
        await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
        await page.waitForTimeout(300);
        assert.equal((await state()).status,'Native Dark Mode Detected');
        await light();
      },
      async 'transitioning colours measured and restored immediately'() {
        await storage({enabled:false});
        await open('transition');
        await light();
        await storage({enabled:true});
        await page.waitForTimeout(450);
        const paint = () => page.evaluate(()=>({
          bg:getComputedStyle(document.body).backgroundColor,
          ink:getComputedStyle(document.querySelector('p')).color,
          transitions:document.getAnimations().filter(a=>a instanceof CSSTransition).length,
        }));
        const themed = await paint();
        assert.equal(themed.transitions,0,'Theming should not trigger colour transitions');
        assert.notEqual(themed.bg,'rgb(255, 255, 255)');
        assert.notEqual(themed.ink,'rgb(17, 17, 17)');
        assert.equal((await state()).status,'Dark Mode Active');
        await storage({enabled:false});
        await page.waitForTimeout(350);
        assert.deepEqual(await paint(),{bg:'rgb(255, 255, 255)',ink:'rgb(17, 17, 17)',transitions:0});
      },
      async 'all visible rows after a long scroll'() {
        await open('long');
        await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
        await page.waitForTimeout(650);
        const missed = await page.evaluate(()=>Array.from(document.querySelectorAll('.row')).slice(-12)
          .filter(e=>getComputedStyle(e).backgroundColor==='rgb(255, 255, 255)' || getComputedStyle(e).color==='rgb(0, 0, 0)').length);
        assert.equal(missed,0,'Unconverted rows among the last 12 visible');
      },
      async 'scroll inside a nested feed'() {
        await open('nested');
        await page.locator('main').evaluate(e=>e.scrollTop=e.scrollHeight);
        await page.waitForTimeout(650);
        const last = await page.locator('.row').last().evaluate(e=>getComputedStyle(e).backgroundColor);
        assert.notEqual(last,'rgb(255, 255, 255)');
      },
      async 'component isolation retains readable original paint'() {
        const s = await open('isolated');
        assert.equal(s.status,'Partially Protected');
        assert.ok(s.excluded>=1);
        assert.equal(s.left,0);
        await dark();
        assert.equal(await page.locator('#locked').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)');
      },
      async 'generated content and list markers remain readable'() {
        const s = await open('generated');
        assert.ok(s.evaluated>=3);
        assert.notEqual(await page.locator('#marked').evaluate(e=>
          getComputedStyle(e,'::marker').color),'rgb(17, 17, 17)');
        assert.notEqual(await page.locator('#before').evaluate(e=>
          getComputedStyle(e,'::before').color),'rgb(17, 17, 17)');
        assert.equal(s.left,0);
      },
      async 'partially transparent text is measured'() {
        const s = await open('opacity');
        assert.ok(s.evaluated>=1);
        assert.notEqual(await page.locator('#faded').evaluate(e=>getComputedStyle(e).color),'rgb(17, 17, 17)');
      },
      async 'hover and focus state changes are rechecked'() {
        await open('interaction');
        await page.locator('#hover').hover();
        await page.waitForTimeout(300);
        assert.ok(await page.locator('#hover').evaluate(e=>
          parseFloat(getComputedStyle(e).color.match(/\d+/)[0])>100));
        await page.locator('#hover').focus();
        await page.waitForTimeout(300);
        const color=await page.locator('#hover').evaluate(e=>getComputedStyle(e).color);
        assert.notEqual(color,'rgb(17, 17, 17)');
      },
      async 'custom attribute changes trigger a fresh analysis'() {
        await open('hidden');
        await page.locator('#late').evaluate(e=>e.setAttribute('data-ready','true'));
        await page.waitForTimeout(300);
        assert.notEqual(await page.locator('#late').evaluate(e=>getComputedStyle(e).color),'rgb(17, 17, 17)');
      },
      async 'CSSOM important rules cannot override DarkSafe paint'() {
        await open('cssom');
        await page.locator('#target').evaluate(e=>{
          const sheet=document.createElement('style');
          document.head.append(sheet);
          sheet.sheet.insertRule('#target{color:#111!important;background:#222!important}');
        });
        await page.waitForTimeout(250);
        assert.notEqual(await page.locator('#target').evaluate(e=>getComputedStyle(e).color),'rgb(17, 17, 17)');
      },
      async 'animated content is scanned after becoming visible'() {
        await open('animated');
        await page.waitForTimeout(300);
        assert.ok((await state()).evaluated>=1);
        assert.notEqual(await page.locator('#animated').evaluate(e=>getComputedStyle(e).color),'rgb(17, 17, 17)');
      },
      async 'modern CSS color syntax is measured and transformed'() {
        const s=await open('modern');
        assert.ok(s.evaluated>=1);
        assert.notEqual(await page.locator('#modern').evaluate(e=>getComputedStyle(e).color),'oklch(20% 0 0)');
      },
      async 'placeholder text is repaired and observed'() {
        const s=await open('placeholder');
        assert.ok(s.evaluated>=1);
        assert.notEqual(await page.locator('#placeholder').evaluate(e=>
          getComputedStyle(e,'::placeholder').color),'rgb(17, 17, 17)');
      },
      async 'pseudo-element gradients are reported as unsupported'() {
        const s=await open('pseudoGradient');
        assert.ok(s.unsupported>=1);
        assert.equal(s.status,'Partially Protected');
      },
      async 'unsupported page has no invented score'() {
        const s = await open('unmeasurable');
        assert.ok(s.unsupported>=2);
        assert.equal(s.evaluated,0);
        assert.equal(s.current,null);
        assert.notEqual(s.status,'Dark Mode Active');
      },
      async 'forgetting a rollback rechecks an open page'() {
        const s = await open('blocked');
        assert.equal(s.status,'Automatically Reverted');
        await light();
        await open('basic');
        assert.equal((await state()).status,'Dark Mode Active');
        await open('blocked');
        assert.equal((await state()).remembered,true);
        await page.locator('button').evaluate(e=>e.removeAttribute('style'));
        await popup.evaluate(()=>chrome.storage.local.remove('site:127.0.0.1'));
        await dark();
        assert.notEqual((await state()).status,'Automatically Reverted');
      },
      async 'rollback message identifies a failing interactive boundary'() {
        const s = await open('boundary');
        assert.equal(s.status,'Automatically Reverted');
        assert.match(s.message,/boundary/i);
      },
      async 'plain HTTP on a non-localhost hostname'() {
        const s = await open('basic','darksafe.test');
        assert.equal(await page.evaluate(()=>isSecureContext),false);
        assert.equal(s.status,'Dark Mode Active');
        await dark();
      },
    };
    for (const [name,test] of Object.entries(cases)) {
      errors.length=0;
      try {
        await popup.evaluate(()=>chrome.storage.local.clear());
        await test();
        assert.deepEqual(errors,[]);
        console.log('PASS',name);
      } catch(err) {
        console.error('FAIL',name,err.message,...errors);
        process.exitCode=1;
      }
    }
  } finally {
    await context.close();
  }
}
run().catch(err=>{console.error(err);process.exitCode=1;}).finally(()=>server.close());
