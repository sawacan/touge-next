import * as pc from 'playcanvas';
export function filmMode(){return false;}
export function animeMode(){return false;}
export function realMode(){return true;}
export function cinematicEnabled(){return localStorage.getItem('next-render-mode')==='cinematic';}
export function replayQuality(_camera:pc.Entity,_active:boolean){}
// One CameraFrame per camera. Switch profiles without creating overlapping render passes.
const frames=new WeakMap<pc.Entity,pc.CameraFrame>();
function configureFrame(frame:pc.CameraFrame,night:boolean,parking:boolean,quality:boolean){
 frame.rendering.toneMapping=pc.TONEMAP_ACES;
 frame.rendering.renderTargetScale=quality?.88:.82;
 frame.rendering.samples=1;
 frame.bloom.intensity=night?(parking?.068:.035):.045;
 frame.ssao.type=quality?pc.SSAOTYPE_LIGHTING:pc.SSAOTYPE_NONE;
 frame.ssao.intensity=parking?.40:.36;
 frame.ssao.radius=parking?18:13;
 frame.ssao.power=1.7;
 frame.ssao.samples=8;
 frame.ssao.scale=.5;
 frame.ssao.blurEnabled=true;
 frame.grading.enabled=true;
 frame.grading.brightness=night?(parking?1.015:1.00):1.02;
 frame.grading.contrast=night?(parking?1.045:.96):1.04;
 frame.grading.saturation=night?(parking?.86:.83):.88;
 frame.grading.tint=new pc.Color(night?.98:1,1,night?1:.98);
 frame.dof.enabled=false;
 frame.update();
}
export function cinematic(app:pc.Application,camera:pc.Entity,_race:boolean){
 if(!cinematicEnabled())return;
 try{
 let frame=frames.get(camera);if(!frame){frame=new pc.CameraFrame(app,camera.camera!);frames.set(camera,frame);}
 // The former preview grade is also the standard daytime course grade.
 configureFrame(frame,true,false,true);
 if(_race&&new URLSearchParams(location.search).get('night')==='1'){frame.bloom.intensity=.055;frame.update();}
 }catch(e){console.warn('Cinematic profile fallback',e);}
}
// A low-energy HDR environment supplies actual night reflections without the old daylight sky.
const nightAtlases=new WeakMap<pc.Application,pc.Texture>(),darkAtlases=new WeakMap<pc.Application,pc.Texture>();
function parkingNightAtlas(app:pc.Application,dark=false){
 const cache=dark?darkAtlases:nightAtlases;const cached=cache.get(app);if(cached)return cached;
 const w=128,h=64,tex=new pc.Texture(app.graphicsDevice,{width:w,height:h,format:pc.PIXELFORMAT_RGBA32F,mipmaps:false});
 const p=tex.lock() as Float32Array;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const lat=(.5-(y+.5)/h)*Math.PI,lon=((x+.5)/w-.5)*Math.PI*2,sy=Math.sin(lat),sx=Math.cos(lat)*Math.cos(lon),sz=Math.cos(lat)*Math.sin(lon);
  const warm=Math.pow(Math.max(0,sx*.5+sy*.65+sz*.57),100)*1.4+Math.pow(Math.max(0,-sx*.69+sy*.61-sz*.38),140)*.8;
  const blue=Math.pow(Math.max(0,-sx*.35+sy*.80+sz*.48),45)*.055;
  const sky=Math.max(0,sy)*(dark?.007:.032),ground=sy<0?(dark?.0025:.017):(dark?.0045:.024),i=(y*w+x)*4;
  p[i]=ground+sky*.60+warm; p[i+1]=ground+sky*.85+warm*.69; p[i+2]=ground+sky*1.4+blue+warm*.38;p[i+3]=1;
 }
 tex.unlock();const source=pc.EnvLighting.generateLightingSource(tex);const atlas=pc.EnvLighting.generateAtlas(source);source.destroy();tex.destroy();cache.set(app,atlas);return atlas;
}
export function parkingEffects(app:pc.Application,camera:pc.Entity,night:boolean){
 // NORMAL is a direct forward-rendered geometry inspection mode: no CameraFrame, grading, bloom or DOF.
 if(!cinematicEnabled())return {focus:(_close:boolean,_distance:number)=>{},restore:()=>{}};
 const prior=frames.get(camera);const quality=true;let frame:pc.CameraFrame|undefined=prior;let focused=false;
 if(quality&&night){try{app.scene.envAtlas=parkingNightAtlas(app,true);}catch(e){console.warn('Night reflection fallback',e);}}
 try{if(!frame){frame=new pc.CameraFrame(app,camera.camera!);frames.set(camera,frame);}configureFrame(frame,night,true,quality);}
 catch(e){console.warn('Parking postprocessing fallback',e);if(!prior&&frame){try{frame.destroy();}catch{}frames.delete(camera);frame=undefined;}}
 return {focus:(close:boolean,distance:number)=>{if(!frame||!quality||focused===close)return;focused=close;try{frame.dof.enabled=close;frame.dof.focusDistance=distance;frame.dof.focusRange=5.8;frame.dof.blurRadius=3.1;frame.dof.blurRings=3;frame.dof.blurRingPoints=4;frame.dof.highQuality=false;frame.dof.nearBlur=false;frame.update();}catch(e){console.warn('Lens fallback',e);}},
 restore:()=>{if(!frame)return;try{if(prior){configureFrame(prior,true,false,true);}else{frame.destroy();frames.delete(camera);}}catch(e){console.warn('Parking profile release',e);}}};
}
export function headlights(car:pc.Entity,is33:boolean,night=false,length=4.5){
 if(!night)return;
 for(const x of [-.64,.64]){
 const e=new pc.Entity('Headlight beam');car.addChild(e);e.setLocalPosition(x,.12,length/2-.12);e.setLocalEulerAngles(-82,0,0);
 e.addComponent('light',{type:'spot',color:new pc.Color(.94,.97,1),intensity:8,range:105,innerConeAngle:23,outerConeAngle:38,castShadows:false});
 }
}

