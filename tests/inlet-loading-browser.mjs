import {launchOptions} from '../tools/qa/lib/browser.mjs';
/** Exercise the production Three.js meshes, interlocks and phase sequence.
 * Run with CHROME_BIN=/path/to/chromium node tests/inlet-loading-browser.mjs.
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(launchOptions());
try{
  const p=await browser.newPage({viewport:{width:1000,height:720}});
  p.setDefaultTimeout(180000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(new URL('../index.html',import.meta.url).href);
  await p.locator('[data-page="page-3d"]').click();
  await p.waitForFunction(()=>window._qx3d?.camera);
  const checks=await p.evaluate(()=>{
    const result=[];
    const check=(name,pass,detail)=>result.push({name,pass,detail});
    currentKey='n2_ionization';
    buildSidebarForSystem(currentKey);
    QXInlets.start();
    const inletA=window._qxInletAnim;
    const finger=inletA.syringe.children.find(n=>n.userData.feature==='syringeFingerFlange');
    inletA.syringe.updateWorldMatrix(true,true);
    const flangeCenter=finger.getWorldPosition(new THREE.Vector3());
    const flangeRay=new THREE.Raycaster();
    let flangeHits=0;
    for(let k=0;k<16;k++){
      const theta=k*Math.PI/8;
      flangeRay.set(new THREE.Vector3(flangeCenter.x+.149*Math.cos(theta),flangeCenter.y-.15,flangeCenter.z+.149*Math.sin(theta)),new THREE.Vector3(0,1,0));
      flangeHits+=flangeRay.intersectObject(finger,false).length;
    }
    check('Gas syringe piston clears the finger flange',flangeHits===0,flangeHits);
    const gasColumn=inletA.sampleColumns[1],initial=gasColumn.scale.y;
    while(inletA.t>=0&&inletA.t<inletA.PH1-.05)window.__qxInletUpdate(.05);
    const pistonTravelMm=10*(initial-gasColumn.scale.y);
    check('A sample column shrinks with the piston',Math.abs(pistonTravelMm-12)<.01,pistonTravelMm);
    QXInlets.stop();
    currentKey='benzoic_desorption';
    buildSidebarForSystem(currentKey);
    QXInlets.select('B');
    document.getElementById('bcStart').click();
    const a=QXInlets.scene, tick=a.tick.bind(a);
    a.tick=()=>{};
    const find=f=>a.nodes.find(n=>n.userData.feature===f);
    const cup=find('sampleCupWall'),port=find('loadingFlange'),cover=find('loadingCover');
    const shank=find('probeRod'),socket=find('cupSpringSocket');
    const root=_qx3d.getAssembly(),originZ=-37.8;
    const bore=a.nodes.filter(n=>n.isMesh&&(n.userData.part==='bChamber'||n===port||n.userData.feature==='loadPortStub'));
    const parkSeat=find('coverParkingSaddle');
    const payload=a.nodes.filter(n=>n.userData.part==='bCup'||n.userData.serviceTool);
    const phases=new Set();
    let largestRadius=0,minimumCoverGap=Infinity,openLockPump=false,seated=false,rayHits=null;
    for(let i=0;i<2400;i++){
      tick(.04);
      const {phase,t}=a.state;
      phases.add(phase);
      const c=a.controller.state;
      openLockPump||=c.doorOpen&&(c.gateOpen||c.turboValveOpen||c.roughValveOpen);
      if(phase==='LOAD_CUP'||phase==='REMOVE_TOOL'||phase==='SEAT_CUP'){
        root.updateMatrixWorld(true);
        minimumCoverGap=Math.min(minimumCoverGap,Math.abs(cover.position.y)-1.36);
        // Evaluate actual mesh vertices passing the flange and chamber wall, including the tool blades.
        for(const mesh of payload){
          if(!mesh.visible)continue;
          const v=new THREE.Vector3(),arr=mesh.geometry.attributes.position;
          for(let j=0;j<arr.count;j++){
            v.fromBufferAttribute(arr,j).applyMatrix4(mesh.matrixWorld);
            if(v.x>2.28&&v.x<3.34)largestRadius=Math.max(largestRadius,Math.hypot(v.y,v.z-originZ));
          }
        }
        if(rayHits===null){
          const ray=new THREE.Raycaster(),negX=new THREE.Vector3(-1,0,0);
          const lidBox=new THREE.Box3().setFromObject(cover),saddleBox=new THREE.Box3().setFromObject(parkSeat);
          const rayDown=new THREE.Raycaster(new THREE.Vector3((lidBox.min.x+lidBox.max.x)/2,lidBox.min.y+.03,originZ),new THREE.Vector3(0,-1,0));
          const hit=rayDown.intersectObject(parkSeat,false)[0];
          check('Removed lid rests on the parking saddle',!!hit&&Math.abs(hit.point.y-lidBox.min.y)<.002&&saddleBox.min.y<lidBox.min.y);
          rayHits=0;
          // Rays cross both the flange and the perforated cylindrical chamber.
          for(const r of [0,.25,.45,.52]){
            for(let k=0;k<32;k++){
              const theta=k*Math.PI/16;
              ray.set(new THREE.Vector3(3.5,r*Math.cos(theta),originZ+r*Math.sin(theta)),negX);
              if(ray.intersectObjects(bore,false)[0]?.distance<2)rayHits++;
            }
          }
        }
      }
      if(phase==='ROUGH'&&!seated){
        root.updateMatrixWorld(true);
        const rb=new THREE.Box3().setFromObject(shank),sb=new THREE.Box3().setFromObject(socket);
        const overlapMm=10*(rb.max.z-sb.min.z);
        check('Seated rod engages the tapered socket',Math.abs(overlapMm-1.78)<.01,overlapMm);
        check('Cover is back on its face seal',Math.abs(cover.position.x-3.332)<1e-6&&Math.abs(cover.position.y)<1e-6);
        seated=true;
      }
      if(phase==='ANALYZE'){
        if(!a.thermal?.ready||!c.gateOpen||!c.probeInserted)throw Error('Premature analysis');
        const curve=a.flowCurve,start=curve.getPointAt(0);
        check('Vapour exits the working cup mouth',Math.abs(start.z-(cup.position.z+.57))<1e-5);
        // Only one snapshot of this invariant per phase.
        for(let j=0;j<170&&a.state.phase==='ANALYZE';j++)tick(.08);
      }
      if(t<0)break;
    }
    const sequence=['UNFASTEN','OPEN_PORT','LOAD_CUP','SEAT_CUP','REMOVE_TOOL','SEAL_PORT','ROUGH','HIGH_VACUUM','INSERT','WARMING','ANALYZE','RETRACT','ISOLATE','IDLE'];
    check('All loading and pumping phases occur in order',sequence.join('|')===[...phases].join('|'),[...phases]);
    check('Sample and forceps clear the 12 mm throat',largestRadius>0&&largestRadius<.60,{minimumRadialClearanceMm:(.6-largestRadius)*10});
    check('Rays pass both nozzle and chamber perforation',rayHits===0,rayHits);
    check('Open lid stays outside the inlet section',minimumCoverGap>.60,minimumCoverGap*10);
    check('Pump and source gate stay isolated while the lid is open',!openLockPump);
    check('Cycle returns to idle with the tool withdrawn',a.state.t<0&&!find('loadingForcepsBlade').visible);
    return result;
  });
  for(const c of checks)console.log(c.pass?'PASS':'FAIL',c.name,c.detail??'');
  assert.deepEqual(errors,[]);
  assert.ok(checks.every(c=>c.pass),'A loading or clearance check failed');
}finally{await browser.close();}
