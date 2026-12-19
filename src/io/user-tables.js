/* Пользовательские таблицы Excel вместо служебных JSON-файлов. */
window.QXUserTables={
 text(s){return window.I18N?I18N.t(s):s;},
 write(sheets,filename){if(typeof XLSX==='undefined'){if(typeof showToast==='function')showToast(this.text('Библиотека Excel ещё не готова. Повторите сохранение.'),'error');return false;}const b=XLSX.utils.book_new();for(const [name,rows]of sheets){const sheet=XLSX.utils.aoa_to_sheet(rows.map(row=>row.map(v=>typeof v==='number'&&!Number.isFinite(v)?'—':v)));sheet['!cols']=[{wch:38},{wch:30},{wch:24},{wch:24}];XLSX.utils.book_append_sheet(b,sheet,this.text(name).slice(0,31));}const bytes=QXCenteredXlsx.write(b);const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);return true;},
 measurementSheets(data){const d=data||QXAnalyticalValidation.template(),tr=s=>this.text(s),header=xs=>xs.map(tr),meta=d.metadata;
 return [['Описание',[header(['Поле','Значение']),[tr('Тип данных'),tr(d.origin==='synthetic'?'Контрольный пример':d.origin==='reference-calculated'?'Справочно-расчётные данные':'Измерения пользователя')],...Object.entries({analyte:'Аналит',concentrationUnit:'Единица концентрации',responseUnit:'Единица сигнала',instrument:'Прибор',method:'Методика',date:'Дата данных',operator:'Источник или оператор'}).map(([key,label])=>[tr(label),meta[key]||''])]],['Шкала масс',[header(['Эталон m/z','Измерено m/z','Ширина FWHM, u']),...d.massChecks.map(r=>[r.nominalMz,r.observedMz,r.fwhmU])]],['Повторность',[header(['Сигнал']),...d.repeatResponses.map(v=>[v])]],['Извлечение',[header(['Без добавки','С добавкой','Добавка, в единицах сигнала']),...d.recovery.map(r=>[r.unspiked,r.spiked,r.added])]],['Калибровка',[header(['Концентрация','Сигнал']),...d.calibration.map(r=>[r.concentration,r.response])]],['Холостые пробы',[header(['Сигнал']),...d.blankResponses.map(v=>[v])]],['Перенос',[header(['Сильная проба','Следующая холостая','Слабая проба','Допустимый фон слабой']),...(d.carryover?[[d.carryover.strongResponse,d.carryover.blankResponse,d.carryover.weakResponse,d.carryover.allowedBlankForWeak]]:[])]]];},
 parseWorkbook(book){
   // Извлекаем только заполненные ячейки. У даты, ошибки и логического
   // значения в Excel есть собственный тип, их нельзя приводить к Number().
   const d=QXAnalyticalValidation.template(),G=QXMeasurementGrid;
   const fail=(name,cell,kind='number')=>{
     const err=Error('Invalid measurement workbook');
     err.place={sheet:name,cell,kind};
     throw err;
   };
   const rows=(ru,en,width)=>{
     const names=[ru,en].filter(n=>Object.hasOwn(book.Sheets,n));
     if(names.length>1)fail(ru,'A1','sheets');
     if(!names.length)return [];
     const name=names[0],sheet=book.Sheets[name],lines=new Map();
     if(sheet['!fullref'])fail(name,'','size');
     for(const key of Object.keys(sheet)){
       if(!/^[A-Z]+[1-9]\d*$/.test(key))continue;
       const cell=sheet[key],v=cell.v;
       if(cell.t==='e'||(cell.f&&v==null))fail(name,key,'error');
       if(v==null||v===''||typeof v==='string'&&!v.trim())continue;
       const {r,c}=XLSX.utils.decode_cell(key);
       if(c>=width)fail(name,key,'columns');
       if(!lines.has(r))lines.set(r,Array(width).fill(''));
       lines.get(r)[c]=v;
     }
     const sorted=[...lines].sort((a,b)=>a[0]-b[0]);
     if(!sorted.length)return [];
     const [ri,header]=sorted.shift();
     if(header.some(x=>typeof x!=='string'||!x.trim()||Number.isFinite(+x)))
       fail(name,'A'+(ri+1),'columns');
     return sorted.map(([i,row])=>({name,row,i,header}));
   };
   const fields={'Дата данных':'date','Data date':'date','Источник или оператор':'operator','Source or operator':'operator',Аналит:'analyte',Analyte:'analyte','Единица концентрации':'concentrationUnit','Concentration unit':'concentrationUnit','Единица сигнала':'responseUnit','Response unit':'responseUnit',Прибор:'instrument',Instrument:'instrument',Методика:'method',Method:'method','Дата измерений':'date','Measurement date':'date',Оператор:'operator',Operator:'operator'};
   const origin={'Справочно-расчётные данные':'reference-calculated','Reference and calculated data':'reference-calculated','Контрольный пример':'synthetic','Control example':'synthetic','Синтетические данные':'synthetic','Synthetic data':'synthetic','Измерения пользователя':'user-measured','User measurements':'user-measured'};
   const records=rows('Описание','Description',2);
   if(!records.length)fail(this.text('Описание'),'A1','sheets');
   let typeRead=false;
   for(const {row,name,i} of records){
     const label=String(row[0]).trim(),v=row[1];
     if(['Тип данных','Data origin'].includes(label)){
       const type=String(v).trim();
       if(typeRead||!Object.hasOwn(origin,type))fail(name,'B'+(i+1),'origin');
       d.origin=origin[type];typeRead=true;
     }
     if(Object.hasOwn(fields,label)){
       const key=fields[label];
       if(v instanceof Date){
         if(key!=='date'||!Number.isFinite(+v))fail(name,'B'+(i+1),'error');
         // В книге указана календарная дата, без сдвига в другой часовой пояс.
         d.metadata[key]=[v.getFullYear(),v.getMonth()+1,v.getDate()].map(x=>String(x).padStart(2,'0')).join('-');
       }else d.metadata[key]=String(v).trim();
     }
   }
   if(!typeRead)fail(records[0].name,'','origin');
   const aliases=['Mass scale','Repeatability','Recovery','Calibration','Blanks','Carryover'];
   const headings=[['Reference m/z','Measured m/z','FWHM width, u'],['Response'],['Unspiked','Spiked','Spike, in signal units'],['Concentration','Response'],['Response'],['High sample','Post-high blank','Weak sample','Allowed weak-sample blank']];
   let present=0;
   for(const [j,s] of G.schemas.entries()){
     const table=rows(s.title,aliases[j],s.headers.length);
     if(book.Sheets[s.title]||book.Sheets[aliases[j]])present++;
     if(table.length>(s.limit||500))fail(table[0].name,'','size');
     // Разрешаем перенос столбцов вместе с подписями. Не меняем местами
     // эталон и измерение при чтении отредактированной в Excel таблицы.
     const values=table.map(({name,row,i,header})=>{
       const cols=s.headers.map((label,k)=>{
         const variants=[label,headings[j][k]];
         if(s.id==='recovery'&&k===2)variants.push('Известная добавка','Known addition');
         const col=header.findIndex(h=>variants.some(v=>v.toLowerCase()===h.trim().toLowerCase()));
         if(col<0)fail(name,'','columns');
         return col;
       });
       const nums=cols.map(col=>{
         const v=row[col];
         try{
           if(typeof v!=='number'&&typeof v!=='string')throw Error();
           return G.number(v);
         }catch{fail(name,XLSX.utils.encode_cell({r:i,c:col}));}
       });
       return s.keys?Object.fromEntries(s.keys.map((k,index)=>[k,nums[index]])):nums[0];
     });
     d[s.id]=s.id==='carryover'?values[0]||null:values;
   }
   if(!present)fail(this.text('Описание'),'','sheets');
   return d;
 },
 async read(file){if(!file||file.size>2e6||!/\.xlsx$/i.test(file.name)||typeof XLSX==='undefined')throw Error('Invalid Excel import');return this.parseWorkbook(XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:true,sheetRows:20000}));},
 inlet(){const S=window.QXInletSession,s=S.model?.snapshot(),tr=x=>this.text(x);if(!s)return false;const parameters=S.model.config,rows=[[tr('Параметр'),tr('Значение')],[tr('Режим'),tr(S.mode?'Пользовательский':'Стандартный')],[tr('Температура блока, °C'),parameters.targetC],[tr('Расход пробы, sccm'),parameters.flowSccm],[tr('Общий расход He, sccm'),parameters.totalCarrierSccm],[tr('Быстрота откачки, л/с'),parameters.pumpHeLs],[tr('Объём источника, л'),parameters.volumeL],[tr('Состояние'),document.getElementById('inletSafetyState').textContent]];
 const curve=[[tr('Время, с'),tr('Блок, °C'),tr('Переход, °C'),tr('Давление, Торр')],...S.samples.map(v=>[v.timeS,v.temperaturesC[0],v.temperaturesC[1],v.pressureValid?v.pressureTorr:'—'])];return this.write([['Параметры',rows],['Графики',curve]],'quadrex-inlet.xlsx');},
 network(){const r=QXNetworkSession.result;if(!r)return false;return this.write([['Давления',[[this.text('Участок'),this.text('Давление, Торр')],...r.pressuresTorr.map((p,i)=>[this.text(['Линия','Источник','Анализатор','Детектор'][i]),p])]]],'quadrex-vacuum.xlsx');},
 analytical(){const S=QXAnalyticalSession;if(!S.result)return false;const tr=x=>this.text(x),rows=[[tr('Показатель'),tr('Результат'),tr('Значение')],...Array.from(document.querySelectorAll('.analytical-row')).map(row=>[row.querySelector('strong').textContent,row.querySelector('span').textContent,row.querySelector('p')?.textContent||''])];return this.write([['Результаты',rows],...this.measurementSheets(S.data)],'quadrex-analytical.xlsx');}
};
window.__QX_DONE = (window.__QX_DONE || []).concat("src/io/user-tables.js");
