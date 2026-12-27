/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* Экспортирует только рассчитанное состояние. Считывание полей интерфейса здесь
   смешало бы предыдущую кинетику с ещё не запущенным сценарием. */
function kineticsWorkbook(current,stale){
  const {sys,result,log:d,vacuum,ionEff}=current, s=result.lastSpectrum;
  const en=window.I18N?.lang==="en",loc=(ru,english)=>en?english:ru;
  const tr=t=>en?I18N.t(t):t;
  const wb=XLSX.utils.book_new();
  function sheet(name,rows,widths){
    const ws=XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"]=widths.map(wch=>({wch}));
    XLSX.utils.book_append_sheet(wb,ws,name);
  }
  const keys=result.order, mol=loc("моль/л","mol/L");
  const data=[[loc("Время (с)","Time (s)"),...keys.map(k=>sys.species[k].display+" ("+mol+")")]];
  for(let i=0;i<result.t.length;i++)data.push([result.t[i],...keys.map(k=>result.y[k][i])]);
  sheet(loc("Кинетика","Kinetics"),data,data[0].map(h=>Math.min(54,Math.max(20,h.length+4))));
  const e=d.electronics;
  const meta=[
    [loc("Параметр","Parameter"),loc("Значение","Value")],
    [loc("Версия","Version"),window.QX_VERSION],
    [loc("Химическая система","Chemical system"),tr(sys.name)],
    [loc("Состояние расчёта","Calculation status"),stale
      ?loc("Параметры реактора изменены. Выгружен последний расчёт.","Reactor settings changed. The last completed run is shown.")
      :loc("Завершён","Completed")],
    [loc("Температура реактора, К","Reactor temperature, K"),d.temperature],
    [loc("Время расчёта, с","Simulation time, s"),d.tmax],
    [loc("Срез состава, с","Sample time, s"),d.extractApplied?d.text_:d.tmax],
    [loc("Отбор","Sampling"),d.extractApplied?tr(d.continuous?"Непрерывный":"Мгновенный"):loc("Не выполнялся","None")],
    ...(d.extractApplied?[
      [loc("Компонент отбора","Sampled species"),sys.species[d.species].display],
      [loc("Доля отбора, %","Extraction fraction, %"),d.fraction*100],
      [loc("Длительность отбора, с","Sampling duration, s"),d.durApplied]
    ]:[]),
    [loc("Давление КМС, Торр","QMS pressure, Torr"),d.pressureTorr],
    [loc("Пропускание вакуумного тракта","Vacuum transmission"),vacuum.transmission],
    [loc("Энергия ионов, эВ","Ion energy, eV"),e.ionEnergyEV],
    [loc("Линия сканирования, %","Scan line, %"),d.scanFrac*100],
    [loc("Шум ВЧ, %","RF noise, %"),e.rfNoisePct],
    [loc("Шум детектора, %","Detector noise, %"),e.detNoisePct],
    [loc("Сдвиг шкалы m/z","m/z offset"),e.calibOffset],
    [loc("Наклон шкалы, ppm","Scale slope, ppm"),e.calibSlopePpm],
    [loc("Модель источника","Source model"),s.sourceModel],
    [loc("Точек спектра","Spectrum points"),s.ions.length?s.mzAxis.length:0],
    [loc("Разрешающая способность","Resolving power"),s.resolution??"—"],
    [loc("Метод","Method"),result.method],
    [loc("Интегратор","Integrator"),JSON.stringify(result.diagnostics||{})],
    [loc("Параметры расчёта пика","Peak simulation settings"),JSON.stringify(s.numericalSettings||{})],
    [loc("Ограничения","Limitations"),loc("Расчётный спектр. Ионизация и фрагментация не калиброваны.","Simulated spectrum. Ionization and fragmentation are uncalibrated.")],
    ...(s.warnings||[]).map(w=>[loc("Предупреждение","Warning"),tr(w)]),
    ...(s.ions||[]).map(io=>[loc("Изотопные вероятности","Isotope probabilities")+" · "+io.label,JSON.stringify(io.isotopeMetadata??null)])
  ];
  sheet(loc("Метаданные","Metadata"),meta,[42,88]);
  const spectrum=[["m/z",loc("Интенсивность, отн. ед.","Intensity, a.u.")]];
  // При отсутствии ионов [0, 1] задаёт границы пустого холста, а не две точки спектра.
  if(s.ions.length){
    for(let i=0;i<s.mzAxis.length;i++)spectrum.push([s.mzAxis[i],s.spectrum[i]]);
  }else spectrum.push([loc("Ионы отсутствуют в выбранной модели.","No ions in this model.")]);
  sheet(loc("Спектр","Spectrum"),spectrum,[36,32]);
  const ionRows=[[
    loc("Ион","Ion"),loc("Исходное m/z","Original m/z"),loc("Модельное m/z","Simulated m/z"),
    loc("До фильтра, отн. ед.","Before filter, a.u."),loc("Режим","Mode"),
    loc("ВЧ, В (амплитуда)","RF, V (peak)"),loc("Постоянное, В","DC, V"),loc("Периоды ВЧ","RF cycles"),loc("Пролётная оценка R","Flight-time R estimate")
  ]];
  for(const io of s.ions){
    const mode=io.guideMode?loc("Ионопровод","Ion guide"):io.outOfRange?loc("Вне диапазона ВЧ","Outside RF range"):
      io.registered?loc("Фильтрация","Mass filtering"):loc("Вне зоны устойчивости","Outside stability region");
    ionRows.push([tr(io.label),io.mz,io.mzMeasured,io.inten,mode,io.guideMode?null:io.op?.V??null,io.guideMode?null:io.op?.U??null,io.nCycles,io.guideMode?null:io.rTheor]);
  }
  sheet(loc("Ионы","Ions"),ionRows,[28,20,21,27,28,22,22,20,26]);
  sheet(loc("Состав","Composition"),[
    [loc("Частица","Species"),loc("Начальная, ","Initial, ")+mol,loc("В срезе, ","Sample, ")+mol,loc("Настройка ионизации, доля","Ionization setting, fraction")],
    ...keys.map(k=>[sys.species[k].display,result.y[k][0],d.snap[k],ionEff[k]??null])
  ],[30,24,24,34]);
  return wb;
}
$("exportCsvBtn").addEventListener("click",()=>{
  flushSpectrumRedraw();
  if(!lastComputationResult?.log)return;
  if(typeof XLSX==="undefined"){
    showToast("Библиотека XLSX не загружена: выгрузка в Excel недоступна","error");
    return;
  }
  try{
    const stale=$("statusBox").classList.contains("stale");
    const book=kineticsWorkbook(lastComputationResult,stale);
    XLSX.writeFile(book,"QUADREX_"+Date.now()+".xlsx",{compression:true});
    showToast(stale?(window.I18N?.lang==="en"?"Saved the last completed run. The new reactor settings have not been applied.":"Сохранён последний расчёт. Новые параметры реактора ещё не применены."):"Данные успешно экспортированы в Excel",stale?"info":"success");
  }catch(error){
    showToast(window.I18N?.lang==="en"?"Could not save the workbook.":"Не удалось сохранить книгу Excel.","error");
    console.error(error);
  }
});

