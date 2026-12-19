/* QUADREX-QMS. Внутренняя разводка шкафа. Координаты разъёмов и высоты отсеков
   приходят от конструктора корпуса, кабели не зависят от ракурса или положения разреза. */
// Две полые стойки соединяют фланец ДУ с задней стенкой. Тыльный
// хвостовик закрывает дно гнезда и заканчивается прижимным буртиком.
QXConnections.serialMount=function(kit,{front,inside,posts,comY,comZ,bore,stud}){
  const face=front-.05;
  const drills=posts.map(p=>[p.z,p.y,bore]);
  kit.panel('rfComFlange',0,face,front,[8.85,6.375,3.1,1.25],[QXConnections.dSub(comZ,comY,1.63,.54,.48,true),...drills],kit.tin);
  for(const {y,z} of posts){
    const pos=x=>[x,y,z];
    // Профиль гнезда совпадает со стойкой разъёма управления MPS.
    kit.pin('rfComStandoff',pos(face-.4),pos(face),.5/Math.sqrt(3),kit.steel,.132,6);
    kit.pin('rfComPost',pos(face),pos(inside),stud,kit.steel,0,48);
    kit.pin('rfComRetainer',pos(inside),pos(inside+.052),.236,kit.steel,0,48);
  }
};
QXConnections.cabinetRF=function(parent,K){
  const {rpI,fpI,rfC,auxY,auxZ,pTop,cIZ0,genPos,cYm}=K;
  const kit=QXConnections.kit(parent,'generator','rf');
  const {box,pin,wire,rigid,gold,tin,board,carbon,ceramic,copper}=kit;
  const red=0xce4c36,black=0x28343e,white=0xe2e6db,blue=0x4086a8;
  // Клеммы выводов на плате. Посадка на пятачок, а не свободный конец над текстолитом.
  const pad=(x,z,name,h=.13,r=.109)=>pin(name,[x,pTop,z],[x,pTop+h,z],r,gold);
  for(const [i,c] of rfC.entries()){
    const high=c.y>genPos.y,xd=high?34.0:33.55,ez=c.z+(high?-.3:.3),end=xd+.6;
    pad(end,ez,'rfCoaxTerminal').userData.port=i;
    wire('rfCoaxLead','Выход ВЧ '+(i+1),'Контакт ВЧ '+(i+1),
      [[rpI+.73,c.y,c.z],[xd,c.y,c.z],[xd,2.66,ez],[end,2.33,ez],[end,pTop+.13,ez]],
      .054,high?0x46596c:0x4b3833,.21,{conductor:tin});
  }
  QXConnections.gaugePanel(kit,{rpI,auxY,auxZ,pTop});
  // Десять штырей на обеих сторонах шлейфа, с отверстиями в колодках.
  const pins=Array.from({length:10},(_,i)=>-3.92+.16*i);
  kit.panel('rfDisplaySocket',0,fpI-.81,fpI-.53,[-4.155,5.125,1.91,.51],pins.map(z=>[z,5.38,.048]),carbon);
  kit.panel('rfDisplayHeader',1,pTop,pTop+.6,[50.6,-4.2,.6,2],pins.map(z=>[50.94,z,.048]),carbon);
  for(const z of pins){
    pin('rfDisplayEyelet',[fpI-.81,5.38,z],[fpI-.53,5.38,z],.043,gold);
    pin('rfDisplayContact',[50.94,pTop,z],[50.94,pTop+.6,z],.043,gold);
  }
  for(let i=0;i<10;i++){
    const z=-3.92+.16*i;
    wire('rfDisplayLead','Шлейф ЖКИ · '+(i+1),'Колодка индикации',
      [[50.94,pTop+.6,z],[50.94,2.69,z],[51.94,4.46,z],[52.33,5.38,z],[fpI-.81,5.38,z]],
      .061,i?0xadb8bb:red,.32,{strip:.05,core:.028,conductor:tin});
  }
  // Возвратный провод и сигнальная жила каждого светодиода к плате индикации.
  for(const [i,z] of [-6.9,-5,-3.1,-1.2].entries())for(const s of [-1,1]){
    const dz=z+s*.113,x=i===2?52.65:52.38;
    pin('rfLampLug',[52.75,3.35,dz],[52.65,3.35,dz],.059,tin);
    pin('rfDisplayTerminal',[53.12,4.75,dz],[52.99,4.75,dz],.068,gold);
    wire('rfLampLead',['Сеть','ВЧ','DC','Авария'][i],'Плата индикации',
      [[52.65,3.35,dz],[x-.1,3.35,dz],[x-.1,4.75,dz],[52.99,4.75,dz]],.032,s===1?black:0xe5b851,.135);
  }
  // Контактные блоки кнопок, разъём на свободной кромке платы усилителя.
  for(const [i,z] of [3.4,6.8].entries()){
    const px=48.63,pz=z+.28;
    box('rfKeyHeader',[px,pTop+.245,pz],[.65,.49,1.18],0x316b55);
    for(const s of [-1,1]){
      const cz=z+s*.32,tz=pz+s*.26;
      pin('rfKeyLug',[49.65,5.9,cz],[49.34,5.9,cz],.104,tin);
      pin('rfKeyPad',[px,pTop+.49,tz],[px,pTop+.565,tz],.105,gold);
      wire('rfKeyWire',i?'Стоп':'Пуск ВЧ','Колодка кнопок',
        [[49.34,5.9,cz],[px,5.9,cz],[px,5.17,cz],[px,4.1,tz],[px,pTop+.565,tz]],.057,s<0?black:i?red:0x408361,.29);
    }
  }
  // Вывод питания вентилятора неподвижен. Жгут огибает крыльчатку по раме.
  const fz=cIZ0+2.50;
  box('rfFanFeed',[44.68,genPos.y-2.41,fz+.105],[.7,.55,.21],carbon);
  box('rfFanPlug',[44.58,pTop+.28,-4.92],[.89,.56,.5],ceramic);
  for(const s of [-1,1]){
    const x=44.68+s*.187;
    wire('rfFanWire','Вентилятор','Питание вентилятора',
      [[x,genPos.y-2.41,fz+.21],[x,genPos.y-2.41,-5.64],[x-.1,genPos.y-2.41,-4.92],[x-.1,pTop+.56,-4.92]],
      .055,s<0?red:black,.20);
  }
  // Скобы выводов тороидов. Пары охватывают противоположные стороны сердечника.
  for(const x of [43.6,46.0])for(const s of [-1,1]){
    const cz=7.6+s*1.39;
    pad(x,cz,'rfTransformerPad',.05);
    rigid('rfTransformerPin','Выходной трансформатор','Пайка вывода',
      [[x,pTop+.32,7.6+s*1.17],[x,pTop+.32,cz],[x,pTop+.05,cz]],.048,copper,.126);
  }
  // Сервисный интерфейс, его изолятор и контакты наружной и внутренней колодок.
  const {comZ,comY}=K.rear;
  const face=(w,h,cut)=>QXConnections.dSub(comZ,comY,w,h,.48,cut);
  const holes=Array.from({length:9},(_,k)=>[comZ+(k<5?k-2:k-6.5)*.277,7+(k<5?.139:-.139),.06]);
  kit.panel('rfComHeader',0,rpI-.64,rpI+.38,face(1.58,.48),holes,carbon);
  QXConnections.serialMount(kit,K.rear);
  kit.panel('rfComShield',0,rpI-.63,rpI-.25,face(1.73,.59),[face(1.61,.52,true)],tin);
  box('rfSerialBoard',[36.36,pTop+.26,9.18],[1.88,.52,1.72],0x294b53);
  for(let k=0;k<9;k++){
    const high=k<5,n=high?k:k-5,dy=high?.139:-.139,z=comZ+(n-(high?2:1.5))*.277;
    const x=high?36.88:35.88,qz=z-1.22;
    pin('rfComSocket',[rpI-.64,7+dy,z],[rpI+.38,7+dy,z],.055,gold,.032);
    pin('rfComTail',[rpI+.38,7+dy,z],[rpI+.54,7+dy,z],.058,tin);
    pin('rfComBoardPin',[x,pTop+.52,qz],[x,pTop+.6,qz],.067,tin);
    wire('rfSerialWire','ДУ · '+(k+1),'Интерфейсная плата',
      [[rpI+.54,7+dy,z],[33.34,7+dy,z],[34.97,7+dy,qz],[x,7+dy,qz],[x,pTop+.6,qz]],
      .043,[0x735880,blue,white,0xae6747,black][n],.26);
  }
};
QXConnections.supply=function(parent,{yB,psX0:x0,psX1:x1,psZ0:z0,psZ1:z1}){
  const {box,pin,wire,rigid,panel,board,tin,gold,copper,carbon,steel,ceramic}=QXConnections.kit(parent,'inletController','supply');
  const L=x1-x0,W=z1-z0,X=(x0+x1)/2,Z=(z0+z1)/2,t=.11,cy=yB+1.5;
  const tabs=Array.from({length:7},(_,i)=>[4.2+i*1.2,yB+1.24,.16]);
  box('powerSupply24V',[X,yB+t/2,Z],[L,t,W],steel);
  for(const z of [z0+t/2,z1-t/2])box('supplyCheek',[X,cy,z],[L,3-2*t,t],steel);
  box('supplyBack',[x1-t/2,cy,Z],[t,3-2*t,W-2*t],steel);
  panel('supplyFront',0,x0,x0+t,[z0+t,yB+t,W-2*t,3-2*t],tabs,steel);
  panel('supplyCover',1,yB+3-t,yB+3,[x0,z0,L,W],Array.from({length:6},(_,i)=>[X+1.2,z0+1.6+i*1.3,9,.28]),steel);
  const top=yB+.54;
  box('supplyPCB',[X,top-.08,Z],[L-.52,.16,W-.54],board);
  for(const x of [x0+.6,x1-.6])for(const z of [z0+.62,z1-.62]){
    pin('supplySpacer',[x,yB+t,z],[x,top-.16,z],.126,gold);
    pin('supplyRetainer',[x,top,z],[x,top+.07,z],.157,tin);
  }
  // Винты и платы связаны шинами. Разделители оставляют клеммы доступными сверху.
  box('supplyBusBed',[x0-.25,yB+.873,7.8],[.5,.546,8.794],carbon);
  for(let j=0;j<=7;j++)box('supplyBarrier',[x0-.25,yB+1.573,3.6+1.2*j],[.5,.854,.117],carbon);
  for(const [i,[z,y]] of tabs.entries()){
    box('supplyBus',[x0-.231,y,z],[.462,.188,.634],gold);
    pin('supplyTerminalStud',[x0-.25,y+.094,z],[x0-.25,yB+2,z],.13,tin);
    pin('supplyEyelet',[x0,y,z],[x0+.19,y,z],.155,ceramic,.08,20);
    pin('supplyPad',[x0+.82,top,z],[x0+.82,top+.04,z],.142,tin);
    rigid('supplyTail','Контакт блока питания '+(i+1),'Плата преобразователя',
      [[x0,y,z],[x0+.82,y,z],[x0+.82,top+.04,z]],.066,copper,.215);
  }
  const smd=(f,x,z,w,d,h,m)=>box(f,[x,top+h/2,z],[w,h,d],m);
  // Импульсный трансформатор: разрезной ферритовый магнитопровод, каркас, секции, выводы.
  const tx=46.65,tz=7.76;
  smd('supplyBobbin',tx,tz,2.96,2.83,.22,ceramic);
  for(const s of [-1,1]){
    box('supplyFerriteLeg',[tx+1.28*s,top+1.01,tz],[.38,1.58,2.5],carbon);
    box('supplyPrimary',[tx,top+1.03,tz+s*.60],[2.06,1.51,1.07],s<0?0xe8a72e:copper);
    for(let i=0;i<5;i++){
      const x=tx-1.12+.56*i,z=tz+s*1.59;
      pin('supplyCoilPad',[x,top,z],[x,top+.164,z],.081,tin);
      box('supplyCoilTab',[x,top+.12,tz+s*1.47],[.095,.079,.11],copper);
    }
  }
  box('supplyFerriteYoke',[tx,top+1.975,tz],[2.94,.35,2.51],carbon);
  for(const [x,z,r,h] of [[43.16,10.54,1.01,2.1],[45.6,10.96,.7,1.95],[47.34,10.96,.7,1.95],
      [42,3.76,.61,1.58],[43.6,3.76,.61,1.58],[45.2,3.76,.61,1.58],[46.8,3.76,.61,1.58]]){
    pin('supplyCapacitor',[x,top,z],[x,top+h,z],r,0x293c51,0,24);
    pin('supplyCapVent',[x,top+h,z],[x,top+h+.026,z],r*.88,tin,0,24);
  }
  for(const z of [5.61,7.92]){
    pin('supplyChoke',[42.73,top,z],[42.73,top+1.1,z],.93,copper,.448,32);
    pin('supplyCore',[42.73,top,z],[42.73,top+1.16,z],.439,carbon);
  }
  smd('supplyHeatSpreader',49.76,7.45,.34,7.17,2.02,tin);
  for(let k=0;k<12;k++)smd('supplyFin',50.66,4.12+k*.604,1.46,.116,2.02,tin);
  for(const z of [4.83,6.57,8.31,10.05]){
    box('supplyFET',[49.36,top+1.15,z],[.46,1.30,1.12],carbon);
    for(const d of [-.33,0,.33])smd('supplyFETPin',49.34,z+d,.06,.108,.5,tin);
  }
  smd('supplyController',46.45,5.14,2.2,.71,.24,carbon);
  for(let k=0;k<6;k++)for(const z of [4.68,5.60])smd('supplyControllerPin',45.57+.35*k,z,.128,.21,.078,tin);
};

