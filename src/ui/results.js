/* Два опыта одной химической системы. Снимок существует только в этой
   вкладке. Точки расчёта, журнал, файл Excel и сохранённый сеанс независимы. */
window.QXResults=(()=>{
  const tr=(ru,en)=>window.I18N?.lang==='en'?en:ru;
  const fmt=(v,n=6)=>Number(v).toLocaleString(tr('ru-RU','en-US'),{maximumFractionDigits:n,useGrouping:true});
  const charts=['kineticsChart','spectrumChart'];
  const pin=$('freezeRun'),status=$('statusBox'),dialog=$('saveResultDialog');
  let baseline=null,current=null,afterRun=null,viewToken=0;
  const isStale=()=>status.classList.contains('stale');
  const running=()=>status.classList.contains('running');
  const schema=()=>JSON.stringify([currentKey,Object.entries(REACTION_DB[currentKey]?.species||{}).map(([k,s])=>[k,s.display,s.charge])]);
  const trUnit=(value,unit,en)=>fmt(value)+'\u00a0'+tr(unit,en);
  const controls=()=>JSON.stringify(Array.from(document.querySelectorAll('#simInputs input, #simInputs select'),el=>
    [el.id,el.type==='checkbox'?el.checked:el.value]));
  function summary(c){
    const d=c.log;
    return {temperature:d.temperature,tmax:d.tmax,t:d.extractApplied?d.text_:d.tmax,
      initial:c.result.order.map(k=>[d.sys.species[k].display,c.result.y[k][0]]),
      frac:d.scanFrac,pressure:d.pressureTorr,e:{...d.electronics},
      sample:d.extractApplied?d.sys.species[d.species]?.display||d.species:null,
      sampled:d.extractApplied?d.fraction:null,duration:d.extractApplied&&d.continuous?d.durApplied:0,
      rates:d.sys.reactions.map(r=>[r.k,+r.ea||0]),
      efficiency:Object.entries(c.ionEff||{}).map(([k,v])=>[d.sys.species[k]?.display||k,v])};
  }
  function describe(s,other,id){
    const k=trUnit(s.temperature,'К','K');
    if(!other||s.temperature!==other.temperature)return k;
    if(s.tmax!==other.tmax)return 't = '+trUnit(s.tmax,'с','s');
    if(s.sample!==other.sample)return s.sample?tr('отбор ','sample ')+s.sample:tr('без отбора','no sampling');
    if(s.t!==other.t)return tr('отбор ','sample at ')+trUnit(1000*s.t,'мс','ms');
    if(s.duration!==other.duration)return s.duration?tr('за ','over ')+trUnit(1000*s.duration,'мс','ms'):tr('мгновенный отбор','instant sampling');
    if(s.sampled!==other.sampled)return tr('отбор ','sample ')+fmt(100*s.sampled)+'%';
    const diff=s.initial.findIndex((pair,i)=>pair[1]!==other.initial[i]?.[1]);
    if(diff!==-1)return s.initial[diff][0]+' '+trUnit(s.initial[diff][1],'моль/л','mol/L');
    for(let i=0;i<s.rates.length;i++){
      const r=s.rates[i],b=other.rates[i];
      if(!b)continue;
      if(r[0]!==b[0])return 'k'+(i+1)+' = '+fmt(r[0]);
      if(r[1]!==b[1])return 'Eₐ ('+(i+1)+') '+trUnit(r[1],'кДж/моль','kJ/mol');
    }
    if(id==='spectrumChart'){
      if(s.e.sourceModel!==other.e.sourceModel)return s.e.sourceModel==='provided'?tr('заданные ионы','provided ions'):
        s.e.sourceModel==='demo-protonation'?'[M+H]⁺':'EI';
      const eff=s.efficiency.find((it,i)=>it[1]!==other.efficiency[i]?.[1]);
      if(eff)return tr('ионизация ','ionization ')+eff[0]+' '+fmt(eff[1]);
      if(s.e.ionEnergyEV!==other.e.ionEnergyEV)return formatIonEnergy(s.e.ionEnergyEV);
      if(s.pressure!==other.pressure)return s.pressure.toExponential(1).replace('.',tr(',','.'))+tr(' Торр',' Torr');
      if(s.frac!==other.frac)return tr('развёртка ','scan ')+fmt(100*s.frac,2)+'%';
      if(s.e.calibOffset!==other.e.calibOffset)return tr('смещение ','offset ')+fmt(s.e.calibOffset);
      if(s.e.calibSlopePpm!==other.e.calibSlopePpm)return fmt(s.e.calibSlopePpm)+' ppm';
      if(s.e.rfNoisePct!==other.e.rfNoisePct)return tr('шум ВЧ ','RF noise ')+fmt(s.e.rfNoisePct)+'%';
      if(s.e.detNoisePct!==other.e.detNoisePct)return tr('шум детектора ','detector noise ')+fmt(s.e.detNoisePct)+'%';
    }
    return k;
  }
  function comparison(id){
    if(!baseline||!current||!charts.includes(id))return false;
    return baseline.token!==current.token||
      (id==='spectrumChart'&&baseline.scan!==current.scan);
  }
  function descriptions(id){
    const now=describe(current.info,baseline.info,id),old=describe(baseline.info,current.info,id);
    return [tr('Сейчас','Current')+' · '+now,tr('Зафиксировано','Pinned')+' · '+old];
  }
  // Если концентрации двух веществ в точности совпали, рисуем
  // общую линию попеременно их цветами, не раздвигая точки по вертикали.
  function distinguish(series,reference){
    const groups=[];
    for(const s of series){
      const d=s.data;
      const group=groups.find(g=>g[0].data.length===d.length&&
        d.every((v,i)=>v.x===g[0].data[i].x&&v.y===g[0].data[i].y));
      if(group)group.push(s);else groups.push([s]);
    }
    for(const group of groups){
      if(group.length<2)continue;
      const length=reference?6:8;
      group.forEach((s,i)=>{
        s.dash=[length,(length+(reference?5:0))*group.length-length];
        s.dashOffset=-i*(length+(reference?5:0));
      });
    }
    return series;
  }
  function seriesFor(id,series){
    if(!comparison(id))return series;
    // Храним исходные ряды в _lastArgs. Каждая отрисовка получает ровно
    // одну копию опорных кривых, в том числе при увеличении и экспорте.
    const first=baseline.traces[id].map(s=>({...s,reference:true,dash:[6,5]}));
    return [...distinguish(first,true),...distinguish(series.map(s=>({...s,dash:[]})),false)];
  }
  function pngLegend(id,legend){
    if(!comparison(id))return legend;
    const labels=descriptions(id);
    const ink=themeColor('--text-primary');
    return [{label:labels[0],color:ink,dash:[]},{label:labels[1],color:ink,dash:[6,5]},
      ...legend.map(s=>({...s,dash:[]}))];
  }
  function renderKey(id){
    const host=$(id==='kineticsChart'?'kineticsKey':'spectrumKey');
    host.replaceChildren();host.hidden=true;
    if(!current||!baseline)return;
    const key=(txt,cls)=>{
      const span=document.createElement('span');span.className=cls;span.textContent=txt;host.appendChild(span);
    };
    if(comparison(id)){
      const [now,old]=descriptions(id);
      key(now,'run-now');key(old,'run-before');
      if(id==='spectrumChart'&&!(baseline.traces[id].length&&current.hasIons)){
        key(tr('В одном из опытов нет ионов.','One run has no ions.'),'run-info');
      }
    }else if(id==='kineticsChart'){
      key(tr('Зафиксировано','Pinned')+' · '+describe(baseline.info,null,id),'run-before');
      key(tr('Измените параметры и запустите расчёт для сравнения.','Change settings and run again to compare.'),'run-info');
    }
    host.hidden=!host.childElementCount;
  }
  function renderSolver(){
    const host=$('solverDetails');
    host.hidden=!current;
    if(!current)return;
    const s=current.counts;
    const methods=[];
    if(s.rk4)methods.push(tr('РК4','RK4'));
    if(s.rosenbrock)methods.push('ROS2');
    $('solverCaption').textContent=tr('Закон действующих масс','Law of mass action')+' · '+methods.join(' + ');
    const details=[];
    if(s.rk4)details.push(tr('РК4','RK4')+' — '+fmt(s.rk4));
    if(s.rosenbrock)details.push(tr('ROS2 (метод Розенброка)','ROS2 (Rosenbrock)')+' — '+fmt(s.rosenbrock));
    $('stepDetails').textContent=tr('Принято шагов — ','Accepted steps — ')+fmt(s.accepted)+'. '+details.join(', ')+
      '. '+tr('Отклонено — ','Rejected — ')+fmt(s.rejected)+'.';
  }
  function pendingNote(){
    if(!current)return '';
    const info=current.info,T=+$('temperature').value,t=+$('tmax').value;
    if(info.temperature!==T)
      return tr('Расчёт выполнен при ','Run completed at ')+trUnit(info.temperature,'К','K')+tr('. Вы выбрали ','. You selected ')+trUnit(T,'К','K')+'.';
    if(info.tmax!==t)
      return tr('На графике ','Chart covers ')+trUnit(info.tmax,'с','s')+tr('. Введено ','. Entered ')+trUnit(t,'с','s')+'.';
    return tr('Параметры изменились. На графике остался предыдущий расчёт.','Settings have changed. The chart shows the previous run.');
  }
  function updateUI(){
    const b=!!baseline;
    pin.disabled=running()||(!b&&(!current||isStale()));
    pin.setAttribute('aria-pressed',String(b));
    pin.querySelector('span').textContent=b?tr('Снять фиксацию','Unpin result'):tr('Зафиксировать результат','Pin result');
    pin.title=b?tr('Оставить только текущий расчёт','Show the current run only'):
      tr('Сравнить графики со следующим расчётом той же системы','Compare both charts with the next run of this system');
    const note=$('pendingParams');
    note.hidden=!isStale()||!current;note.textContent=note.hidden?'':pendingNote();
    $('mobileRun').disabled=running();
    $('mobileRun').querySelector('span').textContent=running()?tr('Расчёт…','Running…'):tr('Рассчитать','Run');
    $('exportCsvBtn').title=b?tr('Таблицы текущего расчёта без опорных кривых','Current run without reference curves'):
      tr('Кинетика, условия расчёта, спектр, ионы и состав смеси','Kinetics, settings, spectrum, ions and composition');
  }
  function redraw(){
    for(const id of charts){
      renderKey(id);
      const el=$(id),a=el._lastArgs;
      if(a)drawLineChart(el,a.series,a.xLabel,a.yLabel,a.vLine,a.fillArea,a.markers);
    }
  }
  pin.addEventListener('click',()=>{
    flushSpectrumRedraw();
    if(running()||!current)return;
    if(baseline)baseline=null;
    else if(!isStale()){
      const traces={};
      for(const id of charts){
        const args=$(id)._lastArgs;
        if(!args)return;
        traces[id]=args.series.map(s=>({label:s.label,color:s.color,data:s.data.map(p=>({x:p.x,y:p.y}))}));
      }
      baseline={token:current.token,scan:current.scan,info:current.info,family:schema(),traces};
    }
    updateUI();redraw();
  });
  function begin(){
    afterRun=null;
    if(baseline&&baseline.family!==schema()){
      baseline=null;charts.forEach(renderKey);
      showToast(tr('Выбрана другая система. Сравнение завершено.','Different system selected. Comparison ended.'),'info');
    }
    updateUI();
  }
  function committed(c,live=false){
    if(!c?.log)return;
    const previous=current;
    const scan=JSON.stringify([c.log.pressureTorr,c.log.scanFrac,c.log.electronics]);
    current={token:live&&previous?previous.token:++viewToken,scan,info:live&&previous?
      {...previous.info,frac:c.log.scanFrac,pressure:c.log.pressureTorr,e:{...c.log.electronics}}:summary(c),
      counts:c.result.diagnostics.totals,hasIons:!!c.log.scan.ions.length};
    window.QXFlow?.sync(c.log);
    renderSolver();updateUI();
    if(baseline)redraw();
    if(live||!afterRun)return;
    const job=afterRun;afterRun=null;
    if(job.input===controls())job.save();
    else showToast(tr('Параметры снова изменились. Файл не сохранён.','Settings changed again. No file was saved.'),'info');
  }
  function failed(){
    afterRun=null;current=null;
    window.QXFlow?.reset();renderSolver();updateUI();charts.forEach(renderKey);
  }
  function requestPng(id,save){
    flushSpectrumRedraw();
    if(!current||running()||dialog.open)return;
    if(!isStale()){save();return;}
    const token=current.token;
    const title=id==='kineticsChart'?tr('Какой график сохранить?','Which chart should be saved?'):
      tr('Какой спектр сохранить?','Which spectrum should be saved?');
    $('saveResultTitle').textContent=title;
    $('saveResultNote').textContent=pendingNote();
    const caption=id==='kineticsChart'?tr('Сохранить график','Save chart'):tr('Сохранить спектр','Save spectrum');
    $('pngPrevious').textContent=caption+(current.info.temperature!==+$('temperature').value?
      tr(' при ',' at ')+trUnit(current.info.temperature,'К','K'):tr(' без пересчёта',' without recalculating'));
    dialog.returnValue='cancel';
    dialog.addEventListener('close',()=>{
      if(!current||current.token!==token||running())return;
      if(dialog.returnValue==='previous')save();
      if(dialog.returnValue==='update'){
        run();
        afterRun={input:controls(),save};
      }
    },{once:true});
    dialog.showModal();
  }
  function gotoSection(results){
    const focus=results?$('title-kineticsChart'):$('simInputs');
    focus.focus({preventScroll:true});
    (results?$('kineticsPanel'):$('simInputs')).scrollIntoView({block:'start',behavior:'instant'});
  }
  $('gotoInputs').addEventListener('click',()=>gotoSection(false));
  $('gotoCharts').addEventListener('click',()=>gotoSection(true));
  $('mobileRun').addEventListener('click',()=>{
    if(running())return;
    $('runBtn').click();
    gotoSection(true);
  });
  window.addEventListener('i18n:changed',()=>{renderSolver();updateUI();charts.forEach(renderKey)});
  return {begin,committed,failed,seriesFor,comparison,requestPng,pngLegend,
    stale(){queueMicrotask(updateUI);}};
})();
window.__QX_DONE = (window.__QX_DONE || []).concat("src/ui/results.js");
