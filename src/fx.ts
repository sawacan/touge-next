import * as pc from 'playcanvas';
export function filmMode(){return localStorage.getItem('next-fx')==='film';}
export function animeMode(){return ['anime','toon'].includes(localStorage.getItem('next-fx')??'');}
export function realMode(){return localStorage.getItem('next-fx')!=='off';}
export function cinematic(app:pc.Application,camera:pc.Entity,race:boolean){
 if(!realMode())return;
 try{
 const frame=new pc.CameraFrame(app,camera.camera!);
 frame.rendering.toneMapping=pc.TONEMAP_ACES;
 frame.rendering.renderTargetScale=1;
 frame.bloom.intensity=animeMode()?.055:((localStorage.getItem('next-fx')??'on')==='on'?.012:.035);
 frame.ssao.type=animeMode()?pc.SSAOTYPE_NONE:pc.SSAOTYPE_COMBINE;
 if(animeMode()){frame.rendering.samples=localStorage.getItem('next-fx')==='toon'?2:4;frame.grading.enabled=false;}
 if(filmMode()){frame.grading.enabled=false;frame.bloom.intensity=.028;}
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

// Keep character textures and normal detail, but suppress plastic-like reflections.
export function characterMatte(model:pc.Entity){
 const cache=new Map<pc.Material,pc.StandardMaterial>();
 for(const r of model.findComponents('render') as pc.RenderComponent[])for(const mi of r.meshInstances){
  const source=mi.material;if(!(source instanceof pc.StandardMaterial))continue;
  let m=cache.get(source);if(!m){m=source.clone() as pc.StandardMaterial;const label=(source.name+' '+mi.node.name).toLowerCase();const hair=/hair|髪/.test(label),skin=/skin|face|肌/.test(label),eye=/eye|iris/.test(label);m.useMetalness=false;m.metalness=0;m.metalnessMap=null;m.glossMap=null;m.gloss=eye?.22:hair?.10:skin?.06:.04;m.specularMap=null;m.specular=new pc.Color(.025,.025,.025);m.useMetalnessSpecularColor=false;m.clearCoat=0;m.reflectivity=0;m.useSkybox=false;m.specularityFactor=0;m.update();cache.set(source,m);}mi.material=m;
 }
}
