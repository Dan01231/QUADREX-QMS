/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ---- УЗЕЛ СБОРКИ «source-chamber» — камера ионного источника: обечайка, задняя крышка, капилляр ---- 1.39: код
   перенесён без изменений из buildAssembly (src/model3d/assembly.js); вызов — QXUnits.run('source-chamber', K) при
   cfg.visSource. Первая строка функции берёт из общего набора K только нужные узлу имена (размеры, материалы,
   генераторы деталей buildAssembly). Узел возвращает capiZ0 — QXUnits.run вливает это в K для следующих узлов (срез
   капилляра — для узла ввода A). */
/* --- камера ионного источника (слева): оболочка и внутренние узлы теперь
       переключаются НЕЗАВИСИМО друг от друга — можно скрыть корпус и оставить
       только механизм на виду (разнесённая/exploded-схема), как на учебном стенде --- */
QXUnits.register('source-chamber', function(K){
  const {assemblyGroup, bellowsR, boreMatShared, boreSleeve, cfg, chamberEndJoint, chamberLen, chamberR, hexNut, hexNutB,
    holedPlate, metalMat, nutMat, perforatedShell, reducerPlate, srcCapHoleR, srcCapiR, srcCapiWall, srcCapThk,
    srcCapZ, srcPorts, srcStemHoleR, srcStemY, thickShell, wallThk, zSourceCenter} = K;
  currentPart = "sourceChamber";
  // ИСПРАВЛЕНО: обечайка была с торцевыми дисками, когда внутренности скрыты
  // (openEnded = cfg.visInternals). Диск со стороны сильфона перекрывал сам
  // вакуумный тракт — пучок «упирался в заглушку». Теперь обечайка всегда
  // открытая, а торцы закрыты штатными деталями: крышкой с апертурами
  // капилляра и ввода репеллера сзади и кольцом-переходом к сильфону спереди.
  // ДОБАВЛЕНО: обечайка строится ПЕРФОРИРОВАННОЙ — в ней прорезаны настоящие
  // отверстия под токовводы накала. Раньше стенка была глухой, а две стойки
  // накала просто упирались в неё снаружи, «запитанные ниоткуда».
  const chGeo=thickShell(perforatedShell(chamberR,chamberLen,zSourceCenter,srcPorts,128,40),chamberR,wallThk);
  const chMat = cfg.visInternals
    ? new THREE.MeshStandardMaterial({color:0x9ba8b3,transparent:cfg.housingWallOpacity<1,opacity:cfg.housingWallOpacity,roughness:.32,metalness:.82,side:THREE.DoubleSide,depthWrite:cfg.housingWallOpacity>=1})
    : metalMat(0x2e3742, {roughness:0.5, side:THREE.DoubleSide});
  const ch = new THREE.Mesh(chGeo, chMat);
  ch.position.z = 0;   // геометрия уже построена в мировых координатах по оси Z
  assemblyGroup.add(ch);
  // Грани каждого отверстия уже входят в замкнутую оболочку thickShell.
  // кольцо-переход камера -> сильфон на стыке (тракт замкнут без щели)
  assemblyGroup.add(reducerPlate(zSourceCenter + chamberLen/2, bellowsR, chamberR-wallThk,
    metalMat(0x51606e, {roughness:0.5}), 0.003));

  /* задняя крышка камеры — ОДНА плита с ТРЕМЯ настоящими апертурами:
     центральная под капилляр ввода пробы, смещённая (y = −0.42·R) под
     изолятор штока репеллера и ВЕРХНЯЯ-ЛЕВАЯ (x = −0.44·R, y = +0.42·R)
     под штуцер обогреваемого дугового перехода узла ввода проб (пар после
     натекателя входит в камеру через неё — см. блок inletBlock ниже).
     Раньше крышка собиралась из двух плоских кольцевых поверхностей и
     обода, то есть могла иметь только одно отверстие, и шток репеллера
     протыкал металл вслепую — ровно там же, где входит капилляр. */
  const capMat=metalMat(0x9ba8b3,{roughness:.32,metalness:.82,side:THREE.DoubleSide});
  const srcCap = holedPlate(chamberR*0.98,
    [{x:0, y:0, r:srcCapHoleR}, {x:0, y:srcStemY, r:srcStemHoleR}].concat(window.QXInlets?.mode==='B'?[{x:2.0,y:0,r:.22}]:[]),
    srcCapThk, capMat, 64);
  srcCap.position.z = srcCapZ - srcCapThk/2;
  assemblyGroup.add(srcCap);
  chamberEndJoint(srcCapZ, 1);                       /* 1.36: хомутовый стык крышки вместо тора */

  /* капилляр ввода пробы — внешний штуцер, вкручен в заднюю крышку камеры,
     поэтому привязан к видимости КОРПУСА, а не «внутреннего механизма».
     ИСПРАВЛЕНО: капилляр был СПЛОШНЫМ цилиндром — деталь, вся суть которой в
     сквозном канале, не имела ни канала, ни толщины стенки, и по модели было
     непонятно, как проба вообще попадает в камеру. Теперь это труба: наружная
     поверхность, внутренний просвет и кольцевые торцы, на которых видна стенка;
     канал просматривается насквозь от наружного среза до объёма камеры. */
  currentPart = "capillary";
  const capiLen = chamberLen*0.5;
  const capiZ1 = srcCapZ + chamberLen*0.05;        // внутренний срез (в объёме камеры)
  const capiZ0 = capiZ1 - capiLen;                 // наружный срез (под накидную гайку)
  const capiBoreR = srcCapiR - srcCapiWall;
  const capiOuterMat = metalMat(0x9aa5b1, {roughness:0.35, side:THREE.DoubleSide});
  const capiFaceMat = metalMat(0x8b97a3, {roughness:0.4, side:THREE.DoubleSide});
  const capiWallMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(srcCapiR, srcCapiR, capiLen, 28, 1, true), capiOuterMat);
  capiWallMesh.rotation.x = Math.PI/2;
  capiWallMesh.position.z = (capiZ0 + capiZ1)/2;
  assemblyGroup.add(capiWallMesh);
  const capiBore = new THREE.Mesh(
    new THREE.CylinderGeometry(capiBoreR, capiBoreR, capiLen*0.998, 24, 1, true), boreMatShared);
  capiBore.rotation.x = Math.PI/2;
  capiBore.position.z = (capiZ0 + capiZ1)/2;
  assemblyGroup.add(capiBore);
  [capiZ0, capiZ1].forEach(fz=>{                   // кольцевые торцы: видна толщина стенки
    if(fz===capiZ0 && window.QXInlets?.mode==='D')return;  // Internal seam at the welded transition.
    const face = new THREE.Mesh(new THREE.RingGeometry(capiBoreR, srcCapiR, 28), capiFaceMat);
    face.position.z = fz;
    assemblyGroup.add(face);
  });
  // накидная гайка обжимного соединения на наружной стороне крышки.
  // ИСПРАВЛЕНО: опорный торец гайки лежал РОВНО в плоскости крышки — совпадающие
  // поверхности мерцали. Гайка утоплена в крышку на 0.008·L.
  /* 1.41: гайка с каналом под капилляр (до 1.41 — сплошной шестигранник, капилляр «проходил» сквозь металл);
     гайку на трубке поворачивают рожковым ключом */
  { const un = hexNutB(new THREE.Vector3(0, 0, srcCapZ - srcCapThk/2 - chamberLen*0.014),
      new THREE.Vector3(0,0,1), srcCapiR*3.0, chamberLen*0.044, nutMat, srcCapiR + 0.003);   /* зазор 0,03 мм — стенки канала и капилляра не совпадают */
    un.userData.feature = 'capillaryUnionNut'; assemblyGroup.add(un); }
  return {capiZ0};
});

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/units/source-chamber.js");
