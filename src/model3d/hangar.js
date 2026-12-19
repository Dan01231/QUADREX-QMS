/* Окружение — отдельный проход WebGL с той же камерой. Размеры, выбор деталей,
   разрез и физическая модель работают только с assemblyGroup. Единица = 10 мм.
   Поверхности пола и стенда рисуются локально. Растровых видов помещения нет. */
window.QXHangar = function createHangar(THREE, lightMode) {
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
    tex.anisotropy = lightMode ? 1 : 4;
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
  function wash(g,x,y,r,ink) {
    const p=g.createRadialGradient(x,y,0,x,y,r);
    p.addColorStop(0,ink);p.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=p;g.fillRect(x-r,y-r,r*2,r*2);
  }
  function grain(g,n,amount) {
    const im=g.getImageData(0,0,n,n), v=im.data;
    for(let i=0;i<v.length;i+=4) {
      const l=(rnd()+rnd()-1)*amount;
      v[i]+=l;v[i+1]+=l;v[i+2]+=l;
    }
    g.putImageData(im,0,0);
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
  const instruments=surface(128,(g,w,h)=>{
    g.fillStyle='#162830';g.fillRect(0,0,w,h);
    g.fillStyle='#273d47';g.fillRect(0,0,w,20);
    g.font='bold 11px Arial';g.fillStyle='#a8d4e3';g.fillText('QX   /   MONITOR',9,14);
    g.fillStyle='#86daba';g.fillRect(218,6,28,7);
    for(let x=10;x<191;x+=15)stroke(g,x,27,x,109,'#42717d',.65);
    for(let y=30;y<115;y+=13)stroke(g,10,y,190,y,'#42717d',.65);
    for(let ch=0;ch<2;ch++){
      g.beginPath();g.lineWidth=1.7;g.strokeStyle=ch?'#f4b352':'#84e0cf';
      for(let x=0;x<178;x++)g.lineTo(10+x,54+ch*29+Math.sin(x*.13+ch*2)*10+Math.sin(x*.27+ch)*3);
      g.stroke();
    }
    for(let j=0;j<6;j++){
      g.fillStyle=j%3?'#98b4bc':'#98dbbb';g.fillRect(205,30+j*13,19+14*rnd(),3);
    }
    g.fillStyle='#527b8b';g.fillRect(10,116,169,4);
  },256);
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
  const paints = [];
  function batch(parent,wall=false) {
    const vertices=[], shades=[], night=[],uvs=[];
    const v=new THREE.Vector3(),mat=new THREE.Matrix4(),quat=new THREE.Quaternion(),pos=new THREE.Vector3(),scale=new THREE.Vector3();
    const up=new THREE.Vector3(0,1,0),dir=new THREE.Vector3(),normal=new THREE.Vector3();
    const cube=new THREE.BoxGeometry(1,1,1),bar=new THREE.CylinderGeometry(.5,.5,1,lightMode?8:14);
    let yaw=0,dx=0,dz=0;
    function orient(a,x=0,z=0){yaw=a;dx=x;dz=z;}
    function append(shape,c,lit=0) {
      const idx=shape.index.array, p=shape.attributes.position, n=shape.attributes.normal, col=color(c);
      const co=Math.cos(yaw),si=Math.sin(yaw);
      for(let i=0;i<idx.length;i++){
        v.fromBufferAttribute(p,idx[i]).applyMatrix4(mat);
        const x=dx+v.x*co+v.z*si,z=dz+v.z*co-v.x*si,y=v.y;
        vertices.push(x,y,z);
        normal.fromBufferAttribute(n,idx[i]).applyQuaternion(quat);
        const ny=normal.y,nz=normal.z*co-normal.x*si,nx=normal.x*co+normal.z*si;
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
      append(round?bar:cube,c,lit);
    }
    function finish() {
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
      const day=new THREE.Float32BufferAttribute(shades,3), dark=new THREE.Float32BufferAttribute(night,3);
      geo.setAttribute('color',day);
      paints.push(on=>{geo.setAttribute('color',on?dark:day);});
      const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,map:metal}));
      mesh.name=wall?'Фермы и оборудование':'Крепёж стенда';
      parent.add(mesh); cube.dispose();bar.dispose();
    }
    return {box,beam,orient,finish};
  }

  const S=lightMode?1024:2048;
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
      g.fillStyle='#dbeffe1e';g.fillRect(i*125,j*180,113,168);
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
  const steel=0x445560, edge=0x81929b, iron=0x24323a, deep=0x111c26, copper=0xce8843;
  const {box,beam,orient,finish}=batch(room,true);
  const signs=[], lights=[];
  const paneTex=surface(256,(g,w,h)=>{
    const p=g.createLinearGradient(0,0,0,h);
    p.addColorStop(0,'#f6ffff');p.addColorStop(.6,'#c1ddeb');p.addColorStop(1,'#708d9f');
    g.fillStyle=p;g.fillRect(0,0,w,h);
    for(let i=0;i<90;i++){g.fillStyle='rgba(66,94,103,'+rnd()*.15+')';g.fillRect(rnd()*w,0,1+rnd()*3,h);}
    grain(g,w,10);
  });
  const lampTex=surface(128,(g,n)=>{
    wash(g,64,64,64,'#ffb66838');wash(g,64,64,33,'#ffbd703b');wash(g,64,64,12,'#ffefa8a1');
  });
  function glow(x,y,z,w,h){
    if(lightMode)return;
    const o=plane(room,w,h,x,y,z,lampTex,0,false,{transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false});
    lights.push(o);
  }
  function booth(x,wide) {
    const width=wide?85:56;
    box(x,-50,45,width,49,38,iron);
    box(x,-24,45,width+3,3,40,edge);
    box(x,-51,64.5,width-3,42,2,wide?0x376175:0x8e4931);
    for(let j=0;j<5;j++){
      box(x,-34-j*8,66,width-5,.85,1.2,deep);
      box(x,-31-j*8,66,16,1.1,1.3,edge);
    }
    for(const s of [-1,1])box(x+s*(width/2-5),-74,52,5,4,18,deep);
    if(!wide){
      box(x,-12,44,32,23,14,steel);
      box(x,-11,52,26,11,2,deep);
      for(let i=0;i<5;i++)box(x-10+i*5,-11,53.5,2.8,2.8,1,i?0x6c969d:0xffbf61,1);
    }else{
      for(const s of [-1,1])box(x+s*(width*.48),9,26,2.5,69,3,steel);
      box(x,41,29,width,4,20,deep);box(x,39,35,width-5,1.6,5,0xffdfa0,1);
      for(let i=0;i<6;i++)box(x-33+i*13,-14,42,11,9+rnd()*9,15,i%2?steel:edge);
    }
  }

  // Разные посты вдоль стен. Провод и шланг заданы пространственной
  // ломаной с круглыми сечениями, а не плоскостью, повёрнутой к камере.
  function line3(points,diameter,paint) {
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
      box(x+29,-11+14*i,68,39,12,1.1,edge);
      box(x+20,-10.5+14*i,69,14,6,1,deep);
      for(let k=0;k<5;k++)box(x+15+2.5*k,-10.5+14*i,69.6,1.7,3.3,.45,k===4?0xef9f48:0x80bdac,1);
      for(let k=0;k<3;k++)flange(x+31+k*6,-10.5+14*i,70,k===2?2.65:1.68,deep);
      box(x+20,-15+14*i,69,19,.7,.9,0x2c494e);
    }
    for(const i of [-1,1]){
      box(x+62*i,5,31,2,48,3,iron);box(x+62*i,29,45,2,3,28,iron);
    }
    box(x,30,60,132,4,11,iron);box(x,27,60,122,1.6,8,0xf9e8b6,1);
    glow(...point(x,26,63),146,62);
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
        if(!lightMode&&i!==0)panels.push(plane(room,6.5,3.25,...point(xx+7,y+hh*.62,78.7),placardTex,a));
      }
    }
    beam(x-48,-67,35,x+48,22,35,2.1,iron);
    beam(x+48,-67,34,x-48,22,34,2.1,iron);
  }

  for(let f=0;f<4;f++){
    const a=f*Math.PI/2,co=Math.cos(a),si=Math.sin(a);
    orient(a,-480*si,-480*co);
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
      for(let j=0;j<6;j++)box(x+56,159+j*6,14,78,3,5,steel);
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
    serviceBooth(side*235,f,a,point);
    serviceRack(-side*256,f,a,point);
    booth(-side*156,true);
    booth(side*387,!!(f%2));
    if(f%2) {booth(-48,false);booth(54,true);}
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
    box(0,337,13,960,8,27,steel);
    for(let j=-4;j<=4;j++){
      const x=j*112;box(x,420,10,12,177,20,iron);
      if(j===4)break;
      box(x+56,411,5,95,99,3,0x374854);
      panels.push(plane(room,88,88,...point(x+56,413,7.5),louverTex,a));
    }
  }
  orient(0);
  // Световые проёмы находятся между фермами. Стёкла, продольные
  // ригели, стеклопакеты и ребристая кровля имеют разную высоту.
  const lid=plane(room,962,962,0,501,0,roofTex);
  lid.rotation.x=Math.PI/2;panels.push(lid);
  box(0,508,0,972,12,972,iron);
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
  const plateTex=surface(lightMode?512:1536,(g,n)=>{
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
  disc.rotation.x=-Math.PI/2;deck.add(disc);
  

  // В раскрытом ракурсе видны нижний обод и силовые рёбра. Опорный узел
  // вынесен из сплошного диска, поэтому за кромкой можно рассмотреть днище.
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
  // Приближение непосредственно к опорной стойке не должно закрашивать кадр.
  // Окраску меняем один раз при переключении освещения.
  const frameMaterials=base.children.map(m=>m.material);
  const frameColors=frameMaterials.map(m=>m.color.clone());

  const bolts=batch(deck);
  for(let i=0;i<48;i++){
    const a=tau*i/48,s=Math.sin(a),c=Math.cos(a);
    bolts.beam(.97*s,0,.97*c,.97*s,.0016,.97*c,.009,iron,true);
    bolts.beam(.97*s,.0016,.97*c,.97*s,.003,.97*c,.005,edge,true);
    bolts.box(.99*s,-.036,.99*c,.07,.007,.006,i%4?deep:0xffbe6b,i%4?0:1,a);
  }
  bolts.finish();
  const trim=deck.children[deck.children.length-1];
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
    night=on;shafts.visible=!on;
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
  const smooth=t=>{const u=Math.min(1,Math.max(0,t));return u*u*(3-2*u);};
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
    const range=Math.hypot(p.x-deck.position.x,p.z-deck.position.z)/r;
    deck.visible=height>.03&&!isolated;
    deck.scale.set(r,1,r);trim.scale.y=r;catcher.scale.setScalar(r);
    base.scale.set(r/rr,(deck.position.y-floorY)/span,r/rr);
    // Сектор непосредственно под столом служит для осмотра снизу.
    // Уводим опоры из поля зрения постепенно, без отсечения всего зала.
    const a=isolated?0:smooth((height+59)/44)*Math.max(smooth((range-1.005)/.22),smooth((height+4)/7));
    base.visible=a>.005;
    for(const mat of frameMaterials){
      const blended=a<.999;
      if(blended!==mat.transparent){mat.transparent=blended;mat.depthWrite=!blended;mat.needsUpdate=true;}
      mat.opacity=a;
    }
    catcher.visible=deck.visible&&renderer.shadowMap.enabled;
    contact.visible=explode<.01;
    const clip=renderer.clippingPlanes,clear=renderer.autoClear;
    try {
      renderer.clippingPlanes=[];
      renderer.render(world,view);
      renderer.clippingPlanes=clip;
      renderer.autoClear=false;
      renderer.clearDepth();
      renderer.render(scene,camera);
    } finally {renderer.clippingPlanes=clip;renderer.autoClear=clear;}
  }
  function dispose(){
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
    return {night,meshes,triangles,deckVisible:deck.visible,deckRadius,y:deck.position.y,eye:view.position.toArray(),roomEye:eyeRoom.toArray(),floorY:room.position.y-76*room.scale.y,standAlpha:base.visible?skin.material.opacity:0,lightMode:!!lightMode};
  }
  return {fit,setNight,paint,dispose,catcher,stats};
};
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/hangar.js");
