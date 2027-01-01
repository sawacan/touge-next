import * as pc from 'playcanvas';
const old='https://raw.githubusercontent.com/sawacan/touge-battle/main/',next='https://raw.githubusercontent.com/sawacan/touge-next/main/';
export const cars:Record<string,{url:string,wb:number,width:number,length:number,mass:number,power:number,yaw:number,awd:boolean}>={
RB33:{url:old+'R33_itasha_light.glb',wb:2.72,width:1.87,length:4.72,mass:1400,power:367750,yaw:0,awd:false},
SR14:{url:old+'2018_vertex_ridge_s14_silvia_kouki.glb',wb:2.525,width:1.73,length:4.50,mass:1250,power:294200,yaw:180,awd:false},
RB34:{url:next+'2002_nissan_skyline_r34_gt-r.glb',wb:2.665,width:1.785,length:4.60,mass:1560,power:367749,yaw:0,awd:false},
SR15:{url:next+'2010_vertex_edge_nissan_s15_silvia.glb',wb:2.525,width:1.795,length:4.45,mass:1250,power:294200,yaw:0,awd:false}};
export function fitCar(e:pc.Entity,parent:pc.Entity,name:string,race=false){
 const s=cars[name];const pivot=new pc.Entity('Vehicle orientation');parent.addChild(pivot);pivot.addChild(e);
 function bounds(){let b:pc.BoundingBox|undefined;for(const r of e.findComponents('render') as pc.RenderComponent[])for(const mi of r.meshInstances){if(!b)b=mi.aabb.clone();else b.add(mi.aabb);}return b;}
 let b=bounds();if(!b)return;
 // Preserve imported root rotation and scale. Correct only the wrapper.
 if(b.halfExtents.y>Math.max(b.halfExtents.x,b.halfExtents.z)*1.2){pivot.setLocalEulerAngles(90,0,0);b=bounds();if(!b)return;}
 const yaw=(name==='SR14'||name==='RB34'||name==='SR15'?180:0)+(race?180:0);
 pivot.setLocalRotation(new pc.Quat().setFromEulerAngles(0,yaw,0).mul(pivot.getLocalRotation().clone()));
 b=bounds();if(!b)return;
 const inv=parent.getWorldTransform().clone().invert(),center=inv.transformPoint(b.center);
 const k=s.length/Math.max(.001,2*Math.max(b.halfExtents.x,b.halfExtents.z));
 pivot.setLocalScale(k,k,k);pivot.setLocalPosition(-center.x*k,-(center.y-b.halfExtents.y)*k-(race?.51:0),-center.z*k);
 if(name==='SR14'){for(const r of e.findComponents('render') as pc.RenderComponent[])for(const mi of r.meshInstances){const src=mi.material;if(!(src instanceof pc.StandardMaterial))continue;const label=src.name+' '+mi.node.name;if(/glass|window|windscreen|windshield/i.test(label)&&!/lamp|light|mirror/i.test(label)){const mat=src.clone();mat.cull=pc.CULLFACE_NONE;mat.blendType=pc.BLEND_NORMAL;mat.depthWrite=false;mat.opacity=.22;mat.opacityMap=null;mat.update();mi.material=mat;mi.drawOrder=100;}}}
 if(name==='SR15'){
 const silver=new pc.StandardMaterial();silver.diffuse=new pc.Color(.82,.85,.9);silver.useMetalness=true;silver.metalness=.65;silver.gloss=.88;silver.update();
 for(const r of e.findComponents('render') as pc.RenderComponent[]){r.receiveShadows=false;for(const mi of r.meshInstances){
 const src=mi.material;if(!(src instanceof pc.StandardMaterial))continue;
 const label=src.name+' '+mi.node.name;
 const lamp=/head.?light|tail.?light|lamp|indicator|brake.?light|reverse.?light|turn.?signal|emiss|light.?mask|light.?glass|light.?l|light.?r|lights/i.test(label);
 const paint=/car.?paint|body.?paint|paint|car.?body/i.test(label)&&!/glass|window|windscreen|windshield|trim|rubber|seal|light|lamp|interior|wheel|rim|tire/i.test(label);
 const local=parent.getWorldTransform().clone().invert().transformPoint(mi.aabb.center);const rear=(race?-local.z:local.z)>s.length*.30; if(paint&&!lamp&&!/tail|lens|reflector/i.test(label)){const mat=silver.clone();mat.name='CustomCarPaint '+src.name;mat.diffuseMap=src.diffuseMap;mat.diffuseMapUv=src.diffuseMapUv;mat.diffuseMapTiling.copy(src.diffuseMapTiling);mat.diffuseMapOffset.copy(src.diffuseMapOffset);mat.diffuseVertexColor=src.diffuseVertexColor;mat.update();mi.material=mat;continue;}
 if(rear&&(lamp||/tail|rear.?lamp|rear.?light|lens|reflector/i.test(label))&&!/trim|rubber|seal|housing/i.test(label)){const mat=src.clone();mat.emissive=new pc.Color(0,0,0);mat.emissiveIntensity=0;mat.emissiveMap=null;mat.useMetalness=true;mat.metalness=0;mat.gloss=.22;mat.glossMap=null;mat.metalnessMap=null;mat.specular=new pc.Color(.06,.06,.06);mat.specularMap=null;mat.diffuse=new pc.Color(.32,.045,.035);mat.diffuseMap=null;mat.diffuseVertexColor=false;mat.gloss=.18;mat.specular=new pc.Color(.025,.025,.025);mat.useMetalness=false;mat.opacity=1;mat.opacityMap=null;mat.blendType=pc.BLEND_NONE;mat.depthWrite=true;mat.clearCoat=0;mat.update();mi.material=mat;continue;}
 if(lamp){const mat=src.clone();mat.emissive=new pc.Color(0,0,0);mat.emissiveIntensity=0;mat.emissiveMap=null;mat.diffuseMap=null;mat.diffuseVertexColor=false;mat.diffuse=new pc.Color(.24,.24,.24);mat.update();mi.material=mat;}
 else if(src.emissiveMap||src.emissiveIntensity>0){const mat=src.clone();mat.emissive=new pc.Color(0,0,0);mat.emissiveMap=null;mat.emissiveIntensity=0;mat.update();mi.material=mat;}
 console.info('SR15 material',label,paint,lamp);
 }}
 }
 realisticPaint(e);animePaint(e);
}
function animePaint(e:pc.Entity){if(localStorage.getItem('next-fx')!=='toon')return;const cache=new Map<pc.Material,pc.StandardMaterial>();for(const r of e.findComponents('render') as pc.RenderComponent[])for(const mi of r.meshInstances){const src=mi.material;if(!(src instanceof pc.StandardMaterial))continue;const label=src.name+' '+mi.node.name;if(!/paint|car.?body|body.?color|bodywork/i.test(label)||/glass|window|trim|rubber|light|lamp|lens|wheel|rim|tire|interior|chrome|carbon/i.test(label))continue;let m=cache.get(src);if(!m){m=src.clone();m.useMetalness=true;m.metalness=.08;m.metalnessMap=null;const c=m.diffuse;const l=(c.r+c.g+c.b)/3;c.set(Math.min(1,Math.max(0,l+(c.r-l)*1.12)*1.08),Math.min(1,Math.max(0,l+(c.g-l)*1.12)*1.08),Math.min(1,Math.max(0,l+(c.b-l)*1.12)*1.08));m.gloss=.66;m.glossMap=null;m.clearCoat=.38;m.clearCoatGloss=.68;toonShade(m);m.update();cache.set(src,m);}mi.material=m;}}

