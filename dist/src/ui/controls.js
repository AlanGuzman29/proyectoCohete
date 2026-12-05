import {t} from './i18n.js';
export class SimulationControls {
 constructor(physics,scene,charts,openLog,openWorkshop,callbacks={},sandbox=null) {
  this.physics=physics;this.sceneManager=scene;this.charts=charts;this.callbacks=callbacks;this.sandbox=sandbox;
  const bind=(id,fn)=>document.getElementById(id)?.addEventListener('click',fn);
  bind('btn-play',()=>{callbacks.start?.();this.updatePlayState(physics.isRunning);});
  bind('btn-pause',()=>{physics.isRunning=false;this.updatePlayState(false);});
  bind('btn-reset',()=>{physics.reset();charts.clear();this.updatePlayState(false);});
  bind('btn-speed',()=>{const speeds=[1,2,5,20],index=speeds.indexOf(physics.timeScale);physics.timeScale=speeds[(index+1)%speeds.length];document.getElementById('speed-label').textContent=`${physics.timeScale}x`;});
  bind('btn-separate',()=>{if(!physics.triggerStageSeparation())callbacks.blocked?.(['mission.separation']);});
  bind('btn-bitacora',openLog);
  for(const [id,mode] of [['cam-full','FULL'],['cam-engines','STAGE1'],['cam-capsule','STAGE2'],['cam-tower','PAD'],['cam-ship','SHIP'],['cam-moon','MOON']])bind(id,()=>{
   document.querySelectorAll('.camera-nav .btn-cam').forEach(b=>b.classList.toggle('active',b.id===id));
   if(this.sandbox?.active){this.sandbox.setCameraMode(mode);}else{scene.setCameraFocus(mode);}
  });
  for(const type of ['ALL','ALTITUDE','VELOCITY','ACCEL','FUEL'])bind(`chart-${type}`,()=>charts.setActiveChart(type));
  window.addEventListener('keydown',e=>{
   if(e.target.closest('input,textarea,select,button,[contenteditable=true]')||document.querySelector('dialog[open]'))return;
   if(this.sandbox?.active){
    const sId=e.code==='Space'?(this.sandbox.physics.isRunning?'sb-btn-pause':'sb-btn-play'):e.code==='KeyR'?'sb-btn-stop':e.code==='KeyS'?'sb-btn-stage':null;
    if(sId){e.preventDefault();document.getElementById(sId)?.click();}
    return;
   }
   const id=e.code==='Space'?(physics.isRunning?'btn-pause':'btn-play'):e.code==='KeyR'?'btn-reset':e.code==='KeyS'?'btn-separate':null;
   if(id){e.preventDefault();document.getElementById(id)?.click();}
  });
 }
 updatePlayState(playing){document.getElementById('btn-play')?.classList.toggle('running',playing);document.getElementById('btn-pause')?.setAttribute('aria-pressed',String(!playing));}
}
