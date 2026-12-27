/* QUADREX-QMS. Поперечное сечение в тех же координатах и по тем же
   расчётным точкам, что и трёхмерный след. Никакой независимой анимации. */
QXConnections.flightView=function({scene,listen,dispose,scrub,play}){
  const el=id=>document.getElementById(id);
  const meter=el('flightMeter'),slider=el('flightStep'),button=el('flightPlay');
  const ctx=el('flightXY').getContext('2d');
  const en=()=>window.I18N?.lang==='en';
  const label=(ru,english)=>en()?english:ru;
  const setText=(id,s)=>{const o=el(id);if(o.textContent!==s)o.textContent=s;};
  const number=value=>value.toLocaleString(en()?'en-US':'ru-RU',{maximumFractionDigits:2,useGrouping:false});
  const length=n=>number(n)+label(' мм',' mm');
  const time=us=>us>0&&us<.1?number(us*1e3)+label(' нс',' ns'):number(us)+label(' мкс',' µs');
  let cursor=null,dots=null,axis=null,history=null,paths=null,span=0,steps=0,delta=0,beam=false;
  let last=-1,lastPlay=null,nitrogen=null;

  // Положительный X направлен вправо, Y — вверх. Отношение радиуса
  // электрода к апертуре и межцентровое расстояние заданы моделью.
  function drawGrid(){
    const c=document.createElement('canvas');c.width=c.height=260;
    const g=c.getContext('2d'),r=75,h=130;
    const rod=r*quadConfig.rodRadius/quadConfig.r0,d=r+rod;
    const circle=(x,y,v)=>{g.beginPath();g.arc(x,y,v,0,Math.PI*2);};
    g.fillStyle='#121d28';g.fillRect(0,0,260,260);
    circle(h,h,r);g.fillStyle='#182834';g.fill();
    g.strokeStyle='#567080';g.lineWidth=1.4;
    g.beginPath();g.moveTo(0,h);g.lineTo(260,h);g.moveTo(h,0);g.lineTo(h,260);g.stroke();
    g.lineWidth=2;g.setLineDash([6,5]);g.strokeStyle='#b8d6e6';
    circle(h,h,r);g.stroke();g.setLineDash([]);
    for(const [x,y] of [[h-d,h],[h+d,h],[h,h-d],[h,h+d]]){
      const fill=g.createRadialGradient(x,y,rod*.45,x,y,rod);
      fill.addColorStop(0,'#856434');fill.addColorStop(.83,'#d8b565');fill.addColorStop(1,'#ffdf94');
      circle(x,y,rod);g.fillStyle=fill;g.fill();
    }
    g.fillStyle='#261903';g.font='bold 26px sans-serif';g.textAlign='center';g.textBaseline='middle';
    g.fillText('X',231,131);g.fillText('Y',130,27);
    return c;
  }
  function open(){
    axis=drawGrid();
    cursor=new THREE.Group();
    const boundary=[],radius=quadConfig.r0*MM;
    for(let i=0;i<96;i++){
      const angle=2*Math.PI*i/96;
      boundary.push(new THREE.Vector3(radius*Math.cos(angle),radius*Math.sin(angle),0));
    }
    const loop=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(boundary),
      new THREE.LineBasicMaterial({color:0xbfeaff,transparent:true,opacity:.92,depthTest:false,depthWrite:false}));
    loop.renderOrder=12;
    cursor.add(loop);
    dots=new THREE.Points(new THREE.BufferGeometry(),
      new THREE.PointsMaterial({size:3,sizeAttenuation:false,depthTest:false,depthWrite:false,transparent:true,color:0x85ffd4}));
    dots.renderOrder=13;dots.frustumCulled=false;
    dots.geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(60*3),3));
    cursor.add(dots);scene.add(cursor);
    meter.hidden=false;
  }
  function close(){
    if(cursor){scene.remove(cursor);dispose(cursor);cursor.traverse(o=>o.material?.dispose());}
    cursor=dots=paths=history=axis=nitrogen=null;
    meter.hidden=true;
  }
  function load(single,swarm){
    nitrogen=single.reference;
    beam=!!swarm;paths=swarm?.trajectories||[single];history=single.points;
    // Для пучка в каждой траектории записан одинаковый шаг. При потере
    // раньше плоскости отсчёта траектория завершается и больше не видна в сечении.
    span=single.xiMax;
    delta=swarm?.step||0;
    steps=beam?Math.ceil(span/delta-1e-10):history.length-1;
    if(beam&&paths.length>dots.geometry.attributes.position.count)
      dots.geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(paths.length*3),3));
    slider.max=String(steps||1);
    button.disabled=slider.disabled=!steps;
    last=-1;lastPlay=null;
  }
  // В адрес передаём только положение в опыте с азотом. Вкладка с ручными
  // параметрами, автосохранение и опыт с пучком остаются независимыми.
  function bookmark(i=last){
    if(!nitrogen||beam||!cursor||meter.hidden||!Number.isInteger(i)||i<0||
       el('flightSource')?.value!=='nitrogen'||window._sessionApplying)return;
    const hash='#nitrogen-'+nitrogen.setting+'-'+i;
    if(window.location.hash!==hash){
      try{window.history.replaceState(window.history.state,'',hash);}catch{}
    }
  }
  function render(index,playing,force){
    if(!cursor||!paths)return;
    const i=Math.max(0,Math.min(steps,index));
    if(lastPlay===true&&!playing)bookmark(i);
    if(force||lastPlay!==playing||last!==i&&(i===steps||last===steps)){
      const title=playing?label('Пауза','Pause'):i===steps?label('Повторить полёт','Replay flight'):label('Продолжить полёт','Resume flight');
      button.setAttribute('aria-label',title);button.title=title;
      el('flightIcon').setAttribute('d',playing?'M3 2h4v12H3zM10 2h4v12h-4z':i===steps?
        'M3 3V0L0 5l6 1-2-2a5 5 0 1 1-1 5H1a7 7 0 1 0 2-6Z':'M4 2L14 8L4 14Z');
      lastPlay=playing;
    }
    if(!force&&last===i)return;
    last=i;
    const xi=beam?(i===steps?span:Math.min(i*delta,span)):history[i].xi;
    const z=xi/span*quadConfig.rodLength,us=xi*1e6/(Math.PI*RF_FREQ_HZ);
    const pos=dots.geometry.attributes.position;
    cursor.position.z=(z-quadConfig.rodLength/2)*MM;
    ctx.drawImage(axis,0,0);
    const xy=p=>[130+p.x*75,130-p.y*75];
    let count=0;
    if(!beam){
      ctx.beginPath();
      // Два последних периода, без искусственного соединения конца и начала.
      let start=i;
      while(start>0&&history[start-1].xi>=xi-2*Math.PI)start--;
      ctx.moveTo(...xy(history[start]));
      for(let j=start+1;j<=i;j++)ctx.lineTo(...xy(history[j]));
      ctx.strokeStyle=paths[0].stable?'#6bd9b8':'#ff9c80';ctx.lineWidth=3;ctx.stroke();
    }
    for(const t of paths){
      if(!t.stable&&t.points[t.points.length-1].xi<=xi&&beam)continue;
      const p=t.points[Math.min(i,t.points.length-1)];
      const scale=quadConfig.r0*MM;
      pos.setXYZ(count++,p.x*scale,p.y*scale,0);
      ctx.beginPath();ctx.arc(...xy(p),beam?4:8,0,Math.PI*2);
      ctx.fillStyle=beam||t.stable?'#7ef0be':'#ff8067';
      ctx.fill();ctx.lineWidth=beam?1:2;ctx.strokeStyle=beam?'#12232da8':'white';ctx.stroke();
    }
    dots.visible=beam;dots.geometry.setDrawRange(0,count);pos.needsUpdate=true;
    slider.value=String(i);
    const dist=length(z),t=time(us),n=beam?count+' / '+paths.length:length(Math.hypot(history[i].x,history[i].y)*quadConfig.r0);
    const metric=beam?label('Ионов','Ions'):label('От оси','Radius');
    const end=beam?label('Пучок','Beam'):label('Ион','Ion');
    setText('flightMode',nitrogen?label('Фильтр · m/z ','Filter · m/z ')+number(nitrogen.setting):end+' · m/z '+DEMO_ION_MASS_AMU);
    setText('flightOutcome',!steps?label('За апертурой','Outside aperture'):
      i<steps?label('Сечение XY','XY section'):
      beam?label('На выходе','At exit'):paths[0].stable?label('Пролёт завершён','Through'):label('Граница апертуры','Aperture reached'));
    setText('flightMetric',metric);setText('flightR',n);setText('flightZ',dist);setText('flightTime',t);
    slider.setAttribute('aria-valuetext',dist+', '+t+', '+metric+' '+n);
  }
  listen(slider,'input',()=>scrub(+slider.value));
  listen(slider,'change',()=>bookmark(+slider.value));
  listen(el('flightMass'),'change',()=>bookmark());
  listen(el('flightSource'),'change',()=>{
    if(el('flightSource').value==='nitrogen')bookmark();
    else if(/^#nitrogen-/.test(window.location.hash)){
      try{window.history.replaceState(window.history.state,'',window.location.href.split('#')[0]);}catch{}
    }
  });
  listen(button,'click',play);
  return {open,close,load,render,steps:()=>steps,index:()=>last};
};
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/flight-view.js");
