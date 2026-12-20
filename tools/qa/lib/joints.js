/* 1.38. Аудит стыков и крепежа: инженерная логика узлов, которую не видят проверки геометрии.
   window.__qxJoints() → {stats, byKind, findings:[{kind, part, feature, p, detail}]}
   Крепёж ищется по геометрии — шестигранные головки и гайки, стержни и шайбы на их оси, в том числе экземпляры
   InstancedMesh, — и по признакам (screw/bolt/nut/washer). Правила:
     floating      — головка или гайка не опирается ни торцом на деталь, ни резьбой на стержень (висит в воздухе);
     cutsInto      — тело головки, гайки или шайбы заходит в чужую деталь (гайка врезается в обечайку);
     boltGap       — на стянутом участке болта воздух: детали стыка не прилегают или болт идёт мимо деталей;
     tipOut        — винт без гайки выходит из резьбовой детали в воздух (конец торчит);
     clampsOne     — болт проходит только через одну деталь и ничего не стягивает;
     partsOverlap  — стянутые болтом детали входят одна в другую (фланец утоплен в корпус);
     gasketExposed — прокладка или кольцо уплотнения не зажато с двух противоположных сторон;
     gasketDouble  — две прокладки на одной оси вплотную или внахлёст в общем кольцевом поясе (на стык — одна);
     flangeOpen    — ни один торец фланца не закрыт ответной деталью;
     flangeClash   — тело фланца входит в чужую деталь, не соосную с ним (фланец бокового патрубка во фланце торца);
     emptyHoles    — в отверстиях фланца под крепёж нет крепежа.
   Правила стержня (boltGap…partsOverlap) — только для болтов: помеченных признаком или стоящих рядом (≥ 3 одинаковых
   в одной плоскости — фланцевый круг, ряд). Одиночные шестигранники фитингов, вводов и разъёмов проверяются на опору
   и врезание. Гайка на своей резьбе (соосное тело тоньше гайки внутри неё) врезанием не считается.
   Отметки на детали (userData, наследуются от группы): jointAudit = 'skip:<причина>' — не проверять;
   jointGap = '<причина>' — стержень законно проходит через зазор (замок хомута); countersunk = true — потайная головка
   в зенковке своей детали. */
