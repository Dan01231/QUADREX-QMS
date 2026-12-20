/* Минимальный стаб three.js для системы искусственного зрения (node, без WebGL).
   Геометрии генерируют реальные вершины/треугольники и хранят метаданные
   (_cyl/_box/_path/_tubeR) для геометрических проверок сканера. */

export class Vector3 {
  constructor(x=0,y=0,z=0){ this.x=x; this.y=y; this.z=z; }
  set(x,y,z){ this.x=x; this.y=y; this.z=z; return this; }
  setX(x){ this.x=x; return this; }
  setY(y){ this.y=y; return this; }
  setZ(z){ this.z=z; return this; }
  setScalar(s){ this.x=s; this.y=s; this.z=s; return this; }
  clone(){ return new Vector3(this.x,this.y,this.z); }
  copy(v){ this.x=v.x; this.y=v.y; this.z=v.z; return this; }
  add(v){ this.x+=v.x; this.y+=v.y; this.z+=v.z; return this; }
  sub(v){ this.x-=v.x; this.y-=v.y; this.z-=v.z; return this; }
  addVectors(a,b){ this.x=a.x+b.x; this.y=a.y+b.y; this.z=a.z+b.z; return this; }
  subVectors(a,b){ this.x=a.x-b.x; this.y=a.y-b.y; this.z=a.z-b.z; return this; }
  addScaledVector(v,s){ this.x+=v.x*s; this.y+=v.y*s; this.z+=v.z*s; return this; }
  multiplyScalar(s){ this.x*=s; this.y*=s; this.z*=s; return this; }
  divideScalar(s){ return this.multiplyScalar(1/s); }
  negate(){ return this.multiplyScalar(-1); }
  dot(v){ return this.x*v.x + this.y*v.y + this.z*v.z; }
  cross(v){ return this.crossVectors(this.clone(), v); }
  crossVectors(a,b){
    const ax=a.x, ay=a.y, az=a.z, bx=b.x, by=b.y, bz=b.z;
    this.x = ay*bz - az*by; this.y = az*bx - ax*bz; this.z = ax*by - ay*bx;
    return this;
  }
  lengthSq(){ return this.dot(this); }
  equals(v){ return this.x===v.x && this.y===v.y && this.z===v.z; }
  length(){ return Math.sqrt(this.lengthSq()); }
  normalize(){ const l=this.length()||1; return this.multiplyScalar(1/l); }
  distanceTo(v){ return Math.hypot(this.x-v.x, this.y-v.y, this.z-v.z); }
  distanceToSquared(v){ const dx=this.x-v.x, dy=this.y-v.y, dz=this.z-v.z; return dx*dx+dy*dy+dz*dz; }
  lerp(v,t){ this.x+=(v.x-this.x)*t; this.y+=(v.y-this.y)*t; this.z+=(v.z-this.z)*t; return this; }
  lerpVectors(a,b,t){ return this.copy(a).lerp(b,t); }
  min(v){ this.x=Math.min(this.x,v.x); this.y=Math.min(this.y,v.y); this.z=Math.min(this.z,v.z); return this; }
  max(v){ this.x=Math.max(this.x,v.x); this.y=Math.max(this.y,v.y); this.z=Math.max(this.z,v.z); return this; }
  applyQuaternion(q){
    const {x,y,z} = this, {x:qx,y:qy,z:qz,w:qw} = q;
    const ix =  qw*x + qy*z - qz*y, iy = qw*y + qz*x - qx*z;
    const iz =  qw*z + qx*y - qy*x, iw = -qx*x - qy*y - qz*z;
    this.x = ix*qw + iw*-qx + iy*-qz - iz*-qy;
    this.y = iy*qw + iw*-qy + iz*-qx - ix*-qz;
    this.z = iz*qw + iw*-qz + ix*-qy - iy*-qx;
    return this;
  }
  applyAxisAngle(axis, angle){ return this.applyQuaternion(new Quaternion().setFromAxisAngle(axis, angle)); }
  applyMatrix4(m){
    const e=m.elements, {x,y,z}=this;
    const w = e[3]*x + e[7]*y + e[11]*z + e[15] || 1;
    this.x = (e[0]*x + e[4]*y + e[8]*z + e[12])/w;
    this.y = (e[1]*x + e[5]*y + e[9]*z + e[13])/w;
    this.z = (e[2]*x + e[6]*y + e[10]*z + e[14])/w;
    return this;
  }
  setFromMatrixPosition(m){ const e=m.elements; this.x=e[12]; this.y=e[13]; this.z=e[14]; return this; }
}

export class Vector2 {
  constructor(x=0,y=0){ this.x=x; this.y=y; }
  set(x,y){ this.x=x; this.y=y; return this; }
  clone(){ return new Vector2(this.x,this.y); }
  copy(v){ this.x=v.x; this.y=v.y; return this; }
}

