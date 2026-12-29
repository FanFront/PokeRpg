import * as T from 'three'
import { vfxSettings as prefs } from './vfxSettings'

export const STRIDE=16
export const atlasPath='/moves.webp'
export function atlasRow(id:number,level:number){
  return id<18?id*4+(level===6?3:level===5?2:level>=3?1:0):id+54
}

// Pixel units for strokes come from derivatives of the ground-plane distance.
// Draw after tone mapping, in display space. Outlines never pass through bloom.
const vertexShader=`
attribute vec4 aMeta,aSize;
varying vec4 meta,dim;
varying vec2 p;
void main(){
 meta=aMeta; dim=aSize; p=position.xy*2.;
 gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
}`
const fragmentShader=`
uniform sampler2D atlas;
uniform float glow,clock;
varying vec4 meta,dim;
varying vec2 p;
void main(){
 if(meta.x>=0.){
   float i=meta.x;
   vec2 cell=vec2(mod(i,32.),floor(i/32.));
   vec2 uv=(cell+.5+p*vec2(.49,-.49))/vec2(32.,38.);
   vec4 c=texture2D(atlas,uv);
   float halo=max(0.,1.-length(p))*glow;
   c.rgb+=halo*.24+dim.z*.13;
   c.a=max(c.a,halo*.12)*meta.y;
   gl_FragColor=c;
 }else{
   vec2 q=p*dim.xy;
   float r=dim.z;
   float d=length(vec2(max(abs(q.x)-dim.w,0.),q.y))-r;
   float aa=max(.001,fwidth(d));
   float angle=atan(q.y,q.x);
   if(meta.w>0.){
     float a=abs(angle)-meta.w;
     d=max(d,length(q)*sin(min(1.57,a)));
   }
   bool enemy=meta.y>0.;
   bool boss=meta.y>1.;
   float width=enemy?1.05:.62;
   float edge=abs(d)/aa;
   float line=1.-smoothstep(width-.45,width+.45,edge);
   float dark=enemy?1.-smoothstep(width+.35,width+1.05,edge):0.;
   float mask=1.;
   if(meta.z>=0.){
     float dash=dim.w>0.?q.x*1.8:angle*3.1831;
     mask=step(.32,fract(dash));
     float timer=abs(d+r*meta.z)/aa;
     line=max(line*mask,1.-smoothstep(.4,1.3,timer));
     dark*=mask;
   }
   if(boss)line=max(line,(.72+.28*sin(clock*9.))*(1.-smoothstep(.45,1.4,abs(d/aa+4.))));
   float fill=d<0.?(meta.z>=0.?.12:.05):0.;
   vec3 tint=enemy?vec3(1.,.13,.23):vec3(.23,.94,1.);
   gl_FragColor=vec4(mix(vec3(.15,.015,.07),tint,max(line,1.-dark)),max(fill,max(line,dark))*(enemy?1.:.65)*(-meta.x));
 }
}`

const capacity=2048
function batch(scene:T.Scene, order:number, uniforms:T.ShaderMaterialParameters['uniforms']){
 const geo=new T.PlaneGeometry()
 const meta=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
 const size=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
 geo.setAttribute("aMeta",meta);geo.setAttribute("aSize",size)
 const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,depthTest:false,depthWrite:false})
 const mesh=new T.InstancedMesh(geo,mat,capacity)
 mesh.count=0;mesh.renderOrder=order;mesh.frustumCulled=false
 scene.add(mesh)
 const m=new T.Matrix4()
 return {
  add(x:number,z:number,w:number,h:number,a:number,tile:number,opacity:number,time=0,sector=0,r=0,half=0){
   if(mesh.count===capacity||opacity===0)return
   const i=mesh.count++,c=Math.cos(a),s=Math.sin(a)
   m.set(c*w,s*h,0,x, 0,0,1,.07, s*w,-c*h,0,z, 0,0,0,1)
   mesh.setMatrixAt(i,m)
   meta.setXYZW(i,tile,opacity,time,sector)
   size.setXYZW(i,w/2,h/2,r,half)
  },
  start(){mesh.count=0},
  end(){
   mesh.visible=mesh.count>0
   if(mesh.visible)for(const attr of [mesh.instanceMatrix,meta,size]){
     attr.clearUpdateRanges();attr.addUpdateRange(0,mesh.count*attr.itemSize);attr.needsUpdate=true
   }
  },
  dispose(){geo.dispose();mat.dispose();mesh.dispose();scene.remove(mesh)}
 }
}

