import {G0,R,MU,clamp,deltaV,twr,nozzleModel,orbitalElements,contactResult} from './flightMath.js';
import {defaultConfiguration,variantFor,compatibilityIssues} from './assemblyCatalog.js';
export const FLIGHT_PHASES=Object.fromEntries(['PRE_LAUNCH','IGNITION','LIFTOFF','MAX_Q','GRAVITY_TURN','BOOSTBACK_BURN','ENTRY_BURN','LANDING_BURN','TOUCHDOWN','STAGE2_ACCEL','STAGE3_ACCEL','ORBIT_ACHIEVED','EXPLOSION_RUD'].map(x=>[x,x]));
const ISP={KEROLOX:[295,330],METLOX:[330,370],HYDROLOX:[370,445]};
export const DEFAULT_PROGRAM=[{condition:'always',threshold:0,action:'guide',value:.65},{condition:'altitudeBelow',threshold:3000,action:'brake',value:.8},{condition:'altitudeBelow',threshold:300,action:'legs',value:1}];
export function validateProgram(p){return Array.isArray(p)&&p.length<=12&&p.every(b=>['always','altitudeBelow','speedAbove'].includes(b.condition)&&['guide','brake','legs','throttle'].includes(b.action)&&Number.isFinite(b.threshold)&&b.threshold>=0&&Number.isFinite(b.value)&&b.value>=0&&b.value<=1);}
export class RocketPhysicsEngine {
  constructor(config=defaultConfiguration()){
    this.config=structuredClone(config);this.program=structuredClone(DEFAULT_PROGRAM);
    this.lab={expansion:20,chamberK:3400,cooling:.8,finAngle:12};this.ship={x:40000,z:8000,radius:15};this.launchGuard=()=>[];this.reset();
  }
  getDefaultConfig(){return defaultConfiguration();}
  setConfig(config){if(this.started)return false;this.config=structuredClone(config);this.reset();return true;}
  setProgram(p){if(!validateProgram(p))throw new Error('Programa inválido');this.program=structuredClone(p);}
  configureLab(lab){this.lab={...this.lab,...lab};}
  profile(){
    const f=this.config.variants[0],s=variantFor(this.config,0).scale;
    return {fuel1:400000*s*s,dry1:28000*s*s,fuel2:120000*variantFor(this.config,3).scale**2,dry2:11000*variantFor(this.config,3).scale**2,fuel3:35000*variantFor(this.config,5).scale**2,dry3:7000*variantFor(this.config,5).scale**2,payload:4000*variantFor(this.config,8).scale**2,thrust1:{A:9e6,B:8e6,C:12e6}[f],thrust2:{A:2e6,B:1.7e6,C:2.8e6}[this.config.variants[3]],thrust3:{A:4e5,B:4.5e5,C:6e5}[this.config.variants[5]]};
  }
  reset(){
    const p=this.profile();Object.assign(this,{time:0,timeScale:1,isRunning:false,started:false,isSeparated:false,hasExploded:false,failureReason:null,result:null,accumulator:0,screenShakeIntensity:0,upperStage:2,sampleId:0});
    const body=(fuel,dryMass)=>({altitude:0,downrange:0,crossrange:0,vx:0,vy:0,vz:0,velocity:0,acceleration:0,gForce:1,pitch:90,yaw:0,forceDir:{x:0,y:1,z:0},flipTime:0,boostbackDone:false,entryBurnActive:false,entryBurnDone:false,landingBurnStarted:false,fuel,fuelCapacity:fuel,dryMass,thrust:0,throttle:0,engineStatus:'IDLE',phase:'PRE_LAUNCH',hasLanded:false,touchdownVelocity:0,legsDeployed:false,hasLegs:true,hasGridFins:true,gridFinsActive:false,finDeflection:0,wallK:290,coolantK:90,inOrbit:false,apoapsis:0,periapsis:-6371,orbitalPeriod:0});
    this.s1=body(p.fuel1,p.dry1);this.s2=body(p.fuel2+p.fuel3,p.dry2+p.dry3+p.payload);this.upperFuel2=p.fuel2;this.upperFuel3=p.fuel3;
    this.initialTWR=twr(p.thrust1,p.fuel1+p.dry1+this.s2.fuel+this.s2.dryMass);
    this.telemetry={dynamicPressureQ:0,maxQValue:0,maxQPassed:false,mach:0,initialTWR:this.initialTWR,vibration:0,structuralLoadN:0,events:[],nozzle:nozzleModel(this.lab)};
    this.logEvent('mission.ready');this.onReset?.();
  }
  estimates(){const p=this.profile(),wet=p.fuel1+p.dry1+p.fuel2+p.fuel3+p.dry2+p.dry3+p.payload;return {wetMass:wet,dryMass:wet-p.fuel1,thrust:p.thrust1,isp:ISP[this.config.fuels[0]][0],twr:twr(p.thrust1,wet),deltaV:deltaV(ISP[this.config.fuels[0]][0],wet,wet-p.fuel1)};}
  start(){if(this.result)return false;const errors=[...compatibilityIssues(this.config).map(i=>i.message),...this.launchGuard()];if(errors.length){this.onBlocked?.(errors);return false;}this.started=true;this.isRunning=true;return true;}
  logEvent(key,data={}){this.telemetry.events.unshift({time:`T+${this.time.toFixed(1)}s`,description:key,key,data});this.telemetry.events.length=Math.min(100,this.telemetry.events.length);}
  fail(reason){if(this.result)return;this.failureReason=reason;this.hasExploded=true;this.s1.phase='EXPLOSION_RUD';this.s1.thrust=this.s2.thrust=this.s1.throttle=this.s2.throttle=0;this.result={success:false,reason,time:this.time};this.isRunning=false;this.logEvent(reason);this.onComplete?.(this.result);}
  triggerStageSeparation(){if(!this.started||this.isSeparated||this.s1.altitude<1000||this.result)return false;this.isSeparated=true;this.s1.throttle=0;this.s1.thrust=0;this.s1.engineStatus='MECO';this.s1.phase='BOOSTER_FLIP';this.s2.phase='STAGE2_ACCEL';this.logEvent('mission.separation');return true;}
  getAtmosphericProperties(alt){return {density:1.225*Math.exp(-Math.max(0,alt)/7200),speedOfSound:Math.sqrt(1.4*287.05*Math.max(216.65,288.15-.0065*Math.min(11000,alt)))};}
  getGravity(alt){return MU/(R+Math.max(0,alt))**2;}
  step(seconds){if(!this.isRunning||!this.started||this.result)return;this.accumulator+=Math.min(Math.max(seconds,0),.25)*this.timeScale;while(this.accumulator>=.02&&!this.result){this.accumulator-=.02;this.time+=.02;this.updatePhysicsStep(.02);this.sampleId++;}}
  integrate(b,force,mass,dt,returning=false){
    const {density,speedOfSound}=this.getAtmosphericProperties(b.altitude),rel=[b.vx-5*Math.sin(b.altitude/7000),b.vy,b.vz-3],speed=Math.hypot(...rel),q=.5*density*speed*speed,area=34*variantFor(this.config,returning?0:3).scale**2;
    const drag=rel.map(v=>speed?-q*area*.32*v/speed:0),lift=[0,0,0];b.gridFinsActive=returning&&b.altitude<60000&&b.hasGridFins&&!b.hasLanded;
    if(b.gridFinsActive){const limit=this.lab.finAngle*Math.PI/180,ax=clamp(-b.vx*.002,-limit,limit),az=clamp(-b.vz*.002,-limit,limit);lift[0]=q*4*2*Math.PI*ax;lift[2]=q*4*2*Math.PI*az;b.finDeflection=Math.hypot(ax,az);}else{b.finDeflection=0;}
    const radius=R+b.altitude,a=force.map((f,i)=>(f+drag[i]+lift[i])/mass);a[0]-=b.vx*b.vy/radius;a[2]-=b.vz*b.vy/radius;a[1]+=(b.vx*b.vx+b.vz*b.vz)/radius-this.getGravity(b.altitude);
    b.vx+=a[0]*dt;b.vy+=a[1]*dt;b.vz+=a[2]*dt;b.downrange+=b.vx*dt;b.altitude+=b.vy*dt;b.crossrange+=b.vz*dt;b.velocity=Math.hypot(b.vx,b.vy,b.vz);b.acceleration=Math.hypot(...a);b.gForce=Math.hypot(...force.map((v,i)=>(v+drag[i]+lift[i])/mass))/G0;
    b.position={x:b.downrange,y:b.altitude,z:b.crossrange};b.velocity3D={x:b.vx,y:b.vy,z:b.vz};
    const fMag=Math.hypot(force[0],force[1],force[2]);b.forceDir=fMag>1?{x:force[0]/fMag,y:force[1]/fMag,z:force[2]/fMag}:{x:0,y:1,z:0};
    if(returning){if(b.phase==='BOOSTER_FLIP')b.pitch+=(115-b.pitch)*Math.min(1,dt*1.8);else if(fMag>1&&force[1]>1){const tp=Math.atan2(force[1],Math.hypot(force[0],force[2]))*180/Math.PI;b.pitch+=(clamp(tp,35,95)-b.pitch)*Math.min(1,dt*4.5);}else{b.pitch+=(90-b.pitch)*Math.min(1,dt*3);}}else if(fMag>1){const tp=Math.atan2(force[1],Math.hypot(force[0],force[2]))*180/Math.PI;b.pitch+=(tp-b.pitch)*Math.min(1,dt*6);}
    if(b===this.s1){Object.assign(this.telemetry,{dynamicPressureQ:q,mach:speed/speedOfSound,maxQValue:Math.max(q,this.telemetry.maxQValue),structuralLoadN:q*area,vibration:Math.min(1,q/60000)*(.6+.4*Math.sin(this.time*13)**2)});this.screenShakeIntensity=this.telemetry.vibration*.1;if(this.telemetry.maxQValue>1000&&q<this.telemetry.maxQValue*.95&&!this.telemetry.maxQPassed){this.telemetry.maxQPassed=true;this.logEvent('mission.maxq');}if(q>150000)this.fail('failure.structure');}
    this.thermal(b,dt);
  }
  thermal(b,dt){const n=nozzleModel(this.lab);this.telemetry.nozzle=n;b.wallK+=((b.thrust>0?n.wallTargetK:290)-b.wallK)*dt/8;const key=b===this.s1?0:this.upperStage===2?3:5,cryo={KEROLOX:290,METLOX:111,HYDROLOX:20}[this.config.fuels[key]];b.coolantK=cryo+this.lab.cooling*Math.max(0,b.wallK-cryo)*.08;if(b.wallK>1050)this.fail('failure.overheat');}
  burn(b,vector,maxThrust,isp,dt){const requested=Math.hypot(...vector),thrust=Math.min(maxThrust,requested,b.fuel*isp*G0/dt);const force=requested?vector.map(v=>v*thrust/requested):[0,0,0];b.thrust=thrust;b.throttle=maxThrust>0?thrust/maxThrust:0;b.fuel=Math.max(0,b.fuel-thrust/(isp*G0)*dt);b.engineStatus=thrust>0?'BURNING':'COAST';return force;}
  updatePhysicsStep(dt){
    const p=this.profile(),b=this.s1;
    if(!this.isSeparated){
      if(this.time<3){b.phase='IGNITION';b.pitch=90;b.thrust=p.thrust1*this.time/3;b.throttle=this.time/3;b.fuel=Math.max(0,b.fuel-b.thrust/(ISP[this.config.fuels[0]][0]*G0)*dt);this.thermal(b,dt);return;}
      const mass=b.dryMass+b.fuel+this.s2.dryMass+this.s2.fuel,pitch=clamp(90-Math.max(0,b.altitude-1500)/900,35,90)*Math.PI/180,throttle=this.telemetry.dynamicPressureQ>32000?.7:1;
      const force=this.burn(b,[p.thrust1*Math.cos(pitch)*throttle,p.thrust1*Math.sin(pitch)*throttle,0],p.thrust1,ISP[this.config.fuels[0]][0],dt);
      b.phase=b.altitude<1500?'LIFTOFF':this.telemetry.dynamicPressureQ>28000?'MAX_Q':'GRAVITY_TURN';this.integrate(b,force,mass,dt);
      for(const key of ['altitude','downrange','crossrange','vx','vy','vz','velocity','acceleration','gForce','pitch'])this.s2[key]=b[key];
      if(b.altitude<-.1)return this.fail('failure.twr');if(b.fuel<=p.fuel1*.24)this.triggerStageSeparation();
    }else{
      if(!b.hasLanded)this.returnBooster(dt,p);if(!this.s2.inOrbit&&!this.result)this.upperFlight(dt,p);
      if(b.hasLanded&&this.s2.inOrbit&&!this.result){this.result={success:true,reason:'mission.success',time:this.time,touchdown:b.touchdownVelocity};this.isRunning=false;this.logEvent('mission.success');this.onComplete?.(this.result);}
    }
    if(this.time>1800&&!this.result)this.fail('failure.timeout');
  }
  returnBooster(dt,p){
    const b=this.s1,mass=b.dryMass+b.fuel,g=this.getGravity(b.altitude);let guide=0,brake=0,manual=null;b.flipTime=(b.flipTime||0)+dt;
    for(const block of this.program){const match=block.condition==='always'||block.condition==='altitudeBelow'&&b.altitude<block.threshold||block.condition==='speedAbove'&&b.velocity>block.threshold;if(!match)continue;if(block.action==='guide')guide=block.value;if(block.action==='brake')brake=block.value;if(block.action==='legs')b.legsDeployed=block.value>.5&&b.hasLegs;if(block.action==='throttle')manual=block.value;}
    const speedDown=Math.max(40,-b.vy+35),tGo=clamp(b.altitude/speedDown+Math.max(0,b.vy)/g,1.2,130),gw=Math.max(8,tGo*.62);
    const tFall=(Math.max(0,b.vy)+Math.sqrt(Math.max(0,b.vy*b.vy+2*g*Math.max(0,b.altitude))))/g,bw=Math.max(25,tFall*.86);
    const desiredBoostX=clamp((this.ship.x-b.downrange)/bw,-360,360),desiredBoostZ=clamp((this.ship.z-b.crossrange)/bw,-180,180);
    const desiredX=clamp((this.ship.x-b.downrange)/gw,-320,320),desiredZ=clamp((this.ship.z-b.crossrange)/gw,-160,160),lg=b.altitude<1500?.65:.35,ax=(desiredX-b.vx)*lg*guide,az=(desiredZ-b.vz)*lg*guide,targetVy=-Math.min(240,Math.sqrt(8*Math.max(0,b.altitude)),b.altitude*.1+.015);
    let command=[0,0,0];
    if(manual!==null){
      b.phase='LANDING_BURN';command=[mass*ax,p.thrust1*manual,mass*az];
    }else if(b.flipTime<3){
      b.phase='BOOSTER_FLIP';
    }else if(!b.boostbackDone&&b.altitude>20000&&b.flipTime<44&&b.fuel>p.fuel1*.12&&Math.hypot(desiredBoostX-b.vx,desiredBoostZ-b.vz)>18){
      b.phase='BOOSTBACK_BURN';const bx=(desiredBoostX-b.vx)*.48*guide,bz=(desiredBoostZ-b.vz)*.48*guide,upBias=Math.max(mass*g*.38,Math.hypot(mass*bx,mass*bz)*.52);command=[mass*bx,upBias,mass*bz];
    }else if((b.altitude<=6800&&b.vy<0)||b.landingBurnStarted){
      b.boostbackDone=true;b.entryBurnActive=false;b.entryBurnDone=true;b.landingBurnStarted=true;b.phase='LANDING_BURN';
      if(brake===0&&b.altitude<3000){command=[0,0,0];}else{
        const gain=brake>0?1+brake:.2,ay=Math.max(0,g+(targetVy-b.vy)*gain);
        const hCap=Math.max(2.5,Math.max(ay,g*1.25)*(b.altitude<45?.22:b.altitude<600?.55:.95)),hMag=Math.hypot(ax,az),hS=hMag>hCap?hCap/hMag:1;
        command=[mass*ax*hS,mass*ay,mass*az*hS];
      }
    }else{
      b.boostbackDone=true;
      if(!b.entryBurnDone&&b.vy<-320&&b.altitude<=44000&&b.altitude>10500)b.entryBurnActive=true;
      if(b.entryBurnActive&&((b.vy>=-230&&b.altitude<=16000)||b.altitude<=10000||b.fuel<=p.fuel1*.04)){b.entryBurnActive=false;b.entryBurnDone=true;}
      if(b.entryBurnActive){
        b.phase='ENTRY_BURN';const ay=Math.max(mass*g*.45,mass*(g+(-240-b.vy)*.48)),hMag=Math.hypot(mass*ax,mass*az),hCap=Math.max(mass*g*.5,ay*.95),hS=hMag>hCap?hCap/hMag:1;
        command=[mass*ax*hS,ay,mass*az*hS];
      }else{
        b.phase=b.altitude<55000&&b.vy<0?'AERO_DECEL':'BOOSTBACK_BURN';command=[0,0,0];
      }
    }
    const previous=b.altitude,force=Math.hypot(...command)>1?this.burn(b,command,p.thrust1,ISP[this.config.fuels[0]][0],dt):(b.thrust=0,b.throttle=0,b.engineStatus='COAST',[0,0,0]);
    this.integrate(b,force,mass,dt,true);
    if(b.altitude<=0&&previous>0){const hit=contactResult({vy:b.vy,vx:b.vx,vz:b.vz,x:b.downrange,z:b.crossrange,legs:b.legsDeployed},this.ship);b.touchdownVelocity=hit.speed;b.landingError=hit.error;
      if(!hit.success)return this.fail(!b.legsDeployed?'failure.legs':hit.error>this.ship.radius?'failure.target':'failure.impact');
      b.altitude=0;b.vx=b.vy=b.vz=b.velocity=0;b.position={x:b.downrange,y:0,z:b.crossrange};b.velocity3D={x:0,y:0,z:0};b.pitch=90;b.hasLanded=true;b.phase='TOUCHDOWN';b.engineStatus='LANDED';b.thrust=b.throttle=0;this.logEvent('mission.touchdown',{speed:hit.speed});}
  }
  upperFlight(dt,p){
    const b=this.s2;if(this.upperStage===2&&this.upperFuel2<=1e-6){this.upperStage=3;b.dryMass-=p.dry2;this.logEvent('mission.stage3');}
    const stage=this.upperStage,key=stage===2?3:5,maxThrust=stage===2?p.thrust2:p.thrust3,mass=b.dryMass+b.fuel;Object.assign(b,orbitalElements(b.altitude,b.vy,Math.hypot(b.vx,b.vz)));
    if(b.periapsis>=160&&b.apoapsis<=500){b.inOrbit=true;b.phase='ORBIT_ACHIEVED';b.thrust=b.throttle=0;this.logEvent('mission.orbit');return;}
    const g=this.getGravity(b.altitude),centrifugal=(b.vx*b.vx+b.vz*b.vz)/(R+b.altitude),desiredVy=clamp((200000-b.altitude)*.015,-200,900),available=maxThrust/mass,ay=clamp(g-centrifugal+(desiredVy-b.vy)*.08,-available,available),ax=Math.sqrt(Math.max(0,available*available-ay*ay));
    const before=b.fuel,cap=stage===2?this.upperFuel2:this.upperFuel3,limit=Math.min(maxThrust,cap*ISP[this.config.fuels[key]][1]*G0/dt),force=this.burn(b,[mass*ax,mass*ay,-b.vz*mass*.05],limit,ISP[this.config.fuels[key]][1],dt),used=before-b.fuel;
    if(stage===2)this.upperFuel2=Math.max(0,this.upperFuel2-used);else this.upperFuel3=Math.max(0,this.upperFuel3-used);b.phase=stage===2?'STAGE2_ACCEL':'STAGE3_ACCEL';this.integrate(b,force,mass,dt);
    if(b.fuel<=0&&!b.inOrbit||b.altitude<0)this.fail('failure.orbit');
  }
  snapshot(){const body=b=>({position:{x:b.downrange,y:b.altitude,z:b.crossrange},velocity:{x:b.vx,y:b.vy,z:b.vz},fuelKg:b.fuel,thrustN:b.thrust,wallK:b.wallK,phase:b.phase});return {version:1,timeS:this.time,stage1:body(this.s1),upper:body(this.s2),dynamicPressurePa:this.telemetry.dynamicPressureQ,maxQPa:this.telemetry.maxQValue,result:this.result};}
}