QXConnections.thermostat=function(parent,yc,faceX){
  const {box,pin,rigid,panel,board,tin,gold,copper,carbon,steel,ceramic}=QXConnections.kit(parent,'inletController','regulator');
  const levels=[yc-.6,yc+.6], zt=Array.from({length:6},(_,i)=>-6.5+1.4*i);
  const tabs=levels.flatMap(y=>zt.map(z=>[z,y,.105]));
  // Щитовой корпус в вырезе. Боковины доведены до опорной плоскости
  // передней рамки. Положение задней колодки относительно жгута неизменно.
  const rearX=45.15,length=faceX-rearX,xc=(faceX+rearX)/2;
  for(const z of [-7.48,1.48])box('regulatorSide',[xc,yc,z],[length,4.12,.14],carbon);
  for(const y of [yc-2.13,yc+2.13])box('temperatureControllerBody',[xc,y,-3],[length,.14,9.10],carbon);
  panel('regulatorRear',0,45.15,45.30,[-7.41,yc-2.06,8.82,4.12],tabs,carbon);
  box('regulatorFrontBoard',[53.36,yc,-3],[.16,3.96,8.42],board);
  const pcb=yc-1.65;
  box('regulatorControlBoard',[49.4,pcb-.08,-3],[7.76,.16,8.24],board);
  for(const s of [-1,1]){
    box('regulatorClip',[49.4,pcb-.235,-3+s*4.05],[7.76,.15,.72],carbon);
    for(const z of [-6.7,.7])pin('regulatorSleeve',[53.44,yc+s*1.65,z],[faceX,yc+s*1.65,z],.096,tin);
  }
  for(const [i,[z,y]] of tabs.entries()){
    const x=i<6?45.93:46.76;
    pin('regulatorHeader',[45.15,y,z],[45.42,y,z],.101,ceramic,.063);
    pin('regulatorPad',[x,pcb,z],[x,pcb+.055,z],.14,gold);
    rigid('regulatorTail','Клемма регулятора '+(i+1),'Плата терморегулятора',
      [[45.15,y,z],[x,y,z],[x,pcb+.055,z]],.055,tin,.216);
  }
  for(const z of [-5.96,-3.87])box('regulatorRelay',[48.43,pcb+1.21,z],[2.18,2.42,1.71],0x305597);
  for(const z of [-5.96,-4.66]){
    pin('regulatorCapacitor',[50.51,pcb,z],[50.51,pcb+1.77,z],.55,carbon);
    pin('regulatorCapTop',[50.51,pcb+1.77,z],[50.51,pcb+1.8,z],.462,tin);
  }
  box('regulatorPowerCore',[48.54,pcb+.92,-1.06],[2.21,1.84,2.38],0xc68439);
  box('regulatorChip',[50.80,pcb+.11,-1.14],[1.46,.22,1.83],carbon);
  for(let i=0;i<8;i++)for(const x of [49.957,51.643])box('regulatorChipPin',[x,pcb+.064,-1.91+i*.22],[.226,.128,.104],tin);
  for(const y of [yc-.51,yc+1.07]){
    box('regulatorIndicator',[53.07,y,-3.85],[.42,1.07,5.48],0x1c2c36);
    for(let j=0;j<5;j++)box('regulatorDigit',[52.81,y,-5.90+j*1.025],[.10,.82,.89],steel);
  }
  // Разъём платы дисплея. Выводы гнутся к плате управления под дисплеем.
  for(let j=0;j<16;j++){
    const z=-6.76+.492*j;
    pin('regulatorDisplayPad',[52.28,pcb,z],[52.28,pcb+.042,z],.092,gold);
    rigid('regulatorDisplayPin','Плата терморегулятора','Табло PV / SV',
      [[52.28,pcb+.042,z],[52.28,pcb+.425,z],[53.28,pcb+.425,z]],.039,tin,.161);
  }
};
QXConnections.controls=function(parent,K){
  const {yB,cYm,psx,sY,psT,fpI,rpI,cY0}=K;
  const {box,pin,wire,rigid,board,tin,gold,copper,carbon,steel,ceramic}=QXConnections.kit(parent,'inletController','control');
  // Раздельный проход провода питания, четырёхконтактный блок выключателя.
  const toggle=QXConnections.kit(parent,'generator','switch');
  const b=0x476db5,br=0x805139;
  const h=48.5,swFace=fpI-1.8;
  const sources=[
    [[38.4,yB+1.6,8.4],[38.69,yB+1.6,8.4],[38.69,-2.03,8.4],[41.32,-2.03,8.4]],
    [[38.4,yB+1.6,9.4],[38.7,yB+1.6,9.4],[38.7,-2.44,9.4],[41.32,-2.44,9.4]],
    [[psx,sY,psT[5]],[psx,-3.04,psT[5]],[41.32,-3.04,psT[5]]],
    [[psx,sY,psT[6]],[psx,-3.55,psT[6]],[41.32,-3.55,psT[6]]]
  ];
  for(let i=0;i<4;i++){
    const z=11.53+i*.257,sy=i<2?5.38:6.42,sz=i%2===0?9.95:10.85,level=sources[i][2][1];
    const shoulder=sy-2.11+i%2*.39;
    toggle.box('switchBlade',[swFace-.18,sy,sz],[.36,.27,.083],tin);
    toggle.box('switchSleeve',[swFace-.52,sy,sz],[.32,.3,.179],i===1||i===2?b:br);
    toggle.wire('switchHarness',i<2?'Выход фильтра':'Модуль питания','Сетевой выключатель',
      [...sources[i],[45.7,level,z],[h,level,z],[h,shoulder,z],[49.13+.36*(i%2)-(i>1?.36:0),shoulder,z],
       [49.13+.36*(i%2)-(i>1?.36:0),shoulder,sz],[49.13+.36*(i%2)-(i>1?.36:0),sy,sz],[swFace-.68,sy,sz]],
      .055,i===1||i===2?b:br,.23,{conductor:tin});
  }
  // Отдельные выходные контакты для розетки насоса на клеммной колодке.
  for(const [k,s] of [[5,-1],[6,1]])box('pumpDistributionTab',[psx,sY-.06,psT[k]+s*.225],[.19,.12,.11],tin);
  // Колодка и луженые обжимные наконечники проводов лицевой панели.
  const blue=0x4380b2,red=0xbe4f3a,white=0xd5d9d2;
  const pins=[
    [46.86,-1.36,10.75,49.65,'Сброс',blue],
    [47.29,-1.36,10.05,49.65,'Сброс',white],
    [47.86,-2.59,5.94,50.05,'Отключение нагрева',red],
    [48.34,-2.59,5.26,50.05,'Отключение нагрева',white],
    [50.53,-3.90,10.72,52.45,'Индикатор нагрева',0xd78a36],
    [51.19,-3.90,10.08,52.45,'Индикатор нагрева',0x41464b]
  ];
  for(const [i,[x,y,z,face,name,col]] of pins.entries()){
    const lamp=i>=4,termZ=-4.75+i*.7,zt=1.89+(i%2)*.328,
      bottom=yB+1.69,run=-5.29+(i%2)*.195,anchor=lamp?52.378:face-.236;
    const corners=[[52.4,bottom,termZ],[52.4,run,termZ],[x,run,termZ],[x,run,zt],
      [x,y,zt],[x,y,z]];
    if(lamp){
      pin('heaterIndicatorLug',[face,-4.83,z],[anchor,-4.83,z],.058,tin);
      corners.push([anchor,y,z],[anchor,-4.83,z]);
    }else{
      pin('switchLug',[face,y,z],[anchor,y,z],.11,tin);
      corners.push([anchor,y,z]);
    }
    wire('interlockHarness','Плата блокировок · '+(i+1),name,corners,.042,col,lamp?.163:.245);
  }
  // Второй двухконтактный разъём у края платы блокировок — ограничитель температуры.
  box('limiterHeader',[47.51,yB+1.006,-1.02],[1.05,.492,1.04],0x316b55);
  for(const s of [-1,1]){
    const z=-1.51+s*.29,x=47.55+s*.124,zt=-1.02+s*.21;
    pin('limiterLug',[38.6,-1.92,z],[38.87,-1.92,z],.086,gold);
    pin('limiterPad',[x,yB+1.252,zt],[x,yB+1.34,zt],.101,gold);
    wire('limiterHarness','Ограничитель температуры','Плата блокировок',
      [[38.87,-1.92,z],[40.12,-1.92,z],[43.08,-2.37,z],[44.21,-2.37,z],
        [44.21,-4.86,z],[x,-4.86,zt],[x,yB+1.34,zt]],.04,s<0?blue:red,.26);
  }
};
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/internals/cabinet.js");
