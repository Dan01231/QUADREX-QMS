/* Модуль проекта QUADREX-QMS. Классический скрипт: порядок подключения задаётся в index.html. */
/* ---- 1.39: РЕЕСТР УЗЛОВ 3D-СБОРКИ ----
   До 1.39 сборку строила одна функция buildAssembly (src/model3d/assembly.js, ≈ 8800 строк): корпус, насосы, блок
   питания, камеры, узел ввода — подряд в одном теле. Теперь каждый узел — свой файл src/model3d/units/<имя>.js,
   который регистрирует здесь функцию построения:
       QXUnits.register('имя', function(K){ const {…нужные имена…} = K; …построение…; return {…для следующих…}; });
   buildAssembly собирает общий набор K (параметры cfg, группа сборки, общие размеры, материалы и генераторы деталей)
   и вызывает узлы в прежнем порядке построения: QXUnits.run('имя', K). Что узел вернул, вливается в K для следующих
   узлов; занятое имя набора перезаписать нельзя — такая ошибка останавливает сборку с понятным сообщением (кроме
   выходов, заведённых в наборе пустыми: null).
   Файлы узлов подключаются после реестра (index.html). Если файла нет или он не разобрался, run называет узел, которого
   не хватает, а полоса src/boot/error-guard.js — файл, не доехавший до конца.
   var, а не const: верхнее объявление var видно и как window.QXUnits, и в песочнице проверок tools/vision/render.mjs. */
var QXUnits = (function(){
  const order = [], build = Object.create(null);
  return {
    register(name, fn){
      if(typeof fn !== 'function') throw new Error('QXUnits.register: у узла «' + name + '» нет функции построения');
      if(build[name]) throw new Error('QXUnits.register: узел «' + name + '» зарегистрирован дважды');
      build[name] = fn; order.push(name);
    },
    // Интерактивная загрузка может уступить поток между группами деталей.
    // Для диагностики и синхронной перестройки остаётся прежний контракт run.
    run(name,K){
      const steps=this.steps(name,K);
      let item;
      do{item=steps.next();}while(!item.done);
      return item.value;
    },
    *steps(name,K){
      const fn = build[name];
      if(!fn) throw new Error('QXUnits.run: узел «' + name + '» не загружен — нет файла src/model3d/units/' + name + '.js или в нём ошибка');
      const item=fn(K);
      const out=item && typeof item.next==="function" ? yield* item : item;
      if(out) for(const k of Object.keys(out)){
        if(K[k] != null) throw new Error('QXUnits.run: узел «' + name + '» возвращает «' + k + '», а это имя набора K уже занято');
        K[k] = out[k];
      }
      return out;
    },
    has(name){ return !!build[name]; },
    names(){ return order.slice(); }
  };
})();

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/model3d/units/registry.js");
