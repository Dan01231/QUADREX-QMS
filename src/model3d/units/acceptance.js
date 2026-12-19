/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ---- УЗЕЛ СБОРКИ «acceptance» — область видимости иона (акцептанс-объём) ---- 1.39: код перенесён без изменений из
   buildAssembly (src/model3d/assembly.js); вызов — QXUnits.run('acceptance', K) при cfg.visAcceptance. Первая строка
   функции берёт из общего набора K только нужные узлу имена (размеры, материалы, генераторы деталей buildAssembly). */
/* --- ОБЛАСТЬ ВИДИМОСТИ ИОНА (акцептанс-объём) ---------------------------------
   Полупрозрачный объём, показывающий, ОТКУДА ион вообще может долететь до
   детектора: конус от зоны ионизации (диаметр ~0,8·r₀ у скиммера) сходится к
   входной апертуре квадруполя (Ø 0,9·r₀) и продолжается цилиндром апертуры
   r₀ до выхода фильтра. Всё, что стартует вне этого объёма с нулевым углом,
   либо не попадает в апертуру, либо (внутри стержней) неустойчиво и уходит в
   стержень. Границы объёма согласованы с моделью акцептанса вкладки «3D»
   (ползунки нач. смещения x₀/y₀ ≤ 0,9·r₀, углы влёта ≤ 0,5 рад/2π условных).
   Материал: аддитивный, глубина не пишет — объём читается как свечение и
   не ломает сортировку прозрачных деталей обечайки. */
QXUnits.register('acceptance', function(K){
  const {assemblyGroup, bellowsLen, r0, rodLen, zQuadEnd, zQuadStart} = K;
  currentPart = "ionVolume";
  const accMat = new THREE.MeshBasicMaterial({color:0x6fdc8c, transparent:true,
    opacity:0.10, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending});
  // конус сходимости: от плоскости скиммера к входу в стержни
  const accInZ = zQuadStart - bellowsLen*1.1;        // условная плоскость зоны ионизации
  const coneR0 = r0*1.15;                            // радиус на стороне источника (огибающая пучка + запас)
  const coneGeo = new THREE.CylinderGeometry(r0*0.95, coneR0, zQuadStart - accInZ, 40, 1, true);
  const cone = new THREE.Mesh(coneGeo, accMat);
  cone.rotation.x = Math.PI/2;
  cone.position.z = (accInZ + zQuadStart)/2;
  assemblyGroup.add(cone);
  // цилиндр апертуры внутри стержней — весь пролёт фильтра
  const aperGeo = new THREE.CylinderGeometry(r0, r0, rodLen, 40, 1, true);
  const aper = new THREE.Mesh(aperGeo, accMat.clone());
  aper.material.opacity = 0.055;
  aper.rotation.x = Math.PI/2;
  aper.position.z = 0;
  assemblyGroup.add(aper);
  // выходной конус к детектору
  const accOutZ = zQuadEnd + bellowsLen*1.1;
  const coneOutGeo = new THREE.CylinderGeometry(coneR0*0.8, r0*0.95, accOutZ - zQuadEnd, 40, 1, true);
  const coneOut = new THREE.Mesh(coneOutGeo, accMat.clone());
  coneOut.material.opacity = 0.08;
  coneOut.rotation.x = Math.PI/2;
  coneOut.position.z = (zQuadEnd + accOutZ)/2;
  assemblyGroup.add(coneOut);
});

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/units/acceptance.js");
