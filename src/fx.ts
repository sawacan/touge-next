import * as pc from 'playcanvas';
export function filmMode(){return localStorage.getItem('next-fx')==='film';}
export function animeMode(){return localStorage.getItem('next-fx')==='anime';}
export function realMode(){return localStorage.getItem('next-fx')!=='off';}
export function cinematic(app:pc.Application,camera:pc.Entity,race:boolean){
 if(!realMode())return;
 try{
 const frame=new pc.CameraFrame(app,camera.camera!);
 frame.rendering.toneMapping=pc.TONEMAP_ACES;
 frame.rendering.renderTargetScale=1;
 frame.bloom.intensity=animeMode()?.022:.035;
 frame.ssao.type=animeMode()?pc.SSAOTYPE_NONE:pc.SSAOTYPE_COMBINE;
 if(animeMode()){frame.rendering.samples=4;frame.grading.enabled=true;frame.grading.saturation=1.22;frame.grading.contrast=1.18;}
 if(filmMode()){frame.grading.enabled=true;frame.grading.saturation=.86;frame.grading.contrast=1.24;frame.bloom.intensity=.045;}
 frame.update();
 }catch(e){console.warn('Cinematic fallback',e);}
}
export function headlights(car:pc.Entity,is33:boolean){
 if(!realMode())return;
 const z=is33?2.30:2.20;
 for(const x of [-.64,.64]){
 const e=new pc.Entity('Headlight beam');car.addChild(e);e.setLocalPosition(x,.03,z);e.setLocalEulerAngles(-84,0,0);
 e.addComponent('light',{type:'spot',color:new pc.Color(1,.94,.82),intensity:5,range:65,innerConeAngle:15,outerConeAngle:32,castShadows:false});
 const glow=new pc.Entity('Headlight glow');car.addChild(glow);glow.setLocalPosition(x,.04,z-.025);glow.setLocalScale(.25,.10,.06);
 const mat=new pc.StandardMaterial();mat.diffuse=new pc.Color(.8,.8,.75);mat.emissive=new pc.Color(1,.94,.82);mat.emissiveIntensity=5;mat.update();glow.addComponent('render',{type:'sphere',material:mat,castShadows:false});
 }
}
