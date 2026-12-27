/* Химическая схема строится из стехиометрии. Вторая строка показывает тракт
   отбора и измерения, последняя стрелка в ней передаёт только сигнал. */
function flowEsc(s){
  return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;")
    .replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
const $ = id=>document.getElementById(id);

window.QXFlow=(()=>{
  const lang=(ru,en)=>window.I18N?.lang==="en"?en:ru;
  const num=x=>Number(x).toLocaleString(lang('ru-RU','en-US'),{maximumFractionDigits:6,useGrouping:false});
  const icons={
    probe:'<path class="lit" d="M45 10H93V22H84V17H53V51H84V44H93V58H45Z"/><path d="M31 18H42V50H31Z" class="metal"/><path d="M6 31H64V38H6Z" class="lit"/><path d="M59 29H68V40H59Z" class="metal"/><path d="M64 29L72 25M63 40L72 44M76 27V41" class="warm"/><path d="M78 34H116" class="spray"/><path d="M98 24V29M98 39V44M104 19V29M104 39V49" class="edge"/><circle class="ions" cx="86" cy="34" r="2"/><circle class="ions" cx="101" cy="34" r="2"/><circle class="ions" cx="111" cy="34" r="1.6"/>',
    laser:'<path d="M15 13H80V27H72V20H22V51H72V41H80V58H15Z" class="metal"/><path class="lit" d="M25 40L38 23L45 29L32 46Z"/><path d="M8 3L38 34" stroke="#e65c43" stroke-width="2.5"/><path d="M36 36L50 32M39 36L51 40M42 35L45 46M40 33L45 26" class="warm"/><path d="M52 30L68 33L117 34M52 40L68 35" class="spray"/><path d="M78 21V46M75 20H82M76 47H81" class="warm"/><path d="M92 24V28M92 40V44M100 20V28M100 40V48" class="edge"/><g class="ions"><circle cx="83" cy="34" r="2"/><circle cx="94" cy="34" r="1.8"/><circle cx="110" cy="34" r="1.8"/></g>',
    ESI:'<path d="M5 11H20V17H34V28H5Z" class="metal"/><path d="M34 20H52V24H34Z" class="lit"/><path d="M9 14V25M14 14V25M24 17V28M28 17V28" class="edge"/><path d="M4 21.8H54" class="blue"/><path d="M52 21.8Q65 24 78 34M52 21.8Q64 20 78 28" class="spray"/><path d="M91 7H101V26H82ZM82 37H101V57H91Z" class="metal"/><path d="M101 26H115V30H92M101 37H115V33H92" class="lit"/><path d="M92 9L98 10M94 53L98 53M85 24H98M85 39H98" class="edge"/><g class="ions"><circle cx="56" cy="23" r="2.7"/><circle cx="61" cy="24" r="1.6"/><circle cx="65" cy="28" r="2.2"/><circle cx="67" cy="23" r="1.5"/><circle cx="72" cy="29" r="1.5"/><circle cx="75" cy="25" r="1.3"/><circle cx="71" cy="36" r="1.2"/><circle cx="65" cy="34" r="1.3"/><circle cx="78" cy="32" r="1.5"/><circle cx="86" cy="31.5" r="1.2"/><circle cx="94" cy="31.5" r="1.1"/><circle cx="108" cy="31.5" r="1.2"/></g><path d="M46 9H54M50 5V13M59 40H65M62 37V43M76 14H81M78.5 11.5V16.5" class="warm"/>',
    filter:'<defs><linearGradient id="flowQxGold" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="var(--goldedge)"/><stop offset=".28" stop-color="var(--goldlight)"/><stop offset=".58" stop-color="var(--gold)"/><stop offset="1" stop-color="var(--golddark)"/></linearGradient><g id="flowQxRod"><path d="M6 0H82A5 6.6 0 0 1 82 13.2H6Z" fill="url(#flowQxGold)" stroke="var(--goldedge)" stroke-width=".85"/><ellipse cx="6" cy="6.6" rx="4.7" ry="6.6" fill="var(--gold)" stroke="var(--goldedge)" stroke-width=".85"/><ellipse cx="6" cy="6.6" rx="3" ry="5" fill="none" stroke="var(--goldlight)" stroke-width=".65"/><path d="M13 3H80" stroke="var(--goldlight)" stroke-width=".8"/></g></defs><use href="#flowQxRod" x="25" y="17"/><use href="#flowQxRod" x="25" y="39"/><path d="M1 34C8 32 10 38 17 34S24 29 30 34S38 40 45 34S55 30 60 34S69 38 74 34S85 29 91 34S99 39 105 34L119 34" class="warm"/><circle cx="60" cy="34" r="2.4" class="ions"/><use href="#flowQxRod" x="5" y="6"/><use href="#flowQxRod" x="5" y="49"/>',
    detector:'<path d="M19 10H73L82 15V54L73 59H19V48H30V21H19Z" class="metal"/><path d="M19 15H73V54H19V46H28V23H19Z" class="lit"/><path d="M73 15L82 15M73 54H82M78 18V51" class="edge"/><path d="M22 23L52 28V41L22 46" fill="var(--surface)" stroke="var(--edge-color)" stroke-width="1.1"/><path d="M54 26V43M58 27V42" class="warm"/><path d="M2 34H46" class="spray"/><circle cx="7" cy="34" r="2.3" class="ions"/><circle cx="23" cy="34" r="2.1" class="ions"/><circle cx="44" cy="34" r="2.2" class="ions"/><path d="M59 34H81M83 34H91L94 27L98 46L102 21L106 38L109 34H118" class="blue"/><circle cx="36" cy="19" r="1.5" class="edge"/><circle cx="36" cy="50" r="1.5" class="edge"/><circle cx="68" cy="19" r="1.5" class="edge"/><circle cx="68" cy="50" r="1.5" class="edge"/>',
    spectrum:'<path d="M7 6H114V61H7Z" class="lit"/><path d="M16 13V53H106M16 33H106M16 43H106M16 23H106M38 13V53M61 13V53M84 13V53" class="gridline"/><path d="M16 13V53H106" class="edge"/><path id="flowQxEnvelope" class="blue"/>',
    EI:'<path class="metal" d="M26 10H87V25H79V18H34V27H26ZM26 41H34V49H79V42H87V57H26Z"/><path d="M11 25V43M14 29V39M98 22V29M98 39V46M106 19V28M106 40V49" class="edge"/><path d="M46 7H50L54 3 59 11 63 3 67 7H73M54 62H68" class="warm"/><path d="M60 13V51M58 16L53 46M63 18L68 45" class="spray"/><g class="ions"><circle cx="67" cy="33" r="2.3"/><circle cx="84" cy="34" r="1.9"/><circle cx="101" cy="34" r="1.7"/><circle cx="115" cy="34" r="1.5"/></g><path class="blue" d="M8 34H49M44 30L49 34L44 38"/>',
    APCI:'<path class="metal" d="M3 26H30V31H54V37H30V42H3ZM93 7H102V28H84ZM84 40H102V61H93Z"/><path class="blue" d="M6 34H55M64 2H68L66 24Z"/><path class="warm" d="M56 30L63 28L60 35L74 30L68 38L77 39"/><g class="ions"><circle cx="78" cy="34" r="2"/><circle cx="88" cy="33" r="1.7"/><circle cx="100" cy="35" r="1.5"/><circle cx="112" cy="34" r="1.2"/></g>',
  };
  function arrow(both=false,signal=false){
    const label=both?lang('Обратимая стадия','Reversible step'):signal?lang('Сигнал','Signal'):lang('Следующая стадия','Next step');
    return '<svg class="qf-arrow'+(signal?' qf-signal':'')+'" role="img" aria-label="'+label+'" viewBox="0 0 38 20">'+
      (both?'<path d="M2 6H36L30 1M36 14H2L8 19"/>':'<path '+(signal?'stroke-dasharray="3 3" ':'')+'d="M2 10H36"/><path d="M29 4L36 10 29 16"/>')+'</svg>';
  }
  // Сравнение учитывает ключи, коэффициенты и направление каждого превращения.
  // Отдельные ветви (например Cu и TiO₂) не склеиваются в общую цепь.
  const key=obj=>JSON.stringify(Object.entries(obj||{}).filter(([,v])=>+v>0).sort(([a],[b])=>a<b?-1:a>b?1:0));
  function stages(sys){
    const out=[];
    for(const r of sys.reactions||[]){
      const a=key(r.reactants),b=key(r.products);
      const rev=out.find(step=>!step.both&&step.a===b&&step.b===a);
      if(rev){rev.both=true;continue;}
      out.push({a,b,left:r.reactants,right:r.products,both:false});
    }
    return out;
  }
  function side(sys,s,title){
    const content=Object.entries(s||{}).filter(([,coef])=>+coef>0).map(([id,coef])=>{
      const name=sys.species[id]?.display||id;
      return '<span class="qf-symbol">'+(+coef===1?'':flowEsc(coef)+' ')+flowEsc(name)+'</span>';
    });
    return '<div class="qf-species" data-step><strong>'+(content.join(' +<wbr> ')||'∅')+'</strong><span>'+title+'</span></div>';
  }
  function chemistry(sys){
    const steps=stages(sys);
    const rows=[];
    for(let i=0;i<steps.length;i++){
      const step=steps[i],next=steps[i+1];
      const chained=next&&step.b===next.a&&Object.keys(step.right).every(id=>sys.species[id]?.role==='intermediate');
      const begin=side(sys,step.left,lang('Реагенты','Reactants'));
      const end=side(sys,chained?next.right:step.right,lang('Продукты','Products'));
      let center=arrow(step.both);
      if(chained){
        const complex=sys===REACTION_DB.fe_ce_redox;
        center+=side(sys,step.right,complex?lang('Промежуточный комплекс','Intermediate complex'):lang('Промежуточные частицы','Intermediates'))+arrow(next.both);
        i++;
      }
      rows.push('<div class="qf-reaction'+(chained?' qf-chain':'')+'">'+begin+center+end+'</div>');
    }
    if(!rows.length){
      const all=Object.fromEntries(Object.keys(sys.species).map(k=>[k,1]));
      rows.push(side(sys,all,lang('Состав пробы','Sample components')));
    }
    return '<div class="qf-chemistry">'+rows.join('')+'</div>';
  }
  function device(icon,title,sub,view){
    const html='<svg class="qf-drawing" viewBox="0 0 120 68" aria-hidden="true">'+icons[icon]+'</svg>'+
      '<span class="qf-name"><b>'+title+'</b> <span>'+sub+'</span></span>';
    if(!view)return '<div data-step class="qf-device">'+html+'</div>';
    const hint=lang('Открыть в 3D','View in 3D');
    return '<button type="button" class="qf-device" data-step data-qf-view="'+view+'" title="'+hint+'">'+html+'</button>';
  }
  function sampleTitle(d){
    if(!d)return '';
    if(!d.extractApplied)return lang('В конце расчёта','End of run');
    const first=d.text_*1000;
    const end=d.continuous?'–'+num(first+d.durApplied*1000):'';
    return lang('Отбор','Sampling')+' · '+num(first)+end+lang(' мс',' ms');
  }
  function circuit(d){
    const ui=window.QXSampleUI,m=window.QXInlets?.mode;
    const valid=ui&&m&&ui.allowed(m,true);
    const head=m==='C'?window.QXInlets.head:'EI';
    const type=head==='ESI'?'ESI':head==='APCI'?'APCI':'EI';
    const method=type==='ESI'?lang('Электроспрей','Electrospray'):type==='APCI'?'APCI':lang('Электронный удар','Electron impact');
    const title='<div class="qf-head"><h3>'+lang('Анализ пробы','Sample analysis')+'</h3><span>'+sampleTitle(d)+'</span></div>';
    if(!valid)return title+'<p class="qf-info">'+lang('Для этой пробы нет подходящего ввода. Спектр рассчитан для заданного состава без моделирования подачи пробы.','No inlet fits this sample. The spectrum is calculated from the given composition without simulating sample delivery.')+'</p>';
    const icon=m==='D'?'laser':m==='B'?'probe':type;
    const detail=m==='D'?lang('Лазерная абляция → EI','Laser ablation → EI'):
      m==='B'?lang('Зонд → EI','Probe → EI'):method;
    const source=device(icon,lang('Ввод ','Inlet ')+flowEsc(m),detail);
    const filter=device('filter',lang('Квадруполь','Quadrupole'),lang('Отбор по m/z','Selection by m/z'),'flight');
    const det=device('detector',lang('Детектор','Detector'),lang('Ионы → сигнал','Ions → signal'),'detector');
    const empty=d&&!d.scan?.ions?.length;
    const result=device('spectrum',lang('Масс-спектр','Mass spectrum'),empty?lang('Нет ионов','No ions'):lang('Сигнал по m/z','Signal vs m/z'));
    return title+'<div class="qf-line">'+source+arrow()+filter+arrow()+det+arrow(false,true)+result+'</div>';
  }
  function chart(scan){
    const line=$('flowQxEnvelope');
    if(!line)return;
    const y=scan?.spectrum||[],x=scan?.mzAxis||[];
    if(!scan?.ions?.length||!x.length||x.length!==y.length||x.at(-1)===x[0]){
      line.removeAttribute('d');return;
    }
    const envelope=new Float64Array(91);
    let peak=0;
    for(let i=0;i<x.length;i++){
      const b=Math.round(90*(x[i]-x[0])/(x.at(-1)-x[0]));
      if(Number.isFinite(y[i])&&b>=0&&b<=90){
        envelope[b]=Math.max(envelope[b],y[i]);peak=Math.max(peak,envelope[b]);
      }
    }
    line.setAttribute('d',Array.from(envelope,(v,i)=>(i?'L':'M')+(16+i)+' '+(53-(peak?40*v/peak:0)).toFixed(2)).join(''));
  }
  function render(sys,d){
    return chemistry(sys)+'<div class="qf-measure">'+circuit(d)+'</div>';
  }
  let context=null,signature='',token=0;
  function sync(d,force=false){
    if(!d||!$('flowDiagram'))return;
    const holder=$('flowDiagram').querySelector('.qf-measure');
    if(!holder){$('flowDiagram').innerHTML=render(d.sys,d);force=true;}
    const current=[window.QXInlets?.mode,window.QXInlets?.head,d.text_,d.durApplied,d.scan.ions.length>0,lang('ru','en')].join('/');
    const changed=d.result!==context?.result;
    context=d;
    if(force||changed||current!==signature||!holder?.children.length){
      signature=current;
      $('title-flowDiagram').textContent=d.sys===REACTION_DB.fe_ce_redox?lang('Реакция в растворе','Reaction in solution'):lang('Химическая система','Chemical system');
      $('reactionTemp').textContent=num(d.temperature)+lang(' К',' K');
      if(force||changed) $('flowDiagram').innerHTML=render(d.sys,d);
      else holder.innerHTML=circuit(d);
    }
    chart(d.scan);
    if(changed&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)runFlowDiagramSequence();
  }
  function reset(){
    context=null;signature='';stopFlowDiagramSequence();
    $('reactionTemp').textContent='';
  }
  $('flowDiagram').addEventListener('click',async ev=>{
    const button=ev.target.closest('[data-qf-view]');
    if(!button)return;
    const request=++token;
    const tab=document.querySelector('.tab-btn[data-page="page-3d"]');
    tab.click();tab.focus({preventScroll:true});
    try{
      await window.__qxSceneReady;
      if(request!==token||!$('page-3d').classList.contains('active'))return;
      const view=button.dataset.qfView;
      const api=window._qx3d;
      if(!api?.wiringView)throw Error('scene');
      api.wiringView(view);
      if(api.wiringState().id!==view)throw Error('view');
    }catch{
      showToast(lang('Не удалось открыть узел. Выберите его в списке внутренних соединений.','Could not open the part. Select it in Internal connections.'),'error');
    }
  });
  window.addEventListener('i18n:changed',()=>sync(context,true));
  function inletChanged(){
    // Автоподбор и переключатели 3D тоже меняют модуль без события change.
    if(!context||context.sys!==REACTION_DB[currentKey])return;
    sync(context);
  }
  return {render,sync,reset,stages,inletChanged};
})();
function renderFlowDiagram(sys){return window.QXFlow.render(sys);}
function stopFlowDiagramSequence(){
  const el=$('flowDiagram');
  for(const a of el?.getAnimations?.({subtree:true})||[])a.cancel();
}
function runFlowDiagramSequence(){
  stopFlowDiagramSequence();
  const el=$('flowDiagram');
  if(!el||!el.offsetWidth||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  el.querySelectorAll('[data-step]').forEach((node,i)=>{
    node.animate?.([{backgroundColor:'transparent'},{backgroundColor:'rgba(var(--amber-rgb),.13)',offset:.42},{backgroundColor:'transparent'}],
      {duration:790,delay:235*i,easing:'ease-out'});
  });
}
window.__QX_DONE = (window.__QX_DONE || []).concat("src/ui/flow-diagram.js");
