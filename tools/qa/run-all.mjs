/** Выполняем все независимые проверки, даже если один из этапов завершился ошибкой.
 * Для браузерных тестов нужен сервер из корня Project на 127.0.0.1:8971. */
import {sourceHash as hashProgram} from './lib/source-hash.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const root=fileURLToPath(new URL('../../',import.meta.url));
process.chdir(root);
const out=path.join(root,'validation/current');
fs.mkdirSync(out,{recursive:true});
const source='http://127.0.0.1:8971/index.html';
const read=name=>JSON.parse(fs.readFileSync(path.join(out,name),'utf8'));
const only=process.env.QX_STAGES?new RegExp(process.env.QX_STAGES):null;
const sourceHash=hashProgram(), results=[], order=[];

function run(name,file,env={},timeout=3600000){
  order.push(name);
  if(only&&!only.test(name))return;
  const start=Date.now(), log=fs.openSync(path.join(out,name+'.log'),'w');
  let child;
  try{
    child=spawnSync(process.execPath,[file],{
      cwd:root,env:{...process.env,QUADREX_TEST_URL:'',...env},stdio:['ignore',log,log],timeout
    });
    if(child.error)fs.writeSync(log,'\n'+child.error.message+'\n');
  }finally{fs.closeSync(log);}
  const item={test:name,exit:child.status??1,seconds:+((Date.now()-start)/1000).toFixed(2),error:child.error?.message};
  results.push(item);
  console.log(item.exit?'FAIL':'PASS',name,item.seconds+'s');
}

const numeric=[
  'run-tests','engineering-regression','inlet-regression','network-regression',
  'unified-regression','analytical-regression','ux-regression','table-regression',
  'passport-regression','final-regression','design-review-regression','hardware-review-regression',
  'inlet-loading-regression','inlet-session-regression','inlet-bc-regression',
  'sample-programs','refractory-geometry','stress/stress','stress/extended'
];
for(const file of numeric)run('numeric-'+file.replaceAll('/','-'),'tests/'+file+'.mjs');
run('build','tools/build.mjs');
run('workbook','tools/qa/verify-workbook.mjs');
run('closed-walls','tools/qa/closed-walls.cjs');
for(const mode of 'ABCD')run('geometry-'+mode,'tools/vision/render.mjs',{QX_INLET_MODE:mode,NORENDER:'1'});

for(const [name,url] of [['source',source],['dist','http://127.0.0.1:8971/dist/control_panel.html']]){
  const dir=path.join(out,name+'-browser');
  fs.mkdirSync(dir,{recursive:true});
  run('browser-'+name,'tests/sample-programs-browser.mjs',{QUADREX_TEST_URL:url,QX_TEST_OUT:dir});
}
run('webgl-audit','tools/qa/visual-audit.mjs');
run('geometry-metrology','tools/qa/current-assembly.mjs');
run('geometry-source','tools/qa/current-assembly.mjs',{QUADREX_TEST_URL:source});
run('prepared-solids','tools/qa/verify-solids.mjs');
run('mesh-audit','tools/qa/mesh-audit.mjs');
run('internal-connections','tools/qa/internal-connections.mjs');
run('pump-routing','tools/qa/pump-routing.mjs');
run('sample-loading','tests/inlet-loading-browser.mjs');
run('ui-session','tools/qa/ui-session.mjs');
run('exhibits','tools/qa/exhibits.mjs');
run('ui-audit','tools/qa/ui-audit.mjs',{},6000000);
run('component-sizing','tools/engineering/component-sizing.mjs');
run('offline-details','tools/qa/inspection-details.mjs');
run('chart-stress','tests/stress/chart-stress.mjs',{QUADREX_TEST_URL:'http://127.0.0.1:8971'});

if(hashProgram()!==sourceHash){
  throw new Error('В ходе проверки изменились исходники или код проверок. Матрица не обновлена. Повторите полный запуск.');
}
const destination=path.join(out,'test-matrix.json');
let all=results;
if(only&&!results.length)throw new Error('QX_STAGES не выбрал ни одной проверки');
if(only&&fs.existsSync(destination)){
  const previous=read('test-matrix.json');
  if(previous.sourceHash===sourceHash){
    const retained=previous.results.filter(row=>order.includes(row.test)&&!results.some(item=>item.test===row.test));
    all=retained.concat(results).sort((a,b)=>order.indexOf(a.test)-order.indexOf(b.test));
  }
}
const measured=['geometry-metrology','geometry-source'].every(k=>all.some(r=>r.test===k&&!r.exit));
let sameDimensions=null;
if(measured){
  const dimensions=x=>x.rows.map(row=>[row.mode,row.actual,row.dims,row.surfaces]);
  sameDimensions=isDeepStrictEqual(dimensions(read('assembly-source.json')),dimensions(read('assembly-standalone.json')));
}
const matrix={sourceHash,complete:isDeepStrictEqual(all.map(r=>r.test),order),sameDimensions,
  results:all,passed:all.filter(r=>!r.exit).length,failed:all.filter(r=>r.exit).length};
fs.writeFileSync(destination,JSON.stringify(matrix,null,2)+'\n');
console.log(matrix.passed+'/'+order.length,'совпадение размеров',sameDimensions);
if(results.some(r=>r.exit)||sameDimensions===false)process.exitCode=1;