export class Quaternion {
  constructor(x=0,y=0,z=0,w=1){ this.x=x; this.y=y; this.z=z; this.w=w; }
  identity(){ this.x=this.y=this.z=0; this.w=1; return this; }
  clone(){ return new Quaternion(this.x,this.y,this.z,this.w); }
  copy(q){ this.x=q.x; this.y=q.y; this.z=q.z; this.w=q.w; return this; }
  setFromAxisAngle(axis, angle){
    const h=angle/2, s=Math.sin(h);
    this.x=axis.x*s; this.y=axis.y*s; this.z=axis.z*s; this.w=Math.cos(h);
    return this;
  }
  /* 1.41: поворот по матрице базиса (турбонасос C ориентирован makeBasis) — алгоритм three.js */
  setFromRotationMatrix(m){
    const te=m.elements, m11=te[0], m12=te[4], m13=te[8], m21=te[1], m22=te[5], m23=te[9], m31=te[2], m32=te[6], m33=te[10], trace=m11+m22+m33;
    if(trace>0){ const s=0.5/Math.sqrt(trace+1.0); this.w=0.25/s; this.x=(m32-m23)*s; this.y=(m13-m31)*s; this.z=(m21-m12)*s; }
    else if(m11>m22&&m11>m33){ const s=2.0*Math.sqrt(1.0+m11-m22-m33); this.w=(m32-m23)/s; this.x=0.25*s; this.y=(m12+m21)/s; this.z=(m13+m31)/s; }
    else if(m22>m33){ const s=2.0*Math.sqrt(1.0+m22-m11-m33); this.w=(m13-m31)/s; this.x=(m12+m21)/s; this.y=0.25*s; this.z=(m23+m32)/s; }
    else { const s=2.0*Math.sqrt(1.0+m33-m11-m22); this.w=(m21-m12)/s; this.x=(m13+m31)/s; this.y=(m23+m32)/s; this.z=0.25*s; }
    return this;
  }
  setFromEuler(eu){
    const qx = new Quaternion().setFromAxisAngle(new Vector3(1,0,0), eu.x);
    const qy = new Quaternion().setFromAxisAngle(new Vector3(0,1,0), eu.y);
    const qz = new Quaternion().setFromAxisAngle(new Vector3(0,0,1), eu.z);
    return this.copy(qx.multiply(qy).multiply(qz)); // порядок XYZ, как в makeRotationFromEuler
  }
  setFromUnitVectors(a, b){
    let r = a.dot(b) + 1;
    if(r < 1e-8){
      r = 0;
      if(Math.abs(a.x) > Math.abs(a.z)){ this.x=-a.y; this.y=a.x; this.z=0; this.w=r; }
      else { this.x=0; this.y=-a.z; this.z=a.y; this.w=r; }
    } else {
      this.x = a.y*b.z - a.z*b.y; this.y = a.z*b.x - a.x*b.z;
      this.z = a.x*b.y - a.y*b.x; this.w = r;
    }
    return this.normalize();
  }
  multiply(q){
    const {x:ax,y:ay,z:az,w:aw}=this, {x:bx,y:by,z:bz,w:bw}=q;
    this.x = ax*bw + aw*bx + ay*bz - az*by;
    this.y = ay*bw + aw*by + az*bx - ax*bz;
    this.z = az*bw + aw*bz + ax*by - ay*bx;
    this.w = aw*bw - ax*bx - ay*by - az*bz;
    return this;
  }
  premultiply(q){ return this.copy(q.clone().multiply(this)); }   /* 1.43: как в three.js — q·this */
  normalize(){
    const l = Math.hypot(this.x,this.y,this.z,this.w) || 1;
    this.x/=l; this.y/=l; this.z/=l; this.w/=l; return this;
  }
  isIdentity(){ return this.x===0 && this.y===0 && this.z===0 && this.w===1; }
}

export class Euler {
  constructor(x=0,y=0,z=0,order="XYZ"){ this.x=x; this.y=y; this.z=z; this.order=order; }
  set(x,y,z,order){ this.x=x; this.y=y; this.z=z; if(order) this.order=order; return this; }
  copy(e){ this.x=e.x; this.y=e.y; this.z=e.z; this.order=e.order; return this; }
}

