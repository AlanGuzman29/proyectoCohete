import {Scene3DManager} from './rendering/scene3D.js';
import {LaunchTowerManager} from './rendering/launchTower.js';
import {SaturnRocketModel} from './rendering/saturnModel.js';
import {Rocket3DModelManager} from './rendering/rocketModel.js';
import {RocketPhysicsEngine} from './simulation/rocketPhysics.js';
import {DragAssemblyController} from './interaction/dragAssembly.js';
import {PartsMenu} from './ui/partsMenu.js';
import {ModularWorkshop} from './ui/modularWorkshop.js';
import {SimulationControls} from './ui/controls.js';
import {TelemetryHUD} from './ui/telemetryHUD.js';
import {TelemetryChartRenderer} from './ui/telemetryCharts.js';
import {BitacoraModal} from './ui/bitacoraModal.js';
import {LearningProgress} from './learning/progress.js';
import {LearningUI,h} from './learning/learningUI.js';
import {initI18n,t,setLanguage,language} from './ui/i18n.js';
import {compatibilityIssues} from './simulation/assemblyCatalog.js';
import {SandboxController} from './sandbox/sandboxController.js';

const $=id=>document.getElementById(id);
const progress=(value)=>{$('loading-progress').value=value;$('loading-percent').textContent=`${Math.round(value)}%`;};
async function json(path){const response=await fetch(path);if(!response.ok)throw Error(path);return response.json();}
function download(name,value){const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));const link=h('a',{href:url,download:name});link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

