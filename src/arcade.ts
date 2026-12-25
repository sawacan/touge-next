// Original arcade handling model. SI units, radians internally; no scene or wheel-RPM dependency.
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(n:number)=>{const t=clamp(n,0,1);return t*t*(3-2*t);};
const approach=(a:number,b:number,rate:number,dt:number)=>mix(a,b,1-Math.exp(-rate*dt));

export interface ArcadeInput {
 dt:number; speed:number; beta:number; yawRate:number; steer:number; gas:number; brake:number;
 hand:boolean; waiting:boolean; reverse:boolean; grip:number; rollingBack:boolean;
}
export class ArcadeDrive {
 private steer=0;
 private gas=0;
 private brake=0;
 private side=0;
 private slide=0;
 private armed=true;
 private shift=0;
 private shiftLock=0;
 private traction=1;
 gear=0;
 rpm=900;
 constructor(private spec:{wb:number;mass:number;power:number;awd:boolean},private ratios:number[],private finalDrive:number,private radius:number){}
 reset(){
  this.steer=0;this.gas=0;this.brake=0;this.side=0;this.slide=0;this.armed=true;
  this.shift=0;this.shiftLock=0;this.traction=1;this.gear=0;this.rpm=900;
 }
 step(i:ArcadeInput){
  const dt=clamp(i.dt,.001,.06),v=Math.max(0,i.speed),command=i.waiting?0:clamp(i.steer,-1,1);
  this.steer=approach(this.steer,command,command===0?15:command*this.steer<0?21:13,dt);
  this.gas=approach(this.gas,i.waiting||i.reverse?0:i.gas,15,dt);
  this.brake=approach(this.brake,i.waiting?1:i.reverse?0:i.brake,20,dt);
  const gas=this.gas,brake=this.brake,h=i.hand&&!i.waiting&&!i.reverse;
  const grip=clamp(i.grip,0,1.1),ground=grip>.25;
  const speedBlend=smooth(v/30);
  // The grip line is a speed-sensitive steering rack, not a drift trigger.
  const rack=mix(.67,.39,speedBlend);
  const basicCurve=Math.tan(this.steer*rack)/this.spec.wb;
  const cornerDemand=Math.abs(basicCurve*v*v);
  const loading=brake*smooth(v/12);
  const lateralLimit=(13.7+1.7*loading)*grip;
  // A committed trail-brake or handbrake initiates oversteer. Normal gas + steer NEVER does.
  if(!h&&i.brake<.22)this.armed=true;
  const trail=brake>.43&&Math.abs(this.steer)>.48&&v>8&&cornerDemand>7.5;
  const handEntry=h&&Math.abs(this.steer)>.18&&v>4;
  if(!i.waiting&&!i.reverse&&!i.rollingBack&&ground&&this.side===0&&this.armed&&(handEntry||trail)){
   this.side=Math.sign(this.steer);this.armed=false;
  }
  const same=this.steer*this.side,counter=clamp(-same,0,1);
  const slow=smooth((v-2.8)/4.5);
  let slideTarget=this.side!==0?slow*(h?1:clamp(.23+gas*.86+brake*.32,0,1))*(1-.82*counter):0;
  if(!h&&(gas<.10&&brake<.15||counter>.80))slideTarget=0;
  if(i.waiting||i.reverse||!ground||i.rollingBack)slideTarget=0;
  this.slide=approach(this.slide,slideTarget,slideTarget>this.slide?(h?9:6.8):(counter>.45?8.5:gas<.1?6:4.4),dt);
  if((slideTarget===0&&this.slide<.035)||(counter>.8&&this.slide<.18)||v<2.5){this.side=0;this.slide=0;}
  const drift=this.slide;
  // Drift changes the cornering line gradually. Countersteer opens the line and recovers grip.
  const lineAssist=this.side*clamp(.53+.47*Math.max(0,same)-.92*counter,-.35,1);
  const lineSteer=mix(this.steer,lineAssist,smooth(drift*1.65));
  const curve=Math.tan(lineSteer*rack)/this.spec.wb;
  const travelSign=i.reverse?-1:1;
  let lateral=clamp(travelSign*curve*v*v,-lateralLimit,lateralLimit);
  lateral*=1-.16*drift;
  if(i.rollingBack&&!i.reverse||i.waiting)lateral=0;
  const pathYaw=lateral/Math.max(2,v);
  // Rotation follows the actual travel direction plus a deliberate, controlled slip angle.
  // A small grip slip gives immediate nose-in under braking; big slip only comes from an entry.
  const gripBeta=-this.steer*speedBlend*(.028+.11*loading);
  const targetBeta=mix(gripBeta,-this.side*(.29+.30*gas+(h?.17:0)+.05*Math.max(0,same)),drift);
  const beta=i.reverse||i.rollingBack?0:clamp(i.beta,-1.5,1.5);
  const yawGoal=i.waiting?0:v<1.2?pathYaw:pathYaw+clamp((beta-targetBeta)*6,-3.1,3.1)*smooth(v/4);
  const yawAccel=clamp((yawGoal-i.yawRate)*14,-14,14);
  // Wheels turning slowly after a hairpin don't force a false low gear or false limiter.
  this.shift=Math.max(0,this.shift-dt);this.shiftLock=Math.max(0,this.shiftLock-dt);
  const rpmAt=(g:number)=>v/this.radius*30/Math.PI*this.ratios[g]*this.finalDrive;
  const rollingRpm=rpmAt(this.gear);
  if(i.waiting||i.reverse){this.gear=0;this.shift=0;this.shiftLock=0;}
  else if(ground&&this.shiftLock===0){
   const up=mix(5550,7250,smooth(gas));
   const down=mix(1750,3850,smooth(gas));
   if(this.gear<this.ratios.length-1&&rollingRpm>up){
    this.gear++;this.shift=.17;this.shiftLock=.46;
   }else if(this.gear>0&&rollingRpm<down&&rpmAt(this.gear-1)<(gas>.3?6700:5200)){
    this.gear--;this.shift=.12;this.shiftLock=.40;
   }
  }
  if(!i.waiting&&!i.reverse&&v<2.0){this.gear=0;this.shift=0;}
  const roadRpm=rpmAt(this.gear);
  const launch=(1000+gas*2250)*clamp(1-v/11,0,1);
  // A real slip angle adds a little flare, capped before an upshift, never drives the gearbox.
  const flare=ground?gas*drift*smooth((Math.abs(beta)-.13)/.35)*Math.min(230,Math.max(0,7100-roadRpm)):0;
  const rpmGoal=i.waiting?900+i.gas*6550:i.reverse?900+Math.min(2500,v*340):clamp(Math.max(900,launch,roadRpm)+flare,900,7800);
  this.rpm=approach(this.rpm,rpmGoal,this.shift>0?20:11,dt);
  const engineTorqueFactor=.64+.36*smooth((this.rpm-1300)/3600)-.16*smooth((this.rpm-6600)/1200);
  const powerPerMass=this.spec.power/this.spec.mass;
  const motorForce=powerPerMass*.86*engineTorqueFactor/Math.max(v,15);
  const launchCap=(this.spec.awd?9.5:8.6)*clamp(powerPerMass/235,.80,1.15);
  const drive=gas*Math.min(launchCap,motorForce)*(this.shift>0?.64:1);
  // Most thrust follows the travel line. Grip recovery steadily restores full acceleration.
  this.traction=approach(this.traction,1-.17*drift-.19*Number(h),6.8,dt);
  const limit=15.7*grip;
  const driveBudget=Math.sqrt(Math.max(0,limit*limit-lateral*lateral));
  const powered=Math.min(drive*this.traction*grip,driveBudget);
  const drag=(.18+.00072*v*v)*smooth(v/2)+drift*(.34+.65*Math.abs(beta));
  const stopping=(brake*12.3+(h?4.3:0))*grip;
  let longitudinal=powered-drag-stopping;
  if(i.waiting)longitudinal=-Math.min(15,v*16);
  else if(i.reverse)longitudinal=clamp(3.2*(1-v/8),-4,3.2)*grip;
  else if(i.rollingBack)longitudinal=powered+stopping+Math.min(2,v*3);
  else longitudinal=Math.max(longitudinal,-v/Math.max(dt,.015));
  const normalWheel=this.steer*rack*180/Math.PI;
  const counterWheel=clamp(beta*180/Math.PI*.95+this.steer*11,-48,48);
  const visualSteer=mix(normalWheel,counterWheel,smooth(drift*1.6));
  return {longitudinal,lateral,yawAccel,visualSteer,drift,gear:this.gear,rpm:this.rpm,shiftLeft:this.shift};
 }
}
