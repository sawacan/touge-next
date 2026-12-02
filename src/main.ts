import * as pc from 'playcanvas';
import './style.css';
const root=document.querySelector<HTMLDivElement>('#app')!;
const canvas=document.createElement('canvas'); canvas.setAttribute('aria-label','3D garage view'); root.prepend(canvas);
const errorBox=document.querySelector<HTMLOutputElement>('#error')!;
function fail(error:unknown){errorBox.style.display='block';errorBox.textContent='3D表示エラー: '+String(error);}
async function start(){
  const app=new pc.Application(canvas,{graphicsDeviceOptions:{antialias:true,powerPreference:'high-performance'}});
  app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);app.setCanvasResolution(pc.RESOLUTION_AUTO);
  app.graphicsDevice.maxPixelRatio=Math.min(window.devicePixelRatio||1,2);
  app.start();
  app.scene.ambientLight=new pc.Color(.39,.43,.52);
  app.scene.exposure=1.3;
  const camera=new pc.Entity('garage-camera');
  camera.addComponent('camera',{clearColor:new pc.Color(.018,.025,.043),fov:51,nearClip:.1,farClip:130});app.root.addChild(camera);
  const sun=new pc.Entity('key-light');sun.addComponent('light',{type:'directional',intensity:2,castShadows:true,shadowResolution:1024,color:new pc.Color(.94,.95,1)});sun.setEulerAngles(50,30,0);app.root.addChild(sun);
  const fill=new pc.Entity('fill-light');fill.addComponent('light',{type:'omni',intensity:.85,range:10,color:new pc.Color(1,.4,.19)});fill.setPosition(-3,3,1);app.root.addChild(fill);
  function mat(rgb:[number,number,number],metal=.3,gloss=.7){const m=new pc.StandardMaterial();m.diffuse=new pc.Color(...rgb);m.useMetalness=true;m.metalness=metal;m.gloss=gloss;m.update();return m;}
  const floor=mat([.11,.13,.17],.4,.75),body=mat([.16,.18,.23],.85,.9),glass=mat([.025,.05,.075],.4,.93),tire=mat([.012,.014,.017],.02,.2),alloy=mat([.28,.31,.35],.85,.9),orange=mat([.9,.2,.045],.3,.7);
  function box(name:string,pos:[number,number,number],scale:[number,number,number],m:pc.StandardMaterial,parent:pc.Entity=app.root){
    const e=new pc.Entity(name);e.addComponent('render',{type:'box',material:m,castShadows:true,receiveShadows:true});e.setLocalPosition(...pos);e.setLocalScale(...scale);parent.addChild(e);return e;
  }
  box('garage-floor',[0,-.18,0],[14,.3,13],floor);
  const car=new pc.Entity('vehicle-placeholder');app.root.addChild(car);
  box('body',[0,.77,0],[1.85,.48,4.05],body,car);
  box('cabin',[0,1.22,-.37],[1.5,.45,1.75],body,car);
  box('front-glass',[0,1.23,.55],[1.45,.35,.12],glass,car);
  box('rear-glass',[0,1.23,-1.25],[1.45,.3,.12],glass,car);
  box('front-lip',[0,.51,2.01],[1.83,.19,.14],body,car);
  box('rear-lip',[0,.51,-2.01],[1.83,.19,.14],body,car);
  box('hood-detail',[0,1.015,1.1],[1.28,.015,.065],orange,car);
  for(const side of [-1,1]) for(const z of [-1.27,1.23]){
    box('tire', [side*1.02,.36,z],[.35,.7,.69],tire,car);
    box('wheel',[side*1.21,.36,z],[.035,.43,.43],alloy,car);
  }
  for(const side of [-1,1]){
    box('headlight',[side*.71,.74,2.04],[.34,.12,.04],glass,car);
    box('tail-light',[side*.71,.75,-2.04],[.34,.1,.04],orange,car);
  }
  let yaw=30,pitch=22,dist=8.2;
  function updateCamera(){const a=yaw*Math.PI/180,b=pitch*Math.PI/180,t=new pc.Vec3(0,.8,0);camera.setPosition(t.x+Math.sin(a)*Math.cos(b)*dist,t.y+Math.sin(b)*dist,t.z+Math.cos(a)*Math.cos(b)*dist);camera.lookAt(t);}
  updateCamera();
  document.querySelector('#left')!.addEventListener('click',()=>{yaw-=16;updateCamera();});
  document.querySelector('#right')!.addEventListener('click',()=>{yaw+=16;updateCamera();});
  document.querySelector('#reset')!.addEventListener('click',()=>{yaw=30;pitch=22;dist=8.2;updateCamera();});
  let down=false,px=0,py=0;
  canvas.addEventListener('pointerdown',e=>{down=true;px=e.clientX;py=e.clientY;canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{if(!down)return;yaw+=(e.clientX-px)*.3;pitch=Math.min(70,Math.max(5,pitch-(e.clientY-py)*.2));px=e.clientX;py=e.clientY;updateCamera();});
  canvas.addEventListener('pointerup',()=>down=false);canvas.addEventListener('pointercancel',()=>down=false);
  canvas.addEventListener('wheel',e=>{dist=Math.min(15,Math.max(4,dist+e.deltaY*.01));updateCamera();},{passive:true});
  let frames=0,time=0;app.on('update',(dt:number)=>{frames++;time+=dt;if(time>=1){document.querySelector('#fps')!.textContent='FPS '+Math.round(frames/time);frames=0;time=0;}});
  window.addEventListener('resize',()=>app.resizeCanvas());
}
start().catch(fail);
