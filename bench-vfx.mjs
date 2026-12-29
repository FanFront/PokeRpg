import {chromium} from "playwright-core";
const browser=await chromium.launch({executablePath:process.env.CHROME||"/usr/bin/chromium",args:["--enable-unsafe-swiftshader","--no-sandbox"]})
const base=process.argv[2]==="base";
try{
for(const adaptive of base?[true]:[false,true]){
const page=await browser.newPage({viewport:{width:720,height:405}})
page.on("pageerror",e=>console.error(e))
page.on("console",m=>{if(m.type()==="error")console.error(m.text())})
await page.route("**/bench.html",r=>r.fulfill({contentType:"text/html",body:'<style>body{margin:0}</style><canvas></canvas>'}))
await page.goto("http://127.0.0.1:"+(base?3200:3000)+"/bench.html")
await page.evaluate(async({adaptive,base})=>{
let seed=581
Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
if(!base)(await import("/src/vfxSettings.ts")).vfxSettings.adaptive=adaptive
const {world}=await import("/src/world.ts")
window.scenario=(k)=>{
const player=[30,30,0,0,720,2,0,...Array(24).fill(0)],bullets=[],hazards=[],moves=[],enemies=[]
for(let j=0;j<20;j++)enemies.push(j,j%6,25+j%9,25+j%11,1,k===3&&j===0?2:0,0,0,0,0,0,0,0,0,0)
for(let i=0;i<[12,72,230,160][k];i++){
let enemy=i>=(k===0?6:k===2?12:60),a=i*2.4,d=1+(i%40)/5,x=30+Math.cos(a)*d,y=30+Math.sin(a)*d,v=Math.cos(a)*4,w=Math.sin(a)*4,r=.22
bullets.push(+enemy,0,i%8,x,y,v,w,r,.3)
moves.push(enemy?88:[0,5,6,10,14,2][i%6],6,+enemy,i%8,0,1,x,y,v,w,r,.3,2,1,0,i)
}
if(k===3)for(let i=0;i<4;i++){
hazards.push(2,4,27+i*2,30,2,.5,2)
moves.push(93,1,1,4,1,0,27+i*2,30,0,0,2,.5,1,1,2,400+i)
}
window.data=Object.fromEntries(Object.entries({player,bullets,hazards,moves,enemies,drops:[],fx:[]}).map(([k,v])=>[k,new Float32Array(v)]))
window.samples=[]
}
scenario(0)
window.view=world(document.querySelector("canvas"),()=>{window.samples.push(performance.now());return window.data},()=>{})
view.quality(0)
},{adaptive,base})
for(let k=0;k<4;k++){
await page.evaluate(k=>scenario(k),k)
await page.waitForFunction(()=>samples.length>=10,null,{timeout:90000})
await page.evaluate(()=>window.samples=[])
await page.waitForTimeout(5000)
console.log(JSON.stringify(await page.evaluate(({k,adaptive})=>{
const ms=samples.slice(1).map((v,i)=>v-samples[i]).sort((a,b)=>a-b)
return {k,adaptive,n:ms.length,fps:+(ms.length*1000/(samples.at(-1)-samples[0])).toFixed(2),p95:ms[Math.ceil(.95*ms.length)-1],stats:view.stats()}
},{k,adaptive})))
await page.screenshot({path:'/tmp/'+(base?'base':adaptive?'auto':'fixed')+k+'.png'})
}
await page.close()
}
}finally{await browser.close()}
