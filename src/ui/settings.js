/* Профиль определяет геометрию экранной копии, качество материала, свет и
   предел буфера. Конструкторские размеры во всех режимах одинаковые. */
const QXGraphics = (function(){
  const levels={
    low:    {long:1440,pixels:1050000,shadow:512, anisotropy:1,room:1024,deck:768, detail:0},
    medium: {long:1920,pixels:2073600,shadow:1024,anisotropy:4,room:1536,deck:1536,detail:1},
    high:   {long:2560,pixels:3686400,shadow:2048,anisotropy:8,room:2048,deck:2048,detail:2},
    ultra:  {long:3840,pixels:8294400,shadow:4096,anisotropy:16,room:2048,deck:4096,detail:3}
  };
  const names={
    ru:{auto:'Авто',low:'Низкое',medium:'Среднее',high:'Высокое',ultra:'Ультра'},
    en:{auto:'Auto',low:'Low',medium:'Medium',high:'High',ultra:'Ultra'}
  };
  const title=(id,en=window.I18N?.lang==='en')=>names[en?'en':'ru'][id];
  const valid=id=>Object.prototype.hasOwnProperty.call(levels,id);
  function recommend(device=navigator){
    const info=detectWeakDevice(device);
    if(info.weak||device.connection?.saveData)return 'low';
    if(info.cores>=12&&info.mem>=8)return 'high';
    return 'medium';
  }
  function choice(s){
    if(s.quality==='auto'||valid(s.quality))return s.quality;
    if(s.perfAuto===false)return s.perfMode?'low':+s.pixelRatio>1?'high':'medium';
    if(s.perfMode&&s.perfAuto!==true)return 'low';
    return 'auto';
  }
  function profile(s){
    const mode=choice(s),level=mode==='auto'?recommend():mode;
    return {...levels[level],mode,level,auto:mode==='auto'};
  }
  function apply(mode,reset=true){
    const old=SettingsStore.get(),p=profile({quality:mode});
    const low=p.level==='low';
    const change={quality:p.mode,perfAuto:p.auto,perfMode:low};
    if(reset){
      // При сверхвыборке ультра второй буфер MSAA включается отдельно по желанию.
      Object.assign(change,{aa:!low&&p.level!=='ultra',shadows:!low,pixelRatio:'auto'});
    }else if(low&&(!old.perfMode||p.auto)){
      change.aa=false;change.shadows=false;
    }else if(!low&&old.perfMode&&p.auto){
      change.aa=true;change.shadows=true;
    }
    SettingsStore.setMany(change);
    return p;
  }
  function ratio(s,p,w,h,cap=Infinity){
    const dpr=window.devicePixelRatio||1;
    const manual=[1,1.5,2].includes(+s.pixelRatio);
    let scale=manual?+s.pixelRatio:
      p.level==='ultra'?4:p.level==='high'?Math.max(1.5,Math.min(2,dpr)):
      p.level==='medium'?Math.min(dpr,1.25):1;
    if(p.level==='low')scale=1;
    if(!(w>0&&h>0))return scale;
    // Явные 1×, 1,5× и 2× сохраняют старое поведение. Учитываем аппаратный
    // предел длинной стороны и объём буфера даже в ручном режиме.
    const override=manual&&p.level!=='low';
    const pixels=Math.min(override?levels.ultra.pixels:p.pixels,p.hardPixels||Infinity);
    return Math.min(scale,Math.sqrt(pixels/(w*h)),Math.min(override?3840:p.long,cap)/Math.max(w,h));
  }

  function attach(renderer,settings,p){
    const gl=renderer.getContext(),canvas=renderer.domElement;
    const limits=gl.getParameter(gl.MAX_VIEWPORT_DIMS);
    const max=Math.min(renderer.capabilities.maxTextureSize,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),limits[0],limits[1]);
    const weakMemory=navigator.deviceMemory>0&&navigator.deviceMemory<=2;
    p.hardPixels=weakMemory?2073600:8294400;
    p.shadow=Math.min(p.shadow,max,weakMemory?1024:4096);
    p.room=Math.min(p.room,max,weakMemory?1536:4096);
    p.deck=Math.min(p.deck,max,weakMemory?1536:4096);
    p.anisotropy=Math.max(1,Math.min(p.anisotropy,renderer.capabilities.getMaxAnisotropy()));
    const msaa=!!gl.getContextAttributes()?.antialias;
    let w=0,h=0,full=1,active=1,scale=1,previous=0,motionUntil=0;
    let count=0,elapsed=0,motion=false,measurements=0;
    function status(){
      return {mode:p.mode,level:p.level,width:canvas.width,height:canvas.height,
        ratio:active,full,scale:active/full,moving:motion,adaptive:(p.auto||p.level==="ultra")&&settings.pixelRatio==="auto",msaa,
        shadow:renderer.shadowMap.enabled?p.shadow:0,room:p.room,deck:p.deck,
        anisotropy:p.anisotropy,detail:p.detail,measurements};
    }
    function present(next,resize=false){
      if(!resize&&Math.abs(next-active)<.001)return;
      active=next;
      if(resize){
        canvas.style.width=w+'px';canvas.style.height=h+'px';
      }
      renderer.setDrawingBufferSize(w,h,active);
      showFrame(status());
    }
    function resize(x,y){
      if(x<=0||y<=0)return;
      const density=SettingsStore.get().pixelRatio;
      const changedDensity=settings.pixelRatio!==density;
      settings.pixelRatio=density;
      const next=ratio(settings,p,x,y,max);
      // При переходе «Авто» → «1×» итоговая плотность на обычном экране
      // совпадает, но буфер во время движения мог оставаться уменьшенным.
      const changed=w!==x||h!==y||next!==full||changedDensity;
      w=x;h=y;full=next;
      if(changed){motion=false;previous=0;motionUntil=0;count=0;elapsed=0;present(full,true);}
    }
    // В автоматическом режиме измеряем только последовательные кадры
    // движения. Время простоя и первая компиляция шейдеров в оценку не входят.
    function tick(now,moved){
      const ultra=p.level==="ultra";
      const allowed=(p.auto||ultra)&&settings.pixelRatio==="auto";
      if(!allowed){
        if(motion)restore();
        return;
      }
      const budget=ultra?Math.min(full,1.25,1600/Math.max(w,h),Math.sqrt(1440000/(w*h))):full;
      if(moved){
        motionUntil=now+225;
        if(!motion){motion=true;present(budget*scale);}
        const gap=now-previous;
        if(previous&&gap>3&&gap<300){
          elapsed+=gap;count++;
          if(count===10){
            const avg=elapsed/count;measurements++;
            // Гистерезис не позволяет скакать между плотностями около 30 кадр/с.
            const next=avg>43?Math.max(.62,scale-.18):avg<22?Math.min(1,scale+.09):scale;
            count=0;elapsed=0;
            if(Math.abs(next-scale)>.01){scale=next;present(budget*scale);}
          }
        }
        previous=now;
      }else if(motion&&now>=motionUntil){
        motion=false;previous=0;elapsed=count=0;present(full);
      }
    }
    function restore(){motion=false;previous=motionUntil=0;elapsed=count=0;if(w&&h)present(full);}
    function select(next){
      if(next.level!==p.level||next.mode===p.mode)return;
      p.mode=next.mode;p.auto=next.auto;scale=1;restore();
    }
    return {status,resize,tick,restore,select,needsFrame:now=>motion&&now>=motionUntil};
  }
  function showFrame(state){
    const size=document.getElementById('qxFrameSize');
    if(size)size.textContent=state?state.width+' × '+state.height:'';
  }
  return {levels,profile,choice,apply,recommend,ratio,attach,title,showFrame};
})();
window.QXGraphics=QXGraphics;