export class Matrix4 {
  constructor(){ this.elements = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]; }
  identity(){ this.elements = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]; return this; }
  clone(){ const m = new Matrix4(); m.elements = this.elements.slice(); return m; }
  copy(m){ this.elements = m.elements.slice(); return this; }
  makeBasis(x,y,z){ return this.set(x.x,y.x,z.x,0, x.y,y.y,z.y,0, x.z,y.z,z.z,0, 0,0,0,1); }
  set(n11,n12,n13,n14,n21,n22,n23,n24,n31,n32,n33,n34,n41,n42,n43,n44){
    const e=this.elements;
    e[0]=n11; e[4]=n12; e[8]=n13; e[12]=n14;
    e[1]=n21; e[5]=n22; e[9]=n23; e[13]=n24;
    e[2]=n31; e[6]=n32; e[10]=n33; e[14]=n34;
    e[3]=n41; e[7]=n42; e[11]=n43; e[15]=n44;
    return this;
  }
  multiplyMatrices(a,b){
    const ae=a.elements, be=b.elements, te=new Array(16);
    for(let c=0;c<4;c++) for(let r=0;r<4;r++){
      te[c*4+r] = ae[r]*be[c*4] + ae[4+r]*be[c*4+1] + ae[8+r]*be[c*4+2] + ae[12+r]*be[c*4+3];
    }
    this.elements = te; return this;
  }
  multiply(m){ return this.multiplyMatrices(this.clone(), m); }
  premultiply(m){ return this.multiplyMatrices(m, this.clone()); }
  makeRotationFromQuaternion(q){
    const {x,y,z,w}=q, x2=x+x, y2=y+y, z2=z+z;
    const xx=x*x2, xy=x*y2, xz=x*z2, yy=y*y2, yz=y*z2, zz=z*z2, wx=w*x2, wy=w*y2, wz=w*z2;
    return this.set(1-(yy+zz), xy-wz, xz+wy, 0,
                    xy+wz, 1-(xx+zz), yz-wx, 0,
                    xz-wy, yz+wx, 1-(xx+yy), 0,
                    0,0,0,1);
  }
  makeRotationFromEuler(eu){
    const rx = new Matrix4().set(1,0,0,0, 0,Math.cos(eu.x),-Math.sin(eu.x),0, 0,Math.sin(eu.x),Math.cos(eu.x),0, 0,0,0,1);
    const ry = new Matrix4().set(Math.cos(eu.y),0,Math.sin(eu.y),0, 0,1,0,0, -Math.sin(eu.y),0,Math.cos(eu.y),0, 0,0,0,1);
    const rz = new Matrix4().set(Math.cos(eu.z),-Math.sin(eu.z),0,0, Math.sin(eu.z),Math.cos(eu.z),0,0, 0,0,1,0, 0,0,0,1);
    return this.multiplyMatrices(rx, new Matrix4().multiplyMatrices(ry, rz));
  }
  compose(pos, quat, scale){
    this.makeRotationFromQuaternion(quat);
    const e=this.elements;
    e[0]*=scale.x; e[1]*=scale.x; e[2]*=scale.x;
    e[4]*=scale.y; e[5]*=scale.y; e[6]*=scale.y;
    e[8]*=scale.z; e[9]*=scale.z; e[10]*=scale.z;
    e[12]=pos.x; e[13]=pos.y; e[14]=pos.z;
    return this;
  }
  setPosition(x,y,z){
    const e=this.elements;
    if(typeof x === "object"){ e[12]=x.x; e[13]=x.y; e[14]=x.z; }
    else { e[12]=x; e[13]=y; e[14]=z; }
    return this;
  }
  invertAffine(){
    const e=this.elements;
    const m = [[e[0],e[4],e[8]],[e[1],e[5],e[9]],[e[2],e[6],e[10]]];
    const det = m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1]) - m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0]) + m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]);
    const id = 1/(det||1e-12);
    const inv = [
      [(m[1][1]*m[2][2]-m[1][2]*m[2][1])*id, (m[0][2]*m[2][1]-m[0][1]*m[2][2])*id, (m[0][1]*m[1][2]-m[0][2]*m[1][1])*id],
      [(m[1][2]*m[2][0]-m[1][0]*m[2][2])*id, (m[0][0]*m[2][2]-m[0][2]*m[2][0])*id, (m[0][2]*m[1][0]-m[0][0]*m[1][2])*id],
      [(m[1][0]*m[2][1]-m[1][1]*m[2][0])*id, (m[0][1]*m[2][0]-m[0][0]*m[2][1])*id, (m[0][0]*m[1][1]-m[0][1]*m[1][0])*id]
    ];
    const t = [e[12], e[13], e[14]];
    const out = new Matrix4();
    const o = out.elements;
    o[0]=inv[0][0]; o[4]=inv[0][1]; o[8]=inv[0][2];
    o[1]=inv[1][0]; o[5]=inv[1][1]; o[9]=inv[1][2];
    o[2]=inv[2][0]; o[6]=inv[2][1]; o[10]=inv[2][2];
    o[12]=-(inv[0][0]*t[0]+inv[0][1]*t[1]+inv[0][2]*t[2]);
    o[13]=-(inv[1][0]*t[0]+inv[1][1]*t[1]+inv[1][2]*t[2]);
    o[14]=-(inv[2][0]*t[0]+inv[2][1]*t[1]+inv[2][2]*t[2]);
    return out;
  }
}

export class Color {
  constructor(v){ this.r=1; this.g=1; this.b=1; if(v!==undefined) this.set(v); }
  set(v){
    if(typeof v === "number"){ this.r=((v>>16)&255)/255; this.g=((v>>8)&255)/255; this.b=(v&255)/255; }
    else if(typeof v === "string"){
      const m = /^#?([0-9a-f]{6})$/i.exec(v.trim());
      if(m){ const n=parseInt(m[1],16); this.set(n); }
    } else if(v && v.r !== undefined){ this.r=v.r; this.g=v.g; this.b=v.b; }
    return this;
  }
  clone(){ const c=new Color(); c.r=this.r; c.g=this.g; c.b=this.b; return c; }
  copy(v){ this.r=v.r; this.g=v.g; this.b=v.b; return this; }
  lerp(c, a){ this.r+= (c.r-this.r)*a; this.g+=(c.g-this.g)*a; this.b+=(c.b-this.b)*a; return this; }
  getHex(){ return (Math.round(this.r*255)<<16) | (Math.round(this.g*255)<<8) | Math.round(this.b*255); }
}

/* ---------- граф сцены ---------- */
let PART_HOOK = null;
export function setPartHook(fn){ PART_HOOK = fn; }

export class Object3D {
  constructor(){
    this.children = []; this.parent = null;
    this.position = new Vector3(); this.rotation = new Euler();
    this.quaternion = new Quaternion(); this.scale = new Vector3(1,1,1);
    this.visible = true; this.name = ""; this.userData = {};
    this.castShadow = false; this.receiveShadow = false; this.renderOrder = 0;
    this.matrixAutoUpdate = true;
  }
  add(...objs){ for(const o of objs){ if(o){ o.parent=this; this.children.push(o); } } return this; }
  remove(...objs){ for(const o of objs){ const i=this.children.indexOf(o); if(i>=0){ this.children.splice(i,1); o.parent=null; } } return this; }
  clear(){ this.children.length=0; return this; }
  traverse(fn){ fn(this); for(const c of this.children) c.traverse(fn); }
  lookAt(){ }
  updateMatrixWorld(){ }
  getWorldPosition(target){
    let m = this.localMatrix(), p = this.parent;
    const acc = [];
    while(p){ acc.push(p); p = p.parent; }
    for(let i = acc.length-1; i >= 0; i--) m = new Matrix4().multiplyMatrices(acc[i].localMatrix(), m);
    if(!target) target = new Vector3();
    return target.set(m.elements[12], m.elements[13], m.elements[14]);
  }
  updateWorldMatrix(){ }
  localMatrix(){
    const m = new Matrix4();
    const rq = new Matrix4().makeRotationFromQuaternion(this.quaternion);
    const re = new Matrix4().makeRotationFromEuler(this.rotation);
    const rot = new Matrix4().multiplyMatrices(rq, re);
    const e = m.elements, r = rot.elements;
    for(let i=0;i<12;i++) e[i] = r[i];
    e[0]*=this.scale.x; e[1]*=this.scale.x; e[2]*=this.scale.x;
    e[4]*=this.scale.y; e[5]*=this.scale.y; e[6]*=this.scale.y;
    e[8]*=this.scale.z; e[9]*=this.scale.z; e[10]*=this.scale.z;
    e[12]=this.position.x; e[13]=this.position.y; e[14]=this.position.z;
    return m;
  }
}

