import * as pc from 'playcanvas';
const old='https://raw.githubusercontent.com/sawacan/touge-battle/main/',next='https://raw.githubusercontent.com/sawacan/touge-next/main/';
export const cars:Record<string,{url:string,wb:number,width:number,length:number,mass:number,power:number,yaw:number,awd:boolean}>={
RB33:{url:old+'R33_itasha_light.glb',wb:2.72,width:1.87,length:4.72,mass:1400,power:367750,yaw:0,awd:false},
SR14:{url:old+'2018_vertex_ridge_s14_silvia_kouki.glb',wb:2.525,width:1.73,length:4.50,mass:1250,power:294200,yaw:180,awd:false},
RB34:{url:next+'2002_nissan_skyline_r34_gt-r.glb',wb:2.665,width:1.785,length:4.60,mass:1560,power:206000,yaw:0,awd:true},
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
 if(name==='SR15'||name==='RB34'){
 const copies=new Map<pc.Material,pc.StandardMaterial>();
 for(const r of e.findComponents('render') as pc.RenderComponent[]){r.receiveShadows=false;for(const mi of r.meshInstances){
 const src=mi.material;if(!(src instanceof pc.StandardMaterial))continue;
 const label=src.name+' '+mi.node.name;
 const lamp=/headlight|head_light|taillight|tail_light|lamp|indicator|brake.light|reverse.light|turn.signal|emiss|lightmask/i.test(label)&&!/glass|window|body|paint/i.test(label);
 const paint=/carpaint|car_paint|bodypaint|body_paint|paint|carbody/i.test(src.name)&&!/glass|light|lamp|interior/i.test(src.name);
 if(!lamp&&!paint)continue;
 let mat=copies.get(src);if(!mat){mat=src.clone();copies.set(src,mat);}
 if(paint){mat.useMetalness=true;mat.metalness=.65;mat.gloss=.88;mat.metalnessMap=null;mat.glossMap=null;}
 if(lamp){mat.emissive=new pc.Color(0,0,0);mat.emissiveIntensity=0;mat.emissiveMap=null;const d=mat.diffuse;if(d.g>d.r*1.4&&d.g>d.b*1.4||d.b>d.r*1.4&&d.b>d.g*1.4){mat.diffuse=new pc.Color(.18,.18,.18);}}
 mat.update();mi.material=mat;
 }}
 }
}
