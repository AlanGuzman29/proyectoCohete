import {t,translatedText} from './i18n.js';
export class TelemetryHUD {
 update(p){
  const text=(id,v)=>{const el=document.getElementById(id);if(el)el.textContent=v;};
  const a=p.s1,b=p.s2;
  text('hud-mission-time',`T+${p.time.toFixed(1)} s`);text('hud-phase-badge',t(a.phase));
  text('hud-mini-alt',`${(Math.max(a.altitude,b.altitude)/1000).toFixed(2)} km`);text('hud-mini-vel',`${Math.max(a.velocity,b.velocity).toFixed(1)} m/s`);text('hud-mini-g',`${a.gForce.toFixed(2)} G`);
  for(const [n,body] of [[1,a],[2,b]]){
   const pct=body.fuel/body.fuelCapacity*100;const bar=document.getElementById(`hud-mini-fuel-s${n}`);if(bar)bar.style.width=`${pct}%`;text(`hud-mini-fuel-text-s${n}`,`${pct.toFixed(1)}%`);
  }
  text('det-s1-alt',`${a.altitude.toFixed(1)} m`);text('det-s1-vel',`${a.velocity.toFixed(2)} m/s`);text('det-s2-alt',`${b.altitude.toFixed(1)} m`);text('det-s2-vel',`${b.velocity.toFixed(2)} m/s`);
  text('det-s2-apo',`${b.apoapsis.toFixed(1)} km`);text('det-s2-peri',`${b.periapsis.toFixed(1)} km`);text('det-dynamic-q',`${(p.telemetry.dynamicPressureQ/1000).toFixed(2)} kPa`);text('det-max-q',`${(p.telemetry.maxQValue/1000).toFixed(2)} kPa`);
  text('det-wall',`${a.wallK.toFixed(0)} K`);text('det-coolant',`${a.coolantK.toFixed(0)} K`);text('det-load',`${(p.telemetry.structuralLoadN/1000).toFixed(1)} kN`);text('det-vibration',p.telemetry.vibration.toFixed(2));
  text('det-position',`X ${a.downrange.toFixed(0)} · Y ${a.altitude.toFixed(1)} · Z ${a.crossrange.toFixed(0)} m`);text('det-velocity',`X ${a.vx.toFixed(1)} · Y ${a.vy.toFixed(2)} · Z ${a.vz.toFixed(1)} m/s`);
  text('det-event-feed',p.telemetry.events.slice(0,4).map(e=>`${e.time} ${t(e.key)}`).join('\n'));
 }
}
