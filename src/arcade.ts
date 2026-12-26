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
export class ArcadeDrive {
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
