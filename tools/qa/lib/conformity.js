/* 1.43: СООТВЕТСТВИЕ ПОКУПНЫХ ИЗДЕЛИЙ ДОКУМЕНТАМ ИЗГОТОВИТЕЛЕЙ.
   window.__qxConformity(mode) → [{id, item, short, cite, rows: [{param, doc, model, dec}]}] — размеры изделий режима mode (A, B или C),
   измеренные в сцене по вершинам деталей (признаки userData.feature), и те же размеры по документу изготовителя, мм.
   Документы: HiPace 80 — лист данных и руководство PT 0208 BEN (раздел Dimensions; исполнение CF-F на 6,2 мм выше ISO-K); PKR 251 — руководство
   BG 5155 BEN; Swagelok BM — MS-01-23, H — MS-01-36, DH — CORP-0130; VAT 01032-CE21 — чертёж 316619; VAT 26428-KA41 — чертёж 240055;
   Ferrovac MD40HT — чертёж Rev D; Edwards nXDS6i — руководство A735-01-880; Spellman MPS — страница изделия. Дюймовые размеры переведены в мм. */
(function(){
  function run(mode){
    const A = _qx3d.getAssembly(); A.updateMatrixWorld(true);
    const vis = o => { for(let n = o; n; n = n.parent) if(!n.visible) return false; return true; };
    const tag = o => { for(let n = o; n; n = n.parent) if(n.userData && n.userData.part) return n.userData.part; return ''; };
    const pick = (part, re) => { const a = []; A.traverse(o => { if(o.isMesh && !o.isInstancedMesh && vis(o) && tag(o) === part && re.test(o.userData.feature || '')) a.push(o); }); return a; };
    const v = new THREE.Vector3();
    /* габарит по вершинам (а не по повёрнутым габаритам геометрий) */
    const box = (part, re) => { const b = new THREE.Box3(); for(const o of pick(part, re)){ const p = o.geometry.attributes.position; for(let i = 0; i < p.count; i++) b.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); } return b; };
    /* протяжённость вдоль направления d и наибольшее удаление от оси (c, d) */
    const along = (part, re, d) => { let lo = Infinity, hi = -Infinity; for(const o of pick(part, re)){ const p = o.geometry.attributes.position; for(let i = 0; i < p.count; i++){ const t = v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).dot(d); if(t < lo) lo = t; if(t > hi) hi = t; } } return [lo, hi]; };
    const radial = (part, re, c, d) => { let r = 0; const w = new THREE.Vector3(); for(const o of pick(part, re)){ const p = o.geometry.attributes.position; for(let i = 0; i < p.count; i++){ w.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).sub(c); const t = w.dot(d); r = Math.max(r, Math.sqrt(Math.max(0, w.lengthSq() - t*t))); } } return r; };
    const S = b => b.getSize(new THREE.Vector3()), Cn = b => b.getCenter(new THREE.Vector3()), mm = x => +(x*10).toFixed(2);
    const R = (param, doc, model, dec) => ({param, doc, model: mm(model), dec: dec === undefined ? 1 : dec});
    const out = [];
    if(mode === 'A'){
      { const fl = box('turbo', /^turboInletFlangeCF63$/), hs = box('turbo', /^turboHousing$/), fp = box('turbo', /^turboForelinePipe$/), vt = box('turbo', /^turboVentThread$/), pg = box('turbo', /^turboPurgeGasThread$/), tc = box('turbo', /^turboControllerTC110$/);
        let kf = Infinity; for(const o of pick('turbo', /^kf16Flange$/)) kf = Math.min(kf, new THREE.Box3().setFromObject(o).max.z);
        const ax = Cn(fl);   /* ось насоса — по x, через центр фланца */
        out.push({id: 'hipace80', item: 'Турбомолекулярный насос Pfeiffer HiPace 80 с блоком TC 110, DN 63 CF-F', short: 'насос HiPace 80', cite: 'hipace80man', rows: [
          R('Наружный диаметр входного фланца', 113.5, S(fl).y), R('Толщина входного фланца', 17.5, S(fl).x), R('Высота от плоскости фланца до торца корпуса', 155.2, fl.max.x - hs.min.x),
          R('Наибольший диаметр корпуса', 97, S(hs).z), R('Ось выхода DN 16 ISO-KF от плоскости фланца', 125.7, fl.max.x - Cn(fp).x), R('Торец фланца выхода от оси насоса', 65, kf - ax.z),
          R('Ось винта напуска от плоскости фланца', 97.2, fl.max.x - Cn(vt).x), R('Ось порта запирающего газа от плоскости фланца', 123.2, fl.max.x - Cn(pg).x),
          R('Блок TC 110: ширина', 55, S(tc).z), R('Блок TC 110: высота', 100, S(tc).x), R('Блок TC 110: толщина', 37.5, S(tc).y), R('Наружная грань блока TC 110 от оси насоса', 89.3, tc.max.y - ax.y)]}); }
      { const mg = pick('gauge', /^gaugePKR251Body$/), el = pick('gauge', /^gaugeElectronicsCap$/);
        if(mg.length && el.length){ const c0 = Cn(box('gauge', /^gaugePKR251Body$/)), d = Cn(box('gauge', /^gaugeElectronicsCap$/)).sub(c0).normalize();
          const m = along('gauge', /^gaugePKR251Body$/, d), e = along('gauge', /^gaugeElectronicsCap$/, d), f = along('gauge', /^gaugeFlangeCF40$/, d), cn = along('gauge', /^gaugeConnector(GO6)?$|^gaugeSocketGO6WF$/, d);
          out.push({id: 'pkr251', item: 'Вакуумметр Pfeiffer PKR 251, DN 40 CF-F', short: 'вакуумметр PKR 251', cite: 'pkr251man', rows: [
            R('От плоскости фланца до торца блока электроники', 107, e[1] - f[0]), R('От плоскости фланца до магнитного блока', 24, m[0] - f[0]), R('Длина магнитного блока', 28, m[1] - m[0]),
            R('Диаметр магнитного блока', 63.5, 2*radial('gauge', /^gaugePKR251Body$/, c0, d)), R('Длина блока электроники (от магнитного блока до торца)', 55, e[1] - m[1]), R('Выступ разъема с кабельной розеткой за торец блока электроники', 20, cn[1] - e[1])]}); } }
      { const all = box('leakValve', /^leakValve(Body|Knob|InletNut|OutletNut|InletEnd|OutletEnd)$/), bd = box('leakValve', /^leakValveBody$/), kn = box('leakValve', /^leakValveKnob$/), en = box('leakValve', /^leakValve(Inlet|Outlet)End$/);
        out.push({id: 'bm', item: 'Дозирующий сильфонный клапан Swagelok SS-4BMG', short: 'клапан SS-4BMG', cite: 'swbm', rows: [
          R('Высота от основания корпуса до верха рукоятки (клапан открыт)', 133, all.max.y - bd.min.y), R('Длина по торцам накидных гаек', 62.5, S(all).z), R('Ширина корпуса', 25.4, S(bd).x),
          R('Ось трубок над основанием корпуса', 14.2, Cn(en).y - bd.min.y), R('Диаметр рукоятки', 25.9, S(kn).x)]}); }
      { const all = box('transferLine', /^hotValve(Body|Bonnet|Actuator|ActuatorCap|AirFitting|AirNut)$/), bd = box('transferLine', /^hotValveBody$/), ac = box('transferLine', /^hotValveActuatorCap$/);
        const part = pick('transferLine', /^hotValveBody$/).length ? 'transferLine' : null;
        if(part) out.push({id: 'dh', item: 'Мембранный клапан Swagelok 6LVV-DH6BW6-P-C с пневмоприводом', short: 'клапан DH', cite: 'swdh', rows: [
          R('Высота', 102, S(all).y), R('Ширина корпуса', 31.8, S(bd).x), R('Длина по торцам патрубков под сварку', 57.2, S(bd).z), R('Диаметр привода', 28.3, S(ac).x)]}); }
    }
    if(mode === 'B'){
      { const bd = box('bGate', /^gateBody$/), all = box('bGate', /^gate(Body|Actuator\w*)$/), cy = box('bGate', /^gateActuatorCylinder$/);
        const gk = []; A.traverse(o => { if(o.isMesh && vis(o) && tag(o) === 'bcGasket' && o.userData.feature === 'cfGasket'){ const c = Cn(new THREE.Box3().setFromObject(o)); if(Math.abs(c.x) < 3.6 && Math.abs(c.y) < 3.6) gk.push(c.z); } });
        gk.sort((a, b) => b - a);   /* плоскости стыков линии шлюза: затвор | переходник, шлюз | затвор, ввод | шлюз */
        out.push({id: 'vat010', item: 'Затвор VAT 01032-CE21, DN 40 CF-F, пневмопривод', short: 'затвор VAT 01032', cite: 'vat010dwg', rows: [
          R('Расстояние между плоскостями фланцев', 35, gk.length >= 2 ? gk[0] - gk[1] : NaN), R('Диаметр диска корпуса', 76.5, S(bd).x), R('Ширина крышки вдоль оси прохода', 45, S(bd).z),
          R('От оси прохода до верха привода', 265.5, all.max.y - Cn(bd).y + (Cn(bd).y - 0)), R('Сторона корпуса привода', 70, S(cy).x)]}); }
      { const bd = box('bRoughValve', /^roughValveBody$/), all = box('bRoughValve', /^roughValve(Body|Actuator|ActuatorCap)$/);
        out.push({id: 'vat264', item: 'Угловой клапан VAT 26428-KA41, DN 25 ISO-KF', short: 'клапан VAT 264', cite: 'vat264dwg', rows: [
          R('Сторона корпуса', 48, S(bd).z), R('От торца седлового фланца до торца привода', 110.6, S(all).y), R('От торца бокового фланца до дальней грани корпуса', 74, S(bd).x)]}); }
      { const en = box('bVent', /^ventValve(Inlet|Outlet)End$/), bd = box('bVent', /^ventValveBody$/), hd = box('bVent', /^ventValveHandle$/), s = S(en), L = Math.max(s.x, s.y, s.z), sb = S(bd), sh = S(hd);
        const up = sh.x < sh.y && sh.x < sh.z ? 'x' : sh.y < sh.z ? 'y' : 'z';   /* ось шпинделя — по наименьшему размеру рукоятки */
        out.push({id: 'hvcr', item: 'Сильфонный клапан Swagelok SS-4H-VCR', short: 'клапан SS-4H-VCR', cite: 'swh', rows: [
          R('Длина по торцам VCR', 53.8, L), R('Высота от основания корпуса до верха рукоятки', 60.5, hd.max[up] - bd.min[up] > 0 && Math.abs(hd.max[up] - bd.min[up]) > Math.abs(bd.max[up] - hd.min[up]) ? hd.max[up] - bd.min[up] : bd.max[up] - hd.min[up]),
          R('Диаметр рукоятки', 35.1, Math.max(...['x', 'y', 'z'].filter(k => k !== up).map(k => sh[k])))]}); }
      { const fl = box('bDrive', /^driveFlange$/), tb = box('bDrive', /^driveGuideTube$/), s = S(fl), t = S(tb);
        out.push({id: 'md40ht', item: 'Магнитный линейно-поворотный ввод Ferrovac MD40HT-0200-0030', short: 'ввод MD40HT', cite: 'ferrovacdwg', rows: [
          R('Наружный диаметр фланца DN40CF', 69.5, Math.max(s.x, s.y)), R('Толщина фланца', 13, s.z), R('Наружный диаметр направляющей трубы', 11, Math.max(t.x, t.y))]}); }
      { const b = box('bcRough', /^/), s = S(b);   /* габарит насоса по руководству A735-01-880, рис. 8: 432 × 282 × 302 мм (высота — до верха рым-болта) */
        out.push({id: 'nxds6i', item: 'Спиральный насос Edwards nXDS6i', short: 'насос nXDS6i', cite: 'nxds2024', rows: [R('Длина', 432, s.z), R('Ширина', 282, s.x), R('Высота до верха рым-болта', 302, s.y)]}); }
    }
    if(mode === 'C'){
      { const cs = box('cHighVoltage', /^hvModuleCase$/), s = S(cs), d = [s.x, s.y, s.z].sort((a, b) => a - b);
        out.push({id: 'mps', item: 'Модуль высокого напряжения Spellman MPS5P10/24', short: 'модуль MPS', cite: 'spellmanmps', rows: [R('Высота', 30, d[0]), R('Ширина', 70, d[1]), R('Глубина', 130, d[2])]}); }
    }
    return out;
  }
  window.__qxConformity = run;
})();
