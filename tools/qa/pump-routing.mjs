import {launchOptions} from './lib/browser.mjs';
// Real Three.js geometry and renderer, including the selected inlet's transformed assembly.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch(launchOptions());
const out=path.join(root,'validation/current/pump-routing');
fs.mkdirSync(out,{recursive:true});
const pageErrors=[];
const selected=process.argv.slice(2),modes=selected.length?selected:['A','B','C'];
assert.ok(modes.every(m=>['A','B','C'].includes(m)));
const metricsPath=path.join(out,'measurements.json');
const metrics=selected.length&&fs.existsSync(metricsPath)?JSON.parse(fs.readFileSync(metricsPath,'utf8')):{};
try {
  for(const mode of modes){
    const page=await browser.newPage({viewport:{width:1200,height:800}});
    page.on('pageerror',e=>pageErrors.push(e.message));
    page.setDefaultTimeout(240000);
    await page.addInitScript(()=>localStorage.setItem('quadrex.settings.v1',JSON.stringify({
      theme:'light',pixelRatio:1,perfMode:true,perfAuto:false,shadows:false,aa:false,eduMode:false
    })));
    await page.goto(process.env.QUADREX_TEST_URL||pathToFileURL(path.join(root,'index.html')).href);
    await page.evaluate(m=>{
      currentKey=m==='C'?'fe_ce_redox':m==='B'?'benzoic_desorption':'n2_ionization';
      document.getElementById('reactionSet').value=currentKey;
      buildSidebarForSystem(currentKey);
      QXInlets.select(m);
    },mode);
    await page.locator('[data-page="page-3d"]').first().click();
    await page.waitForFunction(()=>window._qx3d?.getAssembly);
    await page.addStyleTag({content:'.viz3d-canvas-wrap > :not(canvas):not(:has(canvas)),.viz3d-tooltip,.viz3d-dim-label,.viz3d-labels,.viz3d-readout,#hintPill{visibility:hidden!important}'});
    const result=await page.evaluate(mode=>{
      const asm=_qx3d.getAssembly(), meshes=[];
      asm.updateMatrixWorld(true);
      asm.traverse(o=>{if(o.isMesh)meshes.push(o);});
      const feature=n=>meshes.filter(o=>o.userData.feature===n);
      const V=(...coordinates)=>new THREE.Vector3(...coordinates);
      // Intersect the source mesh in its own engineering coordinate frame.
      const hits=(mesh,a,b)=>{
        const p=a.clone().applyMatrix4(mesh.matrixWorld),q=b.clone().applyMatrix4(mesh.matrixWorld);
        const side=mesh.material.side;
        mesh.material.side=THREE.DoubleSide;
        const ray=new THREE.Raycaster(p,q.clone().sub(p).normalize(),1e-5,p.distanceTo(q)-1e-5);
        const distances=ray.intersectObject(mesh).map(h=>h.distance*10);
        // A ray on the common edge of two triangles yields two identical hits.
        const result=distances.filter((d,i)=>i===0||Math.abs(d-distances[i-1])>1e-5);
        mesh.material.side=side;
        return result;
      };
      if(mode==='A'){
        const heads=feature('pumpHeadCover'), sleeves=feature('pumpInterstageHose');
        const routes=heads.map(head=>{
          head.geometry.computeBoundingBox();
          const s=Math.sign(head.geometry.boundingBox.min.z);
          const P=(x,y,z)=>V(x*.1,y*.1,s*z*.1);
          const segments=[
            [P(-100+s*33.5,80,63),P(-114,76,63)],
            [P(-114,76,63),P(-114,76,46.05)],
            [P(-84,109.6,60),P(-84,76,57.8)],
            [P(-84,76,57.8),P(-84,76,46.05)]
          ];
          const positions=head.geometry.attributes.position.array,edges=new Map();
          const vertex=i=>[positions[i],positions[i+1],positions[i+2]].map(x=>Math.round(x*1e5)).join(',');
          for(let i=0;i<positions.length;i+=9){
            const corners=[vertex(i),vertex(i+3),vertex(i+6)];
            for(let k=0;k<3;k++){
              const edge=[corners[k],corners[(k+1)%3]].sort().join('|');
              edges.set(edge,(edges.get(edge)||0)+1);
            }
          }
          const badEdges=[...edges.values()].filter(count=>count!==2).length;
          const grain=head.material.bumpMap;
          return {stage:s<0?1:2,badEdges,triangleCount:positions.length/9,blocked:segments.map(([a,b])=>hits(head,a,b).length),
            barrier:hits(head,P(-113.98,76.1,48.5),P(-84.01,76.1,48.5)).length,
            castTexture:!!grain&&grain!==feature('pumpBanjoBolt')[0].material.bumpMap,
            texturedUV:head.geometry.attributes.uv.count===head.geometry.attributes.position.count};
        });
        const sleeve=sleeves[0], line=sleeve.geometry.parameters.path;
        const mid=line.getPointAt(.45),t=line.getTangentAt(.45);
        const sleeveWalls=hits(sleeve,mid,mid.clone().add(V(0,1,0)));
        return {routes,sleeveWalls,lengthMm:line.getLength()*10,axisZ:Math.abs(t.z),
          interiorBoltCount:feature('pumpBanjoBolt').length,reedCount:feature('pumpReedValve').length,
          textureDistinct:feature('motorFanCover')[0].material.bumpMap!==heads[0].material.bumpMap};
      }
      const casing=feature('nxdsController')[0];
      const socketDepth=hits(casing,V(2.65,0,6.5),V(1.8,0,6.5));
      if(feature('nxdsPowerBlade').length!==3 || feature('nxdsLogicSocket').length!==1 ||
         feature('nxdsControlFace').length!==1 || socketDepth.length!==1 || Math.abs(socketDepth[0]-7.4)>.1)
        throw Error(JSON.stringify({socketDepth,blades:feature('nxdsPowerBlade').length,logic:feature('nxdsLogicSocket').length,face:feature('nxdsControlFace').length}));
      // Геометрия клавиш и световодов проверяется по обе стороны лицевой панели.
      const order=['power','run','standby','up','down','auto','service','alarm'];
      for(const [body,contact,id,expected] of [
        ['nxdsKeyCap','nxKeySwitch','nxKey',['run','standby','up','down','stop']],
        ['nxdsLightPipe','nxLedEmitter','nxLamp',order]
      ]){
        const group=feature(body),pads=feature(contact);
        if(group.length!==expected.length||pads.length!==expected.length)throw Error('nXDS: '+body);
        const centre=m=>casing.worldToLocal(new THREE.Box3().setFromObject(m).getCenter(V()));
        function axis(m){
          const a=new THREE.Box3().setFromObject(m);
          return [a.min,a.max].map(v=>casing.worldToLocal(v).x).sort((l,r)=>l-r);
        }
        for(const role of expected){
          const o=group.find(q=>q.userData[id]===role),pad=pads.find(q=>q.userData[id]===role);
          if(!o||!pad)throw Error('nXDS: '+role);
          const a=centre(o),b=centre(pad),[back,front]=axis(o);
          if(Math.hypot(a.y-b.y,a.z-b.z)>1e-4||Math.abs(back-axis(pad)[1])>1e-4||front<2.575)
            throw Error('nXDS: посадка '+role);
          const start=V(2.69,a.y,a.z),end=V(1.47,a.y,a.z);
          if(hits(casing,start,end).length)throw Error('nXDS: закрытый проход '+role);
          const label=feature('nxdsControlFace')[0];
          const project=p=>label.worldToLocal(casing.localToWorld(p.clone()));
          if(hits(label,project(start),project(end)).length)throw Error('nXDS: клавишу перекрывает накладка '+role);
        }
      }
      const pipes=meshes.filter(o=>o.userData.part==='bcHose'&&o.userData.centerline);
      return pipes.map(o=>{
        const pts=o.userData.centerline.map(v=>V(...v));
        let minR=Infinity;
        for(let i=1;i<pts.length-1;i++){
          const a=pts[i-1],b=pts[i],c=pts[i+1];
          const u=b.clone().sub(a),v=c.clone().sub(b),cross=u.clone().cross(v).length();
          if(cross>1e-7)minR=Math.min(minR,10*u.length()*v.length()*c.distanceTo(a)/(2*cross));
        }
        const diameterMm=20*o.userData.bore.outer;
        return {diameterMm,minRadiusMm:Number.isFinite(minR)?minR:null,
          radiiMm:o.userData.bendRadiiMm,uv:o.geometry.attributes.uv.count===o.geometry.attributes.position.count};
      });
    },mode);
    console.log(mode,JSON.stringify(result));metrics[mode]=result;
    if(mode==='A'){
      assert.equal(result.routes.length,2);
      for(const head of result.routes){
        assert.equal(head.badEdges,0);assert.deepEqual(head.blocked,[0,0,0,0]);assert.ok(head.barrier>=2);
        assert.ok(head.castTexture&&head.texturedUV);
      }
      assert.equal(result.reedCount,4);assert.equal(result.interiorBoltCount,2);assert.ok(result.textureDistinct);
      assert.ok(Math.abs(result.lengthMm-95)<0.01&&result.axisZ>.99999);
      assert.ok(result.sleeveWalls.some(v=>Math.abs(v-3.4)<0.025)&&result.sleeveWalls.some(v=>Math.abs(v-5)<.025));
    }else{
      assert.equal(result.length,3);
      assert.equal(result.flatMap(p=>p.radiiMm).length,mode==='B'?2:3);
      for(const p of result){
        assert.ok(p.uv);
        for(const r of p.radiiMm)assert.ok(r>=p.diameterMm*1.995);
        if(p.minRadiusMm!==null)assert.ok(p.minRadiusMm>=p.diameterMm*1.85);
      }
    }
    const parts=mode==='A'?['backing']:['bcHose','bcRough','bcManifold','bcTurbo','bcStand','bcReducer','bcHardware','bcFlange','bcFlange63','bChamber','bRoughValve','bHighVacGate','cChambers'];
    await page.evaluate(({mode,parts})=>{
      _qx3d.inspectionView(parts,null);
      const bb=new THREE.Box3();
      _qx3d.getAssembly().traverse(o=>{
        if(!o.isMesh)return;
        for(let n=o;n;n=n.parent)if(!n.visible)return;
        bb.union(new THREE.Box3().setFromObject(o));
      });
      _qx3d.setCamera({target:bb.getCenter(new THREE.Vector3()).toArray(),dist:bb.getSize(new THREE.Vector3()).length()*1.24,
        rotY:mode==='A'?2.38:.8,rotX:.45,snap:true,noWall:true,settleMs:2000});
    },{mode,parts});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await page.locator('.viz3d-canvas-wrap canvas').first().screenshot({path:path.join(out,mode+'.png')});
    if(mode==='A'){
      await page.evaluate(()=>{
        const scene=_qx3d.getAssembly(),saved=[];
        let head=null;
        scene.traverse(o=>{
          if(!o.isMesh)return;
          saved.push([o,o.visible]);
          if(!head&&o.userData.feature==='pumpHeadCover')head=o;
          o.visible=false;
        });
        head.visible=true;
        const v=new THREE.Vector3(.25,.35,1).normalize().applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()));
        const bb=new THREE.Box3().setFromObject(head),size=bb.getSize(new THREE.Vector3()).length();
        _qx3d.setCamera({target:bb.getCenter(new THREE.Vector3()).toArray(),dist:size*1.25,
          rotY:Math.atan2(v.x,v.z),rotX:Math.asin(v.y),snap:true,noWall:true,settleMs:2000});
        window._restoreHeadCapture=()=>{for(const [o,visible] of saved)o.visible=visible;};
      });
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      await page.locator('.viz3d-canvas-wrap canvas').first().screenshot({path:path.join(out,'A-head.png')});
      await page.evaluate(()=>{window._restoreHeadCapture();delete window._restoreHeadCapture;});
    }
    await page.close();
    fs.writeFileSync(metricsPath,JSON.stringify(metrics,null,2)+'\n');
  }
  assert.deepEqual(pageErrors,[]);

}finally{await browser.close();}
