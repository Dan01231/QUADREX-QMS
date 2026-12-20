/* Окружение — отдельный проход WebGL с той же камерой. Размеры, выбор деталей,
   разрез и физическая модель работают только с assemblyGroup. Единица = 10 мм.
   Поверхности пола и стенда рисуются локально. Растровых видов помещения нет. */
window.QXHangar = function createHangar(THREE, lightMode, profile) {
  const steps=qxHangarSteps(THREE,lightMode,profile);
  let item;
  do{item=steps.next();}while(!item.done);
  return item.value;
};
function* qxHangarSteps(THREE,lightMode,profile={}) {
  const tier=profile.detail ?? (lightMode?0:1);
  const world=new THREE.Scene(),room=new THREE.Group(),deck=new THREE.Group();
  const view = new THREE.PerspectiveCamera(), tau = Math.PI * 2;
  world.name="QUADREX • испытательный зал";room.name="Цех";
  deck.name = "Стенд";
  world.add(room,deck);
  let seed = 73291;
  const rnd = () => (seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296;
  const colors = new Map();
  function color(hex) {
    if (!colors.has(hex)) colors.set(hex,new THREE.Color(hex));
    return colors.get(hex);
  }
  function surface(size,draw,w=size) {
    const canvas = document.createElement('canvas');
    canvas.width=w; canvas.height=size;
    const g = canvas.getContext('2d');
    draw(g,w,size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = profile.anisotropy||(lightMode?1:4);
    return tex;
  }
  function plane(parent,w,h,x,y,z,map,rotation=0,flat=false,options={}) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map,...options}));
    if (flat) m.rotation.x = -Math.PI/2;
    else m.rotation.y = rotation;
    m.position.set(x,y,z);
    parent.add(m);
    return m;
  }
  // Мягкие пятна и матовое зерно рисуем без возврата целой текстуры с GPU.
  const brushes=new Map();
  function wash(g,x,y,r,ink) {
    let stamp=brushes.get(ink);
    if(!stamp){
      stamp=document.createElement('canvas');
      stamp.width=stamp.height=128;
      const s=stamp.getContext('2d'),p=s.createRadialGradient(64,64,0,64,64,64);
      p.addColorStop(0,ink);p.addColorStop(1,'rgba(0,0,0,0)');
      s.fillStyle=p;s.fillRect(0,0,128,128);brushes.set(ink,stamp);
    }
    g.drawImage(stamp,x-r,y-r,2*r,2*r);
  }
  let grainTile;
  function grain(g,n,amount) {
    if(!grainTile){
      grainTile=document.createElement('canvas');
      grainTile.width=grainTile.height=256;
      const c=grainTile.getContext('2d'),im=c.createImageData(256,256),v=im.data;
      let seed=247113;
      const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      for(let i=0;i<v.length;i+=4){
        const y=(random()+random())*127.5;
        v[i]=v[i+1]=v[i+2]=y;v[i+3]=255;
      }
      c.putImageData(im,0,0);
    }
    g.save();g.setTransform(1,0,0,1,0,0);
    g.globalAlpha=amount/136;
    g.globalCompositeOperation='overlay';
    g.fillStyle=g.createPattern(grainTile,'repeat');
    g.fillRect(0,0,g.canvas.width,g.canvas.height);
    g.restore();
  }
  function stroke(g,x,y,x2,y2,style,width) {
    g.beginPath();g.lineWidth=width;g.strokeStyle=style;g.moveTo(x,y);g.lineTo(x2,y2);g.stroke();
  }


  // Окрашенная и оцинкованная сталь. Локальная карта неоднородности наносится
  // на каждую грань профиля. Шаг рисунка задан в координатах цеха.
  const metal=surface(256,(g,n)=>{
    g.fillStyle='#f4f6f8';g.fillRect(0,0,n,n);
    for(let i=0;i<46;i++){
      const x=rnd()*n,y=rnd()*n;
      wash(g,x,y,6+rnd()*48,'#3429180b');
      if(i%2)stroke(g,x,y,x+1,y+rnd()*58,'#2d303114',rnd()*1.2+.3);
    }
    for(let i=0;i<660;i++){
      const x=rnd()*n,y=rnd()*n;
      stroke(g,x,y,x+rnd()*21,y+1,i%2?'#363f460f':'#ffffff22',.45);
    }
    grain(g,n,16);
  });
  metal.wrapS=metal.wrapT=THREE.RepeatWrapping;
  const panels=[];
  yield 70;
  function panelMap(w,h,draw) {
    const scale=lightMode ? .5 : 1;
    return surface(h*scale,(g)=>{g.scale(scale,scale);draw(g,w,h);},w*scale);
  }
  const wallTex=panelMap(2048,1024,(g,w,h)=>{
    g.fillStyle='#4b5b66';g.fillRect(0,0,w,h);
    const c=g.createLinearGradient(0,0,0,h);
    for(const [k,col] of [[0,'#111d29c8'],[.3,'#84929a18'],[.57,'#132532a0'],[.77,'#34404a55'],[1,'#0d1823c7']])c.addColorStop(k,col);
    g.fillStyle=c;g.fillRect(0,0,w,h);
    for(let i=0;i<420;i++)wash(g,rnd()*w,rnd()*h,rnd()*64+4,i%2?'#09132213':'#acb9b710');
    for(let x=0;x<w;x+=24){
      stroke(g,x,0,x,h,'#18273850',3);
      stroke(g,x+2,0,x+2,h,'#8f9ba64f',2);
      for(let y=8;y<h;y+=155)g.fillStyle='#14232b',g.fillRect(x+6,y,2,2);
    }
    for(let y=0;y<h;y+=155){
      stroke(g,0,y,w,y,'#101d2a70',4);
      stroke(g,0,y+2,w,y+2,'#bac2c352',1.6);
    }
    for (let i=0;i<1120;i++){
      const x=rnd()*w,y=Math.floor(rnd()*7)*155;
      stroke(g,x,y,x+.5,y+rnd()*90,'#20201c19',.7+rnd()*3);
    }
  });
  const roofTex=panelMap(2048,2048,(g,w,h)=>{
    g.fillStyle='#46535a';g.fillRect(0,0,w,h);
    for(let i=0;i<600;i++)wash(g,rnd()*w,rnd()*h,36+rnd()*106,i%2?'#bec8bd0d':'#0718271c');
    for(let x=0;x<w;x+=23){
      g.fillStyle='#1d293352';g.fillRect(x,0,6,h);
      stroke(g,x+6,0,x+6,h,'#92a4afab',1.7);
      for(let y=99;y<h;y+=240)g.fillStyle='#141c26',g.fillRect(x+10,y,4,3);
    }
    for(let i=-4;i<=4;i++){
      const y=1024+i*239;
      g.fillStyle='#1123304f';g.fillRect(0,y-8,w,22);
      stroke(g,0,y-8,w,y-8,'#22303fda',4);
      for(const x of [380,1024,1668]){
        g.save();g.translate(x,y+24);g.scale(1,.55);
        wash(g,0,0,186,'#ffe3a974');g.restore();
      }
    }
    for(let i=0;i<4;i++){
      g.save();g.translate(1024,1024);g.rotate(i*Math.PI/2);g.translate(-1024,-1024);
      const v=g.createLinearGradient(0,0,0,330);v.addColorStop(0,'#070c17dc');v.addColorStop(1,'#08132300');
      g.fillStyle=v;g.fillRect(0,0,w,330);g.restore();
    }
    grain(g,w*(lightMode ? .5 : 1),13);
  });
  yield 71;
  const louverTex=surface(128,(g,n)=>{
    g.fillStyle='#2c3840';g.fillRect(0,0,n,n);
    for(let y=2;y<127;y+=9){
      stroke(g,4,y,124,y,'#758591',1.5);
      stroke(g,5,y+3,123,y+3,'#111922',4);
      stroke(g,5,y+6,123,y+6,'#34424f',2);
    }
    for(const x of [6,64,122])stroke(g,x,0,x,128,'#1b2b34',2);
    grain(g,n,12);
  });
  // Показания на приборах мастерской — статические примеры разметки постов.
  const instruments=panelMap(768,384,(g,w,h)=>{
    const tint=g.createLinearGradient(0,0,50,h);
    tint.addColorStop(0,'#163744');tint.addColorStop(1,'#081219');
    g.fillStyle=tint;g.fillRect(0,0,w,h);
    g.fillStyle='#294453';g.fillRect(0,0,w,49);
    const label=(s,x,y,n,c='#bdced5')=>{g.font='600 '+n+'px Arial';g.fillStyle=c;g.fillText(s,x,y);};
    label('QX   /   SPECTRUM',22,34,24,'#dceefa');
    label('MASS SCAN',357,31,18);label('DEMO',666,32,20,'#99f4d2');
    const chart=(x,y,a,h,u,v)=>{
      g.fillStyle='#08151a';g.fillRect(x,y,a,h);
      for(let i=0;i<=10;i++)stroke(g,x+i*a/10,y,x+i*a/10,y+h,'#264857',1.75);
      for(let i=0;i<=4;i++)stroke(g,x,y+i*h/4,x+a,y+i*h/4,'#264857',1.75);
      label(u,x+14,y+22,15,'#95b8c2');label(v,x+a-46,y+h-11,16,'#95b8c2');
    };
    chart(18,66,526,151,'I','m/z');
    const peaks=[[12,41],[14,16],[15,24],[16,61],[17,46],[18,103],[20,9],[22,7],[28,124],[29,19],[32,72],[40,38],[44,59]];
    for(const [x,amp] of peaks){
      const u=19+x*10;
      stroke(g,u,215,u,215-amp,'#68f5d5',5);
      if(amp>68||x===44)label(String(x),u-9,207-amp,16,'#b4f5e9');
    }
    chart(18,235,526,102,'RF','t');
    for(let j=0;j<2;j++){
      g.beginPath();g.strokeStyle=j?'#edf8ff':'#ffb859';g.lineWidth=3;
      for(let i=0;i<499;i++)g.lineTo(i+36,285+(j?-1:1)*32*Math.sin(i*.064));
      g.stroke();
    }
    for(const [i,[a,v]] of [['INLET','A'],['SOURCE','EI'],['RF','1.2 MHz'],['FILTER','300 mm']].entries()){
      const y=77+i*68;
      label(a,570,y+11,16);label(v,570,y+42,23,i===0?'#93dece':'#e5eef4');
      stroke(g,570,y+53,744,y+53,'#475e69',1);
    }
    label('Q U A D R E X    /    Q M S',22,367,16,'#789dab');
    g.fillStyle='#57cfa9';g.fillRect(577,352,150,8);
  });
  const meterTex=panelMap(384,144,(g,w,h)=>{
    const p=g.createLinearGradient(0,0,0,h);
    p.addColorStop(0,'#1a3130');p.addColorStop(1,'#081419');
    g.fillStyle=p;g.fillRect(0,0,w,h);
    g.fillStyle='#658695';g.font='600 24px Arial';g.fillText('OUTPUT    /    CH 1',22,31);
    g.font='bold 80px Consolas, monospace';g.fillStyle='#9df1d4';g.fillText('24.00',18,111);
    g.font='bold 43px Arial';g.fillStyle='#faba64';g.fillText('V',300,103);
    for(let i=0;i<27;i++){g.fillStyle=i>22?'#315966':'#78c4b2';g.fillRect(22+i*12,126,9,6);}
  });
  const dialFace=panelMap(256,256,(g,n)=>{
    const g0=g.createRadialGradient(96,77,18,128,128,128);
    g0.addColorStop(0,'#f0eee3');g0.addColorStop(.73,'#d0d3d3');g0.addColorStop(1,'#7f8583');
    g.fillStyle=g0;g.fillRect(0,0,n,n);
    g.translate(128,128);
    for(let k=0;k<=50;k++){
      const a=Math.PI*(.75+k*.03),x=Math.cos(a),y=Math.sin(a),s=k%5?95:86;
      stroke(g,x*104,y*104,x*s,y*s,k>43?'#bf443a':'#1d3036',k%5?1.6:3.8);
      if(k%10===0){g.textAlign='center';g.font='bold 17px Arial';g.fillStyle='#1d3036';g.fillText(String(k/5),x*69,y*69+6);}
    }
    g.font='bold 14px Arial';g.fillText('bar',0,42);
    g.fillStyle='#304754';g.font='11px Arial';g.fillText('G 1/4',0,58);
    g.fillStyle='#24373d';g.beginPath();g.arc(0,0,11,0,tau);g.fill();
    stroke(g,-90,6,5,-90,'#ffffef5e',23);
  });
  // Подложка повторно используется для примыкания оборудования к столешнице.
  const padTex=surface(128,(g,w,h)=>{
    g.translate(w/2,h/2);g.scale(1.09,.83);
    wash(g,0,0,62,'#02070bad');wash(g,0,0,44,'#000309ae');
  });
  const pegboard=surface(192,(g,w,h)=>{
    const p=g.createLinearGradient(0,0,0,h);
    p.addColorStop(0,'#978e75');p.addColorStop(.47,'#62665b');p.addColorStop(1,'#26353d');
    g.fillStyle=p;g.fillRect(0,0,w,h);
    for(let y=6;y<h;y+=10)for(let x=6;x<w;x+=10){
      g.fillStyle='#9fa899';g.fillRect(x,y+1.5,3,3);
      g.fillStyle='#222b2b';g.fillRect(x,y,3,3);
    }
  },576);
  const porthole=surface(128,(g,w,h)=>{
    const l=g.createLinearGradient(0,0,32,h);
    l.addColorStop(0,'#162a37');l.addColorStop(.45,'#497181');l.addColorStop(1,'#1a2e3c');
    g.fillStyle=l;g.fillRect(0,0,w,h);
    g.fillStyle='#182736';g.fillRect(11,102,234,16);g.fillRect(27,40,4,67);g.fillRect(218,40,4,67);
    for(let j=0;j<5;j++){
      const t=j*38+43;g.fillStyle='#749b9f';g.fillRect(t,55,24,39);
      g.fillStyle='#31495a';g.fillRect(t-3,36,30,19);
    }
    stroke(g,24,14,232,14,'#c1efef',5);
    for(let x of [52,67,80])stroke(g,x+61,0,x,h,'#f5ffff30',x===52?15:6);
  },256);
  const placardTex=surface(128,(g,w,h)=>{
    g.fillStyle='#d6d7ca';g.fillRect(0,0,w,h);
    g.fillStyle='#c48b32';g.fillRect(0,0,256,35);
    g.fillStyle='#263238';g.font='bold 22px Arial';g.fillText('QUADREX / QMS',15,25);
    g.fillStyle='#31424c';
    for(let i=0;i<6;i++)g.fillRect(15,51+i*10,56+rnd()*47,4);
    for(let i=0;i<26;i++)g.fillRect(134+i*4,52,1+rnd()*2.2,43);
    g.fillRect(135,101,96,6);
  },256);
  const hatchTex=panelMap(512,128,(g,w,h)=>{
    g.fillStyle='#232f39';g.fillRect(0,0,w,h);
    for(let i=0;i<w;i+=32){
      stroke(g,i+1,4,i+1,h-4,'#8599a4',2);
      for(let j=8;j<32;j+=5)stroke(g,i+j,13,i+j,h-13,'#0d151c',3.2);
    }
    for(const j of [1,10,64,117,127])stroke(g,0,j,w,j,j===1||j===127?'#131c25':'#5e6c76',2.6);
    for(let i=5;i<512;i+=16)for(const y of [6,122]){
      g.fillStyle='#74828a';g.fillRect(i,y-1.5,3,3);
    }
  });

  // Объединяем стальные профили, столы, колонны и оконные переплёты
  // в один буфер с цветом вершин, не создавая вызов отрисовки на каждый болт.
  // Свет на статической геометрии. При перемещении наблюдателя меняется
  // видимая сторона кромки, отражение окон и блики на покрытии стенда.
  // Крупный рисунок и микрорельеф имеют разный масштаб и свои mip-уровни.
  const nightAmount={value:0};
  let finishTile=null;
  function fineFinish(){
    if(finishTile)return finishTile;
    finishTile=surface(tier>1?512:256,(g,n)=>{
      const img=g.createImageData(n,n),d=img.data;
      let a=0x158148;
      const r=()=>((a=Math.imul(a,1103515245)+12345>>>0)>>>8)/16777216;
      for(let y=0;y<n;y++){
        let brushed=r();
        for(let x=0;x<n;x++){
          const i=(x+n*y)*4;
          brushed=.921*brushed+.079*r();
          d[i]=255*(.5*r()+.5*r());
          d[i+1]=255*(brushed*.83+.17*r());
          d[i+2]=255*r();d[i+3]=255;
        }
      }
      g.putImageData(img,0,0);
    });
    finishTile.wrapS=finishTile.wrapT=THREE.RepeatWrapping;
    finishTile.anisotropy=Math.min(4,profile.anisotropy||1);
    return finishTile;
  }
  function coated(material,type){
    if(!tier)return material;
    const shell=type==='metal',floorOrDeck=type==='deck'||type==='floor';
    // Базовый материал Three сохраняет туман, отсечение, глубину и прозрачность.
    material.customProgramCacheKey=()=>'qx-room-'+type+'-'+tier;
    material.extensions={derivatives:true};
    const declarations=`
      varying vec3 qxEye;
      varying vec3 qxN;
      varying vec3 qxPoint;
    `+(shell?'varying vec4 qxEdge;\n':'');
    material.onBeforeCompile=shader=>{
      shader.uniforms.qxNight=nightAmount;
      if(floorOrDeck)shader.uniforms.qxNoise={value:fineFinish()};
      shader.vertexShader=declarations+(shell?'attribute vec4 qxTrim;\n':'')+
        shader.vertexShader.replace('#include <project_vertex>',`
          #include <project_vertex>
          qxEye=-mvPosition.xyz;
          qxN=normalMatrix*normal;
          qxPoint=position;
        `+(shell?'qxEdge=qxTrim;':''));
      let finish='';
      if(shell)finish=`
        if(qxEdge.w>=0.0) {
          float edge=0.;
          float bevel=0.;
          if(qxEdge.z>0.) {
            vec2 rest=max(qxEdge.zw-abs(qxEdge.xy),vec2(0.));
            float d=min(rest.x,rest.y);
            float w=max(.02,fwidth(d));
            float rad=min(.38,min(qxEdge.z,qxEdge.w)*.4);
            edge=(1.-smoothstep(0.,rad+w*.82,d))*min(1.,rad*3./w);
            bevel=sign(rest.x<rest.y?qxEdge.x:-qxEdge.y);
          }
          // У окрашенного металла тонкая светлая фаска и тёмный обратный край.
          float light=max(0.,dot(N,normalize(vec3(-.32,.74,-.61))));
          float glint=pow(max(0.,dot(R,normalize(vec3(-.6,.66,-.46)))),21.);
          float roof=smoothstep(.46,.92,R.y);
          float steel=smoothstep(.08,.28,L);
          vec3 cool=vec3(.75,.88,1.);
          float slope=1.-smoothstep(-.9,.33,N.y);
          vec3 sheen=cool*(.035*light+.045*roof+.168*glint+.115*rim)*(.17+.83*steel);
          float seam=edge*(.23+bevel*.67+.35*N.y);
          C=C*(1.-.075*slope)+sheen*mix(1.,.67,qxNight);
          C+=seam*(C*.27+cool*.093);
          // Подсветка локальных рабочих мест, независимая от солнечного света.
          float distanceToWall=480.-max(abs(qxPoint.x),abs(qxPoint.z));
          float along=abs(abs(qxPoint.x)+abs(qxPoint.z)+distanceToWall-715.);
          vec3 delta=vec3(max(0.,along-55.),qxPoint.y-25.,distanceToWall-59.);
          float lamp=max(0.,1.-length(delta)/88.);
          C+=vec3(1.,.68,.34)*lamp*lamp*(.042+max(0.,N.y)*.147)*mix(.68,1.35,qxNight);
        }
      `;
      if(floorOrDeck)finish=`
        const bool isDeck=@deck@;
        vec2 p=vUv-.5;
        float r=length(p);
        vec3 grain=texture2D(qxNoise,p*(isDeck?17.:52.)).rgb-.5;
        vec3 brush=texture2D(qxNoise,p*(isDeck?vec2(3.,10.):vec2(21.,21.))).rgb-.5;
        vec3 A=normalize(vec3(.58,.63,-.56));
        vec3 B=normalize(vec3(-.89,.33,.35));
        float hotspot=pow(max(0.,dot(R,A)),isDeck?25.:11.);
        float side=pow(max(0.,dot(R,B)),15.);
        vec3 spec=mix(vec3(.75,.88,1.),vec3(.55,.77,1.),qxNight);
        float light=isDeck?.085:.102;
        float metal=isDeck?smoothstep(.449,.46,r):0.;
        float brushed=isDeck?(grain.r*.024+brush.g*.16):(grain.r*.047+brush.g*.033);
        float finish=smoothstep(.055,.26,L);
        // Отражение в координатах площадки. Луч встречает стену на её
        // фактической плоскости. Туман и шероховатость смягчают границы.
        vec2 origin=vec2(p.x,-p.y)*(isDeck?146.:960.);
        vec2 dir=R.xz;
        vec2 wall=(sign(dir)*480.-origin)/(sign(dir)*max(abs(dir),vec2(.0001))+vec2(.00001));
        float t=max(0.,min(wall.x,wall.y));
        vec2 hit=origin+t*dir;
        float y=t*R.y-(isDeck?9.:76.);
        float u=wall.x<wall.y?hit.y:hit.x;
        float pane=smoothstep(0.,65.,y)*(1.-smoothstep(96.,188.,y));
        float postDistance=abs(fract(u/112.)-.5);
        pane*=1.-.56*smoothstep(.31,.51,postDistance);
        if(wall.x>=wall.y)pane*=smoothstep(74.,142.,abs(u));
        float reflection=(.02+.065*rim+.098*pane+.032*side)*mix(1.,.46,qxNight);
        float shine=(hotspot+side*.33)*(light+metal*.18);
        vec3 gold=vec3(.86,.56,.28);
        float underlamp=pow(max(0.,dot(R,normalize(vec3(.16,.46,.87)))),28.);
        C+=finish*(vec3(brushed)+spec*(reflection+shine)+gold*underlamp*(.053+qxNight*.065));
        if(isDeck){
          float rimPolish=smoothstep(.453,.475,r);
          C+=rimPolish*finish*(.045+brush.g*.043)*spec;
        }
      `.replace('@deck@',type==='deck'?'true':'false');
      if(type==='trim')finish=`
        float nearRoof=smoothstep(.17,.7,R.y);
        C+=vec3(.72,.82,.92)*(.032+rim*.117+nearRoof*.083+
          .107*pow(max(0.,dot(R,normalize(vec3(-.71,.52,.41)))),15.));
      `;
      shader.fragmentShader=declarations+'uniform float qxNight;\n'+
        (floorOrDeck?'uniform sampler2D qxNoise;\n':'')+
        shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec3 N=normalize(qxN);
          if(!gl_FrontFacing)N=-N;
          vec3 V=normalize(qxEye);
          float rim=pow(1.-abs(clamp(dot(N,V),-1.,1.)),3.);
          vec3 R=inverseTransformDirection(reflect(-V,N),viewMatrix);
          N=inverseTransformDirection(N,viewMatrix);
          vec3 C=diffuseColor.rgb;
          float L=dot(C,vec3(.213,.715,.072));
        `+finish+'diffuseColor.rgb=max(C,vec3(0.));\n');
    };
    return material;
  }

  // Стены, мост и станки далеко от камеры. Проверяем отдельные пролёты в
  // локальных координатах зала — сфера всей стены пересекала почти любой кадр.
  const paints=[],clusters=[],frustum=new THREE.Frustum(),clipFromRoom=new THREE.Matrix4();
  function cull(camera){
    camera.updateMatrixWorld();
    room.updateWorldMatrix(true,false);
    clipFromRoom.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(room.matrixWorld);
    frustum.setFromProjectionMatrix(clipFromRoom);
    for(const mesh of clusters)mesh.visible=frustum.intersectsBox(mesh.geometry.boundingBox);
  }
  function batch(parent,wall=false) {
    const vertices=[],shades=[],night=[],uvs=[],normals=[],trim=[],faces=[];
    const finishCoat=coated(new THREE.MeshBasicMaterial({vertexColors:true,map:metal}),'metal');
    const v=new THREE.Vector3(),mat=new THREE.Matrix4(),quat=new THREE.Quaternion(),pos=new THREE.Vector3(),scale=new THREE.Vector3();
    const up=new THREE.Vector3(0,1,0),dir=new THREE.Vector3(),normal=new THREE.Vector3();
    const cube=new THREE.BoxGeometry(1,1,1);
    const bar=new THREE.CylinderGeometry(.5,.5,1,[8,12,16,20][tier]);
    const fast=new THREE.CylinderGeometry(.5,.5,1,tier>=2?10:7);
    const hex=new THREE.CylinderGeometry(.5,.5,1,6);
    let yaw=0,dx=0,dz=0;
    function orient(a,x=0,z=0){yaw=a;dx=x;dz=z;}
    function append(shape,c,lit=0) {
      const idx=shape.index.array, p=shape.attributes.position, n=shape.attributes.normal, col=color(c);
      const co=Math.cos(yaw),si=Math.sin(yaw);
      // Группа имеет общий материал и индекс. Вычисляем освещение один раз
      // на вершину, включая границы UV и нормалей. Делим стены по фрустуму.
      if(wall&&vertices.length>99000)flush();
      const start=vertices.length/3;
      for(let i=0;i<idx.length;i++)faces.push(start+idx[i]);
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i).applyMatrix4(mat);
        const x=dx+v.x*co+v.z*si,z=dz+v.z*co-v.x*si,y=v.y;
        vertices.push(x,y,z);
        normal.fromBufferAttribute(n,i);
        if(tier){
          if(lit)trim.push(0,0,0,-1);
          else if(shape!==cube)trim.push(0,0,0,0);
          else{
            const a=Math.abs(normal.x)>.5,b=Math.abs(normal.y)>.5;
            const w=a?scale.z:scale.x,h=b?scale.z:scale.y;
            trim.push(w*(a?p.getZ(i):p.getX(i)),h*(b?p.getZ(i):p.getY(i)),w*.5,h*.5);
          }
        }
        normal.applyQuaternion(quat);
        const ny=normal.y,nz=normal.z*co-normal.x*si,nx=normal.x*co+normal.z*si;
        if(tier)normals.push(nx,ny,nz);
        const lum=lit ? 1 : (.73+ny*.23+nx*.13+nz*.09) *
          (wall ? (.78+.16*Math.cos((x+z)*.026)+.16*Math.sin(x*.012-z*.009)+.08*Math.sin((y+80)*.04)) : .96);
        const occ=wall&&!lit ? .56 + .44*Math.min(1, Math.max(0,(y+76)/53)) : 1;
        const glow=wall&&!lit ? Math.max(0,.97-Math.abs(y-8)*.017)*Math.pow(Math.abs(Math.cos((x+z+480)*.028)),4)*.22 : 0;
        // Свет по рёбрам профилей и мягкий отражённый свет от окон.
        const rim=lit||!wall?0:Math.max(0,1-Math.abs(y-69)/131)*Math.max(0,(Math.max(Math.abs(x),Math.abs(z))-360)/108)*.115;
        const fill=wall&&y>290&&!lit ? .043 : 0;
        const r=col.r*lum*occ+glow+rim*.73+fill,g=col.g*lum*occ+glow*.77+rim*.91+fill,b=col.b*lum*occ+glow*.45+rim+fill;
        if(lit)uvs.push(.3,.6);
        else if(Math.abs(ny)>.65)uvs.push(x/49,z/49);
        else uvs.push((Math.abs(nx)>Math.abs(nz)?z:x)/49,y/49);
        shades.push(r,g,b);
        if(lit===2) night.push(r*.27,g*.43,b*.57);
        else if(lit===1) night.push(r,g,b);
        else night.push(r*.46,g*.62,b*.77);
      }
    }
    function box(x,y,z,w,h,d,c,lit=0,angle=0) {
      pos.set(x,y,z);scale.set(w,h,d);quat.setFromAxisAngle(up,angle);mat.compose(pos,quat,scale);
      append(cube,c,lit);
    }
    function beam(x,y,z,a,b,d,width,c,round=false,lit=0) {
      dir.set(a-x,b-y,d-z);const len=dir.length();
      pos.set((a+x)/2,(b+y)/2,(d+z)/2);scale.set(width,len,width);
      quat.setFromUnitVectors(up,dir.normalize());mat.compose(pos,quat,scale);
      append(round==='hex'?hex:round?(width<3?fast:bar):cube,c,lit);
    }
    function local(shape,paint,lit=0){
      mat.identity();quat.identity();append(shape,paint,lit);
      shape.dispose();
    }
    function hose(points,width,paint,closed=false){
      const pts=points.map(v=>new THREE.Vector3(...v));
      const curve=new THREE.CatmullRomCurve3(pts,closed,'centripetal');
      local(new THREE.TubeGeometry(curve,Math.max(points.length-1,Math.round((points.length-1)*[1,2,3,4][tier])),width*.5,[5,6,8,10][tier],closed),paint);
    }
    function loop(x,y,z,r,t,c,orient='z'){
      const tube=new THREE.TorusGeometry(r,t,tier>=2?7:5,tier===3?40:tier===2?30:20);
      if(orient==='y')tube.rotateX(Math.PI/2);
      if(orient==='x')tube.rotateY(Math.PI/2);
      tube.translate(x,y,z);
      local(tube,c);
    }
    function flush(){
      if(!faces.length)return;
      const geo=new THREE.BufferGeometry();
      geo.setIndex(faces);
      if(tier){
        geo.setAttribute('qxTrim',new THREE.Float32BufferAttribute(trim,4));
        const data=new Int8Array(normals.length);
        for(let j=0;j<data.length;j++)data[j]=Math.round(normals[j]*127);
        geo.setAttribute('normal',new THREE.BufferAttribute(data,3,true));
      }
      geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
      const day=new THREE.Float32BufferAttribute(shades,3), dark=new THREE.Float32BufferAttribute(night,3);
      geo.setAttribute('color',day);
      paints.push(on=>{geo.setAttribute('color',on?dark:day);});
      const mesh=new THREE.Mesh(geo,finishCoat);
      if(wall){
        geo.computeBoundingBox();
        mesh.frustumCulled=false;
        mesh.matrixAutoUpdate=false;
        clusters.push(mesh);
      }
      mesh.name=wall?'Фермы и оборудование':'Крепёж стенда';
      parent.add(mesh);
      vertices.length=uvs.length=shades.length=night.length=normals.length=trim.length=faces.length=0;
    }
    function finish(){
      flush();
      for(const g of [cube,bar,fast,hex])g.dispose();
    }
    return {box,beam,orient,flush,finish,hose,loop,local};
  }

  yield 72;
  const S=profile.room||(lightMode?1024:2048);
  const floorTex=surface(S,(g,n)=>{
    g.scale(n/1024,n/1024);
    g.fillStyle='#3b464e';g.fillRect(0,0,1024,1024);
    for(let i=0;i<1200;i++)wash(g,rnd()*1024,rnd()*1024,rnd()*65+2,rnd()>.5?'#a7b7c20e':'#10131616');
    for(let i=0;i<1024;i+=64)for(const offset of [0,1.7]){
      const ink=offset?'#cdd5d932':'#131920a0';
      stroke(g,i+offset,0,i+offset,1024,ink,1.5);stroke(g,0,i+offset,1024,i+offset,ink,1.5);
    }
    for(const k of [142,882]){
      stroke(g,k,120,k,904,'#c39958',3);stroke(g,120,k,904,k,'#c39958',3);
      for(let i=0;i<24;i++)stroke(g,k+8,150+i*30,k+8,164+i*30,'#e3dccd88',2);
    }
    // Полосы света через цеховые окна. Рисунок закреплён в мировых координатах.
    g.save();g.transform(1,-.28,.65,1,-70,120);
    for(let i=0;i<7;i++)for(let j=0;j<4;j++){
      const x=i*125,y=j*180;
      // Полутень проёмов и узкие тени импостов на бетонной плите.
      for(let d=0;d<=9;d+=3){
        g.fillStyle=d?'#dceefe06':'#dbeffe09';
        g.fillRect(x-d,y-d,113+2*d,168+2*d);
      }
      for(let k=1;k<4;k++){
        stroke(g,x+k*28.25,y+1,x+k*28.25,y+167,'#1a243114',1.55);
        stroke(g,x+1,y+k*42,x+112,y+k*42,'#1a24310c',1.35);
      }
    }
    g.restore();
    wash(g,506,502,310,'#050d19ed');
    for(const i of [0,1,2,3]){
      g.save();g.translate(512,512);g.rotate(i*Math.PI/2);g.translate(-512,-512);
      const gradient=g.createLinearGradient(0,0,0,130);
      gradient.addColorStop(0,'#080d13');gradient.addColorStop(1,'#080d1300');
      g.fillStyle=gradient;g.fillRect(0,0,1024,130);g.restore();
    }
    for(let k=0;k<4;k++) {
      g.save();g.translate(512,512);g.rotate(k*Math.PI/2);g.translate(-512,-512);
      for(const x of [114,220,336,688,810,914]){
        g.save();g.translate(x,62);g.scale(1,.52);wash(g,0,0,75,'#070c16cb');g.restore();
        wash(g,x,107,64,'#fbd5993e');
      }
      g.restore();
    }

    // Периферийный водосбор, швы заливки и следы эксплуатации плит.
    for(let i=0;i<80;i++){
      let x=64*Math.floor(rnd()*16),y=rnd()*1024;
      for(let j=0;j<8;j++){
        const nx=x+(rnd()-.47)*7,ny=y+rnd()*5;
        stroke(g,x,y,nx,ny,'#070c1845',.86);stroke(g,x+1,y,nx+1,ny,'#c5caba1e',.7);
        x=nx;y=ny;
      }
    }
    for(let k=0;k<4;k++){
      g.save();g.translate(512,512);g.rotate(k*Math.PI/2);g.translate(-512,-512);
      // Полосы вдоль периметра. Контактная тень соответствует расположению
      // шкафов и рамок на каждой из четырёх стен.
      for(const x of [177,294,412,532,650,766,890]){
        g.save();g.translate(x,66);g.scale(1,.3);
        wash(g,0,0,90,'#0c131eb8');g.restore();
      }
      for(const x of [234,654]){
        g.fillStyle='#1c232b';g.fillRect(x,127,130,10);
        stroke(g,x,126,x+130,126,'#7c8994',1.25);
        stroke(g,x,137,x+130,137,'#485863',1.3);
        for(let j=x;j<x+130;j+=3)stroke(g,j,128,j,136,'#697781',1);
      }
      for(let x=192;x<834;x+=64){
        for(let j=0;j<2;j++){
          const y=178+3*j;
          stroke(g,x+2,y,x+13,y,j?'#282e32':'#a9a594',.95);
        }
      }
      if(k%2===0){
        for(let s of [-1,1])for(let j=0;j<3;j++){
          const x=512+s*(41+j*3);
          g.setLineDash([3,2]);stroke(g,x,50,x+14,260,'#12171b38',1.9);g.setLineDash([]);
        }
        for(const x of [408,604])for(let j=0;j<20;j++){
          stroke(g,x+1,68+3*j,x+7,67+3*j,'#ba8b44ab',1.4);
        }
      }
      g.restore();
    }
    for(let x=128;x<=896;x+=128)for(let y=128;y<=896;y+=128){
      for(const u of [-3.2,3.2])for(const v of [-3.2,3.2]){
        g.fillStyle='#1d242a';g.fillRect(x+u,y+v,1.35,1.35);
        g.fillStyle='#98a6ac';g.fillRect(x+u+.28,y+v+1.35,1.15,.55);
      }
    }
    for(let i=0;i<8200;i++){
      const x=rnd()*1024,y=rnd()*1024;
      stroke(g,x,y,x+rnd()*3,y+rnd()*2,i%2?'#bfc7c81e':'#0c11151c',.5+rnd()*.7);
    }

    grain(g,n,17);
  });
  const floor=plane(room,960,960,0,-76,0,floorTex,0,true);
  coated(floor.material,"floor");
  const steel=0x445560, edge=0x81929b, iron=0x24323a, deep=0x111c26, copper=0xce8843;
  yield 74;
  const {box,beam,orient,flush,finish,hose,loop,local}=batch(room,true);
  const signs=[], lights=[];
  // Одно непрерывное матовое остекление за переплётами. Крайние створки
  // видят разные участки соседнего корпуса, отражения не повторяются в каждом окне.
  const paneCount=tier>=2?8:tier===1?4:2;
  const paneWidth=Math.min(profile.room===1024?1024:tier===3?4096:2048,
    paneCount*[192,256,256,512][tier]);
  const paneTex=surface(paneWidth/paneCount,(g,w,h)=>{
    const p=g.createLinearGradient(0,0,0,h);
    p.addColorStop(0,'#eaf4f8');p.addColorStop(.4,'#c1d9e4');p.addColorStop(.7,'#aecbd9');p.addColorStop(1,'#7d97a8');
    g.fillStyle=p;g.fillRect(0,0,w,h);
    for(let j=0;j<64*paneCount;j++){
      wash(g,rnd()*w,rnd()*h*.58,h*(.03+rnd()*.38),'#f7feff21');
    }
    wash(g,w*.36,h*.19,h*.94,'#fff8d5d0');
    for(let layer=0;layer<2;layer++){
      let x=-.22*h;
      while(x<w){
        const length=h*(.22+rnd()*.6),y=h*(.44+layer*.18+rnd()*.21);
        g.fillStyle=layer?'#46647459':'#839da868';
        g.fillRect(x,y,length,h);
        for(let j=0;j<4;j++){
          const X=x+length*(.08+.74*rnd()),height=(.06+.08*rnd())*h;
          g.fillRect(X,y-height,h*(.03+rnd()*.05),height);
          if(rnd()>.78)g.fillRect(X,y-.27*h,.009*h,.27*h);
        }
        g.fillStyle='#dcf0f55c';g.fillRect(x,y,length,h*.009);
        for(let j=0;j<6;j++){
          g.fillStyle=j%3?'#b4c9d147':'#36485844';
          g.fillRect(x+.024*h+j*length*.16,y+.043*h,length*.105,h*.046);
        }
        x+=length;
      }
    }
    // Мелкая фактура литого стекла, уплотнитель и рассеянная засветка.
    g.fillStyle='#cde5ed47';g.fillRect(0,0,w,h);
    for(let x=0;x<w;x+=2){
      g.fillStyle='rgba(69,96,117,'+rnd()*.18+')';
      g.fillRect(x,0,1+rnd()*2,h);
    }
    for(let j=0;j<paneCount;j++){
      const x=h*j;
      const s=g.createLinearGradient(x,0,x+h,0);
      s.addColorStop(0,'#162b4074');s.addColorStop(.046,'#203b4d23');
      s.addColorStop(.52,'#fffef90a');s.addColorStop(.947,'#fcffff11');s.addColorStop(1,'#162b4070');
      g.fillStyle=s;g.fillRect(x,0,h,h);
      for(let k=0;k<5;k++){
        const v=x+h*(.01+k*.2);
        g.fillStyle='#2a3c4c45';g.fillRect(v,0,.016*h,h);
        g.fillStyle='#ffffff46';g.fillRect(v+.017*h,0,.005*h,h);
        g.fillStyle='#35485633';g.fillRect(x,.02*h+k*h*.2,h,.015*h);
      }
      for(let k=0;k<340;k++){
        g.fillStyle=k%2?'#22374a1b':'#e0feff30';
        g.fillRect(x+rnd()*h,rnd()*h,1,k%3?2:1+rnd()*.11*h);
      }
    }
  },paneWidth);
  const lampTex=surface(128,(g,n)=>{
    wash(g,64,64,64,'#ffb66838');wash(g,64,64,33,'#ffbd703b');wash(g,64,64,12,'#ffefa8a1');
  });
  function glow(x,y,z,w,h){
    if(lightMode)return;
    const o=plane(room,w,h,x,y,z,lampTex,0,false,{transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false});
    lights.push(o);
  }
  function pad(point,a,x,y,z,w,d){
    if(tier===0)return;
    const p=plane(room,w,d,...point(x,y,z),padTex,0,true,{transparent:true,depthWrite:false,opacity:.72});
    p.rotateZ(a);
  }
  function badge(point,a,x,y,z,w=8){
    if(tier===0)return;
    panels.push(plane(room,w,w*.5,...point(x,y,z),placardTex,a));
  }
  function dial(point,a,x,y,z,r,theta){
    beam(x,y,z-2,x,y,z+1,2*r+1.4,iron,true);
    beam(x,y,z-1.8,x,y,z+.7,2*r+1.8,edge,true);
    const face=new THREE.Mesh(new THREE.CircleGeometry(r,32),new THREE.MeshBasicMaterial({map:dialFace}));
    face.rotation.y=a;face.position.set(...point(x,y,z+1.04));room.add(face);
    panels.push(face);
    const ca=Math.cos(theta)*r,sa=Math.sin(theta)*r;
    beam(x-ca*.135,y-sa*.135,z+1.17,x+ca*.65,y+sa*.65,z+1.17,.21,0xb93e2c);
    beam(x,y,z+1.05,x,y,z+1.36,1.04,iron,true);
    if(tier>1){
      loop(x,y,z+1.08,r+.26,.34,0xafbabf);
      beam(x,y,z+1.34,x,y,z+1.5,.52,0xbcc5c3,true);
    }
  }
  // Вытяжка в верхнем ярусе. Кожух, крыльчатка с углом атаки и защитная
  // решётка объединены с тем же пролётом стены. Дополнительных источников нет.
  function extractor(x,y,z,phase){
    const alloy=0x87939a;
    box(x,y,z,39,39,4,iron);
    beam(x,y,z+2,x,y,z+3,35.5,deep,true);
    loop(x,y,z+3,16.8,.94,steel);
    for(let j=0;j<8;j++){
      const a=phase+tau*j/8;
      const blade=new THREE.BoxGeometry(11,5.2,.52);
      blade.rotateX(.54);blade.translate(9.1,.65,z+4.1);
      blade.rotateZ(a);blade.translate(x,y,0);
      local(blade,j%2?0x687982:0x85959d);
      if(!(j%2))beam(x,y,z+6.3,x+17*Math.cos(a),y+17*Math.sin(a),z+6.3,.81,iron);
    }
    beam(x,y,z+3,x,y,z+6.8,9.8,steel,true);
    beam(x,y,z+6.8,x,y,z+7.6,4.1,alloy,'hex');
    for(let v=-15;v<=15;v+=3){
      const m=Math.sqrt(17*17-v*v);
      box(x,y+v,z+7.95,2*m,.57,1.1,alloy);
    }
    if(tier>2){
      loop(x,y,z+7,16.93,.52,alloy);
      for(const s of [-1,1])for(const t of [-1,1])
        beam(x+s*16.7,y+t*16.7,z+2,x+s*16.7,y+t*16.7,z+2.86,2,alloy,'hex');
    }
  }
  function booth(x,wide,f,a,point){
    const width=wide?85:56,paint=wide?0x355f71:0x914e36;
    box(x,-50,45,width,49,38,iron);
    box(x,-24,45,width+3,3,40,edge);
    box(x,-22.85,45,width+3.2,.85,40.2,0xaeb3b0);
    box(x,-51,64.5,width-3,42,2,deep);
    for(let j=0;j<5;j++){
      const y=-30.5-j*8.45,z=66+(j===1&&wide&&f===3?5:0);
      box(x,y,z-1,width-5,7.8,z===66?2:12,paint);
      box(x,y+1,z+.55,width*.76,.92,1.6,iron);
      box(x,y+1.6,z+1.34,width*.74,1,1,0x95a4a8);
      if(tier>1){
        box(x+width*.28,y-1.34,z+.24,width*.17,1.68,.48,0xb1b3a8);
        box(x+width*.28,y-1.34,z+.51,width*.123,.42,.12,steel);
      }
    }
    for(const s of [-1,1]){
      box(x+s*(width/2-5),-74,52,5,4,18,deep);
      if(tier)box(x+s*(width/2-1.7),-51,65.5,1.4,45,2,steel);
    }
    if(!wide){
      const u=x+1;
      box(u,-12,44,35,20,21,steel);
      box(u,-12,54.5,34,19,1,edge);
      for(const s of [-1,1])box(u+s*16.8,-12,55,1.5,20,2,iron);
      box(u-2,-11,55.4,25,10,1,deep);
      if(tier){
        plane(room,23,8.6,...point(u-2,-11,56),meterTex,a);
        pad(point,a,u,-22.37,44,50,36);
        for(let k=0;k<6;k++)box(u-11+k*3.3,-18.3,55.7,2.7,1.6,1.35,k?iron:copper);
        for(let j=0;j<3;j++)flange(u+13,-6.5-5*j,56,j?1.65:2.28,j===1?0xaa4832:deep);
        for(let j=0;j<9;j++)box(u-12+j*3,-1.9,44,1,.3,13,deep);
      }else for(let i=0;i<5;i++)box(u-10+i*5,-11,56,2.8,2.8,1,i?0x6c969d:0xffbf61,1);
    }else{
      for(const s of [-1,1])box(x+s*(width/2-1.5),9,26,2.5,69,3,steel);
      box(x,41,29,width,4,20,deep);box(x,39,35,width-5,1.6,5,0xffdfa0,1);
      if(tier===0){
        for(let j=0;j<3;j++)box(x-24+j*24,-15,43,20,15,25,j?steel:edge);
        return;
      }
      // На посту лежат фланцы и патрубки, над ним три лотка для оснастки.
      box(x,18,34,84,2.4,18,steel);
      for(let j=0;j<3;j++){
        const u=x-25+j*25;
        box(u,24.4,34,22,10.4,15.4,0x203845);
        box(u,29.4,34,23,1.2,16.2,j===1?0xc67a33:0x52656d);
        box(u,26,42.2,8,2.2,1.1,deep);
        box(u,22.5,42,8,2,.55,0xddd3bb);
      }
      for(let j=0;j<2;j++){
        const u=x-28+j*20,y=j?-11:-5,z=44+(j?5:0);
        pad(point,a,u,-22.38,z,28,25);
        beam(u,-22.38,z,u,-20.6,z,17,steel,true);
        beam(u,-20.6,z,u,y,z,10,j?edge:0x7d8f99,true);
        beam(u,y,z,u,y+2,z,17,0xadb3b3,true);
        beam(u,y+2,z,u,y+2.12,z,9.6,deep,true);
        if(tier>1){
          loop(u,y+2.1,z,4.95,.45,edge,'y');
          for(let i=0;i<6;i++){
            const dx=Math.cos(i*tau/6)*7,dz=Math.sin(i*tau/6)*7;
            beam(u+dx,y+2,z+dz,u+dx,y+2.8,z+dz,1.75,iron,'hex');
          }
        }
      }
      box(x+22,-17.8,45,31,9.2,22,0x815331);
      box(x+22,-12.7,45,32,2,23,iron);
      for(let j=0;j<3;j++)box(x+11+j*11,-16,56.7,2,4,1.5,j===1?iron:edge);
      if(tier>1)hose([[x+14,-12,44],[x+14,-8,44],[x+18,-7,44],[x+26,-7,44],[x+30,-8,44],[x+30,-12,44]],1.5,deep);
    }
  }
  function serviceDetail(x,f,a,point){
    if(!tier)return;
    const benchTop=-18.16;
    const lightAlloy=0xbfc4bc,slate=0x304750;
    pad(point,a,x+29,benchTop,53,62,36);
    pad(point,a,x-26,benchTop,53,65,40);
    // Реечный профиль, ножки, уголки и замки ящиков.
    for(const s of [-1,1]){
      box(x+s*62,-53,77.1,1.35,40,.3,deep);
      beam(x+s*48,-24,75,x+s*62,-39,75,1.75,iron);
      for(let j=0;j<3;j++)box(x+s*62,-32-j*17,77.4,1.45,1.4,.55,0x93a2ac);
      box(x+s*66.5,-21,55,1,5.6,47,iron);
    }
    box(x,-21.5,79.2,131,2.1,1,deep);
    box(x,-20.2,79.5,131,.4,.6,edge);
    for(let j=0;j<3;j++){
      box(x+38,-32.6-11*j,76,32,.85,1,0x263742);
      box(x+38,-28.8-11*j,77,19,1.5,2,0x95a4a6);
      box(x+38,-30.45-11*j,76.8,21,.71,1.3,iron);
      box(x+48,-33.9-11*j,76,5,1.51,.5,lightAlloy);
      box(x-40+19*j,-43.6,50,18,1.3,26,iron);
      box(x-40+19*j,-50,63,6,2,1.3,deep);
    }
    // Отдельная шина питания, розетки и держатели кабеля под крышкой стола.
    box(x-20,-28.8,72,61,6.4,5,0x435660);
    box(x-20,-28.9,74.6,58,4.9,.6,0x18232b);
    for(let j=0;j<7;j++){
      const u=x-42+7*j;
      box(u,-28.9,75,4.7,3.8,1,0x9ba49d);
      box(u,-28.9,75.7,2.9,2.7,.5,iron);
    }
    box(x+5,-29,75.5,3,3.9,1,0xf39a51,1);
    if(f===0||f===3){
      // Настольная станция с отдельной клавиатурой, мышью и наклонной консолью.
      box(x-29,-17.9,69,41,.47,16,0x203038);
      box(x-29,-6.15,53,14,.59,.88,iron);
      box(x-9,-5.7,53.1,.9,.62,.25,0x53ceab,1);
      for(const s of [-1,1])box(x-29+s*21,6.6,48,1,20,2,steel);
      if(tier>1){
        for(let row=0;row<4;row++)for(let k=0;k<16;k++){
          if(row===3&&k>=4&&k<=9)continue;
          box(x-44+k*2,-16.09,66+row*2,1.69,.54,1.62,k>=13?0x57717c:0x34424b);
        }
        box(x-31,-16.09,72,11.5,.55,1.62,0x7c8a8c);
        box(x-6,-17.7,69,12,.55,14,0x314755);
        box(x-6,-16.92,69,5.6,1.7,8,iron);
        box(x-6,-15.95,68,.4,.4,6,steel);
        hose([[x-6,-16.4,65],[x-4,-17.9,57],[x-6,-18.1,48],[x-27,-18.1,40],[x-29,-5,46]],.62,deep);
      }
    }
    for(let j=0;j<2;j++){
      const y=-11+j*14;
      // Утопленный индикатор, утопленные разъёмы и лимбы.
      box(x+29,y,68,39.7,12.6,1.25,j?0xa4aba9:0x788994);
      box(x+20,y+.45,69,15.6,7.2,1.2,deep);
      plane(room,14.6,5.75,...point(x+20,y+.5,69.96),meterTex,a);
      for(const side of [-1,1])box(x+29+19.45*side,y,68.8,1.45,12.4,3,iron);
      for(let k=0;k<8;k++)box(x+13+2*k,y-4.25,69.1,1.4,.92,1.4,k===7?0xdf8f38:deep);
      for(let k=0;k<3;k++){
        const u=x+31+k*6,r=k===2?2.6:1.68;
        beam(u,y+.5,68.6,u,y+.5,69.4,r*2+.9,lightAlloy,true);
        if(tier>1){
          beam(u,y+.5,71.2,u,y+.5,71.55,r*1.5,k===1?0x82382c:0x26343e,true);
          if(k===2)box(u-.45,y+1.51,71.7,.44,1.58,.38,lightAlloy);
          else beam(u,y+.5,71.55,u,y+.5,72.2,1.16,0xb49a71,true);
        }
      }
      box(x+44,y-3.5,69,2.2,1.1,.85,j===0?0x63bd99:0xc8873a,1);
      if(tier>1)for(let k=0;k<8;k++)box(x+13+4.65*k,y+6.87,50,1.4,.24,18,deep);
    }
    if(tier>1){
      // Рассеиватели и дистанционные крепления под верхней полкой.
      for(let i=-5;i<=5;i++)box(x+i*11,26.18,59,.5,.64,8.3,0x9d9a88);
      for(const s of [-1,1])box(x+s*61,27,59,3,2.8,10,edge);
      hose([[x+59,29,55],[x+61,27,36],[x+60,13,33],[x+61,-14,33],[x+58,-31,34],[x+22,-31,42],[x-31,-31,71]],.93,deep);
    }
    if(f===1){
      for(const i of [-1,1])beam(x-23,-10+i*5.1,67+i*5.4,x-23,-10+i*6,67+i*6.4,2.1,steel,true);
      for(let j=0;j<6;j++){
        const u=x-9+(j%3)*5.4,z=59+Math.floor(j/3)*6;
        beam(u,-18.18,z,u,-14,z,4.2,edge,true);
        beam(u,-14,z,u,-13.8,z,2.86,deep,'hex');
      }
    }
    if(f===2){
      box(x-25,15.4,72.8,51,.7,1.2,0xb7dddc,1);
      for(let k=0;k<6;k++)box(x-42+k*5,-13,72,2.1,1.16,1.3,k===4?0xc47032:iron);
    }
  }
  function cart(a,point,x,z){
    // Мобильная оснастка для обслуживания вакуумных линий.
    const sage=0x487673,jet=0x132029,alloy=0xaeb8bd;
    pad(point,a,x+4,-75.81,z+2,130,88);
    pad(point,a,x,-75.8,z,85,48);
    for(const u of [-1,1])for(const v of [-1,1]){
      const X=x+u*31,Z=z+v*17;
      pad(point,a,X+1.2,-75.76,Z,23,12);
      box(X,-37,Z,2.75,50,3,sage);
      box(X,-64,Z,4,7,4,iron);
      beam(X,-72,Z-2,X,-72,Z+2,8,jet,true);
      beam(X,-72,Z-2.1,X,-72,Z+2.3,4.5,edge,true);
      box(X,-69,Z,2,5,4,steel);
      if(tier>=2){
        beam(X,-72,Z+2.18,X,-72,Z+2.9,2,copper,'hex');
        for(let s of [-1,1])box(X,-69.6,Z+2.45*s,1.7,6.7,.72,iron);
        beam(X,-66,Z,X,-64,Z,5.2,edge,true);
        for(const y of [-61,-38,-15])beam(X,y,Z+1.5,X,y,Z+2.85,1.3,edge,'hex');
      }
    }
    for(const y of [-62,-39,-16]){
      box(x,y,z,65,2.5,37,steel);
      for(let s of [-1,1])box(x,y+1,z+18*s,66,5,1.6,sage);
      box(x,y+3.45,z+18.6,65,.65,.9,0x71958e);
      for(let j=0;y<-16&&j<3;j++){
        const u=x-20+j*20;
        box(u,y+7,z,17,11,26,j===0?0x455565:0x7d7464);
        box(u,y+7,z+13.51,6,2.5,1.2,jet);
        if(y===-39&&j===2)badge(point,a,u,y+10,z+13.08,8);
      }
    }
    for(let s of [-1,1])beam(x-31,-15,z+s*15,x-43,-6,z+s*15,2.5,steel,true);
    beam(x-43,-6,z-15,x-43,-6,z+15,3.3,jet,true);
    box(x+10,-13.4,z,36,2.8,26,iron);
    for(let j=0;j<3;j++){
      const u=x-4+j*14;
      beam(u,-12,z,u,-3,z,10,edge,true);
      beam(u,-11,z,u,-9,z,13,0x536475,true);
      beam(u,-5,z,u,-3,z,14,alloy,true);
      beam(u,-3,z,u,-2.8,z,8,jet,true);
    }
    beam(x-6,-7,z,x+28,-7,z,6,steel,true);
    for(let s of [-1,1]){
      const u=x+9+s*9;
      beam(u,-5,z-4,u,9,z-4,2.6,copper,true);
      beam(u,-4,z-4,u,3.3,z-4,4.7,steel,'hex');
      beam(u,2,z-4,u,3,z-4,5.05,alloy,true);
      dial(point,a,u,10,z-3,6.65,s===-1?2.06:1.13);
    }
    // Катушка и две петли шланга с наконечником на крюке.
    box(x-20,-4,z,5,21,4,steel);
    const shield=0xb96735;
    flange(x-20,0,z+3,10,jet);
    if(tier>=2){
      beam(x-20,0,z+3,x-20,0,z+10.3,9,steel,true);
      for(let j=0;j<6;j++){
        const co=Math.cos(j*tau/6),si=Math.sin(j*tau/6);
        beam(x-20+co*3,si*3,z+10.15,x-20+co*10,si*10,z+10.15,.84,edge);
      }
      loop(x-20,0,z+10.15,10.1,.44,edge);
      beam(x-20,0,z+10,x-20,0,z+11,4.6,jet,true);
      beam(x-20,0,z+10.85,x-20,0,z+11.45,3,alloy,'hex');
      beam(x-21,0,z+11,x-25,-.8,z+11.5,1.52,alloy);
      beam(x-25,-.8,z+11,x-25,-.8,z+16.4,1.58,jet,true);
    }
    for(const i of [0,1,2])loop(x-20,0,z+5.5+i*1.89,9.4-i*.6,1.15,i===2?shield:iron);
    hose([[x-11,0,z+10],[x-10,-6,z+19],[x-5,-18,z+23],[x+8,-29,z+24],
      [x+27,-33,z+23],[x+36,-23,z+17],[x+37,-4,z+5],[x+28,-7,z]],1.64,shield);
    if(tier>1){
      for(let k=0;k<2;k++)box(x+32,-7,z+k*4,4,4,2.6,alloy);
      badge(point,a,x+4,-15,z+18.96,7.8);
    }
  }
  function line3(points,diameter,paint) {
    if(tier&&points.length>2){
      const q=points[0],e=points[points.length-1],closed=Math.hypot(...e.map((u,i)=>u-q[i]))<.01;
      hose(closed?points.slice(0,-1):points,diameter,paint,closed);
      return;
    }
    for(let i=1;i<points.length;i++)beam(...points[i-1],...points[i],diameter,paint,true);
  }
  function flange(x,y,z,r,paint){
    beam(x,y,z-1.2,x,y,z+1.2,r*2,paint,true);
  }
  function serviceBooth(x,f,a,point) {
    // Стол с выдвижной кассетой, дисплеем, блоком питания и индикацией.
    const blue=(f===0||f===3),ename=blue?0x2d596c:0x747b76;
    for(const i of [-1,1])for(const j of [32,75]){
      box(x+62*i,-49,j,4,54,4,steel);
      box(x+62*i,-74,j,6,4,6,deep);
    }
    box(x,-22,55,134,4.8,49,ename);
    box(x,-19,55,135,1.6,50,0xa5afb1);
    box(x,-57,54,123,2,34,steel);
    box(x+38,-43,55,37,37,39,iron);
    for(let i=0;i<3;i++){
      box(x+38,-31-11*i,75,34,10.4,1.4,ename);
      box(x+38,-29-11*i,76.5,13,.9,2,edge);
    }
    if(f===1||f===2){
      // Две стенки отданы под инструмент и отдельный контрольный пост.
      // Не повторяем один и тот же монитор по обе стороны каждого угла.
      box(x,4,35,119,42,2.4,deep);
      const p=plane(room,115,38,...point(x,4,36.4),pegboard,a);
      panels.push(p);
      if(f===1){
        for(let j=0;j<7;j++){
          const u=x-48+6.75*j, low=-7+j*1.1, r=2.45-j*.145;
          box(u,15,37,1.5,2.1,3.6,deep);
          beam(u,13,39,u,low,39,1.75,0x9cabb1);
          flange(u,13,39,r,0xb3bfc2); flange(u,13,39.5,r*.44,iron);
          flange(u,low,39,r,edge);flange(u,low,39.6,r*.42,deep);
          box(u,low-1.6,40,1.65,2.6,.65,iron);
        }
        box(x+6,6,39,18,2.4,6,iron);
        for(let j=0;j<4;j++){
          const u=x+.4+j*3.65;
          beam(u,6,40,u,15,40,2.8,j%2?0xd97f3c:0x1b4e69,true);
          beam(u,-3,40,u,6,40,1.1,edge,true);
        }
        box(x+35,7,38,27,20,3,0xced1bf);
        const plate=plane(room,23,12,...point(x+35,8,39.6),placardTex,a);
        panels.push(plate); box(x+35,17,40,9,2,1.2,steel);
        // Тиски, направляющая, губки и вороток.
        box(x-35,-16.3,66,23,3.8,14,iron);
        box(x-33,-12.5,66,20,5,11,0x2c586c);
        for(const u of [-42,-31]){
          box(x+u,-9,66,4,8,13,0x417288);
          box(x+u,-5.3,66,4.5,2.2,15,0x9ca4a4);
        }
        beam(x-40,-12,66,x-19,-12,66,3.3,0x949a99,true);
        beam(x-21,-15,62,x-21,-5,73,1.5,0xa4b2b2,true);
      }else{
        // Шкаф контроля с остеклением, рамкой, замками и отводом.
        box(x-25,1,54,62,38,32,steel);
        box(x-25,1,70,59,35,2,edge);
        box(x-25,3,71.4,49,25,1.2,deep);
        panels.push(plane(room,45,22,...point(x-25,3,72.1),porthole,a));
        for(const j of [-1,1]){
          box(x-25+j*27,0,72,2.1,14,3,iron);
          box(x-25+j*24,-13,72,3.6,3.6,2,copper,1);
        }
        box(x-25,21,53,31,3,23,iron);
        for(let j=0;j<6;j++)box(x-37+4.8*j,22.8,54,2.5,.8,18,deep);
      }
    }else{
      box(x-29,-16,54,24,3,19,deep);box(x-29,-6,49,4,19,6,steel);
      box(x-29,6,50,49,26,5,deep);box(x-29,-6,53,47,.65,.65,edge);
      const monitor=plane(room,46,22,...point(x-29,6.6,52.7),instruments,a);
      monitor.name='Экран измерительного поста';
      box(x-29,-17.4,69,34,1.7,10,iron);
      for(let i=0;i<4;i++)box(x-29,-16.45,66+2*i,32,.55,1.4,0x566065);
    }
    for(let i=0;i<2;i++){
      box(x+29,-11+14*i,53,40,13.6,29,steel);
      if(!tier)box(x+29,-11+14*i,68,39,12,1.1,edge);
      if(!tier)box(x+20,-10.5+14*i,69,14,6,1,deep);
      if(!tier)for(let k=0;k<5;k++)box(x+15+2.5*k,-10.5+14*i,69.6,1.7,3.3,.45,k===4?0xef9f48:0x80bdac,1);
      for(let k=0;k<3;k++)flange(x+31+k*6,-10.5+14*i,70,k===2?2.65:1.68,deep);
      box(x+20,-15+14*i,69,19,.7,.9,0x2c494e);
    }
    for(const i of [-1,1]){
      box(x+62*i,5,31,2,48,3,iron);box(x+62*i,29,45,2,3,28,iron);
    }
    box(x,30,60,132,4,11,iron);box(x,27,60,122,1.6,8,0xf9e8b6,1);
    glow(...point(x,26,63),146,62);
    serviceDetail(x,f,a,point);
    for(let i=0;i<3;i++)box(x-40+i*19,-50,50,17,12.5,25,i?0x6c5c47:0x375868);
    if(lightMode)return;
    if(f===1||f===2) {
      line3([[x+38,3,71],[x+38,3,81],[x+34,-10,83],[x+22,-20,83],[x+13,-18,83],[x+6,-12,50],[x+4,3,38]],1.12,deep);
      return;
    }
    line3([[x+38,3,71],[x+38,1,81],[x+21,-16,86],[x,-29,86],[x-14,-26,86],[x-21,-18,82],[x-20,-14,60],[x-21,-5,46]],1.2,deep);
    line3([[x+31,3,71],[x+31,1,83],[x+18,-26,90],[x+3,-38,91],[x-6,-38,91],[x-13,-33,91],[x-17,-17,84],[x-15,-15,50]],.9,0xaa502e);
  }
  function reel(x,y,sign) {
    box(x,y,37,31,36,8,iron);
    flange(x,y,42,14,edge);
    flange(x,y,44,11,deep);
    flange(x,y,46,6,0x8d6441);
    flange(x,y,49,3,iron);
    if(lightMode)return;
    for(const j of [0,1]){
      const pts=[];
      for(let i=0;i<=20;i++){
        const a=i*tau/20;
        pts.push([x+13*Math.sin(a),y+13*Math.cos(a),46+j*2]);
      }line3(pts,2.25,j?0xce8534:deep);
    }
    line3([[x+13*sign,y,48],[x+14*sign,-45,51],[x+10*sign,-50,52],[x-5*sign,-52,52],[x-9*sign,-49,52],[x-10*sign,-30,48]],1.65,0xba7436);
  }
  function serviceRack(x,f,a,point) {
    for(let s of [-1,1])for(const z of [36,83]){
      box(x+s*49,-22,z,3.3,106,3.5,steel);
      box(x+s*49,-73,z,5,6,5,0xae6933);
    }
    for(let j=0;j<4;j++){
      const y=-68+j*30;
      box(x,y,59,101,3,49,0x5b6463);
      box(x,y,84,101,3,1.5,0xae7336);
      if(j===3)continue;
      for(let i=-1;i<=1;i++){
        const xx=x+i*30,hh=11+rnd()*12;
        box(xx,y+1.5+hh/2,61,27,hh,35,(i+j+f)%2?0x856c4e:0x46576b);
        box(xx,y+hh+1.5,61,28,2,36,iron);
        box(xx,y+hh*.61,79,6,2.2,1.4,deep);
        if(tier>=2){
          for(const s of [-1,1]){
            box(xx+s*11.8,y+hh*.5+1.5,78.7,1.5,hh,.75,0x39454c);
            box(xx+s*8.2,y+hh+.4,79.1,2.23,3.39,1,0x969f9f);
            box(xx+s*8.2,y+hh+1.1,79.7,1.76,.85,.47,deep);
          }
          box(xx,y+hh*.61+1.28,79.8,6,.59,.89,0x7b8487);
        }
        if(!lightMode&&i!==0)panels.push(plane(room,6.5,3.25,...point(xx+7,y+hh*.62,78.7),placardTex,a));
      }
    }
    beam(x-48,-67,35,x+48,22,35,2.1,iron);
    beam(x+48,-67,34,x-48,22,34,2.1,iron);
  }

  for(let f=0;f<4;f++){
    yield 74+f*.24;
    const a=f*Math.PI/2,co=Math.cos(a),si=Math.sin(a);
    flush();orient(a,-480*si,-480*co);
    const point=(x,y,z)=>[x*co+(z-480)*si,y,(z-480)*co-x*si];
    box(0,214,-6,966,605,10,0x485763);
    box(0,-39,1,960,75,6,0x30454f);
    box(0,-69,6,960,12,3,deep);
    box(0,6,4,960,3,1.4,0xd99752);
    for(let i=-4;i<=4;i++) {
      const x=i*112;
      box(x,126,10,10,420,21,iron);box(x,126,21,15,420,3,steel);
      box(x,-45,15,18,63,28,iron);
      for(let k=0;k<4;k++)box(x,-22-k*11,30,17,4,1,k%2?iron:copper);
      if(i===4)continue;
      if((i!==-1 && i!==0)||f%2){
        const c=x+56;
        box(c,78,4,103,119,6,deep);
        const win=plane(room,95,105,...point(c,80,7.5),paneTex,a);
        const uv=win.geometry.attributes.uv,section=(i+4+f*3)%paneCount;
        for(let n=0;n<uv.count;n++)uv.setX(n,(section+uv.getX(n))/paneCount);
        signs.push(win);
        for(let j=0;j<=5;j++)box(c-48+j*19.2,80,9,1.9,108,3,steel);
        for(let j=0;j<=5;j++)box(c,27+j*21,10,98,1.9,3,iron);
        box(c,24,9,101,4,14,edge);
        if(i===-4||i===3||i===0){
          beam(x+6,8,25,x+106,149,25,4,iron);
          beam(x+106,8,26,x+6,149,26,4,iron);
        }
      }

      for(let j=0;j<7;j++)box(x+11+j*15,237,3,3,188,8,steel);
      box(x+56,175,7,84,43,13,deep);
      if(tier>=2 && (i===(f%2?-2:1)||tier>2&&i===(f%2?2:-3))){
        for(const side of [-1,1])extractor(x+56+side*20,175,14,f+side*.2);
      }else for(let j=0;j<6;j++)box(x+56,159+j*6,14,78,3,5,steel);
    }
    if(f%2===0) {
      // Секционные ворота и обозначение пролёта.
      box(0,32,27,197,215,12,deep);
      for(let j=0;j<16;j++){
        box(0,-68+j*12,35,182,11.2,6,0x525f66);
        box(0,-64+j*12,38.1,181,.65,.8,edge);
      }
      for(const s of [-1,1]){
        box(s*95,26,39,8,207,12,iron);
        box(s*91,26,45,1.5,201,2,copper);
        box(s*53,126,46,50,3,5,0xffda92,1);
        glow(...point(s*53,126,49),150,100);
      }
      box(0,21,39,3,194,4,iron);
      const signTex=surface(128,(g,w,h)=>{
        g.fillStyle='#1c2831';g.fillRect(0,0,w,h);
        g.fillStyle='#e3a047';g.fillRect(0,10,9,108);
        g.font='bold 69px Arial';g.fillStyle='#dfe3da';g.fillText('QMS',24,86);
        g.fillStyle='#fabb66';g.fillText(f?'02':'01',211,86);
      },320);
      plane(room,76,30,...point(0,79,42),signTex,a);
    }
    for(const y of [146,206,280])box(0,y,16,950,6,24,steel);
    for(const y of [153,163,238]){
      beam(-470,y,33,470,y,33,6,y===153?copper:edge,true);
      for(let j=-4;j<=4;j++)box(j*112,y,33,2.8,9,9,iron);
    }
    // Мостик обслуживания, низкие шкафы и световая полоса.
    box(0,197,43,934,5,55,iron);
    for(let i=-9;i<=9;i++)box(i*50,213,70,2,32,2,copper);
    for(const y of [211,227])box(0,y,70,920,1.7,2,copper);
    const side=f%2?1:-1;
    const skin=plane(room,952,518,...point(0,258,-.45),wallTex,a);
    panels.push(skin);
    // Заглублённый кабель-канал с крышками в проходе перед рабочим местом.
    const cover=plane(room,152,21,...point(side*228,-75.87,135),hatchTex,a,true);
    cover.rotateZ(a);panels.push(cover);
    flush();
    serviceBooth(side*235,f,a,point);
    flush();
    serviceRack(-side*256,f,a,point);
    booth(-side*156,true,f,a,point);
    flush();
    booth(side*387,!!(f%2),f,a,point);
    flush();
    if(f%2){booth(-48,false,f,a,point);booth(54,true,f,a,point);}
    if(tier&&(f===0||f===3&&tier>1))cart(a,point,side*(f?129:143),121);
    if(tier)yield 74.09+f*.24;
    flush();
    reel(side*133,-16,side);
    for(const x of [side*339,-side*334,-side*378]){
      const key=x<0?0x39545f:0x636965;
      box(x,-22,28,38,106,36,deep);
      box(x,-21,47,36,101,2,key);
      box(x+14,-21,48.6,1.5,100,1,iron);
      box(x+11,-24,50,2,13,3,edge);
      box(x,16,50,26,13,3,0x20303a);
      for(let j=0;j<4;j++)box(x-9+j*6,16,52.2,3,3,1.3,j?0x609da0:0xf6a63c,1);
      panels.push(plane(room,25,25,...point(x,-52,48.2),louverTex,a));
      panels.push(plane(room,17,8.5,...point(x-4,-10,48.3),placardTex,a));
      for(const s of [-1,1])beam(x+8*s,31,24,x+8*s,150,24,2.8,steel,true);
      box(x,32,24,31,3.5,21,edge);
    }
    for(const x of [-388,-275,-158,156,275,388]){
      if(Math.abs(x-side*235)<80||Math.abs(x+side*256)<72)continue;
      box(x,9,37,48,7,16,deep);box(x,7,45,40,2.1,2,0xffd79c,1);
      glow(...point(x,6,46),126,74);
    }
    for(const x of [-434,-422,414,427]){
      beam(x,-75,37,x,218,37,5.5,edge,true);
      for(let y=-44;y<218;y+=46)beam(x,y,37,x,y+4,37,8,iron,true);
    }
    // Лоток с гофрой, коробки и опоры сервисного мостика.
    for(let j=-3;j<4;j++){
      const u=j*131;
      beam(u,159,23,u,197,67,4,iron);
      box(u,190,38,9,7,43,steel);
      box(u+54,252,21,33,30,8,iron);
      box(u+54,252,26,29,27,3,steel);
      box(u+54,257,28,19,3,1,copper);
      if(!lightMode)line3([[u+48,237,26],[u+48,226,28],[u+54,220,30],[u+73,218,30],[u+79,220,30],[u+92,238,33]],2.6,deep);
    }
    // Складные ящики на двух поддонах с защитными уголками и стяжками.
    flush();
    const base=-side*275;
    for(const u of [-32,0,32])box(base+u,-73,109,8,6,39,0x5f4f3e);
    for(let j=0;j<5;j++)box(base,-69,93+j*8,90,2.6,7,0x8c7254);
    for(let j=-1;j<=1;j++) {
      const x=base+j*28,h=15+rnd()*12;
      box(x,-67+h/2,109,26,h,31,0x78624a);
      box(x,-67+h,109,26.5,1.5,31.5,0x927557);
      for (let i of [-1,1])box(x+i*8,-67+h/2,109,1.4,h+2.5,32,iron);
      box(x,-67+h*.72,125,6,3,1,iron);
    }
    // Стальные панели верхнего пояса и мостовой вентиляционный канал.
    flush();
    box(0,337,13,960,8,27,steel);
    for(let j=-4;j<=4;j++){
      const x=j*112;box(x,420,10,12,177,20,iron);
      if(j===4)break;
      box(x+56,411,5,95,99,3,0x374854);
      panels.push(plane(room,88,88,...point(x+56,413,7.5),louverTex,a));
    }
  }
  flush();orient(0);
  // Световые проёмы находятся между фермами. Стёкла, продольные
  // ригели, стеклопакеты и ребристая кровля имеют разную высоту.
  const lid=plane(room,962,962,0,501,0,roofTex);
  lid.rotation.x=Math.PI/2;panels.push(lid);
  box(0,508,0,972,12,972,iron);
  yield 75;
  const sky=surface(256,(g,n)=>{
    const p=g.createLinearGradient(0,0,n,n);
    p.addColorStop(0,'#698291');p.addColorStop(.18,'#a7bdca');p.addColorStop(.67,'#dfebe9');p.addColorStop(1,'#7492a2');
    g.fillStyle=p;g.fillRect(0,0,n,n);
    for(let j=0;j<46;j++)wash(g,rnd()*n,rnd()*n,12+60*rnd(),'#38495718');
    for(let j=0;j<n;j+=16)stroke(g,j,0,j,n,'#83939d99',1);
    grain(g,n,10);
  });
  for(const x of [-149,149]){
    for(let i=-4;i<4;i++){
      const z=i*112+56;
      box(x,494,z,87,6,106,deep);
      const window=plane(room,78,99,x,490,z,sky);
      window.rotation.x=Math.PI/2;signs.push(window);
      for(const dx of [-39,0,39])box(x+dx,489,z,3,8,103,iron);
      for(let j=-2;j<=2;j++)box(x,487,z+j*24.6,83,4,2.2,steel);
    }
  }
  for(let j=-4;j<=4;j++)box(j*108,483,0,7,7,962,iron);
  for(let i=-4;i<=4;i++) {
    const z=i*112;
    for(const y of [414,476]) {
      box(0,y,z,964,8,4,steel);
      for(let v of [-4.5,4.5])box(0,y+v,z,964,1.5,12,0x5b6770);
    }
    for(let j=-6;j<6;j++){
      const x=j*80;
      beam(x,414+(j%2?60:0),z,x+80,414+(j%2?0:60),z,5.5,steel);
      box(x+1,444,z,2.6,59,4,iron);
      box(x+1,j%2?467:422,z,14,14,6,steel);
    }
    for(const x of [-304,0,304]){
      for(const s of [-1,1])beam(x+26*s,409,z,x+26*s,381,z,1.45,iron);
      box(x,379,z,85,6,18,deep);
      box(x,375,z,81,3,16,0x7c8388);
      for(let j=0;j<4;j++){
        const u=x-29+j*19.6;
        box(u,373,z,18,1.2,12,0xa2987c);
        for(let k=-1;k<=1;k++)box(u,372,z+3.8*k,16.8,1.15,2.35,0xfff0c8,1);
      }
      glow(x,369,z,122,69);
    }
  }
  // Вытяжка. Стыки оцинкованных секций, подвесы и обратные решётки.
  for(const side of [-1,1]){
    const x=side*230;
    for(let j=-4;j<4;j++){
      const z=j*112;
      box(x,390,z+56,27,22,110,0x849298);
      for(let vx of [-12.8,12.8])box(x+vx,380,z+56,2,3,111,steel);
      box(x,390,z,30,25,3,steel);box(x,390,z+2,29,23,1,0xa0abb0);
      for(let vx of [-16,16])beam(x+vx,375,z,x+vx,412,z,1.35,0x899198);
      box(x,376,z,35,2.1,4,iron);
      if(j%2===0){
        box(x,377,z+55,23,5,36,iron);
        const face=plane(room,20,33,x,374,z+55,louverTex);
        face.rotation.x=Math.PI/2;panels.push(face);
      }
    }
    for(let x of [56,65,74]){
      beam(x*side,398,-478,x*side,398,478,x===56?6:4.3,x===56?0x947354:0x6e7b83,true);
      for(let j=-4;j<=4;j++)box(x*side,399,j*112,8.4,10,4.8,steel);
    }
  }
  // Две направляющие и привод грузовой тележки над дальним пролётом.
  flush();
  for(const x of [-427,427]){
    box(x,316,0,21,20,936,steel);
    box(x,329,0,12,5,937,edge);
  }
  for(const z of [323,367]){
    box(0,348,z,891,23,10,0xc7883a);
    for(const y of [336,360])box(0,y,z,889,3,17,0x654931);
    for(let j=-8;j<=8;j++)box(j*54,348,z,2.6,22,13,0xd1984c);
    for(const x of [-427,427])beam(x-14,338,z,x+14,338,z,16,iron,true);
  }
  box(-182,348,345,60,29,62,steel);
  for(let x of [-198,-186,-174])box(x,347,313,5,13,3,iron);
  for(const x of [-193,-171])beam(x,339,345,x,184,345,1.7,deep,true);
  box(-182,179,345,30,15,15,copper);
  for(let j=-2;j<=2;j++)beam(-186+j*5,172,337,-181+j*5,186,337,2.5,iron);
  flange(-182,178,336,5,iron);
  if(tier>=2){
    // Ходовые колёса, мотор-редуктор, кабельная подвеска и люлька крюка.
    for(const z of [323,367]){
      for(const x of [-205,-159]){
        beam(x,365,z-9,x,365,z+9,10.9,iron,true);
        for(const s of [-1,1]){
          beam(x,365,z+8*s,x,365,z+10*s,7,edge,true);
          beam(x,365,z+10*s,x,365,z+11*s,3,steel,'hex');
        }
        box(x,371,z,16,4,26,copper);
      }
      box(-182,375,z,67,5,8,iron);
    }
    for(const x of [-209,-155])box(x,375,345,6,6,61,steel);
    beam(-203,359,300,-162,359,300,18.3,0x304858,true);
    for(let j=0;j<13;j++){
      beam(-198+j*2.55,359,300,-197+j*2.55,359,300,19.24,0x465d6b,true);
    }
    beam(-165,359,300,-148,359,300,9.2,steel,true);
    box(-145,359,315,18,21,44,0xb87933);
    box(-206,353,313,7,18,29,steel);
    box(-148,374,306,3.8,10,3.8,steel);
    beam(-148,382,306,-148,378,306,8.6,steel,true);
    beam(-148,382,306,-148,386,306,5.54,0xffb556,true,1);
    box(0,364,298,874,2.8,3.5,deep);
    for(let j=0;j<6;j++){
      const x=-408+j*33;
      box(x,362,298,6,5,6,steel);
      hose([[x,360,298],[x+3,330,296],[x+16,321-j*1.6,295],[x+30,330,296],[x+33,360,298]],1.9,deep);
    }
    hose([[-210,361,298],[-204,356,295],[-201,354,292]],2.2,deep);
    for(const x of [-193,-171]){
      beam(x,178,337,x,178,354,9.84,iron,true);
      loop(x,178,336,5.25,.93,0x687379);
      beam(x,178,334,x,178,356,4.4,edge,'hex');
    }
    beam(-182,166,345,-182,173,345,7.7,iron,true);
    loop(-182,169.5,345,4.12,.85,edge,'y');
    beam(-183,164,345,-174,155,345,1.22,0xbcb7a8);
    if(tier>2)for(const z of [317.8,373.2]){
      for(let j=-7;j<=7;j++)for(let y of [340,356]){
        const s=z<330?-1:1;
        beam(j*54,y,z,j*54,y,z+s*2.7,1.93,edge,'hex');
      }
    }
  }
  line3([[-182,172,345],[-182,165,345],[-189,159,345],[-189,152,345],[-183,147,345],[-177,148,345],[-173,154,345]],3.5,steel);
  finish();

  // Пучки дневного света в запылённом воздухе. Расположены по проёмам
  // оконных рам, за пределами рабочего стенда. Меняют взаимное положение при облёте.
  const shafts=new THREE.Group();
  room.add(shafts);
  if(!lightMode){
    const beamTex=surface(256,(g,n)=>{
      const grad=g.createLinearGradient(0,0,0,n);
      grad.addColorStop(0,"#e1f5ff00");grad.addColorStop(.12,"#e1f5ff24");
      grad.addColorStop(1,"#becfdc00");g.fillStyle=grad;g.fillRect(0,0,n,n);
      const fall=g.createLinearGradient(0,0,n,0);
      fall.addColorStop(0,"#0000");fall.addColorStop(.27,"#0009");
      fall.addColorStop(.61,"#000c");fall.addColorStop(1,"#0000");
      g.globalCompositeOperation='destination-in';g.fillStyle=fall;g.fillRect(0,0,n,n);
    });
    const rays=new THREE.BufferGeometry(),positions=[],uv=[];
    for(let i=0;i<4;i++)for(const q of [-370,-274,-164,156,270,362]){
      if((i===0||i===3)&&q<0)continue;
      const a=i*Math.PI/2,co=Math.cos(a),si=Math.sin(a);
      for(const t of [0,32,54]){
        const top=q+t-24,w=t?16:33;
        for(const [u,v] of [[0,1],[0,0],[1,0],[0,1],[1,0],[1,1]]){
          const x=top+w*u+(1-v)*104,z=-468+(1-v)*237;
          positions.push(x*co+z*si, -75+205*v,z*co-x*si);uv.push(u,v);
        }
      }
    }
    rays.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    rays.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    shafts.add(new THREE.Mesh(rays,new THREE.MeshBasicMaterial({side:THREE.DoubleSide,map:beamTex,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false})));
  }
  // Стенд привязан к плоскости опор. Концентрические проточки, стыки плит,
  // фаски и крепёж сохраняют перспективу даже при взгляде вдоль поверхности.
  yield 76;
  const plateTex=surface(profile.deck||(lightMode?512:1536),(g,n)=>{
    g.scale(n/1024,n/1024);g.translate(512,512);
    g.fillStyle='#596773';g.fillRect(-512,-512,1024,1024);
    for(let i=0;i<900;i++)wash(g,rnd()*1024-512,rnd()*1024-512,25+rnd()*130,rnd()>.5?'#c6c8bb0d':'#141a240d');
    wash(g,212,-315,550,'#e0e2cb4a');wash(g,-355,357,330,'#223e5f66');
    for(let i=-510;i<512;i+=170){
      stroke(g,i,-512,i,512,'#253039cc',1.2);stroke(g,i+1,-512,i+1,512,'#e5edf24a',.9);
      stroke(g,-512,i,512,i,'#253039cc',1.2);stroke(g,-512,i+1,512,i+1,'#e5edf24a',.9);
      for(let j=-510;j<512;j+=170)for(const x of [i-6,i+6])for(const y of [j-6,j+6]){
        g.beginPath();g.arc(x,y,1.8,0,tau);g.fillStyle='#263338bf';g.fill();
      }
    }
    for(let i=0;i<7000;i++){
      const x=rnd()*1024-512,y=rnd()*1024-512;
      stroke(g,x,y,x+rnd()*38,y+rnd()*.4,rnd()>.5?'#b6ccdb16':'#070c1716',.4+rnd()*.9);
    }
    function arc(r,w,c,a=0,b=tau){
      g.beginPath();g.arc(0,0,r,a,b);g.strokeStyle=c;g.lineWidth=w;g.stroke();
    }
    arc(489,47,'#354451');arc(501,5,'#1c2732');arc(506,3,'#7a8e98');arc(467,6,'#15242c');
    arc(460,1.5,'#b8c2c2');arc(449,2.5,'#d4a15f');arc(441,1,'#b0aa8e');
    for(let i=0;i<64;i++){
      const a=tau*i/64;
      if(i%8<5)arc(483,9,'#ca9044',a,a+.085);
      for(let k=0;k<4;k++)arc(434,k?4:9,k?'#d6dbd785':'#e5e9e0b4',a+k*tau/256,a+k*tau/256+.0028);
    }
    for(let i=0;i<10200;i++) {
      g.fillStyle=rnd()<.5?'#222a3240':'#c3ccc933';g.fillRect(rnd()*1024-512,rnd()*1024-512,1+rnd()*3,1+rnd()*1.2);
    }
    grain(g,n,14);
  });
  const disc=new THREE.Mesh(new THREE.CircleGeometry(1,128),new THREE.MeshBasicMaterial({map:plateTex}));
  coated(disc.material,"deck");disc.rotation.x=-Math.PI/2;deck.add(disc);
  

  // В раскрытом ракурсе видны нижний обод и силовые рёбра. Опорный узел
  // вынесен из сплошного диска, поэтому за кромкой можно рассмотреть днище.
  yield 78;
  const base=new THREE.Group();base.name='Открытый снизу каркас';world.add(base);
  const frame=batch(base),rr=78,span=67;
  for(let i=0;i<12;i++){
    const a=tau*i/12,s=Math.sin(a),c=Math.cos(a);
    const unit=(r,y)=>[s*r,y,c*r];
    frame.box(...unit(71,-11.6),35.6,3.4,5.5,0x354450,0,a);
    frame.box(...unit(73.5,-9.1),38.8,2.0,3.3,edge,0,a);
    frame.box(...unit(75.3,-12),31,3,1.5,deep,0,a);
    for(let k=-2;k<=2;k++){
      frame.box(s*76.1+k*c*4.7,-12,c*76.1-k*s*4.7,2.7,1.3,.36,k===0?0xf2b962:0x616f7a,k===0?1:0,a);
    }
    if(i%2) {
      frame.box(...unit(67,-15),11,4,7,steel,0,a);
      for(let j of [-1,1])frame.beam(s*67+3*c*j,-17,c*67-3*s*j,s*67+3*c*j,-18,c*67-3*s*j,2.3,edge,true);
      continue;
    }
    frame.box(...unit(59,-16.5),11,12,27,iron,0,a);
    frame.beam(...unit(56,-18),...unit(56,-62),10,steel,true);
    frame.beam(...unit(56,-25),...unit(56,-54),10.4,0x79858b,true);
    for(let y of [-60,-57,-23,-19])frame.beam(...unit(56,y),...unit(56,y+1.5),12,iron,true);
    frame.beam(...unit(56,-46),...unit(71,-15),4,0x5b666e);
    if(tier>=2){
      frame.beam(...unit(56,-30),...unit(56,-24),11.1,deep,true);
      frame.beam(...unit(56,-29),...unit(56,-27),11.65,0x969b9c,true);
      frame.beam(...unit(56,-49.5),...unit(56,-43.7),10.91,steel,true);
      frame.beam(...unit(56,-45.2),...unit(56,-44.2),11.67,copper,true);
      for(const v of [-1,1]){
        const pivot=(q,y,w)=>[s*q+c*v*w,y,c*q-s*v*w];
        frame.beam(...pivot(56,-46,1),...pivot(56,-46,6.13),3.25,iron,true);
        frame.beam(...pivot(56,-46,6),...pivot(56,-46,6.62),2.13,edge,'hex');
        frame.beam(...pivot(69,-16,1),...pivot(69,-16,6.5),2.42,edge,'hex');
        frame.beam(...pivot(57,-43,3.2),...pivot(69,-16,3.2),1.6,0x9babae,true);
      }
    }
    frame.box(...unit(56,-64),19,4,17,deep,0,a);
    frame.box(...unit(56,-62),16,1.8,14,edge,0,a);
    frame.box(...unit(56,-66.4),18,1.2,17,iron,0,a);
    for(let s1 of [-1,1])for(let s2 of [-1,1]){
      const x=s*(56+s1*4.7)+c*s2*5.8,z=c*(56+s1*4.7)-s*s2*5.8;
      frame.beam(x,-62,z,x,-60.3,z,2.1,0x8b999c,true);
    }
  }
  frame.finish();
  const skin=new THREE.Mesh(new THREE.RingGeometry(65,77.95,144),
      new THREE.MeshBasicMaterial({map:metal,color:0x536570,side:THREE.DoubleSide}));
  base.add(skin);skin.rotation.x=-Math.PI/2;skin.position.y=-6.5;
  const seal=new THREE.Mesh(new THREE.CylinderGeometry(64.85,64.85,5.7,128,1,true),
      new THREE.MeshBasicMaterial({map:metal,color:0x25333c,side:THREE.DoubleSide}));
  base.add(seal);seal.position.y=-8.85;
  const overhang=disc.clone();
  overhang.material=new THREE.MeshBasicMaterial({map:metal,color:0x36424b,side:THREE.BackSide});
  overhang.scale.setScalar(77.95);overhang.position.y=-.35;
  // У смотрового окна нет сплошного донышка.
  overhang.geometry=new THREE.RingGeometry(.831,.999,128);base.add(overhang);
  const fascia=surface(128,(g,w,h)=>{
    const p=g.createLinearGradient(0,0,0,h);
    for(const [a,c] of [[0,'#a1aab0'],[.15,'#4b5964'],[.7,'#2e3c46'],[1,'#0e1b25']])p.addColorStop(a,c);
    g.fillStyle=p;g.fillRect(0,0,w,h);
    for(let x=1;x<w;x+=128){
      stroke(g,x,0,x,h,'#172534',4);stroke(g,x+3,0,x+3,h,'#a9b9bd80',2);
      for(let j=1;j<=8;j++)stroke(g,x+16,24+j*9,x+111,24+j*9,'#121f2d',4);
      for(const y of [12,113])for(const dx of [9,118]){
        g.fillStyle='#172330';g.beginPath();g.arc(x+dx,y,5,0,tau);g.fill();
        g.fillStyle='#93a4ab';g.beginPath();g.arc(x+dx,y,3,0,tau);g.fill();
      }
    }
  },1024);
  fascia.wrapS=THREE.RepeatWrapping;fascia.repeat.x=6;
  const skirt=new THREE.Mesh(new THREE.CylinderGeometry(76.2,76.2,6.15,128,1,true),
    new THREE.MeshBasicMaterial({map:fascia,side:THREE.DoubleSide}));
  skirt.position.y=-7.75;base.add(skirt);
  const lowerRim=new THREE.Mesh(new THREE.CylinderGeometry(77.95,77.95,4.7,128,1,true),
    new THREE.MeshBasicMaterial({map:metal,color:0x6c7d86,side:THREE.DoubleSide}));
  lowerRim.position.y=-2.38;base.add(lowerRim);
  const foot=new THREE.Mesh(new THREE.RingGeometry(76.1,77.95,128),
    new THREE.MeshBasicMaterial({color:0x323f46,side:THREE.DoubleSide}));
  foot.rotation.x=-Math.PI/2;foot.position.y=-4.72;base.add(foot);
  if(tier){
    // Сечение отбортовки с двумя канавками и нижним шлифованным пояском.
    const radius=tier>=2?224:128;
    function lip(points,color){
      const shape=points.map(([x,y])=>new THREE.Vector2(x,y));
      const geo=new THREE.LatheGeometry(shape,radius);
      base.add(new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color,map:metal,side:THREE.DoubleSide})));
    }
    lip([[77.84,-4.72],[78.02,-4.71],[78.26,-4.42],[78.26,-4.19],
      [78.12,-4.06],[77.91,-4.05]],0xa5b1b2);
    lip([[77.84,-3.97],[77.99,-3.93],[78.04,-3.76],[77.99,-3.59],[77.83,-3.49]],deep);
    lip([[77.91,-1.85],[78.12,-1.78],[78.12,-1.58],[77.85,-1.47]],0x283b4b);
    lip([[77.91,-.74],[78.052,-.67],[78.09,-.48],[78.03,-.24],
      [77.86,-.08],[77.74,-.033]],0x65757e);
    lip([[65.3,-6.38],[64.99,-6.35],[64.71,-6.51],[64.71,-6.85],[65.03,-7]],edge);
  }
  // Смотровое окно оставляет видимыми дальнюю дугу и стойки. При переходе
  // под стенд раскрывается сектор со стороны наблюдателя. Вблизи самой опоры
  // отсекаем фрагменты возле объектива. Удлиняется только ход стоек, без
  // растягивания обода, крепежа и решёток при глубоком нижнем ракурсе.
  const framing={value:new THREE.Vector4()},extension={value:0};
  const frameMaterials=base.children.map(m=>m.material);
  for(const material of frameMaterials){
    if(!material.vertexColors)coated(material,'trim');
    const paint=material.onBeforeCompile.bind(material);
    const posts=material.vertexColors;
    material.customProgramCacheKey=()=>posts?'qx-support-'+tier:'qx-rim-'+tier;
    material.onBeforeCompile=program=>{
      paint(program);
      program.uniforms.qxBench=framing;
      program.uniforms.qxStroke=extension;
      program.uniforms.qxObserver={value:view.position};
      const vary='varying vec3 qxWorld;\n';
      program.vertexShader=vary+'uniform float qxStroke;\n'+
        program.vertexShader.replace('#include <project_vertex>',
          (posts?'transformed.y-=qxStroke*clamp((-position.y-31.)/10.,0.,1.);\n':'')+`
          qxWorld=(modelMatrix*vec4(transformed,1.)).xyz;
          #include <project_vertex>`);
      program.fragmentShader=vary+'uniform vec4 qxBench; uniform vec3 qxObserver;\n'+
        program.fragmentShader.replace('#include <clipping_planes_fragment>',`
          #include <clipping_planes_fragment>
          vec3 eye=qxObserver-qxBench.xyz;
          vec2 arm=qxWorld.xz-qxBench.xz;
          float r=max(length(eye.xz),.0001);
          float nearSide=dot(eye.xz,arm)/(r*max(.001,length(arm)));
          float access=smoothstep(.08,.49,r/qxBench.w)*smoothstep(.5,17.,-eye.y)
                     *(1.-smoothstep(.88,1.35,length(eye)/qxBench.w));
          if(nearSide>1.03-access*1.15||length(qxObserver-qxWorld)<max(4.,qxBench.w*.16))discard;
        `);
    };
  }
  for(const mesh of base.children)if(mesh.material.vertexColors)mesh.frustumCulled=false;
  const frameColors=frameMaterials.map(m=>m.color.clone());

  // Снизу сплошную рабочую поверхность заменяет смотровое стекло с рисками.
  // Оно располагается за прибором и сохраняет опору без перекрытия проводов.
  const glazing=surface(tier>=2?1024:512,(g,w)=>{
    g.scale(w/512,w/512);g.translate(256,256);
    const wash=g.createRadialGradient(0,0,30,0,0,257);
    wash.addColorStop(0,'#21333e63');wash.addColorStop(.87,'#26404b7b');
    wash.addColorStop(.946,'#18232e9f');wash.addColorStop(1,'#10212bcc');
    g.fillStyle=wash;g.fillRect(-256,-256,512,512);
    for(let n=-6;n<=6;n++){
      stroke(g,n*38,-256,n*38,256,'#d8f9ff2a',1.2);
      stroke(g,-256,n*38,256,n*38,'#d8f9ff2a',1.2);
    }
    for(let j=0;j<120;j++){
      const t=j*tau/120,c=Math.cos(t),s=Math.sin(t),r=j%5?247:242;
      stroke(g,r*c,r*s,251*c,251*s,j%5?'#d2f0f59f':'#ffc470df',j%5?1.4:2.2);
    }
  });
  const windowPane=new THREE.Mesh(new THREE.CircleGeometry(65,144),
    new THREE.MeshBasicMaterial({map:glazing,side:THREE.BackSide,transparent:true,depthWrite:false}));
  windowPane.rotation.x=-Math.PI/2;
  windowPane.position.y=-.39;
  base.add(windowPane);
  const bolts=batch(deck);
  for(let i=0;i<48;i++){
    const a=tau*i/48,s=Math.sin(a),c=Math.cos(a);
    bolts.beam(.97*s,0,.97*c,.97*s,.0016,.97*c,.009,iron,true);
    bolts.beam(.97*s,.0016,.97*c,.97*s,.003,.97*c,.005,edge,true);
    bolts.box(.99*s,-.036,.99*c,.07,.007,.006,i%4?deep:0xffbe6b,i%4?0:1,a);
  }
  bolts.finish();
  const trim=deck.children[deck.children.length-1];
  yield 79;
  const contactTex=surface(512,(g,n)=>g.clearRect(0,0,n,n));
  const contact=plane(deck,2,2,0,.014,0,contactTex,0,true,{transparent:true,opacity:.57,depthWrite:false});
  // Проекция низких деталей даёт мягкое контактное затемнение и в экономичном режиме без карты теней.
  function footprint(group,bounds,x,z,r) {
    const ctx=contactTex.image.getContext('2d'), k=256/r, b=new THREE.Box3();
    ctx.clearRect(0,0,512,512);
    group.traverse(o=>{
      if(!o.isMesh||o.isInstancedMesh||!o.geometry||o.userData.visualOnly)return;
      for(let a=o;a;a=a.parent)if(!a.visible || a.userData.visualOnly)return;
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
      b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
      const gap=b.min.y-bounds.physicalMin[1],w=b.max.x-b.min.x,h=b.max.z-b.min.z;
      if(gap>11 || w*h<.25 || w*h>1950 || Math.max(w,h)>41)return;
      ctx.save();ctx.translate(256+((b.min.x+b.max.x)/2-x)*k,256+((b.min.z+b.max.z)/2-z)*k);
      ctx.scale((w*.72+gap*.55+1.8)*k,(h*.72+gap*.55+1.8)*k);
      wash(ctx,0,0,1,'rgba(3,10,17,'+(.35/(1+gap)) +')');ctx.restore();
    });
    contactTex.needsUpdate=true;
  }
  let deckRadius=1,night=false;
  const catcher=new THREE.Mesh(new THREE.CircleGeometry(1,128),new THREE.ShadowMaterial({opacity:.33,depthWrite:false}));
  catcher.name='Тени на стенде';catcher.rotation.x=-Math.PI/2;catcher.receiveShadow=true;
  catcher.userData.visualOnly=true;
  function fit(group,bounds) {
    const lo=bounds.physicalMin,hi=bounds.physicalMax;
    const x=(lo[0]+hi[0])*.5,z=(lo[2]+hi[2])*.5;
    const r=Math.max(36,Math.hypot(hi[0]-lo[0],hi[2]-lo[2])*.57+4);
    deckRadius=r;
    deck.position.set(x,bounds.y,z);
    base.position.copy(deck.position);
    deck.scale.set(r,1,r);
    trim.scale.y=r;
    catcher.position.copy(deck.position);
    catcher.scale.setScalar(r);
    footprint(group,bounds,x,z,r);
  }
  function setNight(on) {
    night=on;nightAmount.value=on?1:0;shafts.visible=!on;
    world.background=new THREE.Color(on?0x142635:0x526875);
    world.fog=new THREE.Fog(world.background,on?220:312,on?1160:1340);
    for(const m of panels)m.material.color.setHex(on?0x667da1:0xffffff);
    for(let i=0;i<frameMaterials.length;i++){
      const c=frameMaterials[i].color.copy(frameColors[i]);
      if(on && i!==0)c.multiply(color(0x8fa5c6));
    }
    for(const set of paints)set(on);
    for(const m of signs)m.material.color.setHex(on?0x52789c:0xfff9ed);
    for(const m of lights)m.material.opacity=on?1:.62;
    floor.material.color.setHex(on?0x61798d:0xffffff);
    disc.material.color.setHex(on?0x99b2d6:0xffffff);
  }
  // Внутри рабочей зоны центры проекций совпадают. Далее плавно ограничиваем
  // только сдвиг удалённой обстановки. Угол, перспектива, навигация и размер
  // прибора, включая высоту опор и пятна контакта, всегда остаются исходными.
  // Левая и правая производные на границе равны 1. Даже при отдалении до
  // 420 ед., панораме и узком экране глаз не попадает за панели или в фермы.
  function inside(t,start,limit) {
    return t<=start?t:start+(limit-start)*Math.tanh((t-start)/(limit-start));
  }
  const eyeRoom=new THREE.Vector3();
  function paint(renderer,camera,scene,explode,isolated) {
    view.position.copy(camera.position);
    view.quaternion.copy(camera.quaternion);
    view.fov=camera.fov;view.aspect=camera.aspect;view.near=.055;
    const p=view.position;
    const radial=Math.hypot(p.x,p.z),ratio=radial>0?inside(radial,214,296)/radial:1;
    eyeRoom.set(p.x*ratio,p.y<0?-inside(-p.y,17,53):inside(p.y,236,317),p.z*ratio);
    // Для повышенной точки наблюдения растягиваем зал вокруг глаза
    // равномерно по трём осям. Проекция не искажается, а уровень пола
    // остаётся точно под опорами даже в верхней точке полного отдаления.
    const roomScale=p.y>236?(p.y+76)/(eyeRoom.y+76):1;
    room.scale.setScalar(roomScale);
    room.position.copy(p).addScaledVector(eyeRoom,-roomScale);
    const floorY=room.position.y-76*roomScale;
    view.far=1750*roomScale;
    view.updateProjectionMatrix();
    for(const lamp of lights)lamp.quaternion.copy(view.quaternion);
    const height=p.y-deck.position.y;
    const r=deckRadius*(1+explode*.64);
    deck.visible=height>.03&&!isolated;
    deck.scale.set(r,1,r);trim.scale.y=r;catcher.scale.setScalar(r);
    base.scale.set(r/rr,1,r/rr);
    base.visible=!isolated;
    const d=p.distanceTo(deck.position)/r;
    windowPane.visible=!deck.visible&&d>.54;
    windowPane.material.opacity=Math.min(1,Math.max(0,(d-.54)/.8));
    framing.value.set(deck.position.x,deck.position.y,deck.position.z,r);
    extension.value=deck.position.y-floorY-span;
    catcher.visible=deck.visible&&renderer.shadowMap.enabled;
    contact.visible=explode<.01;
    const clip=renderer.clippingPlanes,clear=renderer.autoClear;
    try {
      renderer.clippingPlanes=[];
      cull(view);
      renderer.render(world,view);
      renderer.clippingPlanes=clip;
      renderer.autoClear=false;
      renderer.clearDepth();
      renderer.render(scene,camera);
    } finally {renderer.clippingPlanes=clip;renderer.autoClear=clear;}
  }
  // Кубическая карта строится в центре настоящего зала. Шесть направлений
  // обновляются при смене света. В цикле облёта дополнительных проходов нет.
  let target=null,captured=null;
  function* expose(renderer,force=false){
    if(tier<2||!THREE.WebGLCubeRenderTarget)return;
    if(!force&&captured===night&&target)return;
    const n=tier===3?256:128;
    if(!target)target=new THREE.WebGLCubeRenderTarget(n,{generateMipmaps:true,
      minFilter:THREE.LinearMipmapLinearFilter,format:THREE.RGBAFormat});
    const probe=new THREE.CubeCamera(.1,1700,target);
    probe.position.copy(deck.position);probe.position.y+=21;
    probe.updateMatrixWorld();
    const clip=renderer.clippingPlanes,old=renderer.getRenderTarget();
    const prev=room.position.clone(),k=room.scale.x;
    const deckOn=deck.visible,baseOn=base.visible;
    try{
      room.position.set(0,0,0);room.scale.setScalar(1);
      deck.visible=true;base.visible=false;
      renderer.clippingPlanes=[];
      // Для каждого направления обновляем mip-цепочку только после шестой грани.
      for(let i=0;i<6;i++){
        target.texture.generateMipmaps=i===5;
        cull(probe.children[i]);
        renderer.setRenderTarget(target,i);
        renderer.render(world,probe.children[i]);
        renderer.setRenderTarget(old);
        yield 80.5+(i+1)*.21;
      }
      captured=night;
    }finally{
      renderer.clippingPlanes=clip;
      renderer.setRenderTarget(old);
      room.position.copy(prev);room.scale.setScalar(k);
      deck.visible=deckOn;base.visible=baseOn;
      for(const o of clusters)o.visible=true;
      target.texture.generateMipmaps=true;
    }
  }
  function reflection(renderer,force=false){
    for(const step of expose(renderer,force)){ /* пересвет при смене дня и ночи */ }
    return target?.texture;
  }
  function dispose(){
    target?.dispose();
    finishTile?.dispose();
    const used=new Set();
    world.traverse(o=>{
      for(const v of [o.geometry,o.material?.map,o.material]){
        if(!v || used.has(v))continue;
        v.dispose();used.add(v);
      }
    });
  }
  function stats(){
    let meshes=0, triangles=0;
    world.traverse(o=>{if(o.isMesh){meshes++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;}});
    return {night,meshes,triangles,clusters:clusters.length,submitted:clusters.filter(o=>o.visible).length,reflectionSize:target?.width||0,deckVisible:deck.visible,deckRadius,y:deck.position.y,eye:view.position.toArray(),roomEye:eyeRoom.toArray(),floorY:room.position.y-76*room.scale.y,standAlpha:base.visible?skin.material.opacity:0,lightMode:!!lightMode};
  }
  function* prepare(renderer,dark=false){
    setNight(dark);
    const maps=new Set();
    world.traverseVisible(o=>{if(o.material?.map)maps.add(o.material.map);});
    let n=0;
    if(tier)maps.add(fineFinish());
    for(const t of maps){renderer.initTexture?.(t);yield 79+.74*++n/maps.size;}
    if(renderer.compile){
      // Не блокируем интерфейс компиляцией всех вариантов материалов за раз.
      const samples=new Map(),sample=new THREE.Scene();
      sample.fog=world.fog;
      world.traverseVisible(o=>{
        if(!o.isMesh)return;
        const m=o.material;
        const id=[m.type,m.customProgramCacheKey(),m.vertexColors,!!m.map,m.side,m.blending,m.fog,m.alphaTest].join('|');
        if(!samples.has(id))samples.set(id,new THREE.Mesh(o.geometry,m));
      });
      let i=0;
      for(const m of samples.values()){
        sample.add(m);renderer.compile(sample,view);sample.remove(m);
        yield 79.74+.74*++i/samples.size;
      }
    }
    if(tier>=2)yield* expose(renderer);
    else{
      // На экономичных профилях прогреваем фон на маленьком окне.
      // Верное соотношение камеры будет вычислено в paint.
      view.position.set(12,40,90);view.lookAt(0,0,0);
      const size=new THREE.Vector4();renderer.getViewport(size);
      renderer.setViewport(0,0,Math.min(128,size.z),Math.min(80,size.w));
      try{cull(view);renderer.render(world,view);}
      finally{renderer.setViewport(size);}
      yield 81;
    }
  }
  return {fit,setNight,paint,dispose,catcher,stats,prepare,reflection};
};
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/hangar.js");
