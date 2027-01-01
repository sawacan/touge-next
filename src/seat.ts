import * as pc from 'playcanvas';
export function seatPose(car:pc.Entity,seatAnchor:pc.Entity,person:pc.Entity,model:pc.Entity,selected:string,rest:Map<pc.GraphNode,pc.Quat>){
const nativeAliases:Record<string,string>={LeftArm:'LeftUpperArm',RightArm:'RightUpperArm',LeftForeArm:'LeftLowerArm',RightForeArm:'RightLowerArm',LeftUpLeg:'LeftUpperLeg',RightUpLeg:'RightUpperLeg',LeftLeg:'LeftLowerLeg',RightLeg:'RightLowerLeg'};
  const bone=(n:string)=>model.findByName('mixamorig:'+n)??model.findByName('mixamorig'+n)??model.findByName(nativeAliases[n]??n);
  function aim(n:string,child:string,target:pc.Vec3){target=car.getWorldTransform().transformPoint(target);const a=bone(n),b=bone(child);if(!a||!b)return;const from=b.getPosition().clone().sub(a.getPosition()).normalize(),to=target.clone().sub(a.getPosition()).normalize();const axis=new pc.Vec3().cross(from,to);const dot=pc.math.clamp(from.dot(to),-1,1);if(axis.lengthSq()<1e-9){if(dot>0)return;axis.cross(from,new pc.Vec3(1,0,0));if(axis.lengthSq()<1e-9)axis.cross(from,new pc.Vec3(0,0,1));}const q=new pc.Quat().setFromAxisAngle(axis.normalize(),Math.acos(dot)*180/Math.PI);a.setRotation(q.mul(a.getRotation().clone()));}

for(const [n,q] of rest)n.setLocalRotation(q);
    person.reparent(seatAnchor);seatAnchor.setLocalPosition(selected==='SR14'?.38:.39,selected==='RB33'?.37:selected==='SR14'?.44:.49,selected==='SR14'?.10:.16);person.setLocalEulerAngles(0,180,0);person.setLocalPosition(0,0,0);
    const hips=bone('Hips');if(!hips)return;
    person.setPosition(seatAnchor.getPosition().clone().sub(hips.getPosition()).add(person.getPosition()));
    for(const side of ['Left','Right']){
      const sign=side==='Left'?-1:1;
      aim(side+'UpLeg',side+'Leg',new pc.Vec3(.39+sign*.12,.36,-.29));
      aim(side+'Leg',side+'Foot',new pc.Vec3(.39+sign*.12,.13,-.68));
      const grip=selected==='SR14'?new pc.Vec3(.38+sign*.155,.69,-.55):new pc.Vec3(.39+sign*.155,.72,-.49);
      const shoulder=bone(side+'Arm'),elbow=bone(side+'ForeArm'),hand=bone(side+'Hand');
      if(shoulder&&elbow&&hand){
        const inv=car.getWorldTransform().clone().invert(),world=car.getWorldTransform();
        const start=shoulder.getPosition().clone(),l1=start.distance(elbow.getPosition()),l2=elbow.getPosition().distance(hand.getPosition());
        const delta=world.transformPoint(grip).sub(start),dir=delta.clone().normalize();
        const d=pc.math.clamp(delta.length(),Math.abs(l1-l2)+.001,(l1+l2)*.94);
        const target=start.clone().add(dir.clone().mulScalar(d));
        const pole=world.transformVector(new pc.Vec3(sign*.45,-1,.12));
        pole.sub(dir.clone().mulScalar(pole.dot(dir))).normalize();
        const along=(l1*l1-l2*l2+d*d)/(2*d);
        const joint=start.clone().add(dir.clone().mulScalar(along)).add(pole.mulScalar(Math.sqrt(Math.max(0,l1*l1-along*along))));
        aim(side+'Arm',side+'ForeArm',inv.transformPoint(joint));
        aim(side+'ForeArm',side+'Hand',inv.transformPoint(target));
        const finger=bone(side+'HandMiddle1');
        if(finger)aim(side+'Hand',side+'HandMiddle1',inv.transformPoint(hand.getPosition().clone().add(world.transformVector(new pc.Vec3(-sign*.22,.12,-1)).normalize().mulScalar(.1))));
        const thumb=bone(side+'HandThumb1'),index=bone(side+'HandIndex1'),pinky=bone(side+'HandPinky1');
        if(thumb&&index&&pinky&&finger){
          const axis=finger.getPosition().clone().sub(hand.getPosition()).normalize();
          const across=index.getPosition().clone().sub(pinky.getPosition());across.sub(axis.clone().mulScalar(across.dot(axis))).normalize();
          const desired=world.transformVector(new pc.Vec3(0,1,0));desired.sub(axis.clone().mulScalar(desired.dot(axis))).normalize();
          const angle=Math.atan2(axis.dot(new pc.Vec3().cross(across,desired)),pc.math.clamp(across.dot(desired),-1,1))*180/Math.PI;
          hand.setRotation(new pc.Quat().setFromAxisAngle(axis,angle).mul(hand.getRotation().clone()));
        }
      }
    }
  
}
