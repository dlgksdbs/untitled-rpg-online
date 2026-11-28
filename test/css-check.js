process.env.LD_LIBRARY_PATH='/workspace/.cache/chromelibs/root/usr/lib/x86_64-linux-gnu:'+(process.env.LD_LIBRARY_PATH||'');
const puppeteer=require('/workspace/.cache/uitest/node_modules/puppeteer');
const mod=require('../server.js'); const srv=(mod.server||mod).listen(3117);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const b=await puppeteer.launch({headless:true,executablePath:'/workspace/.cache/puppeteer/chrome-headless-shell/linux-148.0.7778.97/chrome-headless-shell-linux64/chrome-headless-shell',args:['--no-sandbox','--disable-dev-shm-usage','--single-process','--no-zygote','--disable-gpu','--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-proxy-server','--mute-audio']});
 const p=await b.newPage(); await p.setViewport({width:390,height:844});
 await p.goto('http://127.0.0.1:3117/',{waitUntil:'domcontentloaded'});
 await p.waitForFunction('window.__ready===true',{timeout:40000});
 await p.click('#startBtn'); await sleep(800);
 await p.evaluate(()=>{ window.__api.grant({iron:5},100); document.getElementById('btnMarket').click(); });
 await sleep(600);
 console.log(await p.evaluate(()=>{
   const h=document.querySelector('.marketHead');
   const inp=document.querySelector('.priceIn');
   return {head:!!h, display:h?getComputedStyle(h).display:null, flexWrap:h?getComputedStyle(h).flexWrap:null,
     inputBg: inp?getComputedStyle(inp).backgroundColor:null, sheets:[...document.styleSheets].map(s=>s.href)};
 }));
 await p.screenshot({path:'/workspace/tmp/css-check-'+Date.now()+'.png'});
 await b.close(); srv.close();
})();