export class Group extends Object3D {}
export const _scenes = [];
export class Scene extends Object3D {
  constructor(){ super(); this.background=null; this.environment=null; _scenes.push(this); }
}
export class Mesh extends Object3D {
  constructor(geometry, material){
    super(); this.geometry=geometry; this.material=material;
    this._part = PART_HOOK ? PART_HOOK() : null;
    this.isMesh = true;
  }
}
export class InstancedMesh extends Mesh {
  constructor(geometry, material, count){
    super(geometry, material);
    this.count = count; this._mats = [];
    this.instanceMatrix = { needsUpdate: false };
    this.isInstancedMesh = true;
  }
  setMatrixAt(i, m){ this._mats[i] = m.clone(); }
  getMatrixAt(i, m){ if(this._mats[i]) m.copy(this._mats[i]); }
}
export class Line extends Object3D {
  constructor(geometry, material){ super(); this.geometry=geometry; this.material=material; this.isLine=true; }
}
export class LineSegments extends Line {}
export class LineLoop extends Line {}
export class Points extends Object3D {
  constructor(geometry, material){ super(); this.geometry=geometry; this.material=material; this.isPoints=true; }
}
export class Sprite extends Object3D {
  constructor(material){ super(); this.material=material; this.isSprite=true; this.center=new Vector2(0.5,0.5); }
}

/* ---------- материалы/текстуры ---------- */
class BaseMaterial {
  constructor(params={}){
    this.color = new Color(params.color !== undefined ? params.color : 0xffffff);
    this.emissive = new Color(params.emissive !== undefined ? params.emissive : 0x000000);
    Object.assign(this, {opacity:1, transparent:false, side:0, roughness:0.5, metalness:0.5,
      emissiveIntensity:1, wireframe:false, depthTest:true, depthWrite:true}, params);
    this.color = new Color(params.color !== undefined ? params.color : 0xffffff);
    this.emissive = new Color(params.emissive !== undefined ? params.emissive : 0x000000);
  }
  clone(){ const c = new this.constructor({}); Object.assign(c, this); c.color=this.color.clone(); c.emissive=this.emissive.clone(); return c; }
  dispose(){}
}
export class MeshStandardMaterial extends BaseMaterial {}
export class MeshPhysicalMaterial extends BaseMaterial {}
export class MeshBasicMaterial extends BaseMaterial {}
export class LineBasicMaterial extends BaseMaterial {}
export class SpriteMaterial extends BaseMaterial {}
export class CanvasTexture {
  constructor(canvas){ this.image=canvas; this.needsUpdate=true; this.wrapS=0; this.wrapT=0;
    this.repeat={set(){}}; this.offset={set(){}}; this.anisotropy=1; }
  dispose(){}
}
export class CubeTexture {
  constructor(images){ this.images=images||[]; this.needsUpdate=true; }
  dispose(){}
}

/* ---------- геометрии ---------- */
class Geo {
  constructor(){
    this.verts=[]; this.tris=[];
    this._rawAttributes = {};
    const geo = this;
    this.attributes = new Proxy(this._rawAttributes, {
      get(t, p){
        // Если конструктор передал нормали, они хранятся отдельно.
        // Изменение нормали плоской опоры не должно перемещать вершину.
        if(p === "normal" && t.normal) return t.normal;
        if(p === "position" || p === "normal") return geo[p];
        if(p in t) return t[p];
        return undefined;
      },
      set(t, p, v){ t[p] = v; return true; },
      has(t, p){ return (p === "position" || p === "normal") || (p in t); }
    });
  }
  vert(x,y,z){ this.verts.push(x,y,z); return this.verts.length/3 - 1; }
  tri(a,b,c){ this.tris.push(a,b,c); }
  dispose(){}
  computeVertexNormals(){}
  computeBoundingSphere(){ return this; }
  computeBoundingBox(){ return this; }
  center(){ return this; }
  normalize(){ return this; }
  /* position/normal атрибуты отображаются напрямую на verts */
  hasAttribute(name){ return true; }
  get position(){ if(!this._posAttr) this._posAttr = new VecAttr(this, 0); return this._posAttr; }
  get normal(){ if(!this._nrmAttr) this._nrmAttr = new VecAttr(this, 0); return this._nrmAttr; }
  set position(a){ if(a && a.array){ const n=a.array.length; for(let i=0;i<n;i++) this.verts[i]=a.array[i]; } }
  set normal(a){}
  setAttribute(name, attr){
    if(name === "position"){
      if(attr && attr.array){
        this.verts = [];
        for(let i=0;i<attr.array.length;i++) this.verts.push(attr.array[i]);
      }
    }
    this._rawAttributes[name]=attr; return this;
  }
  setFromPoints(pts){
    this.verts=[]; for(const p of pts) this.vert(p.x, p.y, p.z||0);
    return this;
  }
  translate(dx,dy,dz){ for(let i=0;i<this.verts.length;i+=3){ this.verts[i]+=dx; this.verts[i+1]+=dy; this.verts[i+2]+=dz; } return this; }
  rotateX(a){ return this._rot(a,1,2); }
  rotateY(a){ return this._rot(a,2,0); }
  rotateZ(a){ return this._rot(a,0,1); }
  _rot(a,i1,i2){
    const c=Math.cos(a), s=Math.sin(a);
    for(let i=0;i<this.verts.length;i+=3){
      const u=this.verts[i+i1], v=this.verts[i+i2];
      this.verts[i+i1]=u*c - v*s; this.verts[i+i2]=u*s + v*c;
    }
    return this;
  }
}
export class BufferGeometry extends Geo {}
export class Float32BufferAttribute {
  constructor(array, itemSize){ this.array=array; this.itemSize=itemSize; }
  get count(){ return this.array ? this.array.length/this.itemSize : 0; }
  getX(i){ return this.array[i*this.itemSize]; }
  getY(i){ return this.array[i*this.itemSize+1]; }
  getZ(i){ return this.array[i*this.itemSize+2]; }
  setX(i,v){ this.array[i*this.itemSize]=v; return this; }
  setY(i,v){ this.array[i*this.itemSize+1]=v; return this; }
  setZ(i,v){ this.array[i*this.itemSize+2]=v; return this; }
  setXYZ(i,x,y,z){ this.array[i*this.itemSize]=x; this.array[i*this.itemSize+1]=y; this.array[i*this.itemSize+2]=z; return this; }
}
/* полноценная обёртка позиции/нормалей поверх verts геометрии */
class VecAttr {
  constructor(geo, offset){ this._geo=geo; this._o=offset; this.needsUpdate=false; }
  get count(){ return this._geo.verts.length/3; }
  _get(i){ return this._geo.verts[i*3+this._o]; }
  _set(i, v){ this._geo.verts[i*3+this._o] = v; }
  getX(i){ return this._get(i); } getY(i){ return this._geo.verts[i*3+1]; } getZ(i){ return this._geo.verts[i*3+2]; }
  setX(i,v){ this._set(i,v); } setY(i,v){ this._geo.verts[i*3+1]=v; } setZ(i,v){ this._geo.verts[i*3+2]=v; }
  setXYZ(i,x,y,z){ this._geo.verts[i*3]=x; this._geo.verts[i*3+1]=y; this._geo.verts[i*3+2]=z; }
  fromBufferAttribute(){}
}

