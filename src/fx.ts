import * as pc from 'playcanvas';
export function filmMode(){return localStorage.getItem('next-fx')==='film';}
export function animeMode(){return ['anime','toon'].includes(localStorage.getItem('next-fx')??'');}
export function realMode(){return localStorage.getItem('next-fx')!=='off';}
export function cinematic(app:pc.Application,camera:pc.Entity,race:boolean){
 if(!realMode())return;
 try{
 const frame=new pc.CameraFrame(app,camera.camera!);
 frame.rendering.toneMapping=pc.TONEMAP_ACES;
 frame.rendering.renderTargetScale=race&&(localStorage.getItem('next-fx')??'on')==='on'?.90:1;
 frame.bloom.intensity=animeMode()?.055:((localStorage.getItem('next-fx')??'on')==='on'?.012:.035);
 frame.ssao.type=animeMode()?pc.SSAOTYPE_NONE:pc.SSAOTYPE_COMBINE;
 if(animeMode()){frame.rendering.samples=localStorage.getItem('next-fx')==='toon'?2:4;frame.grading.enabled=false;}
 if(filmMode()){frame.grading.enabled=false;frame.bloom.intensity=.028;}
 frame.update();
 }catch(e){console.warn('Cinematic fallback',e);}
}
export function headlights(car:pc.Entity,is33:boolean,night=false,length=4.5){
 if(!realMode()&&!night)return;
 for(const x of [-.64,.64]){
 const e=new pc.Entity('Headlight beam');car.addChild(e);e.setLocalPosition(x,.12,length/2-.12);e.setLocalEulerAngles(-84,0,0);
 e.addComponent('light',{type:'spot',color:new pc.Color(1,.94,.85),intensity:night?7:1.5,range:night?85:40,innerConeAngle:16,outerConeAngle:32,castShadows:false});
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
export async function naturalEnvironment(app:pc.Application,race:boolean){
 if((localStorage.getItem('next-fx')??'on')!=='on')return;
 try{
 const name=race?'moonlit_golf':'rooftop_night';const url='https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/'+name+'_1k.hdr';const asset=new pc.Asset(name,'texture',{url,filename:name+'.hdr'});app.assets.add(asset);await new Promise<void>((resolve,reject)=>{asset.ready(()=>resolve());asset.once('error',reject);app.assets.load(asset);});const texture=asset.resource as pc.Texture;const source=pc.EnvLighting.generateLightingSource(texture);const atlas=pc.EnvLighting.generateAtlas(source);const old=app.scene.envAtlas;app.scene.envAtlas=atlas;old?.destroy();source.destroy();app.assets.remove(asset);asset.unload();return;
 }catch(e){console.warn('Photo HDRI unavailable; using procedural fallback',e);}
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
 texture.unlock();const source=pc.EnvLighting.generateLightingSource(texture);app.scene.envAtlas=pc.EnvLighting.generateAtlas(source);if(race){app.scene.skybox=pc.EnvLighting.generateSkyboxCubemap(texture);app.scene.skyboxIntensity=.75;}source.destroy();texture.destroy();
 }catch(e){console.warn('HDR environment fallback',e);}
}