export function toonShade(m:pc.StandardMaterial){if(localStorage.getItem('next-fx')!=='toon')return;m.gloss=.66;m.clearCoat=.38;m.clearCoatGloss=.68;m.getShaderChunks().set('lightDiffuseLambertPS',`float getLightDiffuse(vec3 worldNormal, vec3 viewDir, vec3 lightDirNorm) {float n=max(dot(worldNormal,-lightDirNorm),0.0);float bands=0.12*smoothstep(0.04,0.09,n)+0.33*smoothstep(0.43,0.48,n)+0.55*smoothstep(0.73,0.78,n);float edge=smoothstep(0.015,0.12,abs(dot(normalize(worldNormal),normalize(viewDir))));return (0.025+0.975*bands)*mix(0.15,1.0,edge);}`);m.update();}

export function realisticPaint(e:pc.Entity){if((localStorage.getItem('next-fx')??'on')!=='on')return;const cache=new Map<string,pc.StandardMaterial>();for(const r of e.findComponents('render') as pc.RenderComponent[])for(const mi of r.meshInstances){const src=mi.material;if(!(src instanceof pc.StandardMaterial))continue;const label=src.name+' '+mi.node.name;const kind=/lamp|light|lens|indicator|interior/i.test(label)?'':/tire|tyre|rubber/i.test(label)?'rubber':/glass|window|windscreen|windshield/i.test(label)?'glass':/paint|car.?body|body.?color|bodywork/i.test(label)&&!/trim|wheel|rim|chrome|carbon/i.test(label)?'paint':/chrome|rim|alloy|metal|exhaust/i.test(label)?'metal':/plastic|trim|bumper|grille/i.test(label)?'trim':'';if(!kind)continue;const key=src.id+':'+kind;let m=cache.get(key);if(!m){m=src.clone();m.name=src.name;if(kind==='paint'){m.useMetalness=true;m.metalness=Math.max(.12,Math.min(.45,m.metalness));m.gloss=.78;m.clearCoat=1;m.clearCoatGloss=.94;m.reflectivity=1;}else if(kind==='glass'){m.gloss=.94;m.clearCoat=.25;m.clearCoatGloss=.96;m.reflectivity=.85;}else if(kind==='metal'){m.useMetalness=true;m.metalness=.85;m.gloss=.72;m.reflectivity=.85;}else if(kind==='trim'){m.useMetalness=false;m.metalness=0;m.gloss=.28;m.clearCoat=0;m.reflectivity=.3;}else{m.useMetalness=false;m.metalness=0;m.gloss=.14;m.clearCoat=0;m.reflectivity=.15;}for(const t of [m.diffuseMap,m.normalMap,m.glossMap,m.metalnessMap,m.aoMap])if(t)t.anisotropy=4;m.update();cache.set(key,m);}mi.material=m;}}