export function moveRenderer(){
 const scene=new T.Scene()
 const atlas=new T.TextureLoader().load(atlasPath,undefined,undefined,e=>console.error('Move atlas',e))
 atlas.flipY=false;atlas.generateMipmaps=false;atlas.magFilter=atlas.minFilter=T.LinearFilter
 const uniforms={atlas:{value:atlas},clock:{value:0},glow:{value:0}}
 const art=batch(scene,0,uniforms),friendly=batch(scene,1,uniforms),danger=batch(scene,2,uniforms)
 const batches=[art,friendly,danger]
 const impacts:Float32Array[]=[]
 const pool:Float32Array[]=[]
 let load=1/60,focus=0
 const cinematic=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   transparent:true,depthTest:false,depthWrite:false,uniforms:{power:{value:0}},
   vertexShader:'varying vec2 p; void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}',
   fragmentShader:`varying vec2 p;uniform float power;void main(){
    float ring=smoothstep(.18,1.25,length(p));
    float ray=pow(max(0.,cos(atan(p.y,p.x)*74.+sin(atan(p.y,p.x)*17.)*5.)),18.);
    gl_FragColor=vec4(mix(vec3(.03,.02,.14),vec3(1.,.9,.65),ray),power*ring*.38);
   }`
 }))
 cinematic.frustumCulled=false;cinematic.renderOrder=-1;scene.add(cinematic)

 function draw(b:Float32Array,i:number){
   const id=b[i],level=b[i+1],enemy=b[i+2],shape=b[i+4],stage=b[i+5]
   const x=b[i+6],z=b[i+7],u=b[i+8],v=b[i+9],r=Math.max(.025,b[i+10])
   const age=b[i+11],duration=b[i+12],flags=b[i+14]
   const hit=stage===2,line=shape===2,sector=shape===3,shot=shape===0
   const progress=duration>0?Math.min(1,age/duration):0
   const a=sector?u:line?Math.atan2(v-z,u-x):shot?Math.atan2(v,u):0
   const half=line?Math.hypot(u-x,v-z)/2:0
   const cx=line?(x+u)/2:x,cz=line?(z+v)/2:z
   const opacity=(enemy?prefs.enemy:prefs.ally)*(hit?Math.min(1,(1-progress)*3):1)
   const frame=hit?5+Math.min(2,Math.floor(progress*3)):stage===0?Math.min(1,Math.floor(progress*2)):shot&&age<.08?Math.floor(age*25):2+[0,1,2,1][Math.floor(age*12)%4]
   const tile=atlasRow(id,level)*8+frame
   const diameter=shot?2.7*r:Math.min(5,Math.max(.8,r*1.95))
   const evolved=id<18&&level===6
   const spin=([5,14,17].includes(id)?age*(evolved?6:3):0)
   const sx=sector?x+Math.cos(a)*r*.55:cx,sz=sector?z+Math.sin(a)*r*.55:cz
   const w=line?Math.max(.5,half*2):diameter,h=line?Math.max(.6,2.6*r):diameter
   if(id>=18&&id<66&&id%3===2&&prefs.ultimate) focus=Math.max(focus,hit?1-progress:stage===0?progress:.35)
   if(shot&&stage===1&&prefs.trails>0&&(!prefs.adaptive||load<.03||b[i+15]%2===0)){
     const d=diameter*(level>=2?.55:.36)
     art.add(x-Math.cos(a)*d,z-Math.sin(a)*d,w*.82,h*.68,a,tile,opacity*.33*prefs.trails)
   }
   if(level===2||level===4||evolved){
     const phase=age*(level===2?5:9)
     const offset=level===2?.29:.38
     art.add(sx+w*offset*Math.cos(phase),sz+h*offset*Math.sin(phase),w*.44,h*.44,a+phase,tile,opacity*.68)
   }
   art.add(sx,sz,w,h,a+spin,tile,opacity,0,0,level>=5?1:0)
   // Impact fragments are part of the artwork. This extra layer is optional,
   // short-lived and carries no outline or collision.
   if(hit&&prefs.particles>0&&progress>.12){
     const count=Math.ceil(prefs.particles*4*(prefs.adaptive&&load>.03?.5:1))
     for(let n=0;n<count;n++){
       const theta=n*2.4+id
       const dist=diameter*progress*.58
       const lift=b[i+3]===0?age*1.5:0
       art.add(sx+Math.cos(theta)*dist,sz+Math.sin(theta)*dist-lift,diameter*.32,diameter*.32,theta+age*4,tile-frame+7,opacity*.72)
     }
   }
   if(hit&&progress>.35)return
   const outline=enemy?danger:friendly
   outline.add(cx,cz,2*(half+r+.19),2*(r+.19),a,hit?-Math.max(.01,1-progress*2):-1,enemy?(flags&6?2:1):-1,stage===0?progress:-1,sector?v:0,r,half)
 }

 return {
  update(rows:Float32Array,dt:number,preview=false,previewTime=0){
   load+=(dt-load)*.06
   focus=preview||!prefs.ultimate?0:Math.max(0,focus-dt*3)
   uniforms.clock.value=preview?previewTime:uniforms.clock.value+dt;uniforms.glow.value=prefs.bloom
   for(const b of batches)b.start()
   for(let i=0;i<rows.length;i+=STRIDE){
    if(rows[i+5]!==2||preview){draw(rows,i);continue}
    if(impacts.length>=384)continue
    const copy=pool.pop()??new Float32Array(STRIDE)
    copy.set(rows.subarray(i,i+STRIDE));impacts.push(copy)
   }
   let n=0
   for(const row of impacts){
     draw(row,0);row[11]+=dt
     if(row[11]<row[12])impacts[n++]=row
     else pool.push(row)
   }
   impacts.length=n
   cinematic.visible=focus>0;cinematic.material.uniforms.power.value=focus
   for(const b of batches)b.end()
   return focus
  },
  render(renderer:T.WebGLRenderer,cam:T.Camera){
   const clear=renderer.autoClear;renderer.autoClear=false
   renderer.render(scene,cam);renderer.autoClear=clear
  },
  reset(){pool.push(...impacts);impacts.length=0;focus=0},
  dispose(){for(const b of batches)b.dispose();atlas.dispose();cinematic.geometry.dispose();cinematic.material.dispose()}
 }
}