export class CylinderGeometry extends Geo {
  constructor(rt=1, rb=1, h=1, radial=8, heightSeg=1, openEnded=false){
    super();
    this._cyl = {rt, rb, h, open: !!openEnded};
    const N = Math.max(3, Math.floor(radial));
    const top=[], bot=[];
    for(let i=0;i<N;i++){
      const a = i/N*Math.PI*2, c=Math.cos(a), s=Math.sin(a);
      top.push(this.vert(rt*c, h/2, rt*s));
      bot.push(this.vert(rb*c, -h/2, rb*s));
    }
    for(let i=0;i<N;i++){
      const j=(i+1)%N;
      this.tri(top[i], bot[i], bot[j]); this.tri(top[i], bot[j], top[j]);
    }
    if(!openEnded){
      if(rt>1e-9){ const ct=this.vert(0,h/2,0); for(let i=0;i<N;i++) this.tri(ct, top[i], top[(i+1)%N]); }
      if(rb>1e-9){ const cb=this.vert(0,-h/2,0); for(let i=0;i<N;i++) this.tri(cb, bot[(i+1)%N], bot[i]); }
    }
  }
}
export class ConeGeometry extends CylinderGeometry {
  constructor(r=1, h=1, radial=8){ super(0, r, h, radial); }
}
export class BoxGeometry extends Geo {
  constructor(w=1,h=1,d=1){
    super();
    this._box = {w,h,d};
    const x=w/2, y=h/2, z=d/2;
    const v = [[-x,-y,-z],[x,-y,-z],[x,y,-z],[-x,y,-z],[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]];
    for(const p of v) this.vert(...p);
    const f = [[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,6,7],[4,5,1,0]];
    for(const [a,b,c,dd] of f){ this.tri(a,b,c); this.tri(a,c,dd); }
  }
}
export class SphereGeometry extends Geo {
  constructor(r=1, ws=12, hs=8){
    super();
    ws=Math.max(4,Math.floor(ws)); hs=Math.max(3,Math.floor(hs));
    const grid=[];
    for(let iy=0; iy<=hs; iy++){
      const row=[], v=iy/hs, phi=v*Math.PI;
      for(let ix=0; ix<=ws; ix++){
        const u=ix/ws, th=u*Math.PI*2;
        row.push(this.vert(-r*Math.cos(th)*Math.sin(phi), r*Math.cos(phi), r*Math.sin(th)*Math.sin(phi)));
      }
      grid.push(row);
    }
    for(let iy=0; iy<hs; iy++) for(let ix=0; ix<ws; ix++){
      const a=grid[iy][ix+1], b=grid[iy][ix], c=grid[iy+1][ix], d=grid[iy+1][ix+1];
      if(iy!==0) this.tri(a,b,d);
      if(iy!==hs-1) this.tri(b,c,d);
    }
    this._sphere = {r};
  }
}
export class TorusGeometry extends Geo {
  constructor(R=1, r=0.4, radialSeg=8, tubularSeg=12){
    super();
    radialSeg=Math.max(3,Math.floor(radialSeg)); tubularSeg=Math.max(3,Math.floor(tubularSeg));
    const grid=[];
    for(let j=0;j<=radialSeg;j++){
      const row=[], v=j/radialSeg*Math.PI*2;
      for(let i=0;i<=tubularSeg;i++){
        const u=i/tubularSeg*Math.PI*2;
        row.push(this.vert((R + r*Math.cos(v))*Math.cos(u), (R + r*Math.cos(v))*Math.sin(u), r*Math.sin(v)));
      }
      grid.push(row);
    }
    for(let j=0;j<radialSeg;j++) for(let i=0;i<tubularSeg;i++){
      this.tri(grid[j][i], grid[j+1][i], grid[j+1][i+1]);
      this.tri(grid[j][i], grid[j+1][i+1], grid[j][i+1]);
    }
    this._torus = {R, r};
  }
}
export class RingGeometry extends Geo {
  constructor(ri=0.5, ro=1, seg=16){
    super();
    seg=Math.max(3,Math.floor(seg));
    const inner=[], outer=[];
    for(let i=0;i<seg;i++){
      const a=i/seg*Math.PI*2, c=Math.cos(a), s=Math.sin(a);
      inner.push(this.vert(ri*c, ri*s, 0)); outer.push(this.vert(ro*c, ro*s, 0));
    }
    for(let i=0;i<seg;i++){
      const j=(i+1)%seg;
      this.tri(inner[i], outer[i], outer[j]); this.tri(inner[i], outer[j], inner[j]);
    }
  }
}
export class CircleGeometry extends Geo {
  constructor(r=1, seg=16){
    super();
    seg=Math.max(3,Math.floor(seg));
    const c0=this.vert(0,0,0), ring=[];
    for(let i=0;i<seg;i++){
      const a=i/seg*Math.PI*2;
      ring.push(this.vert(r*Math.cos(a), r*Math.sin(a), 0));
    }
    for(let i=0;i<seg;i++) this.tri(c0, ring[i], ring[(i+1)%seg]);
  }
}
export class PlaneGeometry extends Geo {
  constructor(w=1,h=1){
    super();
    const a=this.vert(-w/2,-h/2,0), b=this.vert(w/2,-h/2,0), c=this.vert(w/2,h/2,0), d=this.vert(-w/2,h/2,0);
    this.tri(a,b,c); this.tri(a,c,d);
  }
}
export class LatheGeometry extends Geo {
  constructor(points, segments=12){
    super();
    segments=Math.max(3,Math.floor(segments));
    const grid=[];
    for(let s=0;s<=segments;s++){
      const row=[], a=s/segments*Math.PI*2;
      for(const p of points) row.push(this.vert(p.x*Math.sin(a), p.y, p.x*Math.cos(a)));
      grid.push(row);
    }
    for(let s=0;s<segments;s++) for(let i=0;i<points.length-1;i++){
      this.tri(grid[s][i], grid[s+1][i], grid[s+1][i+1]);
      this.tri(grid[s][i], grid[s+1][i+1], grid[s][i+1]);
    }
  }
}
export class ExtrudeGeometry extends Geo {
  constructor(shape, opts={}){
    super();
    const shapes = Array.isArray(shape) ? shape : [shape];
    const depth = opts.depth !== undefined ? opts.depth : 1;
    /* 1.40: фаска как в three.js r128 (bevelEnabled по умолчанию true): торцы на −bt и depth+bt по исходному
       контуру, боковая стенка 0…depth — по контуру, смещённому наружу на bevelSize (вектор фаски ограничен √2·bs) */
    const bevel = opts.bevelEnabled !== undefined ? !!opts.bevelEnabled : true;
    const bt = bevel ? (opts.bevelThickness !== undefined ? opts.bevelThickness : 0.2) : 0;
    const bs = bevel ? (opts.bevelSize !== undefined ? opts.bevelSize : bt - 0.1) + (opts.bevelOffset || 0) : 0;
    for(const sh of shapes){
      const raw = sh.getPoints ? sh.getPoints(12) : [];
      const pts = [];
      for(const p of raw){ const q = pts[pts.length-1]; if(!q || Math.hypot(p.x-q.x, p.y-q.y) > 1e-9) pts.push(p); }
      while(pts.length > 2 && Math.hypot(pts[0].x-pts[pts.length-1].x, pts[0].y-pts[pts.length-1].y) <= 1e-9) pts.pop();
      if(pts.length < 3) continue;
      const n = pts.length;
      let area = 0; for(let i=0;i<n;i++){ const a=pts[i], b=pts[(i+1)%n]; area += a.x*b.y - b.x*a.y; }
      const sg = area >= 0 ? 1 : -1;
      const off = pts.map((p, i) => {
        if(!bs) return p;
        const a = pts[(i-1+n)%n], b = pts[(i+1)%n];
        let n1x = (p.y-a.y)*sg, n1y = -(p.x-a.x)*sg, l1 = Math.hypot(n1x, n1y); n1x /= l1; n1y /= l1;
        let n2x = (b.y-p.y)*sg, n2y = -(b.x-p.x)*sg, l2 = Math.hypot(n2x, n2y); n2x /= l2; n2y /= l2;
        let mx = n1x+n2x, my = n1y+n2y, lm = Math.hypot(mx, my);
        if(lm < 1e-9){ mx = n1x; my = n1y; lm = 1; }
        mx /= lm; my /= lm;
        const k = Math.min(1/Math.max(mx*n1x + my*n1y, 1e-9), Math.SQRT2);
        return { x: p.x + mx*bs*k, y: p.y + my*bs*k };
      });
      const zs = bt > 0 ? [[pts, -bt], [off, 0], [off, depth], [pts, depth+bt]] : [[pts, 0], [pts, depth]];
      const rings = zs.map(([c, z]) => c.map(p => this.vert(p.x, p.y, z)));
      const back = rings[0], front = rings[rings.length-1];
      for(let i=1;i<n-1;i++){
        this.tri(front[0], front[i], front[i+1]);
        this.tri(back[0], back[i+1], back[i]);
      }
      for(let r=0;r<rings.length-1;r++){
        const lo = rings[r], hi = rings[r+1];
        for(let i=0;i<n;i++){
          const j=(i+1)%n;
          this.tri(hi[i], lo[i], lo[j]); this.tri(hi[i], lo[j], hi[j]);
        }
      }
    }
  }
}

