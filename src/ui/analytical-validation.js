/* Локальная обработка результатов. Допуск к оборудованию не выдаётся. */
window.QXAnalyticalSession={data:null,result:null,error:false,
 text(s){return window.I18N?I18N.t(s):s;},
 load(d){this.data=null;this.result=null;this.error=false;try{this.result=QXAnalyticalValidation.evaluate(d);this.data=d;}catch(e){this.error=true;this.diagnostic=String(e.message);}this.render();return this.result;},
 render(){const root=document.getElementById('analyticalResults'),status=document.getElementById('analyticalStatus');root.replaceChildren();const tr=s=>this.text(s);if(this.error){status.textContent=tr('Файл не принят: формат или исходные данные недопустимы.');status.dataset.phase='FAULT';return;}const r=this.result;if(!r){status.textContent=tr('Данные испытаний не загружены.');status.dataset.phase='OFF';return;}
 status.textContent=tr(r.origin==='synthetic'?'Синтетические данные.':r.origin==='reference-calculated'?'Расчётный набор A.':'Загружены результаты измерений.');status.dataset.phase='OFF';
 const names={mass:'Шкала масс и ширина пиков',repeatability:'Повторность',recovery:'Извлечение',calibration:'Калибровочная зависимость',blankLimits:'Оценки LOD и LOQ',carryover:'Перенос после сильной пробы'},states={PASS:'Критерий выполнен',FAIL:'Критерий не выполнен',INVALID:'Недопустимые данные',INCOMPLETE:'Недостаточно данных',ESTIMATED:'Расчётная оценка'},n=x=>Number(x).toLocaleString(I18N.lang==='en'?'en-US':'ru-RU',{maximumSignificantDigits:5}),unit=r.metadata.concentrationUnit==='arbitrary concentration'?tr('усл. ед. концентрации'):r.metadata.concentrationUnit;
 const label=document.createElement('p');label.className='inlet-note';label.textContent=tr('Аналит')+': '+(r.metadata.analyte==='CONTROL EXAMPLE — NOT MEASURED'?tr('Контрольный пример — не измерения'):r.metadata.analyte);root.append(label);
 for(const c of r.checks){const row=document.createElement('div'),head=document.createElement('strong'),state=document.createElement('span'),p=document.createElement('p');row.className='analytical-row';head.textContent=tr(names[c.id]);state.textContent=tr(states[c.status]);state.dataset.status=c.status;const m=c.metrics;let value='';
 if(c.id==='mass'&&m.errorsU)value=tr('Максимальная ошибка')+': '+n(m.maxAbsoluteErrorU)+' u; FWHM: '+n(m.maxFwhmU)+' u';
 if(c.id==='repeatability'&&m.n)value='n='+m.n+'; '+tr('Среднее')+': '+n(m.mean)+'; s: '+n(m.sd)+'; RSD: '+(m.rsdPct===null?'—':n(m.rsdPct)+' %');
 if(c.id==='recovery'&&m.valuesPct)value=tr('Среднее извлечение')+': '+n(m.meanPct)+' %';
 if(c.id==='calibration'&&m.slope)value=tr('Наклон')+': '+n(m.slope)+'; R²: '+(m.rSquared===null?'—':n(m.rSquared));
 if(c.id==='blankLimits'&&m.lodIncrement)value='LOD: '+n(m.lodIncrement)+' '+unit+'; LOQ: '+n(m.loqIncrement)+' '+unit;
 if(c.id==='carryover'&&Number.isFinite(m.carryoverPct))value=tr('Относительный перенос')+': '+n(m.carryoverPct)+' %; '+tr('Холостая проба')+': '+n(m.blankResponse)+'; '+tr('Порог для слабой пробы')+': '+n(m.allowedBlankForWeak);
 p.textContent=value;row.append(head,state);if(value)row.append(p);root.append(row);}
 const note=document.createElement('p');note.className='inlet-note';note.textContent=tr('Полные значения доступны в таблице результатов.');root.append(note);
 },
 download(v,name){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(v,null,2)],{type:'application/json'}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},
 export(){if(this.result)this.download({version:window.QX_VERSION,scope:'Analytical dataset evaluation; not instrument approval',dataset:this.data,result:this.result,modelEvidence:QXInletEvidence.registry(),inletState:window.QXInletSession.model?.snapshot()||null},'quadrex-analytical-A-'+window.QX_VERSION+'.json');}
};
document.getElementById('analyticalExport').addEventListener('click',()=>QXUserTables.analytical());window.addEventListener('i18n:changed',()=>QXAnalyticalSession.render());QXAnalyticalSession.render();
window.__QX_DONE = (window.__QX_DONE || []).concat("src/ui/analytical-validation.js");