/** Personal rival livery only: white silver metallic, with the original panel normals preserved. */
export function irohaRivalPaint(model:pc.Entity,frontSign=-1){
 const holder=model.parent?.parent;const inv=holder?.getWorldTransform().clone().invert();
 const cache=new Map<pc.Material,pc.StandardMaterial>();
 for(const r of model.findComponents('render') as pc.RenderComponent[])for(const mi of r.meshInstances){
  const src=mi.material;if(!(src instanceof pc.StandardMaterial))continue;
  const label=src.name+' '+mi.node.name;
  const painted=/M_CarPaint(?:Normal)?_Max|paint|car.?body|body.?color|bodywork/i.test(label),attachment=/mirror|canard|dive.?plane|front.?splitter|bumper.?fin|aero.?fin/i.test(label),rgb=src.diffuse,green=rgb.g>.14&&rgb.g>rgb.r*1.17&&rgb.g>rgb.b*1.23;const p=inv?.transformPoint(mi.aabb.center),h=mi.aabb.halfExtents;const mirrorShell=!!p&&Math.abs(p.x)>.76&&p.y-(frontSign>0?-.51:0)>.72&&p.y-(frontSign>0?-.51:0)<1.24&&Math.abs(p.z)<1.15&&h.x<.25&&h.y<.22&&h.z<.34;const canard=!!p&&p.z*frontSign>1.52&&Math.abs(p.x)>.63&&p.y-(frontSign>0?-.51:0)>.05&&p.y-(frontSign>0?-.51:0)<.49&&h.x<.40&&h.y<.28&&h.z<.65;const smallAero=!!src.diffuseMap&&(mirrorShell||canard);const protectedSurface=/glass|window|windscreen|windshield|rubber|light|lamp|lens|wheel|rim|tire|tyre|interior|chrome|reflector/i.test(label);if(protectedSurface||!(painted||attachment||green||smallAero))continue;if(!attachment&&!green&&!smallAero&&/trim|carbon/i.test(label))continue;
  let mat=cache.get(src);if(!mat){mat=src.clone();mat.name='Iroha White Silver Metallic';mat.diffuse=new pc.Color(.83,.86,.91);mat.diffuseMap=null;mat.diffuseVertexColor=false;mat.useMetalness=true;mat.metalness=.62;mat.metalnessMap=null;mat.gloss=.82;mat.glossMap=null;mat.clearCoat=.68;mat.clearCoatGloss=.88;mat.reflectivity=.82;mat.emissive=new pc.Color(0,0,0);mat.emissiveMap=null;mat.emissiveIntensity=0;mat.update();cache.set(src,mat);}mi.material=mat;
 }
}

