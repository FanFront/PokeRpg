import * as T from 'three'
import { preview_moves } from './pkg/game_wasm'
import { moveRenderer, STRIDE } from './moveRenderer'
import type {PreviewMove} from './moveCatalog'
import {vfxSettings} from './vfxSettings'

// The sampler owns a fresh simulation. Index the immutable result once so scrubbing
// backwards never replays game commands or changes the live RNG.
function sample(move:PreviewMove){
 const data=preview_moves(move.id,move.level,move.flags)
 const frames=Array.from({length:91},()=>[] as number[])
 for(let i=0;i<data.length;i+=STRIDE+1){
   const f=Math.round(data[i]*30)
   const row=data.slice(i+1,i+1+STRIDE)
   const hit=row[5]===2
   const length=hit?Math.ceil(row[12]*30):1
   for(let j=0;j<length&&f+j<=90;j++){
     if(hit)row[11]=j/30
     frames[f+j]?.push(...row)
   }
 }
 return frames
}
export function createPreview(canvas:HTMLCanvasElement){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
 const camera=new T.OrthographicCamera(-6,6,3,-3,.01,80)
 camera.position.set(0,12,8);camera.lookAt(0,0,0)
 const field=new T.Scene()
 const grid=new T.GridHelper(24,24,0x467d82,0x254050)
 grid.material.transparent=true;grid.material.opacity=.48;field.add(grid)
 const marker=new T.RingGeometry(.29,.36,16)
 const targets=[-2,2].map(x=>{
  const m=new T.Mesh(marker,new T.MeshBasicMaterial({color:x<0?0x7debea:0xffd886}))
  m.rotation.x=-Math.PI/2;m.position.set(x,.01,0);field.add(m);return m
 })
 const director=moveRenderer()
 const cache=new Map<string,number[][]>()
 let last=0
 return {
  render(moves:readonly PreviewMove[],time:number){
   const rows:number[]=[]
   for(const [index,m] of moves.entries()){
    const key=[m.id,m.level,m.flags].join('/')
    let frames=cache.get(key)
    if(!frames){
     if(cache.size>=16)cache.delete(cache.keys().next().value!)
     frames=sample(m);cache.set(key,frames)
    }
    const frame=frames[Math.min(90,Math.max(0,Math.round(time*30)))]
    const offset=rows.length;rows.push(...frame)
    for(let i=offset;i<rows.length;i+=STRIDE){
      rows[i+2]=+m.enemy
      if(index===1&&moves.length===2&&m.id===moves[0].id&&moves[0].enemy!==m.enemy){
        rows[i+6]*=-1
        if(rows[i+4]===3)rows[i+8]=Math.PI-rows[i+8]
        else rows[i+8]*=-1
      }
      const dz=(index-(moves.length-1)/2)*.48
      rows[i+7]+=dz
      if(rows[i+4]===2)rows[i+9]+=dz
    }
   }
   const power=director.update(new Float32Array(rows),Math.max(0,time-last),true,time)
   last=time
   camera.zoom=1+power*.05;camera.updateProjectionMatrix()
   camera.position.x=vfxSettings.shake*Math.sin(time*81)*Math.max(0,.12-Math.abs(time-2))
   renderer.render(field,camera);director.render(renderer,camera)
  },
  dispose(){
   cache.clear();director.dispose();marker.dispose()
   for(const t of targets)t.material.dispose()
   grid.dispose();renderer.dispose();renderer.forceContextLoss()
  }
 }
}
