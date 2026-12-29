// node pack-moves.mjs <directory of original transparent sheets>. ImageMagick 6.
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
const manifest=JSON.parse(readFileSync('docs/move-atlas.json'))
const width=2048,height=2432,tile=64
const out=Buffer.alloc(width*height*4)
const run=(cmd,args,input)=>execFileSync(cmd,args,{input,maxBuffer:64<<20})
for(const [sheet,entry] of manifest.sheets.entries()){
 const path=join(process.argv[2],entry.source)
 const digest=createHash('sha256').update(readFileSync(path)).digest('hex')
 if(entry.sha256&&digest!==entry.sha256)throw Error(path)
 entry.sha256=digest
 const [w,h]=run('identify',['-format','%w %h',path]).toString().split(' ').map(Number)
 const pixels=run('convert',[path,'-depth','8','rgba:-'])
 // Find the clearest gutter near each expected boundary. Measure opacity rather
 // than RGB because hidden pixels in a transparent image can be any colour.
 const alpha=(x,y)=>pixels[(y*w+x)*4+3]
 function cuts(length,cost){
  const edges=[0]
  for(let n=1;n<8;n++){
   let best=Infinity,at=0
   for(let i=Math.round((n-.34)*length/8);i<=(n+.34)*length/8;i++){
    const score=cost(i)+Math.pow(i-length*n/8,2)*.09
    if(score<best){best=score;at=i}
   }
   edges.push(at)
  }
  return [...edges,length]
 }
 const ys=cuts(h,y=>{let s=0;for(let x=0;x<w;x++)s+=alpha(x,y)/255;return s})
 for(let j=0;j<8;j++){
  const top=ys[j],bottom=ys[j+1]
  const xs=cuts(w,x=>{let s=0;for(let y=top;y<bottom;y++)s+=alpha(x,y)/255;return s*5})
  for(let i=0;i<8;i++){
   const left=xs[i],right=xs[i+1],idx=sheet*64+j*8+i
   const tx=idx%32*tile,ty=Math.floor(idx/32)*tile
   let mass=0,xsum=0,ysum=0
   for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
    const a=alpha(x,y)**2;mass+=a;xsum+=x*a;ysum+=y*a
   }
   if(!mass)throw Error('empty '+idx)
   const cx=xsum/mass,cy=ysum/mass
   const scale=Math.min(56/Math.max(w/8,h/8),30/Math.max(right-cx,cx-left,bottom-cy,cy-top))
   const sums=new Float64Array(tile*tile*4)
   for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
     const p=(y*w+x)*4
     const fade=Math.min(1,Math.min(x-left,right-x-1,y-top,bottom-y-1)/6)
     const a=pixels[p+3]*fade
     const q=(Math.floor(32+(y-cy)*scale)*64+Math.floor(32+(x-cx)*scale))*4
     for(let k=0;k<3;k++)sums[q+k]+=pixels[p+k]*a
     sums[q+3]+=a
   }
   for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const q=(y*tile+x)*4,p=((ty+y)*width+tx+x)*4
    if(!sums[q+3])continue
    for(let k=0;k<3;k++)out[p+k]=Math.round(sums[q+k]/sums[q+3])
    out[p+3]=Math.min(255,Math.round(sums[q+3]*scale*scale))
   }
  }
 }
}
run('convert',['-size',width+'x'+height,'-depth','8','rgba:-','-quality','91','apps/web/public/moves.webp'],out)
writeFileSync('docs/move-atlas.json',JSON.stringify(manifest,null,2)+'\n')