function downloadCanvasAsPng(canvasId, filename) {
  const canvas = $(canvasId);
  const a = canvas._lastArgs;
  try{

  // 1. Временно увеличиваем разрешение холста в 4 раза и перерисовываем
  canvas._exportDpr = 4;
  if (a) drawLineChart(canvas, a.series, a.xLabel, a.yLabel, a.vLine, a.fillArea, a.markers);
  if (canvasId === "stabilityChart") drawStabilityDiagram();

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = canvas.width;
  const ratio=canvas.width/Math.max(1,canvas.getBoundingClientRect().width);
  let legend=a?.series?.filter(s=>s.label).map(s=>({label:String(s.label),color:s.color,dash:s.dash||[]}))||[];
  if(window.QXResults)legend=window.QXResults.pngLegend(canvasId,legend);
  const measure=tempCanvas.getContext('2d');measure.font=`${13*ratio}px Arial`;
  const rows=[];let row=[],used=0;const available=tempCanvas.width-48*ratio;
  for(const item of legend){let label=item.label;while(measure.measureText(label).width>available-54*ratio&&label.length>3)label=label.slice(0,-2)+'…';const width=measure.measureText(label).width+54*ratio;if(row.length&&used+width>available){rows.push(row);row=[];used=0;}row.push({...item,label,width});used+=width;}if(row.length)rows.push(row);
  tempCanvas.height=canvas.height+(rows.length?18+26*rows.length:0)*ratio;
  const ctx = tempCanvas.getContext('2d');
  
  // 2. Заливаем фон цветом панели
  ctx.fillStyle = themeColor('--bg-panel'); 
  ctx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
  // Отключаем сглаживание для максимальной четкости (опционально, но помогает)
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, 0, 0);
  ctx.font=`${13*ratio}px Arial`;ctx.textBaseline='middle';
  rows.forEach((row,i)=>{let x=24*ratio;const y=canvas.height+(20+26*i)*ratio;for(const item of row){ctx.strokeStyle=displayColor(item.color);ctx.lineWidth=2*ratio;ctx.setLineDash(item.dash.map(v=>v*ratio));ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+20*ratio,y);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle=themeColor('--text-primary');ctx.fillText(item.label,x+28*ratio,y);x+=item.width;}});

  
  // 3. Формируем файл
  const link = document.createElement('a');
  link.download = filename;
  link.href = tempCanvas.toDataURL('image/png', 1.0);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  }finally{
  // Восстанавливаем холст и при ошибке формирования PNG.
  delete canvas._exportDpr;
  if (a) drawLineChart(canvas, a.series, a.xLabel, a.yLabel, a.vLine, a.fillArea, a.markers);
  if (canvasId === "stabilityChart") drawStabilityDiagram();
  }
}

for(const [button,id,prefix] of [
  ['exportKineticsPngBtn','kineticsChart','kinetics'],
  ['exportSpectrumPngBtn','spectrumChart','spectrum']
]){
  $(button).addEventListener('click',()=>window.QXResults.requestPng(id,()=>{
    const en=window.I18N?.lang==='en';
    try{
      downloadCanvasAsPng(id,prefix+'_'+Date.now()+'.png');
      showToast(en?'PNG ready':id==='kineticsChart'?'График сохранён в PNG':'Спектр сохранён в PNG');
    }catch{
      showToast(en?'Could not save the PNG.':'Не удалось сохранить PNG.','error');
    }
  }));
}

$("exportStabilityPngBtn").addEventListener("click", () => {
  downloadCanvasAsPng("stabilityChart", `stability_diagram_${Date.now()}.png`);
  showToast("Диаграмма устойчивости сохранена как PNG");
});

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/io/export.js");
