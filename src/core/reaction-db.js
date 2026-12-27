/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ======================================================================
   БАЗА ДАННЫХ ХИМИЧЕСКИХ СИСТЕМ
   ====================================================================== */
// Reference atoms are the most abundant nuclides (NIST Atomic Weights and
// Isotopic Compositions). Masses in the EI examples anchor the most abundant
// spectral line. Binding-energy mass defects are below the shown precision.
const EI_ATOM_U = Object.freeze({ C:12, N:14.00307400443, O:15.99491461957, Ti:47.94794198, Fe:55.93493633, Cu:62.92959772, Au:196.96656879 });
const EI_ELECTRON_U = 0.000548579909;
const REACTION_DB = {
  fe_ce_redox: {
    name: "Fe²⁺ / Ce⁴⁺ — перенос электрона",
    description: "Ион железа Fe²⁺ отдаёт электрон иону церия Ce⁴⁺. В ходе реакции на короткое время образуется промежуточный комплекс.",
    species: {
      "Fe2+": {display:"Fe²⁺", mass:55.845, charge:2, role:"reactant", formula:{Fe:1}},
      "Ce4+": {display:"Ce⁴⁺", mass:140.116, charge:4, role:"reactant", formula:{Ce:1}},
      "I":    {display:"[FeCe]⁶⁺*", mass:195.961, charge:6, role:"intermediate", formula:{Fe:1,Ce:1}},
      "Fe3+": {display:"Fe³⁺", mass:55.845, charge:3, role:"product", formula:{Fe:1}},
      "Ce3+": {display:"Ce³⁺", mass:140.116, charge:3, role:"product", formula:{Ce:1}}
    },
    reactions: [
      {reactants:{"Fe2+":1,"Ce4+":1}, products:{"I":1}, k:500.0, ea:45, label:"ассоциация (k1)"},
      {reactants:{"I":1}, products:{"Fe2+":1,"Ce4+":1}, k:200.0, ea:60, label:"обратный распад (k-1)"},
      {reactants:{"I":1}, products:{"Fe3+":1,"Ce3+":1}, k:80.0, ea:55, label:"перенос электрона (k2)"}
    ],
    default_init: {"Fe2+":1.0, "Ce4+":1.0},
    t_max_default: 0.05,
    t_default: 298,
    p_default: 1e-5
  },
  ag_cl_precipitation: {
    name: "Ag⁺ / Cl⁻ — осаждение AgCl",
    description: "Два иона дают нейтральный осадок. AgCl электрически нейтрален и НЕ виден квадруполю — демонстрация исчезновения иона из ионной популяции.",
    species: {
      "Ag+":  {display:"Ag⁺", mass:107.868, charge:1, role:"reactant", formula:{Ag:1}},
      "Cl-":  {display:"Cl⁻", mass:35.453, charge:-1, role:"reactant", formula:{Cl:1}},
      "AgCl": {display:"AgCl↓ (нейтр.)", mass:143.321, charge:0, role:"product", ionization_efficiency:0}
    },
    reactions: [
      {reactants:{"Ag+":1,"Cl-":1}, products:{"AgCl":1}, k:300.0, ea:18, label:"осаждение (k1)"},
      {reactants:{"AgCl":1}, products:{"Ag+":1,"Cl-":1}, k:0.5, ea:25, label:"растворение (k-1, мал. Ksp)"}
    ],
    default_init: {"Ag+":1.0, "Cl-":1.0},
    t_max_default: 0.08,
    t_default: 298,
    p_default: 1e-5
  },
  esterification: {
    name: "Этерификация — все частицы нейтральны",
    description: "CH₃COOH + C₂H₅OH ⇌ эфир + H₂O. Ни одна частица не заряжена от природы.",
    species: {
      "AcOH":  {display:"CH₃COOH", mass:60.052, charge:0, role:"reactant", ionization_efficiency:0.15, formula:{C:2,H:4,O:2}},
      "EtOH":  {display:"C₂H₅OH", mass:46.068, charge:0, role:"reactant", ionization_efficiency:0.05, formula:{C:2,H:6,O:1}},
      "Ester": {display:"CH₃COOC₂H₅", mass:88.106, charge:0, role:"product", ionization_efficiency:0.5, formula:{C:4,H:8,O:2}},
      "H2O":   {display:"H₂O", mass:18.015, charge:0, role:"product", ionization_efficiency:0.0}
    },
    reactions: [
      {reactants:{"AcOH":1,"EtOH":1}, products:{"Ester":1,"H2O":1}, k:2.0, ea:50, label:"этерификация (k1)"},
      {reactants:{"Ester":1,"H2O":1}, products:{"AcOH":1,"EtOH":1}, k:0.5, ea:58, label:"гидролиз (k-1)"}
    ],
    default_init: {"AcOH":1.0, "EtOH":1.0},
    t_max_default: 4.0,
    t_default: 320,
    p_default: 1e-5
  },
  // В учебных сценариях скорости превращения заданы независимо от энергии
  // ионизации. Изотопные сателлиты строятся относительно основного изотополога.
  fe_ionization: {
    name: "Fe — ионизация электронным ударом",
    description: "Для железа основной изотопный пик ⁵⁶Fe⁺ имеет m/z 55,93439. В учебной кинетической модели при штатных настройках за 0,007 с превращается около 99,5 % железа.",
    species: {
      "Fe":  {display:"Fe", mass:EI_ATOM_U.Fe, charge:0, role:"reactant", ionization_efficiency:0, formula:{Fe:1}},
      "Fe+": {display:"Fe⁺", mass:EI_ATOM_U.Fe - EI_ELECTRON_U, charge:1, role:"product", formula:{Fe:1}}
    },
    reactions: [
      {reactants:{"Fe":1}, products:{"Fe+":1}, k:760.0, ea:16, label:"ионизация Fe (I = 7,90 эВ)"}
    ],
    default_init: {"Fe":1.0},
    t_max_default: 0.03,
    t_default: 298,
    p_default: 1e-5
  },
  /* N₂: kt = 180 · 0,007 = 1,26; ион 1 − e^−1,26 = 0,7163, нейтрал 0,2837. Единственный прогон
     набора, где к моменту отбора превращение ЯВНО не закончено, — на кинетике видно, как кривая
     иона ещё круто идёт вверх. Полка (0,995) достигается только к 0,03 с: 1 − e^−5,4. */
  n2_ionization: {
    name: "N₂ — ионизация электронным ударом",
    description: "Основной ион ¹⁴N₂⁺ имеет m/z 28,00560. Порог ионизации молекулярного азота составляет 15,58 эВ. При заданной в учебном сценарии скорости за 0,007 с превращается около 72 % азота.",
    species: {
      "N2":  {display:"N₂", mass:2 * EI_ATOM_U.N, charge:0, role:"reactant", ionization_efficiency:0, formula:{N:2}},
      "N2+": {display:"N₂⁺", mass:2 * EI_ATOM_U.N - EI_ELECTRON_U, charge:1, role:"product", formula:{N:2}}
    },
    reactions: [
      {reactants:{"N2":1}, products:{"N2+":1}, k:180.0, ea:30, label:"ионизация N₂ (I = 15,58 эВ)"}
    ],
    default_init: {"N2":1.0},
    t_max_default: 0.03,
    t_default: 298,
    p_default: 1e-5
  },
  /* C: kt = 340 · 0,007 = 2,38; ион 1 − e^−2,38 = 0,9075, нейтрал 0,0925. Самая лёгкая частица
     базы (12,01), поэтому на ней раньше всех срабатывает предупреждение о режиме ионопровода:
     при равной энергии скорость иона ∝ 1/√m, а число периодов ВЧ на длине квадруполя n ∝ 1/v,
     то есть у лёгкого иона n падает до порога 3,5 при меньшей энергии, чем у тяжёлого. */
  c_ionization: {
    name: "C — ионизация электронным ударом",
    description: "Основной изотопный пик ¹²C⁺ имеет m/z 11,99945. При увеличении энергии лёгкий ион проводит меньше периодов ВЧ-поля в фильтре, поэтому селективность по массе снижается.",
    species: {
      "C":  {display:"C", mass:EI_ATOM_U.C, charge:0, role:"reactant", ionization_efficiency:0, formula:{C:1}},
      "C+": {display:"C⁺", mass:EI_ATOM_U.C - EI_ELECTRON_U, charge:1, role:"product", formula:{C:1}}
    },
    reactions: [
      {reactants:{"C":1}, products:{"C+":1}, k:340.0, ea:22, label:"ионизация C (I = 11,26 эВ)"}
    ],
    default_init: {"C":1.0},
    t_max_default: 0.03,
    t_default: 298,
    p_default: 1e-5
  },
  /* Au: kt = 600 · 0,007 = 4,2; ион 1 − e^−4,2 = 0,9850, нейтрал 0,0150. Самая тяжёлая частица
     базы (196,97). Рабочая амплитуда ВЧ пропорциональна m/z, поэтому при развёртке вверх по массе
     генератор упирается в свой предел именно на золоте — на нём и проверяют запас по напряжению. */
  au_ionization: {
    name: "Au — ионизация электронным ударом",
    description: "Для ¹⁹⁷Au⁺ значение m/z равно 196,96602. При той же частоте и том же параметре устойчивости для такого тяжёлого иона требуется большая амплитуда ВЧ-напряжения.",
    species: {
      "Au":  {display:"Au", mass:EI_ATOM_U.Au, charge:0, role:"reactant", ionization_efficiency:0, formula:{Au:1}},
      "Au+": {display:"Au⁺", mass:EI_ATOM_U.Au - EI_ELECTRON_U, charge:1, role:"product", formula:{Au:1}}
    },
    reactions: [
      {reactants:{"Au":1}, products:{"Au+":1}, k:600.0, ea:18, label:"ионизация Au (I = 9,23 эВ)"}
    ],
    default_init: {"Au":1.0},
    t_max_default: 0.03,
    t_default: 298,
    p_default: 1e-5
  },
  // TiO⁺ имеет наибольшую долю у ⁴⁸Ti¹⁶O⁺. Интерференцию с ⁶³Cu⁺ создаёт
  // другая линия того же распределения — ⁴⁷Ti¹⁶O⁺. Выходы продуктов условны.
  cu_tio2_overlap: {
    name: "Cu и TiO₂ — наложение TiO⁺ на Cu⁺",
    description: "При номинальном m/z 63 перекрываются ⁶³Cu⁺ (62,92905) и ⁴⁷Ti¹⁶O⁺ (62,94612). Интервал 0,01708 соответствует m/Δm ≈ 3690. Основная линия TiO⁺ принадлежит ⁴⁸Ti¹⁶O⁺ при m/z 63,94231. Выходы ионов в сценарии иллюстративны.",
    species: {
      "Cu":   {display:"Cu", mass:EI_ATOM_U.Cu, charge:0, role:"reactant", ionization_efficiency:0, formula:{Cu:1}},
      "TiO2": {display:"TiO₂", mass:EI_ATOM_U.Ti + 2 * EI_ATOM_U.O, charge:0, role:"reactant", ionization_efficiency:0, formula:{Ti:1,O:2}},
      "TiO+": {display:"TiO⁺", mass:EI_ATOM_U.Ti + EI_ATOM_U.O - EI_ELECTRON_U, charge:1, role:"intermediate", formula:{Ti:1,O:1}},
      "Cu+":  {display:"Cu⁺", mass:EI_ATOM_U.Cu - EI_ELECTRON_U, charge:1, role:"product", formula:{Cu:1}},
      "Ti+":  {display:"Ti⁺", mass:EI_ATOM_U.Ti - EI_ELECTRON_U, charge:1, role:"product", formula:{Ti:1}},
      "O":    {display:"O (нейтр.)", mass:EI_ATOM_U.O, charge:0, role:"product", ionization_efficiency:0, formula:{O:1}}
    },
    reactions: [
      {reactants:{"Cu":1},   products:{"Cu+":1},        k:1040.0, ea:12, label:"ионизация Cu (I = 7,73 эВ)"},
      {reactants:{"TiO2":1}, products:{"TiO+":1,"O":1}, k:240.0,  ea:26, label:"диссоциативная ионизация TiO₂"},
      {reactants:{"TiO+":1}, products:{"Ti+":1,"O":1},  k:90.0,   ea:35, label:"распад TiO⁺ → Ti⁺ + O"}
    ],
    default_init: {"Cu":1.0, "TiO2":1.0},
    t_max_default: 0.03,
    t_default: 298,
    p_default: 1e-5
  }
};