export class RocketAssemblyApp {
  async init(){
    window.__coheteAppInitStarted=true;progress(5);
    await initI18n();progress(20);
    const [lessons,rubrics,objectives,tasks]=await Promise.all(['lecciones','rubrics','objectives','tasks'].map(name=>json(`./data/${name}.json`)));
    this.tasks=tasks;this.objectives=objectives;this.progress=new LearningProgress(localStorage,lessons,rubrics);
    this.sceneManager=new Scene3DManager($('renderCanvas'));
    await new Promise((resolve,reject)=>{const start=performance.now();const timer=setInterval(()=>{if(this.sceneManager.isBabylonReady){clearInterval(timer);resolve();}else if(performance.now()-start>12000){clearInterval(timer);reject(Error('WebGL initialization'));}},50);});
    progress(35);const scene=this.sceneManager.scene;

    this.fitViewport=()=>{if(this.appMode==='sandbox'){this.sceneManager.camera.viewport=new BABYLON.Viewport(0,0,1,1);return;}
      const w=window.innerWidth,h=window.innerHeight,mobile=w<=760;
      const left=mobile?0:w<=1100?290:350,right=mobile?0:w<=1100?260:320;
      const bottom=mobile?195:180,top=mobile?228:112;
      this.sceneManager.camera.viewport=new BABYLON.Viewport(left/w,bottom/h,Math.max(1,w-left-right)/w,Math.max(150,h-top-bottom)/h);
    };
    this.fitViewport();window.addEventListener('resize',this.fitViewport);

    this.tower=new LaunchTowerManager(scene);
    this.sceneManager.towerRef=this.tower;
    this.saturn=new SaturnRocketModel(scene);
    this.controller=new DragAssemblyController(scene,this.saturn,this.tower,(count,total)=>$('assembly-progress-bar').style.width=`${count/total*100}%`);
    this.partsMenu=new PartsMenu(this.controller);this.workshop=new ModularWorkshop(this.controller,this.partsMenu);
    try{const saved=this.progress.state.settings.config;if(saved&&saved.variants?.length===9&&saved.variants.every(f=>['A','B','C'].includes(f))){compatibilityIssues(saved);this.workshop.config=structuredClone(saved);}}catch{}
    this.physics=new RocketPhysicsEngine(this.workshop.config);this.installCount=this.progress.state.settings.installCount||0;
    this.workshop.fuelSelects.forEach((select,i)=>select.value=this.workshop.config.fuels[[0,3,5][i]]);
    this.saturn.parts.forEach((part,i)=>this.saturn.applyVariant(i,this.variant(i)));

    this.flightModel=new Rocket3DModelManager(scene,this.sceneManager);await this.flightModel.load(value=>progress(35+value*45));
    if(this.progress.state.settings.color)this.previewArt(this.progress.state.settings.color,this.progress.state.settings.plume||1);

    this.charts=new TelemetryChartRenderer($('telemetry-chart'));this.hud=new TelemetryHUD();this.log=new BitacoraModal();
    try{this.demoMode=localStorage.getItem('cohete_demo_mode')==='1';}catch{this.demoMode=false;}
    this.learning=new LearningUI(this,this.progress);
    if($('btn-demo-mode')){$('btn-demo-mode').onclick=()=>this.setDemoMode(!this.demoMode);}
    if($('btn-demo-unlock')){$('btn-demo-unlock').onclick=()=>{this.setDemoMode(true);};}
    this.syncDemoUI();

    const install=this.workshop.install.bind(this.workshop);
    this.workshop.install=variant=>{if(this.controller.educationLocked||this.controller.isLaunching)return;install(variant);this.installCount++;this.saveConfiguration();};
    const onParts=this.controller.onPartsChanged;
    this.controller.onPartsChanged=()=>{onParts();if(this.physics&&!this.physics.started&&JSON.stringify(this.physics.config)!==JSON.stringify(this.workshop.config))this.physics.setConfig(this.workshop.config);};
    this.workshop.fuelSelects.forEach(select=>select.addEventListener('change',()=>this.saveConfiguration()));
    this.physics.launchGuard=()=>this.guard();this.physics.onBlocked=errors=>this.blocked(errors);
    this.physics.onComplete=result=>this.completeMission(result);this.physics.onReset=()=>this.resetView();
    this.controller.onLaunch=()=>this.startFlight();
    this.controller.getLaunchIssues=()=>[...compatibilityIssues(this.workshop.config).map(i=>i.message),...this.guard()];

    this.appMode='guided';this.sandbox=new SandboxController(this);
    this.controls=new SimulationControls(this.physics,this.sceneManager,this.charts,()=>this.showLog(),()=>{}, {start:()=>this.startFlight(),blocked:()=>this.blocked(['mission.separation'])},this.sandbox);
    $('btn-reset-result')?.addEventListener('click',()=>this.physics.reset());
    $('export-evidence').onclick=()=>download('evidencia-steam.json',{...this.progress.state,assessment:this.progress.score(),objectives:this.objectives,configuration:this.workshop.config});
    $('export-telemetry').onclick=()=>download('telemetria.json',{schema:'data/telemetry.schema.json',samples:this.samples||[this.physics.snapshot()]});
    $('language-select').value=language();$('language-select').onchange=event=>setLanguage(event.target.value);
    document.querySelectorAll('[data-mobile-view]').forEach(button=>button.onclick=()=>{
      document.body.dataset.mobileView=button.dataset.mobileView;
      document.querySelectorAll('[data-mobile-view]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    });
    document.addEventListener('languagechange',()=>{if(this.physics.result)this.renderResult(this.physics.result);this.hud.update(this.physics);});

    this.samples=[];this.lastSample=-1;
    scene.onBeforeRenderObservable.add(()=>this.frame());
    this.resetView();this.controller.updateProgress();this.hud.update(this.physics);this.charts.render();
    progress(100);$('loading-screen').hidden=true;this.ready=true;this.sandbox.ui.openModeSelector();
    if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').then(reg=>reg?.update?.()).catch(error=>console.warn('Service worker:',error.message));
  }
  variant(i){const f=this.workshop.config.variants[i];return {family:f,scale:{A:1,B:.84,C:1.18}[f],color:{A:'#e5edf4',B:'#55c9e8',C:'#f4b45e'}[f],engines:[0,3].includes(i)?{A:5,B:3,C:4}[f]:null};}
  saveConfiguration(){this.progress.state.settings.config=structuredClone(this.workshop.config);this.progress.state.settings.installCount=this.installCount;this.progress.save();if(!this.physics.started)this.physics.setConfig(this.workshop.config);}
  setDemoMode(enabled){this.demoMode=Boolean(enabled);try{localStorage.setItem('cohete_demo_mode',this.demoMode?'1':'0');}catch{}this.syncDemoUI();this.learning?.refreshNavigation();$('app-message').textContent='';if(this.demoMode&&this.learning?.panel?.open)this.learning.panel.close();}
  syncDemoUI(){const btn=$('btn-demo-mode');if(!btn)return;btn.setAttribute('aria-pressed',String(this.demoMode));btn.textContent=this.demoMode?'Modo exposición: ON':'Modo exposición';}
  guard(){
    const errors=[];
    if(!this.demoMode&&this.progress.state.completed.length<5)errors.push('mission.blocked');
    if(this.saturn.getAssembledCount()!==9)errors.push('engineering.invalid');
    return errors;
  }
  blocked(errors){$('app-message').textContent=errors.map(t).join(' ');}
  startFlight(){
    if(!this.physics.started)this.physics.setConfig(this.workshop.config);
    if(!this.physics.start())return false;
    if(!this.controller.isLaunching){
      this.controller.isLaunching=true;this.flightModel.configure(this.workshop.config,this.saturn);if(!this.flightModel.modularMode){this.saturn.rocketRoot.setEnabled(false);this.flightModel.setFinish(this.progress.state.settings.color||'#eef3f8',this.progress.state.settings.plume||1);}this.tower.retractSwingArms();this.sceneManager.viewFocus='FULL';this.sceneManager.camera.radius=96;
      ['exploded-slider','btn-disassemble-manual','btn-assemble-all'].forEach(id=>$(id).disabled=true);this.controller.updateProgress();
    }
    this.controls?.updatePlayState(true);$('app-message').textContent='';return true;
  }
  resetView(){
    if(!this.flightModel)return;this.flightModel.resetPositions();this.saturn.rocketRoot.setEnabled(true);this.saturn.rocketRoot.position.set(0,0,0);this.controller.isLaunching=false;this.tower.resetSwingArms();this.sceneManager.updateAtmosphere?.(0);
    this.sceneManager.viewFocus='FULL';this.sceneManager.camera.setTarget(new BABYLON.Vector3(0,38,0));this.sceneManager.camera.radius=125;
    this.sceneManager.camera.alpha=Math.PI/2.25;this.sceneManager.camera.beta=Math.PI/2.55;
    ['exploded-slider','btn-disassemble-manual','btn-assemble-all'].forEach(id=>$(id).disabled=false);$('speed-label').textContent='1x';$('mission-result').hidden=true;
    this.samples=[];this.lastSample=-1;this.charts?.clear();this.controller.updateProgress();this.hud?.update(this.physics);
  }
  frame(){
    const dt=Math.min(this.sceneManager.engine.getDeltaTime()/1000,.25);if(this.appMode==='sandbox'){this.sandbox.frame(dt);return;}this.physics.step(dt);this.flightModel.update(this.physics);this.controls.updatePlayState(this.physics.isRunning);this.hud.update(this.physics);
    if(this.physics.started&&this.physics.time-this.lastSample>=.5){
      const a=this.physics.s1,b=this.physics.s2;this.charts.addPoint({t:this.physics.time,alt1:a.altitude,alt2:b.altitude,v1:a.velocity,v2:b.velocity,a1:a.acceleration,a2:b.acceleration,f1:a.fuel/a.fuelCapacity*100,f2:b.fuel/b.fuelCapacity*100});
      this.samples.push(this.physics.snapshot());if(this.samples.length>4000)this.samples.shift();this.lastSample=this.physics.time;
    }this.charts.render();
  }
  completeMission(result){this.progress.state.mission={...result,configuration:structuredClone(this.workshop.config)};this.progress.save();this.renderResult(result);}
  previewArt(color,intensity){
    this.flightModel.setFinish(color,intensity);
    const col=BABYLON.Color3.FromHexString(color);
    if(this.saturn.matWhite)this.saturn.matWhite.diffuseColor=col;
    if(this.saturn.matStage1)this.saturn.matStage1.diffuseColor=col;
    Object.values(this.saturn.variantMaterials||{}).forEach(m=>{if(m.diffuseColor)m.diffuseColor=col;});
  }
  renderResult(result){
    const box=$('mission-result');box.hidden=false;box.classList.toggle('failure',!result.success);
    $('result-title').textContent=t(result.success?'mission.successTitle':'mission.failureTitle');
    $('result-description').textContent=`${t(result.reason)} · T+${result.time.toFixed(1)} s${this.physics.s1.touchdownVelocity?` · ${this.physics.s1.touchdownVelocity.toFixed(3)} m/s`:''}`;
  }
  showLog(){
    $('mission-log').replaceChildren(...this.physics.telemetry.events.map(e=>h('p',{},`${e.time} ${t(e.key)}`)));
    $('assessment-table').replaceChildren(...this.progress.score().map(c=>h('tr',{},h('td',{},c.objective),h('td',{},c.phase),h('td',{},`${c.score.toFixed(0)}/${c.max}`))));
    $('tasks-table').replaceChildren(...this.tasks.tasks.map(task=>h('tr',{},h('td',{},task.priority),h('td',{},task.task,h('small',{},task.acceptance)),h('td',{},task.owner),h('td',{},task.status))));this.log.show();
  }
}
const app=new RocketAssemblyApp();window.app=app;
app.init().catch(error=>{console.error(error);$('loading-error').hidden=false;const msg=t('load.error');$('loading-error').textContent=`${msg==='load.error'?'No se pudieron cargar los datos del laboratorio':msg} (${error.message})`;});