/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ======================================================================
   НАСТРОЙКИ: тема оформления и качество рендеринга 3D-модели.
   Хранятся в localStorage и применяются как при загрузке, так и «на лету».
   ====================================================================== */
const SettingsStore = (function(){
  const KEY = "quadrex.settings.v1";
  const defaults = { theme:"dark", quality:"auto", perfMode:false, perfAuto:true, shadows:true, aa:true, eduMode:true, autosaveSession:true, a11y:false, navAdaptive:true, pixelRatio:"auto" };
  function load(){
    try{
      const raw = localStorage.getItem(KEY);
      if(!raw) return Object.assign({}, defaults);
      const saved=JSON.parse(raw);
      const quality=QXGraphics.choice(saved);
      return Object.assign({},defaults,saved,{quality,aa:saved.aa??!['low','ultra'].includes(quality)});
    }catch(e){ return Object.assign({}, defaults); }
  }
  let state = load();
  function persist(){ try{ localStorage.setItem(KEY, JSON.stringify(state)); }catch(e){} }
  return {
    get(){ return Object.assign({}, state); },
    set(key, value){ state[key] = value; persist(); },
    setMany(obj){ Object.assign(state, obj); persist(); },
    reset(){ state = Object.assign({}, defaults); persist(); return this.get(); }
  };
})();
window.SettingsStore = SettingsStore;

