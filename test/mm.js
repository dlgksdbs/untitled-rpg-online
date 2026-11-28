process.env.LD_LIBRARY_PATH='/workspace/.cache/chromelibs/root/usr/lib/x86_64-linux-gnu:'+(process.env.LD_LIBRARY_PATH||'');
const puppeteer=require('/workspace/.cache/uitest/node_modules/puppeteer');
const mod=require('../server.js'); const srv=(mod.server||mod).listen(3116);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const b=await puppeteer.launch({headless:true,executablePath:'/workspace/.cache/puppeteer/chrome-headless-shell/linux-148.0.7778.97/chrome-headless-shell-linux64/chrome-headless-shell',args:['--no-sandbox','--disable-dev-shm-usage','--single-process','--no-zygote','--disable-gpu','--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-proxy-server','--mute-audio']});
 const p=await b.newPage(); await p.setViewport({width:390,height:844,deviceScaleFactor:1});
 p.on('pageerror',e=>console.log('ERR',e.message));
 await p.goto('http://127.0.0.1:3116/',{waitUntil:'domcontentloaded'});
 await p.waitForFunction('window.__ready===true',{timeout:40000});
 await p.click('#startBtn'); await sleep(1000);
 console.log(await p.evaluate(()=>{
   const cv=document.getElementById('minimap'); const ctx=cv.getContext('2d');
   let err=null; try{ window.__ui.drawMinimap(); }catch(e){ err=String(e); }
   const d=ctx.getImageData(0,0,cv.width,cv.height).data;
   let non=0; for(let i=3;i<d.length;i+=4) if(d[i]>0) non++;
   return {w:cv.width,h:cv.height,nonTransparent:non, err, timer: !!window.__ui._mmTimer, radius: window.__game.zoneRadius, cssW: cv.clientWidth};
 }));
 await p.screenshot({path:'/workspace/tmp/mm.png'});
 await b.close(); srv.close();
})();