(function(){
  const T = THREE;
  const shown = o => { for(let n = o; n; n = n.parent) if(!n.visible) return false; return true; };
  const tagOf = (o, k) => { for(let n = o; n; n = n.parent) if(n.userData && n.userData[k] !== undefined) return n.userData[k]; return ''; };
  const partOf = o => tagOf(o, 'part') || '?';
  const skipOf = o => { const s = tagOf(o, 'jointAudit'); return typeof s === 'string' && s.startsWith('skip') ? s : ''; };
  const FASTENER = /screw|bolt|stud|nut(?!rient)|washer|rivet/i, NOT_FASTENER = /thread|lead ?screw|crank|guideRod|shield|socket/i;
  const GASKET = /[Gg]asket|ORing|oRing|O-ring|o-ring|[Ss]eal(?!ed)/, NOT_GASKET = /tipSeal|scrollTip|bellows|sealant/i;
  const FLANGE = /flange/i, NOT_FLANGE = /syringeFlange|weldStub|flangeless/i, DECOR = /socket(?!Screws)|knob|handle|handwheel|marker|stencil|dial|label|print/i;

  /* ---------- геометрия: ось (по нормалям торцов), радиус, высота, отверстия ---------- */
  const geoCache = new Map();
  // Полая призма из QXConnections.pin задаётся замкнутым прямоугольным
  // профилем. Из-за усреднения нормалей у длинной шестигранной стойки
  // самой частой парой могут оказаться боковые грани. Ось и отверстие
  // определяем по фактическим кольцам вершин, включая поворот геометрии.
  function tubularInfo(g){
    if(g.type!=='LatheGeometry')return null;
    const {points,segments:n,phiLength}=g.parameters||{},verts=g.attributes.position;
    if(!points||points.length!==5||n<6||Math.abs(phiLength-2*Math.PI)>1e-6||verts.count!==5*(n+1))return null;
    const v=(j,k)=>new T.Vector3().fromBufferAttribute(verts,5*j+k);
    const low=new T.Vector3(),high=new T.Vector3();
    for(let j=0;j<n;j++){low.add(v(j,1));high.add(v(j,2));}
    low.divideScalar(n);high.divideScalar(n);
    const axis=high.clone().sub(low),h=axis.length(),R=v(0,1).distanceTo(low),rIn=v(0,0).distanceTo(low);
    if(!(h>1e-6&&rIn>1e-6&&R>rIn))return null;
    axis.divideScalar(h);
    const tolerance=1e-5*Math.max(1,R,h);
    for(let j=0;j<=n;j++){
      const u=v(j%n,1).sub(low);
      if(Math.abs(u.length()-R)>tolerance||Math.abs(u.dot(axis))>tolerance)return null;
      u.normalize();
      for(let k=0;k<5;k++){
        const center=k===2||k===3?high:low,r=k===1||k===2?R:rIn;
        if(v(j,k).distanceTo(center.clone().addScaledVector(u,r))>tolerance)return null;
      }
    }
    return {axis,h,R,c:low.clone().lerp(high,.5),hex:n===6,rIn,type:g.type,holes:[]};
  }
  // У точёных болтов и гаек с фасками нет parameters.radialSegments.
  // Для тел генератора fastener ось профиля — Y. Снимаем огибающую с
  // треугольников до перехода в мировые координаты. Размеры из userData
  // не подставляем: так проверка замечает и глухую гайку, и короткий стержень.
  const turned = new WeakMap();
  function turnedInfo(o){
    const g=o.geometry, p=g.attributes.position;
    if(!o.isInstancedMesh||g.type!=='BufferGeometry'||!p||g.index)return null;
    if(turned.has(g))return turned.get(g);
    const socket=o.userData.socketScrews;
    const role=o.userData.fastener?.role;
    // Старые кольца boltRing без маркировки содержат только головки.
    if(!role&&!socket&&p.count!==24*8*3)return null;
    const eps=1e-5,rows=new Map(),axis=new T.Vector3(0,1,0);
    let lo=Infinity,hi=-Infinity,rIn=Infinity,R=0;
    const envelope=new Map();
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z);
      hi=Math.max(y,hi);lo=Math.min(lo,y);R=Math.max(R,r);rIn=Math.min(rIn,r);
      rows.set(y,Math.max(rows.get(y)||0,r));
      if(r>eps){
        const a=Math.atan2(x,z)*12/Math.PI;
        if(Math.abs(a-Math.round(a))>eps)return null;
        const j=(Math.round(a)+24)%24;
        envelope.set(j,Math.max(envelope.get(j)||0,r));
      }
    }
    if(!(hi-lo>eps&&R>rIn&&envelope.size===24))return null;
    const radii=Array.from({length:24},(_,i)=>envelope.get(i));
    const apex=radii.indexOf(R),flat=R*Math.cos(Math.PI/6);
    const hex=radii.every((r,j)=>Math.abs(r-flat/Math.cos(((j-apex+24)%4-2)*Math.PI/12))<eps);
    const round=radii.every(r=>Math.abs(r-R)<eps);
    if(!hex&&!round||!role&&!socket&&!hex)return null;
    const info={axis,c:new T.Vector3(0,(lo+hi)/2,0),h:hi-lo,R,rIn,hex,type:g.type,holes:[],role};
    if(socket){
      // У цельного винта общая сетка. Торец опоры — первая ступень
      // от цилиндрического стержня к головке большего диаметра.
      const levels=[...rows].sort((a,b)=>a[0]-b[0]);
      const step=levels.findIndex(([,r])=>r>R*.8);
      if(!round||step<2)return null;
      const y=levels[step][0],r=levels[step-1][1];
      if(!(r>eps&&y-lo>2*r&&hi>y))return null;
      info.socket={r,y,lo,hi};
    }
    turned.set(g,info);
    return info;
  }
  function geoInfo(g){
    if(geoCache.has(g.uuid)) return geoCache.get(g.uuid);
    const tube=tubularInfo(g);
    if(tube){geoCache.set(g.uuid,tube);return tube;}
    if(!g.boundingBox) g.computeBoundingBox();
    const bb = g.boundingBox, size = bb.getSize(new T.Vector3()), c = bb.getCenter(new T.Vector3());
    let axis = g.type === 'TorusGeometry' ? new T.Vector3(0, 0, 1) : null;     /* у тора нет плоских граней — ось по нормалям не найти */
    const nrm = g.attributes && g.attributes.normal;
    if(!axis && nrm && nrm.count < 20000){
      const buckets = new Map();
      for(let i = 0; i < nrm.count; i++){
        const x = nrm.getX(i), y = nrm.getY(i), z = nrm.getZ(i), k = Math.round(x*50) + ',' + Math.round(y*50) + ',' + Math.round(z*50);
        if(x*x+y*y+z*z<.5)continue;   // вырожденная грань без нормали не задаёт ось
        const b = buckets.get(k); if(b) b.n++; else buckets.set(k, {n:1, v:[x, y, z]});
      }
      let best = null;
      for(const [k, b] of buckets){
        const o = buckets.get(k.split(',').map(s => -(+s)).join(','));
        if(!o) continue;
        const score = Math.min(b.n, o.n);
        if(!best || score > best.score) best = {score, v:b.v};
      }
      if(best && best.score >= 4) axis = new T.Vector3(...best.v).normalize();
    }
    if(!axis){ const d = [size.x, size.y, size.z], i = d.indexOf(Math.min(...d)); axis = new T.Vector3(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0); }
    const ax = new T.Vector3(Math.abs(axis.x), Math.abs(axis.y), Math.abs(axis.z));
    const h = ax.dot(size), R = Math.max(size.x*Math.sqrt(Math.max(0, 1 - ax.x*ax.x)), size.y*Math.sqrt(Math.max(0, 1 - ax.y*ax.y)), size.z*Math.sqrt(Math.max(0, 1 - ax.z*ax.z)))/2;
    const p = g.parameters || {};
    let hex = false, rIn = 0;
    if(g.type === 'CylinderGeometry') hex = p.radialSegments === 6 && !p.openEnded;
    if(g.type === 'ExtrudeGeometry'){
      const sh = Array.isArray(p.shapes) ? p.shapes[0] : p.shapes;
      if(sh){
        const cv = sh.curves || [];
        hex = cv.length === 6 && cv.every(q => q.type === 'LineCurve');
        for(const hole of sh.holes||[]){
          const arcs=hole.curves||[],hc=arcs[0];
          if(hc?.xRadius&&Math.hypot(hc.aX||0,hc.aY||0)<1e-3)rIn=Math.max(rIn,hc.xRadius);
          else if(hex&&arcs.length>=12&&arcs.every(q=>q.type==='LineCurve')){
            const radius=hc.v1.length();
            if(arcs.every(q=>Math.abs(q.v1.length()-radius)<1e-6))rIn=Math.max(rIn,radius);
          }
        }
      }
    }
    if(g.type === 'RingGeometry') rIn = p.innerRadius;
    if(g.type === 'TorusGeometry') rIn = p.radius - p.tube;
    const holes = [];
    if(g.type === 'ExtrudeGeometry'){
      const sh = Array.isArray(p.shapes) ? p.shapes[0] : p.shapes;
      for(const hole of (sh && sh.holes) || []){ const cv = hole.curves && hole.curves[0]; if(cv && cv.xRadius && Math.hypot(cv.aX, cv.aY) > 1e-3) holes.push({x:cv.aX, y:cv.aY, r:cv.xRadius}); }
    }
    const info = {axis, h, R, c, hex, rIn, type:g.type, holes: holes.length >= 3 ? holes : []};
    geoCache.set(g.uuid, info);
    return info;
  }

  /* ---------- элементы: меши и отдельные экземпляры с мировыми осью, центром, размерами ---------- */
  function placeOf(o, i){
    const W = new T.Matrix4();
    if(o.isInstancedMesh){ const M = new T.Matrix4(); o.getMatrixAt(i, M); W.multiplyMatrices(o.matrixWorld, M); } else W.copy(o.matrixWorld);
    /* масштаб меша может быть неравномерным (удлинённый стержень): высота — по оси, радиусы — поперёк оси */
    const gi = turnedInfo(o)||geoInfo(o.geometry), e = W.elements, m3 = v => new T.Vector3(e[0]*v.x + e[4]*v.y + e[8]*v.z, e[1]*v.x + e[5]*v.y + e[9]*v.z, e[2]*v.x + e[6]*v.y + e[10]*v.z);
    const la = gi.axis, pu = Math.abs(la.x) < 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0), u = pu.addScaledVector(la, -pu.dot(la)).normalize(), v = la.clone().cross(u);
    const sAx = m3(la).length(), sPerp = Math.max(m3(u).length(), m3(v).length());
    return {W, gi, axis: gi.axis.clone().transformDirection(W), c: gi.c.clone().applyMatrix4(W), R: gi.R*sPerp, h: gi.h*sAx, rIn: gi.rIn*sPerp};
  }
  function elements(A){
    const els = [], objs = [];
    A.traverse(o => {
      if(!o.isMesh || !shown(o) || !o.geometry) return;
      objs.push(o);
      const n = o.isInstancedMesh ? o.count : 1, feature = o.userData.feature || '';
      for(let i = 0; i < n; i++){
        const pl = placeOf(o, o.isInstancedMesh ? i : 0);
        els.push({o, i: o.isInstancedMesh ? i : -1, ...pl, feature, name: o.name || '', part: partOf(o), skip: skipOf(o),
                  csk: !!tagOf(o, 'countersunk'), gapOK: tagOf(o, 'jointGap') || '', bored: !!(o.userData.bore || o.userData.hollowBox)});
      }
    });
    return {els, objs};
  }

  /* ---------- ускоритель: сетка габаритов ---------- */
  function grid(objs){
    const cell = 1.5, map = new Map(), boxes = new Map(), key = (x, y, z) => x + ',' + y + ',' + z;
    const M = new T.Matrix4(), W = new T.Matrix4(), b = new T.Box3();
    for(const o of objs){
      const box = new T.Box3();
      if(!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      if(o.isInstancedMesh){ for(let i = 0; i < o.count; i++){ o.getMatrixAt(i, M); W.multiplyMatrices(o.matrixWorld, M); box.union(b.copy(o.geometry.boundingBox).applyMatrix4(W)); } }
      else box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
      boxes.set(o, box);
      const lo = box.min.clone().divideScalar(cell).floor(), hi = box.max.clone().divideScalar(cell).floor();
      if((hi.x - lo.x + 1)*(hi.y - lo.y + 1)*(hi.z - lo.z + 1) > 4000){ (map.get('big') || map.set('big', []).get('big')).push(o); continue; }
      for(let x = lo.x; x <= hi.x; x++) for(let y = lo.y; y <= hi.y; y++) for(let z = lo.z; z <= hi.z; z++){ const k = key(x, y, z); (map.get(k) || map.set(k, []).get(k)).push(o); }
    }
    return {boxes, near(lo, hi){
      const s = new Set(map.get('big') || []), a = lo.clone().divideScalar(cell).floor(), z2 = hi.clone().divideScalar(cell).floor();
      for(let x = a.x; x <= z2.x; x++) for(let y = a.y; y <= z2.y; y++) for(let z = a.z; z <= z2.z; z++) for(const o of (map.get(key(x, y, z)) || [])) s.add(o);
      return [...s];
    }};
  }

  /* ---------- лучи и «точка внутри тела» ---------- */
  const rc = new T.Raycaster();
  function ray(G, p, d, far, excl){
    const q = p.clone().addScaledVector(d, far), lo = p.clone().min(q).subScalar(1e-4), hi = p.clone().max(q).addScalar(1e-4), bx = new T.Box3(lo, hi);
    const cand = G.near(lo, hi).filter(o => G.boxes.get(o).intersectsBox(bx));
    if(!cand.length) return null;
    rc.set(p, d); rc.near = 0; rc.far = far;
    for(const h of rc.intersectObjects(cand, false)) if(!excl(h.object, h.object.isInstancedMesh ? h.instanceId : -1)) return h;
    return null;
  }
  const DIRS = [new T.Vector3(.577,.577,.577), new T.Vector3(-.6,.3,.74).normalize(), new T.Vector3(.2,-.9,.39).normalize()];
  function closedSolid(o){
    const g = o.geometry, t = g.type, p = g.parameters || {};
    if(turnedInfo(o))return true;
    if(t === 'CylinderGeometry') return !p.openEnded;
    if(t === 'BoxGeometry' || t === 'ExtrudeGeometry') return true;
    if(t === 'SphereGeometry') return p.phiLength >= 2*Math.PI - 1e-6 && p.thetaLength >= Math.PI - 1e-6;
    if(t === 'TorusGeometry') return p.arc >= 2*Math.PI - 1e-6;
    if(t === 'LatheGeometry'){ const pts = p.points || []; return pts.length > 2 && pts[0].distanceTo(pts[pts.length - 1]) < 1e-6 && (p.phiLength ?? 2*Math.PI) >= 2*Math.PI - 1e-6; }
    if(g.userData && g.userData.csg) return true;            /* 1.40: тела QXCSG замкнуты по построению */
    return !!(o.userData && (o.userData.wallRole === 'closedPipe' || o.userData.saddle || o.userData.closedSolid || o.userData.closedSweep));
  }
  const tmpMesh = new T.Mesh();
  function insideObj(o, inst, p){
    let mesh = o;
    if(o.isInstancedMesh){ const M = new T.Matrix4(); o.getMatrixAt(inst, M); tmpMesh.geometry = o.geometry; tmpMesh.material = o.material; tmpMesh.matrixWorld.multiplyMatrices(o.matrixWorld, M); mesh = tmpMesh; }
    let odd = 0;
    for(const d of DIRS){
      rc.set(p, d); rc.near = 0; rc.far = 1e4;
      const hs = rc.intersectObject(mesh, false);
      let n = 0, last = -1; for(const x of hs){ if(Math.abs(x.distance - last) > 1e-6){ n++; last = x.distance; } }
      if(n % 2) odd++;
    }
    return odd >= 2;
  }
  function containers(G, p, excl){
    const out = [];
    for(const o of G.near(p, p)){
      if(!G.boxes.get(o).containsPoint(p) || !closedSolid(o)) continue;
      if(o.isInstancedMesh){
        const M = new T.Matrix4(), W = new T.Matrix4(), b = new T.Box3();
        for(let i = 0; i < o.count; i++){
          if(excl(o, i)) continue;
          o.getMatrixAt(i, M); W.multiplyMatrices(o.matrixWorld, M);
          if(b.copy(o.geometry.boundingBox).applyMatrix4(W).containsPoint(p) && insideObj(o, i, p)) out.push({o, i});
        }
      } else if(!excl(o, -1) && insideObj(o, -1, p)) out.push({o, i:-1});
    }
    return out;
  }
  const perp = a => { const t = Math.abs(a.x) < .9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0); const u = t.cross(a).normalize(); return [u, a.clone().cross(u).normalize()]; };
  /* касание: точка сразу за торцом внутри чужого тела (деталь утоплена) или луч упирается в деталь */
  function contact(G, p, d, far, excl){
    const q = p.clone().addScaledVector(d, 0.007);
    if(containers(G, q, excl).length) return true;
    if(ray(G, p, d, far, excl)) return true;
    const [u, v] = perp(d);                        /* стенка или кромка вплотную к точке за торцом */
    for(const w of [u, v, u.clone().negate(), v.clone().negate()]) if(ray(G, q, w, 0.012, excl)) return true;
    return false;
  }

  /* ---------- пакеты крепежа ---------- */
  function stacks(els){
    // При оценке хода цельного винта отсчёт идёт от подголовника.
    // Обе части ссылаются на один экземпляр, чтобы не считать его
    // собственной преградой при трассировке луча.
    els=els.flatMap(e=>{
      const s=e.gi.socket;
      if(!s)return [e];
      const part=(role,a,b,r)=>{
        const center=new T.Vector3(0,(a+b)/2,0);
        const gi={...e.gi,c:center,h:b-a,R:r,rIn:0,role,socket:null};
        return {...e,gi,c:center.clone().applyMatrix4(e.W),h:e.h*gi.h/e.gi.h,R:e.R*r/e.gi.R,rIn:0};
      };
      return [part('shaft',s.lo,s.y,s.r),part('cap',s.y,s.hi,e.gi.R)];
    });
    const tagged = e => e.gi.role==='cap'||FASTENER.test(e.feature + ' ' + e.name) && !NOT_FASTENER.test(e.feature + ' ' + e.name);
    // У полого поперечно просверленного болта стержень получается
    // вычитанием тел. Считаем его стержнем только при наличии отдельной
    // соосной головки с торцом на конце стержня.
    const shapedShanks=new Set();
    for(const e of els){
      if(e.skip||e.gi.type!=='BufferGeometry'||!tagged(e)||!/bolt$/i.test(e.feature)||e.h<2.6*e.R)continue;
      const mate=els.find(q=>{
        if(q.skip||q.part!==e.part||!q.gi.hex||q.R<=e.R||Math.abs(q.axis.dot(e.axis))<.998)return false;
        const d=q.c.clone().sub(e.c),t=d.dot(e.axis);
        return Math.abs(Math.abs(t)-(q.h+e.h)/2)<.002&&d.addScaledVector(e.axis,-t).length()<.002;
      });
      if(mate)shapedShanks.add(e);
    }
    const longCyl = e => shapedShanks.has(e)||((e.gi.role==='shaft'||e.gi.type === 'CylinderGeometry') && !e.gi.hex && e.R <= 0.8 && e.h >= 1.8*e.R);
    const thin = e => !e.gi.hex && e.R <= 1.6 && e.h <= 0.35*e.R && (e.gi.type === 'CylinderGeometry' || e.rIn > 0);
    const anchors = els.filter(e => !e.skip && e.R <= 2.0 && !DECOR.test(e.feature + ' ' + e.name) && ((e.gi.hex && e.h <= 2.6*e.R && e.R >= 0.04) || (tagged(e) && !longCyl(e) && !thin(e))));
    const shankC = els.filter(e => !e.skip && longCyl(e)), washC = els.filter(e => !e.skip && thin(e));
    const parent = new Map(), find = e => { while(parent.get(e) !== e){ parent.set(e, parent.get(parent.get(e))); e = parent.get(e); } return e; };
    const union = (a, b) => { parent.has(a) || parent.set(a, a); parent.has(b) || parent.set(b, b); parent.set(find(a), find(b)); };
    const coax = (a, b, tolR) => {
      if(Math.abs(a.axis.dot(b.axis)) < 0.998) return false;
      const d = b.c.clone().sub(a.c), t = d.dot(a.axis), off = d.clone().addScaledVector(a.axis, -t).length();
      return off < tolR && Math.abs(t) < (a.h + b.h)/2 + 0.02;
    };
    // Совпадения осей недостаточно. Цилиндр, заканчивающийся в плоскости
    // торца полой втулки, не образует с ней крепёжную пару, если весь
    // его торец лежит в отверстии и не касается материала. В частности,
    // съёмные вкладыши PG7 заканчиваются в манжете. Проверки самих
    // отверстий, посадки и контактов продолжает выполнять геометрический аудит.
    const fitsStack=(a,s)=>{
      if(!coax(a,s,.12*a.R))return false;
      if(tagged(s)||!a.rIn||a.rIn<=s.R)return true;
      const d=s.c.clone().sub(a.c),projection=d.dot(a.axis);
      if((a.h+s.h)/2-Math.abs(projection)>1e-6)return true;
      const offset=d.addScaledVector(a.axis,-projection).length();
      return offset+s.R>=a.rIn-1e-6;
    };
    for(const a of anchors) parent.set(a, a);
    for(const a of anchors){
      for(const s of shankC) if(s.R < 0.95*a.R && fitsStack(a,s)) union(a, s);
      for(const w of washC) if(w.R > 0.5*a.R && w.R < 1.8*a.R && coax(a, w, 0.12*a.R)) union(a, w);
      for(const b of anchors) if(b !== a && coax(a, b, 0.12*Math.min(a.R, b.R))) union(a, b);
    }
    for(const s of shankC){ if(!parent.has(s)) continue; for(const w of [...anchors, ...washC]) if(w.R > s.R && fitsStack(w,s)) union(s, w); }
    for(const w of washC) if(!parent.has(w) && tagged(w)) parent.set(w, w);
    const groups = new Map();
    for(const e of parent.keys()){ const r = find(e); (groups.get(r) || groups.set(r, []).get(r)).push(e); }
    const boltTag = e => /screw|bolt|stud/i.test(e.feature + ' ' + e.name) && !NOT_FASTENER.test(e.feature + ' ' + e.name);
    const St = [...groups.values()].map(list => ({list, tagged: list.some(boltTag),
      shank: list.filter(e => shankC.includes(e)).sort((a, b) => b.h - a.h)[0] || null,
      heads: list.filter(e => anchors.includes(e)), washers: list.filter(e => washC.includes(e))}));
    /* ряд или круг одинаковых болтов в одной плоскости — значит, это крепёж стыка, а не фитинг */
    const pat = new Map();
    for(const st of St){
      if(!st.shank) continue;
      const a = st.shank.axis.clone(); if(a.x + a.y*1e-3 + a.z*1e-6 < 0) a.negate();
      const k = a.toArray().map(x => x.toFixed(2)).join(',') + '|' + st.shank.R.toFixed(3) + '|' + st.shank.h.toFixed(2) + '|' + (st.shank.c.dot(a)/0.05).toFixed(0);
      (pat.get(k) || pat.set(k, []).get(k)).push(st);
    }
    for(const list of pat.values()) if(list.length >= 3) for(const st of list) st.pattern = true;
    return St;
  }

  // У сквозного болта ось отверстия должен занимать стержень.
  // Головка или гайка с другой стороны за него не засчитывается.
  function pinsOf(stacks){
    return stacks.map(st=>st.shank||st.heads.find(f=>!f.o.userData.fastener)).filter(Boolean);
  }
  function occupied(pins,e,hl){
    const hp=new T.Vector3(hl.x,hl.y,e.gi.c.z).applyMatrix4(e.W);
    return pins.some(f=>{
      const d=hp.clone().sub(f.c),t=d.dot(f.axis);
      if(Math.abs(f.axis.dot(e.axis))<=.99)return false;
      const off=d.addScaledVector(f.axis,-t).length();
      if(f.gi.role==='shaft')return off+f.R<=hl.r+1e-4&&Math.abs(t)+e.h/2<=f.h/2+.002;
      return off<hl.r*1.2&&Math.abs(t)<f.h/2+e.h+.5;
    });
  }
  function audit(){
    const A = _qx3d.getAssembly(); A.updateMatrixWorld(true);
    const {els, objs} = elements(A);
    const sides = new Map();
    for(const o of objs){ const ms = Array.isArray(o.material) ? o.material : [o.material]; for(const m of ms) if(m && !sides.has(m)){ sides.set(m, m.side); m.side = T.DoubleSide; } }
    const G = grid(objs), findings = [], stats = {elements:els.length, stacks:0, bolts:0, fittingsAndSingles:0, gaskets:0, flanges:0, holesChecked:0};
    const rec = (kind, e, p, detail) => findings.push({kind, part:e.part, feature:e.feature || e.name, p:p.toArray().map(v => +v.toFixed(3)), detail});
    const nameOf = o => partOf(o) + '/' + (o.userData.feature || o.name || o.geometry.type.replace('Geometry', ''));
    const mm = x => +(x*10).toFixed(2);
    try{
      const St = stacks(els);
      stats.stacks = St.length;
      for(const st of St){
        const bolt = st.tagged || st.pattern;
        if(bolt && st.shank) stats.bolts++; else stats.fittingsAndSingles++;
        const own = new Set(st.list.map(e => e.o.uuid + ':' + e.i)), ex = (o, i) => own.has(o.uuid + ':' + (o.isInstancedMesh ? i : -1));
        /* опора и врезание: головки и гайки; шайбы — только у болтов (у фитингов это кольца резьбы и буртики) */
        for(const e of bolt ? [...st.heads, ...st.washers] : st.heads){
          const exSelf = (o, i) => o === e.o && (!o.isInstancedMesh || i === e.i);
          const [u, v] = perp(e.axis), apo = e.gi.hex ? 0.866*e.R : e.R, ro = 0.92*apo;
          /* у болта опора — деталь или шайба, свой стержень опорой не считается; у фитинга «стержень» — корпус,
             на который навёрнута гайка, он и есть опора */
          const sh = bolt && st.shank && st.shank !== e ? st.shank : null;
          const exB = sh ? ((o, i) => exSelf(o, i) || (o === sh.o && (!o.isInstancedMesh || i === sh.i))) : exSelf;
          let rr = Math.max(sh ? sh.R*1.15 : 0, e.rIn*1.1, 0.25*apo); if(rr > 0.8*ro) rr = Math.max(e.rIn*1.1, 0.4*apo);
          /* опора торцом: три пояса радиусов, лучший торец */
          let best = 0;
          for(const sg of [1, -1]) for(const f of [0.15, 0.5, 0.9]){
            const r = rr + f*(ro - rr); let hit = 0;
            for(let k = 0; k < 6; k++){
              const a = k*Math.PI/3 + 0.3, p = e.c.clone().addScaledVector(e.axis, sg*(e.h/2 - 0.003)).addScaledVector(u, r*Math.cos(a)).addScaledVector(v, r*Math.sin(a));
              if(contact(G, p, e.axis.clone().multiplyScalar(sg), 0.04, exB)) hit++;
            }
            best = Math.max(best, hit);
          }
          /* опора резьбой: через гайку проходит стержень/ниппель/трубка */
          let eng = 0;
          if(best < 3) for(const z of [-0.3, 0, 0.3]){
            const p = e.c.clone().addScaledVector(e.axis, z*e.h);
            if(containers(G, p, (o, i) => exSelf(o, i)).length){ eng++; continue; }
            const reach = (e.rIn > 0 ? e.rIn : 0.5*e.R) + 0.02; let n = 0;
            for(let k = 0; k < 6; k++){ const a = k*Math.PI/3, d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)); if(ray(G, p, d, reach, exSelf)) n++; }
            if(n >= 5) eng++;
          }
          if(best < 3 && eng < 2) rec('floating', e, e.c, {faceContacts:best, of:6, Rmm:mm(e.R), hMm:mm(e.h), axis:e.axis.toArray().map(x => +x.toFixed(3))});
          /* врезание: точки в теле головки/гайки внутри чужой детали; соосное тело тоньше гайки — её резьба */
          if(e.csk) continue;
          let cut = 0, by = '';
          const threadOf = c => { const pl = placeOf(c.o, c.i); if(Math.abs(pl.axis.dot(e.axis)) < 0.996) return false; const d = pl.c.clone().sub(e.c), t = d.dot(e.axis); return d.addScaledVector(e.axis, -t).length() < 0.15*e.R && pl.R <= 0.98*apo; };
          for(const f of [0.35, 0.8]) for(let k = 0; k < 6; k++){
            const r = rr + f*(ro - rr), a = k*Math.PI/3 + 0.1, p = e.c.clone().addScaledVector(u, r*Math.cos(a)).addScaledVector(v, r*Math.sin(a));
            const cs = containers(G, p, (o, i) => ex(o, i) || exSelf(o, i)).filter(c => !threadOf(c));
            if(cs.length){ cut++; by = nameOf(cs[0].o); }
          }
          if(cut >= 3) rec('cutsInto', e, e.c, {samples:cut, of:12, by, Rmm:mm(e.R), hMm:mm(e.h)});
        }
        /* стержень болта: стянутый участок, конец винта, число стянутых деталей */
        if(!bolt || !st.shank) continue;
        const s = st.shank, L = s.h, S0 = s.c.clone().addScaledVector(s.axis, -L/2), tOf = e => e.c.clone().sub(S0).dot(s.axis);
        const start = st.heads.filter(e => tOf(e) < L/2), end = st.heads.filter(e => tOf(e) >= L/2);
        if(!start.length && !end.length) continue;
        const wash = st.washers.map(e => ({t:tOf(e), h:e.h}));
        const grow = (x, dir) => { let moved = true, guard = 0; while(moved && guard++ < 8){ moved = false; for(const w of wash){ const near = dir > 0 ? w.t - w.h/2 : w.t + w.h/2; if(Math.abs(near - x) < 0.03){ x = w.t + dir*w.h/2; moved = true; } } } return x; };
        const t0 = start.length ? grow(Math.max(...start.map(e => tOf(e) + e.h/2)), 1) : 0;
        const t1 = end.length ? grow(Math.min(...end.map(e => tOf(e) - e.h/2)), -1) : L;
        const tip = start.length && end.length ? null : (start.length ? 'end' : 'start');
        if(t1 - t0 < 0.05) continue;
        const [u, v] = perp(s.axis), seen = new Map(), cls = []; let overlap = 0;
        for(let t = t0 + 0.02; t <= t1 - 0.01; t += 0.04){
          const p = S0.clone().addScaledVector(s.axis, t), cs = containers(G, p, ex);
          let c = 'air';
          if(cs.length){ c = 'mat'; for(const x of cs) seen.set(x.o.uuid + ':' + x.i, nameOf(x.o)); if(new Set(cs.map(x => nameOf(x.o))).size >= 2) overlap++; }
          else {
            let n = 0; const hits = [];
            for(let k = 0; k < 6; k++){ const a = k*Math.PI/3, d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)); const h = ray(G, p, d, s.R + 0.16, ex); if(h){ n++; hits.push(h); } }
            if(n >= 5){ c = 'hole'; for(const h of hits) seen.set(h.object.uuid + ':' + (h.object.isInstancedMesh ? h.instanceId : -1), nameOf(h.object)); }
          }
          cls.push(c);
        }
        const P = S0.clone().addScaledVector(s.axis, (t0 + t1)/2), dims = {dMm:mm(2*s.R), Lmm:mm(L), axis:s.axis.toArray().map(x => +x.toFixed(3)), cls:cls.map(c => c[0]).join('')};
        const seq = tip === 'start' ? cls.slice().reverse() : cls.slice();          /* от головки к концу */
        let nTail = 0; if(tip) for(let k = seq.length - 1; k >= 0 && seq[k] === 'air'; k--) nTail++;
        const gapOK = st.list.some(e => e.gapOK);
        if(tip && nTail === seq.length) rec('boltGap', s, P, {airMm:+(nTail*0.4).toFixed(1), note:'стержень целиком в воздухе', ...dims});
        else {
          if(tip && nTail*0.04 > 0.15) rec('tipOut', s, P, {airAtTipMm:+(nTail*0.4).toFixed(1), ...dims});
          let run = 0, worst = 0; for(const c of seq.slice(0, seq.length - nTail)){ if(c === 'air'){ run += 0.04; worst = Math.max(worst, run); } else run = 0; }
          if(worst > 0.12 && !gapOK) rec('boltGap', s, P, {airMm:+(worst*10).toFixed(1), ...dims});
        }
        if(seen.size < 2) rec('clampsOne', s, P, {parts:[...new Set(seen.values())], ...dims});
        if(overlap >= 2) rec('partsOverlap', s, P, {samples:overlap, parts:[...new Set(seen.values())], ...dims});
      }
      /* прокладки и кольца: прижаты с двух противоположных сторон — по торцам или по цилиндрам (радиальное уплотнение) */
      const gk = [];
      for(const e of els){
        const nm = e.feature + ' ' + e.name;
        if(e.skip || !GASKET.test(nm) || NOT_GASKET.test(nm)) continue;
        stats.gaskets++; gk.push(e);
        const [u, v] = perp(e.axis), rm = e.rIn > 0 ? (e.rIn + e.R)/2 : 0.85*e.R, exSelf = (o, i) => o === e.o && (!o.isInstancedMesh || i === e.i);
        const side = (dirOf, ptOf) => { let hit = 0; for(let k = 0; k < 8; k++){ const a = k*Math.PI/4 + 0.2, rad = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)); if(contact(G, ptOf(rad), dirOf(rad), 0.1, exSelf)) hit++; } return hit; };
        const top = side(() => e.axis.clone(), rad => e.c.clone().addScaledVector(e.axis, e.h/2 - 0.003).addScaledVector(rad, rm));
        const bot = side(() => e.axis.clone().negate(), rad => e.c.clone().addScaledVector(e.axis, -(e.h/2 - 0.003)).addScaledVector(rad, rm));
        let inner = 0, outer = 0;
        if(e.rIn > 0){
          outer = side(rad => rad.clone(), rad => e.c.clone().addScaledVector(rad, e.R - 0.003));
          inner = side(rad => rad.clone().negate(), rad => e.c.clone().addScaledVector(rad, e.rIn + 0.003));
        }
        if(Math.min(top, bot) < 6 && Math.min(inner, outer) < 6) rec('gasketExposed', e, e.c, {faces:[top, bot], cylinders:[inner, outer], of:8});
      }
      /* одна прокладка на стык: две прокладки на общей оси вплотную или внахлёст при общем кольцевом поясе — двойная */
      for(let a = 0; a < gk.length; a++) for(let b = a + 1; b < gk.length; b++){
        const E = gk[a], F = gk[b];
        if(Math.abs(E.axis.dot(F.axis)) < 0.995) continue;
        const d = F.c.clone().sub(E.c), t = d.dot(E.axis), off = d.addScaledVector(E.axis, -t).length();
        if(off > 0.3*Math.min(E.R, F.R) || Math.abs(t) > (E.h + F.h)/2 + 0.01) continue;
        if(Math.min(E.R, F.R) <= Math.max(E.rIn, F.rIn) + 0.01) continue;        /* концентрические кольца разных поясов */
        stats.gasketPairs = (stats.gasketPairs || 0) + 1;
        rec('gasketDouble', F, F.c, {with:E.part + '/' + (E.feature || E.name), axialMm:mm(Math.abs(t)), radial:[[mm(E.rIn), mm(E.R)], [mm(F.rIn), mm(F.R)]]});
      }
      /* фланцы: торец закрыт ответной деталью; отверстия заняты крепежом; тело фланца не входит в чужие детали */
      const pins = pinsOf(St);
      const stackObjs = new Set(); for(const st of St) for(const x of st.list) stackObjs.add(x.o);
      for(const e of els){
        const nm = e.feature + ' ' + e.name;
        if(e.skip || !FLANGE.test(nm) || NOT_FLANGE.test(nm) || e.R < 0.5) continue;
        stats.flanges++;
        const [u, v] = perp(e.axis), r1 = Math.max(e.rIn, 0.15*e.R), exSelf = (o, i) => o === e.o && (!o.isInstancedMesh || i === e.i);
        let bestFace = 0;
        for(const sg of [1, -1]){
          let hit = 0, n = 0;
          for(const f of [0.5, 0.7, 0.9]) for(let k = 0; k < 8; k++){
            const a = k*Math.PI/4 + 0.15, r = r1 + f*(e.R - r1);
            const p = e.c.clone().addScaledVector(e.axis, sg*(e.h/2 - 0.003)).addScaledVector(u, r*Math.cos(a)).addScaledVector(v, r*Math.sin(a));
            n++; if(contact(G, p, e.axis.clone().multiplyScalar(sg), 0.1, exSelf)) hit++;
          }
          bestFace = Math.max(bestFace, hit/n);
        }
        if(bestFace < 0.6) rec('flangeOpen', e, e.c, {bestFaceCovered:+bestFace.toFixed(2)});
        /* точки в теле фланца: 3 слоя по толщине × 3 радиуса × 12 углов; в счёт — замкнутые детали, кроме крепежа стыков,
           прокладок и деталей на общей оси с фланцем (ответный фланец, вваренная труба, корпус под фланцем) */
        const coax = (o, i)=>{ const pl = placeOf(o, i < 0 ? 0 : i); if(Math.abs(pl.axis.dot(e.axis)) < 0.995) return false; const d = pl.c.clone().sub(e.c); return d.addScaledVector(e.axis, -d.dot(e.axis)).length() < 0.05; };
        const exClash = (o, i)=> exSelf(o, i) || stackObjs.has(o) || GASKET.test((o.userData.feature || '') + ' ' + (o.name || '')) || !!skipOf(o) || coax(o, i);
        let clash = 0; const clashWith = new Set();
        for(const t of [-0.7, 0, 0.7]) for(const f of [0.55, 0.75, 0.95]) for(let k = 0; k < 12; k++){
          const a = (k + 0.5)*Math.PI/6, r = e.rIn + f*(e.R - e.rIn);
          const p = e.c.clone().addScaledVector(e.axis, t*e.h/2).addScaledVector(u, r*Math.cos(a)).addScaledVector(v, r*Math.sin(a));
          if(!insideObj(e.o, e.i, p)) continue;
          const hits = containers(G, p, exClash);
          if(hits.length){ clash++; for(const h of hits) clashWith.add(nameOf(h.o)); }
        }
        if(clash >= 2) rec('flangeClash', e, e.c, {samples:clash, with:[...clashWith].slice(0, 4)});
        if(e.gi.holes.length && !e.o.isInstancedMesh){
          let empty = 0;
          for(const hl of e.gi.holes){
            stats.holesChecked++;
            if(!occupied(pins,e,hl))empty++;
          }
          if(empty) rec('emptyHoles', e, e.c, {empty, of:e.gi.holes.length});
        }
      }
    } finally {
      for(const [m, sd] of sides) m.side = sd;
    }
    const byKind = {}; for(const f of findings) byKind[f.kind] = (byKind[f.kind] || 0) + 1;
    return {stats, byKind, findings};
  }
  window.__qxJoints = audit;
  /* 1.41: внутренности аудита — для проверки доступа инструмента (tools/qa/lib/wrench.js) */
  window.__qxJointsLib = {T, shown, tagOf, partOf, skipOf, geoInfo, placeOf, elements, grid, ray, containers, insideObj, closedSolid, perp, stacks, pinsOf, occupied, contact, FASTENER, NOT_FASTENER, DECOR};
})();