function applyTheme(theme){
  document.documentElement.setAttribute("data-theme", theme);
  const db = document.getElementById("themeDarkBtn"), lb = document.getElementById("themeLightBtn");
  if(db) db.classList.toggle("active", theme==="dark");
  if(lb) lb.classList.toggle("active", theme==="light");
  [$("kineticsChart"), $("spectrumChart")].forEach(canvas=>{
    if(canvas && canvas._lastArgs){
      const a = canvas._lastArgs;
      drawLineChart(canvas, a.series, a.xLabel, a.yLabel, a.vLine, a.fillArea, a.markers);
    }
  });
  drawStabilityDiagram();
  /* легенды и числовые показания получают адаптированный к теме цвет серии */
  document.querySelectorAll(".legend-dot[data-c]").forEach(el=>{ el.style.background = displayColor(el.dataset.c); });
  document.querySelectorAll(".readout .num[data-c]").forEach(el=>{ el.style.color = displayColor(el.dataset.c); });
  /* фон 3D-сцены следует теме без пересоздания WebGL-контекста */
  if(viz3d && viz3d.setBackground) viz3d.setBackground(themeColor("--scene-bg") || "#0b0f14");
  /* акцентные элементы сцены (метка центра вращения, контур выделенной модели) — тоже:
     в тёмной теме янтарные, в светлой синие, вслед за переменной --amber */
  if(viz3d && viz3d.setAccent) viz3d.setAccent();
}

function detectWeakDevice(device = navigator){
  // Firefox и WebKit могут не сообщать объём памяти. Порог применим только
  // к известным значениям. Настройка качества остаётся доступной вручную.
  const reported = value=>Number.isFinite(value)&&value>0 ? value : null;
  const cores = reported(device.hardwareConcurrency);
  const mem = reported(device.deviceMemory);
  const isMobile = /Android|iPhone|iPad|iPod|Mobile|Silk|Windows Phone/i.test(device.userAgent||"");
  const weak = isMobile || (cores!==null && cores<=4) || (mem!==null && mem<=4);
  return {weak,cores,mem,isMobile};
}

/* Пересоздаёт 3D-сцену с обновлёнными настройками качества (сглаживание, плотность пикселей
   меняются только в момент создания WebGL-контекста). Если вкладка 3D не открыта — просто
   сбрасывает кэш, сборка произойдёт заново при следующем переходе на неё. */
function reinit3D(){
  if(qxScenePending){qxRestartScene=true;return;}
  const container = document.getElementById("viz3dCanvas");
  viz3d?.dispose?.();
  viz3d = null;
  if(container) container.innerHTML = "";
  const page3d = document.getElementById("page-3d");
  if(page3d && page3d.classList.contains("active")) prepare3DScene();
}

function syncSettingsUI(){
  const s = SettingsStore.get();
  applyTheme(s.theme);
  document.getElementById("settingsShadowToggle").checked = s.shadows;
  document.getElementById("settingsAAToggle").checked = s.aa;
  document.getElementById("a11yToggle").checked = !!s.a11y;
  applyA11y(!!s.a11y);
  document.getElementById("vis_shadows").checked = s.shadows;
  syncPixelRatioUI(s);
}
/* Сводка в настройках и компактный селектор на самой сцене читают одну запись.
   Отдельная настройка пикселей управляет только буфером кадра. */
