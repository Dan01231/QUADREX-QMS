/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* Проектная геометрия, мм. Не паспорт конкретного прибора.
   Центральная цепочка: 324+2×39+2×34,5=471 мм.
   Габарит видимой исходной сборки по Z: 592,5 мм; не длина канала.
   Для C12, E=10 эВ, f=1,2 МГц, L=300 мм: n≈28,39; R_lim≈65,79.
   Рабочие диапазоны и материалы подлежат аппаратной валидации. */
let quadConfig = {
  r0: 4.0,
  rodRadius: 4.5872, // = 1,1468·r₀ — физически корректный радиус круглого стержня (расчёт)
  rodLength: 300,
  housingRadius: 30,
  housingWallOpacity: 1.0,
  detectorShellVisible: true,
  detectorShellOpacity: 1.0,
  // Габарит MVP 015-2 AC по таблице MVP015-2 (Lesker, W/D/H), мм; внутренности учебные.
  backingEnvelopeMm: {length:286.5,width:163,height:154},
  colorA: 0xc8402f,   // 1.35: изоляция ВЧ-фидеров фазы +U (пара X); стержни от выбора цвета не зависят
  colorB: 0x2f6fb8,   // 1.35: изоляция ВЧ-фидеров фазы −U (пара Y)
  rodGold: 0xd8b45a,  // 1.35: золочение стержней (Au ≥ 0,3 мкм) — постоянный цвет всех четырёх стержней
  visHousing: true,
  visMounts: true,
  visSource: true,
  visDetector: true,
  visInternals: true,
  visTraj: true,
  visAcceptance: true, // область видимости иона (акцептанс-объём у входа в квадруполь)
  visBaseplate: true,
  visBellows: true,
  visLens: true,
  visPeriph: true,
  visSeparator: false,  // магнитный сепаратор (статичный)
  wireRods: false
};

// Единый источник состояния оболочек. Ноль — корректное сохранённое значение.
try{
  const saved=JSON.parse(localStorage.getItem("quadrex.envelope.v1")||"null");
  if(saved && typeof saved.opacity==="number" && Number.isFinite(saved.opacity)){
    quadConfig.housingWallOpacity=quadConfig.detectorShellOpacity=Math.max(0,Math.min(1,saved.opacity));
  }
  if(saved && typeof saved.visible==="boolean")quadConfig.detectorShellVisible=saved.visible;
}catch(e){} // Недоступное хранилище не мешает запуску локального файла.
const envelopeSlider=typeof document!=="undefined"?document.getElementById("p_wallOp"):null;
if(envelopeSlider)envelopeSlider.value=Math.round(quadConfig.detectorShellOpacity*100);
const envelopeCheckbox=typeof document!=="undefined"?document.getElementById("detectorShellVisible"):null;
if(envelopeCheckbox)envelopeCheckbox.checked=quadConfig.detectorShellVisible;

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/assembly-config.js");