/* 1.36: плоские контуры (векторные шкалы и надписи) — веер по внешнему контуру каждого Shape */
export class ShapeGeometry extends Geo {
  constructor(shapes, curveSegments=12){
    super();
    for(const sh of (Array.isArray(shapes) ? shapes : [shapes])){
      const pts = sh && sh.getPoints ? sh.getPoints(curveSegments) : [];
      if(pts.length < 3) continue;
      const v = pts.map(p => this.vert(p.x, p.y, 0));
      for(let i=1;i<v.length-1;i++) this.tri(v[0], v[i], v[i+1]);
    }
  }
}

export class Path {
  constructor(){ this._pts=[]; this.holes=[]; }
  moveTo(x,y){ this._pts.push(new Vector2(x,y)); return this; }
  lineTo(x,y){ this._pts.push(new Vector2(x,y)); return this; }
  quadraticCurveTo(cx,cy,x,y){
    const p0 = this._pts[this._pts.length-1] || new Vector2(0,0);
    for(let i=1;i<=8;i++){
      const t=i/8, mt=1-t;
      this._pts.push(new Vector2(mt*mt*p0.x + 2*mt*t*cx + t*t*x, mt*mt*p0.y + 2*mt*t*cy + t*t*y));
    }
    return this;
  }
  bezierCurveTo(c1x,c1y,c2x,c2y,x,y){
    const p0 = this._pts[this._pts.length-1] || new Vector2(0,0);
    for(let i=1;i<=10;i++){
      const t=i/10, mt=1-t;
      this._pts.push(new Vector2(
        mt*mt*mt*p0.x + 3*mt*mt*t*c1x + 3*mt*t*t*c2x + t*t*t*x,
        mt*mt*mt*p0.y + 3*mt*mt*t*c1y + 3*mt*t*t*c2y + t*t*t*y));
    }
    return this;
  }
  absarc(cx,cy,r,a0,a1,ccw){
    const n=14;
    for(let i=0;i<=n;i++){
      let a = a0 + (a1-a0)*(i/n)*(ccw && a1<a0 ? 1 : 1);
      this._pts.push(new Vector2(cx + r*Math.cos(a), cy + r*Math.sin(a)));
    }
    return this;
  }
  arc(cx,cy,r,a0,a1,ccw){
    const p0 = this._pts[this._pts.length-1] || new Vector2(0,0);
    return this.absarc(p0.x+cx, p0.y+cy, r, a0, a1, ccw);
  }
  closePath(){ return this; }
  getPoints(){ return this._pts.slice(); }
}
export class Shape extends Path {}