function effectivePixelRatio(s){
  s=s||SettingsStore.get();
  const host=document.getElementById("viz3dCanvas");
  const current=window._qx3d?.qualityState?.();
  if(!host?.clientWidth&&current)return current.full;
  return QXGraphics.ratio(s,QXGraphics.profile(s),host?.clientWidth,host?.clientHeight);
}
window.effectivePixelRatio=effectivePixelRatio;
function fmtRatio(n){
  const v=String(Math.round(n*100)/100);
  return (window.I18N?.lang==="en"?v:v.replace(".",","))+"×";
}
// Меню находится вне WebGL, переживает пересборку сцены и открывается в видимой части окна.
const qxQualityMenu=(()=>{
  const button=document.getElementById('qualityPreset3d'),list=document.getElementById('qxQualityList');
  const rows=['auto',...Object.keys(QXGraphics.levels)].map(key=>{
    const row=document.createElement('div');
    row.setAttribute('role','option');row.tabIndex=-1;row.dataset.quality=key;
    row.innerHTML='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m2 8 4 4 8-8"/></svg><span></span><small></small>';
    list.append(row);
    return row;
  });
  const topLayer=typeof list.showPopover==='function';
  if(topLayer)list.setAttribute('popover','manual');

  function close(focus=false){
    if(list.hidden)return;
    button.setAttribute('aria-expanded','false');
    if(topLayer)list.hidePopover();
    list.hidden=true;
    if(focus)button.focus({preventScroll:true});
  }
  function place(){
    if(list.hidden)return;
    const r=button.getBoundingClientRect(),v=window.visualViewport,gap=8;
    const x=v?.offsetLeft||0,y=v?.offsetTop||0;
    const right=x+(v?.width||innerWidth),bottom=y+(v?.height||innerHeight);
    if(!r.width||r.bottom<=y||r.top>=bottom||r.right<=x||r.left>=right){close();return;}
    // Пристёгиваем край к кнопке. В маленьком окне оставляем прокрутку у списка.
    list.style.width=Math.min(Math.max(r.width,212),right-x-2*gap)+'px';
    const height=list.scrollHeight+2,above=r.top-y-2*gap,below=bottom-r.bottom-2*gap;
    const up=above>=height||above>=below;
    list.style.maxHeight=Math.max(0,up?above:below)+'px';
    list.style.left=Math.max(x+gap,Math.min(r.left,right-list.offsetWidth-gap))+'px';
    list.style.top=(up?r.top-gap-list.offsetHeight:r.bottom+gap)+'px';
  }
  function highlight(row){
    row.focus({preventScroll:true});
    const pos=row.offsetTop-list.scrollTop;
    if(pos<5)list.scrollTop=row.offsetTop-5;
    else if(pos+row.offsetHeight>list.clientHeight-5)list.scrollTop+=pos+row.offsetHeight-list.clientHeight+5;
  }
  function open(){
    if(button.disabled||!button.offsetWidth||!list.hidden)return;
    list.hidden=false;
    if(topLayer)list.showPopover();
    button.setAttribute('aria-expanded','true');
    place();
    if(!list.hidden)highlight(rows.find(el=>el.dataset.quality===button.value)||rows[0]);
  }
  function choose(row){
    if(!row||list.hidden)return;
    close(true);
    if(row.dataset.quality===button.value)return;
    button.value=row.dataset.quality;
    button.dispatchEvent(new Event('change',{bubbles:true}));
  }
  button.addEventListener('click',()=>list.hidden?open():close(true));
  button.addEventListener('keydown',e=>{
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();e.stopPropagation();open();
    }
  });
  list.addEventListener('click',e=>choose(e.target.closest('[data-quality]')));
  list.addEventListener('keydown',e=>{
    const i=rows.indexOf(document.activeElement),n=rows.length;
    const move={ArrowUp:(i+n-1)%n,ArrowDown:(i+1)%n,Home:0,End:n-1};
    e.stopPropagation();
    if(e.key==='Tab'){close(true);return;}
    if(e.ctrlKey||e.metaKey)return;
    if(e.key==='Escape'){e.preventDefault();close(true);return;}
    if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)choose(rows[i]);return;}
    const next=Number.isInteger(move[e.key])?rows[move[e.key]]:e.key.length===1?
      rows.find(r=>r.querySelector('span').textContent.toLowerCase().startsWith(e.key.toLowerCase())):null;
    if(next){e.preventDefault();highlight(next);}
  });
  const outside=e=>{
    if(!list.hidden&&!button.contains(e.target)&&!list.contains(e.target))close();
  };
  document.addEventListener('pointerdown',outside,true);
  document.addEventListener('focusin',outside);
  window.addEventListener('blur',()=>close());
  window.addEventListener('resize',place);
  window.addEventListener('scroll',e=>{if(!list.hidden&&e.target!==list)place();},{capture:true,passive:true});
  window.visualViewport?.addEventListener('resize',place);
  window.visualViewport?.addEventListener('scroll',place);
  return function sync(p,label){
    if(qxScenePending)close();
    button.disabled=!!qxScenePending;
    button.value=p.mode;
    document.getElementById('qxCurrentProfile').textContent=(p.auto?label('auto')+' · ':'')+label(p.level);
    for(const row of rows){
      const key=row.dataset.quality;
      row.setAttribute('aria-selected',String(p.mode===key));
      row.querySelector('span').textContent=label(key);
      row.querySelector('small').textContent=key==='auto'?label(QXGraphics.recommend()):
        document.querySelector('.qx-presets input[value="'+key+'"]').parentElement.querySelector('small').textContent;
    }
    place();
  };
})();
function syncQualityUI(s=SettingsStore.get()){
  const en=window.I18N?.lang==="en",p=QXGraphics.profile(s);
  const at=id=>document.getElementById(id);
  at('perfAutoToggle').checked=p.auto;
  for(const option of document.querySelectorAll('.qx-presets input'))option.checked=option.value===p.level;
  const label=id=>QXGraphics.title(id,en);
  qxQualityMenu(p,label);
  at("deviceStatusBadge").textContent=p.auto
    ? (en?"Current setting is ":"Сейчас выбрано ")+label(p.level).toLowerCase()+(en?". Resolution follows movement.":". При движении разрешение подстраивается.")
    : (en?"Manual selection is saved on this device.":"Ручной выбор сохраняется на этом устройстве.");
  const descriptions=en?
    ["A lightweight room and fewer reflections. Shadows and anti-aliasing are off by default.",
     "Detailed equipment and soft shadows. Designed for everyday viewing.",
     "Sharper engravings, a more detailed workshop and finer shadows.",
     "Up to 4K when still. Auto scaling lowers resolution during movement. For contact shadows, keep shadows on and anti-aliasing off."]:
    ["Упрощённый зал и меньше отражений. Тени и сглаживание по умолчанию выключены.",
     "Для обычного просмотра установки с мягкими тенями.",
     "Чётче гравировка, детальнее оборудование мастерской и тени.",
     "До 4K в покое. При облёте с автоматическим масштабом разрешение снижается. Для контактных теней оставьте тени включёнными, а сглаживание выключенным."];
  at('qxQualityHint').textContent=descriptions[p.detail];
  const state=window._qx3d?.qualityState?.();
  QXGraphics.showFrame(state);
}
function syncPixelRatioUI(s=SettingsStore.get()){
  syncQualityUI(s);
  const selected=String(s.pixelRatio||"auto");
  document.querySelectorAll("#pixelRatioSwitch [data-px]").forEach(b=>{
    const on=s.perfMode?b.dataset.px==="auto":b.dataset.px===selected;
    b.classList.toggle("active",on);b.setAttribute("aria-pressed",String(on));
    b.disabled=!!s.perfMode;
  });
  const note=document.getElementById("pixelRatioNote"),en=window.I18N?.lang==="en";
  const state=window._qx3d?.qualityState?.();
  if(note)note.textContent=state
    ? (en?"Current frame ":"Кадр ")+state.width+" × "+state.height+(en?" px · ":" точек · ")+fmtRatio(state.ratio)
    : (en?"Screen density ":"Плотность экрана ")+fmtRatio(window.devicePixelRatio||1);
}
window.addEventListener("i18n:changed",()=>syncPixelRatioUI());
document.addEventListener("click",e=>{
  if(e.target.closest?.('.tab-btn[data-page="page-settings"]'))syncPixelRatioUI();
});
document.querySelectorAll("#pixelRatioSwitch [data-px]").forEach(b=>b.addEventListener("click",()=>{
  const v=b.dataset.px==="auto"?"auto":+b.dataset.px;
  SettingsStore.set("pixelRatio",v);
  viz3d?.setPixelRatio?.(effectivePixelRatio());
  syncPixelRatioUI();
}));
function setQualityProfile(id,reset=true){
  if(window._sessionApplying)return;
  const old=SettingsStore.get(),was=QXGraphics.profile(old);
  const next=QXGraphics.apply(id,reset),s=SettingsStore.get();
  if(was.level!==next.level||old.aa!==s.aa||qxScenePending){
    reinit3D();
  }else{
    // Переход между «Авто» и тем же уровнем не пересоздаёт WebGL.
    viz3d?.selectProfile?.(next);
    if(old.shadows!==s.shadows)viz3d?.setShadowsEnabled?.(s.shadows);
    viz3d?.setPixelRatio?.(effectivePixelRatio(s));
  }
  syncSettingsUI();
}
document.querySelectorAll('.qx-presets input').forEach(b=>{
  b.addEventListener("click",()=>setQualityProfile(b.value));
});
document.getElementById("qualityPreset3d").addEventListener("change",e=>setQualityProfile(e.target.value));
document.getElementById("perfAutoToggle").addEventListener("change",e=>{
  const p=QXGraphics.profile(SettingsStore.get());
  setQualityProfile(e.target.checked?"auto":p.level,e.target.checked);
});

