/* Пакетная отрисовка неподвижных деталей. Модель с её исходными вершинами —
   единственный источник для выбора, сечений, связей и размеров. Экранная сетка
   живёт отдельно и подменяет только проход отрисовки. */
window.QXSceneDraw = (function(){
  // Сжатие прямых и слабокриволинейных участков. Проверяем каждую образующую
  // внешней и внутренней поверхностей в исходных координатах. Сечение по
  // окружности, торцы, обжимы и сами исходные объекты остаются без изменений.
  function sweepIndices(g,tol){
    const spec=g._qxSweep;
    if(!spec||spec.rows<4)return null;
    const {rows,facets,inner,pipe}=spec,last=rows-1,layers=inner?2:1;
    const src=g.attributes.position.array;
    const stride=facets+(pipe?1:0),ts=layers*facets*6;
    if(pipe ? g.index||g.attributes.position.count!==rows*ts :
       !g.index||g.index.count!==last*ts+2*facets*3*layers)return null;
    // Два расположения вершин. У построителя трубопроводов на шве есть две
    // текстурные координаты, а проводка хранит кольца с общими вершинами.
    const id=pipe ? (i,j,u)=>{
      const edge=j===facets,end=i===last;
      const base=((end?i-1:i)*facets+(edge?j-1:j))*12+u*6;
      return base+(edge?(end?4+u:1+u):(end?2-u:0));
    } : (i,j,u)=>(i+u*rows)*facets+j;
    const cut=new Uint8Array(rows),stack=[0,last];
    cut[0]=cut[last]=1;
    let retained=2,worst=0;
    while(stack.length){
      const b=stack.pop(),a=stack.pop();
      if(b<=a+1)continue;
      let max=0,which=0;
      for(let u=0;u<layers;u++)for(let j=0;j<facets;j++){
        const k=id(a,j,u)*3,f=id(b,j,u)*3;
        const x=src[k],y=src[k+1],z=src[k+2];
        const dx=src[f]-x,dy=src[f+1]-y,dz=src[f+2]-z;
        const inv=1/(dx*dx+dy*dy+dz*dz||1);
        for(let i=a+1;i<b;i++){
          const v=id(i,j,u)*3;
          let X=src[v]-x,Y=src[v+1]-y,Z=src[v+2]-z;
          const t=Math.max(0,Math.min(1,(X*dx+Y*dy+Z*dz)*inv));
          X-=dx*t;Y-=dy*t;Z-=dz*t;
          const d=X*X+Y*Y+Z*Z;
          if(d>max){max=d;which=i;}
        }
      }
      if(max>tol*tol){
        cut[which]=1;retained++;
        stack.push(a,which,which,b);
      }else worst=Math.max(worst,max);
    }
    const ids=new Uint32Array(retained*ts);
    let k=0,start=0;
    for(let i=1;i<rows;i++)if(cut[i]){
      for(let u=0;u<layers;u++)for(let j=0;j<facets;j++){
        const next=(j+1)%stride;
        const a=id(start,j,u),b=id(start,next,u),c=id(i,j,u),d=id(i,next,u);
        if(u){
          ids[k++]=a;ids[k++]=c;ids[k++]=b;
          ids[k++]=b;ids[k++]=c;ids[k++]=d;
        }else{
          ids[k++]=a;ids[k++]=b;ids[k++]=c;
          ids[k++]=b;ids[k++]=d;ids[k++]=c;
        }
      }
      start=i;
    }
    for(let j=last*ts;j<rows*ts;j++)ids[k++]=pipe?j:g.index.array[j];
    return {ids,worst};
  }

  // Соседние вершины сливаются только для уменьшенной копии. Острое ребро
  // сохраняет две нормали даже при общей координате. Тонкие провода ограничивают
  // допустимое смещение своим радиусом. Измеряем фактическую погрешность в мире.
  // На телах вращения оставляем все пояски профиля. Уменьшаем только число
  // секторов, симметрично вокруг оси. Ряды обода и обе крышки цилиндра
  // сохраняют один шаг. Индексы рёбер на шве и текстурные координаты различны.
  function sectors(g,limit){
    const p=g.parameters,lathe=g.type==='LatheGeometry',ring=g.type==='TorusGeometry';
    if(!p||!g.index||(!lathe&&!ring&&g.type!=='CylinderGeometry'))return;
    const n=lathe?p.segments:ring?p.tubularSegments:p.radialSegments;
    const arc=lathe?p.phiLength:ring?p.arc:p.thetaLength;
    if(n<24||n%4||Math.abs(arc-2*Math.PI)>1e-6)return;
    const count=g.attributes.position.count, radius=g.boundingSphere.radius;
    const rows=lathe?count/(n+1):1+(ring?p.radialSegments:p.heightSegments);
    const side=rows*(n+1),top=side+n,bottom=top+2*n+1;
    if(!Number.isInteger(rows)||rows<2||
      (lathe||ring?side!==count:side+(p.openEnded?0:(2*n+1)*((p.radiusTop>0)+(p.radiusBottom>0)))!==count))return;
    // Стрела дуги ограничивает ошибку в координатах объекта. Угловой
    // интервал не больше 30°, деления исходной окружности кратны шагу.
    let step=Math.floor(n/12),sag;
    for(;step>=2;step--){
      if(n%step)continue;
      sag=radius*(1-Math.cos(Math.PI*step/n));
      if(sag<=limit*.46)break;
    }
    if(step<2)return;
    return {worst:sag*sag,shift(i){
      if(lathe)return (Math.floor(i/rows)%step)*rows;
      if(i<side)return (i%(n+1))%step;
      if(i>=bottom)return (i-bottom)%step;
      return i>=top&&i<=top+n?(i-top)%step:0;
    }};
  }

  function compact(T) {
    const normal=new T.Matrix3();
    let size=0, slots, centers, next, remap, vertices, indices, hints;
    function reserve(n){
      if(size>=n)return;
      size=Math.max(256,2**Math.ceil(Math.log2(n)));
      slots=new Uint32Array(size*2);
      centers=new Uint32Array(size);
      next=new Uint32Array(size);
      remap=new Uint32Array(size);
      vertices=new Float32Array(size*8);
      indices=new Uint32Array(size*6);
      hints=new Int32Array(size*3);
    }
    return function record(obj,limit){
      const g=obj.geometry, a=g.attributes;
      const m=obj.matrixWorld, e=m.elements;
      const src=a.position.array, uv=a.uv?.array, ns=a.normal.array;
      const s=g.boundingSphere, unit=m.getMaxScaleOnAxis();
      const sweep=g._qxSweep?sweepIndices(g,Math.min(g._qxSweep.radius*.36,limit*.52/unit)):null;
      const n=a.position.count,ids=sweep?.ids||g.index?.array,count=ids?ids.length:n;
      const radius=s.radius*unit, mid=s.center.clone().applyMatrix4(m);
      const cable=obj.userData.cableRadius;
      const grid=Math.min(limit,radius*.115,cable>0?cable*unit*.5:Infinity);
      const sector=!sweep&&sectors(g,limit/unit);
      const inv=!sweep && !sector && grid>0 && count>=216 ? unit/grid : 0;
      reserve(Math.max(n,Math.ceil(count/6)));
      const length=Math.max(256,2**Math.ceil(Math.log2(n)))*2, mask=length-1;
      slots.fill(0,0,length);
      const mat=normal.getNormalMatrix(m).elements;
      let used=0,k=0,worst=sweep?.worst||sector?.worst||0;
      if(sweep)remap.fill(0xffffffff,0,n);
      for(let z0=0;z0<(sweep?count:n);z0++){
        const i=sweep?ids[z0]:z0;
        if(sweep && remap[i]!==0xffffffff)continue;
        if(sector){
          const back=sector.shift(i);
          if(back){remap[i]=remap[i-back];continue;}
        }
        const j=i*3, x=src[j],y=src[j+1],z=src[j+2];
        const nx=ns[j],ny=ns[j+1],nz=ns[j+2];
        let p=i,tail=0;
        if(inv){
          const u=Math.round(x*inv),v=Math.round(y*inv),w=Math.round(z*inv);
          let h=(Math.imul(u,73856093)^Math.imul(v,19349663)^Math.imul(w,83492791))&mask;
          while(slots[h]){
            const c=(slots[h]-1)*3;
            if(hints[c]===u&&hints[c+1]===v&&hints[c+2]===w)break;
            h=(h+1)&mask;
          }
          if(slots[h]){
            p=slots[h]-1;
            const c=p*3,dx=src[c]-x,dy=src[c+1]-y,dz=src[c+2]-z;
            worst=Math.max(worst,dx*dx+dy*dy+dz*dz);
            tail=p+1;
            while(tail){
              const a=(tail-1)*3;
              if(ns[a]*nx+ns[a+1]*ny+ns[a+2]*nz>.885)break;
              tail=next[tail-1];
            }
            if(tail){remap[i]=remap[tail-1];continue;}
            next[i]=next[p];next[p]=i+1;
          }else{
            slots[h]=i+1;hints[j]=u;hints[j+1]=v;hints[j+2]=w;next[i]=0;
          }
        }
        const t=p*3, px=src[t],py=src[t+1],pz=src[t+2],out=used*8;
        vertices[out]=e[0]*px+e[4]*py+e[8]*pz+e[12];
        vertices[out+1]=e[1]*px+e[5]*py+e[9]*pz+e[13];
        vertices[out+2]=e[2]*px+e[6]*py+e[10]*pz+e[14];
        vertices[out+3]=mat[0]*nx+mat[3]*ny+mat[6]*nz;
        vertices[out+4]=mat[1]*nx+mat[4]*ny+mat[7]*nz;
        vertices[out+5]=mat[2]*nx+mat[5]*ny+mat[8]*nz;
        vertices[out+6]=uv?uv[i*2]:0;
        vertices[out+7]=uv?uv[i*2+1]:0;
        centers[used]=p;
        remap[i]=used++;
      }
      for(let i=0;i<count;i+=3){
        const a=remap[ids?ids[i]:i], b=remap[ids?ids[i+1]:i+1], c=remap[ids?ids[i+2]:i+2];
        if(centers[a]===centers[b]||centers[b]===centers[c]||centers[a]===centers[c])continue;
        indices[k++]=a;indices[k++]=b;indices[k++]=c;
      }
      if(!k)return null;
      return {obj,geo:g,mat:obj.material,initial:m.clone(),mid,radius,bounds:new T.Sphere(mid,radius),error:Math.sqrt(worst)*unit,
        coords:vertices.slice(0,used*8),indices:indices.slice(0,k),included:false,visible:true};
    };
  }

  function keyOf(m){
    // Различия в шероховатости, фактуре и свечении сохраняются.
    return [m.type,m.color.r,m.color.g,m.color.b,m.roughness,m.metalness,
      m.emissive.r,m.emissive.g,m.emissive.b,m.emissiveIntensity,m.envMap?.id,m.envMapIntensity,
      m.side,m.flatShading,m.bumpMap?.id,m.bumpScale,m.roughnessMap?.id,m.opacity,
      m.depthTest,m.depthWrite,m.polygonOffset,m.polygonOffsetUnits,m.polygonOffsetFactor,
      m.fog,m.toneMapped,m.dithering,m.visible].join('|');
  }
  function eligible(o){
    const m=o.material,g=o.geometry,a=g?.attributes;
    return o.isMesh && !o.isInstancedMesh && !o.children.length && o.castShadow && o.receiveShadow &&
      o.renderOrder===0 && m?.type==='MeshStandardMaterial' && !m.map && !m.normalMap && !m.alphaMap &&
      !m.emissiveMap && !m.aoMap && !m.metalnessMap && !m.transparent && !m.vertexColors &&
      !m.wireframe && m.opacity===1 && !m.alphaTest && !m.displacementMap && !m.lightMap &&
      !m.clippingPlanes?.length && !m.polygonOffset && !a?.color &&
      a?.position?.itemSize===3 && a.normal?.itemSize===3 && !a.position.isInterleavedBufferAttribute &&
      !a.normal.isInterleavedBufferAttribute && !a.uv?.isInterleavedBufferAttribute &&
      g.drawRange.start===0 && !Number.isFinite(g.drawRange.count) && o.matrixWorld.determinant()>0;
  }
  function join(T,root,records){
    const n=records.reduce((s,r)=>s+r.coords.length,0);
    const count=records.reduce((s,r)=>s+r.indices.length,0);
    const data=new Float32Array(n), Index=n/8>65534?Uint32Array:Uint16Array;
    const joined=new Index(count);
    let p=0,j=0;
    for(const r of records){
      data.set(r.coords,p);
      const base=p/8;
      for(let k=0;k<r.indices.length;k++)joined[j+k]=base+r.indices[k];
      r.start=j;r.count=r.indices.length;
      j+=r.count;p+=r.coords.length;
      r.coords=r.indices=null;
    }
    const geo=new T.BufferGeometry();
    const attr=new T.InterleavedBuffer(data,8);
    geo.setAttribute('position',new T.InterleavedBufferAttribute(attr,3,0));
    geo.setAttribute('normal',new T.InterleavedBufferAttribute(attr,3,3));
    geo.setAttribute('uv',new T.InterleavedBufferAttribute(attr,2,6));
    const index=new T.BufferAttribute(new Index(count),1);
    index.setUsage(T.DynamicDrawUsage);
    geo.setIndex(index);
    const mat=records[0].mat;
    const mesh=new T.Mesh(geo,mat);
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.frustumCulled=false;
    mesh.matrixAutoUpdate=false;
    mesh.visible=false;
    root.add(mesh);
    return {mesh,mat,records,joined,index};
  }

  function create(T,scene,renderer,source,level){
    const root=new T.Group(),batches=[],hidden=[];
    const view=new T.Frustum(),clip=new T.Matrix4();
    root.name='Экранная сетка';
    root.visible=false;
    scene.add(root);
    const stats={available:false,level,batches:0,parts:0,before:0,after:0,exact:0,drawn:0};
    const cell={low:.24,medium:.17,high:.12,ultra:.085}[level]||.14;
    const tolerance={low:2.5,medium:1.8,high:1.4,ultra:.95}[level]||1.5;
    function* build(){
      const groups=new Map(),convert=compact(T),signatures=new Map();
      const targets=[];
      source.updateMatrixWorld(true);
      source.traverse(o=>{if(!o.userData.moduleHidden&&eligible(o))targets.push(o);});
      let last=performance.now();
      for(const o of targets){
        const g=o.geometry;
        if(!g.boundingSphere)g.computeBoundingSphere();
        const r=convert(o,cell);
        if(!r)continue;
        let key=signatures.get(r.mat);
        if(!key){key=keyOf(r.mat);signatures.set(r.mat,key);}
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(r);
        stats.parts++;
        stats.before+=(g.index?.count||g.attributes.position.count)/3;
        stats.after+=r.indices.length/3;
        if(performance.now()-last>14){
          yield .78*stats.parts/targets.length;
          last=performance.now();
        }
      }
      for(const subset of groups.values()){
        batches.push(join(T,root,subset));
        if(performance.now()-last>14){yield .78+.22*batches.length/groups.size;last=performance.now();}
      }
      stats.available=true;stats.batches=batches.length;
    }
    function update(b){
      let pos=0;
      const id=b.index;
      for(const r of b.records){
        if(!r.included)continue;
        id.array.set(b.joined.subarray(r.start,r.start+r.count),pos);
        pos+=r.count;
      }
      b.mesh.visible=!!pos;
      b.mesh.geometry.setDrawRange(0,pos);
      if(pos){id.updateRange.offset=0;id.updateRange.count=pos;id.needsUpdate=true;}
    }
    function compatible(r,base){
      const mat=r.obj.material;
      return mat===r.mat && mat.visible && !mat.transparent && mat.opacity===1 && !mat.clippingPlanes?.length &&
        (mat===base||(base.visible && !base.transparent && !base.clippingPlanes?.length &&
          mat.opacity===base.opacity && mat.side===base.side && mat.emissiveIntensity===base.emissiveIntensity &&
          mat.emissive.equals(base.emissive) && mat.color.equals(base.color) &&
          mat.roughness===base.roughness && mat.metalness===base.metalness));
    }
    function shown(o){
      for(let n=o;n;n=n.parent)if(!n.visible)return false;
      return true;
    }
    let restoreAuto;
    function begin(camera,motion){
      if(!stats.available)return;
      // Для теста видимости уже нужны мировые матрицы. Не вычисляем их
      // повторно при вызове renderer.render в том же кадре.
      scene.updateMatrixWorld(true);
      restoreAuto=scene.autoUpdate;scene.autoUpdate=false;
      const canvas=renderer.domElement;
      const samples=Math.min(canvas.height,canvas.clientHeight*(motion?1:level==='ultra'?3:2));
      const px=samples*.5/Math.tan(camera.fov*Math.PI/360);
      const minPx=motion?(level==='low' ? .63:.34):level==='low' ? .30:0;
      const limit=tolerance*(motion?1.65:1);
      const eye=camera.position;
      let exact=0,clipped=0;
      view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      for(const b of batches)for(const r of b.records){
        const vis=shown(r.obj);
        if(vis!==r.visible){renderer.shadowMap.needsUpdate=true;r.visible=vis;}
      }
      // Для обновления теней нужны в том числе детали за краем кадра.
      const keepAll=renderer.shadowMap.enabled && renderer.shadowMap.needsUpdate;
      root.visible=true;
      for(const b of batches){
        let changed=false;
        for(const r of b.records){
          const o=r.obj,vis=r.visible;
          if(vis && !keepAll && o.matrixWorld.equals(r.initial) && o.geometry===r.geo &&
             (!view.intersectsSphere(r.bounds)||
              minPx>0&&eye.distanceToSquared(r.mid)>(px*r.radius/minPx+r.radius)**2)){
            o.visible=false;hidden.push(o);clipped++;
            if(r.included){r.included=false;changed=true;}
            continue;
          }
          const threshold=r.radius+r.error*px/limit;
          const use=vis && o.geometry===r.geo && compatible(r,b.mat) &&
            o.matrixWorld.equals(r.initial) && (!r.error||eye.distanceToSquared(r.mid)>threshold*threshold);
          if(use!==r.included){r.included=use;changed=true;}
          if(use){o.visible=false;hidden.push(o);}
          else if(vis)exact++;
        }
        if(changed)update(b);
      }
      stats.exact=exact;stats.clipped=clipped;stats.drawn=hidden.length-clipped;
    }
    function end(){
      for(const o of hidden)o.visible=true;
      hidden.length=0;root.visible=false;
      if(restoreAuto!==undefined){scene.autoUpdate=restoreAuto;restoreAuto=undefined;}
    }
    function dispose(){
      end();scene.remove(root);
      for(const b of batches)b.mesh.geometry.dispose();
      batches.length=0;
    }
    return {begin,end,build,dispose,stats};
  }

  // Three r128 синхронно проверяет результат компиляции. Разбираем только
  // встречающиеся варианты материалов, каждый в отдельном такте загрузки.
  function* prime(T,scene,camera,renderer,assembly){
    if(!renderer.compile)return;
    const scratch=new T.Scene();
    scratch.environment=scene.environment;
    scene.children.forEach(o=>{if(o.isLight&&o.visible)scratch.add(o.clone());});
    const signatures=new Map(),maps=new Set();
    function consider(o){
      const m=o.material;
      if(!m||Array.isArray(m)||!m.visible||!m.isMaterial||!o.isMesh)return;
      if(m.map)maps.add(m.map);
      if(m.roughnessMap)maps.add(m.roughnessMap);
      if(m.bumpMap)maps.add(m.bumpMap);
      const k=[m.type,!!o.isInstancedMesh,!!m.map,m.map?.encoding,!!m.emissiveMap,!!m.roughnessMap,
        !!m.metalnessMap,!!m.bumpMap,!!m.normalMap,!!m.alphaMap,m.alphaTest,m.side,m.flatShading,
        !!m.envMap,!!m.vertexColors,!!m.fog,!!m.dithering,m.customProgramCacheKey()].join('|');
      if(!signatures.has(k))signatures.set(k,o);
    }
    assembly.traverseVisible(consider);
    for(const o of scene.children)if(o.material?.isShadowMaterial)consider(o);
    let n=0;
    for(const t of maps){renderer.initTexture?.(t);yield 82+2*++n/maps.size;}
    let index=0;
    for(const o of signatures.values()){
      const sample=o.isInstancedMesh?new T.InstancedMesh(o.geometry,o.material,1):new T.Mesh(o.geometry,o.material);
      scratch.add(sample);
      renderer.compile(scratch,camera);
      scratch.remove(sample);
      if(sample.isInstancedMesh)sample.dispose();
      yield 84+11*++index/signatures.size;
    }
  }
  // Контактные тени при неподвижной камере. Цвет и глубину записываем
  // одновременно, поэтому для этого эффекта не рисуем второй раз всю установку.
  // Соседние точки реконструируем из логарифмической глубины Three.js r128.
  function contactShade(T,renderer,profile){
    if(profile.level!=='ultra'||!renderer.capabilities?.isWebGL2||
       !renderer.capabilities.logarithmicDepthBuffer||profile.hardPixels<4000000||
       renderer.getContext().getContextAttributes()?.antialias)return null;
    let buffer=null,active=false,blocked=false;
    const target=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,2);
    target.name='Контактные тени';
    const u={col:{value:null},depthTex:{value:null},invSize:{value:new T.Vector2()},
      frustumScale:{value:new T.Vector2()},depthScale:{value:1}};
    const shader=new T.ShaderMaterial({
      depthTest:false,depthWrite:false,toneMapped:false,uniforms:u,
      vertexShader:`
        varying vec2 q;
        void main(){
          q=uv;
          gl_Position=vec4(position.xy,0.,1.);
        }`,
      fragmentShader:`
        varying vec2 q;
        uniform sampler2D col,depthTex;
        uniform vec2 invSize,frustumScale;
        uniform float depthScale;
        vec3 at(vec2 st){
          float z=exp2(texture2D(depthTex,st).x*depthScale)-1.;
          return vec3((st*2.-1.)*frustumScale,-1.)*z;
        }
        vec3 tangentAt(vec3 p,vec2 stepUV){
          vec3 a=p-at(q-stepUV),b=at(q+stepUV)-p;
          return abs(a.z)<abs(b.z)?a:b;
        }
        void main(){
          vec4 c=texture2D(col,q);
          if(texture2D(depthTex,q).x>=.999999 || c.a<=.001){gl_FragColor=c;return;}
          vec3 p=at(q);
          vec3 dx=tangentAt(p,vec2(invSize.x,0.));
          vec3 dy=tangentAt(p,vec2(0.,invSize.y));
          vec3 n=cross(dx,dy);
          n*=inversesqrt(max(1.e-26,dot(n,n)));
          float pixel=max(0.000001,-2.*p.z*frustumScale.y*invSize.y);
          float radius=max(.035,min(3.1,-p.z*.052));
          float reach=clamp(radius/pixel,4.,52.);
          float phase=6.2831853*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          vec2 d=vec2(cos(phase),sin(phase));
          mat2 turn=mat2(-.737369,.67549,-.67549,-.737369);
          float occ=0.;
          for(int j=0;j<16;j++){
            float r=(float(j)+.6)/16.;
            vec2 st=q+floor(d*(1.45+reach*r*r)+.5)*invSize;
            vec3 v=at(st)-p;
            float l=max(1.e-7,length(v));
            float weight=1.-smoothstep(radius*.16,radius*1.55,l);
            occ+=max(0.,(dot(n,v)-pixel*.09)/l-.076)*weight;
            d=turn*d;
          }
          gl_FragColor=vec4(c.rgb*(1.-min(.42,occ*(1.72/16.))),c.a);
        }`
    });
    const quad=new T.Mesh(new T.PlaneGeometry(2,2),shader);
    quad.frustumCulled=false;target.add(quad);
    function release(){
      if(buffer){buffer.dispose();buffer=null;}
      u.col.value=u.depthTex.value=null;active=false;
    }
    function begin(view,allow){
      active=false;
      if(!allow||blocked||renderer.getRenderTarget()||!renderer.shadowMap.enabled)return;
      const {width:w,height:h}=renderer.domElement;
      if(w<2||h<2||w*h>8294400)return;
      // При изменении разрешения старая текстура глубины освобождается вместе с цветом.
      if(buffer&&(buffer.width!==w||buffer.height!==h))release();
      try{
        if(!buffer){
          const d=new T.DepthTexture(w,h,T.UnsignedIntType);
          const opt={minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false,
            format:T.RGBAFormat,depthBuffer:true,stencilBuffer:false};
          buffer=new T.WebGLRenderTarget(w,h,opt);
          buffer.depthTexture=d;
          u.col.value=buffer.texture;
          u.depthTex.value=d;
          renderer.setRenderTarget(buffer);
          const gl=renderer.getContext();
          if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
            renderer.setRenderTarget(null);
            if(!gl.isContextLost())blocked=true;
            release();return;
          }
        }else renderer.setRenderTarget(buffer);
        const y=Math.tan(view.fov*Math.PI/360);
        u.frustumScale.value.set(y*view.aspect,y);
        u.depthScale.value=Math.log2(view.far+1);
        u.invSize.value.set(1/w,1/h);
        active=true;
      }catch(error){
        renderer.setRenderTarget(null);release();blocked=true;
        console.warn('Контактные тени недоступны',error);
      }
    }
    function end(){
      if(!active)return;
      const clip=renderer.clippingPlanes;
      try{
        renderer.setRenderTarget(null);
        renderer.clippingPlanes=[];
        renderer.render(target,camera);
      }finally{renderer.clippingPlanes=clip;}
    }
    function dispose(){release();quad.geometry.dispose();shader.dispose();}
    return {begin,end,active:()=>active,release,dispose};
  }
  // Для быстрого вращения: обычный цветовой буфер и сглаживание по контрасту.
  // Полноценный MSAA остаётся на основном буфере неподвижного кадра.
  function orbitLayer(T,renderer,profile){
    if(!['medium','high'].includes(profile.level) || !renderer.capabilities?.isWebGL2 ||
       profile.hardPixels<4000000 || !renderer.getContext().getContextAttributes()?.antialias)return null;
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,2);
    scene.name='Сглаживание при движении';
    const u={pic:{value:null},stepUV:{value:new T.Vector2()}};
    const shader=new T.ShaderMaterial({
      uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,
      vertexShader:`
        varying vec2 at;
        void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`
        varying vec2 at;
        uniform sampler2D pic;
        uniform vec2 stepUV;
        float light(vec3 c){return dot(c,vec3(.299,.587,.114));}
        void main(){
          vec4 c=texture2D(pic,at);
          vec3 left=texture2D(pic,at-vec2(stepUV.x,0.)).rgb;
          vec3 right=texture2D(pic,at+vec2(stepUV.x,0.)).rgb;
          vec3 up=texture2D(pic,at+vec2(0.,stepUV.y)).rgb;
          vec3 down=texture2D(pic,at-vec2(0.,stepUV.y)).rgb;
          vec2 d=vec2(light(left)-light(right),light(down)-light(up));
          float k=max(abs(d.x),abs(d.y));
          if(k>.06){
            vec2 v=vec2(-d.y,d.x)/k*.7*stepUV;
            vec3 pair=.5*(texture2D(pic,at+v).rgb+texture2D(pic,at-v).rgb);
            c.rgb=mix(c.rgb,pair,.66*smoothstep(.06,.21,k));
          }
          gl_FragColor=c;
        }`
    });
    const quad=new T.Mesh(new T.PlaneGeometry(2,2),shader);
    quad.frustumCulled=false;
    scene.add(quad);
    let buffer,failed=false,active=false;
    function release(){
      buffer?.dispose();buffer=null;active=false;u.pic.value=null;
    }
    function begin(allow){
      active=false;
      if(!allow||failed||renderer.getRenderTarget())return;
      // Для обычного профиля до 1920 × 1080, для высокого до 2560 × 1440.
      // Сохраняем один буфер между жестами и освобождаем при смене размера.
      const {width:w,height:h}=renderer.domElement;
      if(w<4||h<4||w*h>3686400)return;
      try{
        const resize=!buffer||w!==buffer.width||h!==buffer.height;
        if(resize){
          release();
          buffer=new T.WebGLRenderTarget(w,h,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,
            generateMipmaps:false,stencilBuffer:false,depthBuffer:true,encoding:renderer.outputEncoding});
          u.pic.value=buffer.texture;
          u.stepUV.value.set(1/w,1/h);
        }
        renderer.setRenderTarget(buffer);
        if(resize){
          const gl=renderer.getContext();
          if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Orbit buffer');
        }
        active=true;
      }catch(error){
        renderer.setRenderTarget(null);
        release();
        if(!renderer.getContext().isContextLost()){
          failed=true;
          console.warn('Недоступен буфер сглаживания при движении',error);
        }
      }
    }
    function end(){
      if(!active)return;
      const clip=renderer.clippingPlanes;
      try{
        renderer.setRenderTarget(null);renderer.clippingPlanes=[];
        renderer.render(scene,camera);
      }finally{renderer.clippingPlanes=clip;}
    }
    function dispose(){release();shader.dispose();quad.geometry.dispose();}
    function prepare(){
      if(!renderer.compile||!profile.auto)return;
      try{renderer.compile(scene,camera);}
      catch(error){
        failed=true;
        console.warn('Недоступно сглаживание при движении',error);
      }
    }
    return {begin,end,release,dispose,prepare,active:()=>active};
  }
  return {create,prime,contactShade,orbitLayer};
})();
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/scene-draw.js");
