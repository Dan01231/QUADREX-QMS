/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ---- УЗЕЛ СБОРКИ «source-feedthroughs» — вводы камеры источника: питание репеллера через заднюю крышку и токовводы
   накала, анода и линзы ---- 1.39: код перенесён без изменений из buildAssembly (src/model3d/assembly.js); вызов —
   QXUnits.run('source-feedthroughs', K) при cfg.visSource. Первая строка функции берёт из общего набора K только
   нужные узлу имена (размеры, материалы, генераторы деталей buildAssembly). */
QXUnits.register('source-feedthroughs', function(K){
  const {annulusPlate, assemblyGroup, boltMat, boltRing, chamberR, flangeMat, metalMat, srcCapThk, srcCapZ, srcOv,
    srcPorts, srcStemHoleR, srcStemY, wallFeedthrough} = K;
  /* ДОБАВЛЕНО — это и была главная недоработка узла. Ввод питания репеллера
     единственным из всей оптики выходит из камеры наружу, но не имел НИ ОДНОГО
     признака гермоввода: из зелёной крышки просто торчал керамический стержень,
     собранный ровно из тех же деталей, что три внутренние распорки электрода.
     Отсюда и читалось «в диск входит несколько одинаковых стоек, а наружу выходит
     одна» — понять, какая из них ввод, было невозможно. Теперь врезка оформлена тем
     же языком, что все прочие вводы модели: приварной кольцевой воротник с настоящим
     отверстием, сварной валик по стыку с крышкой и мини-фланец CF с болтовым кольцом.
     Хардвер приварен к крышке, поэтому живёт вместе с КОРПУСОМ; керамика, гайка,
     колпачок и кабель — вместе с внутренним механизмом. */
  currentPart = "hvFeed";
  const hvCapOut = srcCapZ - srcCapThk/2;            // наружная плоскость крышки
  /* отверстие воротника и фланца НЕ равно апертуре крышки: при одинаковом радиусе две
     цилиндрические поверхности совпали бы на глубине перекрытия и стык замерцал. Взято
     0.96·r_отв — металл воротника перекрывает и кромку крышки, и тело керамики
     (0.262 против 0.237), поэтому кольцевой щели тоже нет. */
  const hvBore = srcStemHoleR*0.96;
  const hvColThk = chamberR*0.05, hvColR = srcStemHoleR*2.0;
  const hvColZ0 = hvCapOut - hvColThk + srcOv;       // воротник заходит в тело крышки
  const hvCol = annulusPlate(hvBore, hvColR, hvColThk,
    metalMat(0x51606e, {roughness:0.5}), 32);
  hvCol.position.set(0, srcStemY, hvColZ0);
  assemblyGroup.add(hvCol);
  const hvBead = new THREE.Mesh(                      // сварной валик в углу «воротник–крышка»
    new THREE.TorusGeometry(hvColR, chamberR*0.013, 8, 26), metalMat(0x6d7a87, {roughness:0.62}));
  hvBead.position.set(0, srcStemY, hvCapOut);
  assemblyGroup.add(hvBead);
  const hvFlThk = chamberR*0.035, hvFlR = hvColR*1.28;
  const hvFlZ1 = hvColZ0 + hvColThk*0.15;            // фланец надвинут на воротник
  const hvFl = annulusPlate(hvBore*1.03, hvFlR, hvFlThk, flangeMat, 32);   // 1.32: см. wallFeedthrough
  hvFl.position.set(0, srcStemY, hvFlZ1 - hvFlThk);
  assemblyGroup.add(hvFl);
  assemblyGroup.add(boltRing(new THREE.Vector3(0, srcStemY, hvFlZ1 - hvFlThk/2),
    new THREE.Vector3(0,0,1), (hvBore + hvFlR)/2, 6, chamberR*0.016, hvFlThk*1.7, boltMat));

  /* ДОБАВЛЕНО: два токоввода накала на верхних образующих обечайки. Ток нити и её
     потенциал (десятки вольт) подводятся через керамические изоляторы с юбками —
     то же исполнение, что у вводов камеры детектора, поэтому обе камеры собраны
     из одинаковых по стилю узлов.
     ИСПРАВЛЕНО: оба ввода наследовали метку предыдущей детали и в подсказке при
     наведении подписывались «Входной капилляр» — на кольце катода висели два
     капилляра напуска. Получили собственную метку. */
  currentPart = "filamentFeed";
  srcPorts.forEach(p=>{
    currentPart = p.kind || "filamentFeed";       /* 1.36: вводы анода и линзы — свои метки */
    wallFeedthrough(p.theta, p.z, p.r, {insLen: chamberR*0.19, ribs:[0.34], bolts:6});
  });
  currentPart = "filamentFeed";
});

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/units/source-feedthroughs.js");
