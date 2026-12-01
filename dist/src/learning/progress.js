export const PHASES=['M','S','E','T','A'];
export class LearningProgress {
  constructor(storage,lessons,rubrics){
    this.storage=storage;this.lessons=lessons;this.rubrics=rubrics;this.key='cohete-steam-v1';
    this.state={version:1,completed:[],quizzes:{},evidence:{},settings:{},attempts:[],mission:null};
    try{const value=JSON.parse(storage.getItem(this.key));if(value?.version===1){
      const count=PHASES.findIndex((p,i)=>value.completed?.[i]!==p);
      this.state={...this.state,...value,completed:PHASES.slice(0,count<0?5:count)};
    }}catch{}
  }
  save(){try{this.storage.setItem(this.key,JSON.stringify(this.state));return true;}catch{return false;}}
  unlocked(phase){return PHASES.indexOf(phase)<=this.state.completed.length;}
  submitQuiz(id,answers){
    const lesson=this.lessons.modules.find(l=>l.id===id);
    if(!lesson||!this.unlocked(lesson.phase))return false;
    const correct=lesson.questions.filter((q,i)=>answers[i]===q.correct).length;
    const passed=correct===lesson.questions.length;
    this.state.attempts.push({id,correct,total:lesson.questions.length,date:new Date().toISOString()});
    if(passed)this.state.quizzes[id]=true;this.save();return passed;
  }
  theoryPassed(phase){return this.lessons.modules.filter(l=>l.phase===phase).every(l=>this.state.quizzes[l.id]);}
  evidence(phase,value){
    this.state.evidence[phase]=value;
    if(!value){const index=PHASES.indexOf(phase);this.state.completed=this.state.completed.slice(0,index);}
    this.save();
  }
  complete(phase){
    if(!this.unlocked(phase)||!this.state.evidence[phase])return false;
    if(!this.state.completed.includes(phase)){
      if(PHASES[this.state.completed.length]!==phase)return false;
      this.state.completed.push(phase);
    }
    this.save();return true;
  }
  score(){return this.rubrics.criteria.map(c=>{
    const theoryPassed=this.theoryPassed(c.phase);
    const level=this.state.completed.includes(c.phase)&&theoryPassed?3:this.state.evidence[c.phase]?2:theoryPassed?1:0;
    return {phase:c.phase,objective:c.objective,level,score:c.weight*c.levels[level].fraction,max:c.weight};
  });}
}
