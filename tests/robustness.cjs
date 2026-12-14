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
  unmeasurable: '<p>Photo caption</p><canvas></canvas>',
};
const css = `
  body { margin:0; color:#111; background:white; }
  p { margin:0; }
  #masthead { position:sticky; top:0; background:#fff; padding:20px; }
  #masthead a span { color:#111!important; }
  .footer main { height:1200px; }
  #foot { height:700px; background:#262046; color:white; padding:20px; }
  .row { height:40px; background:white; color:black; }
  .feed { height:320px; overflow:auto; }
  .transition body, .transition p { transition:color 12s, background-color 12s; }
  .highlight { background:#fefefe; color:#141414; }
  #app { background:#10131f; color:#eeeeee; min-height:100vh; overflow:auto; }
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
        await page.locator('button').evaluate(e=>e.removeAttribute('style'));
        await popup.evaluate(()=>chrome.storage.local.remove('site:127.0.0.1'));
        await dark();
        assert.notEqual((await state()).status,'Automatically Reverted');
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