/** Switch on real lamp materials for a parked rival; beams are optional. */
export function rivalVehicleLights(model:pc.Entity,holder:pc.Entity,name:string,night:boolean,frontSign=-1,beams=false){
 if(!night)return;const spec=cars[name];if(!spec)return;
 const inv=holder.getWorldTransform().clone().invert(),found=[false,false],lampCenters:(pc.Vec3|null)[]=[null,null];
 const cache=new Map<pc.Material,pc.StandardMaterial>();
 for(const r of model.findComponents('render') as pc.RenderComponent[])for(const mi of r.meshInstances){
  const src=mi.material;if(!(src instanceof pc.StandardMaterial))continue;
  const label=src.name+' '+mi.node.name,p=inv.transformPoint(mi.aabb.center),h=mi.aabb.halfExtents;
  const ride=frontSign>0?-.51:0;const front=p.z*frontSign>spec.length*.30&&p.y-ride>.13&&p.y-ride<1.05&&Math.abs(p.x)>.23;
  const named=/head.?light|head.?lamp|lamp|light|lens|bulb|emiss|reflector/i.test(label);
  const compact=h.x<.50&&h.y<.24&&h.z<.40&&h.x>.022&&h.y>.014;
  const excluded=/tail|rear|brake|reverse|indicator|turn.?signal|fog|housing|trim|black|chrome|grill|grille|paint|rubber/i.test(label);
  if(!front||excluded||!compact||!(named||/glass/i.test(label)))continue;
  const side=p.x<0?0:1;found[side]=true;if(!lampCenters[side]||p.z*frontSign>lampCenters[side]!.z*frontSign)lampCenters[side]=p.clone();
  let mat=cache.get(src);if(!mat){mat=src.clone();mat.name='Night lit headlight '+src.name;mat.emissive=new pc.Color(.84,.92,1);mat.emissiveMap=null;mat.emissiveIntensity=named?1.25:.65;mat.update();cache.set(src,mat);}mi.material=mat;
 }
 // Some imported cars use a single combined dark lens material. Place a tiny projector lens within
 // each headlamp assembly only when no suitable separate emitter mesh was found.
 const lampMat=new pc.StandardMaterial();lampMat.diffuse=new pc.Color(.76,.84,.94);lampMat.emissive=new pc.Color(.84,.93,1);lampMat.emissiveIntensity=1.45;lampMat.gloss=.64;lampMat.update();
 for(let i=0;i<2;i++){const side=i===0?-1:1;const p=lampCenters[i]??new pc.Vec3(side*spec.width*.366,(name==='SR14'?.58:.62)+(frontSign>0?-.51:0),frontSign*(spec.length*.5-.23));
  if(!found[i]){const lens=new pc.Entity('Headlight projector');holder.addChild(lens);lens.setLocalPosition(p.x,p.y,p.z);lens.setLocalScale(name==='SR14'?.125:.11,name==='SR14'?.052:.07,.028);lens.addComponent('render',{type:'sphere',material:lampMat,castShadows:false,receiveShadows:false});}
  if(beams){const light=new pc.Entity('Rival dipped headlight');holder.addChild(light);light.setLocalPosition(p.x,p.y,p.z+frontSign*.12);light.setLocalEulerAngles(frontSign<0?83:-83,0,0);light.addComponent('light',{type:'spot',color:new pc.Color(.86,.93,1),intensity:.52,range:12,innerConeAngle:14,outerConeAngle:29,castShadows:false});}
 }
 holder.once('destroy',()=>lampMat.destroy());
}
