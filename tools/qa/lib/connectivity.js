// window.__qxFloat(opts) — связность сцены по пересечению AABB (с допуском tol):
// компоненты связности всей сборки + компоненты внутри каждой части (part).
window.__qxFloat=function(opts){
  opts=opts||{};const tol=opts.tol??0.01;
  const A=_qx3d.getAssembly();A.updateMatrixWorld(true);
  const vis=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;};
  const tag=o=>{for(let n=o;n;n=n.parent)if(n.userData.part)return n.userData.part;return '-';};
  const feat=o=>{for(let n=o;n;n=n.parent)if(n.userData.feature)return n.userData.feature;return '';};
  const items=[];
  A.traverse(o=>{if(!o.isMesh||!vis(o))return;if(o.material&&(o.material.visible===false))return;
    const g=o.geometry;if(!g||!g.attributes||!g.attributes.position)return;
    if(o.isInstancedMesh){const m=new THREE.Matrix4(),w=new THREE.Matrix4();g.computeBoundingBox();
      for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);w.multiplyMatrices(o.matrixWorld,m);const b=g.boundingBox.clone().applyMatrix4(w);items.push({o,b,i});}}
    else{const b=new THREE.Box3().setFromObject(o);if(!isFinite(b.min.x))return;items.push({o,b,i:-1});}});
  const n=items.length,par=new Int32Array(n).map((_,i)=>i);
  const find=i=>{while(par[i]!==i){par[i]=par[par[i]];i=par[i];}return i;};
  const uni=(a,b)=>{a=find(a);b=find(b);if(a!==b)par[a]=b;};
  // сортировка по min.x для sweep
  const idx=[...Array(n).keys()].sort((a,b)=>items[a].b.min.x-items[b].b.min.x);
  const ov=(a,b)=>a.min.x<=b.max.x+tol&&b.min.x<=a.max.x+tol&&a.min.y<=b.max.y+tol&&b.min.y<=a.max.y+tol&&a.min.z<=b.max.z+tol&&b.min.z<=a.max.z+tol;
  const partPairs=[];
  for(let s=0;s<n;s++){const ia=idx[s],A1=items[ia].b;for(let t=s+1;t<n;t++){const ib=idx[t],B1=items[ib].b;if(B1.min.x>A1.max.x+tol)break;if(ov(A1,B1))uni(ia,ib);}}
  const comps=new Map();for(let i=0;i<n;i++){const r=find(i);(comps.get(r)||comps.set(r,[]).get(r)).push(i);}
  const list=[...comps.values()].sort((a,b)=>b.length-a.length);
  const desc=c=>{const b=new THREE.Box3();const parts={},feats={};c.forEach(i=>{b.union(items[i].b);const t=tag(items[i].o);parts[t]=(parts[t]||0)+1;const f=feat(items[i].o);if(f)feats[f]=(feats[f]||0)+1;});
    return{n:c.length,parts,feats,min:b.min.toArray().map(v=>+v.toFixed(3)),max:b.max.toArray().map(v=>+v.toFixed(3)),
      ex:c.slice(0,6).map(i=>{const o=items[i].o;return (o.geometry.type||'')+(o.geometry.parameters?JSON.stringify(o.geometry.parameters).slice(0,80):'')+' #'+(o.material.color?o.material.color.getHexString():'')+' @'+items[i].b.getCenter(new THREE.Vector3()).toArray().map(v=>+v.toFixed(3)).join(',');})};};
  const global=list.slice(1).map(desc);
  // компоненты внутри части
  const byPart={};items.forEach((it,i)=>{(byPart[tag(it.o)]||(byPart[tag(it.o)]=[])).push(i);});
  const perPart={};
  for(const [p,ids] of Object.entries(byPart)){const m=ids.length,pp=new Int32Array(m).map((_,i)=>i);const f=i=>{while(pp[i]!==i){pp[i]=pp[pp[i]];i=pp[i];}return i;};
    for(let a=0;a<m;a++)for(let b=a+1;b<m;b++)if(ov(items[ids[a]].b,items[ids[b]].b)){const x=f(a),y=f(b);if(x!==y)pp[x]=y;}
    const cm=new Map();for(let a=0;a<m;a++){const r=f(a);(cm.get(r)||cm.set(r,[]).get(r)).push(ids[a]);}
    const cl=[...cm.values()].sort((a,b)=>b.length-a.length);if(cl.length>1)perPart[p]={count:cl.length,sizes:cl.map(c=>c.length),comps:cl.slice(0,12).map(desc)};}
  return{items:n,components:list.length,main:list[0]?list[0].length:0,global,perPart};
};
