import {applyCustom,readCustom,editor,decalBounds,rb34CompleteAsset,reinaRivalCustom} from './custom';
import {characters,selectedCharacter} from './characters';
import * as pc from 'playcanvas';
import './style.css';
import {cars,fitCar,toonShade,irohaRivalPaint,hinataRivalPaint,rivalVehicleLights} from './cars';
import {cinematic,cinematicEnabled,realMode,animeMode,filmMode,characterMatte,naturalEnvironment,parkingEffects} from './fx';
import {seatPose} from './seat';
import {race,controls} from './ta';
import {sakuraMap,sakuraRoute,sakuraParking,sakuraLength,cherryTexture} from './sakuragasumi';
document.addEventListener('contextmenu',e=>e.preventDefault());document.addEventListener('selectstart',e=>e.preventDefault());document.addEventListener('dragstart',e=>e.preventDefault());document.addEventListener('selectionchange',()=>{const s=window.getSelection();if(s&&!s.isCollapsed)s.removeAllRanges();});
const root=document.querySelector<HTMLDivElement>('#app')!;
const canvas=document.createElement('canvas'); canvas.setAttribute('aria-label','3D garage view'); root.prepend(canvas);
const errorBox=document.querySelector<HTMLOutputElement>('#error')!;
function fail(error:unknown){document.getElementById('race-loading')?.remove();errorBox.style.display='block';errorBox.textContent='3D表示エラー: '+String(error);}
const VERSION='0.4.179';
// An explicit render query can open the requested inspection mode without changing the default on ordinary visits.
try{const u=new URL(location.href),mode=u.searchParams.get('render');if(mode==='normal'||mode==='cinematic'){localStorage.setItem('next-render-mode',mode);u.searchParams.delete('render');history.replaceState(null,'',u.href);}}catch{}
function newer(a:string,b:string){const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){const d=(x[i]||0)-(y[i]||0);if(d)return d>0;}return false;}
let checking=false;
async function checkUpdate(force=false){if(checking||document.documentElement.classList.contains('race-page')||new URLSearchParams(location.search).has('ta')||new URLSearchParams(location.search).has('physics'))return;checking=true;try{const res=await fetch('/touge-next/version.json?t='+Date.now(),{cache:'no-store'});if(!res.ok)throw new Error('version check');const data=await res.json();if(document.documentElement.classList.contains('race-page'))return;if(typeof data.version==='string'&&(newer(data.version,VERSION)||force)){if('caches' in window){for(const key of await caches.keys())if(key.startsWith('touge-next'))await caches.delete(key);}if(document.documentElement.classList.contains('race-page'))return;const u=new URL(location.href);u.searchParams.set('v',newer(data.version,VERSION)?data.version:VERSION);u.searchParams.set('_',String(Date.now()));location.replace(u.toString());}}catch(e){if(force)alert('更新確認に失敗しました');}finally{checking=false;}}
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
  if(realMode()&&!physicsTest){sun.light!.intensity=animeMode()?(raceName?1.15:1.35):(raceName?1.35:1.25);sun.light!.shadowDistance=raceName?75:24;cinematic(app,camera,!!raceName);naturalEnvironment(app,!!raceName);if(!raceName&&cinematicEnabled()){const sky=app.scene.layers.getLayerByName('Skybox');if(sky)sky.enabled=false;app.scene.skybox=null;app.scene.ambientLight=new pc.Color(.22,.25,.30);app.scene.exposure=.96;camera.camera!.clearColor=new pc.Color(.014,.021,.035);app.scene.fog.color=new pc.Color(.014,.021,.035);sun.light!.color=new pc.Color(.79,.86,1);sun.light!.intensity=.62;const garageFill=new pc.Entity('Night garage fill');app.root.addChild(garageFill);garageFill.setEulerAngles(35,-120,0);garageFill.addComponent('light',{type:'directional',color:new pc.Color(1,.89,.76),intensity:.30,castShadows:false});}if(!raceName&&!cinematicEnabled()){app.scene.ambientLight=new pc.Color(.19,.22,.27);app.scene.exposure=1;sun.light!.intensity=.72;camera.camera!.clearColor=new pc.Color(.017,.024,.041);}if(raceName&&cinematicEnabled()){sun.light!.numCascades=2;sun.light!.shadowDistance=80;sun.light!.normalOffsetBias=.025;}}
  const fill=new pc.Entity('fill-light');fill.addComponent('light',{type:'omni',intensity:animeMode()?.30:realMode()?.30:.85,range:10,color:new pc.Color(1,.4,.19)});fill.setPosition(-3,3,1);app.root.addChild(fill);
  function mat(rgb:[number,number,number],metal=.3,gloss=.7){const m=new pc.StandardMaterial();m.diffuse=new pc.Color(...rgb);m.useMetalness=true;m.metalness=metal;m.gloss=gloss;m.update();return m;}
  const floor=mat([.18,.18,.19],0,.38),body=mat([.16,.18,.23],.85,.9),glass=mat([.025,.05,.075],.4,.93),tire=mat([.012,.014,.017],.02,.2),alloy=mat([.28,.31,.35],.85,.9),orange=mat([.9,.2,.045],.3,.7);
  function box(name:string,pos:[number,number,number],scale:[number,number,number],m:pc.StandardMaterial,parent:pc.Entity=app.root){
    const e=new pc.Entity(name);e.addComponent('render',{type:'box',material:m,castShadows:true,receiveShadows:true});e.setLocalPosition(...pos);e.setLocalScale(...scale);parent.addChild(e);return e;
  }
  if(raceName){console.info('[TA] init',performance.timeOrigin);await race(app,camera,cars[raceName]?raceName:'RB33');await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));document.getElementById('race-loading')?.remove();return;}
  // Surface assets are shared and retained by the app; disposed parking materials never receive late callbacks.
  const surfaceMaps=new Map<string,Promise<pc.Texture|null>>(),fallbackMaps=new Map<string,[pc.Texture,pc.Texture]>();
  // Self-contained PBR fallback: seamless multiscale surface colour and height-derived tangent-space normals.
  const builtInSurface=(id:string):[pc.Texture,pc.Texture]=>{const cached=fallbackMaps.get(id);if(cached)return cached;const N=256,H=new Float32Array(N*N),col=new Uint8Array(N*N*4),norm=new Uint8Array(N*N*4);
    const hash=(x:number,y:number,k:number)=>{let n=Math.imul(x+93,374761393)^Math.imul(y+17,668265263)^Math.imul(k+11,1274126177);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;};
    const noise=(x:number,y:number,sx:number,sy:number,k:number)=>{const nx=N/sx,ny=N/sy,X=x/sx,Y=y/sy,ix=Math.floor(X),iy=Math.floor(Y),fx=X-ix,fy=Y-iy,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),wrap=(n:number,m:number)=>(n%m+m)%m;const p=hash(wrap(ix,nx),wrap(iy,ny),k),q=hash(wrap(ix+1,nx),wrap(iy,ny),k),r=hash(wrap(ix,nx),wrap(iy+1,ny),k),t=hash(wrap(ix+1,nx),wrap(iy+1,ny),k);return (p+(q-p)*u)*(1-v)+(r+(t-r)*u)*v;};
    const clamp=(v:number)=>Math.max(0,Math.min(255,v)),kind=id.toLowerCase();
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x,A=noise(x,y,64,64,1),B=noise(x,y,16,16,3),C=noise(x,y,4,4,7),D=hash(x,y,10);let r=85,g=85,b=85,h=0;
      if(kind.includes('asphalt')){const gravel=Math.pow(D,9),aggregate=Math.pow(Math.max(0,C-.48)*1.8,1.4),v=50+A*15+B*13+D*22+gravel*35;[r,g,b]=[v,v*.99,v*.97];h=.15*C+.08*D+.16*aggregate+.02*A;}
      else if(kind.includes('bark')){const w=x+8*Math.sin(y/N*6.283)+noise(x,y,64,64,8)*5;const stripe=noise(w,y,4,64,12),line=noise(w,y,2,128,13),split=Math.pow(1-Math.abs(stripe-.48)*2,8)*.40;const v=51+stripe*52+B*28+D*13-split*75;[r,g,b]=[v*1.14,v*.87,v*.61];h=.51*stripe+.23*line+.05*C-split;}
      else if(kind.includes('planks')){const w=x+8*Math.sin(y/N*6.283)+5*Math.sin(y/N*12.566+x/N*6.283),grain=noise(w,y,2,64,9),knot=Math.sin(w*.27+A*6+B*2),v=91+grain*39+knot*8+A*20+C*9;[r,g,b]=[v*1.12,v*.86,v*.58];h=.25*grain+.06*knot+.10*C;}
      else if(kind.includes('rock')){const ridge=Math.abs(Math.sin((x+y*.72)*Math.PI/32+A*6+B*3)),fracture=Math.pow(Math.max(0,1-ridge*3.7),3),moss=Math.max(0,(A*.65+B*.35-.55)*2);const v=82+A*33+B*37+C*24+D*9-fracture*36;[r,g,b]=[v*(1-moss*.19),v*(1+moss*.08),v*(.94-moss*.29)];h=.35*A+.46*B+.21*C-.23*fracture;}
      else if(kind.includes('ground')){const pebble=Math.max(0,(C*.7+D*.3-.60)*2),leaf=Math.max(0,(noise(x,y,8,4,14)-.62)*2.1),moss=Math.max(0,(A*.6+B*.4-.48)*1.7),v=57+A*27+B*29+C*18+pebble*28;[r,g,b]=[v*(1.12-moss*.24)+leaf*23,v*(.91+moss*.26)+leaf*12,v*(.63-moss*.12)];h=.16*A+.31*B+.22*C+.13*pebble+.06*leaf;}
      else if(kind.includes('roof')){const ridges=Math.pow(Math.abs(Math.sin(x/N*Math.PI*12)),1.8),seam=(y%32)<3?1:0,v=53+A*13+B*20+C*7+ridges*14-seam*19;[r,g,b]=[v*.92,v*.96,v];h=.28*ridges+.07*B-.15*seam;}
      else{const pit=Math.pow(1-D,10),efflo=Math.max(0,A+B-1.03)*28,v=116+A*28+B*19+C*11+D*12+efflo-pit*35;[r,g,b]=[v,v*.98,v*.94];h=.12*B+.09*C-.12*pit+.02*D;}
      H[i]=h;col.set([clamp(r),clamp(g),clamp(b),255],i*4);}
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const f=(X:number,Y:number)=>H[((Y+N)%N)*N+(X+N)%N],dx=(f(x-1,y)-f(x+1,y))*2.0,dy=(f(x,y-1)-f(x,y+1))*2.0,l=Math.hypot(dx,dy,1);norm.set([128+dx/l*127,128+dy/l*127,128+127/l,255],(y*N+x)*4);}
    const make=(data:Uint8Array)=>{const t=new pc.Texture(app.graphicsDevice,{width:N,height:N,format:pc.PIXELFORMAT_RGBA8,mipmaps:true,addressU:pc.ADDRESS_REPEAT,addressV:pc.ADDRESS_REPEAT});(t.lock() as Uint8Array).set(data);t.unlock();return t;};const pair:[pc.Texture,pc.Texture]=[make(col),make(norm)];fallbackMaps.set(id,pair);return pair;
  };
  const surface=(id:string,items:pc.StandardMaterial[],repeat:number,tint:[number,number,number],alive=()=>true,bump=.43)=>{const local=builtInSurface(id);const assign=(tex:pc.Texture,norm:boolean)=>{if(!alive())return;for(const m of items){if(norm){m.normalMap=tex;m.normalMapTiling=new pc.Vec2(repeat,repeat);m.bumpiness=bump;}else{m.diffuseMap=tex;m.diffuseMapTiling=new pc.Vec2(repeat,repeat);m.diffuse=new pc.Color(...tint);}m.update();}};assign(local[0],false);assign(local[1],true);
    for(const [suffix,norm] of [['Color',false],['NormalGL',true]] as const){const key=id+'_'+suffix;let p=surfaceMaps.get(key);if(!p){p=new Promise(resolve=>app.assets.loadFromUrl(import.meta.env.BASE_URL+'materials/'+id+'_1K-JPG_'+suffix+'.jpg','texture',(err,asset)=>{if(err||!asset){resolve(null);return;}const t=asset.resource as pc.Texture;t.addressU=t.addressV=pc.ADDRESS_REPEAT;resolve(t);}));surfaceMaps.set(key,p);}void p.then(t=>{if(t)assign(t,norm);});}};
  box('garage-floor',[0,-.18,0],[14,.3,13],floor);
  if(!physicsTest)surface('Asphalt001',[floor],5,[.85,.84,.83],()=>true,.32);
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
  const lampMat=mat([.83,.82,.78],0,.3);lampMat.emissive=new pc.Color(.93,.90,.82);lampMat.emissiveIntensity=.95;lampMat.update();
  box('parking asphalt',[0,-.36,0],[48,.3,48],pavement);surface('Asphalt001',[pavement],16,[.73,.72,.71],()=>true,.30);surface('Plaster001',[concrete],2,[.65,.64,.62],()=>true,.23);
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
    const l=new pc.Entity('Workshop exterior light');l.addComponent('light',{type:'omni',color:new pc.Color(.94,.91,.83),intensity:.95,range:9});l.setPosition(x,3.35,6.1);app.root.addChild(l);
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
  camera.camera!.clearColor=cinematicEnabled()?new pc.Color(.014,.021,.035):new pc.Color(.007,.011,.019);
  const tile=mat([.19,.20,.22],.05,.2),plaster=mat([.37,.35,.32],0,.25),metal=mat([.42,.43,.43],.3,.4);
  const facades=[mat([.55,.51,.46],.02,.25),mat([.40,.44,.49],.02,.25),mat([.49,.48,.45],.02,.25)];
  const district=new pc.Entity('Residential buildings');app.root.addChild(district);
  function materialMaps(id:string,materials:pc.StandardMaterial[],repeat:number){
    for(const [suffix,normal] of [['Color',false],['NormalGL',true]] as const){
      app.assets.loadFromUrl(import.meta.env.BASE_URL+'materials/'+id+'_1K-JPG_'+suffix+'.jpg','texture',(err,asset)=>{if(err||!asset)return;const tex=asset.resource as pc.Texture;tex.addressU=tex.addressV=pc.ADDRESS_REPEAT;for(const mat of materials){if(normal){mat.normalMap=tex;mat.normalMapTiling=new pc.Vec2(repeat,repeat);mat.bumpiness=.25;}else{mat.diffuseMap=tex;mat.diffuseMapTiling=new pc.Vec2(repeat,repeat);}mat.update();}});
    }
  }
  surface('Plaster001',facades,3,[.83,.82,.80],()=>true,.25);surface('RoofingTiles002',[tile],3,[.75,.75,.75],()=>true,.30);surface('Asphalt001',[roadMat,pavement],12,[.77,.76,.75],()=>true,.32);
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
  camera.camera!.clearColor=cinematicEnabled()?new pc.Color(.014,.021,.035):new pc.Color(.007,.011,.019);
  camera.camera!.farClip=130;
  const testButton=document.createElement('button');testButton.style.display='none';testButton.textContent='物理TEST';testButton.onclick=()=>{location.search='?physics=1';};document.querySelector('nav')!.appendChild(testButton);
  const car=new pc.Entity('R33');app.root.addChild(car);
  const seatAnchor=new pc.Entity('DriverSeat');car.addChild(seatAnchor);
  const person=new pc.Entity('Iroha');car.addChild(person);
  const status=document.querySelector('#status')!;
  const ride=document.createElement('button');ride.textContent='乗車';ride.disabled=true;document.querySelector('nav')!.appendChild(ride);
  const load=(url:string)=>url===cars.RB34.url?rb34CompleteAsset(app):new Promise<pc.Asset>((resolve,reject)=>app.assets.loadFromUrl(url,'container',(err,asset)=>err||!asset?reject(err):resolve(asset)));
  function bounds(e:pc.Entity){const all=e.findComponents('render') as pc.RenderComponent[];let result:pc.BoundingBox|undefined;for(const r of all)for(const m of r.meshInstances){if(!result)result=m.aabb.clone();else result.add(m.aabb);}return result;}
  function fit(e:pc.Entity,parent:pc.Entity,length:number,vertical:boolean){parent.addChild(e);const b=bounds(e);if(!b)return;const size=vertical?b.halfExtents.y*2:Math.max(b.halfExtents.x,b.halfExtents.z)*2;const k=length/Math.max(size,.001);e.setLocalScale(k,k,k);e.setLocalPosition(-b.center.x*k,-(b.center.y-b.halfExtents.y)*k,-b.center.z*k);}
  const carAsset=await load('https://raw.githubusercontent.com/sawacan/touge-battle/main/R33_itasha_light.glb');
  const prices:Record<string,number>={SR14:2000000,RB33:4000000};const owned=new Set<string>(['RB34','SR15']);try{for(const n of JSON.parse(localStorage.getItem('next-owned-cars')||'[]'))if(Object.prototype.hasOwnProperty.call(cars,n))owned.add(n);}catch{}let selected=localStorage.getItem('next-selected-car')||'RB34';if(!owned.has(selected))selected='RB34';
  let initialAsset=carAsset;try{if(selected!=='RB33')initialAsset=await load(cars[selected].url);}catch(e){console.warn('Saved car unavailable',e);selected='SR15';initialAsset=await load(cars[selected].url);}
  let vehicle=(initialAsset.resource as {instantiateRenderEntity():pc.Entity}).instantiateRenderEntity() as pc.Entity;fitCar(vehicle,car,selected);
  if(selected==='SR14'){const silver=mat([.82,.85,.9],animeMode()?.08:.65,animeMode()?.62:.88);toonShade(silver);for(const r of vehicle.findComponents('render') as pc.RenderComponent[]){r.receiveShadows=false;for(const mi of r.meshInstances)if(/M_CarPaint(?:Normal)?_Max/.test(mi.node.name))mi.material=silver;}}
  let character=selectedCharacter();let charAsset:pc.Asset;try{charAsset=await load(characters[character].url);}catch(e){console.warn('Character fallback',e);character='iroha';charAsset=await load(characters.iroha.url);localStorage.setItem('next-character','iroha');}
  const model=(charAsset.resource as {instantiateRenderEntity():pc.Entity}).instantiateRenderEntity() as pc.Entity;fit(model,person,1.65,true);
  const clips=(charAsset.resource as {animations?:pc.Asset[]}).animations??[];
  const idle=character==='mana'?undefined:character!=='iroha'?(clips.find(x=>/idle|stand|breath/i.test(x.name))??clips[0]):(clips.find(x=>x.name.includes('01a235df'))??clips[2]??clips[0]);
  model.addComponent('anim',{activate:true});
  if(idle)model.anim!.assignAnimation('ArmsCrossed',idle.resource as pc.AnimTrack);
  const steering=character==='hinata'?clips.find(x=>x.name==='SteeringPose'):undefined;if(steering)model.anim!.assignAnimation('HinataSteering',steering.resource as pc.AnimTrack);
  characterMatte(model);
  const idleExtras=clips.filter(c=>c!==idle&&/idle|stand|breath|look.?around|arms.?cross|hair|stretch/i.test(c.name)&&!/walk|run|sit|drive|jump|dance/i.test(c.name));
  for(const [i,c] of idleExtras.entries())model.anim!.assignAnimation('IdleExtra'+i,c.resource as pc.AnimTrack);
  let idleWait=8+Math.random()*12,idleRemaining=0;
  const rest=new Map<pc.GraphNode,pc.Quat>();const restPositions=new Map<pc.GraphNode,pc.Vec3>();
  function capture(n:pc.GraphNode){rest.set(n,n.getLocalRotation().clone());restPositions.set(n,n.getLocalPosition().clone());for(const c of n.children)capture(c);}
  capture(model);
  let gesture=-1,gestureTime=0;const gestureBase=new Map<pc.GraphNode,pc.Quat>();let basePersonY=0;
  let seated=false;
  function pose(){for(const [n,p] of restPositions)n.setLocalPosition(p);seatPose(car,seatAnchor,person,model,selected,rest);if(steering){model.anim!.enabled=true;model.anim!.baseLayer?.play('HinataSteering');app.once('postupdate',()=>{if(!seated)return;const hips=model.findByName('Hips');if(hips)person.setPosition(seatAnchor.getPosition().clone().sub(hips.getPosition()).add(person.getPosition()));});}}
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
  function screen(title:string,items:[string,()=>void][],back:()=>void){mode.style.cssText='';mode.classList.remove('course-full');mode.replaceChildren();const trail=document.createElement('div');trail.className='mode-trail';trail.textContent=['PLAY',...branchPath].join('  /  ');mode.append(trail);const h=document.createElement('h2');h.textContent=title;mode.append(h);const tree=document.createElement('div');tree.className='mode-tree';mode.append(tree);for(const [label,action] of items){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{branchPath.push(label);action();};tree.append(b);}const b=document.createElement('button');b.textContent='戻る';b.onclick=()=>{branchPath.pop();back();};b.className='mode-back';mode.append(b);}
  const unavailable=()=>screen('準備中',[['現在は未実装です',()=>{}]],showModes);
  function launchTA(id:string,night:boolean,rival?:{car:string;driver:string}){document.documentElement.classList.add('race-page');location.search='?ta='+encodeURIComponent(selected)+'&course='+encodeURIComponent(id)+(night?'&night=1':'')+(new URLSearchParams(location.search).get('physics')==='legacy'?'&physics=legacy':'')+(rival?'&rival='+encodeURIComponent(rival.car)+'&rivalDriver='+encodeURIComponent(rival.driver):'')+'&v='+VERSION+'&_='+Date.now();}
  function course(kind:string,initial=0,initialNight=false){
    let index=initial,night=initialNight,timePhase=false;const entries=[['shiramine','白峰峠','SHIRAMINE'],['sakuragasumi','桜霞峠','SAKURAGASUMI']];
    const render=()=>{const [id,name,en]=entries[index];screen('COURSE SELECT',[],showModes);mode.classList.add('course-full');mode.style.cssText='position:absolute;inset:0;width:100%;height:100%;max-width:none;background:#061019;padding:0;overflow:hidden;display:block';mode.replaceChildren();
      const preview=document.createElement('iframe');preview.title='コースプレビュー';const previewUrl=()=>'?ta='+encodeURIComponent(selected)+'&course='+id+'&preview=1'+(timePhase&&night?'&night=1':'')+'&v='+VERSION;preview.src=previewUrl();preview.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:0;pointer-events:none';mode.append(preview);
      const shade=document.createElement('div');shade.style.cssText='position:absolute;inset:0;background:linear-gradient(90deg,#08121feb 0%,#08121fbc 30%,#08121f33 51%,transparent 74%),linear-gradient(0deg,#050a12b0,transparent 23%);pointer-events:none';mode.append(shade);
      const top=document.createElement('div');top.style.cssText='position:absolute;left:4%;right:4%;top:4%;display:flex;justify-content:space-between;align-items:center;color:#e5edf7;font:700 clamp(10px,2vw,15px) system-ui;letter-spacing:.13em';top.innerHTML='<span>TOUGE NEXT　/　COURSE SELECT</span>';
      const times=document.createElement('div');times.setAttribute('role','group');times.setAttribute('aria-label','走行時間帯');times.style.cssText='position:absolute;right:4%;top:32%;display:none;gap:10px;align-items:center;z-index:3;padding:12px;background:#0d1728d9;border:1px solid #526478;border-left:3px solid #f86c3b';
      const sunIcon='<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M4.9 4.9l2.1 2.1m10 10 2.1 2.1m0-14.2-2.1 2.1m-10 10-2.1 2.1"/></svg>';
      const moonIcon='<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.3 15.2A8.8 8.8 0 0 1 8.8 3.7 8.9 8.9 0 1 0 20.3 15.2Z"/><path d="M17 3v4m-2-2h4m2 4v2m-1-1h2"/></svg>';
      const timeButtons=[false,true].map(value=>{const btn=document.createElement('button');btn.type='button';btn.title=value?'夜':'昼';btn.setAttribute('aria-label',btn.title);btn.innerHTML=(value?moonIcon:sunIcon)+'<span style="font-size:clamp(11px,1.7vw,15px);letter-spacing:.04em">'+btn.title+'</span>';btn.style.cssText='width:clamp(82px,13vw,145px);height:clamp(62px,14vh,100px);padding:8px;display:flex;flex-direction:column;gap:7px;align-items:center;justify-content:center;border:1px solid #516477;border-radius:5px;box-shadow:inset 0 0 12px #192c3b;touch-action:manipulation';btn.onclick=()=>{if(night===value)return;night=value;paintTimes();preview.src=previewUrl();};times.append(btn);return btn;});
      function paintTimes(){timeButtons.forEach((btn,i)=>{const active=night===(i===1);btn.setAttribute('aria-pressed',String(active));btn.style.background=active?'linear-gradient(150deg,#97512d,#49291e)':'linear-gradient(150deg,#203040,#101a26)';btn.style.color=active?'#ffdfb7':'#b4c7da';btn.style.borderColor=active?'#f58b59':'#516477';});}paintTimes();mode.append(top,times);
      const info=document.createElement('div');info.style.cssText='position:absolute;left:4%;top:16%;bottom:18%;width:36%;max-width:320px;display:flex;flex-direction:column;align-items:flex-start;color:#fff;border-left:3px solid #d0e5ff;padding-left:12px;box-sizing:border-box';info.innerHTML='<small style="color:#b9cade;letter-spacing:.18em;font-size:clamp(10px,2vw,14px)">'+en+'</small><h1 style="font:900 clamp(23px,5.4vw,52px)/1.1 system-ui;margin:3px 0 5px;text-shadow:0 3px 10px #000">'+name+'</h1><svg viewBox="0 0 170 170" style="width:auto;max-width:100%;height:100%;min-height:0;flex:1;overflow:visible"><polyline points="10.0,126.7 12.2,123.7 13.9,120.3 15.0,116.6 18.4,114.9 21.6,111.6 24.2,107.1 25.7,101.8 27.4,97.0 30.4,93.0 34.3,89.1 37.9,85.0 41.0,80.3 42.5,75.8 43.5,71.3 44.2,67.0 43.3,63.7 39.7,60.9 34.9,58.4 30.6,56.0 26.6,55.3 25.1,53.4 26.6,50.8 29.6,48.2 33.4,47.0 37.5,46.3 41.2,46.3 45.0,47.2 47.4,46.3 50.6,47.6 54.3,47.2 58.4,47.2 62.4,46.8 65.5,45.5 67.4,43.1 66.9,39.7 65.9,36.7 65.9,33.6 64.6,31.5 60.9,30.8 56.9,30.4 53.2,28.3 49.8,25.3 47.2,22.3 46.1,20.5 47.2,19.2 49.1,19.5 52.5,21.4 56.0,22.0 58.6,21.2 62.2,19.2 65.9,18.0 69.7,18.2 73.0,19.4 75.3,19.9 77.1,17.5 78.6,13.7 79.6,10.7 81.4,10.0 82.9,12.1 83.3,15.6 83.3,19.7 83.7,24.4 85.2,26.8 87.8,30.0 90.4,33.6 92.1,37.1 93.8,39.4 94.0,42.0 92.9,45.2 92.3,48.3 92.9,51.3 94.0,54.3 93.2,57.9 92.5,60.7 94.2,63.7 96.4,67.0 97.7,70.6 100.3,72.8 101.5,75.1 100.3,78.1 98.5,81.3 97.2,84.4 96.4,87.4 97.5,89.5 100.9,91.5 103.0,94.2 105.2,96.8 107.8,96.6 111.0,94.9 114.4,95.7 117.5,94.5 119.8,91.9 121.8,88.2 123.5,87.2 124.8,88.7 124.7,91.4 123.5,94.9 121.8,98.8 120.2,102.2 120.3,104.5 119.8,107.4 120.3,109.5 122.4,110.4 125.6,110.8 129.0,112.7 132.3,115.5 135.7,117.4 138.9,116.0 141.3,116.4 142.6,118.5 143.0,122.2 143.0,125.8 144.5,128.2 147.1,130.1 149.2,129.9 152.1,128.0 155.0,126.5 157.0,127.5 159.3,129.9 159.6,133.6 160.0,136.1" fill="none" stroke="#17283a" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><polyline points="10.0,126.7 12.2,123.7 13.9,120.3 15.0,116.6 18.4,114.9 21.6,111.6 24.2,107.1 25.7,101.8 27.4,97.0 30.4,93.0 34.3,89.1 37.9,85.0 41.0,80.3 42.5,75.8 43.5,71.3 44.2,67.0 43.3,63.7 39.7,60.9 34.9,58.4 30.6,56.0 26.6,55.3 25.1,53.4 26.6,50.8 29.6,48.2 33.4,47.0 37.5,46.3 41.2,46.3 45.0,47.2 47.4,46.3 50.6,47.6 54.3,47.2 58.4,47.2 62.4,46.8 65.5,45.5 67.4,43.1 66.9,39.7 65.9,36.7 65.9,33.6 64.6,31.5 60.9,30.8 56.9,30.4 53.2,28.3 49.8,25.3 47.2,22.3 46.1,20.5 47.2,19.2 49.1,19.5 52.5,21.4 56.0,22.0 58.6,21.2 62.2,19.2 65.9,18.0 69.7,18.2 73.0,19.4 75.3,19.9 77.1,17.5 78.6,13.7 79.6,10.7 81.4,10.0 82.9,12.1 83.3,15.6 83.3,19.7 83.7,24.4 85.2,26.8 87.8,30.0 90.4,33.6 92.1,37.1 93.8,39.4 94.0,42.0 92.9,45.2 92.3,48.3 92.9,51.3 94.0,54.3 93.2,57.9 92.5,60.7 94.2,63.7 96.4,67.0 97.7,70.6 100.3,72.8 101.5,75.1 100.3,78.1 98.5,81.3 97.2,84.4 96.4,87.4 97.5,89.5 100.9,91.5 103.0,94.2 105.2,96.8 107.8,96.6 111.0,94.9 114.4,95.7 117.5,94.5 119.8,91.9 121.8,88.2 123.5,87.2 124.8,88.7 124.7,91.4 123.5,94.9 121.8,98.8 120.2,102.2 120.3,104.5 119.8,107.4 120.3,109.5 122.4,110.4 125.6,110.8 129.0,112.7 132.3,115.5 135.7,117.4 138.9,116.0 141.3,116.4 142.6,118.5 143.0,122.2 143.0,125.8 144.5,128.2 147.1,130.1 149.2,129.9 152.1,128.0 155.0,126.5 157.0,127.5 159.3,129.9 159.6,133.6 160.0,136.1" fill="none" stroke="#d0e4f4" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="10" cy="126.7" r="4" fill="#7cd9be"/><circle cx="160" cy="136.1" r="4" fill="#ee9964"/></svg><small style="color:#b9cade;font-size:clamp(9px,1.7vw,13px)">山岳コース</small>';if(id==='sakuragasumi'){const p=sakuraMap(),svg=info.querySelector('svg')!,poly=svg.querySelector('polyline')!,dots=svg.querySelectorAll('circle');poly.setAttribute('points',p.map(a=>a.map(x=>x.toFixed(1)).join(',')).join(' '));for(const [i,at] of [[0,p[0]],[1,p[p.length-1]]] as [number,number[]][]){dots[i].setAttribute('cx',String(at[0]));dots[i].setAttribute('cy',String(at[1]));}for(const pa of sakuraParking){const c=document.createElementNS('http://www.w3.org/2000/svg','circle');c.setAttribute('cx',String(p[pa.index][0]));c.setAttribute('cy',String(p[pa.index][1]));c.setAttribute('r','2.5');c.setAttribute('fill','#f9c3ce');svg.append(c);}const details=info.querySelector('small:last-child')!;details.textContent='山岳コース　/　約'+(sakuraLength/1000).toFixed(1)+' km　/　最高720 m';}mode.append(info);
      const actions=document.createElement('div');actions.style.cssText='position:absolute;left:4%;right:4%;bottom:4%;display:flex;gap:8px;align-items:center';const button=(label:string,fn:()=>void)=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;b.style.cssText='min-height:34px;padding:6px 15px;font-weight:750';return b;};const backButton=button('戻る',()=>{if(timePhase){timePhase=false;render();}else showModes();});actions.append(backButton);if(entries.length>1&&!timePhase){actions.append(button('◀',()=>{index=(index+entries.length-1)%entries.length;render();}),button('▶',()=>{index=(index+1)%entries.length;render();}));}const select=button('決定　/　SELECT',()=>{if(!timePhase){timePhase=true;top.innerHTML='<span>TOUGE NEXT　/　TIME SELECT</span>';times.style.display='flex';if(night)preview.src=previewUrl();return;}if(kind==='TA')launchTA(id,night);else parking(kind,id,name,night);});select.style.marginLeft='auto';select.style.background='#dce9f3';select.style.color='#10263a';actions.append(select);mode.append(actions);if(timePhase){top.innerHTML='<span>TOUGE NEXT　/　TIME SELECT</span>';times.style.display='flex';}
    };render();
  }
  let rivalScene:pc.Entity|null=null;let restoreParking:(()=>void)|null=null;let parkingPools:string[][]=[];let parkingCharacters:(keyof typeof characters)[][]=[];let parkingSlots:number[][]=[];let parkingPoses:number[][]=[];let rivalTick:((dt:number)=>void)|null=null;let rivalSerial=0;
  function clearRivalScene(){restoreParking?.();restoreParking=null;rivalSerial++;if(rivalTick){app.off('update',rivalTick);rivalTick=null;}rivalScene?.destroy();rivalScene=null;root.classList.remove('showroom-open');mode.classList.remove('rival-ui');mode.style.cssText='';}
  function parking(kind:string,id:string,name:string,night:boolean){
    parkingPools=[[],[],[],[],[]];parkingCharacters=[[],[],[],[],[]];parkingSlots=[[],[],[],[],[]];parkingPoses=[[],[],[],[],[]];const fixedCars:Record<keyof typeof characters,string>={iroha:'SR14',reina:'RB34',mana:'RB33',hinata:'SR15'};const vacant=[0,1,2,3,4];for(const key of ['iroha','reina','mana','hinata'] as const){const lot=id==='sakuragasumi'?vacant.splice(Math.floor(Math.random()*vacant.length),1)[0]:Math.floor(Math.random()*5);parkingPools[lot].push(fixedCars[key]);parkingCharacters[lot].push(key);const slots=[0,1,2,3].filter(x=>!parkingSlots[lot].includes(x));parkingSlots[lot].push(slots[Math.floor(Math.random()*slots.length)]);parkingPoses[lot].push(new URLSearchParams(location.search).get('rivalPose')==='pocket'?.96:Math.random());}
    void rivals(kind,id,name,night,'PARKING 1',true);
  }
  // Pick one rigged pose per rival on arrival; keep it stable while browsing the lot.
  function poseRivalDriver(personHolder:pc.Entity,mesh:pc.Entity,holder:pc.Entity,carModel:pc.Entity,roll:number,crossed?:pc.Asset,driverKey?:keyof typeof characters){
    const reina=driverKey==='reina',hinata=driverKey==='hinata';let pose=Math.min(4,Math.floor((roll??0)*5));const carBB=bounds(carModel),origin=holder.getPosition(),edge=carBB?carBB.center.x+carBB.halfExtents.x-origin.x:.92;
    personHolder.setLocalPosition(edge+(pose===2?.20:pose===4?.34:.36),0,pose===2?.43:-.30);
    personHolder.setLocalEulerAngles(0,pose===2?174:160,0);
    // Evaluate the actual visible car's collision envelope at the ankles, knees,
    // thighs and feet, with margin for shoes/clothes. Never use the hip alone.
    const bones:pc.GraphNode[]=[];const collect=(n:pc.GraphNode)=>{bones.push(n);n.children.forEach(collect);};collect(mesh);
    const find=(suffix:string)=>bones.find(n=>n.name.toLowerCase().replace(/[^a-z]/g,'').endsWith(suffix.toLowerCase()));
    // Rasterize the actual side mesh into a small y/z depth profile. A whole
    // mesh's bounding box can include the mirror, wing and wheel arch even where
    // the door is recessed; that was pushing the character too far away.
    const panels:pc.BoundingBox[]=[],step=.045,yMin=-.18,zMin=-1.12,ny=42,nz=51,profile=new Float32Array(ny*nz);profile.fill(-Infinity);let samples=0;
    const put=(iy:number,iz:number,x:number)=>{if(iy<0||iy>=ny||iz<0||iz>=nz||x<origin.x+.30)return;const idx=iy*nz+iz;if(!Number.isFinite(profile[idx]))samples++;profile[idx]=Math.max(profile[idx],x);};
    const mark=(x:number,y:number,z:number)=>put(Math.floor((y-yMin)/step),Math.floor((z-zMin)/step),x);
    for(const r of carModel.findComponents('render') as pc.RenderComponent[])if(r.enabled)for(const mi of r.meshInstances)if(mi.visible&&mi.mesh){
      const bb=mi.aabb,c=bb.center,h=bb.halfExtents;if(c.x+h.x<=origin.x+.30||Math.abs(c.z-origin.z)>h.z+1.25||c.y+h.y<origin.y-.15||c.y-h.y>origin.y+1.7)continue;panels.push(bb.clone());
      const vs:number[]=[],ix:number[]=[];mi.mesh.getPositions(vs);mi.mesh.getIndices(ix);if(!vs.length)continue;const wt=mi.node.getWorldTransform(),w=new pc.Vec3(),p=new pc.Vec3();const v=new Float32Array(vs.length);
      for(let k=0;k<vs.length;k+=3){p.set(vs[k],vs[k+1],vs[k+2]);wt.transformPoint(p,w);v[k]=w.x;v[k+1]=w.y-origin.y;v[k+2]=w.z-origin.z;mark(w.x,v[k+1],v[k+2]);}
      const n=ix.length||vs.length/3;
      for(let k=0;k+2<n;k+=3){const ia=(ix.length?ix[k]:k)*3,ib=(ix.length?ix[k+1]:k+1)*3,ic=(ix.length?ix[k+2]:k+2)*3;const ax=v[ia],ay=v[ia+1],az=v[ia+2],bx=v[ib],by=v[ib+1],bz=v[ib+2],cx=v[ic],cy=v[ic+1],cz=v[ic+2];if(Math.max(ax,bx,cx)<origin.x+.30)continue;
        const y0=Math.max(0,Math.floor((Math.min(ay,by,cy)-yMin)/step)),y1=Math.min(ny-1,Math.floor((Math.max(ay,by,cy)-yMin)/step)),z0=Math.max(0,Math.floor((Math.min(az,bz,cz)-zMin)/step)),z1=Math.min(nz-1,Math.floor((Math.max(az,bz,cz)-zMin)/step));if(y0>y1||z0>z1)continue;
        if(y0===y1&&z0===z1){put(y0,z0,Math.max(ax,bx,cx));continue;}
        const dy=by-ay,dz=bz-az,ey=cy-ay,ez=cz-az,det=dy*ez-dz*ey;
        for(let iy=y0;iy<=y1;iy++)for(let iz=z0;iz<=z1;iz++){if(Math.abs(det)<1e-9){put(iy,iz,Math.max(ax,bx,cx));continue;}const py=yMin+(iy+.5)*step-ay,pz=zMin+(iz+.5)*step-az,u=(py*ez-pz*ey)/det,q=(dy*pz-dz*py)/det;if(u>=-.035&&q>=-.035&&u+q<=1.035)put(iy,iz,ax+(bx-ax)*u+(cx-ax)*q);}
      }
    }
    const lower=['left','right'].map(side=>({hip:find(side+'upleg')??find(side+'thigh'),knee:find(side+'leg')??find(side+'lowerleg')??find(side+'calf'),foot:find(side+'foot'),toe:find(side+'toebase')??find(side+'toe')}));
    const sideAt=(p:pc.Vec3,r:number,precise=false)=>{let limit=-Infinity;if(samples){
      const y=p.y-origin.y,z=p.z-origin.z;
      const y0=Math.max(0,Math.floor((y-r-yMin)/step)),y1=Math.min(ny-1,Math.floor((y+r-yMin)/step)),z0=Math.max(0,Math.floor((z-r-zMin)/step)),z1=Math.min(nz-1,Math.floor((z+r-zMin)/step));
      for(let iy=y0;iy<=y1;iy++)for(let iz=z0;iz<=z1;iz++){const x=profile[iy*nz+iz];if(!Number.isFinite(x))continue;const dy=Math.max(0,Math.abs(y-(yMin+(iy+.5)*step))-step*.5),dz=Math.max(0,Math.abs(z-(zMin+(iz+.5)*step))-step*.5);if(dy*dy+dz*dz<=r*r)limit=Math.max(limit,x+(precise?Math.sqrt(Math.max(0,r*r-dy*dy-dz*dz)):0));}
      return limit;
    }for(const bb of panels){const c=bb.center,h=bb.halfExtents;if(Math.abs(p.y-c.y)>h.y+r||Math.abs(p.z-c.z)>h.z+r)continue;limit=Math.max(limit,c.x+h.x+(precise?r:0));}return limit;};
    const placeSafely=(contact:boolean)=>{let move=-Infinity,count=0;
      const test=(p:pc.Vec3,r:number)=>{const side=sideAt(p,r,contact);if(Number.isFinite(side)){move=Math.max(move,side+(contact?.012:r+.018)-p.x);count++;}};
      const segment=(x:pc.GraphNode|undefined,y:pc.GraphNode|undefined,r:number)=>{if(!x||!y)return;for(let j=0;j<=4;j++)test(x.getPosition().clone().lerp(x.getPosition(),y.getPosition(),j/4),r);};
      for(const leg of lower){if(leg.hip)test(leg.hip.getPosition(),contact?.115:.135);if(leg.knee)test(leg.knee.getPosition(),contact?.105:.125);if(leg.foot)test(leg.foot.getPosition(),contact?.125:.145);if(leg.toe)test(leg.toe.getPosition(),contact?.105:.12);segment(leg.hip,leg.knee,contact?.11:.13);segment(leg.knee,leg.foot,contact?.10:.12);segment(leg.foot,leg.toe,contact?.11:.12);}
      const hips=find('hips');if(hips)test(hips.getPosition(),contact?.145:.15);if(contact){const spine=find('spine'),upper=find('spine1');if(spine)test(spine.getPosition(),.14);if(upper)test(upper.getPosition(),.15);}
      for(const side of ['left','right']){const hand=find(side+'hand'),forearm=find(side+'forearm')??find(side+'lowerarm');if(hand)test(hand.getPosition(),.10);segment(forearm,hand,.09);}
      if(!count){const bb=bounds(mesh);if(bb&&carBB)move=carBB.center.x+carBB.halfExtents.x+.05-(bb.center.x-bb.halfExtents.x);}
      if(!Number.isFinite(move))return;
      // Only the static lean may move closer, never farther inward than the full limb envelope.
      const dx=contact?Math.max(-.44,move):Math.max(0,move);
      if(Math.abs(dx)>.002){const p=personHolder.getLocalPosition().clone();personHolder.setLocalPosition(p.x+dx,p.y,p.z);}
    };
    // Crossed arms must use a genuine rig-authored standing clip. The previous
    // two-bone wrist targets bent the arms but left the wrist/finger twist unresolved.
    if((pose===1&&!reina)||(pose===0&&hinata)){
      if(crossed?.resource){try{if(!mesh.anim)mesh.addComponent('anim',{activate:true});const anim=mesh.anim!;anim.enabled=true;anim.assignAnimation('RivalArmsCrossed',crossed.resource as pc.AnimTrack);anim.baseLayer?.play('RivalArmsCrossed');placeSafely(false);const guard=()=>placeSafely(false);app.on('postupdate',guard);personHolder.once('destroy',()=>app.off('postupdate',guard));return;}catch(e){console.warn('Rival standing animation fallback',e);if(mesh.anim)mesh.anim.enabled=false;}}
      // Do not force a crossed pose on a rig that lacks a compatible authored clip.
      pose=0;
    }
    const up=new pc.Vec3(0,1,0),right=personHolder.getRotation().transformVector(new pc.Vec3(1,0,0)),forward=personHolder.getRotation().transformVector(new pc.Vec3(0,0,1));
    const turn=(key:string,axis:pc.Vec3,angle:number)=>{const n=find(key);if(n)n.setRotation(new pc.Quat().setFromAxisAngle(axis,angle).mul(n.getRotation().clone()));};
    const arms=['left','right'].map(side=>({side,a:find(side+'arm')??find(side+'upperarm'),b:find(side+'forearm')??find(side+'lowerarm'),c:find(side+'hand')}));
    const aim=(a:pc.GraphNode,b:pc.GraphNode,target:pc.Vec3)=>{const from=b.getPosition().clone().sub(a.getPosition()).normalize(),to=target.clone().sub(a.getPosition()).normalize();if(to.lengthSq()<.00001||from.lengthSq()<.00001)return;const q=new pc.Quat().setFromDirections(from,to);a.setRotation(q.mul(a.getRotation().clone()));};
    const solve=(arm:typeof arms[number],target:pc.Vec3,pole:pc.Vec3)=>{
      const {a,b,c}=arm;if(!a||!b||!c)return;const start=a.getPosition().clone(),l1=b.getPosition().distance(start),l2=c.getPosition().distance(b.getPosition()),delta=target.clone().sub(start);if(l1<.01||l2<.01||delta.lengthSq()<.00001)return;
      const d=pc.math.clamp(delta.length(),Math.abs(l1-l2)+.005,l1+l2-.005),dir=delta.normalize(),along=(l1*l1-l2*l2+d*d)/(2*d);
      let bend=pole.clone().sub(dir.clone().mulScalar(pole.dot(dir)));if(bend.lengthSq()<.00001)bend=new pc.Vec3().cross(dir,right);bend.normalize();
      const elbow=start.clone().add(dir.clone().mulScalar(along)).add(bend.mulScalar(Math.sqrt(Math.max(0,l1*l1-along*along))));const wrist=start.clone().add(dir.mulScalar(d));aim(a,b,elbow);aim(b,c,wrist);
    };
    // Reina's imported rest/idle stance has almost touching feet. Establish a
    // relaxed, asymmetric weight-bearing stance with planted ankles before the arm poses.
    if(reina){
      const hips=find('hips'),legs=['left','right'].map(side=>({side,a:find(side+'upleg')??find(side+'thigh'),b:find(side+'leg')??find(side+'lowerleg')??find(side+'calf'),c:find(side+'foot')}));
      const ready=legs.filter(l=>l.a&&l.b&&l.c);if(hips&&ready.length===2){
        const center=ready[0].c!.getPosition().clone().add(ready[1].c!.getPosition()).mulScalar(.5),support=((roll??0)*5)%1<.5?1:-1;
        const feet=ready.map(l=>{const p=l.c!.getPosition().clone(),sign=Math.sign(l.a!.getPosition().clone().sub(hips.getPosition()).dot(right))|| (l.side==='left'?1:-1);const width=pose===2?(sign===support?.11:.15):(sign===support?.13:.17);const target=p.clone().add(right.clone().mulScalar(sign*width-p.clone().sub(center).dot(right))).add(forward.clone().mulScalar(sign===support?-.025:.065));return {l,target,sign,rotation:l.c!.getRotation().clone()};});
        hips.setPosition(hips.getPosition().clone().add(right.clone().mulScalar(support*.036)).sub(up.clone().mulScalar(.032)));
        turn('hips',forward,support*3);turn('spine',forward,-support*4);turn('spine1',forward,-support*1.5);turn('head',forward,support*1.5);
        for(const foot of feet){solve(foot.l,foot.target,forward.clone().add(right.clone().mulScalar(foot.sign*.10)));foot.l.c!.setRotation(new pc.Quat().setFromAxisAngle(up,foot.sign*6).mul(foot.rotation));}
      }
    }
    // Lean towards the car from a planted stance, rather than sliding the
    // entire body through the door. The final limb envelope determines contact.
    if(pose===2){
      const hip=find('hips'),planted=lower.filter(l=>l.hip&&l.knee&&l.foot).map((l,i)=>({a:l.hip,b:l.knee,c:l.foot,target:l.foot!.getPosition().clone(),rotation:l.foot!.getRotation().clone(),side:i===0?'left':'right'}));
      // Shift the pelvis toward the door while the feet stay planted farther out.
      // The subsequent clearance test fits the complete posed body to the car.
      if(hip&&planted.length===2){hip.setPosition(hip.getPosition().clone().add(new pc.Vec3(-.13,-.026,0)));for(const leg of planted){solve(leg,leg.target,forward.clone().add(new pc.Vec3(.10,0,0)));leg.c!.setRotation(leg.rotation);}}
      turn('spine',new pc.Vec3(0,0,1),9);turn('spine1',new pc.Vec3(0,0,1),3);turn('head',new pc.Vec3(0,0,1),-5);
    }
    else if(pose===0){turn('spine',forward,2);turn('head',up,-8);}
    else if(reina&&pose===1){turn('spine1',up,-6);turn('head',up,7);}
    else if(pose===3){turn('spine',forward,-4);turn('head',up,12);}else if(pose===4){turn('spine',forward,3);turn('head',up,-7);}
    const left=arms[0].a,rightArm=arms[1].a;
    const middle=left&&rightArm?left.getPosition().clone().add(rightArm.getPosition()).mulScalar(.5):personHolder.getPosition().clone().add(up.clone().mulScalar(1.28));
    const span=left&&rightArm?left.getPosition().distance(rightArm.getPosition()):.34;
    const signOf=(a:pc.GraphNode)=>Math.sign(a.getPosition().clone().sub(middle).dot(right))||1;
    const relax=(arm:typeof arms[number],extra=0)=>{if(!arm.a)return;const a=arm.a.getPosition().clone(),sign=signOf(arm.a);solve(arm,a.sub(up.clone().mulScalar((reina?.45:.48)-extra)).add(right.clone().mulScalar(sign*(reina?.080:.065))).add(forward.clone().mulScalar((reina?.055:.035)+extra)),forward.clone().add(right.clone().mulScalar(sign*.35)));};
    if(pose===2&&left&&rightArm){
      const near=left.getPosition().x<rightArm.getPosition().x?arms[0]:arms[1],far=near===arms[0]?arms[1]:arms[0];
      // Relaxed bent elbows, no forced wrist target inside the side panel.
      const hip=find('hips')?.getPosition().clone();if(hip&&near.a){const sign=signOf(near.a);solve(near,hip.add(forward.clone().mulScalar(.19)).add(right.clone().mulScalar(sign*.10)).add(up.clone().mulScalar(.04)),new pc.Vec3(.7,0,0).add(forward.clone().mulScalar(.30)));}else relax(near,.055);relax(far,.015);
    }else if(pose===3){
      const hip=find('hips')?.getPosition().clone()??middle.clone().sub(up.clone().mulScalar(.39));
      for(const [i,arm] of arms.entries()){if(!arm.a)continue;if(i===0){const sign=signOf(arm.a);solve(arm,hip.clone().add(right.clone().mulScalar(sign*span*.52)).add(up.clone().mulScalar(.08)).add(forward.clone().mulScalar(.05)),right.clone().mulScalar(sign).add(forward.clone().mulScalar(.18)));}else relax(arm);}
    }else if(pose===4){
      // Trouser side pockets for every rival (including the hoodie outfit).
      // Use the actual thigh bones as the pocket interior, not a point floating
      // in front of the waist. Cloth overlap is intentional in this stance.
      const hip=find('hips')?.getPosition().clone()??middle.clone().sub(up.clone().mulScalar(.4));
      const hipLeft=lower[0].hip?.getPosition(),hipRight=lower[1].hip?.getPosition();
      const across=hipLeft&&hipRight?hipRight.clone().sub(hipLeft):right.clone();across.y=0;
      if(across.lengthSq()<.00001)across.copy(right);across.normalize();
      if(across.dot(right)<0)across.mulScalar(-1);
      const both=((roll??0)*5)%1>.55;const singleSide=((roll??0)*50)%1>.5?1:0;
      for(const [i,arm] of arms.entries()){
        if(!arm.a||!arm.b||!arm.c)continue;
        if(!both&&i!==singleSide){relax(arm,.02);continue;}
        const sign=Math.sign(arm.a.getPosition().clone().sub(middle).dot(across))||signOf(arm.a);
        const leg=lower[i],thigh=leg.hip?.getPosition().clone()??hip.clone().add(across.clone().mulScalar(sign*.105));
        const down=leg.knee?leg.knee.getPosition().clone().sub(thigh).normalize():up.clone().mulScalar(-1);
        // Wrist inside the top of the side pocket; palm follows the thigh down
        // under the fabric. No forward offset that exposes all the fingers.
        const pocket=thigh.clone().add(down.clone().mulScalar(.045)).add(across.clone().mulScalar(sign*.018));
        solve(arm,pocket,forward.clone().mulScalar(-1).add(across.clone().mulScalar(sign*.10)));
        // Correct small residuals caused by IK reach/clamps; intentional hand-
        // garment overlap, without changing leg or vehicle collision handling.
        const residual=pocket.distance(arm.c.getPosition());if(residual<.095)arm.c.setPosition(pocket);
        const finger=find(arm.side+'handmiddle1')??find(arm.side+'middle1')??find(arm.side+'handindex1')??arm.c.children.find(n=>/middle|index|ring|finger/i.test(n.name))??arm.c.children[0];
        if(finger){const wrist=arm.c.getPosition().clone();const direction=down.clone().mulScalar(.12).sub(across.clone().mulScalar(sign*.012));aim(arm.c,finger,wrist.add(direction));}
      }
    }else for(const [i,arm] of arms.entries())relax(arm,i===0?(reina&&pose===1?.065:.04):0);
    placeSafely(pose===2);
  }
  async function rivals(kind:string,id:string,name:string,night:boolean,lot:string,preview=false){
    clearRivalScene();const serial=rivalSerial;const cinematicParking=cinematicEnabled(),cinematicNight=night&&cinematicParking;
    const back=()=>{clearRivalScene();if(preview)course(kind,id==='sakuragasumi'?1:0,night);else void rivals(kind,id,name,night,lot,true);};
    if(kind==='ONLINE'){screen(name+' / '+lot,[['オンラインロビー（通信準備中）',()=>{}],['ホーム',closeMode]],back);return;}
    const pool=Object.keys(cars).filter(k=>k!==selected);
    const sample=(parkingPools[Number(lot.split(' ')[1])-1]??pool.slice(0,2)).map(k=>({k}));
    const keys=parkingCharacters[Number(lot.split(' ')[1])-1];const slots=parkingSlots[Number(lot.split(' ')[1])-1];const poses=parkingPoses[Number(lot.split(' ')[1])-1];
    const scene=new pc.Entity('Rival parking');app.root.addChild(scene);rivalScene=scene;scene.setPosition(300,0,0);
    const lotNo=Math.max(1,Math.min(5,Number(lot.split(' ')[1])||1)),sakura=id==='sakuragasumi';
    // All dimensions in metres. The road, cut/fill and apron share one surveyed-style alignment.
    type P=[number,number,number]; type XZ=[number,number];
    const layouts=[
      {lot:[[-46,-22],[43,-22],[51,-15],[50,19],[43,28],[-42,28],[-49,18],[-49,-12]],road:[[-160,-65,-13],[-116,-49,-8],[-77,-34,-2],[-45,-32,0],[-25,-32,0],[0,-32,0],[28,-32,0],[51,-32,0],[86,-48,-5],[124,-72,-12],[164,-90,-20]],entry:[[-32,-32,0],[-32,-18,0]],edge:[[-42,28],[43,28]],view:[-19,19,-47,12,-8,33],shot:[-5.4,1.8,-6.5,.65,1.05,.1,33]},
      {lot:[[-13,-8],[19,-9],[24,-4],[22,8],[-8,8],[-13,3]],road:[[-71,30,-4],[-40,23,1],[-16,15,0],[6,14,0],[27,16,1],[46,27,4],[75,38,8]],entry:[[6,14,0],[6,5,0]],edge:[[-13,-8],[19,-9]],view:[-12,9,-23,6,0,17],shot:[-1.5,1.3,-7,.65,1.05,.1,32]},
      {lot:[[-23,-15],[37,-15],[45,-8],[46,14],[35,24],[-17,22],[-25,13]],road:[[-115,-74,-12],[-78,-51,-7],[-48,-34,-3],[-29,-24,0],[-5,-24,0],[21,-24,0],[46,-24,0],[72,-17,3],[102,4,5],[121,33,8]],entry:[[15,-24,0],[15,-10,0]],edge:[[-17,22],[35,24]],view:[-24,18,-40,10,-3,15],shot:[5.7,1.65,-5.4,.65,1.12,.1,34]},
      {lot:[[-31,-16],[34,-16],[40,-9],[40,16],[33,24],[-25,24],[-32,15]],road:[[-123,-42,-7],[-76,-33,-4],[-46,-26,0],[-23,-26,0],[4,-26,0],[29,-26,0],[51,-22,1],[69,-6,3],[76,24,9],[72,55,17],[66,83,23]],entry:[[4,-26,0],[4,-12,0]],edge:[[-25,24],[33,24]],view:[-23,15,-47,12,2,18],shot:[-5.4,1.15,-5.8,.65,1.02,.1,32]},
      {lot:[[-38,-20],[43,-20],[51,-11],[50,22],[40,30],[-34,30],[-42,20],[-42,-12]],road:[[115,-87,-11],[83,-69,-7],[65,-43,-3],[61,-18,0],[61,5,0],[62,28,1],[77,55,4],[105,76,9],[140,90,13]],entry:[[61,1,0],[42,1,0]],edge:[[-34,30],[40,30]],view:[-27,22,-48,15,0,17],shot:[3.3,1.2,-6.4,.65,1.02,.2,32]}
    ];
    const spec=layouts[lotNo-1], polygon=spec.lot as XZ[], controls=(sakura?spec.road.map((p,i)=>{const t=Math.max(0,(Math.abs(i-(spec.road.length-1)/2)-(spec.road.length-1)*.26)/((spec.road.length-1)*.24));return [p[0]+t*(lotNo%2?12:-10),p[1]+t*(lotNo===5?-12:14),p[2]+t*3*Math.sin(i+lotNo)];}):spec.road) as P[], entry=spec.entry as P[];const entries:P[][]=lotNo===1?[entry,[[32,-32,0],[32,-18,0]]]:lotNo===5?[entry,[[61,-14,0],[43,-14,0]]]:[entry];
    const rand=(n:number)=>{const v=Math.sin(n*127.1+lotNo*61.7)*43758.5453;return v-Math.floor(v);};
    const mix=(a:number,b:number,t:number)=>a+(b-a)*t, clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,x));
    const distSeg=(x:number,z:number,a:P,b:P)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1));return {d:Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t),y:mix(a[2],b[2],t)};};
    const entryDistance=(x:number,z:number)=>{let q={d:Infinity,y:0};for(const access of entries){const d=distSeg(x,z,access[0],access[1]);if(d.d<q.d)q=d;}return q;};
    const line:P[]=[];for(let i=0;i<controls.length-1;i++){const a=controls[Math.max(0,i-1)],b=controls[i],c=controls[i+1],d=controls[Math.min(controls.length-1,i+2)];const n=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/1.5);for(let j=0;j<n;j++){const t=j/n;line.push([0,1,2].map(k=>.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t)) as P);}}line.push(controls[controls.length-1]);
    const nearest=(x:number,z:number)=>{let r={d:Infinity,y:0};for(let i=1;i<line.length;i++){const q=distSeg(x,z,line[i-1],line[i]);if(q.d<r.d)r=q;}return r;};
    const lotDistance=(x:number,z:number)=>{let inside=false,d=Infinity;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const a=polygon[j],b=polygon[i];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;d=Math.min(d,distSeg(x,z,[...a,0],[...b,0]).d);}return inside?-d:d;};
    const smoothstep=(t:number)=>{t=clamp(t);return t*t*(3-2*t);};
    const natural=(x:number,z:number)=>{const noise=2.0*Math.sin(x*.085+z*.05)+1.2*Math.sin(x*.19-z*.13)+.55*Math.sin(x*.43+z*.34);
      if(lotNo===2){const bank=z>15;return (bank?1:-.42)*Math.min(24,Math.max(0,Math.hypot((x-5)*.7,z)-10)*.55)+noise;}
      const p=lotDistance(x,z),dist=Math.max(0,p),side=Math.abs(x-5);
      if(lotNo===1){const fall=1-Math.exp(-Math.max(0,z-29)/153);const lateral=1-Math.exp(-Math.max(0,side-53)/185);return -Math.min(680,Math.max(fall*680,lateral*520)) + 8*Math.sin(x*.027+z*.018)*smoothstep(dist/30)+noise*.75+Math.max(0,-z-45)*.11;}
      if(lotNo===3){const cliff=Math.max(0,z-24)*1.18+Math.max(0,-x-26)*.40;const ridge=Math.max(0,-z-28)*.62;return Math.max(-132,-cliff)+Math.min(69,ridge)+noise*1.35;}
      if(lotNo===4){const hill=32*Math.exp(-((x-13)**2/1700+(z-61)**2/900));return hill-8+noise*.72-Math.max(0,-x-42)*.55-Math.max(0,z-96)*.65;}
      return Math.max(-110,-Math.max(0,z-31)*1.10-Math.max(0,-x-43)*.75)+Math.min(35,Math.max(0,-z-29)*.46)+noise*.85;
    };
    const ground=(x:number,z:number)=>{const r=nearest(x,z),a=entryDistance(x,z),p=lotDistance(x,z);let y=natural(x,z);const l=clamp((p-1.6)/8);y=mix(-.28,y,l*l*(3-2*l));const w=clamp((r.d-5.6)/9);y=mix(r.y-.28,y,w*w*(3-2*w));const e=clamp((a.d-5.0)/6);return mix(a.y-.28,y,e*e*(3-2*e));};
    const hidden=app.root.children.filter(e=>e!==scene&&e!==camera).map(e=>({e,enabled:e.enabled}));for(const {e} of hidden)e.enabled=false;
    const old={ambient:app.scene.ambientLight.clone(),exposure:app.scene.exposure,fogType:app.scene.fog.type,fogColor:app.scene.fog.color.clone(),fogDensity:app.scene.fog.density,fogStart:app.scene.fog.start,fogEnd:app.scene.fog.end,clear:camera.camera!.clearColor.clone(),far:camera.camera!.farClip,near:camera.camera!.nearClip,fov:camera.camera!.fov,sky:app.scene.layers.getLayerByName('Skybox'),tone:camera.camera!.toneMapping,env:app.scene.envAtlas,skyIntensity:app.scene.skyboxIntensity};const skyEnabled=old.sky?.enabled;
    if(old.sky)old.sky.enabled=false;if(night){app.scene.envAtlas=null;app.scene.skyboxIntensity=0;}
    const horizon=cinematicNight?new pc.Color(.012,.019,.034):night?new pc.Color(.10,.14,.21):new pc.Color(.50,.62,.72);
    app.scene.ambientLight=cinematicNight?new pc.Color(.103,.123,.158):night?new pc.Color(.21,.24,.29):new pc.Color(.32,.36,.39);app.scene.exposure=cinematicNight?.91:1.0;app.scene.fog.type=pc.FOG_LINEAR;app.scene.fog.color=horizon;app.scene.fog.start=lotNo===1?(cinematicParking?800:1800):(cinematicParking?65:145);app.scene.fog.end=lotNo===1?13500:(cinematicParking?850:1400);camera.camera!.farClip=14500;camera.camera!.nearClip=.45;camera.camera!.clearColor=horizon;camera.camera!.toneMapping=cinematicParking?pc.TONEMAP_ACES:old.tone;
    const optics=parkingEffects(app,camera,night);
    restoreParking=()=>{optics.restore();for(const {e,enabled} of hidden)e.enabled=enabled;if(old.sky)old.sky.enabled=!!skyEnabled;app.scene.envAtlas=old.env;app.scene.skyboxIntensity=old.skyIntensity;app.scene.ambientLight=old.ambient;app.scene.exposure=old.exposure;app.scene.fog.type=old.fogType;app.scene.fog.color=old.fogColor;app.scene.fog.density=old.fogDensity;app.scene.fog.start=old.fogStart;app.scene.fog.end=old.fogEnd;camera.camera!.clearColor=old.clear;camera.camera!.farClip=old.far;camera.camera!.nearClip=old.near;camera.camera!.fov=old.fov;camera.camera!.toneMapping=old.tone;};
    const materials:pc.StandardMaterial[]=[];const meshes:pc.Mesh[]=[];const textures:pc.Texture[]=[];
    const material=(color:number[],gloss=.12,emission=0)=>{const m=new pc.StandardMaterial();m.diffuse=new pc.Color(color[0],color[1],color[2]);m.gloss=gloss;m.specular=new pc.Color(.045,.045,.045);m.reflectivity=.15;if(emission){m.emissive=new pc.Color(color[0],color[1],color[2]);m.emissiveIntensity=emission;}m.update();materials.push(m);return m;};
    const asphalt=material([.75,.75,.77],.16),earth=material(night?[.54,.55,.47]:[.86,.88,.77],.04),paint=material([.79,.80,.75],.25),yellow=material([.82,.55,.15],.22),steel=material([.57,.60,.61],.48),concrete=material([.43,.43,.39]),wood=material([.31,.22,.15]),roof=material([.13,.16,.17],.36),windowMat=material([.12,.19,.23],.65,night?.35:0),lightMat=material([1,.93,.81],.5,night?(cinematicParking?1.46:.8):0),bark=material([.21,.16,.12]),leaves=material([.62,.70,.57],.05),rock=material([.37,.38,.34]),cityMat=material([.045,.048,.052]),cityLight=material([1,1,1],.1,night?(cinematicParking?3.1:1.35):0);
    // Seamless isotropic gravel/asphalt and soil: use real metre UVs rather than per-strip repeated stripes.
    const noiseTex=(isRoad:boolean)=>{const N=256,tex=new pc.Texture(app.graphicsDevice,{width:N,height:N,format:pc.PIXELFORMAT_RGBA8,mipmaps:true,addressU:pc.ADDRESS_REPEAT,addressV:pc.ADDRESS_REPEAT});textures.push(tex);const p=tex.lock() as Uint8Array;
      const hash=(x:number,y:number,k:number)=>rand(x+997*y+k*331);const smooth=(x:number,y:number,scale:number,k:number)=>{const n=N/scale,X=x/scale,Y=y/scale,ix=Math.floor(X),iy=Math.floor(Y),fx=X-ix,fy=Y-iy;const u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);return mix(mix(hash(ix%n,iy%n,k),hash((ix+1)%n,iy%n,k),u),mix(hash(ix%n,(iy+1)%n,k),hash((ix+1)%n,(iy+1)%n,k),u),v);};
      for(let y=0;y<N;y++)for(let x=0;x<N;x++){const n=smooth(x,y,32,7)*.50+smooth(x,y,8,4)*.28+smooth(x,y,2,6)*.22,f=hash(x,y,8);const v=isRoad?48+n*20+f*27:37+n*67+f*19;const i=(y*N+x)*4;p.set(isRoad?[v,v,v+2,255]:[v*.94,v,v*.72,255],i);}tex.unlock();return tex;};
    asphalt.diffuseMap=noiseTex(true);const normal=new pc.Texture(app.graphicsDevice,{width:128,height:128,format:pc.PIXELFORMAT_RGBA8,mipmaps:true,addressU:pc.ADDRESS_REPEAT,addressV:pc.ADDRESS_REPEAT});textures.push(normal);const nd=normal.lock() as Uint8Array;const height=(x:number,y:number)=>rand(((x+128)%128)+((y+128)%128)*128+517);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const dx=(height(x+1,y)-height(x-1,y))*.55,dy=(height(x,y+1)-height(x,y-1))*.55,l=Math.hypot(dx,dy,1);nd.set([128+dx/l*127,128+dy/l*127,128+127/l,255],(y*128+x)*4);}normal.unlock();asphalt.normalMap=normal;asphalt.bumpiness=.46;asphalt.gloss=.30;asphalt.reflectivity=.25;asphalt.specular=new pc.Color(.10,.10,.10);asphalt.update();earth.diffuseMap=noiseTex(false);earth.diffuseVertexColor=true;earth.update();cityLight.diffuseVertexColor=true;cityLight.emissiveVertexColor=true;cityLight.useLighting=false;cityLight.cull=pc.CULLFACE_NONE;cityLight.update();const active=()=>serial===rivalSerial;surface('Asphalt001',[asphalt],1,[.88,.88,.88],active,.40);surface('Ground106',[earth],1,[.86,.87,.80],active,.30);surface('Bark001',[bark],1,[.82,.78,.72],active,.42);surface('Rock014',[rock],1,[.87,.87,.83],active,.50);surface('Planks001',[wood],1,[.78,.72,.62],active,.40);surface('Plaster001',[concrete],1,[.78,.77,.74],active,.28);surface('RoofingTiles002',[roof],1,[.63,.64,.64],active,.25);
    type Batch={p:number[],i:number[],u:number[],c:number[]};const fresh=():Batch=>({p:[],i:[],u:[],c:[]});
    const quad=(b:Batch,a:P,c:P,d:P,e:P,col=[1,1,1],uvScale=1)=>{const k=b.p.length/3;b.p.push(...a,...c,...d,...e);b.i.push(k,k+1,k+2,k,k+2,k+3);for(let j=0;j<4;j++)b.c.push(...col,1);b.u.push(0,0,uvScale,0,uvScale,uvScale,0,uvScale);};
    const draw=(name:string,b:Batch,m:pc.StandardMaterial,shadow=true)=>{if(!b.i.length)return;const mesh=new pc.Mesh(app.graphicsDevice);meshes.push(mesh);mesh.setPositions(b.p);mesh.setNormals(pc.calculateNormals(b.p,b.i));mesh.setUvs(0,b.u);mesh.setColors32(new Uint8Array(b.c.map(c=>Math.round(clamp(c)*255))));mesh.setIndices(b.i);mesh.update();const e=new pc.Entity(name);e.addComponent('render',{meshInstances:[new pc.MeshInstance(mesh,m)],castShadows:shadow,receiveShadows:true});scene.addChild(e);};
    if(cinematicNight){const skyMat=material([0,0,0],0,1);skyMat.useLighting=false;skyMat.useFog=false;skyMat.emissive=new pc.Color(1,1,1);skyMat.emissiveVertexColor=true;skyMat.depthWrite=false;skyMat.cull=pc.CULLFACE_NONE;skyMat.update();const dome=fresh(),rad=11500;for(let j=0;j<=24;j++)for(let i=0;i<=48;i++){const lat=-Math.PI*.49+j*Math.PI*.98/24,lon=i*Math.PI*2/48,t=Math.max(0,Math.sin(lat)),glow=Math.exp(-Math.pow(lat*4.4,2))*(.36+.64*Math.max(0,Math.sin(lon)));dome.p.push(rad*Math.cos(lat)*Math.cos(lon),rad*Math.sin(lat),rad*Math.cos(lat)*Math.sin(lon));dome.u.push(i/48,j/24);dome.c.push(.003+glow*.014+(1-t)*.002,.005+glow*.012+(1-t)*.003,.013+glow*.014+(1-t)*.006,1);}for(let j=0;j<24;j++)for(let i=0;i<48;i++){const k=j*49+i;dome.i.push(k,k+49,k+1,k+1,k+49,k+50);}draw('Night sky and lowland glow',dome,skyMat,false);}
    const batches=new Map<pc.StandardMaterial,Batch>();const batch=(m:pc.StandardMaterial)=>{let b=batches.get(m);if(!b){b=fresh();batches.set(m,b);}return b;};
    const cube=(m:pc.StandardMaterial,x:number,y:number,z:number,w:number,h:number,d:number,angle=0,col=[1,1,1])=>{const b=batch(m),a=angle*Math.PI/180;const q=(X:number,Y:number,Z:number):P=>[x+X*Math.cos(a)-Z*Math.sin(a),y+Y,z+X*Math.sin(a)+Z*Math.cos(a)];const A=q(-w/2,-h/2,-d/2),B=q(w/2,-h/2,-d/2),C=q(w/2,-h/2,d/2),D=q(-w/2,-h/2,d/2),E=q(-w/2,h/2,-d/2),F=q(w/2,h/2,-d/2),G=q(w/2,h/2,d/2),H=q(-w/2,h/2,d/2);quad(b,E,H,G,F,col);quad(b,A,E,F,B,col);quad(b,B,F,G,C,col);quad(b,C,G,H,D,col);quad(b,D,H,E,A,col);quad(b,A,B,C,D,col);};
    const terrain=(name:string,x0:number,z0:number,w:number,d:number,nx:number,nz:number,height:(x:number,z:number)=>number,tint:number[])=>{const b=fresh();for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=x0+w*i/nx,z=z0+d*j/nz,y=height(x,z),v=.78+.11*rand(i+j*(nx+1))+.11*Math.sin(x*.09+z*.11);b.p.push(x,y,z);b.u.push(x/6,z/6);b.c.push(tint[0]*v,tint[1]*v,tint[2]*v,1);}for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*(nx+1)+i;b.i.push(k,k+nx+1,k+1,k+1,k+nx+1,k+nx+2);}draw(name,b,earth,false);};
    terrain('Cut and fill mountain',lotNo===2?-92:-180,lotNo===2?-85:-125,lotNo===2?184:360,lotNo===2?195:330,lotNo===2?126:210,lotNo===2?134:190,ground,[.58,.64,.48]);
    const paving=fresh();const center:P=[5,0,0];for(let i=0;i<polygon.length;i++){const k=paving.p.length/3,a=polygon[i],b=polygon[(i+1)%polygon.length];paving.p.push(...center,a[0],0,a[1],b[0],0,b[1]);paving.i.push(k,k+2,k+1);for(const v of [center,[a[0],0,a[1]],[b[0],0,b[1]]]){paving.u.push(v[0]/3,v[2]/3);paving.c.push(1,1,1,1);}}draw('Parking pavement',paving,asphalt);
    const point=(arr:P[],i:number,offset:number,raise=0):P=>{const p=arr[i],a=arr[Math.max(0,i-1)],b=arr[Math.min(arr.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;return [p[0]-dz/l*offset,p[2]+raise,p[1]+dx/l*offset];};
    const ribbon=(arr:P[],width:number,raise:number,m:pc.StandardMaterial,name:string)=>{const b=fresh();let s=0;for(let i=0;i<arr.length;i++){if(i)s+=Math.hypot(arr[i][0]-arr[i-1][0],arr[i][1]-arr[i-1][1]);b.p.push(...point(arr,i,-width/2,raise),...point(arr,i,width/2,raise));const L=point(arr,i,-width/2,raise),R=point(arr,i,width/2,raise);b.u.push(L[0]/3,L[2]/3,R[0]/3,R[2]/3);b.c.push(1,1,1,1,1,1,1,1);if(i){const k=i*2;b.i.push(k-2,k-1,k,k-1,k+1,k);}}draw(name,b,m);};
    // The bridge between road and lot is paved continuously; no rail crosses the driveway.
    ribbon(line,sakura?10.8:7.0,.018,asphalt,'Continuous two lane road');for(const access of entries){ribbon(access,7.5,.026,asphalt,'Paved access driveway');if(lotNo!==2){const flare=fresh(),a=access[0],b=access[1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),ux=-dz/L,uz=dx/L,at=(f:number,w:number):P=>[a[0]+dx/L*f+ux*w,.030,a[1]+dz/L*f+uz*w];const A=at(3.3,-6),B=at(9,-3.75),C=at(9,3.75),D=at(3.3,6);quad(flare,A,B,C,D);flare.u=[A[0]/3,A[2]/3,B[0]/3,B[2]/3,C[0]/3,C[2]/3,D[0]/3,D[2]/3];draw('Flared mountain-road junction',flare,asphalt);}}
    const stripe=(a:P,b:P,offset:number,width:number,m:pc.StandardMaterial)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;const p=(c:P,o:number):P=>[c[0]-dz/l*o,c[2]+.045,c[1]+dx/l*o];quad(batch(m),p(a,offset-width/2),p(a,offset+width/2),p(b,offset+width/2),p(b,offset-width/2));};
    steel.cull=pc.CULLFACE_NONE;steel.gloss=.54;steel.specular=new pc.Color(.14,.15,.16);steel.update();
    const postMat=material([.46,.48,.47],.30),reflector=material([.83,.63,.25],.38,night?.12:0);
    const roundColumn=(m:pc.StandardMaterial,x:number,y:number,z:number,r:number,h:number,n=10)=>{for(let i=0;i<n;i++){const a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r,qx=x+Math.cos(b)*r,qz=z+Math.sin(b)*r;quad(batch(m),[px,y,pz],[px,y+h,pz],[qx,y+h,qz],[qx,y,qz]);quad(batch(m),[x,y+h,z],[px,y+h,pz],[qx,y+h,qz],[x,y+h,z]);}};
    const guard=(a:P,b:P)=>{const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1,ux=-dz/L,uz=dx/L;
      // Continuous pressed W-beam profile, following both the road grade and the horizontal curve.
      const section=[[-.027,.60],[.018,.635],[.071,.69],[.030,.735],[-.035,.775],[.030,.815],[.071,.86],[.018,.915],[-.027,.945]];
      const p=(v:P,j:number):P=>[v[0]+ux*section[j][0],v[2]+section[j][1],v[1]+uz*section[j][0]];
      for(let j=0;j<section.length-1;j++)quad(batch(steel),p(a,j),p(b,j),p(b,j+1),p(a,j+1));
      roundColumn(postMat,a[0]-ux*.10,a[2]-.07,a[1]-uz*.10,.069,1.0);
      cube(postMat,a[0]-ux*.055,a[2]+.77,a[1]-uz*.055,.17,.18,.13,Math.atan2(dz,dx)*180/Math.PI);
      cube(reflector,a[0],a[2]+.91,a[1],.09,.045,.095);};
    let length=0,nextPost=0;for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i];length+=Math.hypot(b[0]-a[0],b[1]-a[1]);for(const side of [-1,1]){const lineEdge=sakura?5.03:3.1,q=point(line,i,side*lineEdge),r=point(line,i-1,side*lineEdge);if(entryDistance((q[0]+r[0])/2,(q[2]+r[2])/2).d>4.6)stripe(a,b,side*lineEdge,.09,paint);}if(length%7<3.7&&entryDistance((a[0]+b[0])/2,(a[1]+b[1])/2).d>3.8)stripe(a,b,0,.09,yellow);if(length>=nextPost&&i+2<line.length){nextPost=length+2.8;for(const side of [-1,1]){const railEdge=sakura?6.0:4.15,q=point(line,i,side*railEdge),r=point(line,i+2,side*railEdge);if(entryDistance((q[0]+r[0])/2,(q[2]+r[2])/2).d>5.1&&lotDistance(q[0],q[2])>1.5)guard([q[0],q[2],q[1]],[r[0],r[2],r[1]]);}}}
    if(lotNo===2){for(let i=0;i<5;i++){const x=-6+i*6;cube(paint,x,.025,0,.075,.008,5.5);}cube(paint,6,.025,2.75,24,.008,.075);}
    else {
      const rows=lotNo===1?[{z:0,a:-37.5,n:24},{z:17,a:-36,n:24},{z:-14,a:-21,n:14}]:lotNo===3?[{z:0,a:-19.5,n:18},{z:16,a:-15,n:16}]:lotNo===4?[{z:0,a:-25.5,n:19},{z:-10,a:-24,n:19}]:[{z:0,a:-34.5,n:24},{z:15,a:-30,n:22},{z:-13,a:-31,n:22}];
      for(const row of rows){for(let j=0;j<=row.n;j++)cube(paint,row.a+j*3,.028,row.z,.10,.012,5.4);cube(paint,row.a+row.n*1.5,.028,row.z+2.7,row.n*3,.012,.10);for(let j=0;j<row.n;j++){const x=row.a+1.5+j*3;const rivalRow=row.z===0;if(!rivalRow)cube(concrete,x,.076,row.z+2.48,1.65,.152,.24);}}
      for(const access of entries){const a=access[0],b=access[1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),ang=Math.atan2(dz,dx)*180/Math.PI;const x=a[0]+dx/L*7,z=a[1]+dz/L*7;cube(paint,x,.039,z,.18,.014,6.5,ang);}
    }
    const [edgeA,edgeB]=spec.edge;if(lotNo!==1)for(let i=0,n=Math.ceil(Math.hypot(edgeB[0]-edgeA[0],edgeB[1]-edgeA[1])/2.3);i<n;i++){const p=(j:number):P=>[mix(edgeA[0],edgeB[0],j/n),mix(edgeA[1],edgeB[1],j/n),0];guard(p(i),p(i+1));}
    // Layered, alpha-cut foliage clusters with individual branch silhouettes, not geometric cones.
    const foliageTexture=(conifer:boolean)=>{const cv=document.createElement('canvas');cv.width=cv.height=256;const ctx=cv.getContext('2d')!;const clusters=conifer?18:24;
      for(let j=0;j<clusters;j++){const ang=rand(j+222)*Math.PI*2,rad=Math.sqrt(rand(j+323))*88,x=128+Math.cos(ang)*rad,y=128+Math.sin(ang)*rad*.88;for(let i=0;i<(conifer?95:72);i++){const seed=j*150+i,theta=rand(seed+439)*Math.PI*2,r=Math.sqrt(rand(seed+539))*(conifer?31:36),px=x+Math.cos(theta)*r,py=y+Math.sin(theta)*r*.68,shade=rand(seed+789);if(Math.hypot(px-128,(py-128)*1.13)>121)continue;ctx.fillStyle=conifer?'rgb('+Math.floor(20+shade*25)+','+Math.floor(39+shade*43)+','+Math.floor(20+shade*26)+')':'rgb('+Math.floor(27+shade*45)+','+Math.floor(49+shade*53)+','+Math.floor(19+shade*27)+')';ctx.beginPath();ctx.ellipse(px,py,conifer?1.2+rand(seed+3)*2.3:2+rand(seed+3)*4.5,conifer?4+rand(seed+4)*9:1.3+rand(seed+4)*3.5,conifer?theta*.4:theta,0,Math.PI*2);ctx.fill();}}
      const tex=new pc.Texture(app.graphicsDevice,{width:256,height:256,mipmaps:true});tex.setSource(cv);textures.push(tex);return tex;};
    const cherry=material([.92,.88,.91],.045);if(sakura){const tex=cherryTexture(app.graphicsDevice);textures.push(tex);cherry.diffuseMap=tex;cherry.opacityMap=tex;cherry.opacityMapChannel='a';cherry.alphaTest=.36;cherry.cull=pc.CULLFACE_NONE;cherry.diffuseVertexColor=true;cherry.update();}const needle=material([.80,.85,.75],.025);for(const [m,isNeedle] of [[leaves,false],[needle,true]] as [pc.StandardMaterial,boolean][]){const tex=foliageTexture(isNeedle);m.diffuse=new pc.Color(.80,.85,.73);m.diffuseMap=tex;m.opacityMap=tex;m.opacityMapChannel='a';m.alphaTest=.37;m.cull=pc.CULLFACE_NONE;m.diffuseVertexColor=true;m.update();}
    const branch=(a:P,b:P,r0:number,r1:number)=>{const d=new pc.Vec3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize(),u=new pc.Vec3().cross(d,Math.abs(d.y)>.95?new pc.Vec3(1,0,0):new pc.Vec3(0,1,0)).normalize(),v=new pc.Vec3().cross(d,u).normalize(),p=(o:P,r:number,t:number):P=>[o[0]+r*(u.x*Math.cos(t)+v.x*Math.sin(t)),o[1]+r*(u.y*Math.cos(t)+v.y*Math.sin(t)),o[2]+r*(u.z*Math.cos(t)+v.z*Math.sin(t))];for(let j=0;j<6;j++){const t=j*Math.PI*2/6,n=(j+1)*Math.PI*2/6;quad(batch(bark),p(a,r0,t),p(a,r0,n),p(b,r1,n),p(b,r1,t));}};
    const foliage=(m:pc.StandardMaterial,x:number,y:number,z:number,w:number,h:number,angle:number,shade:number)=>{const dx=Math.cos(angle)*w*.5,dz=Math.sin(angle)*w*.5;quad(batch(m),[x-dx,y-h*.5,z-dz],[x+dx,y-h*.5,z+dz],[x+dx,y+h*.5,z+dz],[x-dx,y+h*.5,z-dz],[shade,shade,shade]);};
    for(let i=0;i<420;i++){const x=lotNo===2?-88+rand(i+700)*176:-140+rand(i+700)*280,z=lotNo===2?-79+rand(i+1200)*180:-100+rand(i+1200)*285;if(lotDistance(x,z)<3.3||nearest(x,z).d<(sakura?8.2:6.5)||entryDistance(x,z).d<6||(lotNo===1&&z>18&&z<55&&Math.abs(x-5)<67)||(lotNo===1&&z<-16&&z>-60&&Math.abs(x-5)<46)||(lotNo===4&&Math.abs(x-12)<66&&z>5)||(lotNo===5&&z>22&&z<53&&Math.abs(x-5)<52)||z<-8&&z>-35&&Math.abs(x-5)<30)continue;
      const y=ground(x,z),h=4.2+rand(i+1700)*8.6,r=h*(.18+rand(i+77)*.14),pink=sakura&&(lotDistance(x,z)<19||nearest(x,z).d<20)&&rand(i+918)<.76,conifer=!pink&&rand(i+888)>.55,m=pink?cherry:conifer?needle:leaves,bend=(rand(i+123)-.5)*.7;branch([x,y-.08,z],[x+bend,y+h*.91,z+.14],.10+h*.014,.035);
      const count=conifer?9:8;for(let j=0;j<count;j++){const seed=i*37+j,a=rand(seed+33)*Math.PI*2,t=conifer?.32+j*.062:.40+rand(seed+22)*.44,reach=r*(conifer?1-t*.72:.52+rand(seed+50)*.50),px=x+Math.cos(a)*reach,pz=z+Math.sin(a)*reach,py=y+h*t;branch([x+bend*t,py-.35,z],[px,py+.45,pz],.045,.013);const w=conifer?h*.37*(1-t*.50):r*1.45,hh=conifer?h*.24:r*1.18,shade=.66+rand(seed+77)*.34;foliage(m,px,py+.45,pz,w,hh,a,shade);foliage(m,px,py+.45,pz,w*.9,hh,a+Math.PI*.5,shade);}
      for(let k=0;k<3;k++)foliage(m,x+bend,y+h*.86,z,h*.36,h*.30,k*Math.PI/3,.83);
    }
    // Low understory beside the asphalt, kept clear of the driveway and viewing corridor.
    for(let i=0;i<320;i++){const x=-60+rand(i+6000)*120,z=-38+rand(i+7100)*90,p=lotDistance(x,z),r=nearest(x,z).d;if(p<1.1||r<4.7||entryDistance(x,z).d<5||lotNo===1&&z>10&&Math.abs(x-4)<25)continue;const h=.32+rand(i+6600)*.75,y=ground(x,z);for(let k=0;k<2;k++)foliage(leaves,x,y+h*.46,z,h*1.5,h,k*Math.PI/2,.72);}
    const facade=material([.30,.29,.25],.05),frameMat=material([.11,.13,.14],.26),hardware=material([.48,.49,.46],.38),dark=material([.055,.06,.055],.08);
    const roofPanel=(x:number,z:number,w:number,d:number,h:number,rise:number)=>{const B=batch(roof),e=d*.5+.38,half=w*.5+.32,top=h+rise;quad(B,[x-half,h,z-e],[x-half,top,z],[x+half,top,z],[x+half,h,z-e]);quad(B,[x-half,top,z],[x-half,h,z+e],[x+half,h,z+e],[x+half,top,z]);for(const side of [-1,1]){const X=x+side*half;quad(batch(facade),[X,h,z-e],[X,h,z+e],[X,top,z],[X,h,z-e]);cube(frameMat,x,h-.045,z+side*e,w+.70,.10,.14);roundColumn(hardware,x+side*(w*.5-.16),.10,z-e-.04,.038,h-.10,8);}cube(roof,x,top+.03,z,w+.72,.095,.15);};
    const bench=(x:number,z:number,angle=0)=>{for(const a of [-.67,.67]){const p=Math.cos(angle*Math.PI/180)*a,q=Math.sin(angle*Math.PI/180)*a;cube(frameMat,x+p,.22,z+q,.12,.44,.39,angle);cube(frameMat,x+p,.61,z+q+.15,.07,.70,.09,angle);}for(let k=0;k<4;k++){cube(wood,x,.49,z-.20+k*.115,1.78,.065,.09,angle);cube(wood,x,.65+k*.105,z+.19,1.78,.078,.055,angle);}};
    const facility=(x:number,z:number,w:number,d:number)=>{cube(concrete,x,1.34,z,w,2.68,d);cube(facade,x,.16,z,w+.10,.32,d+.10);roofPanel(x,z,w,d,2.73,.66);const front=z-d*.5-.045,dx=x-w*.25,wx=x+w*.22,ww=w*.29;cube(frameMat,dx,1.08,front,1.07,2.12,.075);cube(roof,dx,1.04,front-.047,.90,1.98,.05);cube(hardware,dx+.31,1.07,front-.09,.14,.035,.055);
      cube(frameMat,wx,1.70,front,ww+.12,.80,.085);cube(windowMat,wx,1.70,front-.05,ww,.66,.04);for(let i=-1;i<=1;i++)cube(frameMat,wx+i*ww*.32,1.70,front-.075,.045,.66,.035);cube(hardware,wx,1.31,front-.10,ww+.15,.08,.15);
      for(let k=0;k<3;k++)cube(concrete,dx,.055+k*.055,front-.44+k*.13,1.26,.11,.31);cube(frameMat,x,2.30,front-.035,w*.83,.13,.12);for(let j=0;j<Math.ceil(w/.8);j++)cube(facade,x-w/2+j*.8,1.48,front+.012,.014,2.24,.01);cube(hardware,x+w/2+.045,.83,z+.5,.085,.7,.82);for(let k=0;k<7;k++)cube(dark,x+w/2+.095,.57+k*.075,z+.5,.015,.025,.66);};
    const stone=(x:number,y:number,z:number,w:number,h:number,d:number,seed:number)=>{const b=batch(rock),N=9,ring=[.73,1,.68],ys=[-.5,-.06,.5],base=b.p.length/3;for(let j=0;j<3;j++)for(let k=0;k<N;k++){const a=k*2*Math.PI/N,r=ring[j]*(.80+rand(seed+k*13+j*23)*.35);b.p.push(x+Math.cos(a)*w*.5*r,y+h*(ys[j]+(rand(seed+k+j*2)-.5)*.12),z+Math.sin(a)*d*.5*r);b.u.push(k/N,j*.5);b.c.push(1,1,1,1);}for(let j=0;j<2;j++)for(let i=0;i<N;i++){const q=base+j*N+i,r=base+j*N+(i+1)%N;b.i.push(q,q+N,r,r,q+N,r+N);}for(let j=1;j<N-1;j++)b.i.push(base+N*2,base+N*2+j+1,base+N*2+j);};
    const signBoard=(x:number,y:number,z:number,label:string,width=1.6)=>{const cv=document.createElement('canvas');cv.width=512;cv.height=160;const ctx=cv.getContext('2d')!;ctx.fillStyle='#263a32';ctx.fillRect(0,0,512,160);ctx.strokeStyle='#d3d7ca';ctx.lineWidth=7;ctx.strokeRect(8,8,496,144);ctx.font='bold 53px sans-serif';ctx.fillStyle='#e7e7d8';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,256,81);const t=new pc.Texture(app.graphicsDevice,{width:512,height:160,mipmaps:true});t.setSource(cv);textures.push(t);const sm=material([.9,.9,.9],.12);sm.diffuseMap=t;sm.cull=pc.CULLFACE_NONE;sm.update();quad(batch(sm),[x-width/2,y-.25,z],[x+width/2,y-.25,z],[x+width/2,y+.25,z],[x-width/2,y+.25,z]);};
    const pathMat=material([.37,.39,.36],.12),grassMat=material([.27,.33,.15],.06);
    const promenade=(x0:number,x1:number,z:number)=>{cube(pathMat,(x0+x1)/2,.085,z,x1-x0,.17,4.2);for(let x=x0+.5;x<x1;x+=1.6){roundColumn(frameMat,x,.13,z+1.95,.047,1.15,10);if(x+1.6<x1){cube(frameMat,x+.8,1.22,z+1.95,1.60,.07,.075);for(const y of [.50,.84])cube(frameMat,x+.8,y,z+1.95,1.60,.045,.045);}}};
    if(lotNo===1){
      promenade(-42,43,25.55);for(const x of [-32,-16,0,16,32])bench(x,25.1);
      cube(concrete,-34,.14,19,5,.28,1.2);signBoard(-34,1.5,20,sakura?'桜霞峠  692m':'白峰峠  980m',2.1);for(const x of [-35,-33])roundColumn(frameMat,x,.0,20,.04,1.45,8);
      facility(43,17,5.4,4.3);signBoard(43,2.42,14.78,'RESTROOM',2);
      for(const x of [-32,32]){roundColumn(postMat,x-5,.0,-23,.05,1.9,10);signBoard(x-5,1.7,-23.08,x<0?'入口 P':'出口',1.15);}
    }
    if(lotNo===2){for(const x of [-10,-5])for(const z of [4,7]){cube(concrete,x,.10,z,.37,.20,.37);cube(wood,x,1.43,z,.19,2.66,.19);}for(const z of [4,7])cube(wood,-7.5,2.74,z,5.3,.20,.19);roofPanel(-7.5,5.5,5.6,3.4,2.87,.79);for(let i=0;i<7;i++)cube(wood,-10+i*.83,2.73,5.5,.09,.15,3.3);bench(-7.5,6.35);signBoard(-7.5,2.36,3.90,'森林休憩所',1.8);}
    if(lotNo===3){
      promenade(-16,34,20.2);for(const x of [-12,8,26])bench(x,20.1);
      cube(grassMat,33,.045,-6,7,.09,12);
      for(let i=0;i<33;i++){const x=-19+i*1.65,z=23.3+(x+17)*.037,h=3.4+rand(i+800)*.8;stone(x,-h*.5,z,1.95,h,1.3,i*49+17);}
      signBoard(-15,1.6,17.5,'森林展望広場',2.4);for(const x of [-16,-14])roundColumn(postMat,x,0,17.5,.045,1.5,8);
    }
    if(lotNo===4){
      const trail:P[]=[];for(let i=0;i<=48;i++){const t=i/48,z=22+t*39,x=-3+Math.sin(t*4.3)*9+t*15;trail.push([x,z,Math.max(0,ground(x,z)+.20)]);}ribbon(trail,2.4,.02,pathMat,'Walking trail up grassy hill');
      const tx=trail[trail.length-1][0],tz=61,ty=ground(tx,tz),deckY=ty+1.15;
      for(const x of [tx-3.7,tx+3.7])for(const z of [tz-2.4,tz+2.4])roundColumn(postMat,x,ground(x,z)-.1,z,.19,Math.max(.5,deckY-ground(x,z)+.1),12);
      cube(wood,tx,deckY,tz,8.2,.30,5.8);for(const x of [tx-3.7,tx+3.7])for(const z of [tz-2.4,tz+2.4])roundColumn(frameMat,x,deckY,z,.085,1.10,10);
      for(const z of [tz-2.5,tz+2.5])for(const y of [.55,1.08])cube(frameMat,tx,deckY+y,z,7.5,.08,.08);
      for(let i=0;i<20;i++){const x=-25+i*3.2;cube(concrete,x,.09,21.1,1.45,.18,.30);}
      signBoard(-5,1.65,21.2,'山頂遊歩道 →',2);roundColumn(postMat,-5,0,21.2,.05,1.5,8);
    }
    if(lotNo===5){
      cube(pathMat,-15,.10,24.7,48,.20,8.1);facility(-24,25,17,7.0);signBoard(-24,2.44,21.42,'峠の茶屋',4.2);
      for(let i=0;i<5;i++){const x=-30+i*2.8;cube(frameMat,x,1.37,21.43,2.51,2.16,.10);cube(windowMat,x,1.37,21.35,2.35,2.02,.05);cube(frameMat,x,1.37,21.29,.056,2.02,.04);}
      for(const x of [-8,3,14])bench(x,25.5);
      for(const x of [2,13])for(const z of [23.5,28])roundColumn(postMat,x,.20,z,.12,2.8,10);
      roofPanel(7.5,25.75,12,4.7,3.0,.73);
      for(let i=0;i<9;i++)cube(paint,31+i*.48,.035,20.3,.23,.012,5.8);
      promenade(20,39,27.5);
      for(let i=0;i<3;i++){const x=-13+i*1.03,z=21.0;cube(i===0?roof:steel,x,.98,z,.91,1.84,.70);cube(windowMat,x,1.26,z-.36,.74,.66,.05);for(let j=0;j<5;j++)cube(lightMat,x-.27+j*.135,1.25,z-.39,.07,.14,.022);cube(dark,x,.48,z-.37,.50,.14,.04);}
    }
    for(let i=0;i<105;i++){const x=-46+rand(i+8270)*94,z=-35+rand(i+1950)*80;if(lotDistance(x,z)<1.9||nearest(x,z).d<5.3||entryDistance(x,z).d<5.2||lotNo===1&&z>8&&Math.abs(x-5)<22)continue;const scale=.28+rand(i+3811)**2*1.6;stone(x,ground(x,z)+scale*.21,z,scale*1.35,scale*.75,scale,i*39+919);}
    const lotLamps:pc.Entity[]=[];for(const x of (lotNo===1?[-43,-17,17,43]:lotNo===2?[-10,7,20]:lotNo===3?[-19,7,36]:lotNo===4?[-24,7,31]:[-33,7,42])){const z=lotNo===1?(Math.abs(x)>28?-20:22.5):lotNo===2?5.8:lotNo===5?18.8:lotNo===4?19:18.0;cube(concrete,x,.09,z,.41,.18,.41);roundColumn(postMat,x,.16,z,.076,5.03,12);cube(steel,x+.33,5.18,z,.71,.085,.085);cube(roof,x+.68,5.18,z,.51,.13,.30);cube(lightMat,x+.68,5.105,z,.40,.035,.22);if(night){const lamp=new pc.Entity('Downward warm parking luminaire');scene.addChild(lamp);lamp.setLocalPosition(x+.64,5,z);lamp.addComponent('light',{type:'spot',color:new pc.Color(1,.86,.70),intensity:cinematicParking?.92:.36,range:13,innerConeAngle:35,outerConeAngle:63,castShadows:false,shadowResolution:512,shadowBias:.14,normalOffsetBias:.025});lotLamps.push(lamp);}}
    // Summit at 980m; town at about 100m. A continuous slope connects the viewpoint to the plain.
    const valley=(x:number,z:number)=>(sakura?-480:-880)+6*Math.sin(x*.0011)+4*Math.sin(z*.0018);
    if(lotNo===1){
      const hills=(x:number,z:number)=>{const t=smoothstep((z-205)/1160),base=mix(natural(x,205),valley(x,z),t);return base+Math.sin(t*Math.PI)*(65*Math.sin(x*.008+z*.006)+34*Math.sin(x*.022-z*.011));};
      terrain('Upper slope to valley',-180,205,360,1160,75,100,hills,[.48,.58,.42]);
      const sideHills=(x:number,z:number)=>{const edge=x<0?-180:180,d=Math.abs(x-edge),t=smoothstep(d/850);return mix(z<=205?natural(edge,z):hills(edge,z),valley(x,z)+Math.max(0,1-smoothstep((z-500)/1000))*(290+120*Math.sin(x*.005+z*.007)+60*Math.sin(x*.013-z*.013)),t);};
      terrain('Western mountain slope',-2500,-125,2320,1490,115,115,sideHills,[.45,.55,.40]);
      terrain('Eastern mountain slope',180,-125,2320,1490,115,115,sideHills,[.45,.55,.40]);
      terrain('Town basin',-3700,1365,7400,5100,120,85,valley,[.35,.40,.32]);
      const points=batch(cityLight),lightPoint=(x:number,y:number,z:number,w:number,h:number,col:number[])=>{quad(points,[x-w,y,z],[x+w,y,z],[x+w,y+h,z],[x-w,y+h,z],col);quad(points,[x-w,y,z+w],[x+w,y,z+w],[x+w,y,z-w],[x-w,y,z-w],col);};
      // Clusters of irregular blocks with a road network, rather than identical cubes scattered on a slope.
      for(let i=0;i<3100;i++){const ix=Math.floor(rand(i+200)*116)-58,iz=Math.floor(rand(i+900)*90),x=ix*53+(rand(i+80)-.5)*20,z=1420+iz*51+(rand(i+44)-.5)*16,density=.58+.27*Math.sin(x*.002+z*.0018);if(rand(i+19)>density||ix%7===0||iz%9===0)continue;const y=valley(x,z),w=10+rand(i+12)*22,d=10+rand(i+13)*20,h=4+rand(i+15)**3*43;cube(cityMat,x,y+h*.5,z,w,h,d);
        if(night){const col=rand(i+18)>.75?[.64,.79,1]:[1,.54+rand(i+19)*.32,.18+rand(i+20)*.40];for(let j=0;j<Math.min(5,Math.floor(h/3)+1);j++)for(let k=0;k<Math.max(1,Math.floor(w/9));k++)if(rand(i*23+j*3+k)>.36)lightPoint(x-w*.35+k*8.8,y+1.8+j*3,z-d*.5-.08,.85,.95,col);}
      }
      if(night)for(let j=0;j<87;j++)for(let i=0;i<115;i++){const x=-3021+i*53+Math.sin(j*.08)*14,z=1405+j*51;if((i%7===0||j%9===0||j%9===1)&&rand(i+j*115+17)>.18)lightPoint(x,valley(x,z)+3.7,z,1.18,.78,rand(i*j+32)>.14?[1,.72,.29]:[.73,.86,1]);}
      for(let j=0;j<3;j++){const z0=6465+j*1650;terrain('Far mountain range '+j,-6500,z0,13000,1650,135,45,(x,z)=>{const t=clamp((z-z0)/1650);return -880+Math.sin(t*Math.PI)*(180+j*110+135*Math.sin(x*.0019+j*1.9)+110*Math.sin(x*.0042-j)+45*Math.sin(x*.012+z*.003));},[.32+j*.055,.40+j*.045,.42+j*.05]);}
    }else if(lotNo!==2){
      const outer=(x:number,z:number)=>{const t=smoothstep((z-205)/330),base=mix(natural(x,205),-95,t);return base+t*(42+44*Math.sin(x*.022+z*.014)+29*Math.sin(x*.038-z*.019));};
      terrain('Mountain shoulder',-180,205,360,330,70,66,outer,[.48,.55,.37]);
      for(const side of [-1,1])terrain('Continuous side slope '+side,side<0?-720:180,-125,540,660,64,76,(x,z)=>{const edge=side*180,t=smoothstep(Math.abs(x-edge)/540);return mix(z<=205?natural(edge,z):outer(edge,z),-80+85*Math.sin(x*.015+z*.009)+27*Math.sin(x*.039-z*.022),t);},[.46,.53,.38]);
      for(let j=0;j<4;j++){const z0=535+j*360;terrain('Layered mountain ridges '+j,-1100,z0,2200,390,115,32,(x,z)=>{const t=clamp((z-z0)/390);return -100+Math.sin(t*Math.PI)*(115+j*32+56*Math.sin(x*.009+j*1.9)+34*Math.sin(x*.023-j)+19*Math.sin(x*.058+z*.008));},[.34+j*.045,.42+j*.04,.36+j*.047]);}
    }else for(let j=0;j<3;j++){const z0=108+j*155;terrain('Distant ridge '+j,-620,z0,1240,170,90,26,(x,z)=>{const t=clamp((z-z0)/170);return -16+Math.sin(t*Math.PI)*(40+j*8+13*Math.sin(x*.019+j*1.9)+11*Math.sin(x*.043-j));},[.44+j*.055,.49+j*.045,.44+j*.05]);}

    for(const [m,b] of batches)draw('Batched scenery',b,m,m!==cityLight&&m!==cityMat&&m!==leaves&&m!==needle);
    const light=new pc.Entity('Natural mountain light');scene.addChild(light);light.setEulerAngles(48,-38,0);light.addComponent('light',{type:'directional',color:cinematicNight?new pc.Color(.64,.75,1):night?new pc.Color(.94,.96,1):new pc.Color(1,.94,.84),intensity:cinematicNight?.40:night?.74:1.4,castShadows:true,shadowDistance:45,shadowResolution:cinematicEnabled()?2048:1024,normalOffsetBias:.025});
    // Cool moon fill and an unobtrusive soft key for the currently selected rival. No hard orange-only silhouettes.
    const softKey=new pc.Entity('Parking soft key'),subjectRim=new pc.Entity('Parking reflected light');for(const entity of [softKey,subjectRim])scene.addChild(entity);
    if(cinematicNight){softKey.addComponent('light',{type:'omni',color:new pc.Color(1,.94,.86),intensity:.82,range:10,castShadows:false});subjectRim.addComponent('light',{type:'omni',color:new pc.Color(.78,.86,1),intensity:.24,range:9,castShadows:false});}
    // Contact occlusion under vehicle bodies remains visible even in NORMAL mode.
    const shadowCv=document.createElement('canvas');shadowCv.width=shadowCv.height=128;const shadowCtx=shadowCv.getContext('2d')!;const grad=shadowCtx.createRadialGradient(64,64,11,64,64,64);grad.addColorStop(0,'rgba(0,0,0,.94)');grad.addColorStop(.5,'rgba(0,0,0,.75)');grad.addColorStop(1,'rgba(0,0,0,0)');shadowCtx.fillStyle=grad;shadowCtx.fillRect(0,0,128,128);const shadowTex=new pc.Texture(app.graphicsDevice,{width:128,height:128,mipmaps:true});shadowTex.setSource(shadowCv);textures.push(shadowTex);const shadowMat=material([0,0,0],0);shadowMat.opacityMap=shadowTex;shadowMat.opacityMapChannel='a';shadowMat.opacity=cinematicNight?.82:.55;shadowMat.blendType=pc.BLEND_NORMAL;shadowMat.depthWrite=false;shadowMat.useLighting=false;shadowMat.update();const shadows=fresh();for(const slot of slots){const x=slot*6-3;quad(shadows,[x-1.4,.036,-2.8],[x-1.4,.036,2.8],[x+1.4,.036,2.8],[x+1.4,.036,-2.8]);}draw('Vehicle contact shadows',shadows,shadowMat,false);
    scene.on('destroy',()=>{for(const m of materials)m.destroy();for(const mesh of meshes)mesh.destroy();for(const t of textures)t.destroy();});
    root.classList.add('showroom-open');mode.classList.add('rival-ui');mode.style.setProperty('visibility','visible','important');mode.style.setProperty('pointer-events','auto','important');mode.style.zIndex='100';cameraMotion=0;let target=0,current=0;let entered=!preview;let viewBlend=preview?0:1;
    if(!preview&&sample.length)target=current=slots[0]*6-3;
    rivalTick=(dt:number)=>{current+=(target-current)*Math.min(1,dt*5);viewBlend+=((entered?1:0)-viewBlend)*Math.min(1,dt*2.5);const v=spec.view,shot=spec.shot,t=viewBlend;camera.setPosition(300+mix(v[0],current+shot[0],t),mix(v[1],shot[1],t),mix(v[2],shot[2],t));const dx=shot[3]-shot[0],dz=shot[5]-shot[2],L=Math.hypot(dx,dz)||1,shift=(root.clientWidth<root.clientHeight?.45:2.05)*t;camera.lookAt(300+mix(v[3],current+shot[3],t)-dz/L*shift,mix(v[4],shot[4],t),mix(v[5],shot[5],t)+dx/L*shift);camera.camera!.fov=mix(63,shot[6]+(root.clientWidth<root.clientHeight?12:0),t);if(softKey.light){softKey.setLocalPosition(current+shot[0]*.42,3.5,shot[2]*.48);softKey.light.intensity=mix(.12,.82,t);subjectRim.setLocalPosition(current+2.8,2.6,3.1);subjectRim.light!.intensity=mix(.08,.24,t);}optics.focus(entered&&t>.85,Math.hypot(shot[0]-shot[3],shot[1]-shot[4],shot[2]-shot[5]));if(lotLamps.length){let best=lotLamps[0];for(const lamp of lotLamps)if(Math.abs(lamp.getLocalPosition().x-current)<Math.abs(best.getLocalPosition().x-current))best=lamp;for(const lamp of lotLamps){const cast=cinematicParking&&lamp===best;if(lamp.light!.castShadows!==cast)lamp.light!.castShadows=cast;}}};rivalTick(0);app.on('update',rivalTick);
    let chosen=0,detail:'browse'|'menu'|'course'='browse';
    const lotNames=sakura?sakuraParking.map(p=>p.name):['山頂展望台','森林中腹','山腹展望広場','高原展望台','峠の茶屋'];
    const stakeFor=(key:string)=>key==='reina'?10000:key==='mana'?7000:5000;
    const show=()=>{
      mode.replaceChildren();mode.classList.remove('course-full');mode.style.cssText='position:absolute;inset:0;width:100%;height:100%;max-width:none;background:transparent;visibility:visible!important;pointer-events:none!important;z-index:100;padding:0;display:block';
      const button=(label:string,fn:()=>void)=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;b.style.cssText='pointer-events:auto;min-height:32px;padding:6px 12px;font-size:clamp(11px,1.6vw,16px);white-space:nowrap';return b;};
      const home=button('ホーム',closeMode);home.style.marginLeft='auto';
      if(!entered){
        const panel=document.createElement('div');panel.style.cssText='position:absolute;left:3%;top:5%;bottom:4%;width:30%;min-width:155px;max-width:290px;display:flex;flex-direction:column;gap:5px;background:#08101bef;border-left:3px solid #f86c3b;padding:10px;box-sizing:border-box;pointer-events:auto;overflow-y:auto';
        const h=document.createElement('h2');h.textContent='PARKING SELECT';h.style.cssText='font-size:clamp(16px,2.8vw,30px);margin:0 0 4px';panel.append(h);
        for(let n=1;n<=5;n++){const b=button('PA 0'+n+' '+lotNames[n-1]+' / '+parkingPools[n-1].length+' 人',()=>{if(lotNo!==n)void rivals(kind,id,name,night,'PARKING '+n,true);});b.style.whiteSpace='normal';b.style.flexShrink='0';if(lotNo===n)b.style.borderColor='#f86c3b';panel.append(b);}
        const enter=button(sample.length?'入場':'ライバル不在',()=>{if(!sample.length)return;entered=true;chosen=0;detail='browse';target=slots[0]*6-3;show();});enter.disabled=!sample.length;
        const bottom=document.createElement('div');bottom.style.cssText='display:flex;gap:5px;flex-wrap:wrap;pointer-events:auto';bottom.append(button('戻る',back),home);panel.append(enter,bottom);mode.append(panel);return;
      }
      const k=sample[chosen].k,key=keys[chosen],stake=stakeFor(key);
      // Separate opponent identity from the action strip so the 3D scene remains the focus.
      mode.style.border='0';mode.style.borderRadius='0';
      const info=document.createElement('div');info.style.cssText='position:absolute;right:3%;top:5%;width:29%;min-width:160px;max-width:340px;color:#edf2f8;box-sizing:border-box;text-align:left;background:linear-gradient(110deg,#111c2aee,#0b121bc9);border:1px solid #9cafc553;border-left:3px solid #f86c3b;padding:clamp(7px,1.1vw,15px);box-shadow:0 5px 20px #0005;pointer-events:auto';
      const meta=document.createElement('div');meta.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:7px;color:#b6c3d3;font:600 clamp(9px,1.2vw,12px) system-ui;letter-spacing:.09em';
      const counter=document.createElement('span');counter.textContent='RIVAL '+String(chosen+1).padStart(2,'0')+' / '+String(sample.length).padStart(2,'0');const pa=document.createElement('span');pa.textContent='PA '+String(lotNo).padStart(2,'0');meta.append(counter,pa);
      const title=document.createElement('h2');title.style.cssText='margin:4px 0 6px;color:#f7f8fa;font-size:clamp(17px,2.7vw,31px);line-height:1.16;font-weight:900;letter-spacing:.025em';title.textContent=characters[key].name;
      const identity=document.createElement('div');identity.style.cssText='display:flex;justify-content:space-between;align-items:flex-end;gap:8px;border-top:1px solid #879aaf55;padding-top:6px';
      const model=document.createElement('strong');model.textContent=k;model.style.cssText='font-size:clamp(11px,1.4vw,17px);color:#d1dce8';
      const wager=document.createElement('div');wager.style.cssText='display:flex;flex-direction:column;text-align:right;line-height:1.12;color:#ffce8a';const wagerLabel=document.createElement('small');wagerLabel.textContent='掛け金';wagerLabel.style.cssText='font-size:clamp(9px,1vw,11px);font-weight:500;color:#b9c6d4';const amount=document.createElement('strong');amount.textContent=stake.toLocaleString()+' C';amount.style.cssText='font-size:clamp(15px,2.1vw,23px);font-variant-numeric:tabular-nums';wager.append(wagerLabel,amount);identity.append(model,wager);info.append(meta,title,identity);
      const move=(d:number)=>{chosen=(chosen+d+sample.length)%sample.length;target=slots[chosen]*6-3;detail='browse';show();};
      const controls=document.createElement('div');controls.style.cssText='display:flex;flex-direction:column;gap:5px;width:100%;pointer-events:auto;padding-top:8px';
      const heading=document.createElement('div');heading.style.cssText='height:clamp(23px,4vh,35px);display:flex;align-items:center;justify-content:center;font:800 clamp(10px,1.25vw,14px) system-ui;letter-spacing:.10em;color:#e6edf6;background:linear-gradient(90deg,#253649ed,#15202ee0);border:1px solid #9cafc553;border-left:3px solid #f86c3b';heading.textContent=detail==='browse'?'RIVAL SELECT':detail==='menu'?'BATTLE MENU':'COURSE INFORMATION';controls.append(heading);
      const icons:Record<string,string>={
        back:'<path d="m15 5-7 7 7 7M8 12h12"/>',
        next:'<path d="m9 5 7 7-7 7m7-7H4"/>',
        select:'<circle cx="12" cy="12" r="9"/><path d="m7 12 3.5 3.5L17 9"/>',
        start:'<path d="M5 21V3m1 1c4-2 7 3 13 0v10c-6 3-9-2-13 0"/><path fill="currentColor" stroke="none" d="M7 4h3v4H7zm6 2h3v4h-3zm3 4h3v4h-3zm-6-2h3v4h-3zm-3 4h3v3H7z"/>',
        profile:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.3" r="2.1"/><path d="M5 16c0-3 7-3 7 0m2-7h4m-4 3h4m-4 3h3"/>',
        course:'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zm6-2v16m6-14v16"/><path d="m5.5 8 2 2 4-2 2 6 5-4" stroke="#f89a65"/><circle cx="5.5" cy="8" r=".85" fill="#f89a65" stroke="none"/><circle cx="18.5" cy="10" r=".85" fill="#f89a65" stroke="none"/>'
      };
      const tile=(label:string,icon:string,fn:()=>void,primary=false)=>{const b=button('',fn);b.title=label;b.setAttribute('aria-label',label);b.style.cssText='pointer-events:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-width:0;padding:3px 0;background:transparent;border:0;text-align:center;font:750 clamp(9px,1.1vw,12px) system-ui;letter-spacing:0;color:#e0e7ef';
        const emblem=document.createElement('span');emblem.style.cssText='display:grid;place-items:center;width:clamp(38px,7.3vh,62px);aspect-ratio:1;border:1px solid '+(primary?'#ff9c70':'#758da8')+';border-radius:5px;background:'+(primary?'linear-gradient(145deg,#cc693f,#512b20)':'linear-gradient(145deg,#40556d,#121f31 72%)')+';color:'+(primary?'#fff4e8':'#e1ecf7')+';box-shadow:inset 0 0 0 2px #101b2399,0 2px 6px #0007';
        emblem.innerHTML='<svg viewBox="0 0 24 24" width="70%" height="70%" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+icons[icon]+'</svg>';emblem.setAttribute('aria-hidden','true');const caption=document.createElement('span');caption.textContent=label;b.append(emblem,caption);return b;};
      const row=document.createElement('div');row.style.cssText='display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;align-items:center;background:linear-gradient(90deg,#101a27df,#172332b0);border-bottom:1px solid #64788c80;padding:5px 4px';
      if(detail==='browse'){
        const prev=tile('前へ','back',()=>move(-1)),next=tile('次へ','next',()=>move(1));prev.disabled=next.disabled=sample.length<2;row.append(prev,tile('選択','select',()=>{detail='menu';show();},true),next);controls.append(row);
      }else if(detail==='menu'){
        const profile=tile('プロフィール','profile',()=>{});profile.disabled=true;profile.style.opacity='.50';profile.title='未実装';profile.setAttribute('aria-label','プロフィール（未実装）');
        row.append(tile('スタート','start',()=>launchTA(id,night,{car:k,driver:key}),true),profile,tile('コース情報','course',()=>{detail='course';show();}));controls.append(row);
      }else{
        const data=document.createElement('div');data.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:4px 8px;font-size:clamp(10px,1.25vw,14px);padding:8px 10px;line-height:1.35;background:#101a29e8;border:1px solid #879aaf55;color:#e8edf5';for(const line of [name,night?'夜':'昼',lotNames[lotNo-1],sakura?Math.round(sakuraRoute[sakuraParking[lotNo-1].index][1])+' m':'1 VS 1（試験実装）']){const item=document.createElement('span');item.textContent=line;data.append(item);}controls.append(data);
      }
      const actions=document.createElement('div');actions.style.cssText='position:absolute;left:3%;bottom:5%;display:flex;gap:7px;pointer-events:auto';const goBack=button('戻る',()=>{if(detail==='course')detail='menu';else if(detail==='menu')detail='browse';else{entered=false;target=0;}show();});actions.append(goBack,home);
      const rail=document.createElement('div');rail.style.cssText='position:absolute;right:3%;top:5%;width:30%;min-width:165px;max-width:340px;display:flex;flex-direction:column;pointer-events:auto';info.style.position='relative';info.style.inset='auto';info.style.width='100%';info.style.minWidth='0';info.style.maxWidth='none';if(root.clientWidth<root.clientHeight){rail.style.width='88%';rail.style.maxWidth='none';}rail.append(info,controls);mode.append(rail,actions);
    };show();
    for(let i=0;i<sample.length;i++){try{const k=sample[i].k;const asset=await Promise.race([load(cars[k].url),new Promise<pc.Asset>((_,reject)=>setTimeout(()=>reject(new Error('Car load timeout')),12000))]);if(serial!==rivalSerial)return;const holder=new pc.Entity(k);scene.addChild(holder);holder.setLocalPosition(slots[i]*6-3,0,0);const rivalModel=(asset.resource as {instantiateRenderEntity():pc.Entity}).instantiateRenderEntity();fitCar(rivalModel,holder,k);if(keys[i]==='iroha'&&k==='SR14')irohaRivalPaint(rivalModel);if(keys[i]==='hinata'&&k==='SR15')hinataRivalPaint(rivalModel);if(k==='RB34')await applyCustom(app,rivalModel,holder,keys[i]==='reina'?reinaRivalCustom():{color:'',stickers:[]},k);if(serial!==rivalSerial)return;if(cinematicNight)for(const r of rivalModel.findComponents('render') as pc.RenderComponent[])for(const mi of r.meshInstances){const m=mi.material;if(m instanceof pc.StandardMaterial&&!/lamp|headlight|tail.?light|indicator/i.test(m.name+' '+mi.node.name)){const clone=m.clone();clone.emissiveIntensity=0;clone.emissiveMap=null;clone.update();mi.material=clone;}}rivalVehicleLights(rivalModel,holder,k,night,-1,true);const driver=await Promise.race([load(characters[keys[i]].url),new Promise<pc.Asset>((_,reject)=>setTimeout(()=>reject(new Error('Character load timeout')),12000))]);if(serial!==rivalSerial)return;const personHolder=new pc.Entity('Rival driver');holder.addChild(personHolder);personHolder.setLocalPosition(1.6,0,-.3);const mesh=(driver.resource as {instantiateRenderEntity():pc.Entity}).instantiateRenderEntity();const origin=personHolder.getPosition().clone();personHolder.addChild(mesh);if(cinematicNight){characterMatte(mesh);for(const r of mesh.findComponents('render') as pc.RenderComponent[])for(const mi of r.meshInstances)if(mi.material instanceof pc.StandardMaterial){mi.material.emissiveIntensity=.035;mi.material.update();}}const bb=bounds(mesh);if(bb){const k=1.65/Math.max(.001,bb.halfExtents.y*2);mesh.setLocalScale(k,k,k);mesh.setLocalPosition(-(bb.center.x-origin.x)*k,-(bb.center.y-origin.y-bb.halfExtents.y)*k,-(bb.center.z-origin.z)*k);}for(const anim of mesh.findComponents('anim'))anim.enabled=false;const rivalClips=(driver.resource as {animations?:pc.Asset[]}).animations??[];const crossed=rivalClips.find(x=>/arms.?cross|crossed.?arms|folded.?arms/i.test(x.name))??(keys[i]==='iroha'?(rivalClips.find(x=>x.name.includes('01a235df'))??rivalClips[2]??rivalClips[0]):keys[i]==='reina'?rivalClips.find(x=>/idle|stand|breath/i.test(x.name)):keys[i]==='hinata'?rivalClips.find(x=>x.name==='RelaxedStanding'):undefined);poseRivalDriver(personHolder,mesh,holder,rivalModel,poses[i],crossed,keys[i]);await new Promise<void>(resolve=>setTimeout(resolve,150));}catch(e){console.warn('Rival asset',e);}}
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
  for(const label of ['キャラ','ショップ','ガチャ','イベント']){const button=document.createElement('button');button.textContent=label;button.onclick=()=>{if(label==='ショップ'){openShopMenu();return;}if(label==='キャラ'){const panel=document.createElement('div');panel.className='character-page';const heading=document.createElement('h2');heading.textContent='CHARACTER / SELECT DRIVER';panel.append(heading);const list=document.createElement('div');list.className='character-list';panel.append(list);let pendingCharacter=character;const confirm=document.createElement('button');confirm.textContent='SELECT';confirm.disabled=true;for(const key of ['iroha','reina','mana','hinata'] as const){const item=document.createElement('button');item.className='character-choice';item.textContent=characters[key].name;item.classList.toggle('chosen',key===character);item.onclick=()=>{pendingCharacter=key;for(const x of Array.from(list.children))x.classList.toggle('chosen',x===item);confirm.disabled=key===character;};list.append(item);}confirm.onclick=()=>{localStorage.setItem('next-character',pendingCharacter);location.search='?home=1&v='+VERSION+'&_='+Date.now();};const back=document.createElement('button');back.textContent='BACK';back.onclick=()=>panel.remove();panel.append(confirm,back);root.append(panel);return;}const panel=document.createElement('div');panel.className='ta-panel';const title=document.createElement('strong');title.textContent=label+' / 準備中';const back=document.createElement('button');back.textContent='戻る';back.onclick=()=>panel.remove();panel.append(title,back);root.append(panel);};homeNav.append(button);}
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
  app.on('update',(dt:number)=>{if(character==='iroha'||character==='hinata'||seated||introActive||modeOpen||garageOpen||!person.enabled){if(gesture>=0&&!seated&&!introActive)finishGesture();if(seated)manaIdleBase.clear();else resetManaIdle();return;}if(gesture<0){idleWait-=dt;if(idleWait>0){if(character==='mana')swayMana(dt);return;}resetManaIdle();gesture=character==='mana'?[1,5,6,7,4][Math.floor(Math.random()*5)]:Math.floor(Math.random()*5);gestureTime=0;gestureBase.clear();for(const n of rest.keys())gestureBase.set(n,n.getLocalRotation().clone());basePersonY=person.getLocalPosition().y;model.anim!.enabled=false;}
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