// Keep character textures and normal detail, but suppress plastic-like reflections.
export function characterMatte(model:pc.Entity){
 const cache=new Map<pc.Material,pc.StandardMaterial>();
 for(const r of model.findComponents('render') as pc.RenderComponent[])for(const mi of r.meshInstances){
  const source=mi.material;if(!(source instanceof pc.StandardMaterial))continue;
  let m=cache.get(source);if(!m){m=source.clone() as pc.StandardMaterial;const label=(source.name+' '+mi.node.name).toLowerCase();const hair=/hair|髪/.test(label),skin=/skin|face|肌/.test(label),eye=/eye|iris/.test(label);m.useMetalness=false;m.metalness=0;m.metalnessMap=null;m.glossMap=null;m.gloss=eye?.22:hair?.10:skin?.06:.04;m.specularMap=null;m.specular=new pc.Color(.025,.025,.025);m.useMetalnessSpecularColor=false;m.clearCoat=0;m.reflectivity=0;m.useSkybox=false;m.specularityFactor=eye?.35:hair?.16:0;m.gloss=eye?.65:hair?.42:.12;m.specular=new pc.Color(eye?.35:hair?.12:.025,eye?.35:hair?.12:.025,eye?.35:hair?.12:.025);m.ambient=new pc.Color(1,1,1);m.emissive=m.diffuse.clone();m.emissiveMap=m.diffuseMap;m.emissiveIntensity=skin?.38:hair?.24:.22;m.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set('lightDiffuseLambertPS', `float getLightDiffuse(vec3 worldNormal, vec3 viewDir, vec3 lightDirNorm) { float n=max(dot(worldNormal,-lightDirNorm),0.0); return 0.18+0.32*smoothstep(0.28,0.34,n)+0.50*smoothstep(0.62,0.69,n); }`);m.update();cache.set(source,m);}mi.material=m;
 }
}

// HDR equirectangular environment: linear floating-point sky and sun.
export function naturalEnvironment(app:pc.Application,race:boolean){
 if(!cinematicEnabled())return;
 if(!race){try{app.scene.envAtlas=parkingNightAtlas(app);}catch(e){console.warn('Garage reflection fallback',e);}return;}
 if(new URLSearchParams(location.search).get('night')==='1'){try{app.scene.envAtlas=parkingNightAtlas(app,true);}catch(e){console.warn('Night driving reflection fallback',e);}return;}
 try{
 const w=512,h=256;const texture=new pc.Texture(app.graphicsDevice,{width:w,height:h,format:pc.PIXELFORMAT_RGBA32F,mipmaps:false});
 const data=texture.lock() as Float32Array;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const lat=(.5-(y+.5)/h)*Math.PI,lon=((x+.5)/w-.5)*2*Math.PI;
 const sy=Math.sin(lat),sx=Math.cos(lat)*Math.cos(lon),sz=Math.cos(lat)*Math.sin(lon);
 const t=Math.max(0,sy),sun=Math.pow(Math.max(0,sx*.45+sy*.72+sz*.53),900)*18;
 const cloud=Math.max(0,Math.sin(lon*5+Math.sin(lat*13)*2)*Math.cos(lat*17+lon*2)-.48)*Math.max(0,1-Math.abs(t-.35)*3)*.7;
 const i=(y*w+x)*4;data[i]=sy<0?.10:.42-.24*t+cloud+sun;data[i+1]=sy<0?.12:.56-.20*t+cloud+sun*.87;data[i+2]=sy<0?.10:.75-.12*t+cloud+sun*.68;data[i+3]=1;
 }
 texture.unlock();const source=pc.EnvLighting.generateLightingSource(texture);app.scene.envAtlas=pc.EnvLighting.generateAtlas(source);if(race){app.scene.skybox=pc.EnvLighting.generateSkyboxCubemap(texture);app.scene.skyboxIntensity=.75;}else{app.scene.skybox=null;const sky=app.scene.layers.getLayerByName('Skybox');if(sky)sky.enabled=false;}source.destroy();texture.destroy();
 }catch(e){console.warn('HDR environment fallback',e);}
}
