import * as pc from 'playcanvas';
export function seatPose(car:pc.Entity,seatAnchor:pc.Entity,person:pc.Entity,model:pc.Entity,selected:string,rest:Map<pc.GraphNode,pc.Quat>){
const bone=(n:string)=>model.findByName('mixamorig:'+n);
  function aim(n:string,child:string,target:pc.Vec3){target=car.getWorldTransform().transformPoint(target);const a=bone(n),b=bone(child);if(!a||!b)return;const from=b.getPosition().clone().sub(a.getPosition()).normalize(),to=target.clone().sub(a.getPosition()).normalize();const axis=new pc.Vec3().cross(from,to);const dot=pc.math.clamp(from.dot(to),-1,1);if(axis.lengthSq()<1e-9){if(dot>0)return;axis.cross(from,new pc.Vec3(1,0,0));if(axis.lengthSq()<1e-9)axis.cross(from,new pc.Vec3(0,0,1));}const q=new pc.Quat().setFromAxisAngle(axis.normalize(),Math.acos(dot)*180/Math.PI);a.setRotation(q.mul(a.getRotation().clone()));}

for(const [n,q] of rest)n.setLocalRotation(q);
    person.reparent(seatAnchor);seatAnchor.setLocalPosition(selected==='SR14'?.38:.39,selected==='RB33'?.37:selected==='SR14'?.44:.49,selected==='SR14'?.10:.16);person.setLocalEulerAngles(0,180,0);person.setLocalPosition(0,0,0);
    const hips=bone('Hips');if(!hips)return;
    person.setPosition(seatAnchor.getPosition().clone().sub(hips.getPosition()).add(person.getPosition()));
    for(const side of ['Left','Right']){
      const sign=side==='Left'?-1:1;
      aim(side+'UpLeg',side+'Leg',new pc.Vec3(.39+sign*.12,.36,-.29));
      aim(side+'Leg',side+'Foot',new pc.Vec3(.39+sign*.12,.13,-.68));
      const grip=selected==='SR14'?new pc.Vec3(.38+sign*.145,.69,-.55):new pc.Vec3(.39+sign*.145,.72,-.49);
      for(let i=0;i<12;i++){aim(side+'ForeArm',side+'Hand',grip);aim(side+'Arm',side+'Hand',grip);}
      aim(side+'ForeArm',side+'Hand',grip);
    }
  
}