try {
  const saved = localStorage.getItem("reactor_custom_db");
  if(saved) {
    const custom = JSON.parse(saved);
    /* Пометка « (сохранена локально)» раньше дописывалась к описанию при сохранении, то есть
       уезжала в localStorage внутри самого текста пользователя. Дописывать её перестали
       (в сайдбаре у своих систем и без того есть кнопка «Редактировать текущую систему»),
       но у уже сохранённых систем она осталась в данных — поэтому срезается здесь, в
       единственной точке чтения базы. Отдельная миграция localStorage не нужна: файл
       перезапишется без пометки при первом же сохранении или удалении системы. */
    Object.keys(custom).forEach(k=>{
      const d = custom[k] && custom[k].description;
      if(typeof d === "string") custom[k].description = d.replace(/\s*\(сохранена локально\)/g, "").trim();
    });
    Object.assign(REACTION_DB, custom);
  }
} catch(e) {
  console.warn("Ошибка чтения localStorage", e);
}

const ROLE_RU = {reactant:"реагент", intermediate:"интермедиат", product:"продукт"};
const PALETTE = ["#5fa8ff","#ffb454","#b48cff","#6fdc8c","#ff6b6b","#5fd3dc","#f2b8ff","#d9d15c"];
let lastComputationResult = null;

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/core/reaction-db.js");
