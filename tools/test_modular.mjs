import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, defaultConfiguration, compatibilityIssues } from '../src/simulation/assemblyCatalog.js';
import { DragAssemblyController } from '../src/interaction/dragAssembly.js';
import { PartsMenu } from '../src/ui/partsMenu.js';
import { ModularWorkshop } from '../src/ui/modularWorkshop.js';
import { SaturnRocketModel } from '../src/rendering/saturnModel.js';

class Element {
  constructor() { this.children=[]; this.listeners={}; this.style={setProperty(){}}; this.value=''; this.classList={add(){},remove(){},toggle(){}}; }
  append(...children) { this.children.push(...children); }
  after() {}
  before() {}
  replaceChildren(...children) { this.children=children; }
  setAttribute(key,value) { this[key]=value; }
  addEventListener(key, fn) { this.listeners[key]=fn; }
  getBoundingClientRect() { return {left:0,top:0,right:1000,bottom:800}; }
}
function setup() {
  const elements = new Map();
  const el = key => { if(!elements.has(key)) elements.set(key,new Element()); return elements.get(key); };
  const canvas = new Element();
  globalThis.document = {getElementById:el,createElement:()=>new Element(),querySelector:el,querySelectorAll:()=>[],addEventListener(){},elementFromPoint:()=>canvas};
  const parts=CATALOG.map((_,i)=>({id:i===0?'part_base_s1':`part_${i}`,name:`Part ${i}`,targetY:i*10,explodedY:i*20+5,isSnapped:true,node:{position:{y:i*10},getAbsolutePosition(){return {clone:()=>({y:this.position.y})};}}}));
  const scene={getEngine:()=>({getRenderingCanvas:()=>canvas}),activeCamera:{setTarget(){},radius:95},pick:()=>({hit:true,pickedMesh:{slot:1}})};
  const controller={scene,saturn:{parts,applyVariant(i,v){parts[i].variant=v.family;},getAssembledCount:()=>parts.filter(p=>p.isSnapped).length},highlightPart(){},showPartInfo(name,msg){this.message=msg;},triggerSnapEffect(){},findPartByMesh:mesh=>parts[mesh.slot],updateProgress:DragAssemblyController.prototype.updateProgress};
  const menu=new PartsMenu(controller);
  const workshop=new ModularWorkshop(controller,menu);
  return {elements,el,parts,controller,menu,workshop,canvas};
}

test('catalog has exactly three unique variants per each of nine slots',()=>{
  assert.equal(CATALOG.length,9);
  assert.equal(new Set(CATALOG.flat().map(v=>v.id)).size,27);
  CATALOG.forEach((variants,i)=>{assert.equal(variants.length,3); variants.forEach(v=>assert.equal(v.slot,i));});
});
test('all three coherent families can launch with their matching stage fuels',()=>{
  for(const family of ['A','B','C']) {
    const c=defaultConfiguration(); c.variants.fill(family);
    for(const slot of [0,3,5]) c.fuels[slot]=CATALOG[slot].find(v=>v.family===family).fuel;
    assert.deepEqual(compatibilityIssues(c),[]);
  }
});
test('changing one interior connector reports both broken joints',()=>{
  const c=defaultConfiguration(); c.variants[4]='B';
  assert.deepEqual(compatibilityIssues(c).map(i=>i.slots),[[3,4],[4,5]]);
});
test('each incorrect engine or tank fuel is diagnosed',()=>{
  const c=defaultConfiguration(); c.fuels[0]='METLOX'; c.fuels[3]='KEROLOX'; c.fuels[5]='METLOX';
  assert.deepEqual(compatibilityIssues(c).map(i=>i.slots),[[0],[1],[3],[5]]);
});
test('menu mounts variants, flags errors, updates count and disables launch',()=>{
  const {menu,parts,controller,workshop,el}=setup();
  assert.equal(el('btn-launch-rocket').disabled,false);
  menu.select(parts[1]);
  assert.equal(workshop.cards.children.length,3);
  workshop.install(CATALOG[1][1]);
  assert.equal(parts[1].variant,'B');
  assert.equal(parts[1].node.position.y,parts[1].targetY);
  assert.equal(el('btn-launch-rocket').disabled,true);
  assert.match(controller.message,/incompatibilidades/);
  workshop.install(CATALOG[1][0]);
  assert.equal(el('btn-launch-rocket').disabled,false);
  parts[1].isSnapped=false; controller.updateProgress();
  assert.equal(el('assembly-counter').textContent,'8 / 9');
  assert.equal(el('btn-launch-rocket').disabled,true);
});
test('drop rejects wrong part and UI overlays, accepts the matching part',()=>{
  const {workshop,controller,parts,canvas}=setup();
  assert.equal(workshop.drop(CATALOG[2][1],500,300),false);
  assert.equal(parts[2].variant,'A');
  document.elementFromPoint=()=>new Element();
  assert.equal(workshop.drop(CATALOG[1][1],500,300),false);
  document.elementFromPoint=()=>canvas;
  assert.equal(workshop.drop(CATALOG[1][1],500,300),true);
  assert.equal(parts[1].variant,'B');
  controller.isLaunching=true;
  assert.equal(workshop.drop(CATALOG[1][0],500,300),false);
  workshop.install(CATALOG[1][0]);
  assert.equal(parts[1].variant,'B');
});
test('fuel selector and launch method both enforce compatibility',()=>{
  const {workshop,controller,el}=setup();
  workshop.fuelSelects[0].value='METLOX'; workshop.fuelSelects[0].listeners.change();
  assert.equal(el('btn-launch-rocket').disabled,true);
  DragAssemblyController.prototype.startLaunchSequence.call(controller);
  assert.equal(controller.isLaunching,undefined);
  assert.match(controller.message,/requiere/);
  workshop.fuelSelects[0].value='KEROLOX'; workshop.fuelSelects[0].listeners.change();
  assert.equal(el('btn-launch-rocket').disabled,false);
});
test('3D variants change diameter, material and engine count reversibly',()=>{
  globalThis.BABYLON={Color3:{FromHexString:hex=>hex}};
  const white={clone:()=>({})};
  const meshes=Array.from({length:5},(_,i)=>({name:`P1_F1_Nozzle_${i}`,material:white,setEnabled(v){this.enabled=v;}}));
  const model={matWhite:white,parts:[{node:{scaling:{x:1,z:1},getChildMeshes:()=>meshes}}]};
  for(const [v,count] of [[1,3],[2,4],[0,5]]) {
    SaturnRocketModel.prototype.applyVariant.call(model,0,CATALOG[0][v]);
    assert.equal(meshes.filter(m=>m.enabled).length,count);
    assert.equal(model.parts[0].node.scaling.x,CATALOG[0][v].scale);
  }
  assert.equal(meshes[0].material,white);
});
test('exploded view keeps stationary base mounted and counts actual placements',()=>{
  const {parts}=setup(); parts[0].targetY=2.5; parts[0].explodedY=2.5;
  SaturnRocketModel.prototype.setExplosionProgress.call({parts},1);
  assert.equal(parts[0].isSnapped,true);
  assert.equal(parts[1].isSnapped,false);
});
