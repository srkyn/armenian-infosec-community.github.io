const {chromium, webkit} = require('playwright');
const assert = require('node:assert/strict');
const base = 'http://127.0.0.1:8080';
const links = ['who-we-are','how-we-started','purpose','values','lore'].map((id,i)=>['#post-'+(i+1),'about.html#'+id]);
links.push(['projects.html#project-1','projects.html#ctf'],['projects.html#project-2','projects.html#website'],['events.html#meetup-4','events.html#meetup-4']);
(async()=>{
  let failures=0;
  for(const engine of [chromium,webkit]){
    const browser=await engine.launch();
    console.log(engine.name(), browser.version());
    for(const width of [1440,390,320,768]){
      const page=await browser.newPage({viewport:{width,height:844}, reducedMotion:'reduce'});
      page.setDefaultTimeout(4000);
      page.on('pageerror',e=>{console.log(e.message);failures++});
      for(const root of ['/','/am/']){
        const other=root==='/'?'/am/':'/';
        for(const [start,target] of links){
          try {
            await page.goto(base+root+start,{waitUntil:'commit'});
            for(const [step,prefix] of [root,other,root].entries()){
              await page.waitForURL(base+prefix+target,{waitUntil:'commit'});
              await page.waitForLoadState('load');
              await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
              const result=await page.evaluate(()=>{
                const el=document.getElementById(location.hash.slice(1));
                const heading=el.querySelector('h1,h2,h3')||el;
                const box=heading.getBoundingClientRect();
                return [Math.round(box.top), Math.round(document.querySelector('header').getBoundingClientRect().bottom),innerHeight];
              });
              const [top,header,height]=result;
              if(top<header-1 || top>=height){console.log('OBSCURED',width,prefix+target,result);failures++;}
              const next=prefix===root?other:root;
              assert.equal(await page.locator('.lang').evaluate(a=>a.href),base+next+target);
              if(step===2) break;
              await page.locator('.lang').click();
            }
          }catch(e){console.log('FAIL',width,root+start,page.url(),e.message);failures++}
        }
      }
      console.log(width,'completed 16 routes with round trips, cumulative failures',failures);
      await page.close();
    }
    await browser.close();
  }
  assert.equal(failures,0);
})().catch(e=>{console.error(e);process.exit(1)});
