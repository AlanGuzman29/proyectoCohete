export const G0=9.80665, R=6371000, MU=3.986004418e14;
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
export function deltaV(isp,wet,dry) {
  if (!(isp>0 && wet>dry && dry>0)) throw new RangeError('Isp > 0; m0 > mf > 0');
  return isp*G0*Math.log(wet/dry);
}
export function twr(thrust,mass) {
  if (!(mass>0 && thrust>=0)) throw new RangeError('Masa positiva');
  return thrust/(mass*G0);
}
export function nozzleModel({expansion=20,chamberK=3400,pressurePa=7e6,cooling=.8}={}) {
  const g=1.22,area=m=>1/m*(2/(g+1)*(1+(g-1)/2*m*m))**((g+1)/(2*(g-1)));
  let lo=1,hi=12;
  for(let i=0;i<50;i++){const mid=(lo+hi)/2;if(area(mid)<expansion)lo=mid;else hi=mid;}
  const mach=(lo+hi)/2,exitK=chamberK/(1+(g-1)/2*mach*mach);
  return {mach,exitK,exitPressurePa:pressurePa*(exitK/chamberK)**(g/(g-1)),wallTargetK:290+(chamberK-290)*(.06+.26*(1-clamp(cooling,0,1)))};
}
export function orbitalElements(alt,vy,vt) {
  const r=R+alt,E=(vy*vy+vt*vt)/2-MU/r,h=r*vt;
  if(E>=0)return {apoapsis:Infinity,periapsis:-R/1000,orbitalPeriod:0};
  const a=-MU/(2*E),e=Math.sqrt(Math.max(0,1+2*E*h*h/MU**2));
  return {apoapsis:(a*(1+e)-R)/1000,periapsis:(a*(1-e)-R)/1000,orbitalPeriod:2*Math.PI*Math.sqrt(a**3/MU)/60};
}
export function contactResult({vy,vx,vz,x,z,legs},ship,tolerance=.15){
  const speed=Math.hypot(vx,vy,vz),error=Math.hypot(x-ship.x,z-ship.z);
  return {success:legs&&speed<=tolerance&&error<=ship.radius,speed,error};
}
