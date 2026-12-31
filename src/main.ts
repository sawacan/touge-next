import {applyCustom,readCustom,editor,decalBounds,aeroAsset} from './custom';
import {characters,selectedCharacter} from './characters';
import * as pc from 'playcanvas';
import './style.css';
import {cars,fitCar,toonShade} from './cars';
import {cinematic,cinematicEnabled,realMode,animeMode,filmMode,characterMatte,naturalEnvironment} from './fx';
import {seatPose} from './seat';
import {race,controls} from './ta';
document.addEventListener('contextmenu',e=>e.preventDefault());document.addEventListener('selectstart',e=>e.preventDefault());document.addEventListener('dragstart',e=>e.preventDefault());document.addEventListener('selectionchange',()=>{const s=window.getSelection();if(s&&!s.isCollapsed)s.removeAllRanges();});
const root=document.querySelector<HTMLDivElement>('#app')!;
const canvas=document.createElement('canvas'); canvas.setAttribute('aria-label','3D garage view'); root.prepend(canvas);
const errorBox=document.querySelector<HTMLOutputElement>('#error')!;
function fail(error:unknown){document.getElementById('race-loading')?.remove();errorBox.style.display='block';errorBox.textContent='3D表示エラー: '+String(error);}
const VERSION='0.4.134';
function newer(a:string,b:string){const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){const d=(x[i]||0)-(y[i]||0);if(d)return d>0;}return false;}
let checking=false;
async function checkUpdate(force=false){if(checking||document.documentElement.classList.contains('race-page')||new URLSearchParams(location.search).has('ta')||new URLSearchParams(location.search).has('physics'))return;checking=true;try{const res=await fetch('/touge-next/version.json?t='+Date.now(),{cache:'no-store'});if(!res.ok)throw new Error('version check');const data=await res.json();if(document.documentElement.classList.contains('race-page'))return;if(typeof data.version==='string'&&newer(data.version,VERSION)){if('caches' in window){for(const key of await caches.keys())if(key.startsWith('touge-next'))await caches.delete(key);}if(document.documentElement.classList.contains('race-page'))return;const u=new URL(location.href);if(u.searchParams.get('v')===data.version)return;u.searchParams.set('v',data.version);u.searchParams.set('_',String(Date.now()));location.replace(u.toString());}}catch(e){if(force)alert('更新確認に失敗しました');}finally{checking=false;}}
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
  // iOS can report stale viewport dimensions during rotation. Synchronize the backing buffer as well as CSS.
  let resizeTimers:number[]=[];let resizeRaf=0;
  function syncViewport(){const w=Math.round(root.clientWidth||window.innerWidth),h=Math.round(root.clientHeight||window.innerHeight);if(w<1||h<1)return;app.resizeCanvas(w,h);canvas.style.width=w+'px';canvas.style.height=h+'px';}
  function scheduleViewport(){cancelAnimationFrame(resizeRaf);resizeRaf=requestAnimationFrame(()=>{syncViewport();resizeRaf=requestAnimationFrame(syncViewport);});for(const t of resizeTimers)clearTimeout(t);resizeTimers=[100,300,600,1000].map(ms=>window.setTimeout(syncViewport,ms));}
  window.addEventListener('resize',scheduleViewport);window.addEventListener('orientationchange',scheduleViewport);window.visualViewport?.addEventListener('resize',scheduleViewport);window.addEventListener('pageshow',scheduleViewport);new ResizeObserver(scheduleViewport).observe(root);scheduleViewport();
  app.scene.ambientLight=filmMode()?new pc.Color(.43,.44,.48):new pc.Color(.39,.43,.52);
  app.scene.exposure=filmMode()?1.3:animeMode()?1.3:1.3;if(cinematicEnabled()){app.scene.fog.type=pc.FOG_EXP2;app.scene.fog.color=new pc.Color(.075,.09,.13);app.scene.fog.density=.0025;}
  const camera=new pc.Entity('garage-camera');
  camera.addComponent('camera',{clearColor:new pc.Color(.018,.025,.043),fov:51,nearClip:.1,farClip:130});app.root.addChild(camera);if(cinematicEnabled())camera.camera!.toneMapping=pc.TONEMAP_ACES;
  const sun=new pc.Entity('key-light');sun.addComponent('light',{type:'directional',intensity:2,castShadows:true,shadowResolution:2048,shadowBias:.2,normalOffsetBias:.05,shadowDistance:18,color:filmMode()?new pc.Color(1,.97,.92):new pc.Color(.94,.95,1)});sun.setEulerAngles(50,30,0);app.root.addChild(sun);
  if(realMode()&&!physicsTest){sun.light!.intensity=animeMode()?(raceName?1.15:1.35):(raceName?1.35:1.25);sun.light!.shadowDistance=raceName?75:24;cinematic(app,camera,!!raceName);naturalEnvironment(app,!!raceName);if(!raceName&&cinematicEnabled()){const sky=app.scene.layers.getLayerByName('Skybox');if(sky)sky.enabled=false;app.scene.skybox=null;app.scene.ambientLight=new pc.Color(.39,.42,.49);camera.camera!.clearColor=new pc.Color(.002,.003,.007);app.scene.fog.color=new pc.Color(.003,.005,.009);sun.light!.color=new pc.Color(.72,.82,1);sun.light!.intensity=1.5;const garageFill=new pc.Entity('Night garage fill');app.root.addChild(garageFill);garageFill.setEulerAngles(35,-120,0);garageFill.addComponent('light',{type:'directional',color:new pc.Color(1,.88,.72),intensity:1.1,castShadows:false});}if(raceName&&cinematicEnabled()){sun.light!.numCascades=2;sun.light!.shadowDistance=80;sun.light!.normalOffsetBias=.025;}}
  const fill=new pc.Entity('fill-light');fill.addComponent('light',{type:'omni',intensity:animeMode()?.30:realMode()?.30:.85,range:10,color:new pc.Color(1,.4,.19)});fill.setPosition(-3,3,1);app.root.addChild(fill);
  function mat(rgb:[number,number,number],metal=.3,gloss=.7){const m=new pc.StandardMaterial();m.diffuse=new pc.Color(...rgb);m.useMetalness=true;m.metalness=metal;m.gloss=gloss;m.update();return m;}
  const floor=mat([.11,.13,.17],.4,.75),body=mat([.16,.18,.23],.85,.9),glass=mat([.025,.05,.075],.4,.93),tire=mat([.012,.014,.017],.02,.2),alloy=mat([.28,.31,.35],.85,.9),orange=mat([.9,.2,.045],.3,.7);
  function box(name:string,pos:[number,number,number],scale:[number,number,number],m:pc.StandardMaterial,parent:pc.Entity=app.root){
    const e=new pc.Entity(name);e.addComponent('render',{type:'box',material:m,castShadows:true,receiveShadows:true});e.setLocalPosition(...pos);e.setLocalScale(...scale);parent.addChild(e);return e;
  }
  if(raceName){console.info('[TA] init',performance.timeOrigin);await race(app,camera,cars[raceName]?raceName:'RB33');await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));document.getElementById('race-loading')?.remove();return;}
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
  let setCenterShutter=(opening:number)=>{};
  for(const x of [-5.8,0,5.8]){
    const door=new pc.Entity('Roller shutter assembly');app.root.addChild(door);door.setPosition(x,0,7.12); 
    const count=20,pitch=3.5/count,radius=.48,turnStart=3.5,arc=radius*Math.PI/2;
    const panels=Array.from({length:count},(_,i)=>{const p=new pc.Entity('Sectional shutter '+i);door.addChild(p);box('steel panel',[0,0,0],[5.1,pitch-.008,.14],shutter,p);box('panel seam',[0,-pitch/2+.014,-.08],[5.05,.018,.025],trim,p);return p;});
    const move=(opening:number)=>{for(let i=0;i<count;i++){const d=(i+.5)*pitch+opening*(turnStart+arc);let y=d,z=0,angle=0;if(d>turnStart){const a=Math.min(Math.PI/2,(d-turnStart)/radius);y=turnStart+radius*Math.sin(a);z=radius*(1-Math.cos(a))+Math.max(0,d-turnStart-arc);angle=a*180/Math.PI;}panels[i].setLocalPosition(0,y,z);panels[i].setLocalEulerAngles(angle,0,0);}};
    move(0);if(x===0)setCenterShutter=move;
    box('shutter header',[x,3.55,6.91],[5.3,.22,.38],trim);
    box('canopy light',[x,3.66,6.54],[1.5,.10,.18],lampMat);
    const l=new pc.Entity('Workshop exterior light');l.addComponent('light',{type:'omni',color:filmMode()?new pc.Color(.92,.93,.96):new pc.Color(.76,.85,1),intensity:1.4,range:8});l.setPosition(x,3.35,6.1);app.root.addChild(l);
  }
  box('canopy',[0,3.85,6.15],[18.2,.22,1.9],trim);
  for(const x of [-8.5,8.5]){box('side window',[x,3.95,7],[.55,.48,.12],windowMat);}
  for(const x of [-5.8,0,5.8]){box('parking stripe',[x-2.45,-.024,4.5],[.10,.012,3.5],concrete);box('parking stop',[x,.075,5.8],[1.6,.15,.24],trim);}
  box('sign backing',[0,4.08,6.73],[5.5,.66,.12],trim);
  const signCanvas=document.createElement('canvas');signCanvas.width=1024;signCanvas.height=128;const ctx=signCanvas.getContext('2d')!;ctx.fillStyle='#101820';ctx.fillRect(0,0,1024,128);ctx.fillStyle='#e4edf5';ctx.font='bold 76px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('TOUGE NEXT  GARAGE',512,64);
  const signTexture=new pc.Texture(app.graphicsDevice,{width:1024,height:128,mipmaps:true});signTexture.setSource(signCanvas);const signMat=new pc.StandardMaterial();signMat.diffuseMap=signTexture;signMat.emissiveMap=signTexture;signMat.emissive=new pc.Color(.6,.6,.6);signMat.update();
  const sign=new pc.Entity('Garage sign');sign.addComponent('render',{type:'plane',material:signMat});sign.setPosition(0,4.08,6.655);sign.setEulerAngles(-90,0,180);sign.setLocalScale(5.4,1,.64);app.root.addChild(sign);
  if(localStorage.getItem('next-buildings')!=='off'){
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
  camera.camera!.clearColor=cinematicEnabled()?new pc.Color(.002,.003,.007):new pc.Color(0,0,0);
  const tile=mat([.19,.20,.22],.05,.2),plaster=mat([.37,.35,.32],0,.25),metal=mat([.42,.43,.43],.3,.4);
  const facades=[mat([.55,.51,.46],.02,.25),mat([.40,.44,.49],.02,.25),mat([.49,.48,.45],.02,.25)];
  const district=new pc.Entity('Residential buildings');app.root.addChild(district);
  function materialMaps(id:string,materials:pc.StandardMaterial[],repeat:number){
    for(const [suffix,normal] of [['Color',false],['NormalGL',true]] as const){
      app.assets.loadFromUrl(import.meta.env.BASE_URL+'materials/'+id+'_1K-JPG_'+suffix+'.jpg','texture',(err,asset)=>{if(err||!asset)return;const tex=asset.resource as pc.Texture;tex.addressU=tex.addressV=pc.ADDRESS_REPEAT;for(const mat of materials){if(normal){mat.normalMap=tex;mat.normalMapTiling=new pc.Vec2(repeat,repeat);mat.bumpiness=.25;}else{mat.diffuseMap=tex;mat.diffuseMapTiling=new pc.Vec2(repeat,repeat);}mat.update();}});
    }
  }
  materialMaps('Plaster001',facades,3);materialMaps('RoofingTiles002',[tile],3);materialMaps('Asphalt001',[roadMat,pavement],12);
  function house(x:number,z:number,w:number,d:number,h:number,i:number){
    const before=new Set(app.root.children);const facade=facades[i%3];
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
    for(const e of [...app.root.children])if(!before.has(e))e.reparent(district);
  }
  if(localStorage.getItem('next-buildings')!=='off'){
  for(let i=0;i<6;i++){house(-36+i*14,-32,8+(i%2)*2,7,4.5+(i%3)*1.2,i);house(-36+i*14,25,9,8,5+(i%3)*1.4,i+7);}
  for(let i=0;i<3;i++){house(-22, -7+i*12,8,8,4.8+i*.8,i+14);house(37,-7+i*12,8,8,5+i*.7,i+17);}
  }
  for(const x of [-30,-15,0,15,30]){box('street lamp pole',[x,2.7,-14.1],[.13,5.4,.13],fenceMat);box('street lamp arm',[x,5.35,-15],[.12,.12,1.8],fenceMat);box('street lamp head',[x,5.28,-15.85],[.42,.16,.65],lampMat);if(Math.abs(x)<=15){const l=new pc.Entity('Street light');l.addComponent('light',{type:'omni',color:new pc.Color(1,.79,.52),intensity:1.25,range:11});l.setPosition(x,5.1,-15.85);app.root.addChild(l);}}
  for(const x of [-18,18]){box('utility pole',[x,3.5,-24],[.22,7,.22],concrete);box('utility crossbar',[x,6.5,-24],[2.1,.12,.12],trim);}
  for(const x of [-.7,0,.7])box('overhead cable',[0,6.45,-24+x],[36,.035,.035],trim);
  }
  camera.camera!.clearColor=cinematicEnabled()?new pc.Color(.008,.013,.028):new pc.Color(0,0,0);
  camera.camera!.farClip=130;
  const testButton=document.createElement('button');testButton.style.display='none';testButton.textContent='物理TEST';testButton.onclick=()=>{location.search='?physics=1';};document.querySelector('nav')!.appendChild(testButton);
  const car=new pc.Entity('R33');app.root.addChild(car);
  const seatAnchor=new pc.Entity('DriverSeat');car.addChild(seatAnchor);
  const person=new pc.Entity('Iroha');car.addChild(person);
  const status=document.querySelector('#status')!;
  const ride=document.createElement('button');ride.textContent='乗車';ride.disabled=true;document.querySelector('nav')!.appendChild(ride);
  const load=(url:string)=>url===cars.RB34.url?aeroAsset(app,'stock').catch(()=>new Promise<pc.Asset>((resolve,reject)=>app.assets.loadFromUrl(url,'container',(err,asset)=>err||!asset?reject(err):resolve(asset)))):new Promise<pc.Asset>((resolve,reject)=>app.assets.loadFromUrl(url,'container',(err,asset)=>err||!asset?reject(err):resolve(asset)));
  function bounds(e:pc.Entity){const all=e.findComponents('render') as pc.RenderComponent[];let result:pc.BoundingBox|undefined;for(const r of all)for(const m of r.meshInstances){if(!result)result=m.aabb.clone();else result.add(m.aabb);}return result;}
  function fit(e:pc.Entity,parent:pc.Entity,length:number,vertical:boolean){parent.addChild(e);const b=bounds(e);if(!b)return;const size=vertical?b.halfExtents.y*2:Math.max(b.halfExtents.x,b.halfExtents.z)*2;const k=length/Math.max(size,.001);e.setLocalScale(k,k,k);e.setLocalPosition(-b.center.x*k,-(b.center.y-b.halfExtents.y)*k,-b.center.z*k);}
  const carAsset=await load('https://raw.githubusercontent.com/sawacan/touge-battle/main/R33_itasha_light.glb');
  const prices:Record<string,number>={SR14:2000000,RB33:4000000};const owned=new Set<string>(['RB34','SR15']);try{for(const n of JSON.parse(localStorage.getItem('next-owned-cars')||'[]'))if(Object.prototype.hasOwnProperty.call(cars,n))owned.add(n);}catch{}let selected=localStorage.getItem('next-selected-car')||'RB34';if(!owned.has(selected))selected='RB34';
  let initialAsset=carAsset;try{if(selected!=='RB33')initialAsset=await load(cars[selected].url);}catch(e){console.warn('Saved car unavailable',e);selected='SR15';initialAsset=await load(cars[selected].url);}
  let vehicle=(initialAsset.resource as {instantiateRenderEntity():pc.Entity}).instantiateRenderEntity() as pc.Entity;fitCar(vehicle,car,selected);
  if(selected==='SR14'){const silver=mat([.82,.85,.9],animeMode()?.08:.65,animeMode()?.62:.88);toonShade(silver);for(const r of vehicle.findComponents('render') as pc.RenderComponent[]){r.receiveShadows=false;for(const mi of r.meshInstances)if(/M_CarPaint(?:Normal)?_Max/.test(mi.node.name))mi.material=silver;}}
  let character=selectedCharacter();let charAsset:pc.Asset;try{charAsset=await load(characters[character].url);}catch(e){console.warn('Character fallback',e);character='iroha';charAsset=await load(characters.iroha.url);localStorage.setItem('next-character','iroha');}
  const model=(charAsset.resource as {instantiateRenderEntity():pc.Entity}).instantiateRenderEntity() as pc.Entity;fit(model,person,1.65,true);
  const clips=(charAsset.resource as {animations:pc.Asset[]}).animations as pc.Asset[];
  const idle=character==='mana'?undefined:character!=='iroha'?(clips.find(x=>/idle|stand|breath/i.test(x.name))??clips[0]):(clips.find(x=>x.name.includes('01a235df'))??clips[2]??clips[0]);
  model.addComponent('anim',{activate:true});
  if(idle)model.anim!.assignAnimation('ArmsCrossed',idle.resource as pc.AnimTrack);
  characterMatte(model);
  const idleExtras=clips.filter(c=>c!==idle&&/idle|stand|breath|look.?around|arms.?cross|hair|stretch/i.test(c.name)&&!/walk|run|sit|drive|jump|dance/i.test(c.name));
  for(const [i,c] of idleExtras.entries())model.anim!.assignAnimation('IdleExtra'+i,c.resource as pc.AnimTrack);
  let idleWait=8+Math.random()*12,idleRemaining=0;
  const rest=new Map<pc.GraphNode,pc.Quat>();const restPositions=new Map<pc.GraphNode,pc.Vec3>();
  function capture(n:pc.GraphNode){rest.set(n,n.getLocalRotation().clone());restPositions.set(n,n.getLocalPosition().clone());for(const c of n.children)capture(c);}
  capture(model);
  let gesture=-1,gestureTime=0;const gestureBase=new Map<pc.GraphNode,pc.Quat>();let basePersonY=0;
  let seated=false;
  function pose(){for(const [n,p] of restPositions)n.setLocalPosition(p);seatPose(car,seatAnchor,person,model,selected,rest);}
  function stand(){gesture=-1;gestureBase.clear();idleWait=8+Math.random()*12;idleRemaining=0;person.reparent(car);for(const [n,q] of rest)n.setLocalRotation(q);for(const [n,p] of restPositions)n.setLocalPosition(p);const b=bounds(vehicle);person.setLocalPosition((b?.halfExtents.x??.9)+.65,0,selected==='SR14'?-.20:-.15);person.setLocalEulerAngles(0,160,0);model.anim!.enabled=character!=='mana';if(character==='mana')manaStand();else if(idle)model.anim!.baseLayer?.play('ArmsCrossed');}
  stand();ride.disabled=false;status.textContent=selected+' / '+characters[character].name;
  ride.addEventListener('click',()=>{seated=!seated;if(seated){gesture=-1;gestureBase.clear();model.anim!.enabled=false;pose();ride.textContent='降車';}else{stand();ride.textContent='乗車';}});
  void applyCustom(app,vehicle,car,readCustom(selected),selected);
  let customOpen=false;
  const garage=document.createElement('button');garage.textContent='ガレージ';garage.style.cssText='position:fixed;left:12px;bottom:12px;z-index:20';root.appendChild(garage);
  const menu=document.createElement('div');menu.className='garage-panel garage-page';menu.style.display='none';root.appendChild(menu);
  let pending=selected,garageOpen=false;
  const homeHeader=document.querySelector('header strong') as HTMLElement;const headerObserver=new MutationObserver(()=>{const custom=root.querySelector<HTMLElement>('.custom-editor');const visible=(q:string)=>{const e=root.querySelector<HTMLElement>(q);return !!e&&e.style.display!=='none';};const section=custom?.dataset.section;const label=section|| (visible('.character-page')?'CHARACTER':visible('.garage-menu')?'GARAGE':visible('.mode-panel')?'SELECT MODE':'');const next=label||'TOUGE NEXT';if(homeHeader.dataset.page!==next){homeHeader.dataset.page=next;homeHeader.innerHTML=label?label:'TOUGE <em>NEXT</em>';}});headerObserver.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['style','data-section']});const gh=document.createElement('div');gh.className='garage-heading';gh.textContent='GARAGE / 車両選択';const gc=document.createElement('button');gc.textContent='戻る ×';const customButton=document.createElement('button');customButton.textContent='CUSTOM ›';customButton.className='garage-confirm garage-custom';gh.append(gc);customButton.onclick=async()=>{const target=pending;let previewRoot:pc.Entity|undefined;let editVehicle=vehicle,editCar=car;if(target!==selected){customButton.disabled=true;try{const asset=target==='RB33'?carAsset:await load(cars[target].url);previewRoot=new pc.Entity('Customization preview');app.root.addChild(previewRoot);previewRoot.setPosition(car.getPosition());previewRoot.setRotation(car.getRotation());editVehicle=(asset.resource as {instantiateRenderEntity():pc.Entity}).instantiateRenderEntity();fitCar(editVehicle,previewRoot,target);editCar=previewRoot;car.enabled=false;void applyCustom(app,editVehicle,editCar,readCustom(target),target);}catch(e){previewRoot?.destroy();car.enabled=true;console.warn(e);return;}finally{customButton.disabled=false;}}closeGarage();customOpen=true;const old=[yaw,pitch,dist];const shown=person.enabled;person.enabled=false;modeHome(false);editor(root,target,d=>{void applyCustom(app,editVehicle,editCar,d,target);},side=>{yaw=side==='left'?90:side==='right'?-90:side==='rear'?0:side==='front'?180:145;pitch=side==='hood'?89:0;dist=5;updateCamera();},()=>{previewRoot?.destroy();car.enabled=true;customOpen=false;person.enabled=shown;[yaw,pitch,dist]=old;modeHome(true);lastInteraction=performance.now();updateCamera();garageOpen=true;menu.style.display='grid';choose(target);void thumbnails();},st=>{const b=decalBounds(editVehicle,editCar);const half=b.half;const center=editCar.getWorldTransform().transformPoint(b.center);const side=st.side==='left'||st.side==='right';const top=st.side==='hood';const p=center.clone();if(side){p.x+=(st.side==='left'?1:-1)*half.x;p.z+=st.x*half.z;p.y+=st.y*half.y;}else if(top){p.y+=half.y;p.x+=st.x*half.x;p.z+=st.y*half.z;}else{p.z+=(st.side==='rear'?1:-1)*half.z;p.x+=st.x*half.x;p.y+=st.y*half.y;}const q=camera.camera!.worldToScreen(p);const u=p.clone(),w=p.clone();if(side)u.z+=half.z*st.w;else u.x+=half.x*st.w;if(top)w.z+=half.z*st.h;else w.y+=half.y*st.h;const a=camera.camera!.worldToScreen(u),z=camera.camera!.worldToScreen(w);const rect=canvas.getBoundingClientRect();return {x:rect.left+q.x*rect.width/canvas.clientWidth,y:rect.top+q.y*rect.height/canvas.clientHeight,w:Math.max(20,Math.hypot(a.x-q.x,a.y-q.y)*rect.width/canvas.clientWidth),h:Math.max(20,Math.hypot(z.x-q.x,z.y-q.y)*rect.height/canvas.clientHeight)};});};menu.append(gh);
  const cards=document.createElement('div');cards.className='garage-cards';menu.append(cards);
  const confirm=document.createElement('button');confirm.className='garage-confirm';const garageActions=document.createElement('div');garageActions.className='garage-actions';garageActions.append(confirm,customButton);menu.append(garageActions);
  function choose(name:string){pending=name;for(const b of Array.from(cards.querySelectorAll<HTMLButtonElement>('button'))){b.classList.toggle('chosen',b.dataset.name===name);}confirm.textContent=name===selected?'乗車中 / '+name:'乗り換え / '+name;confirm.disabled=name===selected;}
  function closeGarage(){garageOpen=false;menu.style.display='none';homeHeader.dataset.page='';homeHeader.innerHTML='TOUGE <em>NEXT</em>';}
  gc.onclick=closeGarage;
  garage.onclick=()=>{if(garageOpen){closeGarage();return;}if(modeOpen)closeMode();garageOpen=true;menu.style.display='grid';homeHeader.dataset.page='GARAGE';homeHeader.textContent='GARAGE';renderOwned();choose(selected);void thumbnails();};
  function renderOwned(){cards.replaceChildren();for(const name of Object.keys(cars).filter(n=>owned.has(n))){const button=document.createElement('button');button.className='car-card';button.dataset.name=name;const img=document.createElement('img');img.alt=name;img.dataset.car=name;const label=document.createElement('strong');label.textContent=name;button.append(label,img);cards.append(button);button.onclick=()=>choose(name);}}
  renderOwned();
  confirm.onclick=async()=>{const name=pending;if(name===selected||!owned.has(name))return;confirm.disabled=true;gc.disabled=true;garage.disabled=true;ride.disabled=true;try{const asset=name==='RB33'?carAsset:await load(cars[name].url);const next=(asset.resource as {instantiateRenderEntity():pc.Entity}).instantiateRenderEntity();const previous=vehicle.parent;for(const child of [...car.children])if(child.name==='Custom wheel assembly'||child.name==='Custom decal layer')child.destroy();vehicle.destroy();if(previous&&previous!==car)previous.destroy();vehicle=next;fitCar(vehicle,car,name);selected=name;
  if(name==='SR14'){const silver=mat([.82,.85,.9],animeMode()?.08:.65,animeMode()?.62:.88);toonShade(silver);for(const r of vehicle.findComponents('render') as pc.RenderComponent[]){r.receiveShadows=false;for(const mi of r.meshInstances){if(/M_CarPaint(?:Normal)?_Max/.test(mi.node.name))mi.material=silver;}}}
  void applyCustom(app,vehicle,car,readCustom(name),name);status.textContent=name+' / '+characters[character].name;renderProfile();if(seated)pose();else stand();closeGarage();localStorage.setItem('next-selected-car',selected);startIntro();}catch(e){fail(e);}finally{garage.disabled=false;ride.disabled=false;gc.disabled=false;choose(selected);}};
  let thumbBusy=false;
  async function thumbnails(){if(thumbBusy)return;thumbBusy=true;try{
    for(const img of Array.from(root.querySelectorAll<HTMLImageElement>('.garage-page img[data-car],.car-shop img[data-car]'))){
      const name=img.dataset.car!;const config=readCustom(name);const signature=JSON.stringify([config,localStorage.getItem('next-render-mode')]);if(img.getAttribute('src')&&img.dataset.customSignature===signature)continue;
      try{
        const asset=name==='RB33'?carAsset:await load(cars[name].url);
        const preview=new pc.Entity('Thumbnail vehicle');app.root.addChild(preview);
        const mesh=(asset.resource as {instantiateRenderEntity():pc.Entity}).instantiateRenderEntity();fitCar(mesh,preview,name);
        if(name==='SR14'){const silver=mat([.82,.85,.9],animeMode()?.08:.65,animeMode()?.62:.88);toonShade(silver);for(const r of mesh.findComponents('render') as pc.RenderComponent[])for(const mi of r.meshInstances)if(/M_CarPaint(?:Normal)?_Max/.test(mi.node.name))mi.material=silver;}
        const thumbMaterials=new Map<pc.Material,pc.Material>();for(const r of mesh.findComponents('render') as pc.RenderComponent[])for(const mi of r.meshInstances){const src=mi.material;if(!src)continue;let copy=thumbMaterials.get(src);if(!copy){copy=src.clone();thumbMaterials.set(src,copy);}mi.material=copy;}
        preview.setPosition(0,80,0);
        const tex=new pc.Texture(app.graphicsDevice,{width:640,height:360,format:pc.PIXELFORMAT_RGBA8,mipmaps:false});
        const target=new pc.RenderTarget({colorBuffer:tex,depth:true});
        const cam=new pc.Entity('Thumbnail camera');cam.addComponent('camera',{renderTarget:target,clearColor:new pc.Color(.055,.075,.105),fov:35,nearClip:.1,farClip:20,priority:-10});app.root.addChild(cam);cam.setPosition(-3.65,80.38,-4.0);cam.lookAt(0,80.72,0);
        const studio=new pc.Entity('Thumbnail studio light');studio.addComponent('light',{type:'omni',color:new pc.Color(.92,.95,1),intensity:3.5,range:12,castShadows:false});app.root.addChild(studio);studio.setPosition(-3,83,-4);const rim=new pc.Entity('Thumbnail fill');rim.addComponent('light',{type:'omni',color:new pc.Color(1,.91,.8),intensity:2,range:10,castShadows:false});app.root.addChild(rim);rim.setPosition(3,82,2);try{await applyCustom(app,mesh,preview,config,name);await new Promise<void>(resolve=>app.once('postrender',()=>resolve()));
          const device=app.graphicsDevice as pc.WebglGraphicsDevice;const pixels=new Uint8Array(640*360*4);device.setRenderTarget(target);device.updateBegin();device.readPixels(0,0,640,360,pixels);device.updateEnd();device.setRenderTarget(null);
          const c=document.createElement('canvas');c.width=640;c.height=360;const ctx=c.getContext('2d')!;const data=ctx.createImageData(640,360);for(let y=0;y<360;y++)data.data.set(pixels.subarray((359-y)*2560,(360-y)*2560),y*2560);ctx.putImageData(data,0,0);img.src=c.toDataURL('image/png');img.dataset.customSignature=signature;
        }finally{studio.destroy();rim.destroy();cam.destroy();preview.destroy();for(const mat of thumbMaterials.values())mat.destroy();target.destroy();tex.destroy();}
      }catch(e){console.warn('Thumbnail failed',name,e);}
    }
  }finally{thumbBusy=false;}}
  const profileKey='next-profile-v1';
  type Profile={name:string,id:string,rp:number,money:number,wins:number,losses:number};
  const initialProfile:Profile={name:'PLAYER 01',id:crypto.randomUUID(),rp:2500,money:0,wins:0,losses:0};
  let profile=initialProfile;try{const raw=localStorage.getItem(profileKey);if(raw)profile={...initialProfile,...JSON.parse(raw)};}catch(e){console.warn('Profile load',e);}
  function saveProfile(){localStorage.setItem(profileKey,JSON.stringify(profile));}
  saveProfile();
  const ranks=['E','D','C','B','A','S'],rankColors=['#9299a3','#66aa89','#579fdf','#a381df','#dc6666','#e5b747'];
  const rankIndex=()=>Math.max(0,Math.min(5,Math.floor(profile.rp/500)));
  const profileButton=document.createElement('button');profileButton.className='profile-hud';root.append(profileButton);
  const profilePanel=document.createElement('section');profilePanel.className='profile-page';profilePanel.style.display='none';root.append(profilePanel);
  function rankEmblem(j:number){const r=ranks[j],c=j===5?'#dce5ef':rankColors[j];return '<svg viewBox="0 0 100 100" aria-label="RANK '+r+'"><path d="M8 78 L36 65 L15 89 Z M62 24 L94 9 L79 28 Z" fill="'+c+'"/><text x="48" y="74" text-anchor="middle" font-family="Arial,sans-serif" font-size="76" font-weight="900" font-style="italic" fill="'+c+'">'+r+'</text></svg>';}
  function renderProfile(){
    const i=rankIndex(),rank=ranks[i],color=rankColors[i],total=profile.wins+profile.losses;
    profileButton.replaceChildren();const name=document.createElement('strong');name.textContent=profile.name;const meta=document.createElement('small');meta.textContent='RANK '+rank+'  /  '+profile.rp.toLocaleString()+' RP  /  '+profile.money.toLocaleString()+' C';meta.style.color=color;const badge=document.createElement('span');badge.className='profile-badge';badge.innerHTML=rankEmblem(i);const info=document.createElement('span');info.className='profile-card-info';const details=document.createElement('span');details.className='profile-vehicle';details.textContent=selected+'  /  '+characters[character].name;info.append(name,meta,details);profileButton.style.setProperty('--rank-color',color);profileButton.append(badge,info);
    const rate=total?profile.wins/total*100:0;
    profilePanel.style.setProperty('--active-rank',color);
    profilePanel.innerHTML='<div class="profile-heading"><div><small>TOUGE NEXT / DRIVER DATA</small><strong>PLAYER PROFILE</strong></div><button class="profile-close">BACK ×</button></div><div class="driver-layout"><div class="driver-hero"><div class="driver-kicker">ONLINE / CLASS '+rank+'</div><div class="driver-emblem">'+rankEmblem(i)+'</div><div class="driver-nameplate"><small>DRIVER NAME</small><div class="profile-name"></div><button class="profile-edit">EDIT NAME</button></div></div><div class="driver-data"><div class="driver-points"><div><small>RANK POINT</small><b>'+profile.rp.toLocaleString()+' <em>RP</em></b></div><div><small>CREDIT</small><b>'+profile.money.toLocaleString()+' <em>C</em></b></div></div><div class="driver-record"><small>ONLINE BATTLE RECORD</small><div class="driver-stats">'+[['BATTLES',total],['WINS',profile.wins],['LOSSES',profile.losses],['WIN RATE',rate.toFixed(1)+'%']].map(([label,value])=>'<div><small>'+label+'</small><b>'+value+'</b></div>').join('')+'</div><div class="driver-winbar"><i style="width:'+rate+'%"></i></div><div class="driver-bar-label"><span>WIN</span><span>LOSS</span></div></div></div></div><div class="driver-progression"><div class="driver-progression-title"><strong>RANK PROGRESSION</strong><small>CURRENT CLASS / '+rank+'</small></div><div class="profile-track">'+ranks.map((r,j)=>'<div class="profile-step '+(j===i?'current':'')+'" style="--rank-color:'+rankColors[j]+'"><span class="profile-pointer">'+(j===i?'▼':'')+'</span>'+rankEmblem(j)+'<i></i><small>'+r+'</small></div>').join('')+'</div></div>';

    profilePanel.querySelector('.profile-name')!.textContent=profile.name;
    (profilePanel.querySelector('.profile-close') as HTMLButtonElement).onclick=()=>{profilePanel.style.display='none';};
    (profilePanel.querySelector('.profile-edit') as HTMLButtonElement).onclick=()=>{const next=prompt('プレイヤー名（16文字まで）',profile.name);if(next?.trim()){profile.name=next.trim().slice(0,16);saveProfile();renderProfile();}};
  }
  const diagnostics=document.createElement('div');diagnostics.className='home-diagnostics';const ver=document.createElement('span');ver.textContent='Ver.'+VERSION;diagnostics.append(ver,document.querySelector('#fps')!);root.append(diagnostics);
  const homeAlerts=document.createElement('div');homeAlerts.className='home-alerts';root.append(homeAlerts);
  for(const label of ['MISSION','PRESENT','NEWS']){const button=document.createElement('button');button.textContent=label;button.onclick=()=>{const panel=document.createElement('div');panel.className='ta-panel';const title=document.createElement('strong');title.textContent=label+' / 準備中';const back=document.createElement('button');back.textContent='BACK';back.onclick=()=>panel.remove();panel.append(title,back);root.append(panel);};homeAlerts.append(button);}
  function positionDiagnostics(){const r=profileButton.getBoundingClientRect();diagnostics.style.left=r.left+'px';diagnostics.style.top=(r.bottom+3)+'px';diagnostics.style.width=r.width+'px';root.style.setProperty('--home-menu-left',r.left+'px');root.style.setProperty('--home-menu-width',r.width+'px');root.style.setProperty('--home-menu-top',(r.bottom+20)+'px');}
  new ResizeObserver(positionDiagnostics).observe(profileButton);window.addEventListener('resize',positionDiagnostics);
  renderProfile();positionDiagnostics();profileButton.onclick=()=>{renderProfile();profilePanel.style.display='flex';};
  const ta=document.createElement('button');ta.textContent='モード選択';document.querySelector('nav')!.append(ta);
  const mode=document.createElement('div');mode.className='mode-panel';mode.style.display='none';root.append(mode);
  let modeOpen=false;let savedCamera=[145,5,5.8];let cameraMotion=0;let branchPath:string[]=[];const modeDisplays=new Map<HTMLElement,string>();function modeHome(show:boolean){for(const el of [document.querySelector('nav') as HTMLElement,garage,status as HTMLElement,profileButton,utility,diagnostics,homeAlerts]){if(!el)continue;if(show){el.style.display=modeDisplays.get(el)??'';}else{modeDisplays.set(el,el.style.display);el.style.display='none';}}}
  function closeMode(){if(!modeOpen)return;clearRivalScene();modeOpen=false;mode.style.display='none';modeHome(true);[yaw,pitch,dist]=savedCamera;moveModeCamera();}
  function screen(title:string,items:[string,()=>void][],back:()=>void){mode.classList.remove('course-full');mode.replaceChildren();const trail=document.createElement('div');trail.className='mode-trail';trail.textContent=['PLAY',...branchPath].join('  /  ');mode.append(trail);const h=document.createElement('h2');h.textContent=title;mode.append(h);const tree=document.createElement('div');tree.className='mode-tree';mode.append(tree);for(const [label,action] of items){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{branchPath.push(label);action();};tree.append(b);}const b=document.createElement('button');b.textContent='戻る';b.onclick=()=>{branchPath.pop();back();};b.className='mode-back';mode.append(b);}
  const unavailable=()=>screen('準備中',[['現在は未実装です',()=>{}]],showModes);
  function launchTA(id:string,night:boolean){document.documentElement.classList.add('race-page');location.search='?ta='+encodeURIComponent(selected)+'&course='+encodeURIComponent(id)+(night?'&night=1':'')+(new URLSearchParams(location.search).get('physics')==='legacy'?'&physics=legacy':'')+'&v='+VERSION+'&_='+Date.now();}
  function course(kind:string,initial=0){
    let index=initial;const entries=[['shiramine','白峰峠','SHIRAMINE'],['akina','秋名','AKINA']];
    const render=()=>{const [id,name,en]=entries[index];screen('COURSE SELECT',[],showModes);mode.classList.add('course-full');const panel=document.createElement('div');panel.style.cssText='display:grid;grid-template-columns:48px 1fr 48px;gap:12px;align-items:center;width:100%;flex:1;min-height:0';const hero=document.createElement('div');hero.style.cssText='background:linear-gradient(150deg,#263f46,#101b22);padding:18px;border-radius:8px;min-height:0';hero.innerHTML='<small>TOUGE NEXT / '+en+'　'+(index+1)+' / '+entries.length+'</small><h1 style="font:italic 900 clamp(28px,6vw,65px) sans-serif;margin:8px 0">'+name+'</h1><small>コース風景・マップ準備中</small>';const arrow=(delta:number)=>{const button=document.createElement('button');button.textContent=delta<0?'❮':'❯';button.setAttribute('aria-label',delta<0?'前のコース':'次のコース');button.style.cssText='font-size:26px;height:64px';button.onclick=()=>{index=(index+delta+entries.length)%entries.length;render();};return button;};panel.append(arrow(-1),hero,arrow(1));const confirm=document.createElement('button');confirm.textContent='決定 / SELECT';confirm.onclick=()=>selectTime(kind,id,name,()=>course(kind,index));hero.style.position='relative';hero.style.paddingBottom='58px';confirm.style.cssText='position:absolute;bottom:12px;left:50%;transform:translateX(-50%);min-width:140px;z-index:2';hero.append(confirm);mode.insertBefore(panel,mode.querySelector('.mode-back'));};render();
  }
  function selectTime(kind:string,id:string,name:string,back:()=>void){const enter=(night:boolean)=>{if(kind==='TA')launchTA(id,night);else parking(kind,id,name,night);};screen(name+' / TIME SELECT',[['DAY / 昼',()=>enter(false)],['NIGHT / 夜',()=>enter(true)]],back);mode.classList.add('course-full');}
  let rivalScene:pc.Entity|null=null;let restoreParking:(()=>void)|null=null;let parkingPools:string[][]=[];let rivalTick:((dt:number)=>void)|null=null;let rivalSerial=0;
  function clearRivalScene(){restoreParking?.();restoreParking=null;rivalSerial++;if(rivalTick){app.off('update',rivalTick);rivalTick=null;}rivalScene?.destroy();rivalScene=null;root.classList.remove('showroom-open');mode.classList.remove('rival-ui');mode.style.removeProperty('visibility');mode.style.removeProperty('pointer-events');mode.style.removeProperty('z-index');}
  function parking(kind:string,id:string,name:string,night:boolean){
    clearRivalScene();
    parkingPools=[2,3,2].map(count=>Object.keys(cars).filter(k=>k!==selected).map(k=>({k,r:Math.random()})).sort((a,b)=>a.r-b.r).slice(0,count).map(x=>x.k));screen(name+' / PARKING SELECT',[1,2,3].map(n=>['PARKING '+String(n).padStart(2,'0')+' / '+(kind==='ONLINE'?'通信準備中':parkingPools[n-1].length+' 人'),()=>{void rivals(kind,id,name,night,'PARKING '+n);}] as [string,()=>void]),()=>selectTime(kind,id,name,()=>course(kind,id==='akina'?1:0)));
  }
  async function rivals(kind:string,id:string,name:string,night:boolean,lot:string){
    clearRivalScene();const serial=rivalSerial;
    const back=()=>{clearRivalScene();parking(kind,id,name,night);};
    if(kind==='ONLINE'){screen(name+' / '+lot,[['オンラインロビー（通信準備中）',()=>{}]],back);return;}
    const pool=Object.keys(cars).filter(k=>k!==selected);
    const sample=(parkingPools[Number(lot.split(' ')[1])-1]??pool.slice(0,2)).map(k=>({k}));
    const keys=['iroha','reina','mana'] as const;
    const scene=new pc.Entity('Rival parking');app.root.addChild(scene);rivalScene=scene;scene.setPosition(300,0,0);
    const floor=new pc.Entity('Parking asphalt');floor.addComponent('render',{type:'box'});const material=new pc.StandardMaterial();material.diffuse=new pc.Color(.13,.14,.15);material.gloss=.12;material.update();floor.render!.meshInstances[0].material=material;scene.addChild(floor);floor.setLocalScale(30,.12,18);floor.setLocalPosition(6,-.06,0);
    const prop=(name:string,x:number,y:number,z:number,w:number,h:number,d:number,color:number[])=>{const e=new pc.Entity(name);e.addComponent('render',{type:'box'});const m=new pc.StandardMaterial();m.diffuse=new pc.Color(color[0],color[1],color[2]);m.update();e.render!.meshInstances[0].material=m;scene.addChild(e);e.setLocalPosition(x,y,z);e.setLocalScale(w,h,d);return e;};prop('Restroom',-5,1.4,5,4,2.8,3,[.53,.51,.46]);prop('Restroom roof',-5,2.9,5,4.4,.25,3.4,[.22,.24,.25]);prop('Restroom door',-5,1,3.48,.85,2,.08,[.18,.22,.23]);for(let i=0;i<2;i++){prop('Vending machine',-1+i*1.1,1,4,1,2,.75,[.75,.78,.8]);prop('Vending display',-1+i*1.1,1.4,3.61,.8,.65,.03,[.35,.55,.7]);}prop('View deck',7,.05,7,12,.2,3,[.36,.36,.34]);for(let i=0;i<12;i++){prop('Guardrail post',-8+i*2.5,.55,8.4,.12,1.1,.12,[.65,.67,.68]);}prop('Guardrail',5.75,.85,8.4,28,.22,.12,[.65,.67,.68]);for(let i=0;i<4;i++)prop('Parking line',-2+i*6,.012,0,.08,.025,5,[.8,.8,.76]);const oldSky=camera.camera!.clearColor.clone(),oldAmbient=app.scene.ambientLight.clone(),oldFog=app.scene.fog.color.clone(),oldSun=sun.light!.intensity;restoreParking=()=>{camera.camera!.clearColor=oldSky;app.scene.ambientLight=oldAmbient;app.scene.fog.color=oldFog;sun.light!.intensity=oldSun;};camera.camera!.clearColor=night?new pc.Color(.035,.055,.095):new pc.Color(.52,.69,.82);app.scene.ambientLight=night?new pc.Color(.19,.23,.31):new pc.Color(.38,.42,.46);app.scene.fog.color=camera.camera!.clearColor.clone();sun.light!.intensity=0;
    const seed=(n:number)=>{const v=Math.sin(n*127.1+31.7)*43758.5453;return v-Math.floor(v);};
    const shape=(name:string,type:'cone'|'sphere'|'cylinder',x:number,y:number,z:number,w:number,h:number,d:number,col:pc.Color)=>{const e=new pc.Entity(name);e.addComponent('render',{type});const m=new pc.StandardMaterial();m.diffuse=col;m.gloss=.05;m.update();e.render!.meshInstances[0].material=m;scene.addChild(e);e.setLocalPosition(x,y,z);e.setLocalScale(w,h,d);return e;};
    // Continuous terrain meshes: overlook cliff, valley and layered ridgelines.
    const terrain=(name:string,nx:number,nz:number,x0:number,z0:number,w:number,d:number,height:(x:number,z:number)=>number,tint:pc.Color)=>{const p:number[]=[],idx:number[]=[],colors:number[]=[];for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=x0+w*i/nx,z=z0+d*j/nz,y=height(x,z);p.push(x,y,z);const v=.72+.28*seed(i+j*(nx+1));colors.push(tint.r*v,tint.g*v,tint.b*v,1);}for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*(nx+1)+i;idx.push(k,k+nx+1,k+1,k+1,k+nx+1,k+nx+2);}const mesh=new pc.Mesh(app.graphicsDevice);mesh.setPositions(p);mesh.setNormals(pc.calculateNormals(p,idx));mesh.setColors(colors);mesh.setIndices(idx);mesh.update();const m=new pc.StandardMaterial();m.diffuse=new pc.Color(1,1,1);m.diffuseVertexColor=true;m.gloss=.02;m.cull=pc.CULLFACE_NONE;m.update();const e=new pc.Entity(name);e.addComponent('render',{meshInstances:[new pc.MeshInstance(mesh,m)]});scene.addChild(e);return e;};
    terrain('Exposed fractured cliff',48,18,-22,8.8,58,14,(x,z)=>-0.3-(z-8.8)*2.1+Math.sin(x*1.7)*Math.min(1,(z-8.8)*.4)+Math.sin(z*2+x*.4)*.65,new pc.Color(.37,.35,.31));
    terrain('Forested valley',64,48,-110,22,240,150,(x,z)=>-28+5*Math.sin(x*.08)+7*Math.cos(z*.065+x*.025)+3*Math.sin(x*.19+z*.12),new pc.Color(.19,.29,.20));
    for(let layer=0;layer<3;layer++){terrain('Layered mountain ridge '+layer,64,20,-180,65+layer*58,360,75,(x,z)=>-18+Math.sin((z-65-layer*58)/75*Math.PI)*(28+layer*9+12*Math.sin(x*.043+layer)+8*Math.cos(x*.081+layer*2)),new pc.Color(.18+layer*.055,.28+layer*.055,.27+layer*.065));}
    for(let i=0;i<24;i++){const x=-19+seed(i+700)*52,z=12+seed(i+800)*9,h=1+seed(i+900)*3;const rock=shape('Cliff outcrop','sphere',x,-(z-9)*1.7,z,h*1.4,h,h*.8,new pc.Color(.34,.32,.29));rock.setLocalEulerAngles(seed(i)*50,seed(i+2)*180,seed(i+4)*40);}
    for(let i=0;i<36;i++){const x=-26+seed(i+100)*65,z=13+seed(i+200)*14,h=3+seed(i+300)*5,y=-Math.min(24,(z-9)*1.8);shape('Tree trunk','cylinder',x,y+h*.25,z,.22,h*.55,.22,new pc.Color(.20,.15,.11));for(let j=0;j<3;j++)shape('Layered cedar','cone',x,y+h*(.48+j*.19),z,h*(.65-j*.15),h*.58,h*(.65-j*.15),new pc.Color(.08+seed(i+j)*.05,.17+seed(i+j)*.07,.10+seed(i+j)*.04));}
    for(let i=0;i<24;i++){prop('Deck timber plank',1+i*.5,.17,7,.47,.08,2.8,[.32,.25,.18]);}
    for(let i=0;i<13;i++){prop('Overlook fence upright',.8+i, .72,8.3,.07,1.2,.07,[.23,.25,.26]);}
    for(const y of [.4,.8,1.25])prop('Overlook fence rail',6.8,y,8.3,12.2,.07,.07,[.28,.3,.31]);
    for(let i=0;i<2;i++){const x=4+i*5;prop('Bench seat',x,.48,6.8,1.8,.1,.45,[.42,.29,.17]);prop('Bench back',x,.85,7.03,1.8,.45,.08,[.42,.29,.17]);for(const dx of [-.65,.65])prop('Bench leg',x+dx,.24,6.8,.09,.48,.35,[.19,.2,.21]);}
    for(let i=0;i<2;i++){const x=-1+i*1.1;for(let row=0;row<3;row++)for(let col=0;col<5;col++){const c=seed(row*5+col+i*15);prop('Vending drink',x-.32+col*.16,1.18+row*.19,3.585,.09,.13,.025,[.25+c*.6,.25+seed(col+row)*.5,.35+seed(col+2)*.5]);}prop('Vending collection hatch',x,.42,3.58,.55,.24,.035,[.08,.09,.1]);prop('Vending payment panel',x+.35,.91,3.57,.13,.28,.04,[.17,.18,.19]);}
    prop('Restroom concrete foundation',-5,.08,5,4.4,.16,3.4,[.42,.43,.43]);prop('Restroom window',-6.1,1.95,3.46,.85,.45,.06,[.17,.25,.28]);prop('Restroom entrance canopy',-5,2.35,3.05,2.2,.14,1.1,[.28,.3,.31]);prop('Restroom entrance step',-5,.08,3.12,1.4,.16,.65,[.45,.45,.43]);
    for(let i=0;i<2;i++){const x=-5+i*15;prop('Lamp pole',x,2.8,6,.12,5.6,.12,[.35,.38,.4]);prop('Lamp arm',x,5.5,5.5,.12,.12,1,[.35,.38,.4]);const bulb=prop('Lamp diffuser',x,5.42,5,.65,.12,.35,[.85,.9,1]);const bm=bulb.render!.meshInstances[0].material as pc.StandardMaterial;bm.emissive=new pc.Color(.8,.88,1);bm.emissiveIntensity=night?2:0;bm.update();if(night){const lamp=new pc.Entity('White parking lamp');scene.addChild(lamp);lamp.setLocalPosition(x,5.3,5);lamp.addComponent('light',{type:'omni',color:new pc.Color(.88,.94,1),intensity:2.5,range:14,castShadows:false});}}
    const tex=new pc.Texture(app.graphicsDevice,{width:128,height:128,format:pc.PIXELFORMAT_RGBA8,mipmaps:true});const pixels=tex.lock() as Uint8Array;for(let i=0;i<128*128;i++){const v=70+Math.floor(seed(i+500)*40);pixels[i*4]=v;pixels[i*4+1]=v;pixels[i*4+2]=v;pixels[i*4+3]=255;}tex.unlock();material.diffuseMap=tex;material.diffuseMapTiling=new pc.Vec2(18,12);material.diffuse=new pc.Color(.65,.65,.65);material.update();scene.on('destroy',()=>tex.destroy());
    const light=new pc.Entity('Parking light');scene.addChild(light);light.setEulerAngles(45,35,0);light.addComponent('light',{type:'directional',color:night?new pc.Color(.72,.8,1):new pc.Color(1,1,1),intensity:night?.35:1.2,castShadows:true,shadowDistance:30});
    root.classList.add('showroom-open');mode.classList.add('rival-ui');mode.style.setProperty('visibility','visible','important');mode.style.setProperty('pointer-events','auto','important');mode.style.zIndex='100';cameraMotion=0;let target=0,current=0;
    rivalTick=(dt:number)=>{current+=(target-current)*Math.min(1,dt*5);camera.setPosition(300+current-3.8,2.5,-8.2);camera.lookAt(300+current,1.25,1.2);};app.on('update',rivalTick);
    const show=()=>screen(name+' / '+lot,sample.map(({k},i)=>[characters[keys[i]].name+' / '+k,()=>{target=i*6;screen(characters[keys[i]].name+' / '+k,[['対戦準備中',()=>{}]],show);}] as [string,()=>void]),back);
    show();
    for(let i=0;i<sample.length;i++){try{const k=sample[i].k;const asset=await load(cars[k].url);if(serial!==rivalSerial)return;const driver=await load(characters[keys[i]].url);if(serial!==rivalSerial)return;const holder=new pc.Entity(k);scene.addChild(holder);holder.setLocalPosition(i*6,0,0);fitCar((asset.resource as {instantiateRenderEntity():pc.Entity}).instantiateRenderEntity(),holder,k);const personHolder=new pc.Entity('Rival driver');holder.addChild(personHolder);personHolder.setLocalPosition(1.6,0,-.3);const mesh=(driver.resource as {instantiateRenderEntity():pc.Entity}).instantiateRenderEntity();const origin=personHolder.getPosition().clone();personHolder.addChild(mesh);const bb=bounds(mesh);if(bb){const k=1.65/Math.max(.001,bb.halfExtents.y*2);mesh.setLocalScale(k,k,k);mesh.setLocalPosition(-(bb.center.x-origin.x)*k,-(bb.center.y-origin.y-bb.halfExtents.y)*k,-(bb.center.z-origin.z)*k);}for(const anim of mesh.findComponents('anim'))anim.enabled=false;await new Promise<void>(resolve=>setTimeout(resolve,150));}catch(e){console.warn('Rival asset',e);}}
  }
  function showModes(){branchPath=[];screen('SELECT MODE',[['ONLINE BATTLE',()=>course('ONLINE')],['RIVAL BATTLE',()=>course('CPU')],['TIME ATTACK',()=>course('TA')]],closeMode);}
  ta.onclick=()=>{if(modeOpen){closeMode();return;}closeGarage();savedCamera=[yaw,pitch,dist];modeOpen=true;modeHome(false);yaw=145;pitch=-7;dist=2.65;moveModeCamera();mode.style.display='flex';showModes();};
  const option=document.createElement('button');option.textContent='OPTION';document.querySelector('nav')!.append(option);option.onclick=()=>{const p=document.createElement('div');p.className='ta-panel';const b=document.createElement('button');b.textContent='操作配置';b.onclick=()=>{p.remove();controls(true);};p.append(b);const fxGroup=document.createElement('div');fxGroup.style.cssText='display:flex;gap:5px;align-items:center;flex-wrap:wrap';const fxTitle=document.createElement('span');fxTitle.textContent='描画方式';fxGroup.append(fxTitle);for(const [value,title] of [['normal','NORMAL'],['cinematic','CINEMATIC']]){const fx=document.createElement('button');fx.textContent=title;const active=value===(localStorage.getItem('next-render-mode')??'normal');fx.setAttribute('aria-pressed',String(active));if(active)fx.style.borderColor='#f86c3b';fx.onclick=()=>{localStorage.setItem('next-render-mode',value);location.reload();};fxGroup.append(fx);}p.append(fxGroup);const buildings=document.createElement('button');buildings.textContent='周辺建物: '+(localStorage.getItem('next-buildings')==='off'?'OFF':'ON');buildings.onclick=()=>{localStorage.setItem('next-buildings',localStorage.getItem('next-buildings')==='off'?'on':'off');location.reload();};p.append(buildings);const close=document.createElement('button');close.textContent='戻る';close.onclick=()=>p.remove();p.append(close);root.append(p);};
  const refresh=document.createElement('button');refresh.textContent='更新確認';document.querySelector('nav')!.append(refresh);refresh.onclick=()=>{void checkUpdate(true);};
  const hide=document.createElement('button');hide.textContent='HIDE';document.querySelector('nav')!.appendChild(hide);
  let hidden=false;
  const homeNav=document.querySelector('nav')!;homeNav.classList.add('home-nav');
  const utility=document.createElement('div');utility.className='home-utility';root.append(utility);
  const iconButton=(button:HTMLButtonElement,label:string,paths:string)=>{button.classList.add('utility-button');button.title=label;button.setAttribute('aria-label',label);button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+paths+'</svg>';utility.append(button);};
  const doorIcon='<path d="M5 21V3h11l3 3v15M3 21h18M9 21V5l7 2v14M13 13h.1"/>';
  const reset=document.querySelector('#reset') as HTMLButtonElement;
  iconButton(ride,'乗車・降車',doorIcon);
  ride.addEventListener('click',()=>{ride.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">'+doorIcon+'</svg>';});
  iconButton(reset,'カメラリセット','<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/>');
  iconButton(hide,'UI非表示','<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>');
  iconButton(option,'設定','<circle cx="12" cy="12" r="3"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3"/>');
  iconButton(refresh,'更新確認','<path d="M20 7a9 9 0 1 0 1 9M20 2v6h-6"/>');
  (document.querySelector('#left') as HTMLElement).style.display='none';(document.querySelector('#right') as HTMLElement).style.display='none';
  garage.style.cssText='';homeNav.append(garage);
  function shopDialog(title:string,message:string,action?:()=>void){const layer=document.createElement('div');layer.className='shop-dialog-layer';const dialog=document.createElement('section');dialog.className='shop-dialog';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');const h=document.createElement('strong');h.textContent=title;const body=document.createElement('p');body.textContent=message;const buttons=document.createElement('div');const close=document.createElement('button');close.textContent=action?'BACK':'OK';close.onclick=()=>layer.remove();buttons.append(close);if(action){const buy=document.createElement('button');buy.textContent='BUY';buy.className='primary';buy.onclick=()=>{layer.remove();action();};buttons.append(buy);}dialog.append(h,body,buttons);layer.append(dialog);root.append(layer);}
  function openShopMenu(){
    const existing=root.querySelector('.shop-directory');if(existing){existing.remove();return;}
    const anchor=Array.from(homeNav.querySelectorAll('button')).find(b=>b.textContent?.trim()==='SHOP');if(!anchor)return;
    const panel=document.createElement('section');panel.className='shop-directory';panel.style.cssText='position:fixed;z-index:21;display:flex;flex-direction:column;gap:5px;';root.append(panel);
    const position=()=>{const r=anchor.getBoundingClientRect();const width=Math.min(Math.max(r.width,125),Math.max(100,innerWidth-r.right-14));panel.style.width=width+'px';panel.style.left=Math.min(r.right+8,innerWidth-width-6)+'px';panel.style.top=Math.max(4,Math.min(r.top,innerHeight-panel.offsetHeight-6))+'px';};
    for(const name of ['CAR SHOP','CUSTOM SHOP','AVATAR SHOP','STYLE SHOP']){const b=document.createElement('button');b.className=anchor.className;b.style.cssText='width:100%;height:'+anchor.getBoundingClientRect().height+'px;display:flex;align-items:center;justify-content:space-between;text-align:left;padding:2px 10px;font-size:clamp(10px,1.5vw,14px);font-weight:900;font-style:italic;letter-spacing:.07em;background:linear-gradient(110deg,#243247e8,#101721b8);border:1px solid #78889b88;border-left:3px solid #f86c3b;color:#edf2fa;';b.textContent=name;const mark=document.createElement('span');mark.textContent=name==='CAR SHOP'?'›':'SOON';mark.style.cssText='font-size:9px;color:#aebbd1;font-style:normal';b.append(mark);b.disabled=name!=='CAR SHOP';if(b.disabled)b.style.opacity='.55';b.onclick=()=>{close();void openCarShop();};panel.append(b);}
    const outside=(e:PointerEvent)=>{if(!panel.contains(e.target as Node)&&!anchor.contains(e.target as Node))close();};
    const close=()=>{panel.remove();document.removeEventListener('pointerdown',outside);window.removeEventListener('resize',position);};
    position();document.addEventListener('pointerdown',outside);window.addEventListener('resize',position);
    anchor.addEventListener('click',()=>{if(!panel.isConnected){document.removeEventListener('pointerdown',outside);window.removeEventListener('resize',position);}},{once:true});
  }
  async function openCarShop(){if(root.querySelector('.car-shop'))return;
    const panel=document.createElement('div');panel.className='car-shop showroom-ui';root.append(panel);root.classList.add('showroom-open');
    const scene=new pc.Entity('Car showroom');app.root.addChild(scene);scene.setPosition(200,0,0);
    const tiles=mat([.48,.51,.55],.12,.65),wall=mat([.68,.71,.75],.05,.45),dark=mat([.12,.15,.19],.2,.5);
    const strip=mat([.9,.92,.96],0,.4);strip.emissive=new pc.Color(1,1,1);strip.emissiveIntensity=1.5;strip.update();
    box('showroom floor',[3,-.15,0],[19,.3,14],tiles,scene);
    box('rear wall',[3,2.5,5.5],[19,5,.25],wall,scene);
    box('entry pavement',[3,-.17,-9],[19,.25,5],dark,scene);
    for(const x of [-3.5,1.5])box('entrance pillar',[x,2,-6.6],[.28,4,.45],dark,scene);
    box('entrance lintel',[-1,3.85,-6.6],[5.3,.55,.55],dark,scene);
    box('entrance light',[-1,3.53,-6.6],[4.7,.08,.24],strip,scene);
    box('entry threshold',[-1,.015,-6.6],[4.8,.03,.3],dark,scene);
    for(const x of [-6.2,7.2])box('front facade',[x,2,-6.6],[5.3,4,.25],wall,scene);
    box('wall lower trim',[3,.35,5.3],[19,.7,.12],dark,scene);
    for(const x of [-6,-3,0,3,6,9,12]){box('wall column',[x,2.5,5.25],[.16,5,.22],dark,scene);box('ceiling strip',[x,4.6,0],[.15,.1,8],strip,scene);}
    for(const x of [0,6]){box('display bay',[x,.012,0],[4.8,.024,5.8],dark,scene);box('bay stripe',[x,.03,2.7],[4.5,.015,.06],strip,scene);}
    const light=new pc.Entity('Showroom key');light.addComponent('light',{type:'directional',intensity:.75,color:new pc.Color(1,.98,.95),castShadows:false});light.setEulerAngles(55,-35,0);scene.addChild(light);
    for(const x of [0,6]){const l=new pc.Entity('Display light');l.addComponent('light',{type:'omni',intensity:.9,range:12,color:new pc.Color(.95,.97,1)});scene.addChild(l);l.setLocalPosition(x,4,-2);}
    const names=['SR14','RB33'];let index=0,current=0,closed=false,ready=false;const oldAmbient=app.scene.ambientLight.clone(),oldClear=camera.camera!.clearColor.clone();app.scene.ambientLight=new pc.Color(.43,.43,.46);camera.camera!.clearColor=new pc.Color(.38,.42,.48);
    let entering=true,elapsed=0;
    const finishEntry=()=>{if(!entering||closed)return;entering=false;camera.setPosition(197.4,1.48,-4.15);camera.lookAt(200,.75,0);draw();};
    const tick=(dt:number)=>{if(entering){elapsed+=Math.min(dt,.1);const keys=[{t:0,p:new pc.Vec3(199,1.65,-11),l:new pc.Vec3(199,1.7,-3)},{t:1.7,p:new pc.Vec3(199,1.62,-6.1),l:new pc.Vec3(200,1.15,0)},{t:4,p:new pc.Vec3(197.4,1.48,-4.15),l:new pc.Vec3(200,.75,0)}];let k=elapsed<1.7?0:1;const f=Math.max(0,Math.min(1,(elapsed-keys[k].t)/(keys[k+1].t-keys[k].t)));const u=f*f*(3-2*f);camera.setPosition(new pc.Vec3().lerp(keys[k].p,keys[k+1].p,u));camera.lookAt(new pc.Vec3().lerp(keys[k].l,keys[k+1].l,u));if(elapsed>=4)finishEntry();return;}current+=(index*6-current)*Math.min(1,dt*5);camera.setPosition(200+current-2.6,1.48,-4.15);camera.lookAt(200+current,.75,0);};
    const close=()=>{closed=true;app.off('update',tick);scene.destroy();panel.remove();root.classList.remove('showroom-open');app.scene.ambientLight=oldAmbient;camera.camera!.clearColor=oldClear;updateCamera();};
    const draw=()=>{if(entering)return;panel.replaceChildren();const head=document.createElement('div');head.className='showroom-head';const title=document.createElement('strong');title.textContent='CAR SHOP / '+profile.money.toLocaleString()+' C';const back=document.createElement('button');back.textContent='BACK ×';back.onclick=()=>{close();openShopMenu();};head.append(title,back);panel.append(head);
    const arrows=document.createElement('div');arrows.className='showroom-arrows';for(const step of [1,-1]){const arrow=document.createElement('button');arrow.textContent=step>0?'‹':'›';arrow.disabled=!ready||index+step<0||index+step>=names.length;arrow.onclick=()=>{index+=step;draw();};arrows.append(arrow);}panel.append(arrows);
    const name=names[index];const footer=document.createElement('div');footer.className='showroom-footer';const info=document.createElement('strong');info.textContent=name+'  /  0'+(index+1)+' · 0'+names.length;const price=document.createElement('span');price.textContent=prices[name].toLocaleString()+' C';const buy=document.createElement('button');buy.textContent=!ready?'LOADING':owned.has(name)?'OWNED':'BUY';buy.disabled=!ready||owned.has(name);buy.onclick=()=>{if(profile.money<prices[name]){shopDialog('INSUFFICIENT FUNDS','所持Cが不足しています。必要額：'+prices[name].toLocaleString()+' C');return;}shopDialog('PURCHASE VEHICLE',name+' を '+prices[name].toLocaleString()+' C で購入しますか？',()=>{if(owned.has(name)||profile.money<prices[name])return;profile.money-=prices[name];owned.add(name);localStorage.setItem('next-owned-cars',JSON.stringify([...owned]));saveProfile();renderProfile();renderOwned();draw();shopDialog('PURCHASE COMPLETE',name+' がガレージに追加されました。');});};footer.append(info,price,buy);panel.append(footer);};
    const skip=document.createElement('button');skip.textContent='SKIP ›';skip.className='intro-skip';skip.style.cssText='position:absolute;left:max(12px,env(safe-area-inset-left));bottom:max(12px,env(safe-area-inset-bottom));font-size:11px;padding:6px 12px;';skip.onclick=finishEntry;panel.append(skip);app.on('update',tick);tick(0);
    try{for(let i=0;i<names.length;i++){const name=names[i],asset=await load(cars[name].url);if(closed)return;const holder=new pc.Entity(name+' display');scene.addChild(holder);const mesh=(asset.resource as {instantiateRenderEntity():pc.Entity}).instantiateRenderEntity();fitCar(mesh,holder,name);holder.setLocalPosition(i*6,.035,0);}ready=true;draw();}catch(e){if(!closed){close();shopDialog('LOAD ERROR','車両の読み込みに失敗しました。');}console.warn(e);}
  }
  for(const label of ['キャラ','ショップ','ガチャ','イベント']){const button=document.createElement('button');button.textContent=label;button.onclick=()=>{if(label==='ショップ'){openShopMenu();return;}if(label==='キャラ'){const panel=document.createElement('div');panel.className='character-page';const heading=document.createElement('h2');heading.textContent='CHARACTER / SELECT DRIVER';panel.append(heading);const list=document.createElement('div');list.className='character-list';panel.append(list);let pendingCharacter=character;const confirm=document.createElement('button');confirm.textContent='SELECT';confirm.disabled=true;for(const key of ['iroha','reina','mana'] as const){const item=document.createElement('button');item.className='character-choice';item.textContent=characters[key].name;item.classList.toggle('chosen',key===character);item.onclick=()=>{pendingCharacter=key;for(const x of Array.from(list.children))x.classList.toggle('chosen',x===item);confirm.disabled=key===character;};list.append(item);}confirm.onclick=()=>{localStorage.setItem('next-character',pendingCharacter);location.search='?home=1&v='+VERSION+'&_='+Date.now();};const back=document.createElement('button');back.textContent='BACK';back.onclick=()=>panel.remove();panel.append(confirm,back);root.append(panel);return;}const panel=document.createElement('div');panel.className='ta-panel';const title=document.createElement('strong');title.textContent=label+' / 準備中';const back=document.createElement('button');back.textContent='戻る';back.onclick=()=>panel.remove();panel.append(title,back);root.append(panel);};homeNav.append(button);}
  homeNav.append(ta);
  const menuIcons:Record<string,string>={
    'ガレージ':'<path d="M3 28V9L16 3l13 6v19M6 12h20v16M8 15h16M8 18h16"/><path d="M8 25l2-5h12l2 5v5h-3v-2H11v2H8z" fill="#172333"/><path d="M11 24h10M10 26h2m8 0h2"/>',
    'キャラ':'<circle cx="16" cy="9" r="5"/><path d="M6 29v-5c0-6 4-9 10-9s10 3 10 9v5M11 20l5 5 5-5"/>',
    'ショップ':'<path d="M2 4h5l4 17h15l4-13H8M12 25h14"/><circle cx="13" cy="28" r="2"/><circle cx="25" cy="28" r="2"/><path d="M13 12h12m-10 4h8"/>',
    'ガチャ':'<path d="M7 17a9 9 0 1 1 18 0v3H7zM9 20v9h14v-9M5 29h22M7 14h18"/><circle cx="12" cy="10" r="2"/><circle cx="20" cy="13" r="2"/><path d="M13 24h6m-3-2v4"/>',
    'イベント':'<path d="M5 7h22v22H5zM5 13h22M10 3v8M22 3v8"/><path d="m16 16 2 4 5 .5-4 3 1 4-4-2-4 2 1-4-4-3 5-.5z" fill="#f86c3b" stroke="none"/>',
    'モード選択':'<path d="M5 30V3M5 5c8-5 14 5 24 0v17c-10 5-16-5-24 0z"/><path d="M6 5l6-1v6l-6 1zm6 5 6 2v6l-6-2zm6-4 6 1v6l-6-1zm6 7 5-1v6l-5 1zM6 17l6-1v6l-6 1zm12 1 6 1v5l-6-1z" fill="currentColor" stroke="none"/>'
  };
  for(const button of Array.from(homeNav.querySelectorAll('button'))){const label=button.textContent||'';if(!menuIcons[label])continue;const icon=document.createElement('span');icon.className='home-menu-icon';icon.innerHTML='<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+menuIcons[label]+'</svg>';const caption=document.createElement('span');caption.textContent=({'ガレージ':'GARAGE','キャラ':'CHARACTER','ショップ':'SHOP','ガチャ':'GACHA','イベント':'EVENT','モード選択':'SELECT MODE'} as Record<string,string>)[label]??label;button.replaceChildren(icon,caption);}
(status as HTMLElement).style.display='none';
  const ui=Array.from(root.children).filter(e=>e!==canvas&&e.id!=='error') as HTMLElement[];
  const displays=new Map<HTMLElement,string>();
  hide.onclick=()=>{hidden=true;if(modeOpen)closeMode();closeGarage();for(const e of ui){displays.set(e,e.style.display);e.style.display='none';}};
  canvas.addEventListener('pointerdown',e=>{if(!hidden)return;hidden=false;for(const el of ui)el.style.display=displays.get(el)??'';e.stopImmediatePropagation();},{capture:true});
  let yaw=145,pitch=5,dist=5.8;let introActive=false;

  function bone(name:string){return model.findByName('mixamorig:'+name)??model.findByName('mixamorig'+name);}
  function manaStand(){const up=person.getRotation().transformVector(new pc.Vec3(0,1,0)),right=person.getRotation().transformVector(new pc.Vec3(1,0,0)),forward=person.getRotation().transformVector(new pc.Vec3(0,0,1));for(const side of ['Left','Right']){const a=bone(side+'Arm'),e=bone(side+'ForeArm');if(!a||!e)continue;const sign=Math.sign(a.getPosition().clone().sub(bone('Spine')?.getPosition()??person.getPosition()).dot(right))||1;aimBone(side+'Arm',side+'ForeArm',a.getPosition().clone().sub(up.clone().mulScalar(.30)).add(right.clone().mulScalar(sign*.07)),1);aimBone(side+'ForeArm',side+'Hand',e.getPosition().clone().sub(up.clone().mulScalar(.26)).add(forward.clone().mulScalar(.035)),1);}turnBone('Hips',forward,3);turnBone('Spine',forward,-5);turnBone('Head',forward,5);turnBone('Head',up,-7);const hips=bone('Hips');const feet=['Left','Right'].map(side=>{const foot=bone(side+'Foot');return {side,foot,target:foot?.getPosition().clone(),rotation:foot?.getRotation().clone()};});if(hips){const p=hips.getPosition().clone();hips.setPosition(p.add(right.clone().mulScalar(.035)).sub(up.clone().mulScalar(.025)));}for(const f of feet){if(!f.foot||!f.target||!f.rotation)continue;const sign=f.side==='Left'?1:-1;const target=f.target.clone().add(right.clone().mulScalar(sign*.045));if(f.side==='Right')target.add(forward.clone().mulScalar(.085));const thigh=bone(f.side+'UpLeg'),knee=bone(f.side+'Leg');if(thigh&&knee){const a=thigh.getPosition().clone(),l1=knee.getPosition().distance(a),l2=f.foot.getPosition().distance(knee.getPosition());const delta=target.clone().sub(a),d=pc.math.clamp(delta.length(),.01,l1+l2-.002),dir=delta.normalize();const along=(l1*l1-l2*l2+d*d)/(2*d);const bend=forward.clone().sub(dir.clone().mulScalar(forward.dot(dir))).normalize();const k=a.clone().add(dir.clone().mulScalar(along)).add(bend.mulScalar(Math.sqrt(Math.max(0,l1*l1-along*along))));aimBone(f.side+'UpLeg',f.side+'Leg',k,1);aimBone(f.side+'Leg',f.side+'Foot',target,1);f.foot.setRotation(f.rotation);turnBone(f.side+'Foot',up,sign*7);}}const a=bone('LeftArm'),e=bone('LeftForeArm'),hip=bone('Hips');if(a&&e&&hip){aimBone('LeftArm','LeftForeArm',a.getPosition().clone().sub(up.clone().mulScalar(.25)).add(right.clone().mulScalar(.12)),1);aimBone('LeftForeArm','LeftHand',hip.getPosition().clone().add(right.clone().mulScalar(.15)).add(up.clone().mulScalar(.08)).add(forward.clone().mulScalar(.12)),.8);}}
  function finishGesture(){if(gesture<0)return;for(const [n,q] of gestureBase)n.setLocalRotation(q);gestureBase.clear();gesture=-1;person.setLocalPosition(person.getLocalPosition().x,basePersonY,person.getLocalPosition().z);if(!seated){model.anim!.enabled=character!=='mana';if(idle)model.anim!.baseLayer?.play('ArmsCrossed');}idleWait=8+Math.random()*12;}
  function turnBone(name:string,axis:pc.Vec3,angle:number){const n=bone(name);if(!n)return;const q=new pc.Quat().setFromAxisAngle(axis,angle);n.setRotation(q.mul(n.getRotation().clone()));}
  function aimBone(name:string,child:string,target:pc.Vec3,w:number){const n=bone(name),c=bone(child);if(!n||!c)return;const a=c.getPosition().clone().sub(n.getPosition()).normalize(),b=target.clone().sub(n.getPosition()).normalize();const axis=new pc.Vec3().cross(a,b);if(axis.lengthSq()<1e-8)return;turnBone(name,axis.normalize(),Math.acos(pc.math.clamp(a.dot(b),-1,1))*180/Math.PI*w);}
  let manaIdleTime=0;const manaIdleBase=new Map<pc.GraphNode,pc.Quat>();function resetManaIdle(){for(const [n,q] of manaIdleBase)n.setLocalRotation(q);manaIdleBase.clear();}
  function swayMana(dt:number){manaIdleTime+=Math.min(dt,.1);const t=manaIdleTime;const right=person.getRotation().transformVector(new pc.Vec3(1,0,0)),forward=person.getRotation().transformVector(new pc.Vec3(0,0,1)),up=person.getRotation().transformVector(new pc.Vec3(0,1,0));for(const name of ['Spine','Spine1','Spine2','Head','LeftShoulder','RightShoulder','RightArm','LeftArm']){const n=bone(name);if(n&&!manaIdleBase.has(n))manaIdleBase.set(n,n.getLocalRotation().clone());}for(const [n,q] of manaIdleBase)n.setLocalRotation(q);const sway=Math.sin(t*.85),breath=Math.sin(t*1.65);turnBone('Spine',forward,2.5*sway);turnBone('Spine1',right,1.1*breath);turnBone('Spine2',up,1.8*Math.sin(t*.61));turnBone('Head',forward,-1.7*sway+.8*Math.sin(t*1.1));turnBone('Head',up,2.4*Math.sin(t*.49));turnBone('LeftShoulder',forward,.8*breath);turnBone('RightShoulder',forward,-.8*breath);turnBone('RightArm',forward,1.5*Math.sin(t*.85+.5));turnBone('LeftArm',right,.8*breath);}
  app.on('update',(dt:number)=>{if(character==='iroha'||seated||introActive||modeOpen||garageOpen||!person.enabled){if(gesture>=0&&!seated&&!introActive)finishGesture();if(seated)manaIdleBase.clear();else resetManaIdle();return;}if(gesture<0){idleWait-=dt;if(idleWait>0){if(character==='mana')swayMana(dt);return;}resetManaIdle();gesture=character==='mana'?[1,5,6,7,4][Math.floor(Math.random()*5)]:Math.floor(Math.random()*5);gestureTime=0;gestureBase.clear();for(const n of rest.keys())gestureBase.set(n,n.getLocalRotation().clone());basePersonY=person.getLocalPosition().y;model.anim!.enabled=false;}
  gestureTime+=Math.min(dt,.1);const duration=gesture===1?5:3.8;const u=gestureTime/duration;if(u>=1){finishGesture();return;}const w=Math.sin(Math.PI*Math.min(1,u))**2;for(const [n,q] of gestureBase)n.setLocalRotation(q);
  const up=car.getRotation().transformVector(new pc.Vec3(0,1,0)),right=person.getRotation().transformVector(new pc.Vec3(1,0,0)),forward=person.getRotation().transformVector(new pc.Vec3(0,0,1));
  if(gesture===0){const head=bone('Head');if(head){const d=car.getPosition().clone().sub(head.getPosition());const angle=Math.atan2(d.dot(right),d.dot(forward))*180/Math.PI;turnBone('Spine',up,pc.math.clamp(angle,-28,28)*w);turnBone('Head',up,pc.math.clamp(angle,-55,55)*w);turnBone('Head',right,12*w);}}
  else if(gesture===1){for(const side of ['Left','Right']){const shoulder=bone(side+'Arm');if(!shoulder)continue;const sign=side==='Left'?1:-1;const target=shoulder.getPosition().clone().add(up.clone().mulScalar(.65)).add(right.clone().mulScalar(sign*.22));aimBone(side+'Arm',side+'ForeArm',target,w);const elbow=bone(side+'ForeArm');if(elbow)aimBone(side+'ForeArm',side+'Hand',elbow.getPosition().clone().add(up.clone().mulScalar(.3)),w);}turnBone('Spine',right,-8*w);}
  else if(gesture===2){turnBone('Head',right,22*w);turnBone('Spine',right,7*w);turnBone('RightLeg',right,12*w);turnBone('RightFoot',right,-12*w);}
  else if(gesture===3){turnBone('Head',up,38*Math.sin(u*Math.PI*2)*w);turnBone('Spine',up,12*Math.sin(u*Math.PI*2)*w);}
  else if(gesture===5){const shoulder=bone('LeftArm'),elbow=bone('LeftForeArm'),head=bone('Head');if(shoulder&&elbow&&head){aimBone('LeftArm','LeftForeArm',shoulder.getPosition().clone().sub(up.clone().mulScalar(.25)).add(forward.clone().mulScalar(.18)),w);aimBone('LeftForeArm','LeftHand',head.getPosition().clone().sub(up.clone().mulScalar(.36)).add(forward.clone().mulScalar(.28)),w);turnBone('Head',right,22*w);}}
  else if(gesture===6){const head=bone('Head'),shoulder=bone('RightArm');if(head&&shoulder){aimBone('RightArm','RightForeArm',shoulder.getPosition().clone().add(right.clone().mulScalar(-.23)).add(forward.clone().mulScalar(.12)),w);aimBone('RightForeArm','RightHand',head.getPosition().clone().add(right.clone().mulScalar(-.12)),w);turnBone('Head',forward,7*w);}}
  else if(gesture===7){const left=bone('LeftHand'),shoulder=bone('RightArm');if(left&&shoulder){aimBone('RightArm','RightForeArm',shoulder.getPosition().clone().sub(up.clone().mulScalar(.24)).add(forward.clone().mulScalar(.15)),w);aimBone('RightForeArm','RightHand',left.getPosition().clone().add(up.clone().mulScalar(.04)),w);turnBone('Head',right,15*w);}}
  else{turnBone('Spine',forward,5*w);turnBone('Head',forward,-3*w);}
  });
  let lastInteraction=performance.now(),held=false;
  const wake=()=>{lastInteraction=performance.now();};
  window.addEventListener('pointerdown',()=>{held=true;wake();});
  window.addEventListener('pointerup',()=>{held=false;wake();});
  window.addEventListener('pointercancel',()=>{held=false;wake();});
  window.addEventListener('pointermove',()=>{if(held)wake();});
  window.addEventListener('wheel',wake);
  app.on('update',(dt:number)=>{if(!customOpen&&!introActive&&!cameraMotion&&!modeOpen&&!held&&performance.now()-lastInteraction>5000){yaw+=dt*7;pitch+=(5-pitch)*Math.min(1,dt*2);updateCamera();}});
  function moveModeCamera(){const from=camera.getPosition().clone(),rot=camera.getRotation().clone();updateCamera();const to=camera.getPosition().clone(),endRot=camera.getRotation().clone();camera.setPosition(from);camera.setRotation(rot);const token=++cameraMotion;let time=0;const tick=(dt:number)=>{if(cameraMotion!==token){app.off('update',tick);return;}time+=dt;const x=Math.min(1,time/.85),p=x*x*(3-2*x);camera.setPosition(new pc.Vec3().lerp(from,to,p));camera.setRotation(new pc.Quat().slerp(rot,endRot,p));if(x===1){app.off('update',tick);cameraMotion=0;lastInteraction=performance.now();}};app.on('update',tick);}
  function updateCamera(){if(root.classList.contains('showroom-open'))return;const a=yaw*Math.PI/180,b=pitch*Math.PI/180,t=new pc.Vec3(modeOpen?.35:0,modeOpen?.58:.8,modeOpen?-.65:0);const dir=new pc.Vec3(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b));let safe=dist;if(dir.z>0)safe=Math.min(safe,6.1/dir.z);camera.setPosition(t.clone().add(dir.mulScalar(safe)));camera.lookAt(t);}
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
  // Title and one-shot garage arrival cinematic.
  const title=document.createElement('div');title.className='title-screen';title.innerHTML='<div class="title-mark">TOUGE <em>NEXT</em><small>THE NEXT STAGE OF TOUGE BATTLE</small></div><button class="title-start">PRESS START</button><small class="title-version">VER. '+VERSION+'</small>';root.append(title);
  const homeDisplays=new Map<HTMLElement,string>();for(const el of ui){homeDisplays.set(el,el.style.display);el.style.display='none';}
  introActive=true;car.enabled=false;camera.setPosition(-7,2.1,-8);camera.lookAt(0,.8,2);
  const smooth=(v:number)=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v);};
  const startIntro=()=>{if(introActive&&!title.isConnected)return;title.remove();car.enabled=true;introActive=true;for(const el of ui){if(el.style.display!=='none'||!homeDisplays.has(el))homeDisplays.set(el,el.style.display);el.style.display='none';}homeDisplays.set(menu,'none');homeDisplays.set(mode,'none');const skip=document.createElement('button');skip.className='intro-skip';skip.textContent='SKIP »';root.append(skip);
    let elapsed=0,finished=false;const wheelNodes:{node:pc.GraphNode,rest:pc.Quat,position:pc.Vec3,center:pc.Vec3,axis:pc.Vec3,radius:number}[]=[];
    const meshes=(vehicle.findComponents('render') as pc.RenderComponent[]).flatMap(r=>r.meshInstances);
    const groups:pc.GraphNode[][]=[[],[],[],[]];const tires:pc.BoundingBox[][]=[[],[],[],[]];
    const invCar=car.getWorldTransform().clone().invert();
    for(const mi of meshes){const n=mi.node,label=n.name+' '+(mi.material?.name??'');let parent:pc.GraphNode|null=n;let wheel=false;
      if(selected==='RB33')wheel=/^Object_(46|47|48|49|54|55|56|57|61|62|63|64)$/.test(n.name);
      else if(selected==='RB34')wheel=/TNR_Rim87A|BrakeDisc_ForgedDrilled|TireBlur/i.test(label);else if(selected==='SR15')wheel=/Tire1A|BrakeDiscForgedDrilled|3DWheel3A/i.test(label);
      else {while(parent&&parent!==vehicle){if(selected==='SR14'?/^wheels_rb:3DWheel (Front|Rear) [LR]$/.test(parent.name):/^wheel$/i.test(parent.name)){wheel=true;break;}parent=parent.parent;}}
      if(!wheel||/caliper|calliper/i.test(label))continue;if(selected==='RB34'&&(mi.aabb.halfExtents.z>.6||mi.aabb.halfExtents.x>.5))continue;
      const p=invCar.transformPoint(mi.aabb.center);const i=(p.x>0?1:0)+(p.z>0?2:0);if(!groups[i].includes(n))groups[i].push(n);
      if(selected==='RB33'?/^Object_(46|47|48|49)$/.test(n.name):/tire|tyre/i.test(label))tires[i].push(mi.aabb.clone());
    }
    if(selected==='RB34'){
      const hubs=new Set<pc.GraphNode>();
      for(const mi of meshes){let n:pc.GraphNode|null=mi.node;while(n&&n!==vehicle){if(/^wheel$/i.test(n.name)&&n.parent&&/^W[1-4]$/.test(n.parent.name)){hubs.add(n);break;}n=n.parent;}}
      for(const n of hubs){const hub=n.parent!;const axis=new pc.Vec3(1,0,0);const worldAxis=hub.getWorldTransform().transformVector(axis).normalize();if(worldAxis.dot(car.getRotation().transformVector(new pc.Vec3(1,0,0)))<0)axis.mulScalar(-1);
        const pos=n.getLocalPosition().clone();const radius=.32;wheelNodes.push({node:n,rest:n.getLocalRotation().clone(),position:pos,center:pos.clone(),axis,radius});}
    }else if(selected==='SR14'){for(const n of groups.flat()){if(!n.parent)continue;let hub:pc.GraphNode|null=n;while(hub&&!/^wheels_rb:3DWheel (Front|Rear) [LR]$/.test(hub.name))hub=hub.parent;if(!hub)continue;const inv=n.parent.getWorldTransform().clone().invert();const center=inv.transformPoint(hub.getPosition());const worldAxis=hub.getWorldTransform().transformVector(new pc.Vec3(1,0,0)).normalize();if(worldAxis.dot(car.getRotation().transformVector(new pc.Vec3(1,0,0)))<0)worldAxis.mulScalar(-1);const axis=n.parent.getRotation().clone().invert().transformVector(worldAxis).normalize();wheelNodes.push({node:n,rest:n.getLocalRotation().clone(),position:n.getLocalPosition().clone(),center,axis,radius:.32});}}else for(let i=0;i<4;i++){const nodes=groups[i];if(!nodes.length)continue;let bb:pc.BoundingBox|undefined;for(const b of tires[i].length?tires[i]:meshes.filter(m=>nodes.includes(m.node)).map(m=>m.aabb)){if(!bb)bb=b.clone();else bb.add(b);}if(!bb)continue;
      const radius=Math.max(.15,bb.halfExtents.y);
      for(const n of nodes){if(!n.parent)continue;const inv=n.parent.getWorldTransform().clone().invert();const center=inv.transformPoint(bb.center);const axis=n.parent.getRotation().clone().invert().transformVector(car.getRotation().transformVector(new pc.Vec3(1,0,0))).normalize();wheelNodes.push({node:n,rest:n.getLocalRotation().clone(),position:n.getLocalPosition().clone(),center,axis,radius});}}
    person.enabled=false;car.setPosition(0,0,9.4);car.setEulerAngles(0,0,0);
    const finish=()=>{if(finished)return;finished=true;app.off('update',tick);setCenterShutter(0);car.setPosition(0,0,0);person.enabled=true;if(seated)pose();else stand();yaw=145;pitch=5;dist=5.8;updateCamera();introActive=false;lastInteraction=performance.now();skip.remove();for(const el of ui)el.style.display=homeDisplays.get(el)??'';};
    const tick=(dt:number)=>{elapsed+=Math.min(dt,.1);const open=smooth((elapsed-.35)/1.45),close=smooth((elapsed-5.4)/1.3);setCenterShutter(open*(1-close));const progress=smooth((elapsed-1.9)/3.4);car.setPosition(0,0,9.4*(1-progress));for(const assembly of vehicle.findByTag('custom-wheel')){const spin=assembly.findByName('Custom wheel spin');const radius=Number(assembly.tags.list().find(t=>t.startsWith('radius:'))?.slice(7))||.32;spin?.setLocalEulerAngles(-9.4*progress/radius*180/Math.PI,0,0);}for(const w of wheelNodes){const spin=-9.4*progress/w.radius*180/Math.PI;const q=new pc.Quat().setFromAxisAngle(w.axis,spin);w.node.setLocalRotation(q.clone().mul(w.rest));w.node.setLocalPosition(w.center.clone().add(q.transformVector(w.position.clone().sub(w.center))));}
      const a=145*Math.PI/180,b=5*Math.PI/180;const end=new pc.Vec3(Math.sin(a)*Math.cos(b)*5.8,.8+Math.sin(b)*5.8,Math.cos(a)*Math.cos(b)*5.8);
      const keys=[{t:0,p:new pc.Vec3(-7,2.1,-8),look:new pc.Vec3(0,.8,2)},{t:1.9,p:new pc.Vec3(-6,1.45,-3),look:new pc.Vec3(0,1.3,7)},{t:5.4,p:new pc.Vec3(-3.3,.5,-3.4),look:new pc.Vec3(0,.8,0)},{t:7.8,p:end,look:new pc.Vec3(0,.8,0)}];let k=0;while(k<keys.length-2&&elapsed>keys[k+1].t)k++;const u=smooth((elapsed-keys[k].t)/(keys[k+1].t-keys[k].t));camera.setPosition(new pc.Vec3().lerp(keys[k].p,keys[k+1].p,u));camera.lookAt(new pc.Vec3().lerp(keys[k].look,keys[k+1].look,u));
      if(elapsed>=7.8)finish();};skip.onclick=finish;app.on('update',tick);
  };title.querySelector('button')!.addEventListener('click',startIntro,{once:true});if(new URLSearchParams(location.search).has('home')){title.remove();car.enabled=true;introActive=false;person.enabled=true;car.setPosition(0,0,0);setCenterShutter(0);yaw=145;pitch=5;dist=5.8;updateCamera();lastInteraction=performance.now();for(const el of ui)el.style.display=homeDisplays.get(el)??'';const u=new URL(location.href);u.searchParams.delete('home');history.replaceState(null,'',u.toString());}

}
start().catch(fail);