/* ---------- кривые ---------- */
export class CatmullRomCurve3 {
  constructor(points, closed=false, curveType="centripetal", tension=0.5){
    this.points=points; this.closed=closed; this.curveType=curveType; this.tension=tension;
  }
  getPoint(t){
    const pts=this.points, n=pts.length;
    let p=(n-1)*t, i=Math.floor(p), w=p-i;
    if(i>=n-1){ i=n-2; w=1; }
    const p1=pts[i], p2=pts[i+1];
    const p0 = i>0 ? pts[i-1] : new Vector3(2*p1.x-p2.x, 2*p1.y-p2.y, 2*p1.z-p2.z);
    const p3 = i+2<n ? pts[i+2] : new Vector3(2*p2.x-p1.x, 2*p2.y-p1.y, 2*p2.z-p1.z);
    const ten = this.curveType==="catmullrom" ? this.tension : 0.5;
    const out = new Vector3();
    for(const k of ["x","y","z"]){
      const t1 = ten*(p2[k]-p0[k]), t2 = ten*(p3[k]-p1[k]);
      const w2=w*w, w3=w2*w;
      out[k] = (2*p1[k]-2*p2[k]+t1+t2)*w3 + (-3*p1[k]+3*p2[k]-2*t1-t2)*w2 + t1*w + p1[k];
    }
    return out;
  }
  getPoints(divisions=40){
    const pts=[];
    for(let i=0;i<=divisions;i++) pts.push(this.getPoint(i/divisions));
    return pts;
  }
  _lengths(){
    if(this.__lens) return this.__lens;
    const N=200, lens=[0];
    let prev=this.getPoint(0);
    for(let i=1;i<=N;i++){
      const p=this.getPoint(i/N);
      lens.push(lens[i-1]+p.distanceTo(prev));
      prev=p;
    }
    return (this.__lens=lens);
  }
  getLength(){ const l=this._lengths(); return l[l.length-1]; }
  getUtoTmapping(u){
    const lens=this._lengths(), total=lens[lens.length-1], target=u*total;
    let lo=0, hi=lens.length-1;
    while(lo<hi){ const mid=(lo+hi)>>1; if(lens[mid]<target) lo=mid+1; else hi=mid; }
    const i=Math.max(1,lo);
    const segLen=lens[i]-lens[i-1] || 1e-12;
    const t=(i-1+(target-lens[i-1])/segLen)/(lens.length-1);
    return Math.min(1, Math.max(0, t));
  }
  getPointAt(u){ return this.getPoint(this.getUtoTmapping(u)); }
  getTangent(t){
    const d=1e-4;
    const p0=this.getPoint(Math.max(0,t-d)), p1=this.getPoint(Math.min(1,t+d));
    return new Vector3().subVectors(p1,p0).normalize();
  }
  getTangentAt(u){ return this.getTangent(this.getUtoTmapping(u)); }
}

