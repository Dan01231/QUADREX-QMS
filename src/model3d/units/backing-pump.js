/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ---- УЗЕЛ СБОРКИ «backing-pump» — форвакуумный насос MVP 015-2 и сильфонный шланг DN 16 от турбонасоса ---- 1.39:
   код перенесён без изменений из buildAssembly (src/model3d/assembly.js); вызов — QXUnits.run('backing-pump', K) при
   cfg.visHousing и cfg.visPeriph. Первая строка функции берёт из общего набора K только нужные узлу имена (размеры,
   материалы, генераторы деталей buildAssembly); hoseStartF, kfJoint — от предыдущих узлов. */
QXUnits.register('backing-pump', function(K){
  const {annulusPlate, assemblyGroup, bellowsAlongCurve, cfg, foreFace, hoseStartF, hR, kfJoint, metalMat, pumpPortLen,
    pumpPortR} = K;
  /* ===== ФОРВАКУУМНЫЙ НАСОС MVP 015-2 — узел пересобран в ревизии 1.31 =====
     Компоновка по руководству MVP 015-2 AC (рис. 2: выключатель, ввод C14 с
     фиксирующей планкой, переключатель напряжения, клапан газобалласта на банджо-болте,
     вход, две мембранные головки, глушитель выхлопа, межступенчатая трубка, плита,
     4 резиновые опоры; замена мембраны: крышка головки на 4 винтах с внутренним
     шестигранником, промежуточная плита, клапанные пластины, мембрана на шатуне).
     Габарит корпуса 286,5 × 163 × 154 мм (cfg.backingEnvelopeMm). Скрытые размеры
     (статор, ротор, эксцентрик, шатуны) — функциональная учебная реконструкция, не
     заводская CAD.
     Локальные оси насоса: x — ось двигателя (+x к вентилятору), y — вверх от пола,
     z — поперёк; головки «оппозитом» на ±z у переднего (−x) торца. Все размеры ниже —
     в мм, перевод в сцену — S()/PX()/PY()/PZ().
     Почему пересобран: в 1.30 крышки головок были повёрнуты «ромбом» на 45° и
     протыкали гребёнки рёбер, межступенчатая трубка шла сквозь картер, впуск был
     вертикальной трубкой поверх головки, а внутри стоял один цилиндр «картер». */
  currentPart = "backing";
  const bpStart=assemblyGroup.children.length;
  const bpEnv=cfg.backingEnvelopeMm;
  const bpX=35,bpZ=32,bpFloor=-(hR+pumpPortLen)-(pumpPortR*2.6)*1.15-hR*.30;
  const S=v=>v*MM,PX=x=>bpX+x*MM,PY=y=>bpFloor+y*MM,PZ=z=>bpZ+z*MM;
  const AXY=76;                                   // ось двигателя над полом, мм
  // ---- материалы узла ----
  const bpCase=metalMat(0xc3c8cc,{roughness:.62,metalness:.67,userData:{finish:"cast"}});          // 1.44: литой и фрезерованный алюминий без окраски (по фото изделия; до 1.44 — RAL 7035)
  const bpMach=metalMat(0xa4acb3,{roughness:.3,metalness:.86});           // обработанный алюминий
  const bpDark=metalMat(0x2a3035,{roughness:.62,metalness:.3});           // порошковая окраска (плита, клеммная коробка)
  const bpBlack=new THREE.MeshStandardMaterial({color:0x17191c,roughness:.55,metalness:.08}); // пластмасса
  const bpRubber=new THREE.MeshStandardMaterial({color:0x0f1112,roughness:.92,metalness:0});
  const bpSteel=metalMat(0xc4cad0,{roughness:.28,metalness:.92});        // оцинкованный крепёж
  const bpSock=metalMat(0x2c3136,{roughness:.55,metalness:.6});           // шестигранные гнёзда
  const bpCopper=metalMat(0xb87333,{roughness:.36,metalness:.86});
  const bpLam=metalMat(0x5a6269,{roughness:.46,metalness:.72});           // пакет статора
  const bpRotorM=metalMat(0x8e969d,{roughness:.36,metalness:.82});
  const bpNickel=metalMat(0xc9ced3,{roughness:.22,metalness:.95});        // никелированная латунь фитингов
  const bpPtfe=new THREE.MeshStandardMaterial({color:0x1e2125,roughness:.62,metalness:.04}); // трубка EPDM/PTFE
  const bpBronze=metalMat(0x9a7a4c,{roughness:.82,metalness:.55});        // спечённая бронза глушителя
  const bpBore=metalMat(0x30363c,{roughness:.6,metalness:.55,side:THREE.DoubleSide});   // 1.35: стенки сверлёных каналов
  /* 1.44: ЦВЕТА И МАТЕРИАЛЫ ПО ФОТО ИЗДЕЛИЯ: клеммная коробка и кожух вентилятора — красный пластик, плита насоса — анодированный
     алюминий, глушитель — серый пластик, межступенчатая трубка — прозрачный ПВХ с пружиной, угловые штуцеры — чёрный пластик.
     До 1.44 коробка, кожух и плита были тёмно-серыми, трубка — непрозрачной, грани головок и торец картера — гладкими. */
  const bpRed=new THREE.MeshStandardMaterial({color:0xc7212b,roughness:.46,metalness:.05,userData:{finish:"molded"}});
  const bpRedDark=new THREE.MeshStandardMaterial({color:0x96171f,roughness:.55,metalness:.05});
  const bpPlateAl=metalMat(0xcbd0d4,{roughness:.3,metalness:.8});
  const bpGreyPl=new THREE.MeshStandardMaterial({color:0x6a6f75,roughness:.58,metalness:.05});
  const bpClear=new THREE.MeshStandardMaterial({color:0xe3ebee,roughness:.1,metalness:0,transparent:true,opacity:.34,depthWrite:false});
  // ---- построители (мм) ----
  const bpPut=(m,x,y,z,parent,origin)=>{const o=origin||[0,0,0];if(parent){m.position.set(S(x-o[0]),S(y-o[1]),S(z-o[2]));m.userData.part="backing";parent.add(m);}else{m.position.set(PX(x),PY(y),PZ(z));assemblyGroup.add(m);}m.castShadow=true;return m;};
  const bpBoxM=(sx,sy,sz,x,y,z,mat,parent,origin)=>bpPut(new THREE.Mesh(new THREE.BoxGeometry(S(sx),S(sy),S(sz)),mat),x,y,z,parent,origin);
  // цилиндр вдоль оси a ('x' | 'y' | 'z'): поворачивается МЕШ, а не геометрия —
  // так метаданные стаба проверок (_cyl по локальной Y) совпадают с реальной осью
  const bpCylM=(r1,r2,len,a,x,y,z,mat,seg,parent,origin,open)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(S(r1),S(r2),S(len),seg||32,1,!!open),mat);if(a==='x')m.rotation.z=-Math.PI/2;else if(a==='z')m.rotation.x=Math.PI/2;return bpPut(m,x,y,z,parent,origin);};
  /* 1.35: шестигранник со сквозным каналом ri: выдавливание по оси a от плоскости x0 на длину len (как bpRingM) */
  const bpHexRingM=(af,ri,len,a,x0,y,z,mat)=>{const R=S(af/Math.sqrt(3)),s=new THREE.Shape();for(let k=0;k<6;k++){const t=k*Math.PI/3;if(k)s.lineTo(R*Math.cos(t),R*Math.sin(t));else s.moveTo(R,0);}s.closePath();const h=new THREE.Path();h.absarc(0,0,S(ri),0,Math.PI*2,true);s.holes.push(h);const m=new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth:S(len),bevelEnabled:false,curveSegments:24}),mat);if(a==='x')m.rotation.y=Math.PI/2;else if(a==='y')m.rotation.x=-Math.PI/2;m.userData.bore=S(ri);return bpPut(m,x0,y,z);};
  const bpHexM=(af,len,a,x,y,z,mat,parent,origin)=>{const g=new THREE.CylinderGeometry(S(af/Math.sqrt(3)),S(af/Math.sqrt(3)),S(len),6);g.rotateY(Math.PI/6);const m=new THREE.Mesh(g,mat);if(mat===bpSock)m.userData.feature='screwSocket';   /* 1.38: гнездо под ключ, не гайка */if(a==='x')m.rotation.z=-Math.PI/2;else if(a==='z')m.rotation.x=Math.PI/2;return bpPut(m,x,y,z,parent,origin);};
  // кольцо/шайба: выдавливание по оси a от плоскости привязки (x0) на длину len
  const bpRingM=(ri,ro,len,a,x,y,z,mat,parent,origin,seg)=>{const m=annulusPlate(S(ri),S(ro),S(len),mat,seg||48);if(a==='x')m.rotation.y=Math.PI/2;else if(a==='y')m.rotation.x=-Math.PI/2;return bpPut(m,x,y,z,parent,origin);};
  // тело вращения вокруг оси x: профиль [[r, x], ...] в мм
  const bpLatheX=(pts,x0,y,z,mat,seg,parent,origin)=>{const m=new THREE.Mesh(new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(S(p[0]),S(p[1]))),seg||64),mat);m.rotation.z=-Math.PI/2;return bpPut(m,x0,y,z,parent,origin);};
  const bpLatheY=(pts,x,y0,z,mat,seg)=>bpPut(new THREE.Mesh(new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(S(p[0]),S(p[1]))),seg||48),mat),x,y0,z);
  // скруглённый прямоугольник w×h (мм) с радиусом r; holes — пути-отверстия
  const bpRR=(w,h,r,cx,cy)=>{const s=new THREE.Shape(),x0=S(cx||0),y0=S(cy||0),a=S(w/2),b=S(h/2),q=S(r);s.moveTo(x0-a+q,y0-b);s.lineTo(x0+a-q,y0-b);s.absarc(x0+a-q,y0-b+q,q,-Math.PI/2,0,false);s.lineTo(x0+a,y0+b-q);s.absarc(x0+a-q,y0+b-q,q,0,Math.PI/2,false);s.lineTo(x0-a+q,y0+b);s.absarc(x0-a+q,y0+b-q,q,Math.PI/2,Math.PI,false);s.lineTo(x0-a,y0-b+q);s.absarc(x0-a+q,y0-b+q,q,Math.PI,1.5*Math.PI,false);return s;};
  const bpRRPath=(w,h,r,cx,cy)=>{const s=new THREE.Path(),x0=S(cx||0),y0=S(cy||0),a=S(w/2),b=S(h/2),q=S(r);s.moveTo(x0-a+q,y0-b);s.absarc(x0-a+q,y0-b+q,q,1.5*Math.PI,Math.PI,true);s.lineTo(x0-a,y0+b-q);s.absarc(x0-a+q,y0+b-q,q,Math.PI,Math.PI/2,true);s.lineTo(x0+a-q,y0+b);s.absarc(x0+a-q,y0+b-q,q,Math.PI/2,0,true);s.lineTo(x0+a,y0-b+q);s.absarc(x0+a-q,y0-b+q,q,0,-Math.PI/2,true);return s;};
  const bpCirc=(r,cx,cy)=>{const p=new THREE.Path();p.absarc(S(cx||0),S(cy||0),S(r),0,Math.PI*2,true);return p;};
  // выдавливание контура вдоль оси a ('x'|'y'|'z') на длину len от плоскости from (мм);
  // контур задан в осях (x,y) для 'z', (z,y) для 'x', (x,z) для 'y'
  const bpExtr=(shape,a,from,len,mat,cs)=>{const g=new THREE.ExtrudeGeometry(shape,{depth:S(len),bevelEnabled:false,curveSegments:cs||10});if(a==='x')g.rotateY(-Math.PI/2),g.translate(S(from+len),0,0);else if(a==='y')g.rotateX(Math.PI/2),g.translate(0,S(from+len),0);else g.translate(0,0,S(from));const m=new THREE.Mesh(g,mat);m.position.set(bpX,bpFloor,bpZ);m.castShadow=true;assemblyGroup.add(m);return m;};
  // для 'x': rotateY(−π/2) переводит (sx, sy, d) → (−d, sy, sx): контур (z, y), выдавливание к −x,
  // поэтому геометрия сдвигается на from+len — тело занимает x ∈ [from, from+len].
  // для 'y': rotateX(π/2) переводит (sx, sy, d) → (sx, −d, sy): контур (x, z), тело y ∈ [from, from+len].

  // ---- 1) плита и резиновые опоры ----
  bpExtr(bpRR(274,132,10),'y',12,4,bpPlateAl).userData.feature='pumpBasePlate';
  for(const sx of[-1,1])for(const sz of[-1,1]){const fx=118*sx,fz=54*sz;
    bpLatheY([[0,0],[12.5,0],[14,1.6],[14,8.6],[11.5,12.05],[0,12.05]],fx,0,fz,bpRubber,32);
    bpCylM(6.2,6.2,.9,'y',fx,16.4,fz,bpSteel,24);
    bpLatheY([[0,0],[5,0],[5,.7],[4.3,1.8],[2.6,2.6],[0,2.75]],fx,16.8,fz,bpSteel,24).userData.feature='footScrewHead';
    bpHexM(3,.5,'y',fx,19.35,fz,bpSock);}

  // ---- 2) двигатель: оребрённый корпус (один профиль), щиты, лапа ----
  let motorTop;
  { const Rc=47,Rt=53,Rb=41.5,fins=[];
    /* 1.44: рёбра через 5,625° (38 рёбер толщиной 1,9 мм, как у корпуса на фото изделия); сверху без рёбер в секторе ±48° — прилив под
       клеммную коробку, снизу ±26° — лапа. До 1.44 — 20 рёбер по 3,2 мм и гладкая площадка шильдика на боку. */
    for(let k=0;k<64;k++){const d=k*5.625,dd=d>180?d-360:d;if(Math.abs(dd)<48||Math.abs(Math.abs(dd)-180)<26)continue;fins.push(dd*Math.PI/180);}
    fins.sort((a,b)=>a-b);
    // профиль в (sx, sy) = (z, y − AXY); угол θ от +y к +z
    const P=(r,th,t)=>[S(r*Math.sin(th)+t*Math.cos(th)),S(r*Math.cos(th)-t*Math.sin(th))];
    const sh=new THREE.Shape(),pts=[];
    const arc=(a0,a1)=>{const n=Math.max(1,Math.ceil((a1-a0)/(4*Math.PI/180)));for(let i=1;i<n;i++){const a=a0+(a1-a0)*i/n;pts.push(P(Rc,a,0));}};
    const half=(r,t)=>Math.asin(t/r);
    fins.forEach((a,i)=>{const a0=a-half(Rc,.95),a1=a+half(Rc,.95);
      pts.push(P(Rc,a,-.95),P(Rt,a,-.65),P(Rt+.3,a,0),P(Rt,a,.65),P(Rc,a,.95));
      const next=i<fins.length-1?fins[i+1]-half(Rc,.95):fins[0]+Math.PI*2-half(Rc,.95);arc(a1,next);});
    // Проём вывода обмоток у задней лобовой части. Основной профиль открыт к седлу.
    // Только локальный участок x = 53,05…56,25 мм остаётся открытым под втулку.
    const neck=11.72,ao=Math.asin(neck/Rc),ai=Math.asin(neck/Rb);
    const main=pts.filter(([z,y])=>y<=0||Math.abs(z)>S(neck)).sort((p,q)=>{
      const a=([z,y])=>(Math.atan2(z,y)+2*Math.PI)%(2*Math.PI);
      return a(p)-a(q);
    });
    const section=(a,r,b,n)=>Array.from({length:n+1},(_,i)=>P(r,a+(b-a)*i/n,0));
    const profile=(shape,p,x,len,name)=>{
      p.forEach(([u,v],i)=>i?shape.lineTo(u,v):shape.moveTo(u,v));shape.closePath();
      const m=bpExtr(shape,'x',x,len,bpCase,6);m.position.y=PY(AXY);m.userData.feature=name;
    };
    profile(sh,[P(Rc,ao,0),...main,P(Rc,-ao,0),...section(2*Math.PI-ai,Rb,ai,96)],-52,136,'motorFinnedHousing');
    const top=section(-ao,Rc,ao,12),cap=[...top,...section(ai,Rb,-ai,12)];
    // Одинаковые образующие двух сопрягаемых поверхностей вплоть до последней вершины.
    const arcTop=[...main.filter(([z,y])=>y>0&&Math.abs(z)<S(36)),...top].sort((a,b)=>a[0]-b[0]);
    const edge=s=>{
      const z=s*S(33.98),i=arcTop.findIndex(p=>p[0]>=z);
      if(i<1)return [z,S(Math.sqrt(Rc*Rc-33.98*33.98))];
      const a=arcTop[i-1],b=arcTop[i];return [z,a[1]+(b[1]-a[1])*(z-a[0])/(b[0]-a[0])];
    };
    motorTop=[edge(-1),...arcTop.filter(([z])=>Math.abs(z)<S(33.98)),edge(1)];
    for(const [x,len] of [[-52,105.05],[56.25,27.75]])profile(new THREE.Shape(),cap,x,len,'motorCrown');
    // передний щит (к картеру) и задний щит с подшипниковым гнездом
    bpLatheX([[16,-58.5],[50,-58.5],[50,-51.5],[16,-51.5],[16,-58.5]],0,AXY,0,bpCase,72);   /* 1.40: щит от плоскости картера (заходил в неё на 0,5 мм) */
    bpLatheX([[16,83.5],[50,83.5],[50,89.5],[47,91],[22,91],[20,97],[16,97],[16,83.5]],0,AXY,0,bpCase,72);
    bpLatheX([[50.1,86.5],[53.65,86.5],[53.65,90],[50.1,90],[50.1,86.5]],0,AXY,0,bpMach,72);   // буртик под кожух вентилятора (посадочный зазор 0,1 мм)
    // стяжные шпильки статора — гайки на переднем щите (вне картера)
    for(const th of[0,Math.PI/2,Math.PI,1.5*Math.PI])bpHexM(8,4,'x',-60.5,AXY+44*Math.cos(th),44*Math.sin(th),bpSteel).userData.wrenchAudit='skip:гайки стяжных шпилек статора затягивают на заводе до установки двигателя на картер';   /* 1.40: гайки на щите (щит от плоскости картера −58,5) */
    // задняя лапа: литая стойка с привалочной площадкой и двумя болтами
    bpBoxM(22,17.5,36,67,24.75,0,bpCase);bpBoxM(30,4.1,60,67,17.95,0,bpCase);
    for(const sz of[-1,1]){bpCylM(5.2,5.2,1,'y',67,20.5,24*sz,bpSteel,20);bpHexM(8,3.6,'y',67,22.8,24*sz,bpSteel).userData.wrenchAudit='skip:болты задней лапы двигателя — заводская сборка насоса (затягивают до установки кожуха вентилятора и двигателя на плиту)';}
    // кожух вентилятора и решётка
    bpLatheX([[53.5,86],[55,86],[55,142.05],[54.2,143.25],[46,143.25],[46,141.75],[53.5,141.75],[53.5,86]],0,AXY,0,bpRed,72).userData.feature='motorFanCover';
    for(const th of[Math.PI/3,Math.PI,5*Math.PI/3]){const sc=bpCylM(2.8,2.8,1.6,'y',89,AXY+55.6*Math.cos(th),55.6*Math.sin(th),bpSteel,16);sc.rotation.x=th;}
    for(const[ri,ro]of[[36,38.5],[25,27.5],[14,16.5]])bpRingM(ri,ro,1.5,'x',141.75,AXY,0,bpRed,null,null,64);
    bpCylM(8,8,1.5,'x',142.5,AXY,0,bpRed,32);
    for(let k=0;k<8;k++){const th=Math.PI/8+k*Math.PI/4,sp=bpBoxM(1.3,38.5,3,142.5,AXY+27.25*Math.cos(th),27.25*Math.sin(th),bpRed);sp.rotation.x=th;}   // 1.32: тоньше колец — грани не совпадают
    /* 1.44: табличка насоса — на крышке клеммной коробки, как у изделия (раздел 3); площадка и шильдик на боку двигателя сняты */
  }

  // ---- 3) клеммная коробка: выключатель (+z), ввод C14 с планкой (−z), переключатель 115/230 (+x) ----
  /* 1.44: ПРИЛИВ ПОД КОРОБКУ — заодно с корпусом двигателя: седло по цилиндру корпуса (R 47 мм) с плоской
     площадкой 80 × 68 мм; коробка стоит на площадке через уплотнение, контур площадки повторяет контур коробки. До 1.44 под
     коробкой 76 × 68 мм был брусок 80 × 44 мм: коробка свисала с него и «лежала» поверх рёбер. */
  {
    const extrSeat=(edge,x,len,feature)=>{
      const sh=new THREE.Shape();
      sh.moveTo(edge[0][0],S(125.2));sh.lineTo(edge[edge.length-1][0],S(125.2));
      for(let i=edge.length-1;i>=0;i--)sh.lineTo(edge[i][0],S(AXY)+edge[i][1]);
      sh.closePath();
      bpExtr(sh,'x',x,len,bpCase,4).userData.feature=feature;
    };
    for(const [x,len] of [[-20,73.05],[56.25,3.75]])extrSeat(motorTop,x,len,'motorTerminalBoxSeat');
    for(const s of [-1,1])extrSeat(motorTop.filter(([z])=>s*z>=S(11.72)-1e-8),53.05,3.2,'pumpWiringSlot');
  }
  { const seal=bpRR(75,67,4.5,20,0);
    seal.holes.push(bpRRPath(3.2,23.44,.23,54.65,0));
    const earthPass=new THREE.Path();earthPass.absarc(S(39.1),S(-22.44),S(2.5),0,2*Math.PI,true);
    seal.holes.push(earthPass);
    bpExtr(seal,'y',125.2,.8,bpRubber).userData.feature='pumpTerminalBoxGasket';
  }
  { const cb=new THREE.Group();cb.position.set(bpX,bpFloor,bpZ);cb.userData.part='backing';assemblyGroup.add(cb);
    QXConnections.mvp(cb,bpRed,bpBlack,bpRubber,AXY*MM);
    const lid=bpRR(78,70,6,20,0);
    for(const x of[-12,52])for(const z of[-28,28]){
      const p=new THREE.Path();p.absarc(S(x),S(z),S(1.25),0,2*Math.PI,true);lid.holes.push(p);
      bpLatheY([[0,0],[3,0],[2.6,1],[1.4,1.45],[0,1.5]],x,152.5,z,bpSteel,16).userData.feature='pumpBoxCoverHead';
    }
    bpExtr(lid,'y',149,3.5,bpRed).userData.feature='pumpTerminalBoxLid';
    // клавишный выключатель I/O с подсветкой
    /* 1.32: клавишный выключатель I/O, как у серийных насосов: рамка со скруглёнными углами
       и проёмом, клавиша-качалка с ломаным профилем (нажата сторона «I» — насос включён),
       маркировка I и O на гранях клавиши (по нормали грани, без совпадения поверхностей). */
    { const fr=bpRR(24,18,2.2,4,137);fr.holes.push(bpRRPath(18.6,12.6,1.2,4,137));
      const bz=bpExtr(fr,'z',34,2.6,bpBlack,8);bz.userData.feature='pumpMainsSwitchBezel';
      bpBoxM(18.6,12.6,.6,4,137,34.2,new THREE.MeshStandardMaterial({color:0x0b0c0d,roughness:.7}));   // дно проёма
      const rs=new THREE.Shape();rs.moveTo(S(34.5),S(131.1));rs.lineTo(S(36.0),S(131.1));rs.lineTo(S(36.25),S(137));rs.lineTo(S(37.8),S(142.9));rs.lineTo(S(34.5),S(142.9));rs.closePath();
      const rk=bpExtr(rs,'x',-4.6,17.2,new THREE.MeshStandardMaterial({color:0x151618,roughness:.32,metalness:.05}),4);rk.userData.feature='pumpMainsSwitch';
      const mkW=new THREE.MeshStandardMaterial({color:0xf2f2f2,roughness:.5});
      const tI=Math.atan2(.25,5.9),tO=Math.atan2(1.55,5.9);
      const mI=bpBoxM(1.2,3.2,.3,4,133.6-.004,36.09+.13,mkW);mI.rotation.x=tI;
      const mO=bpRingM(1.0,1.7,.3,'z',4,140.0-.02,37.03+.02,mkW,null,null,32);mO.rotation.x=tO; }
    /* 1.44: на грани к головкам (−x) — панель с держателем предохранителей (колпачок со шлицем) и поворотным переключателем
       напряжения 115/230 В (по руководству, рис. 2 и 7, и фото изделия); до 1.44 — ползунок на грани +x */
    const trim=bpRR(40,17,.35,0,137.5);
    for(const z of [-9,9]){
      const p=new THREE.Path();p.absarc(S(z),S(137.5),S(3.40),0,2*Math.PI,true);trim.holes.push(p);
      bpCylM(3.23,3.23,.82,'x',-18.41,137.5,z,bpBlack,32).userData.feature=z>0?'mvpSelectorSpindle':'mvpFuseInsert';
    }
    bpExtr(trim,'x',-18.82,.82,bpRedDark).userData.feature='pumpTerminalPanel';
    { const mkW=new THREE.MeshStandardMaterial({color:0xeef0f1,roughness:.5});
      bpCylM(5.6,5.6,4.2,'x',-20.92,137.5,-9,bpBlack,32).userData.feature='pumpFuseHolder';bpBoxM(.3,1.3,7.6,-23.18,137.5,-9,bpSock).userData.feature='pumpFuseHolderSlot';
      bpCylM(5.6,5.6,3.4,'x',-20.52,137.5,9,bpBlack,32).userData.feature='pumpVoltageSelector';bpBoxM(.3,7.2,1.2,-22.38,139.2,9,mkW).userData.feature='pumpVoltageSelectorMark'; }
    // ввод C14: фланец, гнездо; вилка шнура и фиксирующая планка — в mainsCable (ниже)
    // Наружные половины литого корпуса. Три штыря продолжаются в клеммную коробку.
    for(const [w,h,y,z,t] of [[31,25,137,-36,2],[24,17,136,-36.7,.7]]){
      const insert=bpRR(w,h,.6,20,y);
      for(const x of [13.5,20,26.5])insert.holes.push(bpRRPath(2.26,.90,.03,x,x===20?140.5:136));
      bpExtr(insert,'z',z,t,bpBlack).userData.feature='pumpInletFlange';
    }
  }

  /* 1.44: ТАБЛИЧКИ НА КРЫШКЕ КОРОБКИ (руководство MVP 015-2, рис. 1): заводская табличка (надписи изделия: место изготовления,
     Mod., P/N, S/N, быстрота откачки, мощность, масса, напряжение, знак CE и знак раздельного сбора) и красная наклейка о
     переключателе напряжения (DE/EN, белым по красному). Знак изготовителя не воспроизводится. */
  { const QP=window.QXPurchased;
    if(QP){ const ink='#15181b';
      const rp=QP.sticker('qx144-mvpRating',5.2,2.6,(c,W,H)=>{QP.plate(c,W,H,'#cdd1d4','#50565c');const t=(s,x,y,px,o)=>QP.text(c,s,x,y,px,Object.assign({color:ink},o||{}));
        t('D-35614 Asslar',W*.04,H*.15,H*.08,{maxW:W*.5});
        /* знак CE и знак раздельного сбора электроприборов (EN 50419) — справа сверху */
        c.strokeStyle=ink;c.lineWidth=H*.022;const cy=H*.10,r=H*.055;for(const [cx,e] of [[W*.72,0],[W*.80,1]]){c.beginPath();c.arc(cx,cy,r,Math.PI*.25,Math.PI*1.75,false);c.stroke();if(e){c.beginPath();c.moveTo(cx-r*.15,cy);c.lineTo(cx+r*.75,cy);c.stroke();}}
        const bx=W*.90;c.strokeRect(bx-H*.04,H*.05,H*.08,H*.10);c.beginPath();c.moveTo(bx-H*.06,H*.035);c.lineTo(bx+H*.06,H*.035);c.moveTo(bx-H*.07,H*.02);c.lineTo(bx+H*.07,H*.17);c.moveTo(bx+H*.07,H*.02);c.lineTo(bx-H*.07,H*.17);c.stroke();
        [['Mod.','MVP 015-2'],['P/N','PK T05 100'],['S/N','000000000'],['S(N₂)','0.5 / 0.7 m³/h   50 / 60 Hz'],['IP','20             Mass  6.5 kg']].forEach((r,i)=>{t(r[0],W*.04,H*(.32+i*.12),H*.075,{maxW:W*.14});t(r[1],W*.20,H*(.32+i*.12),H*.075,{bold:true,maxW:W*.76});});
        t('100–115 / 208–236 V AC  50/60 Hz',W*.04,H*.93,H*.068,{maxW:W*.6});t('Made in Germany',W*.96,H*.93,H*.06,{align:'right',maxW:W*.32});},
        {feature:'pumpNameplate',px:768,roughness:.45,metalness:.3});
      rp.rotation.x=-Math.PI/2;bpPut(rp,20,152.52,11);
      const vl=QP.sticker('qx144-mvpVoltage',5.2,1.8,(c,W,H)=>{c.fillStyle='#c41f29';c.fillRect(0,0,W,H);c.strokeStyle='#ffffff';c.lineWidth=H*.03;c.strokeRect(H*.06,H*.06,W-H*.12,H-H*.12);
        const t=(s,y,o)=>QP.text(c,s,W*.06,y,H*.095,Object.assign({color:'#ffffff',maxW:W*.88},o||{}));
        t('Vor Inbetriebnahme: Vorhandene Netzspannung am',H*.26,{bold:true});t('Spannungswahlschalter der Pumpe einstellen (siehe Betriebsanleitung).',H*.42);
        t('Electrical connection: Set supply voltage on voltage',H*.66,{bold:true});t('selection switch (see operating instructions).',H*.82);},
        {feature:'pumpVoltageLabel',px:768});
      vl.rotation.x=-Math.PI/2;bpPut(vl,20,152.52,-14.5);
    }
    /* проволочный крюк для сетевого шнура на торце коробки (+x), концы — в приливах стенки */
    for(const z of[-18,18]){const pts=[[57.6,147],[63,147],[66,144],[66,136],[63,133],[57.6,133]].map(([x,y])=>new THREE.Vector3(PX(x),PY(y),PZ(z)));
      const hk=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,false,'centripetal',.5),48,S(1.4),12,false),bpSteel);
      hk.userData.feature='pumpCableHook';hk.userData.embedded='концы проволочного крюка запрессованы в приливы стенки коробки';hk.castShadow=true;assemblyGroup.add(hk);}
  }

  const roundedOutline=(w,h,r,cx,cy)=>{const p=[];for(const [qx,qy,a0] of [[cx+w/2-r,cy-h/2+r,-Math.PI/2],[cx+w/2-r,cy+h/2-r,0],[cx-w/2+r,cy+h/2-r,Math.PI/2],[cx-w/2+r,cy-h/2+r,Math.PI]])for(let k=0;k<=6;k++){const a=a0+k/6*Math.PI/2;p.push([S(qx+r*Math.cos(a)),S(qy+r*Math.sin(a))]);}return p;};
  // ---- 4) картер: литой корпус (рамка вдоль z), лапа, крышка обслуживания ----
  { const sh=bpRR(77.5,80,8,-97.25,AXY);sh.holes.push(bpRRPath(58,64,6,-99,AXY));
    /* 1.40: картер — одно тело QXCSG: рамка 77,5 × 80 мм с полостью 58 × 64 мм, в стенке со стороны двигателя гнездо подшипника
       Ø31,9 × 7,6 мм и отверстие вала Ø14,4 мм (до 1.40 вал и подшипник проходили сквозь сплошную стенку) */

    const C=window.QXCSG,cc=new THREE.Mesh(C.geometry('qx140-mvpCrankcase',()=>C.prism(roundedOutline(77.5,80,8,-97.25,AXY),S(-34),S(34)).subtract(C.prism(roundedOutline(58,64,6,-99,AXY),S(-35),S(35)))
      .subtract(C.cylinder([S(-66.1),S(AXY),0],[S(-58.4),S(AXY),0],S(15.97),48)).subtract(C.cylinder([S(-70.1),S(AXY),0],[S(-66.0),S(AXY),0],S(7.2),24))),bpCase);
    cc.position.set(bpX,bpFloor,bpZ);cc.castShadow=true;assemblyGroup.add(cc);cc.userData.feature='pumpCrankcase';
    bpBoxM(54,21,40,-99,26.5,0,bpCase);bpBoxM(70,4.1,64,-99,17.95,0,bpCase);
    for(const x of[-129.5,-68.5])for(const z of[-27,27]){bpCylM(5.2,5.2,1,'y',x,20.5,z,bpSteel,20);bpHexM(8,3.6,'y',x,22.8,z,bpSteel);}
    /* 1.44: торец картера (−x) — литые вертикальные рёбра высотой 7 мм и четыре прилива винтов ромбом с чёрными заглушками
       (по фото изделия); до 1.44 — гладкий торец с круглой крышкой на 4 винтах. Рёбра на 0,1 мм, приливы на 0,2 мм в стенке картера
       (одно литьё; разная глубина — чтобы их скрытые торцы не лежали в одной плоскости), у приливов рёбра обрезаны по окружности прилива и заходят в него на 0,3 мм. Габарит по длине — 286,5 мм
       по чертежу изделия (заглушки до x = −143,2 мм, как головки винтов прежней крышки). */
    { const plugs=[[17,0],[0,17],[-17,0],[0,-17]].map(([dy,dz])=>[AXY+dy,dz]),RB=6;
      for(let k=0;k<11;k++){const z=-30+6*k,cuts=[];
        for(const [yc,zc] of plugs){const dz=Math.max(0,Math.abs(zc-z)-0.95);if(dz<RB-0.3){const h=Math.sqrt((RB-0.3)**2-dz*dz);cuts.push([yc-h,yc+h]);}}
        cuts.sort((a,b)=>a[0]-b[0]);let y0=AXY-36;
        for(const [c0,c1] of[...cuts,[AXY+36,AXY+36]]){const y1=Math.min(c0,AXY+36);if(y1-y0>2)bpBoxM(7.1,y1-y0,1.9,-139.45,(y0+y1)/2,z,bpCase).userData.feature='crankcaseEndFin';y0=c1;}}
      for(const [y,z] of plugs){bpCylM(RB,RB,6.2,'x',-138.9,y,z,bpCase,32).userData.feature='crankcaseScrewBoss';bpCylM(4.5,4.5,1.2,'x',-142.6,y,z,bpBlack,24).userData.feature='crankcaseScrewPlug';} }
  }

  // ---- 5) мембранные головки (оппозит): рамка мембраны, промежуточная плита с камерой,
  //         клапанная пластина, крышка на 4 винтах; s=−1 — 1-я ступень (вход), s=+1 — 2-я ---
  const HX=-100,HY=AXY;
  for(const s of[-1,1]){
    const zf=(a,b)=>s>0?[a,b]:[-b,-a];      // интервал z по своей стороне
    const rim=bpRR(64,64,3,HX,HY);rim.holes.push(bpCirc(24,HX,HY));
    let [z0,z1]=zf(34,35.2);bpExtr(rim,'z',z0,z1-z0,bpRubber,8).userData.feature='pumpDiaphragmRim';
    const ip=bpRR(66,66,4,HX,HY);ip.holes.push(bpCirc(30,HX,HY));
    const screwOffsets=[-24,24];
    for(const dx of screwOffsets) for(const dy of screwOffsets) ip.holes.push(bpCirc(2.53,HX+dx,HY+dy));
    [z0,z1]=zf(35.2,45.2);bpExtr(ip,'z',z0,z1-z0,bpMach,10).userData.feature='pumpIntermediatePlate';
    // Pfeiffer MVP 015-2 AC, operating instructions, p. 25: two separate valve
    // seats under each head cover. Hidden port shapes are a functional reconstruction.
    const seat=bpRR(66,66,4,HX,HY);
    for(const dx of screwOffsets) for(const dy of screwOffsets) seat.holes.push(bpCirc(2.65,HX+dx,HY+dy));
    for(const dx of [-14,16]) seat.holes.push(bpCirc(3.0,HX+dx,HY));
    [z0,z1]=zf(45.2,46.4);
    bpExtr(seat,'z',z0,z1-z0,bpMach,20).userData.feature='pumpValveSeat';
    // One reed closes towards the chamber, the other towards the head pocket.
    for(const [dx,outer] of [[-14,s>0],[16,s<0]]){
      const reed=bpCylM(5.5,5.5,.6,'z',HX+dx,HY,s*(outer?46.7:44.9),bpRubber,40);
      reed.userData.feature='pumpReedValve';
    }
    [z0,z1]=zf(46.4,74);
    const csg=window.QXCSG;
    const head=csg.geometry('mvp-ported-head-'+s,()=>{
      const drill=(a,b,r)=>csg.cylinder(a.map(S),b.map(S),S(r),24);
      let body=csg.prism(roundedOutline(66,66,7,HX,HY),S(z0),S(z1));
      // Distinct pockets are connected to distinct cover ports (no internal bypass).
      for(const dx of [-14,16]){
        body=body.subtract(drill([HX+dx,HY,s*46.1],[HX+dx,HY,s*50.4],7));
        body=body.subtract(drill([HX+dx,HY,s*50.25],[HX+dx,HY,s*(dx<0?63:57.8)],2.3));
      }
      body=body.subtract(drill([HX+s*34,80,s*63],[HX-14,HY,s*63],1.6));
      body=body.subtract(drill([HX+16,110,s*60],[HX+16,HY,s*57.8],1.6));
      for(const dx of screwOffsets) for(const dy of screwOffsets){
        body=body.subtract(drill([HX+dx,HY+dy,s*46.1],[HX+dx,HY+dy,s*74.1],2.65));
      }
      return body;
    });
    const hc=bpPut(new THREE.Mesh(head,bpCase),0,0,0);hc.userData.feature='pumpHeadCover';
    /* 1.44: наружная грань крышки — 11 горизонтальных рёбер между винтами (по фото изделия; до 1.44 — гладкая грань с круглой
       крышкой клапанной полости); на торце головки к картеру — номер ступени и знак клапана (литьё) */
    for(let k=0;k<11;k++){const dy=-27.5+5.5*k,near=Math.abs(Math.abs(dy)-24)<5.2;bpBoxM(near?38:62,1.9,3.6,HX,HY+dy,s*75.75,bpCase).userData.feature='pumpHeadCoverFin';}
    { const cv=document.createElement('canvas');cv.width=128;cv.height=128;const g=cv.getContext&&cv.getContext('2d');let mt=null;
      if(g&&g.fillRect){g.clearRect(0,0,128,128);g.strokeStyle=g.fillStyle='#5a6066';g.lineWidth=7;g.beginPath();g.arc(64,40,25,0,2*Math.PI);g.stroke();g.beginPath();g.moveTo(42,62);g.lineTo(86,18);g.stroke();
        g.font='bold 50px Arial';g.textAlign='center';g.textBaseline='alphabetic';g.fillText(s<0?'1':'2',64,120);mt=new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(cv),transparent:true,depthWrite:false,roughness:.6,metalness:.3});}
      else mt=new THREE.MeshStandardMaterial({color:0x5a6066,transparent:true,opacity:0});
      const mk=new THREE.Mesh(new THREE.PlaneGeometry(S(9),S(9)),mt);mk.rotation.y=-Math.PI/2;mk.userData.feature='pumpHeadMarkLabel';mk.userData.label=true;bpPut(mk,HX-33.03,HY+22,s*60); }
    // Socket-head cap screws pass through the head and valve plate into the tapped intermediate plate.
    const screw=csg.geometry('mvp-head-socket-screw',()=>{
      const profile=[[0,0],[2.25,0],[2.49,.3],[2.49,38.2],[4.25,38.2],[4.25,42.5],[3.95,42.8],[0,42.8]];
      const blank=csg.lathe(profile.map(p=>p.map(S)),32,[0,0,0],'z');
      return blank.subtract(csg.cylinder([0,0,S(40.2)],[0,0,S(43.0)],S(4/Math.sqrt(3)),6));
    });
    for(const dx of screwOffsets) for(const dy of screwOffsets){
      const bolt=bpPut(new THREE.Mesh(screw,bpSteel),HX+dx,HY+dy,s*35.8);
      if(s<0)bolt.rotation.y=Math.PI;
      bolt.userData.feature='headCoverScrewHead';
    }
    // верхний порт банджо (выход 1-й ступени / вход 2-й)
    /* 1.34: бобышка банджо выше на 6 мм (литьё заодно с крышкой головки): глазок, болт, ниппель и
       трубка поднялись над крышей картера (116 мм) — низ трубки на 119 мм, зазор 3 мм */
    bpRingM(3.65,7,11.15,'y',HX+16,108.85,s*60,bpCase,null,null,40).userData.feature='pumpBanjoPortBoss';
    // Eye with a radial gas port. The annular clearance around the cross-drilled
    // bolt allows the elbow to turn on the bolt without blocking the connection.
    const eye=window.QXCSG.mesh('mvp-drilled-banjo-eye-'+s,()=>{
      const c=window.QXCSG;
      const body=c.lathe([[3.6,-4],[8.5,-4],[8.5,4],[3.6,4]].map(p=>p.map(S)),48);
      return body.subtract(c.cylinder([0,0,S(-9*s)],[0,0,0],S(1.6),24));
    },bpBlack);
    bpPut(eye,HX+16,124,s*60);eye.userData.feature='pumpBanjoElbow';
    eye.userData.embedded={why:'ниппель запрессован в боковое гнездо глазка',with:['backing/pumpBanjoNipple']};
    const hollowBolt=window.QXCSG.mesh('mvp-cross-drilled-banjo-bolt',()=>{
      const c=window.QXCSG;
      const shank=c.lathe([[1.6,-14.8],[3.5,-14.8],[3.5,-2.2],[2.5,-2.2],[2.5,2.2],[3.5,2.2],[3.5,4],[0,4],[0,1.9],[1.6,1.9]].map(p=>p.map(S)),40);
      return shank.subtract(c.cylinder([0,0,S(-4)],[0,0,S(4)],S(1.45),24));
    },bpNickel);
    bpPut(hollowBolt,HX+16,124,s*60);hollowBolt.userData.feature='pumpBanjoBolt';
    bpHexM(13,5,'y',HX+16,130.5,s*60,bpBlack);
    /* 1.35: НИППЕЛЬ-ЁРШ ПОЛЫЙ. Раньше — сплошной цилиндр: трубка надевалась на «пробку». Теперь наружная
       поверхность Ø6,8 мм, канал Ø3,2 мм от торца ниппеля до стенки глазка банджо (дальше — сверление
       глазка в его кольцевую полость), торец — кольцо Ø3,2…6,8 мм. Ниппель доходит до стенки глазка. */
    { const nip=bpCylM(3.4,3.4,10.5,'z',HX+16,124,s*47.75,bpNickel,32,null,null,true);nip.userData.feature='pumpBanjoNipple';
      bpCylM(1.6,1.6,9.2,'z',HX+16,124,s*47.1,bpBore,24,null,null,true).userData.feature='pumpBanjoNippleBore';
      bpRingM(1.6,3.39,.4,'z',HX+16,124,s<0?-42.9:42.5,bpNickel,null,null,32).userData.feature='pumpBanjoNippleEnd'; }                                // ниппель-ёрш: входит в трубку на 5 мм
    const fe=bpRingM(5.04,6.6,7,'z',HX+16,124,s<0?-47.8:40.8,bpNickel,null,null,48);fe.userData.feature='pumpHoseFerrule';   // обжимная гильза на конце трубки
    if(s>0){ // клапан газобалласта на банджо-болте 2-й ступени
      const gb=bpCylM(6,6,7,'y',HX+16,136.5,s*60,bpNickel,24);gb.userData.feature='pumpGasBallastValve';   // 1.44: никелированная рифлёная головка (по фото)
      for(let k=0;k<12;k++){const th=k*Math.PI/6,rb=bpBoxM(1,6.4,1,HX+16+6*Math.cos(th),136.5,s*60+6*Math.sin(th),bpNickel);rb.rotation.y=-th;}
      bpCylM(3.5,3.5,1.5,'y',HX+16,140.75,s*60,bpNickel,20);
    }
    // боковой порт: вход 1-й ступени (−x) / выход 2-й ступени (+x)
    bpRingM(1.6,7,5,'x',s<0?-138:-67,80,s*63,bpCase,null,null,24).userData.feature=s<0?'pumpInletPortBoss':'pumpExhaustPortBoss';   /* 1.35: сверлёный канал Ø3,2 мм */
  }
  // межступенчатая трубка над картером (по банджо-штуцерам, без касания корпуса)
  { // Coaxial nipples sit at the same height. The straight 95 mm hose clears
    // the crankcase by 3 mm; both ends keep their full insertion length.
    const pts=[-47.5,0,47.5].map(z=>new THREE.Vector3(PX(HX+16),PY(124),PZ(z)));
    const hc=new THREE.CatmullRomCurve3(pts,false,'centripetal');
    const sleeveProfile=[[3.4,0],[5,0],[5,95],[3.4,95],[3.4,0]].map(([r,h])=>new THREE.Vector2(S(r),S(h)));
    const sleeve=new THREE.LatheGeometry(sleeveProfile,64);
    sleeve.rotateX(Math.PI/2);sleeve.translate(pts[0].x,pts[0].y,pts[0].z);
    // Retain the analytic centerline alongside the actual two-sided sleeve for
    // route and clearance checks shared with curved hoses.
    sleeve.parameters=Object.assign(sleeve.parameters||{},{path:hc,radius:S(5)});
    sleeve._path=hc.getPoints(48);sleeve._tubeR=S(5);
    const st=new THREE.Mesh(sleeve,bpClear);st.userData.feature='pumpInterstageHose';
    st.userData.bore=S(3.4);   /* 1.44: канал трубки Ø6,8 мм (трубка надета на ниппели Ø6,8): в нём может лежать деталь — пружина; verify3d не считает её пересечением трубок */assemblyGroup.add(st);
    /* 1.44: трубка — прозрачный ПВХ 6,8 × 10 мм, внутри пружина от сплющивания и перегиба (по фото изделия): витки Ø5,8 мм по оси
       проволоки Ø0,6 мм, шаг 2,2 мм — наружный Ø6,4 мм, в канале трубки Ø6,8 мм остаётся зазор 0,2 мм */
    /* винтовая линия вокруг оси трубки: трубка лежит в плоскости x = const, поэтому бинормаль — ось x, нормаль — x × касательная;
       пружина — одно тело (TubeGeometry), концы свободны внутри трубки, в 6 мм от торцов (ниппели входят на 5 мм) */
    const cv=hc,L=cv.getLength(),turns=Math.max(1,Math.floor((L-S(12))/S(2.2))),N=turns*16,B=new THREE.Vector3(1,0,0),hp=[];
    for(let i=0;i<=N;i++){const u=(S(6)+(L-S(12))*i/N)/L,t=cv.getTangentAt(u),nn=new THREE.Vector3().crossVectors(B,t).normalize(),ph=2*Math.PI*turns*i/N;
      hp.push(cv.getPointAt(u).addScaledVector(nn,S(2.9)*Math.cos(ph)).addScaledVector(B,S(2.9)*Math.sin(ph)));}
    const spr=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp,false,'centripetal'),N,S(.3),6,false),bpSteel);
    spr.userData.feature='pumpInterstageHoseSpring';spr.castShadow=true;assemblyGroup.add(spr);}
  // глушитель выхлопа 2-й ступени (по +x вдоль бока двигателя)
  { const gx=-62,gy=80,gz=63;
    bpHexRingM(12,1.6,6,'x',gx,gy,gz,bpNickel).userData.feature='pumpSilencerFitting';   /* 1.35: штуцер глушителя с каналом */
    const sil=bpLatheX([[1.6,0],[8,0],[9,1.5],[9,26],[8.4,28],[6.6,28],[6.6,3],[1.6,1.6],[1.6,0]],gx+6,gy,gz,bpGreyPl,40);sil.userData.feature='pumpExhaustSilencer';
    for(let k=0;k<5;k++)bpRingM(9.02,9.3,.9,'x',gx+11+k*3.4,gy,gz,bpBlack,null,null,40).userData.feature='pumpSilencerSlot';   // 1.44: прорези корпуса глушителя (серый пластик по фото)
    bpCylM(6.5,6.5,1.2,'x',gx+34.4,gy,gz,bpBronze,32);
  }
  // таблица поставщика: габарит L×W×H (мм) по cfg; насос стоит строго в нём
  window.QXBackingPump={envelopeMm:[bpEnv.length,bpEnv.width,bpEnv.height],axisHeightMm:AXY,inletFace:null,c14:[PX(20),PY(136),PZ(-36.7)]};

  // ---- 6) внутренности (видны в разрезе): статор, обмотки, ротор, подшипники,
  //         эксцентрик, шатуны «вилка-лопатка», мембраны; вращающиеся части — в группах ----
  const mech=new THREE.Group();mech.position.set(PX(0),PY(AXY),PZ(0));mech.userData.part="backing";mech.userData.feature='pumpMechanism';assemblyGroup.add(mech);
  const O=[0,AXY,0];
  bpRingM(25.6,41.2,74,'x',-22,AXY,0,bpLam,mech,O,64);                              // пакет статора
  for(const x of[-27.5,57.5]){const et=new THREE.Mesh(new THREE.TorusGeometry(S(33),S(5.4),12,x>0?96:48),bpCopper);et.rotation.y=Math.PI/2;bpPut(et,x,AXY,0,mech,O);
      et.userData.feature=x>0?'motorStatorTerminalEnd':'motorStatorEnd';}
  bpRingM(7.2,15.95,7.9,'x',-65.95,AXY,0,bpSteel,mech,O,32);bpRingM(7.2,15.95,7.9,'x',89.05,AXY,0,bpSteel,mech,O,32); // подшипники (в расточке щита Ø32, торцы утоплены)
  const rotor=new THREE.Group();rotor.userData.part="backing";mech.add(rotor);
  bpRingM(7.05,25,70,'x',-20,AXY,0,bpRotorM,rotor,O,48).userData.feature='motorRotor';   /* 1.40: ротор напрессован на вал — расточка Ø14,1 (до 1.40 сплошной) */
  for(const x of[-23,50])bpRingM(13,24.6,3,'x',x,AXY,0,metalMat(0xb3b9be,{roughness:.4,metalness:.8}),rotor,O,40);
  bpCylM(7,7,235.5,'x',1.25,AXY,0,bpSteel,24,rotor,O).userData.feature='motorShaft';   /* 1.38: вал Ø14 −116,5…+119, концы внутри эксцентрика и ступицы */
  for(const[x,len]of[[121.25,6.5],[-118.5,6]])bpCylM(4,4,len,'x',x,AXY,0,bpSteel,16,rotor,O).userData.feature='shaftJournalThreadM8';   /* резьбовые цапфы M8 под гайки */
  bpRingM(7.05,13,16,'x',104,AXY,0,bpBlack,rotor,O,32).userData.feature='fanHub';     // ступица вентилятора — на валу (1.40: с расточкой)
  for(let k=0;k<8;k++){const th=k*Math.PI/4,bl=bpBoxM(15,32,2.2,112,AXY+29*Math.cos(th),29*Math.sin(th),bpBlack,rotor,O);bl.rotation.set(th,.49,0);}
  { const n=bpHexM(13,4,'x',122,AXY,0,bpSteel,rotor,O);n.userData.feature='shaftNutM8';n.userData.wrenchAudit='skip:гайка вала внутри двигателя — заводская сборка ротора'; }         /* 1.38: тонкая гайка M8 S13 (ISO 4035) поджимает ступицу */
  const ECC=3;                                                                       // эксцентриситет, мм (ход мембраны 6 мм)
  { const C=window.QXCSG,ecc=C.mesh('qx140-mvpEcc',()=>C.cylinder([S(-117),S(ECC),0],[S(-83),S(ECC),0],S(17),40).subtract(C.cylinder([S(-118),0,0],[S(-82),0,0],S(7.05),24)),metalMat(0x9aa2a9,{roughness:.3,metalness:.88}));
    ecc.userData.feature='eccentricCam';rotor.add(ecc);ecc.userData.part='backing'; }   /* 1.40: кулачок со смещённой расточкой под вал (до 1.40 вал входил в сплошной цилиндр) */
  { const n=bpHexM(13,4,'x',-119,AXY,0,bpSteel,rotor,O);n.userData.feature='shaftNutM8';n.userData.wrenchAudit='skip:гайка вала внутри двигателя — заводская сборка ротора'; }        /* 1.38: гайка M8 S13 поджимает эксцентрик (торец −117) */
  // шатун-лопатка (→ −z, 1-я ступень) и шатун-вилка (→ +z, 2-я ступень)
  const rodMat=metalMat(0x7e878f,{roughness:.38,metalness:.82});
  const mkRod=(s)=>{const g=new THREE.Group();g.userData.part="backing";mech.add(g);const o=[0,AXY,0];
    const ring=(x0,len)=>bpRingM(17.2,23,len,'x',x0,AXY,0,rodMat,g,o,40);
    if(s<0)ring(-105.5,11);else{ring(-117,10.5);ring(-93.5,10.5);bpBoxM(33.8,12,3.5,-100,AXY,25.75,rodMat,g,o);for(const cx of[-111.7,-88.3])bpBoxM(10.3,11.8,2,cx,AXY,23.5,rodMat,g,o);/* 1.32: торцы щёк не совпадают ни с перемычкой, ни с проушинами */}
    bpBoxM(10,10,s<0?8.5:4,-100,AXY,s<0?-26.75:29,rodMat,g,o);
    bpCylM(16,16,3,'z',-100,AXY,s*32.5,rodMat,40,g,o);                                // опорная тарелка мембраны
    bpCylM(23.6,23.6,1.2,'z',-100,AXY,s*34.6,bpRubber,48,g,o);                         // рабочая часть мембраны
    bpCylM(13,13,2,'z',-100,AXY,s*36.2,bpMach,40,g,o);                                // прижимная шайба
    bpHexM(7,1.3,'z',-100,AXY,s*37.85,bpSteel,g,o).userData.wrenchAudit='skip:гайка мембраны внутри головки — доступна после снятия крышки головки и промежуточной плиты (замена мембраны)';
    return g;};
  const rodA=mkRod(-1),rodB=mkRod(1);
  const bpL=34;                                                                       // плечо шатуна до плоскости мембраны
  window._qxBackingPump={root:mech,rotor,rodA,rodB,phase:0,omega:6.0,
    set(phi){this.phase=phi;rotor.rotation.x=phi;const ey=S(ECC)*Math.cos(phi),ez=S(ECC)*Math.sin(phi);
      rodA.position.set(0,ey,ez);rodA.rotation.x=-Math.asin(ey/S(bpL));
      rodB.position.set(0,ey,ez);rodB.rotation.x=Math.asin(ey/S(bpL));},
    step(dt){this.set((this.phase+dt*this.omega)%(Math.PI*2));}};
  window._qxBackingPump.set(0);
  assemblyGroup.children.slice(bpStart).forEach(o=>o.traverse(n=>{n.userData.pumpAssembly='MVP015-2';n.userData.reference='MVP 015-2 AC: руководство, рис. 2, 5; таблица габаритов';}));

  // ---- 7) вход 1-й ступени: переходник G1/8″ → быстроразъём форлинии (принадлежность, вне габарита насоса) ----
  /* 1.35: переходник G1/8″ → KF и его шестигранник — со сквозным каналом Ø3,2 мм (раньше сплошные) */
  bpHexRingM(14,1.6,6,'x',-144,80,-63,bpNickel).userData.feature='pumpInletAdapterHex';
  bpLatheX([[1.6,-154],[3.2,-154],[3.2,-150],[4.8,-147],[4.8,-144],[1.6,-144],[1.6,-154]],0,80,-63,bpNickel,32).userData.feature='pumpInletAdapter';   /* 1.40: фланец KF 16 (kfJoint, толщина 4,5 мм) — часть переходника, хвостовик от его тыльной стороны */
  /* 1.41: ОПОРНАЯ ПЛИТА 290 × 166 × 8,7 мм (сталь, порошковая окраска) под резиновыми опорами: ось входа (80 мм над
     опорной плоскостью насоса) встаёт на ось форлинии ТМН (y = 0), шланг не спускается к полу. Плита — принадлежность,
     метку pumpAssembly не получает (габарит насоса 286,5 × 154 мм — приёмки 1.27/1.31). */
  bpBoxM(290,8.704,166,0,-4.352,0,bpDark).userData.feature='pumpBasePlinth';
  /* 1.41: НАСОС ПОВЁРНУТ НА −90° ВОКРУГ ВЕРТИКАЛИ. До 1.41 вход смотрел на −x, выход форлинии ТМН — на +z, и сильфонный
     шланг шёл коленом R 40 мм со спуском к полу и подъёмом. Теперь вход смотрит на −z, соосно выходу ТМН, на 150 мм
     от плоскости его фланца: шланг DN 16 — прямой участок по +z. Узел строится в прежних локальных осях (x — ось
     двигателя), затем все его детали (корпус, механизм mech, переходник, плита) переносятся одним жёстким
     преобразованием: поворот bpQ вокруг вертикали и перенос плоскости входа bpIn0 → bpIn1. Анимация механизма
     работает в осях mech и не меняется. Гнездо C14 после поворота смотрит на +x мира (QXBackingPump.c14Dir). */
  const BP_HOSE_FACE=15.0;                                                      // 150 мм между плоскостями фланцев KF 16
  const bpQ=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),-Math.PI/2);
  const bpIn0=new THREE.Vector3(PX(-158.5),PY(80),PZ(-63));
  const bpIn1=new THREE.Vector3(foreFace.x,foreFace.y,foreFace.z+BP_HOSE_FACE);
  const bpMove=p=>p.clone().sub(bpIn0).applyQuaternion(bpQ).add(bpIn1);
  for(const o of assemblyGroup.children.slice(bpStart)){o.position.copy(bpMove(o.position));o.quaternion.copy(bpQ.clone().multiply(o.quaternion));if(o.updateMatrix)o.updateMatrix();}
  { const c=bpMove(new THREE.Vector3(window.QXBackingPump.c14[0],window.QXBackingPump.c14[1],window.QXBackingPump.c14[2]));window.QXBackingPump.c14=[c.x,c.y,c.z];window.QXBackingPump.c14Dir=[1,0,0]; }
  const bpInletFace=bpIn1.clone();
  /* 1.41: жёсткое преобразование узла для проверок: мировая точка p → оси до 1.41 (x — ось двигателя): q⁻¹·(p − to) + from */
  window.QXBackingPump.frame={q:[bpQ.x,bpQ.y,bpQ.z,bpQ.w],from:[bpIn0.x,bpIn0.y,bpIn0.z],to:[bpIn1.x,bpIn1.y,bpIn1.z]};
  window.QXBackingPump.inletFace=[bpInletFace.x,bpInletFace.y,bpInletFace.z];window.QXBackingPump.inletDir=[0,0,-1];
  window.QXBackingPump.plinthMm=8.704;
  const hoseEndB=kfJoint(bpInletFace.clone(),new THREE.Vector3(0,0,-1),new THREE.Vector3(0,1,0),{fixedBore:0.16});   /* 1.36: переходник G 1/8″ → KF 16; 1.41: ось — −z */

  /* ---------- форвакуумная магистраль ----------
     1.31–1.40: дуга R 40 мм на +x и спуск к полу (вход насоса смотрел на −x). 1.41: вход MVP соосен выходу ТМН —
     сильфонный шланг DN 16 ISO-KF (нерж. сталь, наружный Ø22 мм) идёт прямым участком по +z между ответными
     фланцами, без колен; точки — с одним шагом по длине. */
  currentPart = "hose";
  const hoseR = 0.95;
  const hoseCurve = (()=>{
    const A=hoseStartF.clone(),B=hoseEndB.clone(),n=Math.max(2,Math.ceil(A.distanceTo(B)/0.22)),pts=[];
    for(let i=0;i<=n;i++)pts.push(A.clone().lerp(B,i/n));
    return new THREE.CatmullRomCurve3(pts,false,'catmullrom',0.5);
  })();
  bellowsAlongCurve(hoseCurve, hoseR, 0.16, Math.max(24, Math.round(hoseCurve.getLength()/0.34)), 0x9aa3ac);
});

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/units/backing-pump.js");
