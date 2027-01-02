// Arcade axle model. Chassis yaw and its trajectory both come from the two tire forces.
// No desired vehicle heading, imposed path curvature, or drift-angle controller.
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(x:number)=>{const t=clamp(x,0,1);return t*t*(3-2*t);};
const approach=(a:number,b:number,k:number,dt:number)=>mix(a,b,1-Math.exp(-k*dt));

export interface ArcadeInput {
 dt:number; forward:number; lateral:number; yawRate:number; frontLoad:number; rearLoad:number;
 steer:number; gas:number; brake:number; hand:boolean; waiting:boolean; reverse:boolean; grade?:number;
}
export class LegacyArcadeDrive {
 private steer=0;
 private wheelAngle=0;
 private gas=0;
 private brake=0;
 private hand=0;
 private shift=0;
 private shiftLock=0;
 private loadF=NaN;
 private loadR=NaN;
 gear=0;
 rpm=900;
 constructor(private spec:{wb:number;mass:number;power:number;awd:boolean},private ratios:number[],private finalDrive:number,private radius:number){}
 reset(){
  this.steer=0;this.wheelAngle=0;this.gas=0;this.brake=0;this.hand=0;
  this.shift=0;this.shiftLock=0;this.loadF=NaN;this.loadR=NaN;this.gear=0;this.rpm=900;
 }
 step(i:ArcadeInput){
  const dt=clamp(i.dt,.001,.09),m=this.spec.mass,arm=this.spec.wb*.5;
  const u=i.forward,v=i.lateral,speed=Math.hypot(u,v);
  // Loads measured by suspension, without fabricating grip while airborne.
  const rawF=clamp(i.frontLoad,0,m*9.81*.95),rawR=clamp(i.rearLoad,0,m*9.81*.95);
  this.loadF=Number.isFinite(this.loadF)?approach(this.loadF,rawF,22,dt):rawF;
  this.loadR=Number.isFinite(this.loadR)?approach(this.loadR,rawR,22,dt):rawR;
  const frontLoad=clamp(this.loadF,rawF*.72,rawF*1.22),rearLoad=clamp(this.loadR,rawR*.72,rawR*1.22);
  const onGround=frontLoad+rearLoad>m*9.81*.22;
  const command=i.waiting?0:clamp(i.steer,-1,1);
  this.steer=approach(this.steer,command,command===0?16:command*this.steer<0?22:14,dt);
  this.gas=approach(this.gas,i.waiting||i.reverse?0:i.gas,13,dt);
  this.brake=approach(this.brake,i.waiting?1:i.reverse?0:i.brake,18,dt);
  this.hand=approach(this.hand,i.hand&&!i.waiting&&!i.reverse?1:0,17,dt);
  const gas=this.gas,brake=this.brake,hand=this.hand;
  const frontV=v+i.yawRate*arm,rearV=v-i.yawRate*arm;
  const beta=Math.atan2(v,Math.max(2,Math.abs(u)));
  const rearSlip=Math.atan2(rearV,Math.max(1.3,Math.abs(u)));
  // Strong low-speed lock, progressively smaller rack at high speed.
  // Rack angle, not body yaw, is the steering command.
  const rack=Math.min(.65,Math.atan(this.spec.wb*14.5/Math.max(1,speed*speed))+.105);
  const slide=!i.waiting&&!i.reverse&&u>0?smooth((Math.abs(beta)-.12)/.31)*smooth((Math.abs(rearSlip)-.14)/.28)*smooth((speed-3.5)/5):0;
  const frontMotionAngle=Math.atan2(frontV,Math.max(2,Math.abs(u)));
  const selfAlign=clamp(frontMotionAngle*.94,-.79,.79);
  const targetWheel=clamp(this.steer*rack*(1-.45*slide)+selfAlign*slide,-.85,.85);
  this.wheelAngle=approach(this.wheelAngle,targetWheel,slide>0?17:23,dt);
  const cs=Math.cos(this.wheelAngle),sn=Math.sin(this.wheelAngle);
  const frontLong=u*cs+frontV*sn,frontLat=frontV*cs-u*sn;
  // AT follows road speed rather than hypothetical free-spinning wheels.
  this.shift=Math.max(0,this.shift-dt);this.shiftLock=Math.max(0,this.shiftLock-dt);
  const rpmAt=(g:number)=>speed/this.radius*30/Math.PI*this.ratios[g]*this.finalDrive;
  if(i.waiting||i.reverse){this.gear=0;this.shift=0;this.shiftLock=0;}
  else if(onGround&&this.shiftLock===0){
   const up=mix(5350,7200,smooth(gas)),down=mix(1800,3700,smooth(gas));
   if(this.gear<this.ratios.length-1&&rpmAt(this.gear)>up){this.gear++;this.shift=.16;this.shiftLock=.42;}
   else if(this.gear>0&&rpmAt(this.gear)<down&&rpmAt(this.gear-1)<(gas>.35?6750:5100)){this.gear--;this.shift=.12;this.shiftLock=.35;}
  }
  if(!i.waiting&&!i.reverse&&speed<2.3){this.gear=0;this.shift=0;}
  const roadRpm=rpmAt(this.gear),launch=(1050+gas*2050)*clamp(1-speed/10,0,1);
  const flare=onGround?gas*slide*Math.min(200,Math.max(0,7100-roadRpm)):0;
  const rpmTarget=i.waiting?900+i.gas*6550:i.reverse?900+Math.min(2500,speed*340):clamp(Math.max(900,launch,roadRpm)+flare,900,7750);
  this.rpm=approach(this.rpm,rpmTarget,this.shift>0?20:12,dt);
  const torque=.66+.34*smooth((this.rpm-1400)/3200)-.15*smooth((this.rpm-6650)/1150);
  const powerToMass=this.spec.power/m;
  const hillAssist=Math.min(1.8,Math.max(0,(i.grade??0)*9.81*.55));
  const motorForce=m*(Math.min(8.55*clamp(powerToMass/235,.80,1.16),powerToMass*.89*torque/Math.max(15,speed))+hillAssist);
  const engine=i.waiting?0:i.reverse?-m*3.1*clamp(1+u/8,-.5,1):motorForce*gas*(1-.90*hand)*(this.shift>0?.68:1)*(1-.65*brake);
  const brakeDemand=brake*m*10.8;
  const brakeFx=(long:number,demand:number)=>-Math.sign(long)*Math.min(demand,m*.5*Math.abs(long)/(dt+.035));
  // Actual longitudinal force is first limited by available axle traction. No force along a
  // synthetic velocity heading. The front axle brakes more strongly than the rear.
  const baseF=frontLoad*(1.67+.10*brake),baseR=rearLoad*1.77;
  let fxF=(this.spec.awd?engine*.38:0)+brakeFx(frontLong,brakeDemand*.63);
  let fxR=(this.spec.awd?engine*.62:engine)+brakeFx(u,brakeDemand*.37+m*3.5*hand);
  fxF=clamp(fxF,-baseF*1.20,baseF*1.20);
  fxR=clamp(fxR,-baseR*1.30,baseR*1.30);
  // Combined-slip friction ellipse, rear tires lose lateral capacity only when they actually
  // slide or the handbrake is used. Deep-slip grip recovers progressively to resist spins.
  const rearBreak=smooth((Math.abs(rearSlip)-.19)/.27);
  const deep=smooth((Math.abs(beta)-.46)/.36);
  const trailRelease=smooth((brake-.66)/.31)*smooth((Math.abs(this.steer)-.50)/.45)*smooth((speed-9)/5);
  const retention=(1-.48*hand)*(1-.18*trailRelease)*(1-.44*gas*rearBreak*(1-.88*deep));
  const lateralF=baseF*Math.sqrt(Math.max(0,1-Math.pow(fxF/Math.max(1,baseF*1.35),2)));
  const lateralR=baseR*Math.sqrt(Math.max(0,1-Math.pow(fxR/Math.max(1,baseR*1.55),2)))*retention;
  // Compliant lateral force: nonlinearly saturates with actual transverse tire velocity.
  // The low-speed denominator also keeps the solver stable at 30/60/120Hz.
  const tire=(slip:number,long:number,cap:number,stiffness:number)=>{
   if(cap<1)return 0;
   const tau=.07+.0052*Math.abs(long)+dt*.60;
   return -cap*Math.tanh(slip*m*stiffness/(tau*cap));
  };
  const fyF=tire(frontLat,frontLong,lateralF,.66);
  const fyR=tire(rearV,u,lateralR,.68);
  // Local chassis axes: x is right, z is forward, positive yaw turns right in world space.
  const frontX=fxF*sn+fyF*cs,frontZ=fxF*cs-fyF*sn;
  const rearX=fyR,rearZ=fxR;
  const drag=m*(.14+.00060*speed*speed)*smooth(speed/2);
  return {frontX,frontZ,rearX,rearZ,drag,visualSteer:this.wheelAngle*180/Math.PI,drift:slide,gear:this.gear,rpm:this.rpm,shiftLeft:this.shift};
 }
}

