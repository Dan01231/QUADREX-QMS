import fs from'node:fs';import vm from'node:vm';import path from'node:path';import{fileURLToPath}from'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),ctx={console};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(fs.readFileSync(root+'/src/core/analytical-validation.js','utf8'),ctx);const run=s=>vm.runInContext(s,ctx),checks=[],check=(name,pass,data)=>{checks.push({name,pass:!!pass,data});console.log(pass?'PASS':'FAIL',name);},near=(a,b)=>Math.abs(a-b)<1e-12*Math.max(1,Math.abs(b)),fails=s=>{try{run(s);return false;}catch{return true;}};
run('var d=QXAnalyticalValidation.example();var r=QXAnalyticalValidation.evaluate(d);');const r=run('r');check('six categories',r.checks.length===6&&r.dataStatus==='EVALUATED');check('synthetic never qualifies hardware',!r.hardwareQualified&&!r.independentlyVerified&&r.gates.G3==='NOT_VERIFIED'&&r.gates.B==='BLOCKED'&&r.gates.C==='BLOCKED');
const s=run('QXAnalyticalValidation.statistics([1,2,3])');check('sample SD independent reference',s.mean===2&&s.sd===1&&s.rsdPct===50);const c=run('QXAnalyticalValidation.calibration(d.calibration)');check('OLS independent exact line',c.slope===10&&c.intercept===1&&c.rSquared===1&&c.residualSD===0);const b=r.checks.find(x=>x.id==='blankLimits').metrics,bs=run('QXAnalyticalValidation.statistics(d.blankResponses)');check('LOD and LOQ independent formula',near(b.lodIncrement,3.3*bs.sd/10)&&near(b.loqIncrement,bs.sd));check('blank mean included in response threshold',near(b.detectionResponse,bs.mean+3.3*bs.sd));
for(const[name,script,id,status]of[
['six repeats required','x.repeatResponses=[1,1,1,1,1]','repeatability','INCOMPLETE'],
['zero mean cannot pass','x.repeatResponses=[0,0,0,0,0,0]','repeatability','INVALID'],
['large RSD rejected','x.repeatResponses=[10,10,10,10,10,30]','repeatability','FAIL'],
['individual recoveries not hidden by mean','x.recovery=[{unspiked:0,spiked:70,added:100},{unspiked:0,spiked:130,added:100}]','recovery','FAIL'],
['zero addition rejected','x.recovery[0].added=0','recovery','INVALID'],
['negative recovery fails','x.recovery=[{unspiked:10,spiked:5,added:10}]','recovery','FAIL'],
['mass above threshold','x.massChecks[0].observedMz=28.11','mass','FAIL'],
['FWHM above threshold','x.massChecks[0].fwhmU=1.01','mass','FAIL'],
['mass boundary roundoff','x.massChecks[0].observedMz=28.1;x.massChecks[0].fwhmU=1','mass','PASS'],
['negative width rejected','x.massChecks[0].fwhmU=-1','mass','INVALID'],
['constant blank not zero LOD','x.blankResponses=Array(10).fill(1)','blankLimits','INCOMPLETE'],
['insufficient blanks','x.blankResponses=[1,2]','blankLimits','INCOMPLETE'],
['missing calibration','x.calibration=[]','blankLimits','INCOMPLETE'],
['weak interference not hidden by relative ratio','x.carryover.blankResponse=1','carryover','FAIL'],
['relative criterion independently enforced','x.carryover={strongResponse:10,blankResponse:.02,weakResponse:10,allowedBlankForWeak:1}','carryover','FAIL'],
['weak threshold invalid','x.carryover.allowedBlankForWeak=11','carryover','INVALID'],
['zero strong response invalid','x.carryover.strongResponse=0','carryover','INVALID'],
['missing carryover','x.carryover=null','carryover','INCOMPLETE']])check(name,run(`(()=>{const x=QXAnalyticalValidation.example();${script};return QXAnalyticalValidation.evaluate(x).checks.find(c=>c.id==='${id}').status;})()`)===status);
check('input immutable',run('JSON.stringify(d)===JSON.stringify(QXAnalyticalValidation.example())'));check('measurement provenance required',fails("QXAnalyticalValidation.evaluate({...d,origin:'user-measured'})"));const m=run("QXAnalyticalValidation.evaluate({...d,origin:'user-measured',metadata:{...d.metadata,instrument:'I',method:'M',date:'2026-10-13',operator:'O'}})");check('measurements do not auto unlock gates',m.evidenceStatus==='USER_DECLARED_MEASUREMENTS'&&!m.hardwareQualified&&!m.independentlyVerified&&m.gates.B==='BLOCKED');
for(const expr of ['QXAnalyticalValidation.statistics([1,NaN])','QXAnalyticalValidation.statistics([1,Infinity])','QXAnalyticalValidation.statistics([1e308,-1e308])','QXAnalyticalValidation.calibration([{concentration:1,response:1},{concentration:1,response:2},{concentration:1,response:3}])','QXAnalyticalValidation.calibration([{concentration:0,response:3},{concentration:1,response:2},{concentration:2,response:1}])','QXAnalyticalValidation.evaluate({...d,criteria:{minRepeats:2}})','QXAnalyticalValidation.evaluate({...d,criteria:{maxRsdPct:NaN}})','QXAnalyticalValidation.evaluate({...d,origin:"verified"})','QXAnalyticalValidation.evaluate({...d,schemaVersion:2})'])check('invalid inputs: '+expr,fails(expr));
fs.mkdirSync(root+'/validation/current',{recursive:true});fs.writeFileSync(root+'/validation/current/analytical-regression.json',JSON.stringify(checks,null,2));console.log('Analytical checks',checks.length,'failed',checks.filter(x=>!x.pass).length);if(checks.some(x=>!x.pass))process.exitCode=1;
