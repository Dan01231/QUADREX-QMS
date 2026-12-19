/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ---- УЗЕЛ СБОРКИ «mounts» — опорные платы держателя стержней с винтами M3 ---- 1.39: код перенесён без изменений из
   buildAssembly (src/model3d/assembly.js); вызов — QXUnits.run('mounts', K) при cfg.visMounts. Первая строка функции
   берёт из общего набора K только нужные узлу имена (размеры, материалы, генераторы деталей buildAssembly). */
QXUnits.register('mounts', function(K){
  const {assemblyGroup, boltMat, cfg, hexNut, metalMat, plateOuterR, plateScrewA0, plateScrewN, plateScrewR, plateThk,
    plateZpos, r0} = K;
  currentPart = "mountPlate";
  [-1,1].forEach(sign=>{
    // опорная плата держателя стержней — теперь настоящая объёмная деталь (не плоское кольцо):
    // диск с отверстием под пучок, толщиной и фаской по кромке
    // плата должна накрывать стержни, отодвинутые на r0+rodR от оси; отверстие — под апертуру пучка
    const outerR = plateOuterR, innerR = r0*0.95, thick = plateThk;
    const plateZ = sign*plateZpos;
    const shape = new THREE.Shape();
    shape.absarc(0,0,outerR,0,Math.PI*2,false);
    const hole = new THREE.Path();
    hole.absarc(0,0,innerR,0,Math.PI*2,true);
    shape.holes.push(hole);
    if(cfg.visBellows) for(let i=0;i<plateScrewN;i++){ const a = plateScrewA0 + i*2*Math.PI/plateScrewN, h2 = new THREE.Path(); h2.absarc(Math.cos(a)*plateScrewR, Math.sin(a)*plateScrewR, 0.17, 0, Math.PI*2, true); shape.holes.push(h2); }   /* 1.38: сквозные отверстия Ø3,4 под винты */
    const plateGeo = new THREE.ExtrudeGeometry(shape, {depth:thick, bevelEnabled:true,
      bevelThickness:thick*0.18, bevelSize:thick*0.18, bevelSegments:2, curveSegments:32});
    plateGeo.translate(0,0,-thick/2);
    const plate = new THREE.Mesh(plateGeo, metalMat(0x384352, {roughness:0.55}));
    plate.position.z = plateZ;
    assemblyGroup.add(plate);
    // ИСПРАВЛЕНО: крепёжные винты по кругу платы. Раньше это был один цилиндр длиной
    // 1.4·толщины, симметрично проходивший СКВОЗЬ плату — головка торчала внутрь
    // вакуумного объёма. Теперь стержень винта заглублён в плату, а шестигранная
    // головка сидит на её наружной грани.
    if(cfg.visBellows){
      /* 1.38: винты M3×7 ISO 4762: головка на внутренней грани платы (посадка 0,03 мм), стержень сквозь плату в глухое
         резьбовое отверстие фланца сильфона (до его тыльной грани остаётся 0,47 мм); шлиц под ключ — тёмный шестигранник */
      const innerFace = plateZ - sign*thick*0.68, sockMat = metalMat(0x2c3136, {roughness:0.55, metalness:0.6});
      for(let i=0;i<plateScrewN;i++){
        const a = plateScrewA0 + i*2*Math.PI/plateScrewN, px = Math.cos(a)*plateScrewR, py = Math.sin(a)*plateScrewR;
        const head = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.30, 24), boltMat);
        head.rotation.x = Math.PI/2; head.position.set(px, py, innerFace - sign*(0.15 - 0.003)); head.userData.feature = 'mountPlateScrew'; assemblyGroup.add(head);
        const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.70, 16), boltMat);
        shank.rotation.x = Math.PI/2; shank.position.set(px, py, innerFace + sign*0.35); shank.userData.feature = 'mountPlateScrewShank'; assemblyGroup.add(shank);
        const sock = hexNut(new THREE.Vector3(px, py, innerFace - sign*0.317), new THREE.Vector3(0,0,sign), 0.25, 0.05, sockMat);
        sock.userData.feature = 'mountPlateScrewSocket'; assemblyGroup.add(sock);
      }
    }
  });
});

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/units/mounts.js");
