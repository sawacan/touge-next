import * as pc from 'playcanvas';
import './style.css';
import {seatPose} from './seat';
import {race,controls} from './ta';
document.addEventListener('contextmenu',e=>e.preventDefault());document.addEventListener('selectstart',e=>e.preventDefault());document.addEventListener('dragstart',e=>e.preventDefault());document.addEventListener('selectionchange',()=>{const s=window.getSelection();if(s&&!s.isCollapsed)s.removeAllRanges();});
const root=document.querySelector<HTMLDivElement>('#app')!;
const canvas=document.createElement('canvas'); canvas.setAttribute('aria-label','3D garage view'); root.prepend(canvas);
const errorBox=document.querySelector<HTMLOutputElement>('#error')!;
function fail(error:unknown){errorBox.style.display='block';errorBox.textContent='3D表示エラー: '+String(error);}
const VERSION='0.0.31';
function newer(a:string,b:string){const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){const d=(x[i]||0)-(y[i]||0);if(d)return d>0;}return false;}
let checking=false;
async function checkUpdate(force=false){if(checking||new URLSearchParams(location.search).has('ta')||new URLSearchParams(location.search).has('physics'))return;checking=true;try{const res=await fetch('/touge-next/version.json?t='+Date.now(),{cache:'no-store'});if(!res.ok)throw new Error('version check');const data=await res.json();if(typeof data.version==='string'&&newer(data.version,VERSION)){if('caches' in window){for(const key of await caches.keys())if(key.startsWith('touge-next'))await caches.delete(key);}const u=new URL(location.href);u.searchParams.set('v',data.version);u.searchParams.set('_',String(Date.now()));location.replace(u.toString());}}catch(e){if(force)alert('更新確認に失敗しました');}finally{checking=false;}}
window.addEventListener('pageshow',()=>{void checkUpdate();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void checkUpdate();});
async function start(){
  const physicsTest=new URLSearchParams(location.search).has('physics');
  const raceName=new URLSearchParams(location.search).get('ta');
  if(physicsTest||raceName){
    const base='https://developer.playcanvas.com/assets/modules/ammo/';
    await new Promise<void>((resolve,reject)=>{
      const timer=window.setTimeout(()=>reject(new Error('Ammo load timeout')),20000);
      pc.WasmModule.setConfig('Ammo',{glueUrl:base+'ammo.wasm.js',wasmUrl:base+'ammo.wasm.wasm',fallbackUrl:base+'ammo.js',errorHandler:()=>{clearTimeout(timer);reject(new Error('Ammo load failed'));}});
      pc.WasmModule.getInstance('Ammo',()=>{clearTimeout(timer);resolve();});
    });
  }
  const app=new pc.Application(canvas,{graphicsDeviceOptions:{antialias:true,powerPreference:'high-performance'}});
  app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);app.setCanvasResolution(pc.RESOLUTION_AUTO);
  app.graphicsDevice.maxPixelRatio=Math.min(window.devicePixelRatio||1,2);
  app.start();
  app.scene.ambientLight=new pc.Color(.39,.43,.52);
  app.scene.exposure=1.3;if(localStorage.getItem('next-fx')!=='off'){app.scene.fog.type=pc.FOG_EXP2;app.scene.fog.color=new pc.Color(.075,.09,.13);app.scene.fog.density=.0025;}
  const camera=new pc.Entity('garage-camera');
  camera.addComponent('camera',{clearColor:new pc.Color(.018,.025,.043),fov:51,nearClip:.1,farClip:130});app.root.addChild(camera);if(localStorage.getItem('next-fx')!=='off')camera.camera!.toneMapping=pc.TONEMAP_ACES;
  const sun=new pc.Entity('key-light');sun.addComponent('light',{type:'directional',intensity:2,castShadows:true,shadowResolution:2048,shadowBias:.2,normalOffsetBias:.05,shadowDistance:18,color:new pc.Color(.94,.95,1)});sun.setEulerAngles(50,30,0);app.root.addChild(sun);
  const fill=new pc.Entity('fill-light');fill.addComponent('light',{type:'omni',intensity:.85,range:10,color:new pc.Color(1,.4,.19)});fill.setPosition(-3,3,1);app.root.addChild(fill);
  function mat(rgb:[number,number,number],metal=.3,gloss=.7){const m=new pc.StandardMaterial();m.diffuse=new pc.Color(...rgb);m.useMetalness=true;m.metalness=metal;m.gloss=gloss;m.update();return m;}
  const floor=mat([.11,.13,.17],.4,.75),body=mat([.16,.18,.23],.85,.9),glass=mat([.025,.05,.075],.4,.93),tire=mat([.012,.014,.017],.02,.2),alloy=mat([.28,.31,.35],.85,.9),orange=mat([.9,.2,.045],.3,.7);
  function box(name:string,pos:[number,number,number],scale:[number,number,number],m:pc.StandardMaterial,parent:pc.Entity=app.root){
    const e=new pc.Entity(name);e.addComponent('render',{type:'box',material:m,castShadows:true,receiveShadows:true});e.setLocalPosition(...pos);e.setLocalScale(...scale);parent.addChild(e);return e;
  }
  if(raceName){await race(app,camera,raceName==='SR14'?'SR14':'RG33');return;}
  box('garage-floor',[0,-.18,0],[14,.3,13],floor);
  if(physicsTest){
    const ground=new pc.Entity('Physics ground');app.root.addChild(ground);ground.setPosition(0,-.18,0);ground.addComponent('collision',{type:'box',halfExtents:new pc.Vec3(7,.15,6.5)});ground.addComponent('rigidbody',{type:'static'});
    const cube=box('Bullet test',[0,4,0],[1,1,1],orange);cube.setEulerAngles(15,20,25);cube.addComponent('collision',{type:'box',halfExtents:new pc.Vec3(.5,.5,.5)});cube.addComponent('rigidbody',{type:'dynamic',mass:10,restitution:.35});
    camera.setPosition(6,4,8);camera.lookAt(0,1.5,0);
    const status=document.querySelector('#status')!;document.querySelector('nav')!.replaceChildren();
    const reset=document.createElement('button');reset.textContent='落下リセット';document.querySelector('nav')!.appendChild(reset);
    let touched=false;cube.collision!.on('collisionstart',()=>{touched=true;});
    reset.onclick=()=>{touched=false;cube.rigidbody!.teleport(0,4,0,15,20,25);cube.rigidbody!.linearVelocity=new pc.Vec3();cube.rigidbody!.angularVelocity=new pc.Vec3();};
    app.on('update',()=>{status.textContent='Ammo / 高さ '+cube.getPosition().y.toFixed(2)+' m / '+(touched?'衝突検出 OK':'落下テスト中');});
    return;
  }
  // Garage exterior, kept outside the race and physics-test scenes.
  const concrete=mat([.24,.26,.29],.05,.32),cladding=mat([.12,.15,.19],.45,.48),trim=mat([.065,.075,.09],.6,.55),shutter=mat([.32,.35,.39],.65,.5),windowMat=mat([.035,.065,.09],.3,.85),pavement=mat([.075,.085,.10],.05,.3);
  const lampMat=mat([.8,.85,.9],0,.3);lampMat.emissive=new pc.Color(.75,.85,1);lampMat.emissiveIntensity=2;lampMat.update();
  box('parking asphalt',[0,-.36,0],[48,.3,48],pavement);
  box('workshop foundation',[0,-.12,10],[18,.24,6],concrete);
  box('workshop rear wall',[0,2.25,13],[18,4.5,.3],cladding);
  for(const x of [-8.85,8.85])box('workshop side',[x,2.25,10],[.3,4.5,6],cladding);
  box('workshop roof',[0,4.65,10],[18.7,.32,6.8],trim);
  box('front fascia',[0,4.02,6.95],[18,.95,.35],cladding);
  for(const x of [-8.6,-3,3,8.6])box('front column',[x,1.8,7],[.45,3.6,.55],concrete);
  for(const x of [-5.8,0,5.8]){
    box('roller shutter',[x,1.75,7.12],[5.1,3.5,.18],shutter);
    for(let y=.12;y<3.5;y+=.19)box('shutter seam',[x,y,7.015],[5.05,.025,.045],trim);
    box('shutter header',[x,3.55,6.91],[5.3,.22,.38],trim);
    box('canopy light',[x,3.66,6.54],[1.5,.10,.18],lampMat);
    const l=new pc.Entity('Workshop exterior light');l.addComponent('light',{type:'omni',color:new pc.Color(.76,.85,1),intensity:1.4,range:8});l.setPosition(x,3.35,6.1);app.root.addChild(l);
  }
  box('canopy',[0,3.85,6.15],[18.2,.22,1.9],trim);
  for(const x of [-8.5,8.5]){box('side window',[x,3.95,7],[.55,.48,.12],windowMat);}
  for(const x of [-5.8,0,5.8]){box('parking stripe',[x-2.45,-.024,4.5],[.10,.012,3.5],concrete);box('parking stop',[x,.075,5.8],[1.6,.15,.24],trim);}
  box('sign backing',[0,4.08,6.73],[5.5,.66,.12],trim);
  const signCanvas=document.createElement('canvas');signCanvas.width=1024;signCanvas.height=128;const ctx=signCanvas.getContext('2d')!;ctx.fillStyle='#101820';ctx.fillRect(0,0,1024,128);ctx.fillStyle='#e4edf5';ctx.font='bold 76px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('TOUGE NEXT  GARAGE',512,64);
  const signTexture=new pc.Texture(app.graphicsDevice,{width:1024,height:128,mipmaps:true});signTexture.setSource(signCanvas);const signMat=new pc.StandardMaterial();signMat.diffuseMap=signTexture;signMat.emissiveMap=signTexture;signMat.emissive=new pc.Color(.6,.6,.6);signMat.update();
  const sign=new pc.Entity('Garage sign');sign.addComponent('render',{type:'plane',material:signMat});sign.setPosition(0,4.08,6.655);sign.setEulerAngles(-90,0,180);sign.setLocalScale(5.4,1,.64);app.root.addChild(sign);
  // Night suburban streetscape surrounding the existing workshop.
  const roadMat=mat([.055,.06,.07],.03,.35),curbMat=mat([.36,.37,.38],0,.35),fenceMat=mat([.17,.19,.21],.55,.45),paint=mat([.62,.65,.64],0,.5);
  const warm=mat([.8,.63,.32],0,.4);warm.emissive=new pc.Color(.95,.65,.28);warm.emissiveIntensity=.8;warm.update();
  const cool=mat([.38,.52,.65],0,.4);cool.emissive=new pc.Color(.36,.53,.72);cool.emissiveIntensity=.55;cool.update();
  box('district ground',[0,-.58,0],[150,.35,150],pavement);
  box('front street',[0,-.19,-19],[110,.18,9],roadMat);
  box('side street',[27,-.19,0],[8,.18,85],roadMat);
  for(const z of [-24,-14])box('sidewalk',[0,-.06,z],[110,.22,1.8],curbMat);
  for(let x=-52;x<52;x+=8)box('street center marking',[x,-.087,-19],[3,.012,.12],paint);
  for(const x of [-12,12]){box('low perimeter wall',[x,.32,0],[.25,.64,25],concrete);for(let z=-12;z<=12;z+=2.5)box('fence post',[x,.94,z],[.08,.72,.08],fenceMat);for(const y of [.72,1.15])box('fence rail',[x,y,0],[.065,.06,25],fenceMat);}
  for(const x of [-8,8]){box('front low wall',[x,.32,-12],[8,.64,.25],concrete);for(let a=x-4;a<=x+4;a+=2)box('front fence post',[a,.94,-12],[.08,.72,.08],fenceMat);for(const y of [.72,1.15])box('front fence rail',[x,y,-12],[8,.06,.065],fenceMat);}
  for(const x of [-4,4])box('entrance pillar',[x,.65,-12],[.48,1.3,.48],concrete);
  box('driveway',[0,-.075,-13.3],[7.6,.12,3.5],pavement);
  function surface(material:pc.StandardMaterial,kind:string,repeat:number){
    const n=256,cv=document.createElement('canvas');cv.width=cv.height=n;const c=cv.getContext('2d')!,im=c.createImageData(n,n),heights=new Float32Array(n*n);let seed=173;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x;let v=.55+rand()*.24+.08*Math.sin(x*.17)*Math.cos(y*.11)+.06*Math.sin(x*.035+y*.049);if(kind==='siding')v-=y%32<2?.32:0;if(kind==='roof')v-=y%24<2||((x+(Math.floor(y/24)%2)*16)%32<2)?.24:0;heights[i]=v;const g=Math.max(0,Math.min(255,v*255));im.data.set([g,g,g,255],i*4);}
    c.putImageData(im,0,0);const tex=new pc.Texture(app.graphicsDevice,{width:n,height:n,mipmaps:true,addressU:pc.ADDRESS_REPEAT,addressV:pc.ADDRESS_REPEAT});tex.setSource(cv);material.diffuseMap=tex;material.diffuseMapTiling=new pc.Vec2(repeat,repeat);
    const nc=document.createElement('canvas');nc.width=nc.height=n;const ctx=nc.getContext('2d')!,ni=ctx.createImageData(n,n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const dx=(heights[y*n+(x+1)%n]-heights[y*n+(x+n-1)%n])*.65,dy=(heights[((y+1)%n)*n+x]-heights[((y+n-1)%n)*n+x])*.65;const l=Math.hypot(dx,dy,1);ni.data.set([128-dx/l*127,128-dy/l*127,128+127/l,255],(y*n+x)*4);}ctx.putImageData(ni,0,0);const normal=new pc.Texture(app.graphicsDevice,{width:n,height:n,mipmaps:true,addressU:pc.ADDRESS_REPEAT,addressV:pc.ADDRESS_REPEAT});normal.setSource(nc);material.normalMap=normal;material.normalMapTiling=new pc.Vec2(repeat,repeat);material.bumpiness=.35;material.gloss=.18;material.update();
  }
  surface(roadMat,'asphalt',24);surface(pavement,'asphalt',16);surface(concrete,'concrete',4);surface(curbMat,'concrete',5);
  camera.camera!.clearColor=new pc.Color(.025,.035,.065);
  const tile=mat([.11,.12,.13],.12,.3),plaster=mat([.37,.35,.32],0,.25),metal=mat([.42,.43,.43],.3,.4);
  surface(tile,'roof',5);const facades=[mat([.55,.51,.46],.02,.25),mat([.40,.44,.49],.02,.25),mat([.49,.48,.45],.02,.25)];for(const f of facades)surface(f,'siding',4);
  function house(x:number,z:number,w:number,d:number,h:number,i:number){
    const facade=facades[i%3];
    box('foundation',[x,.18,z],[w+.15,.36,d+.15],concrete);
    box('suburban building',[x,h/2+.18,z],[w,h,d],facade);
    const roofH=h+.18;
    if(i%3!==1){const angle=24,run=d/2+.4,rise=run*Math.tan(angle*Math.PI/180);for(const s of [-1,1]){const roof=box('sloping roof',[x,roofH+rise/2,z+s*run/2],[w+.8,.16,run/Math.cos(angle*Math.PI/180)],tile);roof.setEulerAngles(s*angle,0,0);box('gutter',[x,roofH-.03,z+s*run],[w+.8,.13,.14],trim);}box('ridge',[x,roofH+rise,z],[w+.8,.17,.22],tile);}
    else{box('flat roof',[x,roofH+.13,z],[w+.5,.26,d+.5],trim);box('parapet',[x,roofH+.45,z+d/2],[w,.55,.15],facade);}
    for(let y=1.45;y<h-.5;y+=2.5)for(let u=-w/2+1;u<w/2-.4;u+=2.3){const lit=(Math.round(u*3+y*2+i)%5+5)%5===0;for(const s of [-1,1]){const zz=z+s*(d/2+.08);box('window recess',[x+u,y,zz],[1.48,1.22,.15],trim);box('window glass',[x+u,y,zz+s*.09],[1.25,.98,.035],lit?warm:windowMat);box('window mullion',[x+u,y,zz+s*.12],[.045,1.02,.05],metal);box('window sill',[x+u,y-.58,zz+s*.13],[1.56,.10,.28],concrete);}}
    for(const s of [-1,1]){box('downpipe',[x+s*(w/2-.25),h/2,z+d/2+.15],[.075,h,.075],metal);for(let v=-d/2+1.5;v<d/2-.4;v+=3)box('side window',[x+s*(w/2+.05),1.6,z+v],[.10,.8,1.15],windowMat);}
    box('entry door',[x,1.18,z+d/2+.08],[1.0,2.05,.15],trim);box('entry canopy',[x,2.4,z+d/2+.45],[1.65,.13,1.1],tile);box('entry step',[x,.12,z+d/2+.35],[1.55,.24,.8],concrete);
    box('AC unit',[x+w/2-1,.65,z+d/2+.38],[.85,.65,.45],metal);for(let k=0;k<5;k++)box('AC grille',[x+w/2-1,.43+k*.09,z+d/2+.62],[.65,.035,.025],trim);
    if(i%3===0){box('balcony floor',[x,h-1.9,z+d/2+.65],[w*.65,.18,1.35],concrete);box('balcony front',[x,h-1.45,z+d/2+1.25],[w*.65,.8,.12],facade);}
  }
  for(let i=0;i<6;i++){house(-36+i*14,-32,8+(i%2)*2,7,4.5+(i%3)*1.2,i);house(-36+i*14,25,9,8,5+(i%3)*1.4,i+7);}
  for(let i=0;i<3;i++){house(-22, -7+i*12,8,8,4.8+i*.8,i+14);house(37,-7+i*12,8,8,5+i*.7,i+17);}
  for(const x of [-30,-15,0,15,30]){box('street lamp pole',[x,2.7,-14.1],[.13,5.4,.13],fenceMat);box('street lamp arm',[x,5.35,-15],[.12,.12,1.8],fenceMat);box('street lamp head',[x,5.28,-15.85],[.42,.16,.65],lampMat);if(Math.abs(x)<=15){const l=new pc.Entity('Street light');l.addComponent('light',{type:'omni',color:new pc.Color(1,.79,.52),intensity:1.25,range:11});l.setPosition(x,5.1,-15.85);app.root.addChild(l);}}
  for(const x of [-18,18]){box('utility pole',[x,3.5,-24],[.22,7,.22],concrete);box('utility crossbar',[x,6.5,-24],[2.1,.12,.12],trim);}
  for(const x of [-.7,0,.7])box('overhead cable',[0,6.45,-24+x],[36,.035,.035],trim);
  camera.camera!.farClip=130;
  const testButton=document.createElement('button');testButton.textContent='物理TEST';testButton.onclick=()=>{location.search='?physics=1';};document.querySelector('nav')!.appendChild(testButton);
  const car=new pc.Entity('R33');app.root.addChild(car);
  const seatAnchor=new pc.Entity('DriverSeat');car.addChild(seatAnchor);
  const person=new pc.Entity('Iroha');car.addChild(person);
  const status=document.querySelector('#status')!;
  const ride=document.createElement('button');ride.textContent='乗車';ride.disabled=true;document.querySelector('nav')!.appendChild(ride);
  const load=(url:string)=>new Promise<pc.Asset>((resolve,reject)=>app.assets.loadFromUrl(url,'container',(err,asset)=>err||!asset?reject(err):resolve(asset)));
  function bounds(e:pc.Entity){const all=e.findComponents('render') as pc.RenderComponent[];let result:pc.BoundingBox|undefined;for(const r of all)for(const m of r.meshInstances){if(!result)result=m.aabb.clone();else result.add(m.aabb);}return result;}
  function fit(e:pc.Entity,parent:pc.Entity,length:number,vertical:boolean){parent.addChild(e);const b=bounds(e);if(!b)return;const size=vertical?b.halfExtents.y*2:Math.max(b.halfExtents.x,b.halfExtents.z)*2;const k=length/Math.max(size,.001);e.setLocalScale(k,k,k);e.setLocalPosition(-b.center.x*k,-(b.center.y-b.halfExtents.y)*k,-b.center.z*k);}
  const carAsset=await load('https://raw.githubusercontent.com/sawacan/touge-battle/main/R33_itasha_light.glb');
  let vehicle=(carAsset.resource as {instantiateRenderEntity():pc.Entity}).instantiateRenderEntity() as pc.Entity;fit(vehicle,car,4.72,false);
  let selected='RG33';
  const charAsset=await load('https://raw.githubusercontent.com/sawacan/touge-next/main/Meshy_AI_model_20261202_animated_mixamo_All_animation.glb');
  const model=(charAsset.resource as {instantiateRenderEntity():pc.Entity}).instantiateRenderEntity() as pc.Entity;fit(model,person,1.65,true);
  const clips=(charAsset.resource as {animations:pc.Asset[]}).animations as pc.Asset[];
  const idle=clips.find(x=>x.name.includes('01a235df'))??clips[2];
  model.addComponent('anim',{activate:true});
  if(idle)model.anim!.assignAnimation('ArmsCrossed',idle.resource as pc.AnimTrack);
  const rest=new Map<pc.GraphNode,pc.Quat>();
  function capture(n:pc.GraphNode){rest.set(n,n.getLocalRotation().clone());for(const c of n.children)capture(c);}
  capture(model);
  let seated=false;
  function pose(){seatPose(car,seatAnchor,person,model,selected,rest);}
  function stand(){person.reparent(car);for(const [n,q] of rest)n.setLocalRotation(q);const b=bounds(vehicle);person.setLocalPosition((b?.halfExtents.x??.9)+.65,0,selected==='SR14'?.10:.15);person.setLocalEulerAngles(0,180,0);model.anim!.enabled=true;if(idle)model.anim!.baseLayer?.play('ArmsCrossed');}
  stand();ride.disabled=false;status.textContent='RG33 / 白崎いろは';
  ride.addEventListener('click',()=>{seated=!seated;if(seated){model.anim!.enabled=false;pose();ride.textContent='降車';}else{stand();ride.textContent='乗車';}});
  const garage=document.createElement('button');garage.textContent='ガレージ';garage.style.cssText='position:fixed;left:12px;bottom:64px;z-index:20';root.appendChild(garage);
  const menu=document.createElement('div');menu.style.cssText='display:none;position:fixed;left:12px;bottom:110px;z-index:21;background:#111b2a;padding:12px;border-radius:8px';root.appendChild(menu);
  garage.onclick=()=>{menu.style.display=menu.style.display==='none'?'flex':'none';};
  for(const name of ['RG33','SR14']){const button=document.createElement('button');button.textContent=name;menu.appendChild(button);button.onclick=async()=>{if(name===selected){menu.style.display='none';return;}garage.disabled=true;ride.disabled=true;menu.style.display='none';try{const asset=name==='RG33'?carAsset:await load('https://raw.githubusercontent.com/sawacan/touge-battle/main/2018_vertex_ridge_s14_silvia_kouki.glb');const next=(asset.resource as {instantiateRenderEntity():pc.Entity}).instantiateRenderEntity();vehicle.destroy();vehicle=next;fit(vehicle,car,name==='RG33'?4.72:4.50,false);selected=name;if(name==='SR14'){const q=new pc.Quat().setFromAxisAngle(new pc.Vec3(0,1,0),180);vehicle.setLocalRotation(q.clone().mul(vehicle.getLocalRotation().clone()));vehicle.setLocalPosition(q.transformVector(vehicle.getLocalPosition().clone()));}
if(name==='SR14'){const silver=mat([.82,.85,.9],.65,.88);for(const r of vehicle.findComponents('render') as pc.RenderComponent[]){r.receiveShadows=false;for(const mi of r.meshInstances){if(/M_CarPaint(?:Normal)?_Max/.test(mi.node.name))mi.material=silver;}}}
status.textContent=name+' / 白崎いろは';if(seated)pose();else stand();}catch(e){fail(e);}finally{garage.disabled=false;ride.disabled=false;}};}
  const ta=document.createElement('button');ta.textContent='TA';document.querySelector('nav')!.append(ta);ta.onclick=()=>{const panel=document.createElement('div');panel.className='ta-panel';const b=document.createElement('button');b.textContent='真・二ノ瀬 1.25倍 / START';b.onclick=()=>location.search='?ta='+selected+'&v='+VERSION+'&_='+Date.now();panel.append(b);const c=document.createElement('button');c.textContent='戻る';c.onclick=()=>panel.remove();panel.append(c);root.append(panel);};
  const option=document.createElement('button');option.textContent='OPTION';document.querySelector('nav')!.append(option);option.onclick=()=>{const p=document.createElement('div');p.className='ta-panel';const b=document.createElement('button');b.textContent='操作配置';b.onclick=()=>{p.remove();controls(true);};p.append(b);const fx=document.createElement('button');const label=()=>fx.textContent='リアル描画: '+(localStorage.getItem('next-fx')==='off'?'OFF':'ON');label();fx.onclick=()=>{localStorage.setItem('next-fx',localStorage.getItem('next-fx')==='off'?'on':'off');label();location.reload();};p.append(fx);const close=document.createElement('button');close.textContent='戻る';close.onclick=()=>p.remove();p.append(close);root.append(p);};
  const refresh=document.createElement('button');refresh.textContent='更新確認';document.querySelector('nav')!.append(refresh);refresh.onclick=()=>{void checkUpdate(true);};
  const hide=document.createElement('button');hide.textContent='HIDE';document.querySelector('nav')!.appendChild(hide);
  let hidden=false;
  const ui=Array.from(root.children).filter(e=>e!==canvas&&e.id!=='error') as HTMLElement[];
  const displays=new Map<HTMLElement,string>();
  hide.onclick=()=>{hidden=true;menu.style.display='none';for(const e of ui){displays.set(e,e.style.display);e.style.display='none';}};
  canvas.addEventListener('pointerdown',e=>{if(!hidden)return;hidden=false;for(const el of ui)el.style.display=displays.get(el)??'';e.stopImmediatePropagation();},{capture:true});
  let yaw=145,pitch=5,dist=5.8;
  let lastInteraction=performance.now(),held=false;
  const wake=()=>{lastInteraction=performance.now();};
  window.addEventListener('pointerdown',()=>{held=true;wake();});
  window.addEventListener('pointerup',()=>{held=false;wake();});
  window.addEventListener('pointercancel',()=>{held=false;wake();});
  window.addEventListener('pointermove',()=>{if(held)wake();});
  window.addEventListener('wheel',wake);
  app.on('update',(dt:number)=>{if(!held&&performance.now()-lastInteraction>5000){yaw+=dt*7;pitch+=(5-pitch)*Math.min(1,dt*2);updateCamera();}});
  function updateCamera(){const a=yaw*Math.PI/180,b=pitch*Math.PI/180,t=new pc.Vec3(0,.8,0);const dir=new pc.Vec3(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b));let safe=dist;if(dir.z>0)safe=Math.min(safe,6.1/dir.z);camera.setPosition(t.clone().add(dir.mulScalar(safe)));camera.lookAt(t);}
  updateCamera();
  document.querySelector('#left')!.addEventListener('click',()=>{yaw-=16;updateCamera();});
  document.querySelector('#right')!.addEventListener('click',()=>{yaw+=16;updateCamera();});
  document.querySelector('#reset')!.addEventListener('click',()=>{yaw=145;pitch=5;dist=5.8;updateCamera();});
  let down=false,px=0,py=0;
  canvas.addEventListener('pointerdown',e=>{down=true;px=e.clientX;py=e.clientY;canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{if(!down)return;yaw+=(e.clientX-px)*.3;pitch=Math.min(70,Math.max(5,pitch-(e.clientY-py)*.2));px=e.clientX;py=e.clientY;updateCamera();});
  canvas.addEventListener('pointerup',()=>down=false);canvas.addEventListener('pointercancel',()=>down=false);
  canvas.addEventListener('wheel',e=>{dist=Math.min(15,Math.max(1.8,dist+e.deltaY*.01));updateCamera();},{passive:true});
  canvas.style.touchAction='none';
  const touches=new Map<number,{x:number,y:number}>();
  let pinch=0;
  canvas.addEventListener('pointerdown',e=>{touches.set(e.pointerId,{x:e.clientX,y:e.clientY});if(touches.size===2){const [a,b]=[...touches.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y);down=false;}});
  canvas.addEventListener('pointermove',e=>{if(!touches.has(e.pointerId))return;touches.set(e.pointerId,{x:e.clientX,y:e.clientY});if(touches.size===2){const [a,b]=[...touches.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch>0&&d>0)dist=Math.max(1.8,Math.min(15,dist*pinch/d));pinch=d;down=false;updateCamera();}});
  function release(e:PointerEvent){touches.delete(e.pointerId);pinch=0;down=false;}
  canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);
  let frames=0,time=0;app.on('update',(dt:number)=>{frames++;time+=dt;if(time>=1){document.querySelector('#fps')!.textContent='FPS '+Math.round(frames/time);frames=0;time=0;}});
  window.addEventListener('resize',()=>app.resizeCanvas());
}
start().catch(fail);