document.getElementById("themeDarkBtn").addEventListener("click", ()=>{ SettingsStore.set("theme","dark"); applyTheme("dark"); });
document.getElementById("themeLightBtn").addEventListener("click", ()=>{ SettingsStore.set("theme","light"); applyTheme("light"); });

/* режим для слабовидящих */
function applyA11y(on){
  if(on) document.documentElement.setAttribute("data-a11y", "1");
  else document.documentElement.removeAttribute("data-a11y");
}
/* ПОЧЕМУ У ПЕРЕКЛЮЧАТЕЛЕЙ НАСТРОЕК СТОИТ ПРОВЕРКА window._sessionApplying (правка фазы 24).
   Восстановление автосохранённого сеанса рассылает по всем полям с id события input и change
   (applySessionFields в autosave.js) — иначе не перерисовались бы графики и схема. Но флажки
   ЭТОГО раздела попадают в тот же снимок сеанса (collectSession берёт все input[id]), и на каждом
   запуске программы их обработчики срабатывали как от руки пользователя. Отсюда скриншот Данила
   с четырьмя уведомлениями сразу: «Версия для слабовидящих выключена», «Облегчённый режим 3D
   выключен», «Автосохранение включено» и настоящее «Восстановлен автосохранённый сеанс».
   Убыток был не только косметический: обработчики perfMode и сглаживания вызывают reinit3D(),
   то есть сцена на старте пересобиралась ЛИШНИЕ два раза, а perfAuto заново опрашивал
   производительность устройства.
   Настройки при этом не теряются: источник истины для них — SettingsStore, применённый до первого
   кадра (theme-boot.js) и разложенный по флажкам syncSettingsUI(). Значения в снимке сеанса —
   лишь копия, поэтому пропустить обработчик при восстановлении и правильно, и безопасно. */
document.getElementById("a11yToggle").addEventListener("change", e=>{
  if(window._sessionApplying) return;
  const on = e.target.checked;
  SettingsStore.set("a11y", on);
  applyA11y(on);
  showToast(on ? "Версия для слабовидящих включена" : "Версия для слабовидящих выключена");
});

document.getElementById("settingsShadowToggle").addEventListener("change", e=>{
  if(window._sessionApplying) return;
  const on = e.target.checked;
  SettingsStore.set("shadows", on);
  document.getElementById("vis_shadows").checked = on;
  if(viz3d && viz3d.setShadowsEnabled) viz3d.setShadowsEnabled(on);
});
document.getElementById("settingsAAToggle").addEventListener("change", e=>{
  if(window._sessionApplying) return;             // иначе reinit3D() на каждом восстановлении сеанса
  SettingsStore.set("aa", e.target.checked);
  reinit3D();
});

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/ui/settings.js");
