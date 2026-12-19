// Обратная загрузка настоящего браузерного экспорта из портативной сборки.
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchOptions} from './lib/browser.mjs';

const dist=new URL('../../dist/control_panel.html',import.meta.url);
const out=new URL('../../validation/current/',import.meta.url);
const errors=[];
const browser=await chromium.launch(launchOptions());
try {
  const context=await browser.newContext({acceptDownloads:true,locale:'ru-RU',offline:true});
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(dist.href);
  await page.waitForFunction(()=>window.__qxSessionRestored && window.XLSX && window.QXUserTables);
  const [download,sample]=await Promise.all([
    page.waitForEvent('download'),
    page.evaluate(()=>{
      const d=QXAnalyticalValidation.example();
      Object.assign(d.metadata,{analyte:'Контрольный пример № 7',instrument:'Учебный стенд',
        date:'2026-12-15',method:'Проверка • m/z',operator:'Тест'});
      d.massChecks[0].observedMz=28.0025;
      const sheets=QXUserTables.measurementSheets(d);
      if(!QXUserTables.write(sheets,'qx-sample.xlsx'))throw Error('Сбой выгрузки');
      return d;
    })
  ]);
  assert.equal(download.suggestedFilename(),'qx-sample.xlsx');
  const bytes=await fs.readFile(await download.path());
  assert.equal(bytes.readUInt32LE(0),0x04034b50);
  const {data,version,sheets,numericAlignment,rejected}=await page.evaluate(async encoded=>{
    const bytes=Uint8Array.from(atob(encoded),x=>x.charCodeAt(0));
    const data=await QXUserTables.read(new File([bytes],'qx-sample.xlsx'));
    const archive=XLSX.CFB.read(Array.from(bytes),{type:'array'});
    const xml=name=>{
      const entry=archive.FileIndex[archive.FullPaths.findIndex(p=>p.endsWith('/xl/'+name+'.xml'))];
      return new DOMParser().parseFromString(new TextDecoder().decode(new Uint8Array(entry.content)),'application/xml');
    };
    const cell=xml('worksheets/sheet2').querySelector('c[r="B2"]');
    const alignment=xml('styles').querySelectorAll('cellXfs > xf')[Number(cell.getAttribute('s'))].querySelector('alignment');
    const numericAlignment=[alignment.getAttribute('horizontal'),alignment.getAttribute('vertical')];
    const rejected=[];
    for (const [name,file] of [['extension',new File([bytes],'sample.txt')],
        ['size',new File([new Uint8Array(2000001)],'large.xlsx')]]) {
      try {await QXUserTables.read(file);}
      catch(e){if(e.message==='Invalid Excel import')rejected.push(name);else throw e;}
    }
    return {data,version:XLSX.version,sheets:XLSX.read(bytes,{type:'array'}).SheetNames,numericAlignment,rejected};
  },bytes.toString('base64'));
  assert.equal(version,'0.20.3');
  assert.deepEqual(sheets,['Описание','Шкала масс','Повторность','Извлечение','Калибровка','Холостые пробы','Перенос']);
  assert.deepEqual(data,sample);
  assert.deepEqual(numericAlignment,['right','center']);
  assert.deepEqual(rejected,['extension','size']);
  // Нажатие сразу после сдвига регулятора должно выгрузить уже новый спектр.
  await page.waitForFunction(()=>window.QXLastScientificLog&&document.getElementById('statusBox').classList.contains('done'));
  const release=JSON.parse(await fs.readFile(new URL('../../package.json',import.meta.url),'utf8')).version;
  const scans=[];
  for(const lang of ['ru','en']){
    const [saved,state]=await Promise.all([
      page.waitForEvent('download'),
      page.evaluate(lang=>{
        I18N.apply(lang);
        const change=(id,value,ev='input')=>{
          const e=document.getElementById(id);e.value=value;
          e.dispatchEvent(new Event(ev,{bubbles:true}));
        };
        const active=lang==='ru';
        change('ionEnergy',ionEnergyIndex(active?49:11));
        change('pressureExp',active?-6:-5);
        change('calibOffset',active?.5:.25);
        change('sourceModel',active?'provided':'ei-molecular-demo','change');
        document.getElementById('exportCsvBtn').click();
        const d=QXLastScientificLog,s=lastComputationResult.result.lastSpectrum;
        return {shared:s===d.scan,pressure:d.pressureTorr,energy:d.electronics.ionEnergyEV,method:d.scan.sourceModel,
          ion:d.scan.ions[0].mzMeasured,points:s.mzAxis.map((mz,i)=>[mz,s.spectrum[i]]),
          status:document.getElementById('statusBox').classList.contains('done')};
      },lang)
    ]);
    const payload=await fs.readFile(await saved.path());
    assert.ok(state.shared&&state.status);
    assert.equal(state.energy,lang==='ru'?49:11);
    assert.ok(Math.abs(state.pressure-(lang==='ru'?1e-6:1e-5))<1e-13);
    assert.equal(state.method,lang==='ru'?'provided':'ei-molecular-demo');
    const actual=await page.evaluate(encoded=>{
      const b=XLSX.read(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)),{type:'array'});
      const records=index=>XLSX.utils.sheet_to_json(b.Sheets[b.SheetNames[index]],{header:1,raw:true}).slice(1);
      const meta=Object.fromEntries(records(1));
      return {names:b.SheetNames,version:meta['Версия']||meta.Version,energy:meta['Энергия ионов, эВ']||meta['Ion energy, eV'],
        pressure:meta['Давление КМС, Торр']||meta['QMS pressure, Torr'],points:records(2),ion:records(3)[0][2]};
    },payload.toString('base64'));
    assert.deepEqual(actual.names,lang==='ru'?['Кинетика','Метаданные','Спектр','Ионы','Состав']:['Kinetics','Metadata','Spectrum','Ions','Composition']);
    assert.equal(actual.version,release);
    for(const field of ['energy','pressure','ion'])assert.equal(actual[field],state[field]);
    assert.equal(actual.points.length,600);
    assert.deepEqual(actual.points,state.points);
    scans.push({lang,sheets:actual.names,version:actual.version,energy:actual.energy,pressure:actual.pressure,points:actual.points.length,matched:true});
  }
  const safety=await page.evaluate(async()=>{
    const edit=QXMeasurementEditor,pass=QXPassportSession;
    const input=document.querySelector('[data-grid="repeatResponses"][data-row="0"][data-col="0"]');
    input.value='11 234,5';input.dispatchEvent(new Event('input',{bubbles:true}));
    const model=document.querySelector('[data-passport="pumpModel"]');
    model.value='Пользовательская запись';model.dispatchEvent(new Event('input',{bubbles:true}));
    const before=JSON.stringify([edit.state,pass.state]);
    document.getElementById('inletAutofill').click();
    const kept=JSON.stringify([edit.state,pass.state])===before;
    const origin=edit.state.base.origin,original=QXMeasurementGrid.dataset(edit.state);
    const book=XLSX.utils.book_new();
    for(const [name,rows] of QXUserTables.measurementSheets(original))XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet(rows),I18N.t(name));
    const file=()=>new File([XLSX.write(book,{bookType:'xlsx',type:'array'})],'test.xlsx');
    const en=await QXUserTables.read(file());
    const accepted=en.origin===origin&&en.repeatResponses[0]===11234.5;
    const rejected=[];
    for(const [type,v] of [['b',true],['d',new Date(2026,1,20)],['s','0x11'],['e',7]]){
      book.Sheets.Repeatability.A2={t:type,v};
      await edit.importFile({files:[file()]});
      if(JSON.stringify([edit.state,pass.state])===before&&document.getElementById('analyticalPasteStatus').textContent.includes('A2'))rejected.push(type);
    }
    return {kept,accepted,rejected};
  });
  assert.deepEqual(safety,{kept:true,accepted:true,rejected:['b','d','s','e']});
  assert.deepEqual(errors,[]);
  const report={pass:true,version,scans,safety,sheets,numericAlignment,rejected,offline:true,bytes:bytes.length,
    roundTrip:'synthetic',massChecks:data.massChecks.length,observedMz:data.massChecks[0].observedMz,
    htmlSha256:createHash('sha256').update(await fs.readFile(dist)).digest('hex')};
  await fs.mkdir(out,{recursive:true});
  await fs.writeFile(new URL('workbook.json',out),JSON.stringify(report,null,2)+'\n');
  console.log('Автономный XLSX, SheetJS '+version+', листов '+sheets.length+', все поля совпали.');
} finally {await browser.close();}