// Arcade handling: travel direction (tire grip) and body rotation (yaw inertia) are
// independent. Normal full-throttle cornering never starts a scripted drift.
// The player initiates a slide with brake load transfer/handbrake; countersteer
// controls the radius and recovers grip. No road-center or camera steering.
export class ArcadeDrive {
 private steer=0; private gas=0; private brake=0; private slide=0; private side=1;
 private shift=0; private lock=0; private wheel=0;
 gear=0; rpm=900;
 constructor(private spec:{wb:number;mass:number;power:number;awd:boolean},private ratios:number[],private finalDrive:number,private radius:number){}
 reset(){this.steer=this.gas=this.brake=this.slide=this.shift=this.lock=this.wheel=0;this.side=1;this.gear=0;this.rpm=900;}
 step(i:ArcadeInput){
  const dt=clamp(i.dt,.001,.075),m=this.spec.mass,wb=this.spec.wb,u=i.forward,v=i.lateral,speed=Math.hypot(u,v);
  const fLoad=clamp(i.frontLoad,0,m*9.81*.92),rLoad=clamp(i.rearLoad,0,m*9.81*.92),load=fLoad+rLoad;
  const grounded=clamp(load/(m*9.81),0,1),two=clamp(Math.min(fLoad,rLoad)/(m*9.81*.32),0,1);
  const command=i.waiting?0:clamp(i.steer,-1,1);
  this.steer=approach(this.steer,command,command*this.steer<0?17:command===0?11:12,dt);
  this.gas=approach(this.gas,i.waiting||i.reverse?0:clamp(i.gas,0,1),14,dt);
  this.brake=approach(this.brake,i.waiting?1:i.reverse?0:clamp(i.brake,0,1),18,dt);
  const gas=this.gas,brake=this.brake,s=this.steer,hand=i.hand&&!i.waiting&&!i.reverse;
  const beta=Math.atan2(v,Math.max(.6,Math.abs(u)));
  const speedEntry=smooth((speed-5.5)/6);
  if(this.slide<.10&&Math.abs(s)>.18)this.side=Math.sign(s);
  const turn=Math.max(0,s*this.side),counter=Math.max(0,-s*this.side);
  const transfer=smooth((brake-.26)/.45)*smooth((turn-.22)/.62);
  const entry=(hand?smooth((turn-.06)/.52):transfer*(this.spec.awd?.67:.86))*speedEntry;
  const sustain=this.slide>.25&&gas>.16?(.35+.60*gas)*(1-.82*smooth((counter-.20)/.78))*speedEntry:0;
  let demand=Math.max(entry,sustain);
  if(brake>.78&&!hand)demand*=.45;
  if(i.waiting||i.reverse||speed<5.5||u<0)demand=0;
  this.slide=approach(this.slide,clamp(demand*grounded,0,1),demand>this.slide?4.0:3.4,dt);
  // At 0–40 km/h allow a tight steering lock; at speed use a lateral-grip cap.
  // Neutral steering straightens the velocity without a sudden rear snap.
  const gripOmega=s*Math.min(speed*Math.tan(.69)/wb,1.65,(13.5+1.5*brake)/Math.max(2,speed));
  const slideOmega=this.side*Math.min(1.15,13.0/Math.max(2,speed))*(.48+.52*turn-.42*counter);
  const omega=i.reverse?-s*Math.min(.70,speed*.28):mix(gripOmega,slideOmega,this.slide);
  const desiredBeta=-this.side*(.49+.19*gas)*this.slide;
  const correction=clamp((beta-desiredBeta)*3.1,-1.5,1.5);
  const yawTarget=i.reverse?omega:omega+correction;
  // Actual travel direction rotates only from the force perpendicular to velocity, rather
  // than projecting a second, contradictory beta-error force onto the same axis.
  let lateralAccel=clamp(speed*omega,-14,14);
  if(i.reverse)lateralAccel=clamp(-v*4-u*omega,-7,7);
  if(i.waiting)lateralAccel=clamp(-v*5,-7,7);
  this.shift=Math.max(0,this.shift-dt);this.lock=Math.max(0,this.lock-dt);
  const rpmAt=(g:number)=>speed/Math.max(.20,this.radius)*30/Math.PI*this.ratios[g]*this.finalDrive;
  if(i.waiting||i.reverse||speed<2){this.gear=0;this.shift=0;this.lock=0;}
  else if(grounded>.4&&this.lock===0){
   const up=mix(4700,7150,gas),down=mix(1550,3400,gas);
   if(brake<.15&&this.gear<this.ratios.length-1&&rpmAt(this.gear)>up){this.gear++;this.shift=.14;this.lock=.48;}
   else if(this.gear>0&&rpmAt(this.gear)<down&&rpmAt(this.gear-1)<up-420){this.gear--;this.shift=.12;this.lock=.40;}
  }
  const targetRPM=i.waiting?900+i.gas*6600:i.reverse?900+Math.min(2500,speed*340):clamp(Math.max(1050+gas*1800*clamp(1-speed/9,0,1),rpmAt(this.gear))+this.slide*gas*220,900,7750);
  this.rpm=approach(this.rpm,targetRPM,16,dt);
  const power=this.spec.power/m,torque=.76+.24*smooth((this.rpm-1400)/3000)-.12*smooth((this.rpm-6700)/1050);
  const motor=Math.min(8.3*clamp(power/235,.75,1.21),power*.93*torque/Math.max(13,speed));
  const slopeAssist=clamp((i.grade??0)*9.81*.88,-.9,1.4);
  const braking=Math.min(brake*11.2+(hand?2.1:0),speed/(dt+.045));
  const traction=(motor+Math.max(0,slopeAssist))*gas*(hand?.50:1)*(this.shift>0?.66:1)*(1-.92*brake);
  let tangential=i.waiting?-Math.min(speed/(dt+.035),11):traction-braking-(gas<.05&&!i.reverse?.42*smooth(speed/4):0);
  if(i.reverse)tangential=0;
  // Friction budget: braking takes precedence over cornering; throttle retains useful
  // drive in a shallow or deep slide without pushing the car sideways.
  const maxLateral=Math.sqrt(Math.max(0,15.5**2-Math.max(0,-tangential)**2));
  lateralAccel=clamp(lateralAccel,-maxLateral,maxLateral);
  const vx=speed>.25?v/speed:0,vz=speed>.25?u/speed:1;
  let x=tangential*vx+lateralAccel*vz,z=tangential*vz-lateralAccel*vx;
  if(!i.reverse&&!i.waiting&&traction>0){const bodyBias=.12*(1-this.slide);x-=traction*vx*bodyBias;z+=traction*(1-vz)*bodyBias;}
  if(i.reverse){x=clamp(-v*5+Math.abs(u)*omega,-7,7);z=-3.3*clamp(1+u/8,0,1);}
  if(speed<.6&&!i.reverse&&gas<.05){x=clamp(-v/(dt+.07),-5,5);z=clamp(-u/(dt+.07),-5,5);}
  const scale=Math.min(1,16/Math.max(1,Math.hypot(x,z)))*grounded,totalX=x*m*scale,totalZ=z*m*scale;
  const frontShare=load>1?clamp(fLoad/load,.30,.70):.5;
  const driveShare=load<1?0:totalZ<0?clamp(frontShare+.12,0,1):this.spec.awd?.43:0;
  // Body yaw is controlled with a bounded differential moment at the two axles.
  const inertia=m*(wb*wb+1.8*1.8)/12;
  const moment=clamp(inertia*(yawTarget-i.yawRate)*9,-m*4.7,m*4.7)*two;
  const frontX=totalX*frontShare+moment/wb,rearX=totalX*(1-frontShare)-moment/wb;
  const frontZ=totalZ*driveShare,rearZ=totalZ*(1-driveShare);
  const rack=s*Math.min(.69,.10+Math.atan(wb*14/Math.max(1,speed*speed)));
  this.wheel=approach(this.wheel,clamp(mix(rack,beta*.88+s*.16,this.slide),-.76,.76),18,dt);
  const drag=m*(.11+.00045*speed*speed)*smooth(speed/3)*grounded;
  return {frontX,frontZ,rearX,rearZ,drag,visualSteer:this.wheel*180/Math.PI,drift:this.slide,gear:this.gear,rpm:this.rpm,shiftLeft:this.shift};
 }
}
