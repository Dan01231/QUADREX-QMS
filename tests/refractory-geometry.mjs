/* Exercise the actual Three.js meshes and their transforms without a browser. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const c={console,document:{getElementById:()=>null},QXInlets:{}};
c.window=c;vm.createContext(c);
for(const f of ['assets/vendor/three.min.js','src/model3d/csg.js','src/model3d/inlet-refractory.js']){
  vm.runInContext(fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'),c);
}
const T=c.THREE,root=new T.Group();
const scene=c.QXBuildRefractory({THREE:T,root,info:{},capiZ:7.6,sourceZ:11,detectorZ:53,floorY:-11});
const byFeature=f=>scene.nodes.find(n=>n.userData.feature===f);
const chamber=byFeature('cellBody'),target=byFeature('targetCoupon'),lid=byFeature('loadLid');
const stage=target.parent, checks=[];
function check(name,condition){assert.ok(condition,name);checks.push(name);}
const ray=(meshes,origin,direction,length)=>{
  const r=new T.Raycaster(new T.Vector3(...origin),new T.Vector3(...direction).normalize(),.0001,length);
  return r.intersectObjects(meshes,false);
};
function boxInParent(obj,parent){
  obj.geometry.computeBoundingBox();const b=obj.geometry.boundingBox.clone();
  const x=new T.Matrix4().copy(parent.matrixWorld).invert().multiply(obj.matrixWorld);
  return b.applyMatrix4(x);
}
root.updateMatrixWorld(true);
check('No nonfinite mesh vertex',scene.nodes.every(n=>n.geometry.attributes.position.array.every(Number.isFinite)));
check('Blind loading well has a floor', Math.abs(ray([chamber],[0,2.1,0],[0,-1,0],5)[0].point.y+1.36)<1e-4);
check('Optical passage reaches the sample face', !ray([chamber,byFeature('windowSeat'),byFeature('windowRetainer'),byFeature('beamEnclosure')],[-4.25,0,0],[1,0,0],4.25).length&&ray([target],[-4.25,0,0],[1,0,0],4.27).length);
for(const r of [0,.10,.20,.30])for(let i=0;i<(r===0?1:12);i++){
  const a=i*Math.PI/6,x=r*Math.cos(a),y=r*Math.sin(a);
  assert.equal(ray([chamber,byFeature('vaporDuct')],[x,y,.48],[0,0,1],7.45).length,0,'Clear vapor bore');
}
check('Output bore passes coaxial rays to capillary at 37 locations',true);
const pos=boxInParent(target,stage),stop=boxInParent(byFeature('lowerStop'),stage);
// Числа из учебного описания ячейки. Размер снимаем с модели в системе держателя.
const dimension=pos.getSize(new T.Vector3()).multiplyScalar(10);
const close=(value,nominal)=>Number.isFinite(value)&&Math.abs(value-nominal)<1e-5;
const rails=scene.nodes.filter(n=>n.userData.feature==='railWeb').map(n=>boxInParent(n,stage)).sort((l,r)=>l.min.x-r.min.x);
const dims={widthMm:dimension.x,heightMm:dimension.y,thicknessMm:dimension.z,
  tiltDegrees:Math.abs(stage.rotation.y)*180/Math.PI,
  leftGapMm:(pos.min.x-rails[0].max.x)*10,rightGapMm:(rails[1].min.x-pos.max.x)*10,
  liftMm:0,travelMm:0};
check('Model coupon is 8 by 8 by 1 mm',close(dims.widthMm,8)&&close(dims.heightMm,8)&&close(dims.thicknessMm,1));
check('Holder is set at 45 degrees',close(dims.tiltDegrees,45));
check('Side rails leave 0.1 mm on both sides',rails.length===2&&close(dims.leftGapMm,.1)&&close(dims.rightGapMm,.1));
check('Target rests on the real bottom stop',Math.abs(pos.min.y-stop.max.y)<1e-6);
const rear=boxInParent(byFeature('backFace'),stage);
check('Clearance behind target',pos.min.z-rear.max.z>.0099);
const lip=boxInParent(byFeature('railLip'),stage);
check('Rail overlaps only the edge with free slidable gap',lip.min.z>pos.max.z&&lip.max.x>pos.min.x);
let cameraCalls=0;
c._qx3d={setCamera(){cameraCalls++}};
const bounds=part=>new T.Box3().setFromObject(part);
const dBottom=bounds(chamber).min.y,topSupport=bounds(byFeature('crossbar')).max.y;
check('The chamber floor clears the crossbar by 0.20 mm',Math.abs(dBottom-topSupport-.02)<1e-5);
const pads=scene.nodes.filter(n=>n.userData.feature==='bearingPad');
check('Four supports bridge the clearance',pads.length===4&&pads.every(n=>Math.abs(bounds(n).max.y-dBottom)<1e-5&&Math.abs(bounds(n).min.y-topSupport)<1e-5));
check('No geometry can trigger a D cycle',scene.nodes.every(n=>!n.userData.inletTrigger));
check('Seal does not penetrate the closed lid',bounds(byFeature('lidSeal')).max.y<=bounds(lid).min.y+1e-5);
const phaseSequence=[], lidHome=lid.getWorldPosition(new T.Vector3());
let loaded=false, isSealed=false;
scene.start();
for(let frame=0;frame<230;frame++){
  scene.tick(.1);root.updateMatrixWorld(true);
  const s=scene.state, lp=lid.getWorldPosition(new T.Vector3()),tp=target.getWorldPosition(new T.Vector3());
  dims.liftMm=Math.max(dims.liftMm,(lp.y-lidHome.y)*10);
  dims.travelMm=Math.max(dims.travelMm,(lp.x-lidHome.x)*10);
  if(s.t<0)break;assert.ok(bounds(byFeature('lidSeal')).max.y<=bounds(lid).min.y+1e-5,'Gasket clears lid throughout cycle');
  if(phaseSequence.at(-1)!==s.phase)phaseSequence.push(s.phase);
  if(target.visible&&tp.y>.40&&tp.y<1.65+.40)assert.ok(lp.x>3.8,'Lid is clear during entry');
  if(s.phase==='LOAD'&&tp.y<0)loaded=true;
  if(s.phase==='PUMP')isSealed=loaded&&lp.distanceTo(lidHome)<1e-6;
  if(s.hvOn)assert.ok(isSealed,'Optical pulse after seating, closure and pumping phase only');
  if(s.phase==='TRANSFER')assert.ok(scene.arrows.some(n=>n.visible));
}
check('Lid lifts by 10 mm and travels 45 mm',close(dims.liftMm,10)&&close(dims.travelMm,45));
check('Six ordered physical stages',phaseSequence.join(',')==='OPEN,LOAD,SEAL,PUMP,ABLATE,TRANSFER');
check('Target clears lid during entry, rests before sealing, pulse follows pump step',isSealed);
check('Repeatable stop resets moving parts',scene.state.t<0&&Math.abs(target.position.y+.01)<1e-8&&scene.arrows.every(n=>!n.visible));
scene.start();for(let i=0;i<150;i++)scene.tick(.1);
scene.trip('simulated interlock');check('Trip removes optical pulse and all tracers',!scene.state.hvOn&&scene.arrows.every(n=>!n.visible)&&scene.state.phase==='FAULT');
check('The camera stays under user control',cameraCalls===0);
const output=JSON.stringify({meshes:scene.nodes.length,dimensions:dims,checks,phases:phaseSequence},null,2);
fs.mkdirSync(new URL('../validation/current/',import.meta.url),{recursive:true});
fs.writeFileSync(new URL('../validation/current/refractory-geometry.json',import.meta.url),output+'\n');
console.log(output);
