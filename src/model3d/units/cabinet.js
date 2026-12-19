/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ---- УЗЕЛ СБОРКИ «cabinet» — единый электрический блок: ВЧ/DC-генератор, терморегулятор, БП 24 В, лицевая и тыльная
   панели ---- 1.39: код перенесён без изменений из buildAssembly (src/model3d/assembly.js); вызов —
   QXUnits.run('cabinet', K) при cfg.visHousing и cfg.visPeriph. Первая строка функции берёт из общего набора K только
   нужные узлу имена (размеры, материалы, генераторы деталей buildAssembly). Узел возвращает auxEndX, auxLen, auxR,
   auxY, auxZ, bendRoute, connCenters, panelFaceX, qxCtrlDispMat, qxThermalGlands — QXUnits.run вливает это в K для
   следующих узлов (трассы и разъёмы тыльной панели — для ВЧ-ввода и вакуумметра, табло терморегулятора и вводы PG7 —
   для узла ввода A). */
QXUnits.register('cabinet', function(K){
  const {annulusPlate, assemblyGroup, boltMat, cabBaseY, cabFloorY, chamberR, connLen, connR, electricalX,
    electricalZ, genD, genH, genPos, genW, hexNut, hR, metalMat, nutMat, shieldGap, thermalH} = K;
  let qxCtrlDispMat = null, qxThermalGlands = null;   // табло терморегулятора и вводы PG7 — для узла ввода A
  /* ===== ЕДИНЫЙ ЭЛЕКТРИЧЕСКИЙ БЛОК — пересобран в ревизии 1.31 =====
     Настольный приборный корпус 220 × 220 × 170 мм на четырёх резиновых опорах (раньше —
     ящик на четырёх тонких стойках и плите). Корпус: две литые рамки (тыл/лицо), лицевая и
     тыльная алюминиевые панели, П-образный кожух (крышка + бока), дно, внутренний
     заземлённый экран между отсеками.
       · лицо (+X, к оператору): ЖК-индикатор генератора, светодиоды состояния, кнопки
         «ВЧ пуск/стоп», клавишный выключатель сети; ниже — щитовой терморегулятор 96×48,
         грибовидная кнопка аварийного отключения нагрева, кнопка сброса ограничителя,
         индикатор нагрева; две ручки;
       · тыл (−X, к прибору): четыре ВЧ-выхода, разъём вакуумметра, D-sub ДУ; три
         кабельных ввода PG7 (термопара, нагреватель ±), ввод сети C14 с предохранителем,
         клемма заземления;
       · бок +Z (к насосу): розетка C13 питания форвакуумного насоса; бок −Z: решётка
         вентилятора ВЧ-отсека и табличка.
     Внутри: термоотсек — терморегулятор, закрытый блок питания 24 В, твердотельное реле
     на теплоотводе, DIN-рейка с клеммами и ограничителем температуры, сетевой фильтр,
     проводка; ВЧ-отсек — плата генератора на стойках: резонансная катушка без
     сердечника на PTFE-каркасе, усилитель на радиаторе, тороидальные трансформаторы,
     модуль DC, конденсаторы, экранированный задающий генератор, выводы к разъёмам.
     Сетевое подключение: один кабель от C14 по полу к коробке на раме (вместо двух
     кабелей к двум перекрывающимся коробкам), насос — коротким шнуром от C13. */
  currentPart="electricalCabinet";
  const cX0=electricalX-genW/2,cX1=electricalX+genW/2,cZ0=electricalZ-genD/2,cZ1=electricalZ+genD/2;
  const cY0=cabBaseY,cY1=genPos.y+genH/2,cYm=cY0+thermalH,cYr=cYm+shieldGap,cMid=(cY0+cY1)/2;
  const rpF=cX0+.15,rpI=cX0+.35,fpI=cX1-.35,fpF=cX1-.15;          // тыльная и лицевая панели
  const cIZ0=cZ0+.17,cIZ1=cZ1-.17,cTop=cY1-.17;                       // внутренние плоскости кожуха
  const caseMat=metalMat(0x3a4046,{roughness:.62,metalness:.35,side:THREE.DoubleSide});    // кожух RAL 7016
  const frameMat=metalMat(0x262b30,{roughness:.45,metalness:.55});                        // литые рамки
  const panelMaterial=()=>new THREE.MeshStandardMaterial({roughness:.62,metalness:.25,side:THREE.DoubleSide});
  const cBlack=new THREE.MeshStandardMaterial({color:0x17191c,roughness:.5,metalness:.08});
  const cRubber=new THREE.MeshStandardMaterial({color:0x101112,roughness:.92,metalness:0});
  const cChrome=metalMat(0xd2d7dc,{roughness:.2,metalness:.95});
  const cSteel=metalMat(0xb9c0c7,{roughness:.32,metalness:.9});
  const cBox=(sx,sy,sz,x,y,z,mat,feat)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),mat);m.position.set(x,y,z);m.castShadow=true;if(feat)m.userData.feature=feat;assemblyGroup.add(m);return m;};
  const cCyl=(r1,r2,len,a,x,y,z,mat,seg,feat,open)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,len,seg||24,1,!!open),mat);if(a==='x')m.rotation.z=-Math.PI/2;else if(a==='z')m.rotation.x=Math.PI/2;m.position.set(x,y,z);m.castShadow=true;if(feat)m.userData.feature=feat;assemblyGroup.add(m);return m;};
  const cLathe=(pts,a,x,y,z,mat,seg)=>{const m=new THREE.Mesh(new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(p[0],p[1])),seg||32),mat);if(a==='x')m.rotation.z=-Math.PI/2;else if(a==='-x')m.rotation.z=Math.PI/2;else if(a==='-y')m.rotation.x=Math.PI;else if(a==='z')m.rotation.x=Math.PI/2;else if(a==='-z')m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.castShadow=true;assemblyGroup.add(m);return m;};
  const cRR=(w,h,r,cx,cy)=>{const s=new THREE.Shape(),a=w/2,b=h/2;cx=cx||0;cy=cy||0;s.moveTo(cx-a+r,cy-b);s.lineTo(cx+a-r,cy-b);s.absarc(cx+a-r,cy-b+r,r,-Math.PI/2,0,false);s.lineTo(cx+a,cy+b-r);s.absarc(cx+a-r,cy+b-r,r,0,Math.PI/2,false);s.lineTo(cx-a+r,cy+b);s.absarc(cx-a+r,cy+b-r,r,Math.PI/2,Math.PI,false);s.lineTo(cx-a,cy-b+r);s.absarc(cx-a+r,cy-b+r,r,Math.PI,1.5*Math.PI,false);return s;};
  const cRRPath=(w,h,r,cx,cy)=>{const s=new THREE.Path(),a=w/2,b=h/2;s.moveTo(cx-a+r,cy-b);s.absarc(cx-a+r,cy-b+r,r,1.5*Math.PI,Math.PI,true);s.lineTo(cx-a,cy+b-r);s.absarc(cx-a+r,cy+b-r,r,Math.PI,Math.PI/2,true);s.lineTo(cx+a-r,cy+b);s.absarc(cx+a-r,cy+b-r,r,Math.PI/2,0,true);s.lineTo(cx+a,cy-b+r);s.absarc(cx+a-r,cy-b+r,r,0,-Math.PI/2,true);return s;};
  const cHole=(r,cx,cy)=>{const p=new THREE.Path();p.absarc(cx,cy,r,0,Math.PI*2,true);return p;};
  // выдавливание: 'x' — контур (z, y), тело x ∈ [from, from+len]; 'y' — контур (x, z); 'z' — контур (x, y)
  const cExtr=(shape,a,from,len,mat,cs)=>{const g=new THREE.ExtrudeGeometry(shape,{depth:len,bevelEnabled:false,curveSegments:cs||8});if(a==='x'){g.rotateY(-Math.PI/2);g.translate(from+len,0,0);}else if(a==='y'){g.rotateX(Math.PI/2);g.translate(0,from+len,0);}else g.translate(0,0,from);const m=new THREE.Mesh(g,mat);m.castShadow=true;assemblyGroup.add(m);return m;};
  const cCanvas=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');if(g&&g.fillRect)draw(g,w,h);const t=new THREE.CanvasTexture(c);t.anisotropy=8;return t;};
  /* Оцифровка трасс: ломаная, у которой каждый угол заменён квадратичным скруглением
     (касательные на концах скругления совпадают с прямыми), шаг один по всей длине. */
  const bendRoute = (corners, backs, step)=>{
    const out = [];
    const line = (a, b)=>{const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,n=Math.max(1,Math.round(Math.sqrt(dx*dx+dy*dy+dz*dz)/step));for(let k=out.length?1:0;k<=n;k++)out.push(new THREE.Vector3(a.x+dx*k/n,a.y+dy*k/n,a.z+dz*k/n));};
    let from = corners[0];
    for(let i=1;i<corners.length-1;i++){
      const V=corners[i],N=corners[i+1],d=backs[i-1];
      const ax=V.x-from.x,ay=V.y-from.y,az=V.z-from.z,bx=N.x-V.x,by=N.y-V.y,bz=N.z-V.z;
      const la=Math.sqrt(ax*ax+ay*ay+az*az),lb=Math.sqrt(bx*bx+by*by+bz*bz);
      const A=new THREE.Vector3(V.x-ax/la*d,V.y-ay/la*d,V.z-az/la*d),C=new THREE.Vector3(V.x+bx/lb*d,V.y+by/lb*d,V.z+bz/lb*d);
      line(from, A);
      const cx=C.x-A.x,cy=C.y-A.y,cz=C.z-A.z,nB=Math.max(2,Math.round((2*d+Math.sqrt(cx*cx+cy*cy+cz*cz))/(2*step)));
      for(let k=1;k<=nB;k++){const t=k/nB,w=1-t,w2=w*w,wt=2*w*t,t2=t*t;out.push(new THREE.Vector3(w2*A.x+wt*V.x+t2*C.x,w2*A.y+wt*V.y+t2*C.y,w2*A.z+wt*V.z+t2*C.z));}
      from = C;
    }
    line(from, corners[corners.length-1]);
    return out;
  };
  const V3c=(x,y,z)=>new THREE.Vector3(x,y,z);


  // ---- 1) корпус: рамки, кожух, дно, экран, опоры ----
  { const ring=cRR(genD,cY1-cY0,.6,electricalZ,cMid);ring.holes.push(cRRPath(genD-1.4,cY1-cY0-1.4,.3,electricalZ,cMid));
    for(const x0 of[cX0,cX1-.7]){const f=cExtr(ring,'x',x0,.7,frameMat,6);f.userData.feature='electricalCabinetFrame';}
    // крышка с вентиляционными прорезями над ВЧ-платой
    const top=cRR(cX1-cX0-1.3,genD-.1,.05,electricalX,electricalZ);
    for(let k=0;k<7;k++){const zz=electricalZ-genD*.33+k*genD*.11;top.holes.push(cRRPath(genW*.56,.5,.2,electricalX+1.0,zz));}
    const lid=cExtr(top,'y',cY1-.17,.12,caseMat,6);lid.userData.feature='electricalCabinetLid';lid.userData.hollowBox=true;
    // боковины: −Z с окном вентилятора, +Z с окном розетки насоса
    // 1.32: боковина от верха дна (+0,02 мм) до низа крышки (−0,02 мм) — грани дна, крышки и боковин не совпадают
    for(const sz of[-1,1]){const zf=sz<0?cZ0+.05:cZ1-.17,sh=cRR(cX1-cX0-1.3,cY1-cY0-.33,.05,electricalX,cMid-.009);
      if(sz<0)sh.holes.push(cHole(2.85,47,genPos.y));else sh.holes.push(cRRPath(2.4,1.9,.15,37,-6.0));
      const side=cExtr(sh,'z',zf,.12,caseMat,6);side.userData.feature='electricalCabinetSkin';side.userData.hollowBox=true;}
    const tray=cBox(cX1-cX0-1.3,.15,genD-.1,electricalX,cY0+.079,electricalZ,caseMat,'electricalCabinetSkin');tray.userData.hollowBox=true;   // 1.32: низ дна на 0,04 мм выше низа рамок
    const connections=QXConnections.kit(assemblyGroup,'electricalCabinet','cabinet');
    const shield=connections.panel('rfThermalShield',1,cYm+.2,cYm+.35,[rpI,cIZ0,fpI-rpI,cIZ1-cIZ0],
      [[40.6,11.6,.428],[48.5,11.9155,.579]],metalMat(0x8b949c,{roughness:.4,metalness:.8,side:THREE.DoubleSide}));
    for(const [x,z,ro,ri] of [[40.6,11.6,.423,.318],[48.5,11.9155,.572,.47]]){
      connections.pin('shieldGrommet',[x,cYm+.14,z],[x,cYm+.412,z],ro,cRubber,ri,32);
    }
    // резиновые опоры
    for(const x of[cX0+1.0,cX1-1.0])for(const z of[cZ0+1.0,cZ1-1.0])cLathe([[0,0],[.82,0],[.88,.15],[.88,.8],[.7,1.03],[0,1.03]],'y',x,cabFloorY,z,cRubber,24);
    // винты кожуха: по четыре на крышке и боковинах у рамок
    const scr=(x,y,z,a)=>{const m=cCyl(.17,.17,.05,a,x,y,z,cSteel,16);m.userData.feature='cabinetScrew';};
    for(const x of[cX0+1.05,cX1-1.05]){for(const z of[cZ0+1.1,cZ1-1.1])scr(x,cY1-.025,z,'y');for(const z of[cZ0+.025,cZ1-.025])for(const y of[cY0+1.2,cY1-1.2])scr(x,y,z,'z');}
    // ручки на лицевой рамке
    for(const z of[cZ0+.35,cZ1-.35]){for(const y of[cY1-1.6,cY0+1.45]){cBox(.6,.9,.62,cX1+.3,y,z,frameMat);cCyl(.24,.24,1.55,'x',cX1+1.2,y,z,cChrome,20);}
      const gr=cCyl(.26,.26,cY1-cY0-3.05,'y',cX1+1.98,(cY1-1.6+cY0+1.45)/2,z,cChrome,24);gr.userData.feature='cabinetHandle';
      for(const y of[cY1-1.6,cY0+1.45]){const k=new THREE.Mesh(new THREE.SphereGeometry(.27,16,12),cChrome);k.position.set(cX1+1.98,y,z);assemblyGroup.add(k);}}
    // табличка с номиналами (бок −Z, термоотсек)
    const pc=cCanvas(512,256,(g)=>{g.fillStyle='#c9ced3';g.fillRect(0,0,512,256);g.strokeStyle='#2a2f35';g.lineWidth=6;g.strokeRect(8,8,496,240);g.fillStyle='#1d2228';g.font='bold 28px Arial';g.textAlign='left';g.fillText('Блок питания и управления',28,62);g.font='30px Arial';g.fillText('~230 В  50 Гц  2,3 А',28,118);g.fillText('ВЧ/DC + термоконтроллер',28,166);g.font='26px Arial';g.fillText('IP20, класс защиты I',28,214);});
    const plate=new THREE.Mesh(new THREE.PlaneGeometry(3.2,1.6),new THREE.MeshStandardMaterial({map:pc,roughness:.45,metalness:.3}));plate.rotation.y=Math.PI;plate.position.set(electricalX-2.5,cY0+4.6,cZ0+.05-.008);plate.userData.feature='cabinetRatingPlate';assemblyGroup.add(plate);
    // штампованные жалюзи на боку +Z (ВЧ-отсек)
    for(let k=0;k<6;k++){const y=cYr+1.4+k*.9;const lv=cBox(10.5,.5,.06,electricalX+1.0,y,cZ1+.06,caseMat);lv.rotation.x=-.6;cBox(10.5,.26,.02,electricalX+1.0,y-.05,cZ1-.04,cBlack);}
  }
  // ---- 2) панели и надписи ----
  const pW=genD-1.2,pH=cY1-cY0-1.2;
  // Вырезы добавляются при установке приборов, см. раздел 4.
  const fpShape=cRR(pW,pH,.05,electricalZ,cMid),frontKeys=[];
  let frontPrint;
  const rpShape=cRR(pW,pH,.05,electricalZ,cMid);
  // отверстия тыла под разъёмы и вводы (настоящие, видны в разрезе)
  const rfC=[[-1,1],[1,1],[-1,-1],[1,-1]].map(([sz,sy])=>({z:genPos.z+genD*.22*sz,y:genPos.y+genH*.22*sy}));
  rfC.forEach(c=>rpShape.holes.push(cHole(.2,c.z,c.y)));
  const auxY = genPos.y - genH*0.05, auxZ = genPos.z + genD*0.36, auxR = connR*0.72, auxLen = connLen*0.8;
  rpShape.holes.push(cHole(.15,auxZ,auxY));
  const glandZ=[.6,2.4,4.2],glandY=cY0+2.4;
  glandZ.forEach(z=>rpShape.holes.push(cHole(.62,z,glandY)));
  // Стойки ДУ и шпилька корпуса проходят через эту же панель. Координаты
  // отверстий, резьбовых вставок и внутренних заделок берутся из одного набора.
  const rear=QXConnections.cabinetPorts(rpF,rpI,cY0);
  rpShape.holes.push(cRRPath(1.7,.58,.045,rear.comZ,rear.comY));
  for(const p of [rear.earth,...rear.posts])rpShape.holes.push(cHole(rear.bore,p.z,p.y));
  rpShape.holes.push(cRRPath(2.57,3.88,.035,8.6,-3.3));
  const rp=cExtr(rpShape,'x',rpF,.2,panelMaterial(),24);rp.userData.hollowBox=true;rp.userData.feature='electricalRearPanel';rp.userData.portHoles=rpShape.holes.length;
  // Печать наносится только на наружные грани металла. У плоской
  // накладки раньше не было вырезов, и она пересекала все вводы.
  function labelPanel(mesh,texture,sign,width=pW,height=pH,cz=electricalZ,cy=cMid){
    const geo=mesh.geometry,{position:p,normal:n}=geo.attributes;
    const uv=new Float32Array(2*p.count);
    for(let i=0;i<p.count;i++){
      if(n.getX(i)*sign>.999){
        const z=mesh.position.z+p.getZ(i)-cz;
        const y=mesh.position.y+p.getY(i)-cy;
        uv[2*i]=.5-sign*z/width;
        uv[2*i+1]=.5+y/height;
      }else{
        // Внутренней поверхности и кромкам соответствует однотонный край.
        uv[2*i]=uv[2*i+1]=.005;
      }
    }
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    mesh.material.map=texture;
  }
  { const ft=cCanvas(1024,768,(g,w,h)=>{const U=z=>(cZ1-.6-z)/pW*w,Vv=y=>(cY1-.6-y)/pH*h;g.fillStyle='#c3c8cd';g.fillRect(0,0,w,h);
      g.strokeStyle='#59616a';g.lineWidth=3;g.beginPath();g.moveTo(14,Vv(cYm+.275));g.lineTo(w-14,Vv(cYm+.275));g.stroke();
      // 1.32: подписи — под своими операторами, ни одна не заходит на кольца и рамки (раскладка — раздел 4)
      g.fillStyle='#1f252b';   /* 1.37: заголовок «QUADREX · QX-EC 1.32» снят по замечанию — на панели остаются подписи органов управления */
      g.textAlign='right';g.font='22px Arial';g.fillText('ВЧ/DC-ГЕНЕРАТОР КМС',U(-7.9),Vv(7.75));
      g.textAlign='center';g.font='20px Arial';[['СЕТЬ',-6.9],['ВЧ',-5.0],['DC',-3.1],['АВАРИЯ',-1.2]].forEach(([t,z])=>g.fillText(t,U(z),Vv(2.4)));
      g.font='bold 20px Arial';g.fillText('ВЧ ПУСК',U(3.4),Vv(3.88));g.fillText('СТОП',U(6.8),Vv(3.88));g.fillText('СЕТЬ  I / O',U(10.4),Vv(3.88));
      g.textAlign='left';g.font='bold 22px Arial';g.fillText('ТЕРМОРЕГУЛЯТОР ВВОДА A',U(12.0),Vv(.35));
      g.textAlign='center';g.font='bold 20px Arial';g.fillText('СБРОС',U(10.4),Vv(-3.39));g.fillText('НАГРЕВ',U(10.4),Vv(-7.06));});
    frontPrint=ft;
    const rt=cCanvas(1024,768,(g,w,h)=>{const U=z=>(z-(cZ0+.6))/pW*w,Vv=y=>(cY1-.6-y)/pH*h;g.fillStyle='#b9bec4';g.fillRect(0,0,w,h);
      g.strokeStyle='#59616a';g.lineWidth=3;g.beginPath();g.moveTo(14,Vv(cYm+.275));g.lineTo(w-14,Vv(cYm+.275));g.stroke();
      g.fillStyle='#1f252b';g.font='22px Arial';g.textAlign='center';
      rfC.forEach((c,i)=>g.fillText('ВЧ '+(i+1),U(c.z),Vv(c.y+.85)));g.fillText('ВАКУУММЕТР',U(auxZ),Vv(auxY-.75));g.fillText('ДУ / RS-232',U(10.4),Vv(7.95));
      g.fillText('ТП',U(glandZ[2]),Vv(glandY+1.05));g.fillText('НАГР. +',U(glandZ[1]),Vv(glandY+1.05));g.fillText('НАГР. −',U(glandZ[0]),Vv(glandY+1.05));
      g.fillText('~230 В 50 Гц  2,3 А  T 4 А',U(8.6),Vv(-.55));g.fillText('⏚',U(11.6),Vv(-6.0));
      g.font='bold 24px Arial';g.textAlign='left';g.fillText('ВЫХОДЫ',U(-7.6),Vv(5.6));g.fillText('ГЕНЕРАТОРА',U(-7.6),Vv(5.0));g.fillText('ВВОД A',U(-7.6),Vv(-.4));});
    labelPanel(rp,rt,-1);
  }
  window.QXElectricalCabinet={min:[cX0,cY0,cZ0],max:[cX1,cY1,cZ1],
    thermalBay:{min:[rpI,cY0+.15,cIZ0],max:[fpI,cYm,cIZ1]},rfBay:{min:[rpI,cYr,cIZ0],max:[fpI,cTop,cIZ1]},
    front:'+X',rear:'-X',feetMm:10,
    connections:{rfOutputs:4,vacuumSignal:1,temperatureCables:3,acInputs:1,acOutputs:1,remote:1}};

  // ---- 3) тыльная панель: ВЧ-выходы, вакуумметр, D-sub, вводы PG7, C14, заземление ----
  currentPart="generator";
  const panelFaceX = rpF;                             // наружная плоскость тыльной панели
  const connCenters = [];
  rfC.forEach((c,i)=>{
    const k=QXConnections.kit(assemblyGroup,'generator','rf');
    const p=x=>[x,c.y,c.z],front=panelFaceX-connLen,join=front+connLen*.38;
    const axis=new THREE.Vector3(1,0,0);
    // Центральный штырь идёт от штекера до внутреннего провода без разрыва
    // в задней панели. Металлическая часть разъёма охватывает изолятор.
    const socket=k.pin('rfOutputConnector',p(join),p(panelFaceX-.08),connR,boltMat,.140,32);
    socket.userData.channel=i;
    const nut=K.hexNutB(new THREE.Vector3(front+connLen*.19,c.y,c.z),axis,
      connR*2.30,connLen*.38,nutMat,.141);
    k.place(nut,'rfConnectorHex');
    const holes=[[c.z,c.y,.141]];
    for(const dy of[-.33,.33])for(const dz of[-.33,.33]){
      holes.push([c.z+dz,c.y+dy,.031]);
      k.pin('rfFaceScrew',[panelFaceX-.08,c.y+dy,c.z+dz],[panelFaceX,c.y+dy,c.z+dz],.029,cSteel);
      k.pin('rfFaceHead',[panelFaceX-.12,c.y+dy,c.z+dz],[panelFaceX-.08,c.y+dy,c.z+dz],.05,cBlack,0,8);
    }
    k.panel('rfConnectorFlange',0,panelFaceX-.08,panelFaceX,[c.z-.45,c.y-.45,.9,.9],holes,cSteel);
    k.pin('rfSocketNeck',p(panelFaceX),p(rpI),.192,cSteel,.141,32);
    k.pin('rfSocketRear',p(rpI),p(rpI+.60),.3,cSteel,.141,32).userData.electricalBay='rf';
    k.pin('rfSocketInsulator',p(front),p(rpI+.60),.138,k.ceramic,.057,40);
    k.pin('rfBulkheadPin',p(front),p(rpI+.73),.054,k.gold,0,24).userData.port=i;
    connCenters.push(new THREE.Vector3(...p(front)));
  });
    // Ввод измерителя построен вместе с шестью контактами и жгутом приёмника.
  const auxEndX = panelFaceX - auxLen;
  // кабельные вводы PG7 (термопара, нагрев ±): корпус-шестигранник, купольная гайка, уплотнитель, контргайка
  currentPart="inletController";
    const thermalGlands=QXConnections.thermalEntry(assemblyGroup,{panelFaceX,rpI,glandY,glandZ,black:cBlack,rubber:cRubber});
  qxThermalGlands=thermalGlands;
  // ввод сети C14 со встроенным держателем предохранителя
  currentPart="electricalCabinet";
  const acZ=8.6,acY=-3.3;
  QXConnections.cordInlet(assemblyGroup,{acZ,acY,rpI,panelFaceX,cBlack});
  QXConnections.cabinetEarth(assemblyGroup,rear);

  // ---- 4) лицевая панель: генератор (верх) и терморегулятор (низ) ----
  /* 1.32: органы управления — серийные исполнения, а не цветные бруски:
       · кнопки и сигнальная лампа — 22-мм операторы (монтажное отверстие 22,3 мм,
         IEC 60947-5-1), металлическая серия: хромированное кольцо Ø29,6 мм высотой 4 мм,
         толкатель вровень с кольцом; подсвечиваемые — с полупрозрачным колпачком; за
         панелью — корпус с контактным блоком;
       · «гриб» аварийного отключения нагрева Ø40 мм с поворотной разблокировкой на жёлтой
         табличке Ø56 с надписью по кругу (EN ISO 13850: красный на жёлтом);
       · выключатель сети — двухполюсная клавиша I/O с подсветкой в рамке 22 × 30 мм;
       · светодиоды состояния — 8-мм индикаторы в хромированных оправах;
       · ЖКИ генератора 2 × 20 в рамке с утопленным стеклом. Показания НЕ вымышлены: U и V
         считаются по текущей рабочей точке (a, q) диаграммы Матье для демонстрационного
         иона (m/z = DEMO_ION_MASS_AMU), r₀ = 4 мм и f = 1,2 МГц — та же формула, что в
         расчёте сканирования (quadOperatingPoint); обновляются при каждом пересчёте
         траектории (window._qxGenDisplay.update).
     Раскладка лица (z — ширина панели, y — высота): верхняя половина — генератор
     (ЖКИ, светодиоды, ВЧ ПУСК / СТОП, СЕТЬ), нижняя — терморегулятор 96 × 48, гриб
     аварийного отключения, СБРОС ограничителя и лампа НАГРЕВ; ни один оператор не
     заходит под литую рамку (её проём z −8,3…12,3, y −7,17…8,48). */
  currentPart="generator";
  const x0=fpF,depth=fpF-fpI;
  // Вся размерная цепочка от внутренней плоскости до бурта. Круглые
  // приборы под отверстия Ø22,5 мм и Ø8 мм. Для прямоугольных вырезов
  // проектный зазор 0,2 мм на сторону, в том числе на скруглениях.
  const gap=.02, hole22=1.125;
  const slot=(w,h,r,z,y)=>cRRPath(w+2*gap,h+2*gap,r+gap,z,y);
  function mount(key,hole,draw){
    fpShape.holes.push(hole);
    frontKeys.push(key);
    const first=assemblyGroup.children.length;
    draw();
    for(const item of assemblyGroup.children.slice(first))item.userData.panelControl=key;
  }
  // Обойма с буртом и проходом для штока. Шток идёт до контактного
  // блока, обойма опирается на наружную сторону листа.
  function opBezel(z,y){
    cLathe([[.94,-depth],[1.10,-depth],[1.10,0],[1.48,0],[1.48,.2],[1.44,.33],
      [1.36,.4],[1.18,.4],[1.18,.03],[.94,.03],[.94,-depth]],'x',x0,y,z,cChrome,64)
      .userData.feature='panelOperatorBushing';
    cCyl(.92,.92,depth+.05,'x',fpI+(depth+.05)/2,y,z,cBlack,64,'panelOperatorStem');
  }
  function pushBtn(z,y,col,lit,feat){
    mount(feat,cHole(hole22,z,y),()=>{
      opBezel(z,y);
      const mat=new THREE.MeshStandardMaterial({color:col,roughness:.35,metalness:.02,emissive:lit?col:0x000000,emissiveIntensity:lit?.32:0,transparent:!!lit,opacity:lit?.93:1});
      cLathe([[0,.05],[1.12,.05],[1.12,.31],[1.08,.36],[0,.37]],'x',x0,y,z,mat,64).userData.feature=feat;
      cBox(4,3,3,fpI-2,y,z,cBlack,'panelButtonBlock').userData.electricalBay=y>cYm?'rf':'thermal';
    });
  }
  // Цвет линзы сохраняется и без питания. Свечение показывает состояние
  // расчётного канала. При осмотре временный клон снимает assembly.js.
  const lamps={};
  function lens(key,col,on=false){
    const m=new THREE.MeshStandardMaterial({color:new THREE.Color(col).lerp(new THREE.Color(0),.88),
      emissive:col,emissiveIntensity:on?.98:.008,roughness:.37,metalness:.04,userData:{liveIndicator:true}});
    lamps[key]=m;
    return m;
  }
  function setLight(key,on){
    if(lamps[key])lamps[key].emissiveIntensity=on?.98:.008;
  }
  function led8(key,z,y,col,on){
    mount(key,cHole(.4,z,y),()=>{
      cLathe([[.24,-depth],[.38,-depth],[.38,0],[.52,0],[.52,.1],[.46,.2],
        [.3,.2],[.3,.01],[.24,.01],[.24,-depth]],'x',x0,y,z,cChrome,48).userData.feature='panelLedBushing';
      cCyl(.23,.23,depth+.02,'x',fpI+(depth+.02)/2,y,z,cBlack,48,'panelLedStem');
      cLathe([[0,.02],[.29,.02],[.29,.22],[.22,.32],[0,.36]],'x',x0,y,z,lens(key,col,on),40).userData.feature=key;
      cCyl(.3,.3,.9,'x',fpI-.45,y,z,cBlack,24,'panelLedBlock').userData.electricalBay='rf';
    });
  }
  { // ЖКИ 2 × 20 в рамке с утопленным стеклом
    const dz=-3.6,dy=5.9,base=fpI-.37;
    mount('generatorDisplay',slot(7.7,2.2,.12,dz,dy),()=>{
      const fr=cRR(8.4,2.9,.25,dz,dy);fr.holes.push(cRRPath(7.7,2.2,.12,dz,dy));
      cExtr(fr,'x',x0,.24,cBlack,10).userData.feature='generatorDisplayBezel';
      cExtr(cRR(7.7,2.2,.12,dz,dy),'x',base,x0+.044-base,new THREE.MeshStandardMaterial({color:0x0a0c0d,roughness:.6}),10)
        .userData.feature='panelDisplayWindow';
      const dc=document.createElement('canvas');dc.width=1024;dc.height=256;const dt=new THREE.CanvasTexture(dc);dt.anisotropy=8;
      const lcd=new THREE.Mesh(new THREE.PlaneGeometry(7.5,2.0),new THREE.MeshStandardMaterial({map:dt,emissive:0x2ea67f,emissiveMap:dt,emissiveIntensity:.55,roughness:.2,metalness:.05}));
      lcd.rotation.y=Math.PI/2;lcd.position.set(x0+.045,dy,dz);lcd.userData.feature='generatorDisplay';assemblyGroup.add(lcd);
      const fmt=(v,d)=>(Math.round(v*Math.pow(10,d))/Math.pow(10,d)).toFixed(d).replace('.',',');
      window._qxGenDisplay={canvas:dc,texture:dt,mz:(typeof DEMO_ION_MASS_AMU!=='undefined'?DEMO_ION_MASS_AMU:100),r0mm:quadConfig.r0,fHz:(typeof RF_FREQ_HZ!=='undefined'?RF_FREQ_HZ:1.2e6),text:null,
        update(a,q){const op=(typeof quadOperatingPoint==='function')?quadOperatingPoint(this.mz,a,q,this.r0mm,this.fHz):{U:0,V:0};
          this.U=op.U;this.V=op.V;this.a=a;this.q=q;
          // Порог равен половине младшего разряда ЖКИ.
          setLight('dcLed',Number.isFinite(op.U)&&Math.abs(op.U)>=.05);
          setLight('rfLed',Number.isFinite(op.V)&&Math.abs(op.V)>=.05);
          setLight('alarmLed',!Number.isFinite(op.U)||!Number.isFinite(op.V));
          this.text=['U '+(op.U>=0?'+':'−')+fmt(Math.abs(op.U),1)+' В','V '+fmt(op.V,1)+' В','f '+fmt(this.fHz/1e6,3)+' МГц','m/z '+fmt(this.mz,1)];
          const g=dc.getContext&&dc.getContext('2d');if(!g||!g.fillRect)return this.text;
          g.fillStyle='#0d2a24';g.fillRect(0,0,1024,256);g.fillStyle='#7cf2c4';g.textAlign='left';g.font='bold 52px monospace';
          g.fillText(this.text[0],34,100);g.fillText(this.text[1],560,100);g.font='bold 46px monospace';g.fillText(this.text[2],34,200);g.fillText(this.text[3],560,200);
          g.font='24px monospace';g.fillStyle='#4fbf98';g.fillText('DC',34,34);g.fillText('ВЧ, 0-пик',560,34);dt.needsUpdate=true;return this.text;}};
      cBox(.16,2.8,8.6,base-.08,dy,dz,new THREE.MeshStandardMaterial({color:0x1d4a2a,roughness:.7}),'panelDisplayBoard').userData.electricalBay='rf';   // плата ЖКИ за панелью
      for(const ddy of[-1.15,1.15])for(const ddz of[-3.9,3.9])cCyl(.08,.08,fpI-base,'x',(fpI+base)/2,dy+ddy,dz+ddz,cSteel,12,'panelDisplaySupport');
    });
  }
  // светодиоды состояния: СЕТЬ, ВЧ, DC, АВАРИЯ (под ЖКИ)
  [['powerLed',-6.9,0x46d36a,1],['rfLed',-5,0xffb02e,1],['dcLed',-3.1,0xffb02e,1],
    ['alarmLed',-1.2,0xd8261c,0]].forEach(([key,z,col,on])=>led8(key,z,3.35,col,on));
  const aEl=document.getElementById&&document.getElementById('a3d'),qEl=document.getElementById&&document.getElementById('q3d');
  window._qxGenDisplay.update(aEl?+aEl.value||0:0,qEl?+qEl.value||.5:.5);
  // ВЧ ПУСК (зелёная, с подсветкой) и СТОП (красная) — 22-мм операторы
  pushBtn(3.4,5.9,0x2f9e44,true,'rfStartButton');
  pushBtn(6.8,5.9,0xc9302c,false,'rfStopButton');
  { // выключатель сети: двухполюсная клавиша I/O с подсветкой в рамке 22 × 30 мм
    const sz=10.4,sy=5.9,x1=x0+.1,hw=.82,hh=1.22;   // клавиша 16,4 × 24,4 мм в проёме 17 × 25 мм
    mount('cabinetMainSwitch',slot(1.7,2.5,.12,sz,sy),()=>{
      const fr=cRR(2.2,3.0,.25,sz,sy);fr.holes.push(cRRPath(1.7,2.5,.12,sz,sy));
      cExtr(fr,'x',x0,.3,cBlack,10).userData.feature='cabinetMainSwitchBezel';
      cExtr(cRR(1.7,2.5,.12,sz,sy),'x',fpI,x1-fpI,new THREE.MeshStandardMaterial({color:0x0b0c0d,roughness:.7}),10)
        .userData.feature='cabinetMainSwitchBody';
      const rs=cRR(2*hw,2*hh,.03,sz,sy);
      // клавиша: лицевая грань наклонена — нажата нижняя сторона «I» (сеть включена)
      const fx0=.12,fk=.16/(2*hh),face=y=>x1+fx0+fk*(y-(sy-hh));
      const rkG=new THREE.ExtrudeGeometry(rs,{depth:.2,bevelEnabled:false});rkG.rotateY(-Math.PI/2);rkG.translate(x1+.2,0,0);
      const pos=rkG.attributes.position;for(let i=0;i<pos.count;i++){const y=pos.getY(i),x=pos.getX(i);if(x>x1+.1)pos.setX(i,face(y));}
      pos.needsUpdate=true;rkG.computeVertexNormals();
      const rk=new THREE.Mesh(rkG,new THREE.MeshStandardMaterial({color:0x2fa84f,emissive:0x2fa84f,emissiveIntensity:.35,roughness:.35,transparent:true,opacity:.95}));
      rk.castShadow=true;rk.userData.feature='cabinetMainSwitch';assemblyGroup.add(rk);
      // маркировка по нормали наклонной грани: «I» внизу, «O» вверху (выступают на 0,2 мм)
      const mkW=new THREE.MeshStandardMaterial({color:0xf2f2f2,roughness:.5}),tilt=Math.atan(fk),nx=Math.cos(tilt),ny=-Math.sin(tilt);
      const yI=sy-.62,yO=sy+.62,t=.03,off=t/2-.01;
      const mI=cBox(t,.62,.13,face(yI)+nx*off,yI+ny*off,sz,mkW);mI.rotation.z=-tilt;
      const mO=annulusPlate(.15,.25,t,mkW,32);mO.rotation.order='YXZ';mO.rotation.y=Math.PI/2;mO.rotation.x=tilt;
      mO.position.set(face(yO)-nx*.01,yO-ny*.01,sz);assemblyGroup.add(mO);
      cBox(1.8,2.6,2.0,fpI-.9,sy,sz,cBlack,'cabinetMainSwitchBlock').userData.electricalBay='rf';
    });
  }
  currentPart="inletController";
  { const fx=fpF,cz=-3.0,cy=cY0+5.47;               // щитовой терморегулятор 96 × 48 мм
    mount('temperatureController',slot(9.10,4.40,0,cz,cy),()=>{
      const bezel=cBox(.5,4.8,9.6,fx+.25,cy,cz,new THREE.MeshStandardMaterial({roughness:.55,metalness:.1}),'temperatureControllerBezel');
      const signals=[['OUT',1.3,0x46d36a],['AL',.5,0xff372c],['RDY',-.3,0x42c8ff]];
      const marks=cCanvas(960,480,(g,w,h)=>{
        g.fillStyle='#22262b';g.fillRect(0,0,w,h);
        g.fillStyle='#e3eaf0';g.font='bold 36px Arial';g.textBaseline='middle';
        for(const [label,dy] of signals)g.fillText(label,158,240-100*dy);
      });
      labelPanel(bezel,marks,1,9.6,4.8,cz,cy);
      for(const [key,dy,col] of signals){
        cLathe([[0,0],[.12,0],[.12,.04],[.08,.08],[0,.09]],'x',fx+.5,cy+dy,cz+3.6,lens(key,col),24)
          .userData.feature='temperatureController'+key;
      }
      /* 1.32: табло живое. PV — текущая температура блока печи (в цикле ввода A — из модели
         QXInletSession), SV — уставка программы пробы (config.targetC / поле «Уставка»). */
      const mkCv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const t=new THREE.CanvasTexture(c);t.anisotropy=8;return {c,t};};
      const pvC=mkCv(512,160),svC=mkCv(512,128);
      const tcDraw=(cv,txt,bg,col,font,base)=>{
        const g=cv.c.getContext&&cv.c.getContext('2d');if(!g||!g.fillRect)return;
        const {width:w,height:h}=cv.c;
        g.fillStyle=bg;g.fillRect(0,0,w,h);
        g.fillStyle=col;g.font=font;g.textAlign='right';g.textBaseline='alphabetic';
        g.fillText(txt,w-24,base,w-128);
        g.font='bold 42px Arial';g.textBaseline='middle';g.textAlign='left';
        g.fillText(cv===pvC?'PV':'SV',22,h*.34);g.fillText('°C',22,h*.69);
        cv.t.needsUpdate=true;
      };
      const dispMat=new THREE.MeshStandardMaterial({map:pvC.t,emissive:0xff3b2a,emissiveMap:pvC.t,emissiveIntensity:0.35,roughness:.3,metalness:.1});
      qxCtrlDispMat=dispMat;
      const pv=new THREE.Mesh(new THREE.PlaneGeometry(5.4,1.6),dispMat);pv.rotation.y=Math.PI/2;pv.position.set(fx+.508,cy+1.2,cz-1.0);pv.userData.feature='temperatureControllerPV';assemblyGroup.add(pv);
      const sv=new THREE.Mesh(new THREE.PlaneGeometry(5.4,1.1),new THREE.MeshStandardMaterial({map:svC.t,emissive:0x3cff7a,emissiveMap:svC.t,emissiveIntensity:.45,roughness:.3}));sv.rotation.y=Math.PI/2;sv.position.set(fx+.508,cy-.45,cz-1.0);sv.userData.feature='temperatureControllerSV';assemblyGroup.add(sv);
      window._qxTempDisplay={pv:null,sv:null,
        // Панель относится к печи A. При другом вводе термодатчик не подключён.
        active(){return (!window.QXInlets||QXInlets.mode==='A')&&(!window.QXSampleUI||!!QXSampleUI.program);},
        svNow(){
          if(!this.active())return null;
          const session=window.QXInletSession,m=session?.model;
          if(Number.isFinite(m?.config?.targetC))return m.config.targetC;
          if(session&&!session.applied()&&window.QXSampleUI?.program)return QXSampleUI.program.targetC;
          const e=typeof document!=='undefined'&&document.getElementById&&document.getElementById('inletTarget');
          return e&&e.value!==''&&e.validity?.valid!==false&&Number.isFinite(Number(e.value))?Number(e.value):null;
        },
        signals(){
          const state=this.active()&&window.QXInletSession?.model?.state;
          const hot=!!state&&!state.fault&&window._qxInletAnim?.t>=0&&state.heaterPowersW[0]>0;
          setLight('OUT',hot);setLight('AL',!!state?.fault);
          setLight('RDY',state?.phase==='READY'||state?.phase==='RUNNING');
          if(window._qxHeaterLamp)window._qxHeaterLamp.emissiveIntensity=hot?.95:.06;
        },
        idle(){
          const k=window.QXInletSession?.model?.state?.temperaturesK?.[0];
          return this.update(this.active()?(Number.isFinite(k)?k-273.15:25):null,this.svNow());
        },
        update(pvC_,svC_){const p=Number.isFinite(pvC_)?(Math.round(pvC_*10)/10).toFixed(1):'----',s=Number.isFinite(svC_)?String(Math.round(svC_)):'---';
          this.signals();
          if(p!==this.pv){this.pv=p;tcDraw(pvC,p,'#120606','#ff3b2a','bold 120px monospace',128);}
          if(s!==this.sv){this.sv=s;tcDraw(svC,s,'#061206','#3cff7a','bold 96px monospace',104);}
          return {pv:this.pv,sv:this.sv};}};
      window._qxTempDisplay.idle();
      if(!window.__qxTempDispListen&&typeof document!=='undefined'&&document.addEventListener){window.__qxTempDispListen=true;
        document.addEventListener('change',e=>{const id=e.target&&e.target.id;if(['inletTarget','inletTargetRange','inletApply3d','reactionSet','sampleProgram'].includes(id)&&window._qxTempDisplay&&!(window._qxInletAnim&&window._qxInletAnim.t>=0))window._qxTempDisplay.idle();});}
      for(const [k,title] of ['SET','◀','−','+'].entries()){
        const kz=cz+3.0-k*1.35,ky=cy-1.75;
        const key=cExtr(cRR(.95,.55,.12,kz,ky),'x',fx+.5,.07,new THREE.MeshStandardMaterial({roughness:.6}),8);
        const face=cCanvas(190,110,(g,w,h)=>{
          g.fillStyle='#505962';g.fillRect(0,0,w,h);
          g.fillStyle='#fff';g.font=k?'bold 78px Arial':'bold 61px Arial';
          g.textAlign='center';g.textBaseline='middle';g.fillText(title,w/2,h/2+2);
        });
        labelPanel(key,face,1,.95,.55,kz,ky);
      }
    });
    // аварийное отключение нагрева: жёлтая табличка Ø56 с надписью по кругу, «гриб» Ø40
    const ez=5.6,ey=-4.0;
    mount('heaterEmergencyStop',cHole(hole22,ez,ey),()=>{
      cLathe([[.94,0],[2.8,0],[2.8,.1],[.94,.1],[.94,0]],'x',x0,ey,ez,
        new THREE.MeshStandardMaterial({color:0xf2c418,roughness:.5}),96).userData.feature='heaterEmergencyStopPlate';
      cLathe([[.94,0],[1.1,0],[1.1,depth],[.94,depth],[.94,0]],'x',fpI,ey,ez,cSteel,64)
        .userData.feature='panelOperatorBushing';
      /* 1.36: надпись по кругу — контуры глифов (QXVectorGlyphs.ring), без канвас-текстуры с alphaTest; кольцо букв
         r 2,33…2,61 — снаружи «гриба» Ø40 даже в перспективе, до края таблички Ø56 остаётся 1,9 мм */
      const decal=window.QXVectorGlyphs.mesh(THREE,window.QXVectorGlyphs.ring(THREE,[],'АВАРИЙНОЕ  ОТКЛЮЧЕНИЕ  НАГРЕВА  —  ',{r:2.47,size:.40,bold:true}),new THREE.MeshStandardMaterial({color:0x111111,roughness:.5,metalness:0}),0,5);
      decal.userData.feature='heaterEmergencyStopLegend';
      decal.rotation.y=Math.PI/2;decal.position.set(x0+.104,ey,ez);assemblyGroup.add(decal);
      const xs=x0+.1;
      cLathe([[1.05,0],[1.62,0],[1.62,.18],[1.52,.36],[1.05,.40],[1.05,0]],'x',xs,ey,ez,cBlack,64);                              // обойма
      const stroke=xs+1.30-fpI;
      cCyl(.92,.92,stroke,'x',fpI+stroke/2,ey,ez,cBlack,64,'panelOperatorStem');
      cLathe([[0,1.30],[1.9,1.30],[2.0,1.42],[2.0,1.74],[1.88,1.92],[1.5,2.08],[.9,2.2],[0,2.24]],'x',xs,ey,ez,new THREE.MeshStandardMaterial({color:0xc4241b,roughness:.32,metalness:.05}),96).userData.feature='heaterEmergencyStop';
      // за панелью: корпус оператора и контактный блок — над блоком питания (не пересекаются)
      cCyl(1.1,1.1,1.2,'x',fpI-.6,ey,ez,cBlack,32,'emergencyButtonBlock').userData.electricalBay='thermal';
      cBox(2.4,1.6,1.8,fpI-2.4,ey+1.4,ez,cBlack,'emergencyContactBlock').userData.electricalBay='thermal';
    });
    // сброс ограничителя (синяя кнопка) и сигнальная лампа нагрева
    pushBtn(10.4,-1.4,0x1f5fbf,false,'limiterResetButton');
    mount('heaterLamp',cHole(hole22,10.4,-5.15),()=>{
      opBezel(10.4,-5.15);
      // лампа НАГРЕВ горит только при включённом нагреве (цикл ввода A), в покое погашена
      const lampMat=new THREE.MeshStandardMaterial({color:0x633009,emissive:0xff8c2c,emissiveIntensity:.06,roughness:.42});window._qxHeaterLamp=lampMat;
      cLathe([[0,.05],[1.12,.05],[1.12,.36],[1.02,.50],[.74,.62],[.38,.68],[0,.70]],'x',x0,-5.15,10.4,lampMat,64).userData.feature='heaterLamp';
      cCyl(.95,.95,1.2,'x',fpI-.6,-5.15,10.4,cBlack,32,'heaterLampBlock').userData.electricalBay='thermal';   // светодиодный модуль лампы (короткий — над БП не нависает)
    });
  }
  currentPart="electricalCabinet";
  const fp=cExtr(fpShape,'x',fpI,depth,panelMaterial(),24);
  fp.userData.hollowBox=true;
  fp.userData.feature='electricalFrontPanel';
  fp.userData.portHoles=fpShape.holes.length;
  fp.userData.portKeys=frontKeys;
  labelPanel(fp,frontPrint,1);
  currentPart="inletController";

  // ---- 5) термоотсек: терморегулятор, БП 24 В, SSR, DIN-рейка, фильтр, розетка насоса ----
  { const tb=(o)=>{o.userData.electricalBay='thermal';return o;};
    const yB=cY0+.15;                                              // дно отсека
    // корпус терморегулятора за панелью + клеммник
    QXConnections.thermostat(assemblyGroup,cY0+5.47,fpF);
      // Разъем регулятора: контакты проходят сквозь изолятор до платы.
      {const hdr=QXConnections.kit(assemblyGroup,'inletController','regulator');
       const pins=[];
       for(const ry of [cY0+4.87,cY0+6.07])for(let k=0;k<6;k++){
         const z=-6.5+k*1.4;pins.push([z,ry,.098]);
         hdr.pin('regulatorClampPin',[44.75,ry,z],[45.15,ry,z],.089,hdr.tin);
         hdr.pin('regulatorClampHead',[44.62,ry,z],[44.75,ry,z],.13,hdr.steel,0,12);
       }
       hdr.panel('regulatorHeaderBlock',0,44.75,45.15,[-7.2,cY0+4.27,8.4,2.4],pins,0x2f5d3b).userData.electricalBay='thermal';
      }
    // корпуса операторов лицевой панели — в разделе 4 (1.32)
    // закрытый импульсный блок питания 24 В (129 × 97 × 30 мм), клеммник на торце −X
    const psX0=39.4,psX1=52.3,psZ0=2.6,psZ1=12.3,psY1=yB+3.0;
    QXConnections.supply(assemblyGroup,{yB,psX0,psX1,psZ0,psZ1});
    const psT=[];for(let k=0;k<7;k++){const z=4.2+k*1.2;psT.push(z);cCyl(.17,.17,.12,'y',psX0-.25,yB+2.06,z,cSteel,12,'supplyClampHead');}
    // DC-SSR на теплораспределяющей пластине
    tb(cBox(5.9,.3,4.9,43.25,yB+.15,-6.15,metalMat(0xb7bfc6,{roughness:.35,metalness:.85})));
    const ssrT={T1:[40.9,-4.6],T2:[40.9,-7.7],T3:[43.6,-4.6],T4:[43.6,-7.7]};
    QXConnections.solidStateRelay(assemblyGroup,yB,ssrT);
    cBox(2.2,.02,2.6,43.25,yB+2.81,-6.15,new THREE.MeshStandardMaterial({color:0xe9e9e6,roughness:.6}),'ssrLegend');
    Object.values(ssrT).forEach(([x,z])=>cCyl(.22,.22,.12,'y',x,yB+2.86,z,cSteel,14,'ssrClampHead'));
    // DIN-рейка с клеммами и ограничителем температуры
    tb(cBox(3.5,.75,10.3,35.8,yB+.375,1.9,cSteel));
      QXConnections.thermalBlock(assemblyGroup,{yB,cY0,glands:thermalGlands});
    for(const z of[-2.95,-.15,1.5,3.3,5.05])tb(cBox(4.4,2.4,.36,35.8,yB+.75+1.2,z,new THREE.MeshStandardMaterial({color:0x9aa0a6,roughness:.6})));
    tb(cBox(5.6,5.97,2.25,35.8,yB+.75+2.985,-1.525,new THREE.MeshStandardMaterial({color:0xd9dcd8,roughness:.55}),'overTemperatureLimiter'));
    cCyl(.18,.18,.1,'y',34.6,yB+6.77,-1.1,new THREE.MeshStandardMaterial({color:0xff3b2a,emissive:0xff3b2a,emissiveIntensity:.4}),12);
    cCyl(.32,.32,.16,'y',36.8,yB+6.8,-1.5,new THREE.MeshStandardMaterial({color:0x1f5fbf,roughness:.4}),16);
    // сетевой фильтр и корпус розетки насоса
    QXConnections.lineFilter(assemblyGroup,yB);
    for(const dz of[-1.55,1.55])tb(cBox(4.2,.08,.5,36.4,yB+.04,8.9+dz,metalMat(0xa7b0b8,{roughness:.4,metalness:.8})));

    QXConnections.pumpOutlet(assemblyGroup,{cIZ1,cZ1,cBlack,rpI,cY0});
    // плата блокировок под терморегулятором: реле разрешения нагрева и питания насоса, клеммник
    { const bx0=46.6,bx1=53.1,bz0=-7.8,bz1=.2,sb=yB+.6,by=sb+.08;
      tb(cBox(bx1-bx0,.16,bz1-bz0,(bx0+bx1)/2,by,(bz0+bz1)/2,new THREE.MeshStandardMaterial({color:0x1f5a3c,roughness:.65,metalness:.08}),'interlockBoard'));
      for(const x of[bx0+.4,bx1-.4])for(const z of[bz0+.4,bz1-.4]){const st=cCyl(.12,.12,sb-yB,'y',x,(sb+yB)/2,z,boltMat,12);st.userData.feature='thermalBoardStandoff';cCyl(.2,.2,.07,'y',x,by+.115,z,cSteel,10);}
      for(const z of[-6.2,-3.4])QXConnections.interlockRelay(assemblyGroup,by+.08,z);
      tb(cBox(.9,.85,4.2,52.4,by+.08+.425,-3.0,new THREE.MeshStandardMaterial({color:0x2c7a3f,roughness:.6})));
      for(let k=0;k<6;k++)cCyl(.12,.12,.08,'y',52.4,by+.08+.89,-4.75+k*.7,cSteel,10,'interlockClampHead');
      for(const z of[-1.4,-.6])tb(cBox(.5,.35,.5,50.4,by+.255,z,new THREE.MeshStandardMaterial({color:0x15181b,roughness:.7}))); }
    // ---- проводка термоотсека (жилы ПВ3 0,75 мм², отдельные жилы и изоляция) ----
    const wireBay=QXConnections.kit(assemblyGroup,'inletController','cabinetWires').wire;
    const wR=.04,wm=c=>new THREE.MeshStandardMaterial({color:c,roughness:.6,metalness:.05});
    const bo=(i)=>V3c(38.3,yB+2.55,glandZ[i]),sY=yB+2.12,tY=yB+2.92,psx=psX0-.25;
    // нагреватель −: клемма → «−V» БП
    wireBay('heaterReturn','Клемма нагревателя','Шина блока питания',[bo(0),V3c(38.65,yB+2.55,glandZ[0]),V3c(38.65,yB+3.6,1.6),V3c(38.65,yB+3.6,psT[2]-.4),V3c(psx,yB+3.4,psT[2]),V3c(psx,sY,psT[2])],wR,wm(0x1d1f22),[.2,.5,.3,.25]);
    // нагреватель +: клемма → T2 реле (поверх реле)
    wireBay('heaterLoad','Клемма нагревателя','Силовой выход реле',[bo(1),V3c(38.9,yB+3.0,glandZ[1]),V3c(39.6,yB+3.4,.6),V3c(40.1,yB+3.45,-5.6),V3c(40.9,yB+3.45,ssrT.T2[1]),V3c(40.9,tY,ssrT.T2[1])],wR,wm(0xb3261e),[.35,.4,.4,.2]);
    // «+V» БП → T1 реле
    wireBay('heaterFeed','Шина блока питания','Силовой вход реле',[V3c(psx,sY,psT[0]),V3c(psx,yB+3.9,psT[0]),V3c(39.85,yB+3.95,1.9),V3c(40.5,yB+3.85,ssrT.T1[1]),V3c(40.9,yB+3.6,ssrT.T1[1]),V3c(40.9,tY,ssrT.T1[1])],wR,wm(0xd23c2c),[.3,.45,.3,.2]);
    // регулятор → управление реле (T3 «+», T4 «−»)
    wireBay('ssrControl','Терморегулятор','Вход реле 1',[V3c(44.62,cY0+4.87,-5.1),V3c(44.1,cY0+4.87,-5.1),V3c(ssrT.T3[0],yB+3.4,ssrT.T3[1]),V3c(ssrT.T3[0],tY,ssrT.T3[1])],.03,wm(0xe8e8e8),[.3,.25]);
    wireBay('ssrControl','Терморегулятор','Вход реле 2',[V3c(44.62,cY0+4.87,-6.5),V3c(44.25,cY0+4.87,-6.5),V3c(ssrT.T4[0],yB+3.4,ssrT.T4[1]),V3c(ssrT.T4[0],tY,ssrT.T4[1])],.03,wm(0x2a5db0),[.3,.25]);
    // питание 24 В регулятора (верхний ряд клеммника)
    wireBay('thermostatFeed','Шина блока питания','Регулятор 1',[V3c(psx,sY,psT[1]),V3c(psx,yB+4.6,psT[1]),V3c(42.0,cY0+6.6,2.1),V3c(44.1,cY0+6.07,.5),V3c(44.62,cY0+6.07,.5)],.03,wm(0xd23c2c),[.3,.5,.25]);
    wireBay('thermostatFeed','Шина блока питания','Регулятор 2',[V3c(psx,sY,psT[3]),V3c(psx,yB+4.8,psT[3]),V3c(42.0,cY0+6.82,2.4),V3c(44.1,cY0+6.07,-.9),V3c(44.62,cY0+6.07,-.9)],.03,wm(0x1d1f22),[.3,.5,.25]);
    // сеть: ввод → фильтр (L, N), PE ввода → клемма заземления
    wireBay('inputLine','Ввод сети','Фильтр 1',[V3c(rpI+2.85,acY+.8,acZ),V3c(35.45,acY+.8,acZ-.1),V3c(35.45,yB+2.8,acZ-.1),V3c(34.55,yB+2.2,8.4),V3c(34.55,yB+1.775,8.4)],wR,wm(0x6b3e1f),[.2,.4,.25]);
    wireBay('inputLine','Ввод сети','Фильтр 2',[V3c(rpI+2.85,acY,acZ),V3c(35.75,acY,acZ+.1),V3c(35.75,yB+2.8,9.0),V3c(34.55,yB+2.2,9.4),V3c(34.55,yB+1.775,9.4)],wR,wm(0x2a5db0),[.2,.4,.25]);
    wireBay('chassisBond','Ввод сети','Клемма корпуса',[V3c(rpI+2.85,acY-.8,acZ),V3c(35.5,acY-.8,acZ),V3c(35.5,yB+3.3,10.9),V3c(33.4,yB+1.7,11.3),V3c(rpI+.3,cY0+1.25,11.6)],wR,wm(0x9bbf3a),[.2,.4,.3]);
    QXConnections.controls(assemblyGroup,{yB,cYm,psx,sY,psT,fpI,rpI,cY0});
    // L/N блока питания → розетка насоса
    wireBay('pumpSupply','Распределительная колодка','Розетка насоса 1',[V3c(psx,sY,psT[6]+.2),V3c(psx,yB+3.1,psT[6]+.2),V3c(37.6,yB+3.1,11.28),V3c(37.6,-5.8,11.28)],wR,wm(0x6b3e1f),[.3,.3]);
    wireBay('pumpSupply','Распределительная колодка','Розетка насоса 2',[V3c(psx,sY,psT[5]-.2),V3c(psx,yB+3.4,psT[5]-.2),V3c(36.4,yB+3.4,10.9),V3c(36.4,yB+3.4,11.28),V3c(36.4,-5.8,11.28)],wR,wm(0x2a5db0),[.3,.25,.3]);
    // 24 В в ВЧ-отсек через втулку в экране
    const pTopR=cYr+.45+.08;
    wireBay('rfDcSupply','Блок питания','Ввод платы 1',[V3c(psx,sY,psT[0]+.15),V3c(psx,cYm-.95,psT[0]+.15),V3c(psx,cYm-.95,10.9),V3c(40.4,cYm-.95,11.5),V3c(40.4,pTopR+.3,11.5),V3c(40.4,pTopR+.3,10.6)],.035,wm(0xd23c2c),[.3,.4,.3,.3]);
    wireBay('rfDcSupply','Блок питания','Ввод платы 2',[V3c(psx,sY,psT[2]+.15),V3c(psx,cYm-1.25,psT[2]+.15),V3c(psx,cYm-1.25,10.6),V3c(40.8,cYm-1.25,11.7),V3c(40.8,pTopR+.5,11.7),V3c(40.8,pTopR+.5,10.6)],.035,wm(0x1d1f22),[.3,.4,.3,.3]);
  }

  // ---- 6) ВЧ-отсек: плата генератора на стойках ----
  currentPart="generator";
  { const rb=(o)=>{o.userData.electricalBay='rf';return o;};
    const pcbY=cYr+.45,pcbT=.16,pTop=pcbY+pcbT/2;
    const pcbMat=new THREE.MeshStandardMaterial({color:0x1f5a3c,roughness:.65,metalness:.08});
    rb(cBox(18.2,pcbT,16.3,42.7,pcbY,2.25,pcbMat,'rfGeneratorBoard'));
    for(const x of[34.2,51.2])for(const z of[-5.3,9.8]){const st=cCyl(.12,.12,pcbY-pcbT/2-(cYm+.35),'y',x,(pcbY-pcbT/2+cYm+.35)/2,z,boltMat,12);st.userData.feature='rfBoardStandoff';cCyl(.2,.2,.08,'y',x,pTop+.04,z,cSteel,10);}
    // резонансная катушка без сердечника на PTFE-каркасе
    const ptfe=new THREE.MeshStandardMaterial({color:0xeeece4,roughness:.7,metalness:0});
    const cx0=36.7,cx1=40.3,cyC=pTop+2.45,czC=6.0,cR=1.55,turns=8;
    rb(cCyl(1.3,1.3,5.4,'x',38.5,cyC,czC,ptfe,32));
    for(const x of[35.95,41.05])rb(cBox(.5,cyC+.6-pTop,1.6,x,(cyC+.6+pTop)/2,czC,ptfe));
    { const hp=[];const n=turns*28;for(let i=0;i<=n;i++){const a=Math.PI+i/n*turns*Math.PI*2;hp.push(V3c(cx0+(cx1-cx0)*i/n,cyC+cR*Math.cos(a),czC+cR*Math.sin(a)));}
      const coil=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp),n*2,.09,8,false),metalMat(0xc77b43,{roughness:.28,metalness:.92}));coil.userData.feature='rfResonantCoil';coil.userData.electricalBay='rf';assemblyGroup.add(coil);
      for(const x of[cx0,cx1])rb(cCyl(.07,.07,cyC-cR-pTop+.05,'y',x,(cyC-cR+.05+pTop)/2,czC,metalMat(0xc77b43,{roughness:.3,metalness:.9}),8)); }
    // усилитель: два MOSFET TO-247 на ребристом радиаторе (рёбра вдоль потока вентилятора)
    const hsX0=43.0,hsX1=49.0,hsH=3.4;
    rb(cBox(hsX1-hsX0,hsH,.5,(hsX0+hsX1)/2,pTop+hsH/2,.5,metalMat(0xb7c0c8,{roughness:.36,metalness:.85}),'rfAmplifierHeatsink'));
    for(let k=0;k<9;k++)rb(cBox(.18,hsH,2.2,hsX0+.15+k*.7125,pTop+hsH/2,1.85,metalMat(0xb7c0c8,{roughness:.36,metalness:.85})));
    for(const x of[44.6,47.4]){rb(cBox(1.6,2.0,.5,x,pTop+.9+1.0,0,cBlack));cCyl(.2,.2,.12,'z',x,pTop+2.4,-.31,cSteel,24);
      for(const dx of[-.55,0,.55])cBox(.12,.95,.06,x+dx,pTop+.45,-.05,cSteel);}
    // тороидальные трансформаторы выхода
    for(const x of[43.6,46.0]){const t=new THREE.Mesh(new THREE.TorusGeometry(.85,.32,10,28),metalMat(0xb06a3a,{roughness:.4,metalness:.85}));t.rotation.x=Math.PI/2;t.position.set(x,pTop+.32,7.6);t.userData.electricalBay='rf';t.userData.feature='rfTransformer';assemblyGroup.add(t);rb(cCyl(.5,.5,.5,'y',x,pTop+.25,7.6,cBlack,16));}
    // модуль DC (залитый), электролитические конденсаторы
    rb(cBox(3.6,1.6,2.4,48.6,pTop+.8,-4.1,new THREE.MeshStandardMaterial({color:0x15181b,roughness:.8}),'dcSupplyModule'));
    for(const z of[3.9,5.2,6.5]){rb(cCyl(.5,.5,1.8,'y',50.7,pTop+.9,z,metalMat(0x1f2d5c,{roughness:.45}),20));cCyl(.42,.42,.02,'y',50.7,pTop+1.81,z,cSteel,16);}
    // экранированный задающий генератор, микроконтроллер, кварц, стабилизаторы
    rb(cBox(3.2,1.0,2.2,36.2,pTop+.5,-4.5,metalMat(0xc6ccd1,{roughness:.3,metalness:.9}),'oscillatorShieldCan'));
    rb(cBox(1.4,.18,1.4,40.2,pTop+.09,-3.3,cBlack));rb(cBox(1.0,.15,1.0,39.6,pTop+.075,-1.2,cBlack));
    rb(cBox(.8,.3,.35,41.8,pTop+.15,-2.0,metalMat(0xc6ccd1,{roughness:.3,metalness:.9})));
    for(const z of[-5.0,-4.2])rb(cBox(.4,.9,.15,41.9,pTop+.45,z,cBlack));
    // разъёмы платы: шлейф к ЖКИ и колодка питания 24 В
    QXConnections.rfSupplyPlug(assemblyGroup,pTop);
    // ВЧ-выводы к разъёмам и вывод сигнала вакуумметра
    QXConnections.cabinetRF(assemblyGroup,{rear,rpI,fpI,rfC,auxY,auxZ,pTop,cIZ0,genPos,cYm});
  }
  // ---- 7) вентилятор ВЧ-отсека (бок −Z) с защитной решёткой; крыльчатка вращается ----
  { const fx=47,fy=genPos.y,fz0=cIZ0;
    const fr=cRR(6.0,6.0,.45,fx,fy);fr.holes.push(cHole(2.85,fx,fy));
    const fFrame=cExtr(fr,'z',fz0,2.5,cBlack,10);fFrame.userData.electricalBay='rf';
    cCyl(1.3,1.3,2.0,'z',fx,fy,fz0+1.25,cBlack,24).userData.electricalBay='rf';
    for(let k=0;k<3;k++){const a=k*2*Math.PI/3+.3,sp=cBox(2.9,.35,.3,fx+1.45*Math.cos(a)*1.55,fy+1.45*Math.sin(a)*1.55,fz0+.2,cBlack);sp.rotation.z=a;}
    const fan=new THREE.Group();fan.position.set(fx,fy,fz0+1.6);fan.userData.part='generator';fan.userData.feature='cabinetFan';assemblyGroup.add(fan);
    for(let k=0;k<7;k++){const a=k*2*Math.PI/7,b=new THREE.Mesh(new THREE.BoxGeometry(1.45,.08,.85),new THREE.MeshStandardMaterial({color:0x22262b,roughness:.6}));b.position.set(Math.cos(a)*2.05,Math.sin(a)*2.05,0);b.quaternion.copy(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),a).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),.45)));b.userData.part='generator';fan.add(b);}
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(1.33,1.33,.9,24),cBlack);hub.rotation.x=Math.PI/2;hub.userData.part='generator';hub.userData.feature='cabinetFanRotor';fan.add(hub);
    window._qxCabinetFan=fan;
    // решётка снаружи боковины
    const gz=cZ0+.05-.04;   // 1.32: кольца лежат на боковине (раньше висели в 0,2 мм от неё)
    for(const[ri,ro]of[[2.6,2.78],[1.75,1.93],[.95,1.13]]){const r=annulusPlate(ri,ro,.08,cChrome,40);r.position.set(fx,fy,gz-.04);assemblyGroup.add(r);}
    for(let k=0;k<4;k++){const a=Math.PI/4+k*Math.PI/2,sp=cBox(2.6,.09,.07,fx+1.56*Math.cos(a),fy+1.56*Math.sin(a),gz,cChrome);sp.rotation.z=a;}   // 1.32: от ступицы до наружного кольца
    cCyl(.45,.45,.08,'z',fx,fy,gz,cChrome,20);
    for(const dx of[-2.5,2.5])for(const dy of[-2.5,2.5])cCyl(.15,.15,.12,'z',fx+dx,fy+dy,gz-.02,cSteel,10);
  }

  // Силовые шнуры. Оболочка и три отдельные жилы идут через обе разгрузочные втулки.
  currentPart='mainsCable';
  QXConnections.cords(assemblyGroup,{cZ1,cabFloorY,acZ,acY,panelFaceX,chamberR,hR,
    bendRoute,cRR,cRRPath,cHole,cBlack,cSteel,metalMat});
  currentPart="generator";
  return {auxEndX, auxLen, auxR, auxY, auxZ, bendRoute, connCenters, panelFaceX, qxCtrlDispMat, qxThermalGlands};
});

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/units/cabinet.js");
