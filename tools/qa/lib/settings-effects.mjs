/** Некоторые кнопки оставляют текст страницы без изменений. Измеряем результат
 * в настройках и в сериях двух графиков, для каждого прогона — чистое хранилище. */
import {writeFile} from 'node:fs/promises';

export async function checkSettings(browser,app,check){
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  page.setDefaultTimeout(90000);
  const errors=[],rows=[];
  page.on('pageerror',e=>errors.push(e.message));
  const verify=(control,pass,report)=>{
    rows.push({control,pass:!!pass,report});
    check(control,pass,report);
  };
  try{
    await page.goto(app);
    await page.waitForFunction(()=>window.__qxSessionRestored);
    const deviceCases=await page.evaluate(()=>[
      [{hardwareConcurrency:8},false],
      [{hardwareConcurrency:8,deviceMemory:4},true],
      [{hardwareConcurrency:4,deviceMemory:8},true],
      [{hardwareConcurrency:8,deviceMemory:8,userAgent:'Mobile'},true],
      [{hardwareConcurrency:8,deviceMemory:8},false],
      [{},false]
    ].map(([info,expected])=>({info,expected,result:detectWeakDevice(info)})));
    verify('quality selection',deviceCases.every(r=>r.result.weak===r.expected)&&deviceCases[0].result.mem===null,deviceCases);
    await page.locator('#reactionSet').selectOption('n2_ionization');
    await page.locator('[data-page=page-settings]').click();
    for(const [id,value] of [['themeLightBtn','light'],['themeDarkBtn','dark']]){
      await page.locator('#'+id).click();
      const themes=await page.evaluate(()=>[
        document.documentElement.dataset.theme,SettingsStore.get().theme,
        JSON.parse(localStorage.getItem('quadrex.settings.v1')).theme
      ]);
      verify(id,themes.every(v=>v===value),themes);
    }
    for(const [id,key] of [['settingsShadowToggle','shadows'],['settingsAAToggle','aa'],['perfAutoToggle','perfAuto']]){
      const state=await page.evaluate(([id,key])=>{
        const el=$(id);
        const read=()=>[el.checked,SettingsStore.get()[key],
          JSON.parse(localStorage.getItem('quadrex.settings.v1'))[key],
          key==='shadows'?$('vis_shadows').checked:el.checked];
        const before=read(); el.click();
        const after=read(); el.click();
        return {before,after,back:read()};
      },[id,key]);
      verify(id,state.after.every(x=>x===!state.before[0])&&state.back.every(x=>x===state.before[0]),state);
    }
    await page.evaluate(()=>{
      const master=$('inletApply3d');if(!master.checked)master.click();
      QXInlets.select('A');QXInlets.sync();
      document.querySelectorAll('#page-settings details').forEach(d=>d.open=true);
      QXEngineeringPlots.sync();
    });
    await page.locator('#analyticalPlotBuild').click();
    const plots=await page.evaluate(()=>({
      built:QXEngineeringPlots.built,
      charts:['analyticalCalibrationChart','analyticalRepeatChart'].map(id=>{
        const c=$(id);
        return {id,hasData:!!c._qxHasData,width:c.width,height:c.height,series:c._lastArgs?.series?.length};
      })
    }));
    verify('analyticalPlotBuild',plots.built&&plots.charts.every(c=>c.hasData&&c.width>0&&c.height>0&&c.series>0),plots);
    const mobile=await browser.newPage({userAgent:'QUADREX QA Mobile'});
    try{
      mobile.on('pageerror',e=>errors.push(e.message));
      await mobile.goto(app);
      await mobile.waitForFunction(()=>window.__qxSessionRestored);
      const before=await mobile.evaluate(()=>{
        const wasOn=$('perfModeToggle').checked&&$('perfAutoToggle').checked;
        $('perfModeToggle').click();
        return wasOn;
      });
      await mobile.reload();await mobile.waitForFunction(()=>window.__qxSessionRestored);
      const after=await mobile.evaluate(()=>[SettingsStore.get().perfMode,SettingsStore.get().perfAuto,
        $('perfModeToggle').checked,$('perfAutoToggle').checked]);
      verify('manual quality persists',before&&after.every(x=>x===false),{before,after});
    }finally{await mobile.close();}
    verify('errors',errors.length===0,errors);
  }finally{
    await page.close();
    const file=new URL('../../../validation/current/settings-effects.json',import.meta.url);
    await writeFile(file,JSON.stringify(rows,null,2)+'\n');
  }
}
