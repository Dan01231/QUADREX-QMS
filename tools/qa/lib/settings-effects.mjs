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
    // При одинаковой расчётной плотности 1× смена режима должна завершать
    // адаптацию даже до отпускания кнопки мыши. От видеодрайвера не зависим.
    const density=await page.evaluate(()=>{
      const old=SettingsStore.get().pixelRatio;
      const gl={MAX_VIEWPORT_DIMS:1,MAX_RENDERBUFFER_SIZE:2,
        getParameter:k=>k===1?[1024,1024]:1024,getContextAttributes:()=>({antialias:false})};
      const renderer={domElement:{style:{}},capabilities:{maxTextureSize:1024,getMaxAnisotropy:()=>4},
        shadowMap:{enabled:false},getContext:()=>gl,
        setDrawingBufferSize(w,h,s){this.domElement.width=Math.floor(w*s);this.domElement.height=Math.floor(h*s);}};
      try{
        SettingsStore.set('pixelRatio','auto');
        const api=QXGraphics.attach(renderer,{pixelRatio:'auto'},QXGraphics.profile({quality:'auto'}));
        api.resize(1024,640);
        for(let k=1;k<=23;k++)api.tick(60*k,true);
        const during=api.status();
        SettingsStore.set('pixelRatio',1);
        api.resize(1024,640);api.tick(2000,false);
        const after=api.status();
        return {during:during.width,after:after.width,height:after.height,moving:after.moving,
          needsFrame:api.needsFrame(2100)};
      }finally{
        SettingsStore.set('pixelRatio',old);
        QXGraphics.showFrame(null);
      }
    });
    verify('restore native resolution after a moving frame',density.during<1024&&
      density.after===1024&&density.height===640&&!density.moving&&!density.needsFrame,density);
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
        $('qualityMedium').click();
        return wasOn&&SettingsStore.get().quality==='medium';
      });
      await mobile.reload();await mobile.waitForFunction(()=>window.__qxSessionRestored);
      const after=await mobile.evaluate(()=>[SettingsStore.get().perfMode,SettingsStore.get().perfAuto,
        $('perfModeToggle').checked,$('perfAutoToggle').checked]);
      const persisted=await mobile.evaluate(()=>SettingsStore.get().quality==='medium'&&
        $('qualityMedium').checked&&$('qualityPreset3d').value==='medium');
      verify('manual quality persists',before&&after.every(x=>x===false)&&persisted,{before,after,persisted});
      const profiles=await mobile.evaluate(()=>{
        const read=level=>{
          const s=SettingsStore.get(),p=QXGraphics.profile(s);
          const saved=JSON.parse(localStorage.getItem('quadrex.settings.v1'));
          const control=document.querySelector('.qx-presets input:checked');
          return p.mode===level && control.value===p.level && saved.quality===level &&
            $('qualityPreset3d').value===level && $('perfAutoToggle').checked===(level==='auto') &&
            s.shadows===(p.level!=='low') && s.aa===!['low','ultra'].includes(p.level) &&
            s.pixelRatio==='auto' && s.perfMode===(p.level==='low');
        };
        const result={};
        for(const radio of document.querySelectorAll('.qx-presets input')){
          radio.click();
          const p=QXGraphics.profile(SettingsStore.get());
          result[radio.value]={sync:read(radio.value),pixels:p.pixels,detail:p.detail,shadow:p.shadow};
        }
        const quick=$('qualityPreset3d');
        quick.value='auto';quick.dispatchEvent(new Event('change',{bubbles:true}));
        return {result,auto:read('auto')&&SettingsStore.get().perfMode};
      });
      verify('3D presets',profiles.auto&&['low','medium','high','ultra'].every((name,i)=>{
        const p=profiles.result[name];
        return p?.sync&&p.detail===i&&p.shadow===512*2**i&&p.pixels===[1050000,2073600,3686400,8294400][i];
      }),profiles);
    }finally{await mobile.close();}
    verify('errors',errors.length===0,errors);
  }finally{
    await page.close();
    const file=new URL('../../../validation/current/settings-effects.json',import.meta.url);
    await writeFile(file,JSON.stringify(rows,null,2)+'\n');
  }
}
