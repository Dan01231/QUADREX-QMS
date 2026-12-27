/* ============================================================
   Полная локализация RU/EN: элементы управления, документация (методика),
   подсказки/атрибуты и динамические сообщения (тосты, статусы).
   Базовый словарь ниже + автогенерируемый словарь window.__I18N_EXTRA (src/ui/i18n-docs.js).
   Динамический контент переводится через MutationObserver и обёртку showToast.
   ============================================================ */
(function(){
  "use strict";
  const DICT = {
"Сигнальный ввод BNC в разрезе":"BNC feedthrough in section",
"Золотистый штырь передаёт сигнал от коллектора к гнезду. Светлая керамика отделяет его от металлического корпуса. У шейки два раздельных пояска припоя.":"The gold pin carries the collector signal to the socket. A ceramic insulator separates it from the metal shell. The neck contains two separate braze joints.",
"Клемма заземления шкафа":"Cabinet earth terminal",
"Сквозная шпилька соединяет наружный зажим с внутренним наконечником. Через полупрозрачную панель видны шайбы и два провода к сетевому вводу и розетке насоса.":"The stud passes through the panel between the outer clamp and the inner lug. The translucent panel reveals the washers and two leads to the mains inlet and the pump outlet.",
"Разъём ДУ и плата":"Remote connector and board",
"Девять гнёзд соединены с платой. Две полые стойки по краям проходят хвостовиками через фланец и заднюю панель. Поверните разъём, чтобы увидеть буртики с обратной стороны.":"Nine sockets are wired to the board. The two hollow standoffs have stems through the flange and rear panel. Rotate the connector to see the retaining collars on the back.",
"Справочный набор изменён. Паспортные характеристики требуют проверки.":"Reference values were edited. Check the component specifications.",
"Изменённый справочный набор":"Edited reference data",
"Механизм манометра He":"Helium pressure gauge movement",
"Манометр":"Gauge",
"LP · Выход, до 10 бар":"LP · Outlet, up to 10 bar",
"HP · Вход, до 315 бар":"HP · Inlet, up to 315 bar",
"Показание":"Reading",
"Показать циферблат":"Show dial",
"Игла дозатора гелия A":"Helium metering needle A",
"Подъём иглы":"Needle lift",
"Радиальный зазор":"Radial clearance",
"Вентиль и редуктор N₂ в разрезе":"Section of N₂ valve and regulator",
"Капилляр и выходное сопло C":"Capillary and outlet nozzle C",
"Скиммер и посадочный бурт C":"Skimmer and locating shoulder C",
"Уплотнения капилляра C":"Capillary seals C",
"Графитовые уплотнения охватывают кварцевую вставку на обоих концах. Наружная поверхность феррулы опирается на стенку гильзы, а торец — на уступ наконечника или сопла.":"Graphite seals surround both ends of the quartz tube. The sleeve supports the outside of each ferrule. Its end rests against the shoulder of the inlet tip or outlet nozzle.",
"Отверстие Ø0,20 мм обращено к капилляру. Конус выступает на 7,5 мм. Бурт Ø12,4 мм входит в расточку перегородки между ступенями откачки.":"The 0.20 mm aperture faces the capillary. The cone projects 7.5 mm. Its 12.4 mm shoulder fits in the counterbore of the wall between pumping stages.",
"Кинетика, условия расчёта, спектр, ионы и состав смеси":"Kinetics, run conditions, spectrum, ions and composition",
"Настроены расходы и откачка. Паспортные данные и таблица измерений сохранены.":"Flows and pumping set. Component and measurement data have been kept.",
"Настроены расходы и откачка. В пустой паспорт внесены справочные характеристики. Таблица измерений сохранена.":"Flows and pumping set. Reference specifications filled the blank component sheet. Measurement data have been kept.",
"Осмотр модели":"Model inspection",
"Длина оболочки в модели":"Model jacket length",
"Длина в модели":"Model length",
"Термопара":"Thermocouple",
"Вилка шкафа":"Cabinet plug",
"Вилка насоса":"Pump plug",
"Коробка стенда":"Stand junction box",
"Вилка розетки шкафа":"Cabinet outlet plug",
"Колпачок предохранителя":"Fuse end cap",
"Колпачок вставки":"Fuse link cap",
"Контакт ввода":"Inlet contact",
"Вывод кассеты":"Fuse drawer terminal",
"Контакт корпуса":"Chassis contact",
"Средний контакт розетки":"Centre socket contact",
"Вилка розетки шкафа · корпус":"Cabinet outlet plug · protective earth",
"Вилка насоса · корпус":"Pump plug · protective earth",
"Плата коробки":"Junction box board",
"Индикатор стенда":"Stand indicator",
"Вилка шкафа · корпус":"Cabinet plug · protective earth",
"Коробка стенда · корпус":"Stand junction box · protective earth",
"Гнездо отражателя":"Repeller socket",
"Шток отражателя":"Repeller stem",
"Стойка накала":"Filament post",
"Обжим нити":"Filament crimp",
"Ввод анода":"Anode feedthrough",
"Обруч сетки":"Grid ring",
"Ввод линзы":"Lens feedthrough",
"Средний электрод":"Centre electrode",
"Контакт BNC":"BNC contact",
"Коллектор ВЭУ":"Electron multiplier collector",
"Ввод динода":"Dynode feedthrough",
"Клемма динода":"Dynode terminal",
"Ввод ВЭУ":"Electron multiplier feedthrough",
"Клемма ВЭУ":"Electron multiplier terminal",
"Проходной штырь +X":"Feedthrough pin +X",
"Клемма стержня +X":"Rod terminal +X",
"Проходной штырь −X":"Feedthrough pin −X",
"Клемма стержня −X":"Rod terminal −X",
"Проходной штырь +Y":"Feedthrough pin +Y",
"Клемма стержня +Y":"Rod terminal +Y",
"Проходной штырь −Y":"Feedthrough pin −Y",
"Клемма стержня −Y":"Rod terminal −Y",
"Накал 1 · штырь":"Filament 1 · pin",
"Резерв · Накал 1 · штырь":"Spare · Filament 1 · pin",
"Накал 1 · гнездо":"Filament 1 · socket",
"Резерв · Накал 1 · гнездо":"Spare · Filament 1 · socket",
"Накал 2 · штырь":"Filament 2 · pin",
"Резерв · Накал 2 · штырь":"Spare · Filament 2 · pin",
"Накал 2 · гнездо":"Filament 2 · socket",
"Резерв · Накал 2 · гнездо":"Spare · Filament 2 · socket",
"Анод · штырь":"Anode · pin",
"Резерв · Анод · штырь":"Spare · Anode · pin",
"Анод · гнездо":"Anode · socket",
"Резерв · Анод · гнездо":"Spare · Anode · socket",
"Линза · штырь":"Lens · pin",
"Линза · гнездо":"Lens · socket",
"Динод · штырь":"Dynode · pin",
"Динод · гнездо":"Dynode · socket",
"ВЭУ · штырь":"Electron multiplier · pin",
"ВЭУ · гнездо":"Electron multiplier · socket",
"Вернуться к виду всей сборки":"Return to the full assembly",
"Выход ВЧ":"RF output",
"Контакт ВЧ":"RF contact",
"Шлейф ЖКИ":"LCD ribbon",
"Колодка индикации":"Display header",
"Сеть":"Mains",
"ВЧ":"RF",
"Авария":"Fault",
"Плата индикации":"Indicator board",
"Стоп":"Stop",
"Пуск ВЧ":"RF start",
"Колодка кнопок":"Button header",
"Вентилятор":"Fan",
"Питание вентилятора":"Fan supply",
"Выходной трансформатор":"Output transformer",
"Пайка вывода":"Solder pad",
"ДУ":"Remote control",
"Интерфейсная плата":"Interface board",
"Контакт блока питания":"Power supply contact",
"Плата преобразователя":"Converter board",
"Клемма регулятора":"Controller terminal",
"Плата терморегулятора":"Temperature controller board",
"Табло PV / SV":"PV / SV display",
"Выход фильтра":"Filter output",
"Модуль питания":"Power unit",
"Сетевой выключатель":"Mains switch",
"Отключение нагрева":"Heater cutoff",
"Индикатор нагрева":"Heater indicator",
"Плата блокировок":"Interlock board",
"Ограничитель температуры":"Temperature limiter",
"Опора нити":"Filament support",
"Обратная опора":"Return support",
"Анод":"Anode",
"Входная плата":"Input board",
"Нить Пирани":"Pirani filament",
"Измерительный мост":"Measurement bridge",
"Измерительная плата":"Measurement board",
"Выходная плата":"Output board",
"Кабель датчика":"Gauge cable",
"Контакт D-Sub":"D-sub contact",
"Плата MPS":"MPS board",
"Драйвер":"Driver",
"Залитый модуль":"Potted module",
"Выходная втулка":"Output bushing",
"Вход залитого блока":"Potted module input",
"Штырь модуля MPS":"MPS output pin",
"Плата ограничения":"Limiter board",
"Контакт цепочки":"Resistor string contact",
"Разрядная ветвь":"Bleeder branch",
"Контакт шасси":"Chassis terminal",
"Контакт платы ограничения":"Limiter board contact",
"Проходной контакт головки C":"C head feedthrough",
"Эмиттер ESI":"ESI emitter",
"Колодка головки":"Source head connector",
"Держатель иглы APCI":"APCI needle holder",
"Линза":"Lens",
"Ввод":"Feedthrough",
"Первый контакт печи":"First furnace contact",
"Второй контакт печи":"Second furnace contact",
"Ввод B":"Feedthrough B",
"Контакт печи":"Furnace contact",
"Розетка питания":"Power socket",
"Ввод платы управления":"Control board input",
"Интерфейс":"Interface",
"Плата привода":"Drive board",
"Сервисный разъём":"Service port",
"Контроллер":"Controller",
"Статор насоса":"Pump stator",
"Контакт контроллера":"Controller contact",
"Клавиатура":"Keypad",
"Плата управления":"Control board",
"Обмотка":"Winding",
"Плата двигателя":"Motor board",
"Колодка":"Terminal block",
"Блок электроники":"Electronics module",
"Розетка GO 6":"GO 6 socket",
"Разъём шкафа":"Cabinet connector",
"Вход измерителя":"Gauge input",
"Площадка приёмника":"Receiver pad",
"Лобовая часть обмотки":"Winding end turn",
"Клемма двигателя":"Motor terminal",
"Защитный контакт":"Protective contact",
"Опора двигателя":"Motor support",
"Держатель вставки":"Fuse holder",
"Выключатель":"Switch",
"Селектор":"Selector",
"Вход фильтра":"Filter input",
"Ввод 24 В":"24 V input",
"Площадка ВЧ-платы":"RF board pad",
"Винт реле":"Relay screw",
"Контактная площадка":"Contact pad",
"Вывод реле":"Relay pin",
"Катушка реле":"Relay coil",
"Статор":"Stator",
"Проходной контакт":"Feedthrough contact",
"Индикатор":"Indicator",
"Штырь 1 патрона":"Cartridge pin 1",
"Штырь 2 патрона":"Cartridge pin 2",
"Горячий спай":"Hot junction",
"Переходник термопары":"Thermocouple adapter",
"Втулка ввода PG7":"PG7 bushing",
"Зажим DIN":"DIN terminal",
"Пара на DIN-рейке":"DIN rail pair",
"Вход терморегулятора":"Controller input",
"Вилка патрона":"Cartridge plug",
"Ввод питания PG7":"PG7 power gland",
"Муфта термопары":"Thermocouple coupling",
"Ввод термопары PG7":"PG7 thermocouple gland",
"Колодка обогрева":"Heater header",
"Контакт 1 манжеты":"Sleeve contact 1",
"Контакт 2 манжеты":"Sleeve contact 2",
"Зажим греющей линии":"Heat tracing terminal",
"Контакт разъёма":"Connector pin",
"Контакт индикатора":"Indicator pin",
"Плата концевиков":"Limit switch board",
"Датчик закрытия":"Closed sensor",
"Датчик открытия":"Open sensor",
"Плата индикатора":"Indicator board",
"Колодка пилота":"Pilot connector",
"Катушка электроклапана":"Solenoid winding",
"Клемма нагревателя":"Heater terminal",
"Шина блока питания":"Power rail",
"Силовой выход реле":"Relay power output",
"Силовой вход реле":"Relay power input",
"Вход реле":"Relay input",
"Регулятор":"Controller",
"Ввод сети":"Mains inlet",
"Фильтр":"Filter",
"Клемма корпуса":"Cabinet terminal",
"Распределительная колодка":"Distribution block",
"Розетка насоса":"Pump outlet",
"Блок питания":"Power supply",
"Ввод платы":"Board input",
"Задняя манжета":"Rear sleeve",
"Передняя манжета":"Front sleeve",
"Сетевой фильтр":"Mains filter",
"Две обмотки охватывают общий магнитопровод. Каждая проходит от входной клеммы к выходной через отдельные изоляторы.":"Two windings share a magnetic core. Each runs between input and output terminals through its own insulating bushings.",
"Реле блокировок":"Interlock relays",
"Под снятыми кожухами видны сердечники катушек, якоря и контактные группы. Снизу расположены выводы на плату.":"With both covers removed you can see the coil cores, armatures and contacts. Pins underneath connect to the board.",
"Реле нагрева":"Heater relay",
"Четыре клеммы связаны с силовой и управляющей частями модуля. Внизу видна керамическая подложка.":"Four terminals connect to the power and control sections. The ceramic substrate is visible underneath.",
"Затвор откачки B":"B pumping valve",
"Второй затвор стоит на ветви откачки. Сигналы крайних положений проходят через плату к контактам разъёма.":"The second gate is on the pumping branch. End-position signals reach the connector pins via the board.",
"Штифты входят в отверстия основания. Пружины и направляющие удерживают мишень по краям.":"The pins engage the base holes. Springs and guides retain the target along its edges.",
"Окно и канал отбора D":"D window and sampling line",
"Снята защитная трубка. Видны кварцевое окно с кольцом припоя, центрирующие втулки и переход к капилляру.":"The protective tube is hidden. The quartz window, braze ring, centering sleeves and capillary adapter are visible.",
"Кабель вакуумметра":"Gauge cable",
"Внутри оболочки шесть жил. Они соединяют угловую розетку головки с проходными контактами и площадками платы в шкафу.":"Six conductors run from the right-angle socket to the enclosure feedthrough and board pads.",
"Натекатель SS-4BMG":"SS-4BMG metering valve",
"От барабана движение передаётся шпинделем через шарик на шток. Сильфон отделяет шток от газовой полости.":"The micrometer spindle transfers movement through a ball to the stem. A bellows separates the actuator from the gas space.",
"Патронный нагреватель A":"Cartridge heater A",
"Внутри патрона видна нихромовая спираль. Обратная жила проходит в канале керамики. Обе жилы заканчиваются на штырях разъёма.":"The cartridge contains a nichrome coil. Its return lead runs through the ceramic core. Both ends connect to plug pins.",
"Горячий спай термопары A":"Thermocouple junction A",
"У глухого конца гильзы два термоэлектрода соединены в горячий спай. На другом конце у них отдельные обжимы для компенсационного кабеля.":"Two thermoelements meet at a hot junction in the closed tip. Separate crimps at the other end connect to a compensating cable.",
"Лицевая панель и приборы":"Front panel and instruments",
"Снять приборы с панели":"Remove instruments from panel",
"Наведите указатель на прибор, чтобы узнать размер выреза. Поверните панель клеммами к себе или снимите приборы, чтобы рассмотреть все 12 отверстий.":"Point to an instrument to check its cutout size. Turn the panel around to see the terminals, or remove the instruments to inspect all 12 openings.",
"Кабельные вводы PG7":"PG7 cable glands",
"Чёрный и красный кабели питают нагреватель. В зелёном проходит пара термопары. Под прозрачными гайками видны манжеты вокруг оболочек.":"The black and red cables supply the heater. The green cable carries the thermocouple pair. Transparent nuts reveal the seals around the jackets.",
"Жгуты нагрева и термопары ввода A сняты. Голубые заглушки занимают три канала в манжетах. Со стороны шкафа остались наконечники и перемычки.":"The heater and thermocouple cables for inlet A are disconnected. Blue plugs close the three seals. The ferrules and jumpers remain inside the cabinet.",
"Кабели ввода A":"Inlet A harness",
"Две жилы питания и компенсационная пара проходят через три ввода PG7. Внутри шкафа пара расходится на два контакта регулятора.":"Two power leads and a compensation pair pass through three PG7 glands. Inside the cabinet the pair runs to two controller terminals.",
"Обогрев перехода A":"Heated transfer line A",
"Под кожухами видны две обмотки. Обе выведены на колодку у клапана. Сверху к приводу подходит отдельная пневмолиния.":"Two windings run beneath the jackets. Both terminate at the block beside the valve. A separate air line enters the drive from above.",
"Держатель мишени D":"Target mount D",
"Видны штифты основания, прижимные пружины, оправа кварцевого окна и переход к капилляру. Канал отбора остаётся открытым.":"The base pins, retaining springs, quartz window mount and capillary adapter surround the open sampling path.",
"Концевики затвора B":"Gate sensors B",
"Две пары проводов от датчиков крайних положений проходят по пазу к плате семиконтактного разъёма. Внизу виден штуцер пневмопривода.":"Two pairs of wires route through the slot from the end sensors to the seven-pin interface board. The air inlet is below.",
"Пилотный клапан B":"Pilot valve B",
"Кабельный ввод и катушка соединены двумя жилами. В центре привода видны шток с поршнем и возвратная пружина.":"Two wires connect the cable entry to the coil. The stem, piston and return spring run along the centre of the drive.",
"Контроллер nXDS6i":"nXDS6i controller",
"Пять клавиш опираются на выключатели. Восемь световодов ведут к плате индикации. Наведите указатель на клавишу или индикатор в режиме «Обучение».":"Five keys sit on switches. Eight light guides lead to the indicator board. Hover over a key or indicator in Learning mode.",
"Спираль печи зонда B":"Probe heater B",
"Оба конца спирали на керамической втулке подведены к отдельным контактам. Ось остаётся свободной для хода кюветы.":"Each end of the winding on the ceramic sleeve runs to a separate terminal. The central passage remains open for the sample cup.",
"Двигатель дозатора C":"Syringe motor C",
"Видны восемь обмоток, плата с выводами и четырёхконтактная колодка. Магнит и вал вращаются вместе с ходовым винтом.":"Eight coils, a terminal board and a four-pin connector surround the rotor. The magnet and shaft turn with the lead screw.",
"Блок питания MPS и плата C":"MPS and board C",
"Сняты крышки шкафа и модуля. Видны разъём управления, залитый преобразователь и кабель от платы ограничения до головки.":"The enclosure and module covers are hidden to show the control connector, encapsulated converter and cable from the limiter board to the head.",
"Головка ESI / APCI в разрезе":"ESI / APCI head detail",
"В ESI контакт подведён к трубке эмиттера, в APCI — к игле. Керамическая втулка эмиттера скрыта для осмотра.":"The contact runs to the emitter tube in ESI and to the corona needle in APCI. The emitter sleeve is hidden for inspection.",
"Контакты трёх линз C":"Lens feedthroughs C",
"У каждой линзы свой вывод через керамический изолятор. Первый отвод огибает хомут опоры камеры.":"Each lens has a separate lead through a ceramic sleeve. The first lead is offset to clear the chamber support.",
"Внутренние соединения":"Internal connections",
"Только проводка и контакты":"Wiring and contacts only",
"Внутреннее устройство покупных блоков показано в учебной реконструкции.":"Commercial components are shown with illustrative internal layouts.",
"Вся сборка":"Full assembly",
"ВЧ-генератор":"RF generator",
"Шкаф и блокировки":"Cabinet and interlocks",
"Блок питания 24 В":"24 V power supply",
"Терморегулятор":"Temperature controller",
"Привод насоса TC 110":"TC 110 pump drive",
"Кабель питания стенда":"Stand power cable",
"Три жилы идут от коробки на раме к вилке шкафа. Вилка показана без наружной оболочки. Щёлкните «Только проводка и контакты», чтобы убрать оболочку кабеля.":"Three cores run from the frame junction box to the cabinet plug. The outer plug shell is hidden. Select “Wiring and contacts only” to hide the cable jacket.",
"Коробка питания на раме":"Frame junction box",
"В нижней стенке видна втулка ввода. Над ней расположены три вывода колодки. Пара проводников соединяет плату с индикатором крышки.":"The cable bushing sits in the lower wall beneath the three terminals. Two wires link the board to the cover indicator.",
"Четыре ВЧ-фидера":"Four RF feeder cables",
"Ион в фильтре": "Ion in the filter",
"Ручная настройка · m/z 100": "Manual settings · m/z 100",
"Опыт с ¹⁴N₂⁺ · 10 эВ": "¹⁴N₂⁺ experiment · 10 eV",
"Настройка фильтра, m/z": "Filter setting, m/z",
"При изменении настройки меняются напряжения. Ион азота остаётся тем же. Начальные смещения по обеим осям равны 0,1 радиуса, поперечные скорости и фаза нулевые. Краевые поля включены.": "Changing the setting adjusts the voltages. The nitrogen ion stays the same. Each initial offset is 0.1 aperture radii. Transverse velocities and phase start at zero. Fringe fields are enabled.",
"Пролёт между стержнями": "Flight between the rods",
"Ближние стержни полупрозрачны. Кольцо отмечает сечение фильтра. На виде с торца показан след за два последних периода ВЧ. В режиме пучка видны ионы, дошедшие до этого сечения.": "The near rods are translucent. The ring marks a cross section of the filter. The end view shows the path over the last two RF cycles. In beam mode it shows the ions that reach this section.",
"Сечение траектории": "Trajectory cross section",
"Путь": "Distance",
"Продолжить полёт": "Resume flight",
"Положение сечения вдоль стержней": "Section position along the rods",
"Повторить полёт": "Replay flight",
"Четыре золочёных стержня радиусом 4,59 мм образуют квадрупольный фильтр с апертурой r₀ = 4,00 мм. На паре X напряжение U − V·cos(ωt + θ₀), на паре Y — противоположное. Поле отклоняет ионы в зависимости от m/z и начальных условий.": "Four gold-plated rods of radius 4.59 mm form a quadrupole with an aperture radius of 4.00 mm. The X pair carries U − V·cos(ωt + θ₀) and the Y pair the opposite voltage. Deflection depends on m/z and the entry conditions.",
"ВЧ-ввод и хомуты стержней":"RF feedthrough and rod clamps",
"Четыре изолированных провода связывают плату генератора с гермовводом. У каждого провода свой разъём на панели.":"Four insulated conductors link the RF board to the vacuum feedthrough. Each has a separate panel connector.",
"В керамике проходят четыре сквозных штыря. Каждый соединён с отдельным хомутом. Стержни сняты, чтобы были видны отверстия колец.":"Four continuous pins pass through the ceramic, each connected to its own clamp. The rods have been removed to show the ring bores.",
"Ввод шкафа и предохранитель":"Cabinet inlet and fuse",
"Ввод проходит через вырез задней панели. Внутри кассеты видны плавкая вставка между двумя колпачками и три вывода к фильтру и корпусу.":"The inlet passes through an opening in the back panel. The cartridge shows a fuse element between two end caps and three terminals leading to the filter and chassis.",
"Шнур насоса MVP":"MVP pump cord",
"Три жилы проходят под разгрузочными втулками обеих вилок. У розетки шкафа виден отдельный провод клеммы корпуса.":"Three insulated cores run under the strain reliefs of both plugs. The cabinet outlet has a separate lead to the chassis terminal.",
"Коробка MVP 015-2":"MVP 015-2 terminal box",
"Вакуумметр PKR 251":"PKR 251 gauge",
"Электроды источника":"Ion source electrodes",
"Детектор и ВЭУ":"Detector and multiplier",
"Привод насоса ввода":"Inlet pump drive",
"Шлейф ЖКИ, кнопки, вентилятор и сигнальные кабели подключены к плате. Четыре выхода расположены у задней панели.":"The display ribbon, buttons, fan and signal wires terminate on the board. The four outputs sit at the rear panel.",
"Два жгута проходят через втулки разделительного экрана. У нижней платы видны цепи кнопок, лампы нагрева и ограничителя.":"Two harnesses pass through grommets in the shield. The lower board connects the buttons, heater lamp and limit switch.",
"Снята вентилируемая крышка. Выводы клемм проходят через изоляторы к плате с трансформатором и радиатором.":"With the vented cover off, the insulated terminal pins connect to the converter board with its transformer and heat sink.",
"Два ряда клемм соединены с платой. Справа находится плата двух индикаторов с угловым разъёмом.":"Both terminal rows connect to the control board. The two displays connect via a right-angle header on the right.",
"Под крышкой видны выводы X3 и PV.can. Три жилы проходят через герметичный ввод к неподвижной обмотке.":"The X3 and PV.can leads are visible under the cover. Three sealed feedthroughs connect to the stationary motor winding.",
"Выводы двигателя идут от обмотки в клеммную коробку. В ней видны колодка, держатель вставки, селектор и выключатель.":"The motor leads enter the terminal box. The terminal strip, fuse holder, selector and rocker switch are visible.",
"В центре головки расположены анод и нить Пирани. Над ними видны платы, межплатные контакты и кабельный разъём GO 6.":"The anode and Pirani filament are inside the gauge head. The two boards connect to each other and to the GO 6 cable socket.",
"В режиме C остаются вывод среднего электрода линзы и скиммер. Вводы накала и анода закрыты заглушками.":"Mode C retains the central lens lead and the skimmer. Caps close the unused filament and anode feedthroughs.",
"Открыты вводы, нить катода, анодная сетка, отражатель, скиммер и вывод линзы.":"The feedthroughs, cathode filament, anode grid, repeller, skimmer and lens lead are exposed.",
"Снята стенка камеры. Видны динод, вход умножителя, выводы смещения и съёма сигнала.":"Removing the chamber wall reveals the dynode, multiplier inlet, bias leads and signal output.",
"Электроника дополнительного насоса связана со статором тем же вводом, что и на основном насосе.":"The secondary pump uses the same type of stator feedthrough as the main pump.",
"Корпус и крышка детектора":"Detector housing and cover",
"Непрозрачность детектора":"Detector opacity",
"Оболочки вакуумных камер":"Vacuum chamber shells",
"Непрозрачность камер":"Chamber opacity",
"Свободный пролёт внутрь узлов":"Free flight inside components",
"Скрытие оболочек вакуумных камер открывает внутренние узлы тракта. Клавиши W/S, A/D, Q/E перемещают камеру, стрелки поворачивают взгляд. «Изо» возвращает общий вид.": "Hiding the vacuum chamber shells reveals the internal components of the beam path. W/S, A/D and Q/E move the camera; the arrow keys turn the view. Iso restores the overview.",
"Тракт ввода крупно":"Focus inlet path",
"Вся установка":"Whole instrument",
"Разрез модуля":"Module section",
"Управление анимацией ввода":"Inlet animation controls",

"Модель прибора включает четыре сменных ввода. Ввод A переносит пары в источник электронного удара, B подаёт пробу на зонде через вакуумный шлюз, C принимает раствор для ESI/APCI, D служит для лазерной абляции твёрдой мишени. В даташитах указаны размеры серийных узлов по чертежам изготовителей. Внутреннее устройство, для которого известен только внешний вид изделия, представлено как проектная реконструкция.": "The instrument model has four interchangeable inlets. Inlet A transfers vapour to the electron-impact source, B carries a sample on a probe through a vacuum load lock, C accepts solutions for ESI/APCI and D uses laser ablation of a solid target. The datasheets list commercial component dimensions from manufacturer drawings. Where only an exterior view is available, the internals are a design reconstruction.",
"QUADREX моделирует кинетику реакций, движение ионов и работу квадрупольного масс-фильтра. В трёхмерной сборке можно проследить загрузку и путь пробы от одного из четырёх вводов до источника. Спецификация описывает расчётные параметры и пределы моделей. Эффективность ионизации ESI/APCI и выход лазерной абляции в расчёт не входят.": "QUADREX models reaction kinetics, ion motion and quadrupole mass filtering. The 3D assembly shows how a sample is loaded and transported from each of the four inlets to the source. The specification describes model parameters and limits. ESI/APCI ionization efficiency and laser ablation yield are outside the quantitative model.",

    "Модуль ввода проб": "Sample inlet module",
    "Модуль ввода": "Inlet module",
    "Запустить цикл ввода": "Start inlet cycle",
    "Остановить цикл": "Stop cycle",
    "Готов к учебному циклу": "Ready for a teaching cycle",
    "Открытие баллона He, продувка линии носителя": "Opening the He cylinder, purging the carrier line",
    "Ввод тигля с пробой в лайнер": "Inserting the sample crucible into the liner",
    "Ввод пробы шприцем через септум": "Injecting the sample through the septum",
    "Температурная программа: десорбция пробы в EI-источник": "Temperature program: desorption into the EI source",
    "Охлаждение и извлечение пробы": "Cooling and sample withdrawal",
    "Закрытие вентилей, сброс давления линии He": "Closing valves, venting the He line",
    "Мембранный безмасляный насос MVP 015-2 AC (две ступени) создаёт предварительное разрежение на выхлопе турбонасоса — без него ТМН не выходит на рабочий режим. Двигатель с оребрённым корпусом и вентилятором под кожухом; картер с эксцентриком и двумя шатунами; две оппозитные мембранные головки (промежуточная плита, клапанные пластины, крышка на 4 винтах); межступенчатая трубка на банджо-штуцерах с клапаном газобалласта; глушитель выхлопа; клеммная коробка с выключателем, вводом C14 и переключателем 115/230 В; плита на четырёх резиновых опорах. Габарит 286,5×163×154 мм. Внутренности — функциональная учебная реконструкция, не заводская CAD.": "A two-stage, oil-free MVP 015-2 AC diaphragm pump creates the backing pressure at the turbopump exhaust — without it the TMP cannot reach operating mode. Finned motor housing with a fan under a cowl; crankcase with an eccentric and two connecting rods; two opposed diaphragm heads (intermediate plate, valve plates, cover on 4 socket screws); interstage tube on banjo fittings with a gas-ballast valve; exhaust silencer; terminal box with mains switch, C14 inlet and 115/230 V selector; base plate on four rubber feet. Envelope 286.5×163×154 mm. Internals are a functional teaching reconstruction, not manufacturer CAD.",
    "Настольный приборный корпус 220×220×170 мм на резиновых опорах: литые рамки, алюминиевые лицевая и тыльная панели, кожух, заземлённый экран между отсеками. Лицо (к оператору): ЖКИ генератора с текущими U и V рабочей точки, светодиоды состояния, 22-мм кнопки «ВЧ пуск» и «стоп», клавишный выключатель сети, терморегулятор 96×48 (PV — температура блока печи, SV — уставка программы), «гриб» аварийного отключения нагрева, кнопка сброса ограничителя и лампа нагрева. Тыл (к прибору): четыре ВЧ-выхода, вакуумметр, ДУ, три ввода PG7 (термопара, нагрев ±), ввод сети C14 с предохранителем T 4 А, заземление. Сбоку — розетка питания форвакуумного насоса и вентилятор ВЧ-отсека.": "Bench-top instrument case 220×220×170 mm on rubber feet: die-cast frames, aluminium front and rear panels, cover, grounded shield between the compartments. Front (operator side): generator LCD showing the current U and V of the working point, status LEDs, 22 mm «RF start» and «stop» buttons, rocker mains switch, 96×48 temperature controller (PV — furnace block temperature, SV — program setpoint), heater emergency-stop mushroom, limiter reset button and heater lamp. Rear (instrument side): four RF outputs, vacuum gauge, remote port, three PG7 glands (thermocouple, heater ±), C14 mains inlet with a T 4 A fuse, earth stud. On the side: backing-pump power outlet and RF compartment fan.",
    "Опора переносного тракта A": "Transfer line A support",
    "QX-A-SUP: продолжение лонжерона рамы тем же профилем, стык перекрыт боковыми накладками на болтах; одна стойка с опорной пластиной стоит точно под хомутом на изгибе U-образной петли, хомут с опорной лапкой и керамическим вкладышем скользящий. Прямые участки держат натекатель и кронштейн горячего клапана; хомут допускает тепловое удлинение.": "QX-A-SUP: an extension of the frame rail in the same section, the joint covered by bolted side splice plates; a single post on a base plate stands exactly under the clamp on the U-bend, a sliding pipe clamp with a mounting foot and a ceramic liner. The straight runs are carried by the leak valve and the hot-valve bracket; the clamp allows thermal expansion.",
    "Сетевое подключение": "Mains connection",
    "Один сетевой кабель (вилка C13 с разгрузочным хвостовиком) от ввода C14 единого блока по полу к клеммной коробке стенда на раме — вход снизу через кабельный ввод PG7; форвакуумный насос питается коротким шнуром от розетки C13 на боку блока (включается вместе с ТМН).": "One mains cable (C13 plug with a strain-relief boot) runs from the C14 inlet of the unified cabinet along the floor to the stand junction box on the frame, entering from below through a PG7 cable gland; the backing pump is fed by a short cord from the C13 outlet on the cabinet side (switched together with the TMP).",
    "Термоотсек единого блока: щитовой терморегулятор, блок питания 24 В, твердотельное реле, клеммы и ограничитель температуры. Контроллер задаёт температуру блока, перехода и горячего клапана по трём тепловым состояниям. Низковольтный нагрев 24 В коммутируется силовыми ключами постоянного тока; отказ снимает разрешение нагрева и напуска. Независимая аппаратная отсечка и ручной сброс предусмотрены отдельно от программного автомата.": "Thermal compartment of the unified cabinet: panel temperature controller, 24 V power supply, solid-state relay, terminals and over-temperature limiter. The controller sets the temperatures of the block, transfer line and hot valve for three thermal states. Low-voltage 24 V heating is switched by DC power switches; a fault removes the heating and inlet enable. An independent hardware cut-off and manual reset are provided separately from the software state machine.",
    "Скачать даташиты агрегатов": "Download unit datasheets",
    "Файл HTML: характеристики подобранных насосов, клапанов, вакуумметра и источников питания текущей конфигурации со ссылками на документы изготовителей": "HTML file: specifications of the selected pumps, valves, gauge and power supplies of the current configuration with links to the manufacturers' documents",
    "Источник": "Source",
    "D — абляция твёрдой мишени": "D \u2014 solid target ablation",
    "Ячейка абляции и источник откачиваются совместно. Загрузка выполняется при остановленном приборе. В сценарии показана последовательность действий, время откачки и выход абляции определяются экспериментально.": "The ablation cell and ion source share a vacuum system. Load a target while the instrument is shut down. This scenario shows the sequence. Pump-down time and ablation yield require measurement.",
    "D: лазерная абляция закреплённой твёрдой мишени. Нейтральные продукты отбираются в источник EI; выход абляции и абсолютная интенсивность не рассчитываются.": "D: laser ablation of a mounted solid target. Neutral products are sampled into the EI source. Ablation yield and absolute intensity require measurement.",
    "D — твёрдая мишень в кассете. Готов к показу загрузки.": "D \u2014 solid target in its holder. Ready to demonstrate loading.",
    "Подготовка. Вся соединённая система разгерметизирована, оптический источник отключён.": "Preparation. The common vacuum system is vented and the optical source is off.",
    "1 / 6. Освободите винты, поднимите и отведите крышку загрузочной камеры.": "1 / 6. Release the captive screws, then lift and move aside the cover.",
    "2 / 6. Опустите твёрдую мишень сверху по направляющим до керамического упора.": "2 / 6. Slide the target down between the guides until it rests on the ceramic stop.",
    "3 / 6. Установите крышку на кольцевое уплотнение и затяните винты.": "3 / 6. Seat the cover on the O-ring and tighten the screws.",
    "4 / 6. Откачайте общую систему. Переход к анализу предполагает подтверждённый рабочий вакуум.": "4 / 6. Pump down the common system. Analysis requires a verified working vacuum.",
    "5 / 6. Луч через боковое окно попадает на мишень. В вакууме образуется факел продуктов абляции.": "5 / 6. Light enters through the side window and strikes the target. An ablation plume forms in vacuum.",
    "6 / 6. Янтарные точки — отобранные нейтралы до EI. Голубые — ионы, проходящие масс-фильтр.": "6 / 6. Amber markers show neutrals sampled before EI. Blue markers show ions travelling through the mass filter.",
    "Цикл остановлен": "Cycle stopped",
    "Качественный сценарий абляции твёрдой мишени.": "Qualitative solid target ablation scenario.",
    "B — вакуумный зонд": "B — vacuum probe",
    "Задайте нагрузку выбранного модуля. Давления рассчитываются отдельно от газового ввода A.": "Set the selected inlet load. Pressures are evaluated independently of gas inlet A.",
    "Газовыделение пробы, мбар·л/с": "Sample gas load, mbar L/s",
    "Диаметр канала капилляра, мм": "Capillary bore, mm",
    "Расход раствора, мкл/мин": "Solution flow, µL/min",
    "Эффективная откачка, л/с": "Effective pumping speed, L/s",
    "A: газы, летучие жидкости и термодесорбируемые твёрдые пробы. Пары поступают в EI-источник через натекатель.": "A: gases, volatile liquids and thermally desorbable solid samples. The vapour enters the EI source through a leak valve.",
    "B: прямой нагреваемый зонд. Проба вводится через откачиваемый шлюз и испаряется у ионного источника.": "B: heated direct insertion probe. The sample enters through an evacuated lock and evaporates next to the ion source.",
    "C: растворы, совместимые с ESI или APCI. Ионы проходят капилляр и две ступени дифференциальной откачки.": "C: ESI- or APCI-compatible solutions. Ions pass a capillary and two differential pumping stages.",
    "Параметры не допускают запуск": "Inlet parameters do not allow a cycle",
    "Зазор кюветы": "Cup radial clearance",
    "Давление при открытии": "Mixed pressure at opening",
    "Ступени откачки": "Pumping stages",
    "Газовая нагрузка оценена сверху.": "Conservative upper gas-load estimate.",
    "Недопустимые параметры": "Invalid parameters",
    "Откачка шлюза": "Load-lock roughing",
    "Высоковакуумная откачка": "High-vacuum evacuation",
    "Ввод зонда": "Probe insertion",
    "Анализ": "Analysis",
    "Извлечение зонда": "Probe withdrawal",
    "Изоляция шлюза": "Load-lock isolation",
    "Блокировка": "Interlocked",
    "Готов": "Ready",

    // --- вкладки и шапка ---
    "Роль частицы": "Particle role",
    "Название стадии": "Stage name",
    "Реагент": "Reactant",
    "Продукт": "Product",
    "Симулятор": "Simulator",
    "3D-модель": "3D model",
    "Документация (Спецификация)": "Documentation (Specification)",
    "Настройки": "Settings",
  "Зафиксировать результат": "Pin result",
  "Снять фиксацию": "Unpin result",
  "Масс-спектр пробы": "Sample mass spectrum",
  "Журнал расчётов": "Calculation log",
  "Графики": "Charts",
  "Параметры": "Parameters",
  "Скачать": "Download",
  "Разведите пальцы, чтобы увеличить график. Коснитесь дважды, чтобы вернуть исходный масштаб.": "Spread two fingers to zoom in. Double-tap to reset the scale.",
  "Рассчитать": "Run",
  "Управление симулятором": "Simulation controls",
  "Пересчитать и сохранить": "Run again and save",
  "Все расчёты выполняются на вашем устройстве.": "All calculations run on your device.",
  "Ион железа Fe²⁺ отдаёт электрон иону церия Ce⁴⁺. В ходе реакции на короткое время образуется промежуточный комплекс.": "The iron ion Fe²⁺ transfers an electron to the cerium ion Ce⁴⁺. A short-lived intermediate complex forms during the reaction.",
  "Расчёты выполняются на вашем устройстве. Программа не отправляет реакции и измерения на сервер. Файл Quadrex.html можно открыть в браузере без подключения к интернету.": "Calculations run on your device. No reactions or measurements are sent to a server. You can open Quadrex.html in a browser while offline.",
    "О проекте": "About",
    "Лицензии компонентов": "Component licenses",
    "Реактор — Квадрупольный масс-фильтр": "Reactor — Quadrupole mass filter",
    "Реактор и квадрупольный масс-фильтр — панель управления": "Reactor and quadrupole mass filter — control panel",
    "HMI / Панель управления симулятором": "HMI / Simulator control panel",
    "Локальное вычислительное ядро. Данные не передаются в сеть. Интерфейс типа HMI/SCADA": "Local compute core. No data is sent over the network. HMI/SCADA-style interface",
    // --- симулятор: панели и кнопки ---
    "ЗАПУСТИТЬ СИМУЛЯЦИЮ": "RUN SIMULATION",
    "Химическая система": "Chemical system",
    "Конструктор химических систем": "Chemical system builder",
    "Конструктор химической системы": "Chemical system builder",
    "Мои сохранённые системы": "My saved systems",
    "Название системы": "System name",
    "Название (Формула)": "Name (Formula)",
    "Масса": "Mass",
    "Заряд": "Charge",
    "Изо": "Iso",
    "Роль по умолчанию": "Default role",
    "Реагенты": "Reagents",
    /* Панель ионизации в сайдбаре, ветка «все доли на нуле» (buildSidebarForSystem,
       src/ui/slider-bindings.js). Заголовок этой ветки — просто «Ионизация», он уже есть
       точным ключом в i18n-extra2.js; здесь только новое пояснение. Ключ — целый текстовый
       узел .group-desc, поэтому берётся точным попаданием, до фрагментов дело не доходит. */
    "Заряд в этой системе появляется в самих реакциях, а не в источнике, поэтому ползунки протонирования [M+H]⁺ (ЭСИ) намеренно стоят на нуле. Поднимите любой — и рядом с основной линией встанет лишний пик на m/z вещества плюс 1,01.":
      "In this system charge appears in the reactions themselves rather than in the source, so the [M+H]⁺ protonation (ESI) sliders are deliberately left at zero. Raise any of them and an extra peak will show up next to the main line, at the species m/z plus 1.01.",
    "Уравнения реакций": "Reaction equations",
    /* Колонки технологической схемы в дисплее конструктора (bdFlowHtml, src/ui/reaction-builder.js):
       фраза собирается из отдельных кусков, между которыми подставлены числа и названия частиц,
       поэтому каждая фраза — свой ключ. Числа и названия перевода не требуют. */
    "На схеме слева — загрузка реактора:": "On the diagram, left column — reactor charge:",
    "справа — появляется в реакторе:": "right column — appears inside the reactor:",
    "Реагентов в уравнениях:": "Reactants in the equations:",
    "из них загружается в реактор": "of these, charged into the reactor",
    "появляется внутри": "appear inside",
    "Возврат в реактор (пунктир на схеме):": "Return to the reactor (dashed on the diagram):",
    "расходуется в реакции, но ничем не создаётся и в начале отсутствует: концентрация останется нулевой, и стадия не пойдёт. Поставьте роль «Реагент (есть в начале)» или добавьте реакцию, где эта частица — продукт.": "is consumed by a reaction but is never produced and is absent at the start: its concentration stays at zero and the step will not proceed. Set the role to “Reactant (present initially)” or add a reaction where this species is a product.",
    "возврат в реактор: расход в реакциях": "return to the reactor: consumed by reactions",
    "Участвующие частицы (Вещества)": "Species involved",
    "Добавить стадию реакции": "Add reaction step",
    "+ Добавить новую частицу": "+ Add new species",
    "✎ Своя реакция…": "✎ Custom reaction…",
    "✎ Редактировать текущую систему": "✎ Edit current system",
    /* Подсказки двух кнопок в списке сохранённых систем (renderSavedSystemsList,
       src/ui/slider-bindings.js). Кнопки без текста, вся надпись — в title, поэтому без
       ключа они оставались русскими в EN-режиме: атрибуты движок прогоняет только через
       lookup(), фрагменты SUBST и правила UNIT_RX к ним не применяются. «Удалить систему»
       НЕ то же самое, что «Удалить систему?» (строка ниже) — там заголовок диалога. */
    "Открыть эту систему": "Open this system",
    "Удалить систему": "Delete system",
    "💾 Сохранить систему в базу данных": "💾 Save system to database",
    "Время (t max), с": "Time (t max), s",
    "Время реакции, с": "Reaction time, s",
    "Температура T, K": "Temperature T, K",
    "Температура по умолч., K": "Default temperature, K",
    "Температура реактора (Аррениус)": "Reactor temperature (Arrhenius)",
    "Термохимия (Аррениус)": "Thermochemistry (Arrhenius)",
    "Давление в камере, Торр": "Chamber pressure, Torr",
    "Торр": "Torr",
    "Вакуумная система КМС": "QMS vacuum system",
    "Электроника КМС": "QMS electronics",
    "Физика квадруполя (Матьё)": "Quadrupole physics (Mathieu)",
    "Начальные условия иона (акцептанс)": "Ion initial conditions (acceptance)",
    "Состояние в момент снятия спектра": "State at spectrum acquisition",
    "Скан Матьё (a, q)": "Mathieu scan (a, q)",
    "Квадруполь: извлечение иона": "Quadrupole: ion extraction",
    "Динамическое возмущение": "Dynamic perturbation",
    "Извлекаемая частица": "Extracted species",
    "Момент извлечения, с": "Extraction time, s",
    "Длительность отбора, с": "Sampling duration, s",
    "Доля извлечения": "Extraction fraction",
    "Выполнить извлечение во время реакции": "Perform extraction during reaction",
    "Мгновенный (импульсный) отбор.": "Instantaneous (pulse) sampling.",
    "Непрерывный отбор (поток).": "Continuous (flow) sampling.",
    "Непрерывный отбор (поток), а не мгновенный скачок": "Continuous (flow) sampling instead of an instant step",
    "Параметр a": "Parameter a",
    "Параметр q": "Parameter q",
    "Линия сканирования: близость к вершине зоны устойчивости, %": "Scan line: proximity to stability apex, %",
    "Начальная фаза ВЧ θ₀, °": "Initial RF phase θ₀, °",
    "Нач. смещение x₀": "Initial offset x₀",
    "Нач. смещение y₀": "Initial offset y₀",
    "Скорость vx₀": "Velocity vx₀",
    "Скорость vy₀": "Velocity vy₀",
    /* Обе подписи энергии лишились суффикса «, эВ»: единица теперь пишется внутри значения
       («10 эВ», «250 кэВ», «500 МэВ»), потому что ползунок ходит по логарифмической шкале
       1 эВ … 500 МэВ. Само значение переводит правило UNIT_RX для эВ/кэВ/МэВ. */
    "Энергия иона": "Ion energy",
    "Осевая энергия ввода ионов": "Axial ion injection energy",
    "Краевые поля (fringe fields)": "Fringe fields",
    "Шум ГРЧ (амплитуда/фаза ВЧ), %": "RF generator noise (amplitude/phase), %",
    "Шум детектора (электронный/дробовой), % от пика": "Detector noise (electronic/shot), % of peak",
    "Калибровка шкалы масс: сдвиг Δ(m/z)": "Mass scale calibration: offset Δ(m/z)",
    "Калибровка шкалы масс: наклон, ppm": "Mass scale calibration: slope, ppm",
    "Концентрации во времени": "Concentrations vs time",
      "Диаграмма устойчивости Матьё (a–q)": "Mathieu stability diagram (a–q)",
      "Технологическая схема": "Process flow diagram",
    "Геометрия фильтра и осевой габарит": "Filter geometry and axial length",
    "Размеры рассчитаны и зафиксированы: r₀ = 4,00 мм; радиус стержня r_rod = 4,5872 мм (r/r₀ = 1,1468); L стержней = 300 мм; Ø корпуса фильтра = 60 мм; тракт испаритель → детектор = 594 мм. Стержни — нержавеющая сталь 12Х18Н10Т с тончайшим (≥ 0,3 мкм) золотым напылением. Ползунки размеров убраны: геометрия согласована с расчётом масс-фильтра и габаритом прибора.": "The dimensions are calculated and fixed: r₀ = 4.00 mm; rod radius r_rod = 4.5872 mm (r/r₀ = 1.1468); rod length = 300 mm; filter housing Ø = 60 mm; evaporator-to-detector tract = 594 mm. The rods are 12Kh18N10T stainless steel with a thin (≥ 0.3 µm) gold coating. Size sliders are removed: the geometry is matched to the mass-filter calculation and the instrument envelope.",
    "Цвет относится к изоляции проводов. Стержни покрыты золотом (Au ≥ 0,3 мкм). Напряжение на паре X равно U − V·cos(ωt + θ₀), на паре Y оно противоположно. Прозрачность стенок камер регулируется отдельно.": "The colour applies to the wire insulation. The rods are gold-plated (Au ≥ 0.3 µm). The X pair carries U − V·cos(ωt + θ₀), and the Y pair carries the opposite voltage. The wall opacity can be adjusted independently.",
    "Магнитный сепаратор (статичный)": "Magnetic separator (static)",
    "Область видимости иона (акцептанс)": "Ion visibility volume (acceptance)",
    "ЛКМ — поворот, ПКМ — сдвиг, колесо — масштаб. Двойной щелчок по детали задаёт центр. Кнопка с кубом и клавиша Home возвращают исходный вид. Двойной щелчок по фону вписывает сборку в окно без поворота. W/A/S/D — перемещение, Q/E — выше и ниже, стрелки — поворот. Shift ускоряет, Alt замедляет.": "Left drag to rotate, right drag to pan, scroll to zoom. Double-click a part to set the pivot. Click the framed cube or press Home to restore the initial view. Double-click the background to fit the assembly without rotating it. Move with W/A/S/D, rise or descend with Q/E, turn with the arrow keys. Hold Shift to speed up or Alt for precision.",
    "Управление": "Controls",
    "Свернуть/развернуть подсказку по управлению": "Collapse/expand the controls hint",
    "Изменить размер текста": "Resize the text",
    "Вкладка «3D-модель» показывает вакуумный тракт как единый смонтированный агрегат на общей опорной раме: камера ионного источника → фокусирующая линза → сильфон → корпус камеры со стержнями → сильфон → камера детектора. Со стороны источника наружу из капилляра выходит обогреваемый переход ГХ-МС — нагретая транспортная линия между хроматографом и ионным источником: без хроматографа масс-спектрометр не разделил бы компоненты сложной смеси, и переход доставляет каждый компонент в источник по отдельности, не давая ему сконденсироваться на холодной стенке. Сегменты стыкуются без разрывов, как в реальном приборе. Геометрия (радиус поля r₀, радиус и длина стержней, радиус корпуса), цвета фаз и прозрачность корпуса меняются в реальном времени, причём r₀ и длина стержней одновременно входят в расчёт масс-фильтра.": "The “3D model” tab shows the vacuum tract as a single mounted assembly on a common support frame: ion-source chamber → focusing lens → bellows → rod chamber housing → bellows → detector chamber. On the source side, a heated GC-MS transfer line exits the capillary — a heated transport line between the chromatograph and the ion source: without a chromatograph the mass spectrometer could not separate the components of a complex mixture, and the transfer line delivers each component to the source one at a time, preventing condensation on cold walls. Segments butt together without gaps, as in a real instrument. Geometry (field radius r₀, rod radius and length, housing radius) is fixed by calculation; r₀ and rod length feed directly into the mass-filter calculation.",
    "Статус устройства": "Device status",
    "Траектория:": "Trajectory:",
    "зона I, линия сканирования, окно пропускания": "zone I, scan line, transmission window",
    "уравнения Матьё, развёртка m/z": "Mathieu equations, m/z sweep",
    "закон действующих масс, РК4": "law of mass action, RK4",
    "реагенты → реактор → квадруполь → детектор → продукты": "reagents → reactor → quadrupole → detector → products",
    "Настройте параметры слева и нажмите «Запустить симуляцию».": "Set the parameters on the left and press “Run simulation”.",
    "оценка…": "estimating…",
    "ожидание": "idle",
    "Экспорт данных (XLSX)": "Data export (XLSX)",
    "Скачать XLSX": "Download XLSX",
    "Библиотека XLSX не загружена: выгрузка в Excel недоступна": "The XLSX library is not loaded: Excel export is unavailable",
    // --- 3D-вкладка ---
    "Запустить пучок ионов (60 шт.)": "Run ion beam (60 ions)",
    "Перезапустить траекторию": "Restart trajectory",
    "Обучение": "Training",
    "Фон": "Background",
    "Базовый": "Basic",
    "Дневной ангар": "Daylight hangar",
    "Ночная смена": "Night shift",
    "Координатная сетка": "Reference grid",
    "Разделы программы": "Application sections",
    "Освещение ангара или координатная сетка": "Hangar lighting or reference grid",
    "Документация": "Documentation",
    "Адаптивный": "Adaptive",
    "Адаптивный обзор: камера облетает центр вращения, сборка всегда остаётся в кадре. Выключено — камера двигается по сцене свободно, а сборка стоит неподвижно": "Adaptive view: the camera orbits the rotation center and the assembly always stays in frame. When off, the camera moves freely through the scene while the assembly stays put",
    "Адаптивный обзор включён: сборка остаётся в кадре": "Adaptive view on: the assembly stays in frame",
    "Свободная камера: сборка неподвижна, двигается наблюдатель": "Free camera: the assembly is static, the observer moves",
    "Печь": "Furnace",
    "Температурная программа печи-десорбера (обогреваемый инжектор по патенту US10078071B2): класс вещества задаёт температуру испарения и предел термостабильности. Термолабильные вещества не перегреваются — рамп останавливается на изотерме, вещество испаряется, но не разлагается. Анимация запускается кликом по порт-шахте (септуму/шприцу/кювете) узла ввода": "Ramp furnace temperature program (per patent US10078071B2): the substance class sets the evaporation temperature and the thermal-stability limit. Thermolabile substances are not overheated — the ramp stops at the isotherm, the substance evaporates but does not decompose. The animation is started by clicking the port shaft (septum/syringe/crucible) of the inlet unit",
    "Спереди": "Front",
    "Сбоку": "Side",
    "Сбросить вид: камера в исходное положение (как при запуске). Горячая клавиша — H": "Reset the view: return the camera to its initial position (as on launch). Shortcut — H",
    "Геометрия сборки": "Assembly geometry",
    "Радиус поля r₀, мм": "Field radius r₀, mm",
    "Радиус стержня, мм": "Rod radius, mm",
    "Длина стержней, мм": "Rod length, mm",
    "Радиус корпуса, мм": "Housing radius, mm",
    "Материалы и цвет фаз": "Materials and phase colors",
    "Провода пары X (+U)": "X pair wires (+U)",
    "Провода пары Y (−U)": "Y pair wires (−U)",
    "Прозрачность корпуса": "Housing transparency",
    "Непрозрачность корпуса": "Housing opacity",
    "Каркас (wireframe) стержней": "Rod wireframe",
    "Разрез и разнесение": "Cutaway & exploded view",
    "Продольный разрез (секущая плоскость)": "Longitudinal cutaway (clipping plane)",
    "Высота секущей плоскости, мм": "Clipping plane height, mm",
    "Разнесённая сборка (exploded)": "Exploded view",
    "Видимость частей": "Part visibility",
    "Опорная рама / стенд": "Support frame / stand",
    "Корпус вакуумной камеры фильтра": "Filter vacuum chamber housing",
    "Соединительные патрубки / фланцы": "Connecting ports / flanges",
    "Фокусирующая линза": "Focusing lens",
    "Периферия: насосы, ВЧ-генератор, вакуумметр": "Peripherals: pumps, RF generator, vacuum gauge",
    "Изоляторы / крепления стержней": "Insulators / rod mounts",
    "Камера ионного источника": "Ion source chamber",
    "Камера детектора": "Detector chamber",
    "Внутренние компоненты камер (разрез)": "Chamber internals (cutaway)",
    "Траектория иона": "Ion trajectory",
    "Тени": "Shadows",
    "Качество 3D": "3D quality",
    "Меняет детализацию зала и поверхностей, тени и разрешение. Размеры деталей сохраняются.": "Adjusts workshop and surface detail, shadows and resolution. Component dimensions stay the same.",
    "Подбирать автоматически": "Select automatically",
    "Уровень детализации": "Level of detail",
    "Низкое": "Low",
    "Среднее": "Medium",
    "Высокое": "High",
    "Ультра": "Ultra",
    "До 1 Мп": "Up to 1 MP",
    "До Full HD": "Up to Full HD",
    "До 1440p": "Up to 1440p",
    "До 4K UHD": "Up to 4K UHD",
    "«Авто» использует разрешение профиля. Ручной масштаб действует до 4K с учётом ограничений устройства. Для низкого качества масштаб задаётся автоматически.": "Auto uses the profile resolution. A manual scale can go up to 4K within device limits. Low always sets the scale automatically.",
    "Сохранить 3D-вид без интерфейса (PNG)": "Save the 3D view without controls (PNG)",
    "Сохранить 3D-вид в PNG": "Save 3D view as PNG",
    "Вернуть исходный вид (Home)": "Restore initial view (Home)",
    "Вернуть исходный вид": "Restore initial view",
    "Облегчённый режим 3D": "Lightweight 3D mode",
    "Рендер / производительность": "Rendering / performance",
    "3D-модель как единый агрегат": "3D model as a single assembly",
    // --- настройки ---
    "Тема оформления": "Color theme",
    "Тёмная": "Dark",
    "Светлая": "Light",
    "Язык интерфейса": "Interface language",
    "Версия для слабовидящих": "Low-vision mode",
    "Режим повышенной доступности": "Enhanced accessibility mode",
    "Оптимизация для слабых устройств": "Optimization for low-end devices",
    "Автоопределение слабого устройства": "Auto-detect low-end device",
    "Включает облегчённый режим на мобильных устройствах и при доступных данных о четырёх или менее потоках процессора либо объёме памяти до 4 ГБ. Ручной возврат полной детализации отменяет автоподбор на таких устройствах.": "Enables lightweight mode on mobile devices and when the browser reports up to four CPU threads or up to 4 GB of memory. Selecting full detail on these devices turns off automatic selection.",
    "рекомендуется облегчённый режим": "lightweight mode recommended",
    "недостаточно данных": "not enough information",
    "стандартная детализация": "standard detail",
    "Сглаживание (antialiasing)": "Antialiasing",
    "Плотность пикселей": "Pixel density",
    "Во сколько раз плотнее пикселей экрана рисуется 3D-модель. Больше — чётче мелкие надписи, цифры шкал и тонкие кромки при приближении, но выше нагрузка на видеокарту; на гладких поверхностях и при включённом сглаживании разница небольшая. «Авто» — как у экрана, не больше 2×.": "How many times denser than the screen pixels the 3D model is rendered. Higher means sharper small labels, dial figures and thin edges when zoomed in, but more GPU load; on smooth surfaces and with antialiasing on the difference is small. Auto follows the screen, at most 2×.",
    "Авто": "Auto",
    "1,5×": "1.5×",
    "Рендеринг 3D-модели": "3D model rendering",
    "Применяется мгновенно, без перезагрузки": "Applied instantly, no reload",
    "Пересоздаёт сцену при переключении": "Recreates the scene on toggle",
    "Автосохранение": "Autosave",
    "Автосохранение эксперимента": "Experiment autosave",
    "Запись выполняется при каждом изменении параметра": "Saved on every parameter change",
    "Восстановить сохранённый сеанс": "Restore saved session",
    "Сброс": "Reset",
    "Экспорт настроек (JSON)": "Export settings (JSON)",
    "Импорт настроек": "Import settings",
    "Самодиагностика (автотесты)": "Self-diagnostics (self-tests)",
    "Запустить тесты": "Run tests",
    "Отчёт (HTML)": "Report (HTML)",
    "Закрыть": "Close",

    // --- диалог подтверждения (#confirmOverlay, askConfirm в src/ui/dom-utils.js) ---
    // Имя системы лежит в отдельном текстовом узле, поэтому в ключи оно не входит и остаётся
    // таким, как его напечатал пользователь. «Удалить» здесь — подпись кнопки, самостоятельный
    // глагол; с фразами «Удалить частицу» из i18n-extra2.js он не спорит: точное попадание в MAP
    // возвращается раньше, чем начинается замена фрагментов.
    "Подтвердите действие": "Confirm action",
    "Удалить систему?": "Delete system?",
    "Это действие нельзя отменить — данные будут стёрты из локального хранилища браузера.":
      "This cannot be undone — the data will be erased from the browser's local storage.",
    "Отмена": "Cancel",
    "Удалить": "Delete",
    "Подтвердить": "Confirm",

    // --- уведомления (крестик плашки, showToast в src/ui/dom-utils.js) ---
    // Подпись живёт в атрибуте aria-label и создаётся кодом, поэтому переводится не при загрузке
    // страницы, а MutationObserver'ом — в момент, когда плашка попадает в документ. Атрибуты
    // движок переводит только точным попаданием в словарь (trElementAttrs), фрагментами — нет,
    // так что запись обязана быть дословной.
    "Закрыть уведомление": "Dismiss notification",
    /* Фаза 23: лестница осевых энергий 1 эВ … 500 МэВ и вырождение фильтра в ионопровод.
       Абзац про ступени — НОВЫЙ текст (index.html), поэтому запись авторская, здесь;
       два соседних абзаца той же панели правились в i18n-docs.js как уже существующие.
       Четыре короткие записи — табло 3D-вкладки: «пер. ВЧ» и «Режим:» — целые текстовые
       узлы разметки, «ФИЛЬТР МАСС»/«ИОНОПРОВОД» — содержимое #r_regime, которое переписывает
       rebuildTrajectory(). Все четыре берутся точным попаданием в MAP, поэтому от порядка
       фрагментов не зависят. */
    "Ползунок идёт по ступеням от 1 эВ до 500 МэВ. Когда энергия настолько велика, что n падает ниже 3,5 (предел M ≈ 1: масса m уже не отличается от 2m), фильтр вырождается в ионопровод — ион доходит до детектора при любой настройке, и вместо линий спектр показывает полку. При штатных f = 1,2 МГц и L = 140 мм это наступает у C⁺ выше ≈143 эВ, у Au⁺ — выше ≈2,35 кэВ.":
      "The slider steps from 1 eV up to 500 MeV. Once the energy is so high that n falls below 3.5 (the limit M ≈ 1: mass m is no longer distinguishable from 2m), the filter degenerates into an ion guide — the ion reaches the detector at any setting, and instead of lines the spectrum shows a plateau. At the nominal f = 1.2 MHz and L = 140 mm this happens above ≈143 eV for C⁺ and above ≈2.35 keV for Au⁺.",
    "пер. ВЧ": "RF cycles",
    "Режим:": "Mode:",
    "ФИЛЬТР МАСС": "MASS FILTER",
    "ИОНОПРОВОД": "ION GUIDE",
    /* Фаза 27: настройки реакции применяются полностью и честно.
       Первая запись — новая подсказка под окном отбора в index.html (целый текстовый узел,
       поэтому обязана быть дословной: тест локализации ищет её точным ключом).
       Вторая — состояние табло, когда параметр изменён, а расчёт ещё не повторён
       (#statusText, класс .status.stale в assets/css/styles.css).
       Третья — заголовок ветки журнала, где отбор запрошен флажком, но окно недопустимо;
       заголовок лежит внутри <b>, то есть отдельным текстовым узлом, а его хвост с числами
       переводится фрагментами SUBST ниже. */
    "Извлечение должно полностью попадать внутрь интервала расчёта: момент и длительность ограничены временем реакции.":
      "Extraction must fall entirely inside the computed interval: the instant and the duration are bounded by the reaction time.",
    "параметры изменены": "parameters changed",
    "Извлечение запрошено, но не выполнено:": "Extraction requested but not performed:",
    /* Фаза 28: надписи, которые рисуются ПРЯМО НА ХОЛСТЕ графика. Холст — растр, наблюдатель
       DOM его не видит, поэтому каждая такая строка обязана пройти через __tr() в charts.js и
       иметь здесь точный ключ. Числа к этим ключам не примешиваются: кратность приближения
       приписывается отдельно («приближено» + « ×12»), поэтому фрагменты не нужны.
       «время» — заголовок плашки значений: имя оси без единицы, «время, с» → «время». */
    "приближено": "zoomed",
    "сброс: двойной щелчок": "reset: double click",
    "Нет данных для графика": "No data for the chart",
    "время": "time",
    /* Подписи осей кинетики: тоже растр, тоже через __tr(). Точными ключами, а не фрагментами —
       у обеих строк нет ни числа, ни подстановки, а фрагмент «время, с» задел бы журнал, где
       «время реакции» переводится своим фрагментом. «интенсивность» и «m/z» уже переведены
       (i18n-extra2.js и латиница соответственно). */
    "время, с": "time, s",
    "конц., моль/л": "conc., mol/L",
    /* Подпись под графиками кинетики и спектра (index.html): целый текстовый узел, значит
       дословный ключ — тест полноты локализации ищет именно его. */
    "Ctrl + колесо или щипок — приближение; протяжка — сдвиг; двойной щелчок — весь диапазон":
      "Ctrl + wheel or pinch to zoom; drag to pan; double-click for the full range",
    /* Фаза 29: живой дисплей «Что собрано» и готовый список элементов там, где частицу добавляют.
       Панели-таблицы и журнала сборки больше нет — их ключи убраны вместе с разметкой. Строки
       самого дисплея лежат в index.html, поэтому обязаны быть ТОЧНЫМИ ключами: атрибуты
       (placeholder, title) движок переводит только через lookup(), без фрагментов SUBST и без
       правил единиц. */
    "Что собрано": "What is assembled",
    "Готовый элемент": "Ready-made element",
    "Выберите элемент — частица добавится с табличной массой и формулой":
      "Pick an element — the species will be added with its tabulated mass and formula",
    /* Список элементов в строке частицы (src/ui/reaction-builder.js): первая строка списка и его
       подсказка. «— свой состав —» — вариант для частицы, которую одним атомом не описать
       (CH₃COOH, O₂): у неё в списке не может стоять ни один элемент. */
    "— выберите элемент —": "— pick an element —",
    "— свой состав —": "— custom composition —",
    "Элемент из готового списка: подставит табличную массу и формулу":
      "An element from the ready-made list: fills in the tabulated mass and the formula",
    /* Строки src/ui/periodic-table.js: подсказку к выбранному элементу (describeElement) собирает
       код и отдаёт в title списка, поэтому она переводится вызовом ptTr() → I18N.t() в момент
       сборки. «масса» и «заряд» здесь не повторяются: они уже лежат в i18n-extra2.js (там же
       подписи полей конструктора). «а.е.м.» отдельным ключом нужна именно потому, что в подсказке
       она стоит самостоятельным куском после числа, а не внутри «Масса (а.е.м.)».
       Названия элементов и семейств не переводятся словарём вообще: они лежат в данных сразу на
       двух языках (поля ru/en в PERIODIC_ELEMENTS и PERIODIC_CATEGORIES), а список пересобирается
       целиком по событию i18n:changed — исключений больше нет. */
    "а.е.м.": "amu",
    "заряд 0 — линии в спектре нет, частица попадёт в него только после ионизации":
      "charge 0 — no line in the spectrum, the species gets there only after ionization",
    "изотопы: есть в ядре — в спектре будет настоящая картина":
      "isotopes: known to the core — the spectrum will show the real pattern",
    "изотопы: данных нет — в спектре будет одна линия":
      "isotopes: no data — the spectrum will show a single line",
    /* Дисплей «Что собрано» и чип под строкой частицы (src/ui/reaction-builder.js). Каждая фраза
       уходит в свой <span> и переводится вызовом trb()/bdPh() в момент сборки разметки, поэтому
       ключ нужен ТОЧНЫЙ — числа, имена частиц и уравнения к фразе не примешиваются, они стоят
       соседними кусками. Двоеточие входит в ключ: «масса» без него уже переведена в
       i18n-extra2.js как подпись поля, и общий ключ на две роли развалил бы одну из них. */
    "без названия": "unnamed",
    "Заряд частицы": "Species charge",
    "нейтральна: линии в спектре нет до ионизации": "neutral: no line in the spectrum until ionization",
    "формула": "formula",
    "изотопы: есть в ядре": "isotopes: known to the core",
    "изотопы: данных нет, будет одна линия": "isotopes: no data, a single line",
    "масса расходится с табличной": "mass differs from the tabulated one",
    "формулы нет: в спектре будет одна линия": "no formula: a single line in the spectrum",
    "Такая частица уже есть в списке": "This species is already in the list",
    /* Строка состояния дисплея. Число ошибок и замечаний стоит соседним куском, поэтому
       переводится только фраза; три варианта — три отдельных ключа, потому что фраза меняется
       целиком, а не достраивается числом. */
    "сохранить нельзя, ошибок:": "cannot be saved, errors:",
    "можно сохранять, замечаний:": "can be saved, warnings:",
    "можно сохранять": "can be saved",
    "Частиц пока нет: добавьте элемент из списка или пустую частицу.":
      "No species yet: add an element from the list, or an empty species.",
    "Стадий пока нет: без реакции система не посчитается.":
      "No stages yet: without a reaction the system will not be computed.",
    /* Предупреждения src/ui/builder-check.js. Остальные его тексты уже лежат точными ключами в
       i18n-extra2.js и i18n-docs.js, а хвосты претензий к стадии — фрагментами SUBST: имя стадии
       набирает пользователь, и целой строкой такая претензия в словарь попасть не может. */
    "не участвует ни в одной стадии: концентрация не изменится, на графике будет прямая.":
      "takes part in no stage: its concentration will not change, the plot will be a flat line.",
    /* Стадии. «не сходится …» стоит отдельным ключом от «сходится» и это безопасно: оба —
       словарные ключи по точному совпадению, а не фрагменты, поэтому длинная фраза не может
       быть съедена короткой (правило порядка действует только для массива SUBST). */
    "баланс заряда:": "charge balance:",
    "сходится": "balanced",
    "не сходится — система не сохранится": "not balanced — the system will not save"
  };

  const state = { lang: "ru", busy: false };

  function norm(s){ return String(s).replace(/\s+/g, " ").trim(); }

  // объединённый словарь: базовый DICT + автогенерируемый __I18N_EXTRA (i18n-docs.js)
  const MAP = {};
  Object.keys(DICT).forEach(function(k){ MAP[norm(k)] = DICT[k]; });
  const EXTRA = (typeof window !== "undefined" && window.__I18N_EXTRA) ? window.__I18N_EXTRA : {};
  Object.keys(EXTRA).forEach(function(k){ MAP[norm(k)] = EXTRA[k]; });
  const EXTRA2 = (typeof window !== "undefined" && window.__I18N_EXTRA2) ? window.__I18N_EXTRA2 : {};
  Object.keys(EXTRA2).forEach(function(k){ MAP[norm(k)] = EXTRA2[k]; });

  // правила для параметрических сообщений (динамические строки с подстановками)
  const PREFIX = [
    ["\u2713 \u0417\u0430\u0433\u0440\u0443\u0436\u0435\u043d\u043e: ", "\u2713 Loaded: "],
    ["\u26a0 \u041e\u0448\u0438\u0431\u043a\u0430 \u0440\u0430\u0437\u0431\u043e\u0440\u0430 \u0444\u0430\u0439\u043b\u0430: ", "\u26a0 File parse error: "],
    ["\u041f\u0443\u0447\u043e\u043a: \u043f\u0440\u043e\u043f\u0443\u0441\u043a\u0430\u043d\u0438\u0435 ", "Beam: transmission "],
    ["\u2713 \u0424\u043e\u043d 3D-\u0441\u0446\u0435\u043d\u044b: ", "\u2713 3D scene background: "],
    ["\u26a0 \u041d\u0435\u0442 \u0444\u0430\u0439\u043b\u0430 \u0444\u043e\u043d\u0430: ", "\u26a0 Background file missing: "],
    /* Phase 27: the toast that reports a typed number being pulled into the slider's allowed
       range. Its tail is numbers and an arrow only - no units - so a PREFIX entry is safe here:
       the PREFIX branch of lookup() applies the SUBST fragments but NOT the UNIT_RX rules. That
       is exactly why the "sampling instant outside the interval" message below is built from
       fragments instead of a prefix - as a prefix its trailing seconds would stay Russian. */
    ["\u0417\u043d\u0430\u0447\u0435\u043d\u0438\u0435 \u043f\u0440\u0438\u0432\u0435\u0434\u0435\u043d\u043e \u043a \u0434\u043e\u043f\u0443\u0441\u0442\u0438\u043c\u043e\u043c\u0443: ", "Value adjusted to the allowed range: "]
  ];
  const SUBST = [
    /* Phase 27: the reaction-settings messages. All of them carry interpolated numbers, so none
       can be a dictionary key - only fragments. Both messages about the extraction window are
       fragments rather than prefixes on purpose: the fragment path of trTextNode finishes the
       text with UNIT_RX, which is what turns the trailing "0,05 с" into "0.05 s". The wording
       follows the panel labels ("Момент извлечения, с"), so a message always names the control
       the person has to move. The block keeps strictly descending Russian length, so the hard
       rule of this array (a fragment must never sit after a fragment that contains it) holds
       automatically - note that entry 2 contains entry 5, "момент извлечения: ". */
    ["момент извлечения вне интервала расчёта — показан конечный масс-спектр реакции.",
     "the extraction instant lies outside the computed interval — the final reaction mass spectrum is shown."],
    ["допустимый момент извлечения: больше 0 и меньше времени реакции (",
     "allowed extraction instant: greater than 0 and less than the reaction time ("],
    ["Извлечение не выполнено: момент извлечения ", "Extraction not performed: the extraction instant "],
    [" с должен быть внутри интервала 0 … ", " s must lie inside the interval 0 … "],
    ["момент извлечения: ", "extraction instant: "],
    [" (время реакции ", " (reaction time "],
    ["); задано ", "); set: "],
    /* Фаза 25: сообщения защищённого запуска. Обе строки собираются в коде из подставленных
       кусков (имя вкладки, перечень невыполненных шагов), поэтому словарным ключом быть не
       могут — только фрагментами. Четыре имени шагов проверены на уникальность по всему
       проекту: ни одно не встречается ни в разметке, ни в других строках, поэтому замена не
       может задеть посторонний текст. Порядок — по убыванию длины, как требует правило
       массива. */
    ["Приложение запущено не полностью. Не выполнено: ",
     "The application did not start completely. Failed steps: "],
    ["Не найдена страница вкладки: ", "Tab page not found: "],
    ["сайдбар первой системы", "first system sidebar"],
    ["подсказка вакуума", "vacuum hint"],
    ["список систем", "system list"],
    ["первый расчёт", "first computation"],
    /* Phase 23-24 fragments (ion-guide degeneration, 1 eV ... 500 MeV ladder, the five
       electron-impact runs that replaced the six-substance system). THE ONE HARD RULE for this
       array is: a fragment must never sit after another fragment that contains it - the first
       replacement would eat the text the second one was waiting for, and this array runs BEFORE
       __I18N_SUBST, so its entries get the first chance of all. The block below keeps strictly
       descending Russian length, which satisfies the rule automatically. The older tail (starting
       at the recycle tooltip) is NOT sorted: none of those fragments is a substring of another, so
       their order is free - just check the rule by hand when adding to it. Numbers are left
       untranslated on purpose - they are interpolated at runtime; units are finished off later by
       UNIT_RX (eV/keV/MeV, MHz, mm/m). System names and descriptions come from REACTION_DB, i.e.
       from JS rather than from index.html, so they can only be translated by the
       MutationObserver - and only through this list. */
    ["При номинальном m/z 63 перекрываются ⁶³Cu⁺ (62,92905) и ⁴⁷Ti¹⁶O⁺ (62,94612). Интервал 0,01708 соответствует m/Δm ≈ 3690. Основная линия TiO⁺ принадлежит ⁴⁸Ti¹⁶O⁺ при m/z 63,94231. Выходы ионов в сценарии иллюстративны.",
     "At nominal m/z 63, ⁶³Cu⁺ (62.92905) overlaps with ⁴⁷Ti¹⁶O⁺ (62.94612). Their spacing of 0.01708 corresponds to m/Δm ≈ 3690. The most abundant TiO⁺ peak is ⁴⁸Ti¹⁶O⁺ at m/z 63.94231. Ion yields in this scenario are illustrative."],
    ["Основной изотопный пик ¹²C⁺ имеет m/z 11,99945. При увеличении энергии лёгкий ион проводит меньше периодов ВЧ-поля в фильтре, поэтому селективность по массе снижается.",
     "The main isotope peak, ¹²C⁺, has m/z 11.99945. As energy increases, the light ion experiences fewer RF cycles in the filter and mass selectivity decreases."],
    ["Для железа основной изотопный пик ⁵⁶Fe⁺ имеет m/z 55,93439. В учебной кинетической модели при штатных настройках за 0,007 с превращается около 99,5 % железа.",
     "The main iron isotope peak, ⁵⁶Fe⁺, has m/z 55.93439. With the default illustrative rate, about 99.5% of the iron is converted in 0.007 s."],
    ["Основной ион ¹⁴N₂⁺ имеет m/z 28,00560. Порог ионизации молекулярного азота составляет 15,58 эВ. При заданной в учебном сценарии скорости за 0,007 с превращается около 72 % азота.",
     "The main ion, ¹⁴N₂⁺, has m/z 28.00560. Molecular nitrogen has an ionization threshold of 15.58 eV. The illustrative rate gives about 72% conversion in 0.007 s."],
    ["Для ¹⁹⁷Au⁺ значение m/z равно 196,96602. При той же частоте и том же параметре устойчивости для такого тяжёлого иона требуется большая амплитуда ВЧ-напряжения.",
     "The ¹⁹⁷Au⁺ ion has m/z 196.96602. At the same frequency and stability parameter, the heavier ion requires a larger RF amplitude."],
    ["Измеренное разрешение (M = m/Δm): не определено — при этой осевой энергии ион проходит фильтр меньше чем за ",
     "Measured resolution (M = m/Δm): undefined — at this axial energy the ion crosses the filter in fewer than "],
    [" — режим ионопровода, пик вырождается в полку: масса не выделяется. Для фильтрации нужна частота ВЧ ≥ ",
     " — ion-guide mode, the peak degenerates into a plateau: the mass is not selected. Filtering would need an RF frequency ≥ "],
    [" периода ВЧ, прибор работает ионопроводом и массы не разделяет",
     " RF cycles, so the instrument works as an ion guide and does not separate masses"],
    ["н/д (широкополосный режим без выраженного пика разрешения)", "n/a (broadband mode without a pronounced resolution peak)"],
    [" периода ВЧ — массы не разделяются (затронуты ионы ", " RF cycles — masses are not separated (ions affected: "],
    ["). Для фильтрации нужна частота ВЧ ≥ ", "). Filtering would need an RF frequency ≥ "],
    [": ион проходит фильтр меньше чем за ", ": the ion crosses the filter in fewer than "],
    [" периодов ВЧ, массы не разделяются)", " RF cycles, masses are not separated)"],
    ["Cu и TiO₂ — наложение TiO⁺ на Cu⁺", "Cu and TiO₂ — TiO⁺ overlapping Cu⁺"],
    ["диссоциативная ионизация TiO₂", "dissociative ionization of TiO₂"],
    /* Общий хвост названий четырёх одиночных прогонов: «Fe — ионизация электронным ударом» и
       далее N₂, C, Au. Символ элемента в переводе не нуждается, поэтому переводится только
       хвост — четыре словарные записи заменяются одной. */
    ["ионизация электронным ударом", "electron-impact ionization"],
    ["н/д (режим ионопровода: n < ", "n/a (ion-guide mode: n < "],
    ["ионизация N₂ (I = 15,58 эВ)", "N₂ ionization (I = 15.58 eV)"],
    ["ионизация Cu (I = 7,73 эВ)", "Cu ionization (I = 7.73 eV)"],
    ["ионизация Fe (I = 7,90 эВ)", "Fe ionization (I = 7.90 eV)"],
    ["ионизация Au (I = 9,23 эВ)", "Au ionization (I = 9.23 eV)"],
    ["ионизация C (I = 11,26 эВ)", "C ionization (I = 11.26 eV)"],
    ["Режим ионопровода при E = ", "Ion-guide mode at E = "],
    ["распад TiO⁺ → Ti⁺ + O", "TiO⁺ → Ti⁺ + O decay"],
    [" либо стержни ≥ ", " or rods ≥ "],
    ["O (нейтр.)", "O (neutral)"],
    /* "E(ось)=" is NOT repeated here: i18n-extra2.js already carries that fragment. */
    /* Recycle-line tooltip on the flow diagram: "<species>: consumed by a reaction - returns to
       the reactor". The species name is typed by the user, so the whole string cannot be a
       dictionary key: only the tail is translated. */
    [": \u0440\u0430\u0441\u0445\u043e\u0434\u0443\u0435\u0442\u0441\u044f \u0432 \u0440\u0435\u0430\u043a\u0446\u0438\u0438 \u2014 \u0432\u043e\u0437\u0432\u0440\u0430\u0442 \u0432 \u0440\u0435\u0430\u043a\u0442\u043e\u0440", ": consumed by a reaction \u2014 returns to the reactor"],
    ["\u0432\u0435\u0440\u0448\u0438\u043d:", "vertices:"],
    ["\u0433\u0440\u0430\u043d\u0435\u0439:", "faces:"],
    [" \u2014 \u043f\u043e\u043b\u043e\u0436\u0438\u0442\u0435 \u0435\u0433\u043e \u0432 \u043f\u0430\u043f\u043a\u0443 Images", " \u2014 put it into the Images folder"],
    ["\u0410\u043d\u0433\u0430\u0440 1", "Hangar 1"],
    ["\u0410\u043d\u0433\u0430\u0440 2", "Hangar 2"],
    ["\u041f\u043b\u044f\u0436", "Beach"],
    ["\u0411\u0430\u0437\u043e\u0432\u044b\u0439", "Basic"]
  ];
  // full fragment substitution list: base + generated __I18N_SUBST (i18n-extra2.js)
  const SUBST_ALL = SUBST.concat((typeof window !== "undefined" && window.__I18N_SUBST) ? window.__I18N_SUBST : []);
  // единицы измерения после числа — с границей, чтобы не портить слова;
  // первое правило — счётчик «N из M», срабатывает только между двумя числами
  const UNIT_RX = [
    [/(\d)\s+из\s+(\d)/g, "$1 of $2"],
    /* Энергии — ДО правил «мм/см/м/В»: составная единица должна сработать целиком, иначе от
       «500 МэВ» осталась бы «500 МэB» с латинской буквой в конце. Правило одиночной «м» этим
       строкам не мешает: в «МэВ» и «МГц» буква М ЗАГЛАВНАЯ. Правило «В» тоже не мешает: там
       перед В обязана стоять цифра, а в «эВ» стоит буква. */
    [/(\d)\s?МэВ(?![а-яА-ЯёЁ0-9])/g, "$1 MeV"],
    [/(\d)\s?кэВ(?![а-яА-ЯёЁ0-9])/g, "$1 keV"],
    [/(\d)\s?эВ(?![а-яА-ЯёЁ0-9])/g, "$1 eV"],
    [/(\d)\s?мм(?![\u0400-\u04FF0-9])/g, "$1 mm"],
    [/(\d)\s?см(?![\u0400-\u04FF0-9])/g, "$1 cm"],
    [/(\d)\s?м(?![\u0400-\u04FF0-9])/g, "$1 m"],
    [/(\d)\s?В(?![\u0400-\u04FF0-9])/g, "$1 V"],
    /* Секунды — последними и с той же границей, что у энергий. Рядом с «см» правило безопасно:
       там за «с» стоит кириллическая «м», и запрет в скобках гасит совпадение; так же гасятся
       русские слова после числа («5 ступеней», «3 стержня»). Нужно оно журналу и плашкам, куда
       время подставляется числом: «0,007 с» → «0.007 s», «0,005с» → «0.005 s». */
    [/(\d)\s?с(?![а-яА-ЯёЁ0-9])/g, "$1 s"],
  ];
  const ATTRS = ["placeholder", "title", "aria-label", "data-tooltip", "alt"];

  function lookup(key){
    if(Object.prototype.hasOwnProperty.call(MAP, key)) return MAP[key];
    for(var i = 0; i < PREFIX.length; i++){
      if(key.indexOf(PREFIX[i][0]) === 0){
        var en = PREFIX[i][1] + key.slice(PREFIX[i][0].length);
        for(var j = 0; j < SUBST_ALL.length; j++) en = en.split(SUBST_ALL[j][0]).join(SUBST_ALL[j][1]);
        return en;
      }
    }
    return null;
  }

  const textRecords = new Map();  // текстовый узел -> исходный RU
  const attrRecords = new Map();  // элемент -> { атрибут: RU }

  function trTextNode(n){
    const p = n.parentElement;
    if(p && (p.tagName === "SCRIPT" || p.tagName === "STYLE")) return;
    const raw = n.nodeValue;
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(raw);
    const key = norm(m[2]);
    if(!key) return;
    const en = lookup(key);
    if(en != null && en !== key){
      if(!textRecords.has(n)) textRecords.set(n, raw);
      const next = m[1] + en + m[3];
      if(n.nodeValue !== next) n.nodeValue = next;
      return;
    }
    // templated strings (with numbers/names): fragment-wise translation on RAW core,
    // preserving inner whitespace and line breaks (log, hints)
    if(/[\u0400-\u04FF]/.test(key)){
      var core = m[2], out = core;
      for(var k = 0; k < SUBST_ALL.length; k++) out = out.split(SUBST_ALL[k][0]).join(SUBST_ALL[k][1]);
      for(var k2 = 0; k2 < UNIT_RX.length; k2++) out = out.replace(UNIT_RX[k2][0], UNIT_RX[k2][1]);
      if(out !== core){
        if(!textRecords.has(n)) textRecords.set(n, raw);
        var nx = m[1] + out + m[3];
        if(n.nodeValue !== nx) n.nodeValue = nx;
      }
    }
  }

  function trElementAttrs(el){
    if(!el.getAttribute) return;
    for(var i = 0; i < ATTRS.length; i++){
      var a = ATTRS[i];
      var v = el.getAttribute(a);
      if(!v) continue;
      var en = lookup(norm(v));
      if(en != null && en !== v){
        var rec = attrRecords.get(el) || {};
        if(!(a in rec)){ rec[a] = v; attrRecords.set(el, rec); }
        el.setAttribute(a, en);
      }
    }
  }

  function trTree(root){
    if(!root) return;
    if(root.nodeType === 3){ trTextNode(root); return; }
    if(root.nodeType !== 1 && root.nodeType !== 11) return;
    if(root.nodeType === 1) trElementAttrs(root);
    try{
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, null);
      let n;
      while((n = walker.nextNode())){
        if(n.nodeType === 3) trTextNode(n);
        else trElementAttrs(n);
      }
    }catch(e){ /* среда без DOM-обхода — локализация недоступна */ }
  }

  function restoreAll(){
    textRecords.forEach(function(ru, n){ try{ n.nodeValue = ru; }catch(e){} });
    attrRecords.forEach(function(rec, el){
      try{ for(var a in rec) el.setAttribute(a, rec[a]); }catch(e){}
    });
    textRecords.clear();
    attrRecords.clear();
  }

  let observer = null;
  function ensureObserver(){
    if(observer || typeof MutationObserver === "undefined") return;
    observer = new MutationObserver(function(muts){
      if(state.lang !== "en" || state.busy) return;
      state.busy = true;
      try{
        muts.forEach(function(m){
          if(m.type === "characterData") trTextNode(m.target);
          if(m.addedNodes) for(var i = 0; i < m.addedNodes.length; i++) trTree(m.addedNodes[i]);
        });
      } finally { state.busy = false; }
    });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true });
  }

  function apply(lang){
    state.lang = lang === "en" ? "en" : "ru";
    state.busy = true;
    try{
      if(state.lang === "en"){ trTree(document.body); ensureObserver(); }
      else restoreAll();
    } finally { state.busy = false; }
    document.documentElement.setAttribute("lang", state.lang);
    try{ window.dispatchEvent(new CustomEvent("i18n:changed")); }catch(e){}
    try{ localStorage.setItem("quadrex.lang", state.lang); }catch(e){}
    const sel = document.getElementById("p_lang");
    if(sel && sel.value !== state.lang) sel.value = state.lang;
  }

  window.I18N = {
    dict: DICT,
    t: function(ru){
      if(state.lang !== "en") return ru;
      const en = lookup(norm(ru));
      if(en != null) return en;
      var out = String(ru);
      for(var k = 0; k < SUBST_ALL.length; k++) out = out.split(SUBST_ALL[k][0]).join(SUBST_ALL[k][1]);
      for(var k2 = 0; k2 < UNIT_RX.length; k2++) out = out.replace(UNIT_RX[k2][0], UNIT_RX[k2][1]);
      return out;
    },
    apply: apply
  };
  Object.defineProperty(window.I18N, "lang", { get: function(){ return state.lang; } });

  function init(){
    // тосты переводятся в момент показа
    if(typeof window.showToast === "function" && !window.showToast.__i18n){
      const orig = window.showToast;
      window.showToast = function(msg){
        const args = Array.prototype.slice.call(arguments);
        args[0] = window.I18N.t(String(msg));
        return orig.apply(this, args);
      };
      window.showToast.__i18n = true;
    }
    const sel = document.getElementById("p_lang");
    let saved = "ru";
    try{ saved = localStorage.getItem("quadrex.lang") || "ru"; }catch(e){}
    if(sel){
      sel.addEventListener("change", function(){ apply(sel.value); });
    }
    if(saved === "en") apply("en");
    else if(sel) sel.value = "ru";
  }

  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

/* маркер конца файла — о его отсутствии сообщает полосой src/boot/error-guard.js */
window.__QX_DONE = (window.__QX_DONE || []).concat("src/ui/i18n.js");
