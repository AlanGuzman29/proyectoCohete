import {PHASES} from './progress.js';
import {deltaV,twr,nozzleModel} from '../simulation/flightMath.js';
import {RocketPhysicsEngine,DEFAULT_PROGRAM,validateProgram} from '../simulation/rocketPhysics.js';
import {compatibilityIssues} from '../simulation/assemblyCatalog.js';
import {t,language} from '../ui/i18n.js';

export function h(tag,props={},...children){
  const node=document.createElement(tag);
  for(const [key,value] of Object.entries(props)){
    if(key.startsWith('on'))node.addEventListener(key.slice(2).toLowerCase(),value);
    else if(key==='class')node.className=value;
    else if(key.startsWith('aria-')||key==='for')node.setAttribute(key,value);
    else node[key]=value;
  }
  children.flat().forEach(c=>{if(c!==null&&c!==undefined)node.append(c instanceof Node?c:document.createTextNode(String(c)));});return node;
}
const button=(label,action)=>h('button',{type:'button',onclick:action},t(label));

export class LearningUI {
  constructor(app,progress){
    this.app=app;this.progress=progress;this.current=PHASES[Math.min(4,progress.state.completed.length)];
    this.panel=document.getElementById('learning-panel');this.body=document.getElementById('learning-body');
    this.status=document.getElementById('learning-status');this.experiments=[];
    this.program=structuredClone(progress.state.settings.program||DEFAULT_PROGRAM);
    if(!validateProgram(this.program))this.program=structuredClone(DEFAULT_PROGRAM);
    app.physics.setProgram(this.program);
    if(progress.state.settings.lab)app.physics.configureLab(progress.state.settings.lab);
    document.getElementById('btn-learning').onclick=()=>this.open();
    document.getElementById('btn-close-learning').onclick=()=>this.panel.close();
    document.addEventListener('languagechange',()=>this.render());
    this.render();
  }
  open(){this.render();if(!this.panel.open)this.panel.showModal();}
  message(key){this.status.textContent=t(key);}
  refreshNavigation(){
    const nav=document.getElementById('steam-nav');nav.replaceChildren();
    PHASES.forEach(phase=>{
      const done=this.progress.state.completed.includes(phase);
      const unlocked=this.app.demoMode||this.progress.unlocked(phase);
      const b=button(`${phase}`,()=>{this.current=phase;this.open();});b.disabled=!unlocked;
      b.setAttribute('aria-label',`${phase}: ${t(`phase.${phase}`)} ${done?'✓':unlocked?'':'🔒'}`);
      b.textContent=`${phase} ${done?'✓':unlocked?'':'🔒'}`;
      b.classList.toggle('done',done);
      b.classList.toggle('active',this.current===phase);
      nav.append(b);
    });
    document.getElementById('progress-label').textContent=`${this.progress.state.completed.length}/5`;
    const allowed=this.app.demoMode||this.progress.unlocked('E');
    const panel=document.querySelector('.parts-panel');
    if(panel)panel.inert=!allowed;
    const lock=document.getElementById('assembly-lock');
    if(lock){lock.hidden=allowed;lock.textContent=t('learning.assemblyLock');}
    if(this.app.appMode!=='sandbox'){
      this.app.controller.educationLocked=!allowed;
    }
    this.app.controller.updateProgress();
  }
  render(){
    this.refreshNavigation();this.body.replaceChildren();
    document.getElementById('learning-title').textContent=`${this.current} · ${t(`phase.${this.current}`)}`;
    this.status.textContent='';
    this.body.append(h('p',{class:'phase-goal'},t(`goal.${this.current}`)));
    this[`render${this.current}`]();
    if(this.current==='S')this.body.append(button('learning.complete',()=>this.advance()));
    if(this.current==='E')this.body.append(button('engineering.verify',()=>{if(this.verifyEngineering())this.advance();}));
    const theory=h('details',{class:'phase-details'},h('summary',{},t('learning.theory')));
    this.progress.lessons.modules.filter(lesson=>lesson.phase===this.current).forEach(lesson=>this.renderLesson(lesson,theory));
    this.body.append(theory);
  }
  advance(){
    if(!this.progress.complete(this.current)){
      this.message('learning.missing');
      return;
    }
    const next=PHASES.indexOf(this.current)+1;
    if(next===PHASES.length){
      this.refreshNavigation();
      this.panel.close();
      document.getElementById('btn-launch-rocket').focus();
      return;
    }
    this.current=PHASES[next];
    this.render();
    this.panel.scrollTop=0;
    document.getElementById('learning-title').focus();
    this.message('learning.saved');
  }
  renderLesson(lesson,container){
    const languageKey=language(),section=h('section',{class:'lesson'});
    section.append(h('h3',{},lesson.title[languageKey]),h('p',{},lesson.content[languageKey]));
    const form=h('form',{});
    lesson.questions.forEach((question,index)=>{
      const group=h('fieldset',{},h('legend',{},question.prompt[languageKey]));
      question.options[languageKey].forEach((option,i)=>group.append(h('label',{class:'quiz-option'},h('input',{type:'radio',name:`${lesson.id}-${index}`,value:i,required:true}),option)));
      form.append(group);
    });
    const result=h('p',{'aria-live':'polite'},this.progress.state.quizzes[lesson.id]?t('quiz.passed'):'');
    form.append(h('button',{type:'submit'},t('quiz.check')),result);
    form.addEventListener('submit',event=>{
      event.preventDefault();const answers=lesson.questions.map((q,i)=>Number(new FormData(form).get(`${lesson.id}-${i}`)));
      result.textContent=t(this.progress.submitQuiz(lesson.id,answers)?'quiz.passed':'quiz.retry');
    });section.append(form);container.append(section);
  }
  renderM(){
    const e=this.app.physics.estimates();
    this.body.append(h('p',{},t('math.data').replace('{m0}',e.wetMass).replace('{mf}',e.dryMass).replace('{isp}',e.isp).replace('{thrust}',e.thrust)));
    this.body.append(h('p',{},'Δv = Isp × 9.80665 × ln(m₀/mf)',h('br'),'TWR = F ÷ (m₀ × 9.80665)'));
    const saved=this.progress.state.evidence.M;
    const dv=h('input',{type:'number',min:0,step:'any',required:true,value:saved?.deltaV??'','aria-label':'Δv (m/s)'});
    const ratio=h('input',{type:'number',min:0,step:'any',required:true,value:saved?.twr??'','aria-label':'TWR'});
    const form=h('form',{class:'math-form'},h('label',{},'Δv (m/s)',dv),h('label',{},'TWR',ratio),h('button',{type:'submit'},t('math.check')));
    form.addEventListener('submit',event=>{
      event.preventDefault();
      const ok=[Number(dv.value)/deltaV(e.isp,e.wetMass,e.dryMass),Number(ratio.value)/twr(e.thrust,e.wetMass)].every(v=>Math.abs(v-1)<=.02);
      if(!ok){this.message('math.retry');return;}
      this.progress.evidence('M',{deltaV:Number(dv.value),twr:Number(ratio.value),parameters:e});
      this.advance();
    });
    this.body.append(form);
  }
  renderS(){
    const fields={};
    const advanced=h('details',{class:'phase-details'},h('summary',{},t('lab.more')));
    for(const [key,min,max,step] of [['expansion',5,80,1],['chamberK',2500,4000,50],['cooling',0,1,.05],['finAngle',0,25,1]]){
      const input=h('input',{type:'range',min,max,step,value:this.app.physics.lab[key],'aria-label':t(`lab.${key}`)}),value=h('output',{},input.value);
      input.addEventListener('input',()=>{value.textContent=input.value;});fields[key]=input;
      const label=h('label',{},t(`lab.${key}`),input,value);
      (key==='expansion'||key==='cooling'?this.body:advanced).append(label);
    }
    const results=h('div',{class:'lab-results','aria-live':'polite'});
    this.body.append(button('lab.experiment',()=>{
      const params=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,Number(v.value)])),n=nozzleModel(params);
      this.app.physics.configureLab(params);this.progress.state.settings.lab=params;this.progress.save();
      const signature=JSON.stringify(params);if(!this.experiments.includes(signature))this.experiments.push(signature);
      const cryoK={KEROLOX:290,METLOX:111,HYDROLOX:20}[this.app.workshop.config.fuels[0]]||290;
      const coolantK=cryoK+params.cooling*Math.max(0,n.wallTargetK-cryoK)*0.08;
      results.append(h('p',{},`${this.experiments.length}: Me=${n.mach.toFixed(2)}; Te=${n.exitK.toFixed(0)} K; pe=${(n.exitPressurePa/1000).toFixed(1)} kPa; ${t('lab.wall')}=${n.wallTargetK.toFixed(0)} K; ${t('Refrigerante')}=${coolantK.toFixed(0)} K`));
      if(this.experiments.length>=2)this.progress.evidence('S',{experiments:this.experiments});
      this.message(this.experiments.length>=2?'lab.done':'lab.compare');
    }),results);
    const rho=h('input',{type:'number',value:1.225,min:0,step:.1,'aria-label':'ρ (kg/m³)'}),speed=h('input',{type:'number',value:200,min:0,step:10,'aria-label':'v (m/s)'}),q=h('output',{});
    advanced.append(h('p',{},t('lab.qExplanation')),h('label',{},'ρ (kg/m³)',rho),h('label',{},'v (m/s)',speed),button('lab.pressure',()=>{q.textContent=`Q = ${(0.5*Number(rho.value)*Number(speed.value)**2/1000).toFixed(2)} kPa`;}),q);
    this.body.append(advanced);
  }
  renderE(){
    this.body.append(button('engineering.open',()=>{this.panel.close();this.app.partsMenu.open?.();document.querySelector('.parts-panel button').focus();}));
  }
  verifyEngineering(){
    const ok=this.app.saturn.getAssembledCount()===9&&!compatibilityIssues(this.app.workshop.config).length&&this.app.installCount>0;
    if(ok)this.progress.evidence('E',{config:structuredClone(this.app.workshop.config),installCount:this.app.installCount});
    this.message(ok?'engineering.valid':'engineering.invalid');return ok;
  }
  renderT(){
    const palette=h('div',{class:'block-palette'}),workspace=h('div',{class:'block-workspace','aria-label':t('blocks.workspace')});
    for(const action of ['guide','brake','legs','throttle']){
      const b=button(`blocks.${action}`,()=>{if(this.program.length<12){this.program.push({condition:'always',threshold:0,action,value:action==='legs'?1:.65});draw();}});b.draggable=true;
      b.addEventListener('dragstart',e=>e.dataTransfer.setData('application/x-steam-block',action));palette.append(b);
    }
    workspace.addEventListener('dragover',e=>e.preventDefault());workspace.addEventListener('drop',e=>{
      e.preventDefault();const action=e.dataTransfer.getData('application/x-steam-block');if(['guide','brake','legs','throttle'].includes(action)&&this.program.length<12){this.program.push({condition:'always',threshold:0,action,value:.8});draw();}
    });
    const draw=()=>{
      workspace.replaceChildren();this.program.forEach((block,index)=>{
        const condition=h('select',{'aria-label':t('blocks.condition')}),action=h('select',{'aria-label':t('blocks.action')});
        for(const value of ['always','altitudeBelow','speedAbove'])condition.append(h('option',{value,selected:value===block.condition},t(`blocks.${value}`)));
        for(const value of ['guide','brake','legs','throttle'])action.append(h('option',{value,selected:value===block.action},t(`blocks.${value}`)));
        const threshold=h('input',{type:'number',min:0,max:200000,value:block.threshold,'aria-label':t('blocks.threshold')}),value=h('input',{type:'number',min:0,max:1,step:.05,value:block.value,'aria-label':t('blocks.value')});
        const update=()=>{Object.assign(block,{condition:condition.value,action:action.value,threshold:Number(threshold.value),value:Number(value.value)});delete this.progress.state.evidence.T;this.progress.save();};
        [condition,action,threshold,value].forEach(el=>el.addEventListener('change',update));
        workspace.append(h('div',{class:'program-block'},`${index+1}.`,condition,threshold,action,value,button('↑',()=>{if(index>0){[this.program[index-1],this.program[index]]=[block,this.program[index-1]];draw();}}),button('↓',()=>{if(index<this.program.length-1){[this.program[index+1],this.program[index]]=[block,this.program[index+1]];draw();}}),button('blocks.remove',()=>{this.program.splice(index,1);draw();})));
      });
    };draw();
    const trialLog=h('p',{class:'lab-results','aria-live':'polite'});
    const editor=h('details',{class:'phase-details',open:true},h('summary',{},t('blocks.edit')),h('p',{},t('blocks.units')),palette,workspace);
    this.body.append(editor,trialLog,button('blocks.test',()=>{
      if(!validateProgram(this.program)){this.message('blocks.invalid');return;}
      const trial=new RocketPhysicsEngine(this.app.workshop.config);trial.setProgram(this.program);trial.started=true;trial.isRunning=true;trial.isSeparated=true;
      Object.assign(trial.s1,{altitude:500,downrange:trial.ship.x+20,crossrange:trial.ship.z+10,vy:-30,fuel:20000});trial.s2.inOrbit=true;
      for(let i=0;i<30000&&!trial.result;i++)trial.step(.02);
      this.app.physics.setProgram(this.program);this.progress.state.settings.program=structuredClone(this.program);
      if(trial.s1.hasLanded){
        trialLog.textContent=`Touchdown: ${trial.s1.touchdownVelocity.toFixed(3)} m/s · Error: ${trial.s1.landingError.toFixed(1)} m`;
        this.progress.evidence('T',{program:this.program,speed:trial.s1.touchdownVelocity});
        this.advance();
        this.message('blocks.passed');
        return;
      }
      trialLog.textContent=t(trial.failureReason||'blocks.failed');
      this.progress.evidence('T',false);
      this.message('blocks.failed');
      this.refreshNavigation();
    }));
  }
  renderA(){
    this.color=h('input',{type:'color',value:this.progress.state.settings.color||'#eef3f8','aria-label':t('art.color')});
    this.plume=h('input',{type:'range',min:.3,max:1.5,step:.1,value:this.progress.state.settings.plume||1,'aria-label':t('art.plume')});
    this.justification=h('textarea',{rows:3,maxLength:500,value:this.progress.state.settings.justification||'','aria-label':t('art.explain')});
    const swatches=h('div',{class:'art-swatches'});
    for(const [hex,name] of [['#eef3f8','Saturn Blanco'],['#1e293b','Acero Nocturno'],['#f97316','Artemis Naranja'],['#38bdf8','Cobalto Orbital']]){
      swatches.append(h('button',{type:'button',class:'art-swatch',style:`border-left: 8px solid ${hex}`,onclick:()=>{this.color.value=hex;this.app.previewArt(hex,Number(this.plume.value));}},name));
    }
    this.color.addEventListener('input',()=>this.app.previewArt(this.color.value,Number(this.plume.value)));
    this.plume.addEventListener('input',()=>this.app.previewArt(this.color.value,Number(this.plume.value)));
    this.body.append(swatches,h('label',{},t('art.color'),this.color),h('label',{},t('art.plume'),this.plume),h('label',{},t('art.explain'),this.justification),button('art.apply',()=>{if(this.applyArt())this.advance();}));
  }
  applyArt(){
    if(!this.color)return false;const ok=this.justification.value.trim().length>0;
    Object.assign(this.progress.state.settings,{color:this.color.value,plume:Number(this.plume.value),justification:this.justification.value});this.progress.save();
    this.app.previewArt(this.color.value,Number(this.plume.value));
    if(ok)this.progress.evidence('A',{color:this.color.value,justification:this.justification.value});this.message(ok?'art.done':'art.missing');return ok;
  }
}
