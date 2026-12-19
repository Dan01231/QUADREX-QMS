/* 1.39. Снимок сцены: полная опись сборки для доказательства «перестройка кода не изменила модель».
   window.__qxInventory({windowKeys, exclude}) → {digest, count, lines}
   Обходит группу сборки (_qx3d.getAssembly(): анализатор и модули B/C) в порядке детей и пишет по строке на объект:
   путь, тип, имя, видимость, тени, порядок отрисовки, положение/поворот/масштаб (точные числа), userData; у мешей,
   линий и спрайтов — геометрия (тип, параметры, хэши всех атрибутов и индекса, группы, userData) и материалы (все
   собственные свойства, кроме uuid/id/version/служебных «_…»; текстуры — по размеру изображения и параметрам выборки,
   без пикселей: в табличку подмешан Math.random). Материалы, геометрии и текстуры нумеруются по первому появлению —
   опись видит и общие материалы (какие детали делят один экземпляр). Отдельными строками — PART_INFO и объекты окна
   из windowKeys (по умолчанию все имена окна на QX, _qx и __qx, кроме exclude). Числа сравниваются точно: тот же код на том же движке даёт те же биты.
   Ссылки на объекты сцены в userData записываются путём; функции — знаком ƒ. */
(function(){
  const h53 = (str, seed = 0) => { let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for(let i = 0; i < str.length; i++){ const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36); };
  const hashBytes = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let h1 = 0x811c9dc5, h2 = 0x01000193;
    for(let i = 0; i < u.length; i++){ h1 = Math.imul(h1 ^ u[i], 16777619); h2 = Math.imul(h2 + u[i] | 0, 2654435761) ^ (h2 >>> 15); }
    return (h1 >>> 0).toString(36) + '.' + (h2 >>> 0).toString(36) + '.' + u.length; };
  window.__qxInventory = function(opt = {}){
    const A = _qx3d.getAssembly(); A.updateMatrixWorld(true);
    const objs = []; const pathOf = new Map();
    (function walk(o, p){ pathOf.set(o, p); objs.push(o); o.children.forEach((c, i) => walk(c, p + '/' + i)); })(A, '');
    const mats = new Map(), geos = new Map(), texs = new Map();
    const idx = (m, x) => { if(!m.has(x)) m.set(x, m.size); return m.get(x); };
    const val = (v, d = 0, seen = new Set()) => {
      if(v === null || v === undefined) return v === null ? null : '∅';
      const t = typeof v;
      if(t === 'number') return Number.isFinite(v) ? v : String(v);
      if(t === 'string' || t === 'boolean') return v;
      if(t === 'function') return 'ƒ';
      if(t !== 'object') return String(v);
      if(v.isObject3D) return 'O:' + (pathOf.has(v) ? pathOf.get(v) : 'вне:' + v.type);
      if(v.isMaterial) return 'M' + idx(mats, v);
      if(v.isBufferGeometry || v.isGeometry) return 'G' + idx(geos, v);
      if(v.isTexture) return 'T' + idx(texs, v);
      if(v.isVector2 || v.isVector3 || v.isVector4 || v.isQuaternion || v.isColor || v.isEuler) return v.toArray();
      if(v.isMatrix3 || v.isMatrix4) return Array.from(v.elements);
      if(ArrayBuffer.isView(v)) return v.constructor.name + ':' + hashBytes(v);
      if(typeof Element !== 'undefined' && v instanceof Element) return '<' + v.tagName + (v.width !== undefined ? ' ' + v.width + '×' + v.height : '') + '>';
      if(d > 7) return '…';
      if(seen.has(v)) return '↺'; seen.add(v);
      let out;
      if(Array.isArray(v)) out = v.map(x => val(x, d + 1, seen));
      else { out = {}; for(const k of Object.keys(v).sort()) if(k[0] !== '_' && k !== 'uuid') out[k] = val(v[k], d + 1, seen); }
      seen.delete(v); return out;
    };
    const geoLine = g => { const at = {}; for(const k of Object.keys(g.attributes).sort()){ const a = g.attributes[k]; at[k] = [a.itemSize, a.count, !!a.normalized, a.array.constructor.name, hashBytes(a.array)]; }
      return JSON.stringify({type: g.type, params: val(g.parameters), at, index: g.index ? [g.index.count, hashBytes(g.index.array)] : null, groups: g.groups.map(x => [x.start, x.count, x.materialIndex]),
        draw: [g.drawRange.start, g.drawRange.count], morph: Object.keys(g.morphAttributes || {}), userData: val(g.userData)}); };
    const matLine = m => { const o = {}; for(const k of Object.keys(m).sort()){ if(k[0] === '_' || k === 'uuid' || k === 'id' || k === 'version') continue; o[k] = val(m[k]); } return JSON.stringify({type: m.type, ...o}); };
    const texLine = t => { const im = t.image; return JSON.stringify({type: t.constructor && t.constructor.name, image: im ? (im.width !== undefined ? [im.tagName || 'img', im.width, im.height] : 'data') : null,
      wrap: [t.wrapS, t.wrapT], repeat: t.repeat.toArray(), offset: t.offset.toArray(), center: t.center.toArray(), rotation: t.rotation, filters: [t.minFilter, t.magFilter], aniso: t.anisotropy, flipY: t.flipY, enc: t.encoding, mip: t.generateMipmaps, fmt: [t.format, t.type], userData: val(t.userData)}); };
    const lines = [];
    for(const o of objs){
      const e = {p: pathOf.get(o), t: o.type, n: o.name, v: o.visible, sh: [o.castShadow, o.receiveShadow], fc: o.frustumCulled, ro: o.renderOrder, mau: o.matrixAutoUpdate, ly: o.layers.mask,
        pos: o.position.toArray(), q: o.quaternion.toArray(), s: o.scale.toArray(), ud: val(o.userData), kids: o.children.length};
      if(o.geometry) e.g = 'G' + idx(geos, o.geometry);
      if(o.material) e.m = Array.isArray(o.material) ? o.material.map(m => 'M' + idx(mats, m)) : 'M' + idx(mats, o.material);
      if(o.isInstancedMesh){ e.inst = [o.count, hashBytes(o.instanceMatrix.array), o.instanceColor ? hashBytes(o.instanceColor.array) : null]; }
      if(o.isSprite) e.center = o.center.toArray();
      if(o.isLight) e.light = [o.color.getHex(), o.intensity];
      lines.push(JSON.stringify(e));
    }
    // материалы и геометрии — после объектов (индексы назначены обходом); текстуры — после материалов
    const gl = [...geos.keys()].map((g, i) => 'G' + i + ' ' + geoLine(g));
    const ml = [...mats.keys()].map((m, i) => 'M' + i + ' ' + matLine(m));
    const tl = [...texs.keys()].map((t, i) => 'T' + i + ' ' + texLine(t));
    const ex = new Set(opt.exclude || []);
    const wk = opt.windowKeys || Object.keys(window).filter(k => /^(QX|_qx|__qx)/.test(k));
    const wl = wk.filter(k => !ex.has(k)).sort().map(k => 'W ' + k + ' ' + JSON.stringify(val(window[k], 3)));
    const pl = typeof PART_INFO !== 'undefined' ? ['PART_INFO ' + JSON.stringify(val(PART_INFO))] : [];
    const all = [...lines, ...gl, ...ml, ...tl, ...wl, ...pl];
    return {digest: h53(all.join('\n')), count: {objects: objs.length, meshes: objs.filter(o => o.isMesh).length, geometries: geos.size, materials: mats.size, textures: texs.size, window: wl.length}, lines: all};
  };
})();
