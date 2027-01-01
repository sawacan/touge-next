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

/** Personal rival paint: original body normals retained and real PBR metallic paint. */
export function irohaRivalPaint(model:pc.Entity,frontSign=-1){rivalMetallicPaint(model,frontSign,false);}
export function hinataRivalPaint(model:pc.Entity,frontSign=-1){rivalMetallicPaint(model,frontSign,true);}
function rivalMetallicPaint(model:pc.Entity,frontSign:number,gunmetal:boolean){
 const holder=model.parent?.parent;const inv=holder?.getWorldTransform().clone().invert();
 const cache=new Map<pc.Material,pc.StandardMaterial>();
 for(const r of model.findComponents('render') as pc.RenderComponent[])for(const mi of r.meshInstances){
  const src=mi.material;if(!(src instanceof pc.StandardMaterial))continue;
  const label=src.name+' '+mi.node.name;
  const painted=/M_CarPaint(?:Normal)?_Max|paint|car.?body|body.?color|bodywork/i.test(label),attachment=/mirror|canard|dive.?plane|front.?splitter|bumper.?fin|aero.?fin/i.test(label),rgb=src.diffuse,green=rgb.g>.14&&rgb.g>rgb.r*1.17&&rgb.g>rgb.b*1.23;const p=inv?.transformPoint(mi.aabb.center),h=mi.aabb.halfExtents;const mirrorShell=!!p&&Math.abs(p.x)>.76&&p.y-(frontSign>0?-.51:0)>.72&&p.y-(frontSign>0?-.51:0)<1.24&&Math.abs(p.z)<1.15&&h.x<.25&&h.y<.22&&h.z<.34;const canard=!!p&&p.z*frontSign>1.52&&Math.abs(p.x)>.63&&p.y-(frontSign>0?-.51:0)>.05&&p.y-(frontSign>0?-.51:0)<.49&&h.x<.40&&h.y<.28&&h.z<.65;const smallAero=!!src.diffuseMap&&(mirrorShell||canard);const protectedSurface=/glass|window|windscreen|windshield|rubber|light|lamp|lens|wheel|rim|tire|tyre|interior|chrome|reflector/i.test(label);if(protectedSurface)continue;if(gunmetal){if(!/M_Carpaint(?:Normal)?_Max/i.test(mi.node.name))continue;}else{if(!(painted||attachment||green||smallAero))continue;if(!attachment&&!green&&!smallAero&&/trim|carbon/i.test(label))continue;}
  let mat=cache.get(src);if(!mat){
    if(gunmetal){
      // Preserve the existing SR15 finish.
      mat=src.clone();mat.name='Hinata Dark Gunmetal Metallic';mat.diffuse=new pc.Color(.30,.32,.35);mat.diffuseMap=null;mat.diffuseVertexColor=false;mat.useMetalness=true;mat.metalness=.72;mat.metalnessMap=null;mat.gloss=.82;mat.glossMap=null;mat.clearCoat=.94;mat.clearCoatGloss=.91;mat.reflectivity=.82;
    }else{
      // Unlike the SR15 (created with a fresh StandardMaterial in fitCar), the SR14
      // used to clone the imported body material, retaining its original specular,
      // AO and reflection controls. Use a clean PBR paint, with only its normal
      // detail and culling carried over. Don't inherit the old roughness/maps.
      mat=new pc.StandardMaterial();mat.name='Iroha White Silver Metallic PBR';mat.cull=src.cull;
      // White base with silver flakes: keep direct diffuse response in a dark environment.
      mat.diffuse=new pc.Color(.94,.965,.99);mat.diffuseVertexColor=false;
      mat.useLighting=true;mat.useSkybox=true;mat.useMetalness=true;mat.metalness=.55;mat.useMetalnessSpecularColor=false;
      mat.gloss=.93;mat.specular=new pc.Color(1,1,1);mat.specularityFactor=1;mat.reflectivity=1;
      mat.clearCoat=1;mat.clearCoatGloss=.96;
      if(src.normalMap){mat.normalMap=src.normalMap;mat.normalMapUv=src.normalMapUv;mat.normalMapTiling.copy(src.normalMapTiling);mat.normalMapOffset.copy(src.normalMapOffset);mat.bumpiness=.46;}
    }
    mat.emissive=new pc.Color(0,0,0);mat.emissiveMap=null;mat.emissiveIntensity=0;mat.update();cache.set(src,mat);
  }mi.material=mat;
 }
}