export class TubeGeometry extends Geo {
  constructor(curve, tubularSegments=32, radius=0.1, radialSegments=8, closed=false){
    super();
    const pts = curve.getPoints(tubularSegments);
    this._path = pts; this._tubeR = radius;
    // параллельный перенос нормали вдоль кривой
    // параллельный перенос: нормаль плавно перепроецируется от кольца к кольцу,
    // без скачков ориентации (иначе трубка рисуется «звёздным зигзагом»)
    const rings=[];
    let tang0 = new Vector3().subVectors(pts[Math.min(1, pts.length-1)], pts[0]).normalize();
    let normal = Math.abs(tang0.y) < 0.9 ? new Vector3(0,1,0) : new Vector3(1,0,0);
    for(let i=0;i<pts.length;i++){
      const tang = new Vector3().subVectors(pts[Math.min(i+1, pts.length-1)], pts[Math.max(i-1,0)]).normalize();
      normal.addScaledVector(tang, -tang.dot(normal));
      if(normal.length() < 1e-6) normal = Math.abs(tang.y) < 0.9 ? new Vector3(0,1,0) : new Vector3(1,0,0);
      normal.normalize();
      const bin = new Vector3().crossVectors(tang, normal).normalize();
      const ring=[];
      for(let j=0;j<radialSegments;j++){
        const a=j/radialSegments*Math.PI*2;
        ring.push(this.vert(
          pts[i].x + radius*(Math.cos(a)*normal.x + Math.sin(a)*bin.x),
          pts[i].y + radius*(Math.cos(a)*normal.y + Math.sin(a)*bin.y),
          pts[i].z + radius*(Math.cos(a)*normal.z + Math.sin(a)*bin.z)));
      }
      rings.push(ring);
    }
    for(let i=0;i<rings.length-1;i++) for(let j=0;j<radialSegments;j++){
      const k=(j+1)%radialSegments;
      this.tri(rings[i][j], rings[i+1][j], rings[i+1][k]);
      this.tri(rings[i][j], rings[i+1][k], rings[i][k]);
    }
  }
}

/* ---------- прочее ---------- */
export class Box3 {
  constructor(){ this.makeEmpty(); }
  makeEmpty(){ this.min=new Vector3(Infinity,Infinity,Infinity); this.max=new Vector3(-Infinity,-Infinity,-Infinity); return this; }
  isEmpty(){ return this.min.x > this.max.x; }
  expandByPoint(p){ this.min.min(p); this.max.max(p); return this; }
  union(b){
    this.min.min(b.min); this.max.max(b.max); return this;
  }
  copy(b){ this.min.copy(b.min); this.max.copy(b.max); return this; }   /* 1.41: сетка под разнос копирует и сдвигает габарит */
  clone(){ return new Box3().copy(this); }
  translate(o){ this.min.add(o); this.max.add(o); return this; }
  getCenter(v){ return v.addVectors(this.min,this.max).multiplyScalar(0.5); }
  getSize(v){ return v.subVectors(this.max,this.min); }
  setFromObject(obj){
    this.makeEmpty();
    const walk = (o, parentM) => {
      if(!o.visible) return;
      const m = new Matrix4().multiplyMatrices(parentM, o.localMatrix());
      if(o.isMesh && o.geometry && o.geometry.verts && o.geometry.verts.length){
        const vs=o.geometry.verts;
        for(let i=0;i<vs.length;i+=3){
          this.expandByPoint(new Vector3(vs[i],vs[i+1],vs[i+2]).applyMatrix4(m));
        }
      }
      for(const c of o.children) walk(c, m);
    };
    walk(obj, new Matrix4());
    return this;
  }
}

export class PerspectiveCamera extends Object3D {
  constructor(fov, aspect, near, far){
    super(); this.up=new Vector3(0,1,0); this.fov=fov; this.aspect=aspect; this.near=near; this.far=far;
  }
  updateProjectionMatrix(){}
}
export class AmbientLight extends Object3D {
  constructor(color, intensity){ super(); this.color=new Color(color); this.intensity=intensity; }
}
export class DirectionalLight extends Object3D {
  constructor(color, intensity){
    super(); this.color=new Color(color); this.intensity=intensity;
    this.target = new Object3D();
    this.shadow = {
      mapSize:{ set(){}, width:0, height:0 }, bias:0, normalBias:0, radius:1,
      camera:{ left:0,right:0,top:0,bottom:0,near:0,far:0, updateProjectionMatrix(){} }
    };
  }
}
export class WebGLRenderer {
  constructor(){
    this.domElement = {
      style:{}, width:0, height:0,
      addEventListener(){}, removeEventListener(){}, setAttribute(){},
      getBoundingClientRect(){ return {left:0, top:0, width:1200, height:800}; }
    };
    this.shadowMap = { enabled:false, type:0 };
  }
  setSize(){} setPixelRatio(){} setClearColor(){} render(){} dispose(){}
  setAnimationLoop(){}
}
export class Plane {
  constructor(normal, constant){ this.normal = normal || new Vector3(0,1,0); this.constant = constant || 0; }
  setFromNormalAndCoplanarPoint(n, pt){ this.normal = n.clone ? n.clone() : n; this.constant = -(pt.x*n.x + pt.y*n.y + pt.z*n.z); return this; }
}

export class Raycaster {
  setFromCamera(){}
  intersectObjects(){ return []; }
}
export class Clock {
  getDelta(){ return 0.016; }
  getElapsedTime(){ return 0; }
}

export function createTHREE(){
  return {
    Vector2, Vector3, Quaternion, Euler, Matrix4, Color, Box3,
    Object3D, Group, Scene, Mesh, InstancedMesh, Line, LineSegments, LineLoop, Points, Sprite,
    MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, LineBasicMaterial, SpriteMaterial,
    CanvasTexture, CubeTexture,
    BufferGeometry, Float32BufferAttribute,
    CylinderGeometry, ConeGeometry, BoxGeometry, SphereGeometry, TorusGeometry,
    RingGeometry, CircleGeometry, PlaneGeometry, LatheGeometry, ExtrudeGeometry, TubeGeometry, ShapeGeometry,
    Shape, Path, CatmullRomCurve3,
    PerspectiveCamera, AmbientLight, DirectionalLight, WebGLRenderer, Raycaster, Clock, Plane,
    MathUtils:{ degToRad:(d)=>d*Math.PI/180, radToDeg:(r)=>r*180/Math.PI, clamp:(v,a,b)=>Math.min(b,Math.max(a,v)) },
    DoubleSide:2, BackSide:1, FrontSide:0,
    PCFSoftShadowMap:2, RepeatWrapping:1000, SRGBColorSpace:"srgb", ACESFilmicToneMapping:4,
    _scenes,
  };
}
