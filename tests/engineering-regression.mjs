import fs from 'node:fs';import vm from 'node:vm';
import path from 'node:path';import {fileURLToPath}from 'node:url';const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');const c={console,Math,Date,performance,localStorage:{getItem:()=>null}};c.window=c;vm.createContext(c);
for(const f of ['src/core/reaction-db.js','src/core/engine.js','src/core/physics.js','src/core/inlet-engineering.js','src/model3d/assembly-config.js'])vm.runInContext(fs.readFileSync(root+'/'+f,'utf8'),c);
const test=x=>vm.runInContext(x,c);const out=[];function check(name,ok,data){out.push({name,pass:!!ok,data});console.log(ok?'PASS':'FAIL',name);}
for(const k of [2,100,1e5])for(const n of [1,10,100]){
const r=test(`integrateRK4Generic([1,0],0,${k===2?1:.05},['A','B'],[{reactants:{A:1},products:{B:1},k:${k}}],${n},298.15,null)`);const y=r.y.at(-1);check('decay k='+k+' n='+n,Math.abs(y[0]-Math.exp(-k*(k===2?1:.05)))<2e-6&&Math.abs(y[0]+y[1]-1)<1e-8&&r.y.flat().every(x=>Number.isFinite(x)&&x>=0),y);
}
const rev=test(`integrateRK4Generic([1,0],0,10,['A','B'],[{reactants:{A:1},products:{B:1},k:3},{reactants:{B:1},products:{A:1},k:1}],1,298.15,null)`);check('reversible equilibrium',Math.abs(rev.y.at(-1)[0]-.25)<2e-6,rev.y.at(-1));
const dim=test(`integrateRK4Generic([1,0],0,1,['A','B'],[{reactants:{A:2},products:{B:1},k:2}],1,298.15,null)`);check('2A -> B atom balance and nonlinear accuracy',Math.abs(dim.y.at(-1)[0]-.2)<2e-6&&Math.abs(dim.y.at(-1)[0]+2*dim.y.at(-1)[1]-1)<1e-8,dim.y.at(-1));
const ros=test(`integrateRK4Generic([1,0,0],0,1,['A','B','C'],[{reactants:{A:1},products:{B:1},k:.04},{reactants:{B:1,C:1},products:{A:1,C:1},k:1e4},{reactants:{B:2},products:{B:1,C:1},k:3e7}],10,298.15,null)`);const ry=ros.y.at(-1);check('Robertson t=1 reference and balance',Math.abs(ry[0]-.9664597373)<5e-6&&Math.abs(ry[1]-.0000307463)<1e-8&&Math.abs(ry.reduce((a,b)=>a+b,0)-1)<1e-8,ry);
check('FWHM scaled peak',test(`estimateResolutionFromPeak(100,[{m:99,t:0},{m:99.5,t:.1},{m:100,t:.2},{m:100.5,t:.1},{m:101,t:0}])`)===100);
check('FWHM unbracketed peak must be null',test(`estimateResolutionFromPeak(100,[{m:99,t:.8},{m:100,t:1},{m:101,t:.8}])`)===null);
const iso=test(`isotopePattern({H:1},1)`);check('natural D retained',iso.length===2&&Math.abs(iso[1].ab-.000115)<1e-12,iso);
const isoMeta=test(`isotopePattern({C:100},1).metadata`);check('isotope probability accounting',isoMeta.lostProbability<1e-8&&!isoMeta.budgetReached,isoMeta);
check('unsupported element explicit null',test(`isotopePattern({Xe:1},1)`)===null);
let refused=false;try{test(`integrateRK4Generic([1,0],0,1,['A','B'],[{reactants:{A:1},products:{B:1},k:2}],1,298.15,null,{maxSteps:1})`);}catch(e){refused=true;}check('budget failure is explicit',refused);
const jf=test(`(()=>{let y=[.5,.2],rs=[{reactants:{A:2},products:{B:1},k:2}],J=buildJacobian(y,['A','B'],rs,298.15,null),h=1e-6,err=0;for(let j=0;j<2;j++){let a=y.slice(),b=y.slice();a[j]+=h;b[j]-=h;let fa=rhsGeneric(a,['A','B'],rs,298.15,null),fb=rhsGeneric(b,['A','B'],rs,298.15,null);for(let i=0;i<2;i++)err=Math.max(err,Math.abs(J[i][j]-(fa[i]-fb[i])/(2*h)));}return err;})()`);check('analytic Jacobian vs centred differences',jf<1e-8,jf);
const vacuum=test('inletVacuumEstimate()');check('He vacuum independently reconciled',Math.abs(vacuum.effectiveLs-22.987)<.01&&Math.abs(vacuum.maximumSccm-.01691)<.00001,vacuum);
const heat=test('inletThermalEstimate()');check('thermal scenario',Math.abs(heat.totalW-12.46572)<.001,heat);
fs.mkdirSync(root+'/validation/current',{recursive:true});fs.writeFileSync(root+'/validation/current/engineering-regression.json',JSON.stringify(out,null,2));if(out.some(r=>!r.pass))process.exitCode=1;
