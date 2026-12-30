import { createRequire } from 'node:module';
import fs from 'node:fs';
process.env.PLAYWRIGHT_BROWSERS_PATH='/home/mb/pw156/browsers';
const require = createRequire('/home/mb/pw156/');
const { chromium } = require('playwright');
const D=process.argv[2]; const BASE=process.argv[3];
fs.mkdirSync(D+'/shots',{recursive:true}); fs.mkdirSync(D+'/cmd',{recursive:true}); fs.mkdirSync(D+'/out',{recursive:true});
const ctx = await chromium.launchPersistentContext(D+'/profile', {viewport:{width:1280,height:800}, headless:true});
const page = ctx.pages()[0] || await ctx.newPage();
const errs=[]; page.on('pageerror', e=>{errs.push(e.message); fs.appendFileSync(D+'/pageerrors.log', e.message+'\n');});
await page.addInitScript(()=>{ const N=Date.now.bind(Date); const o=()=>+(localStorage.getItem('__off')||0); Date.now=()=>N()+o(); const D=Date; window.Date=new Proxy(D,{construct(t,a){return a.length?new t(...a):new t(N()+o())}, apply(t,th,a){return t(...a)}}); window.Date.now=Date.now; });
await page.goto(BASE+'/src/index.html', {waitUntil:'load'}); await page.waitForTimeout(3000);
const fr = (n)=> page.frames().filter(f=>f.url().includes('station-ref'))[n];
const pre = "const root=location.origin+\"/station-ref/prototypes/station/src/\"; const W=window.__st; const S=await import(root+\"state.mjs\"); const G=await import(root+\"game.mjs\");\n";
const K = {companion:[510,26], station:[669,26]};
const frs=()=>page.frames().filter(f=>f.url().includes('station-ref'));
fs.writeFileSync(D+'/daemon.up','1');
while (true) {
  const fs_ = fs.readdirSync(D+'/cmd').filter(f=>f.endsWith('.json')).sort();
  if (!fs_.length) { await new Promise(r=>setTimeout(r,300)); continue; }
  const f = fs_[0]; const p = D+'/cmd/'+f; const raw = fs.readFileSync(p,'utf8'); fs.renameSync(p, D+'/cmd/'+f+'.run');
  let log=[];
  try {
    const steps = JSON.parse(raw);
    for (const s of steps) {
      if (s.quit) { fs.writeFileSync(D+'/out/'+f+'.txt','quit'); await ctx.close(); process.exit(0); }
      if (s.reload) { await page.reload({waitUntil:'load'}); await page.waitForTimeout(3000); }
      if (s.tab) await page.mouse.click(...K[s.tab]);
      if (s.click) await page.mouse.click(s.click[0], s.click[1]);
      if (s.key) await page.keyboard.press(s.key);
      if (s.js) { const src = pre + fs.readFileSync(s.js,'utf8'); const r = await fr(s.f ?? 0).evaluate(`(async()=>{ ${src} })()`); log.push('JS '+JSON.stringify(r)); }
      if (s.off!==undefined) { await page.evaluate((v)=>localStorage.setItem('__off',String(v)), s.off); for (const f of page.frames()) await f.evaluate((v)=>localStorage.setItem('__off',String(v)), s.off).catch(()=>{}); }
      if (s.wait) await page.waitForTimeout(s.wait);
      if (s.shot) { await page.screenshot({path:`${D}/shots/${s.shot}.png`, fullPage:true}); log.push('SHOT '+s.shot); }
      await page.waitForTimeout(s.after ?? 1000);
    }
  } catch(e) { log.push('ERR '+e.message.slice(0,300)); }
  fs.writeFileSync(D+'/out/'+f+'.txt', log.join('\n'));
}
