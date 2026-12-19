/* 1.40. Реестр законных «сплошных» торцов и проходов для __qxHollow (opt.allow = window.__QX_HOLLOW_ALLOW).
   Аудит полостей ищет трубки (TubeGeometry, трубы с осью и расточкой, длинные кольца), чей торец упирается в материал
   замкнутого тела или чья ось проходит сквозь него. Для газовых и жидкостных линий это ошибка (канал заглушён). Для
   проводов, валов, запаянных концов и содержимого ёмкостей — нормальное устройство. Запись: tube — регулярное выражение
   по метке трубки «деталь:признак», box (необязательно) — по метке тела, why — причина. Газовые и жидкостные линии в
   реестр не вносятся никогда. */
window.__QX_HOLLOW_ALLOW = [
  {tube:/^backing:pumpCableHook$/, box:/^backing:pumpTerminalBox$/, why:'1.44: проволочный крюк для сетевого шнура MVP 015-2 — сплошной стальной пруток (не канал), концы запрессованы в приливы стенки клеммной коробки'},
  {tube:/^(cable|detectorWire|sourceWire|mainsCable|generator|inletController|cHighVoltage|cOptics|bHeaterFeed):/, why:'провода и кабели: жила заканчивается в контакте разъёма, клемме, наконечнике или штыре ввода'},
  {tube:/^evaporationFurnace:$/, box:/^evaporationFurnace:(heaterSocket|heaterSocketCollar|)$/, why:'выводы нагревателя печи-десорбера в разъёме'},
  {tube:/^evaporationFurnace:thermocoupleSheathBend$/, why:'оболочка термопары — запаянная трубка, обжата сальником гермоввода'},
  {tube:/^backing:motorRotor$/, box:/^backing:motorShaft$/, why:'ротор двигателя MVP посажен на вал'},
  {tube:/^gasRegGauge:bourdonTube$/, box:/^gasRegGauge:bourdonTipBlock$/, why:'запаянный конец трубки Бурдона в наконечнике тяги'},
  {tube:/^semChannel:$/, box:/^semChannel:/, why:'канал ВЭУ: вход в кольце входного конуса, выход закрыт коллектором (анодом)'},
  {tube:/^bDrive:$/, box:/^bDrive:$/, why:'магнитный ввод перемещения: глухой торец вакуумной трубки'},
  {tube:/^bCup:$/, box:/^bCup:$/, why:'проба в кювете зонда'},
  {tube:/^cLiquidPump:(syringePumpLeadScrewThread|)$/, box:/^cLiquidPump:(|syringePumpGuideRod)$/, why:'шприцевой насос: ходовой винт в гайке каретки, направляющие во втулках'},
  {tube:/^cLiquidPump:syringeBarrel$/, box:/^cLiquidPump:(syringeLiquid|syringePlungerTip)$/, why:'раствор и поршень в цилиндре шприца'},
];
