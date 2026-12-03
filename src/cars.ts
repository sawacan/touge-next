import * as pc from 'playcanvas';
const old='https://raw.githubusercontent.com/sawacan/touge-battle/main/',next='https://raw.githubusercontent.com/sawacan/touge-next/main/';
export const cars:Record<string,{url:string,wb:number,width:number,length:number,mass:number,power:number,yaw:number,awd:boolean}>={
RB33:{url:old+'R33_itasha_light.glb',wb:2.72,width:1.87,length:4.72,mass:1400,power:367750,yaw:0,awd:false},
SR14:{url:old+'2018_vertex_ridge_s14_silvia_kouki.glb',wb:2.525,width:1.73,length:4.50,mass:1250,power:294200,yaw:180,awd:false},
RB34:{url:next+'2002_nissan_skyline_r34_gt-r.glb',wb:2.665,width:1.785,length:4.60,mass:1560,power:206000,yaw:0,awd:true},
SR15:{url:next+'2010_vertex_edge_nissan_s15_silvia.glb',wb:2.525,width:1.795,length:4.45,mass:1250,power:294200,yaw:0,awd:false}};
export function fitCar(e:pc.Entity,parent:pc.Entity,name:string,race=false){
 const s=cars[name];parent.addChild(e);e.setLocalEulerAngles(0,s.yaw+(race?180:0),0);
 let b:pc.BoundingBox|undefined;for(const r of e.findComponents('render') as pc.RenderComponent[])for(const mi of r.meshInstances){if(!b)b=mi.aabb.clone();else b.add(mi.aabb);}
 if(!b)return;const inv=parent.getWorldTransform().clone().invert();const center=inv.transformPoint(b.center);const wheels:pc.Vec3[]=[];
 function scan(n:pc.GraphNode){if(/wheel|tire|tyre|rim|タイヤ/i.test(n.name)&&!/steer|spare/i.test(n.name)){const p=inv.transformPoint(n.getPosition());if(Math.abs(p.x-center.x)>.15*b!.halfExtents.x&&Math.abs(p.z-center.z)>.2*b!.halfExtents.z)wheels.push(p);}for(const c of n.children)scan(c);}
 scan(e);const front=wheels.filter(p=>p.z>center.z),rear=wheels.filter(p=>p.z<center.z);const avg=(a:pc.Vec3[])=>a.reduce((v,p)=>v+p.z,0)/a.length;const measured=front.length&&rear.length?avg(front)-avg(rear):0;const valid=measured>b.halfExtents.z*.8&&measured<b.halfExtents.z*1.9;const k=valid?s.wb/measured:s.length/(2*Math.max(b.halfExtents.x,b.halfExtents.z));e.setLocalScale(k,k,k);e.setLocalPosition(-center.x*k,-(center.y-b.halfExtents.y)*k-(race?.51:0),-(valid?(avg(front)+avg(rear))/2:center.z)*k);console.info(name,'wheelbase measurement',measured,'used',valid,'scale',k);
}