/** Switch on real lamp materials for a parked rival; beams are optional. */
export function rivalVehicleLights(model:pc.Entity,holder:pc.Entity,name:string,night:boolean,frontSign=-1,beams=false){
 if(!night)return;const spec=cars[name];if(!spec)return;
 const inv=holder.getWorldTransform().clone().invert(),lampCenters:(pc.Vec3|null)[]=[null,null];
 const cache=new Map<pc.Material,pc.StandardMaterial>();
 // The supplied Silvia and RB34 GLBs share front and rear reflector geometry.
 // Split the actual indexed triangles by measured model-specific bounds; never add guessed spheres.
 const is14=name==='SR14',is34=name==='RB34',fitted=is14||name==='SR15'||is34;
 if(fitted){
  for(const r of model.findComponents('render') as pc.RenderComponent[])for(const mi of [...r.meshInstances]){
   if(!mi.visible||!r.enabled||!(is34?/Kit[01]_Light_Geo|2002Light[AB]_Material/i:is14?/LBucket[_ :]*SetST[_ :]*Max/i:/LBucket[_ :]*Max/i).test(mi.node.name)||!(mi.material instanceof pc.StandardMaterial))continue;
   const src=mi.material,mesh=mi.mesh,positions:number[]=[],normals:number[]=[],uv0:number[]=[],uv1:number[]=[],indices:number[]=[];
   if(!mesh)continue;
   mesh.getPositions(positions);mesh.getNormals(normals);mesh.getUvs(0,uv0);mesh.getUvs(1,uv1);mesh.getIndices(indices);
   const front:number[]=[],projectors:number[]=[],rear:number[]=[],centers=[new pc.Vec3(),new pc.Vec3()],counts=[0,0],seen=new Set<number>();
   const transform=mi.node.getWorldTransform();
   for(let j=0;j+2<indices.length;j+=3){
    const a=indices[j],b=indices[j+1],c=indices[j+2],ids=[a,b,c];
    // Coordinates in the supplied GLB's unscaled mesh: +Z is nose, -Z is rear.
    if(!ids.every(v=>{const x=Math.abs(positions[v*3]),y=positions[v*3+1],z=positions[v*3+2];return is34?x>.35&&x<.80&&y>.55&&z>1.85:z>(is14?1.65:1.55)&&y>.37;})){rear.push(a,b,c);continue;}
    // The separate round projector bowls are present in the original reflector mesh.
    // Use their measured native vertex bounds, not a placed sphere or a guessed light offset.
    const projector=ids.every(v=>{const x=Math.abs(positions[v*3]),y=positions[v*3+1],z=positions[v*3+2];return is34?x>=.5925&&x<=.6318&&y>=.604&&y<=.644&&z>=2.011&&z<=2.056:is14?x>=.5525&&x<=.6354&&y>=.4043&&y<=.4876&&z>=1.9721&&z<=1.9984:x>=.5603&&x<=.6300&&y>=.3986&&y<=.4694&&z>=1.9089&&z<=1.9312;});
    (projector?projectors:front).push(a,b,c);
    if(projector)for(const v of ids)if(!seen.has(v)){seen.add(v);const p=inv.transformPoint(transform.transformPoint(new pc.Vec3(positions[v*3],positions[v*3+1],positions[v*3+2])));const side=p.x<0?0:1;centers[side].add(p);counts[side]++;}
   }
   if(!front.length)continue;
   const app=pc.Application.getApplication();if(!app)continue;
   const makeMesh=(tris:number[])=>{const m=new pc.Mesh(app.graphicsDevice);m.setPositions(positions);if(normals.length)m.setNormals(normals);if(uv0.length)m.setUvs(0,uv0);if(uv1.length)m.setUvs(1,uv1);m.setIndices(tris);m.update(pc.PRIMITIVE_TRIANGLES);return m;};
   const lit=src.clone();lit.name=name+' actual headlamp reflector';lit.emissive=new pc.Color(.82,.88,.96);lit.emissiveMap=src.diffuseMap;lit.emissiveMapUv=src.diffuseMapUv;lit.emissiveMapTiling.copy(src.diffuseMapTiling);lit.emissiveMapOffset.copy(src.diffuseMapOffset);lit.emissiveIntensity=is34?2.35:is14?2.10:2.50;lit.update();
   const lens=new pc.Entity(name+' original reflector surfaces');mi.node.addChild(lens);
   const parts=[new pc.MeshInstance(makeMesh(front),lit,lens)];
   const core=src.clone();core.name=name+' actual round projector lens';core.emissive=new pc.Color(.88,.94,1);core.emissiveMap=null;core.emissiveIntensity=is34?1.62:is14?1.45:1.72;core.update();
   if(projectors.length)parts.push(new pc.MeshInstance(makeMesh(projectors),core,lens));
   if(rear.length)parts.push(new pc.MeshInstance(makeMesh(rear),src,lens));
   lens.addComponent('render',{meshInstances:parts,castShadows:false,receiveShadows:r.receiveShadows});
   mi.visible=false;
   for(let side=0;side<2;side++)if(counts[side])lampCenters[side]=centers[side].mulScalar(1/counts[side]);
   holder.once('destroy',()=>{lit.destroy();core.destroy();});
  }
 }else{
  for(const r of model.findComponents('render') as pc.RenderComponent[])for(const mi of r.meshInstances){
   const src=mi.material;if(!(src instanceof pc.StandardMaterial))continue;
   const label=src.name+' '+mi.node.name,p=inv.transformPoint(mi.aabb.center),h=mi.aabb.halfExtents;
   const ride=frontSign>0?-.51:0;const front=p.z*frontSign>spec.length*.30&&p.y-ride>.13&&p.y-ride<1.05&&Math.abs(p.x)>.23;
   const named=/head.?light|head.?lamp|lamp|light|lens|bulb|emiss|reflector/i.test(label);
   const compact=h.x<.50&&h.y<.24&&h.z<.40&&h.x>.022&&h.y>.014;
   const excluded=/tail|rear|brake|reverse|indicator|turn.?signal|fog|housing|trim|black|chrome|grill|grille|paint|rubber/i.test(label);
   if(!front||excluded||!compact||!(named||/glass/i.test(label)))continue;
   const side=p.x<0?0:1;if(!lampCenters[side]||p.z*frontSign>lampCenters[side]!.z*frontSign)lampCenters[side]=p.clone();
   let mat=cache.get(src);if(!mat){mat=src.clone();mat.name='Night lit headlight '+src.name;mat.emissive=new pc.Color(.84,.92,1);mat.emissiveMap=null;mat.emissiveIntensity=named?1.25:.65;mat.update();cache.set(src,mat);}mi.material=mat;
  }
 }
 // Never place guessed projector spheres: no verified physical headlamp means no added light.
 if(beams)for(const p of lampCenters)if(p){
  const light=new pc.Entity('Rival dipped headlight');holder.addChild(light);light.setLocalPosition(p.x,p.y,p.z+frontSign*(fitted?.10:.035));light.setLocalEulerAngles(frontSign<0?80:-80,0,0);light.addComponent('light',{type:'spot',color:new pc.Color(.90,.95,1),intensity:fitted?4.2:1.65,range:fitted?26:18,falloffMode:pc.LIGHTFALLOFF_LINEAR,innerConeAngle:16,outerConeAngle:31,castShadows:false});
  if(fitted){const fill=new pc.Entity(name+' near road low beam');holder.addChild(fill);fill.setLocalPosition(p.x,p.y,p.z+frontSign*.10);fill.setLocalEulerAngles(frontSign<0?65:-65,0,0);fill.addComponent('light',{type:'spot',color:new pc.Color(.90,.95,1),intensity:1.25,range:9,falloffMode:pc.LIGHTFALLOFF_LINEAR,innerConeAngle:19,outerConeAngle:38,castShadows:false});}
 }
 holder.once('destroy',()=>{for(const mat of cache.values())mat.destroy();});
}
