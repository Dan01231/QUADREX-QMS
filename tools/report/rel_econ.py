"""Надежность и технико-экономическая оценка установки QUADREX (разделы 7 и 8 отчета).

Надежность — экспоненциальный закон и структурная схема (последовательное соединение блоков, резервирование катода),
интенсивности отказов — по данным изготовителей (наработка на отказ, ресурс до обслуживания, ресурс в циклах) или
оценкой; каждая строка помечена. Пересчет ресурса в интенсивность отказов:
  ресурс T, к концу которого откажет 10 % изделий (B10): λ = −ln 0,9 / T;
  ресурс в циклах B10 при n циклах в час: λ = 0,1·n / B10 (EN ISO 13849-1, MTTFd = B10d / (0,1·n_op)).
Наработка блока считается в календарном времени с долей включения d (насосы и электроника — круглосуточно,
катод, ВЭУ, нагреватели, клапаны — только в рабочие часы: 2000 ч в год).

Экономика — дисконтированный денежный поток по месяцам на 5 лет: капитальные вложения в момент 0, выручка и текущие
затраты помесячно, ставка дисконтирования 20 % годовых (ключевая ставка Банка России 14 % на 23.10.2026 плюс премия
за риск 6 %), выход на проектный объем услуг: 60 % в первый год, 85 % во второй, далее 100 %. Цены в рублях без НДС,
налоги на прибыль в базовом варианте не учитываются (денежный поток до налогообложения). Курсы ЦБ РФ на 02.11.2026.
ВНД — годовая ставка, при которой ЧДД по тем же месячным потокам равен нулю.
Оценка проверяется на устойчивость к допущениям (ROBUST): налог на прибыль 25 % с линейной амортизацией за
5 лет и переносом убытков, оборотный капитал (запас на 2 месяца текущих затрат, возврат в конце горизонта), рост цен
и затрат, спрос 80 и 120 % проектного, сочетание неблагоприятных условий; пороги безубыточности по объему и цене.
Для показателей безотказности выводятся диапазоны при оценках λ, увеличенных и уменьшенных вдвое.

Запуск: python3 tools/report/rel_econ.py → validation/current/report/rel_econ.json и fig/r1…r3, e1…e5."""
import json, math, os
import numpy as np
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from plot_layout import save_plot

ODIR = os.environ.get('QX_REPORT_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'validation', 'current', 'report')
FIG = os.path.join(ODIR, 'fig') + os.sep; os.makedirs(FIG, exist_ok=True)
C1, C2, C3, C4, INK, MUTED, GRID = '#263d52', '#81513c', '#31675c', '#574e66', '#0b0b0b', '#2d3034', '#dedede'
plt.rcParams.update({'font.family': ['Times New Roman', 'Liberation Serif', 'DejaVu Serif'], 'mathtext.fontset': 'stix', 'font.size': 10, 'axes.titlesize': 10,
  'axes.labelsize': 10, 'legend.fontsize': 9.4, 'xtick.labelsize': 9.5, 'ytick.labelsize': 9.5, 'axes.edgecolor': MUTED,
  'axes.linewidth': .6, 'xtick.color': MUTED, 'ytick.color': MUTED, 'axes.labelcolor': INK, 'text.color': INK,
  'axes.grid': True, 'grid.color': GRID, 'grid.linewidth': .5, 'grid.linestyle': '-', 'lines.linewidth': 1.6,
  'legend.frameon': False, 'pdf.fonttype': 42, 'figure.dpi': 100, 'savefig.dpi': 300, 'axes.spines.top': False, 'axes.spines.right': False,
  'axes.formatter.use_locale': False})
W = 16/2.54
def comma(ax):
    import matplotlib.ticker as mt
    for axis in (ax.xaxis, ax.yaxis):
        if isinstance(axis.get_major_formatter(), mt.ScalarFormatter):
            axis.set_major_formatter(mt.FuncFormatter(lambda v, p: ('%g' % v).replace('.', ',').replace('-', '−')))
def save(fig, name):
    save_plot(fig, os.path.join(FIG, name))
cm = lambda v, d=2: (('%.' + str(d) + 'f') % v).replace('.', ',')

# =====================================================================================================================
# 1. НАДЕЖНОСТЬ
# =====================================================================================================================
H_YEAR, H_WORK = 8760.0, 2000.0
DW = H_WORK / H_YEAR                       # доля календарного времени, когда идут измерения
def b10(T): return -math.log(0.9) / T      # ресурс B10, ч → λ, 1/ч
def cyc(n, B10): return 0.1 * n / B10      # B10 в циклах, n циклов в час → λ, 1/ч
# (код, наименование, конфигурации, λ 1/ч наработки, доля d, основание, источник: 'mfr' — данные изготовителя, 'est' — оценка)
E = [
 ('tmp',  'ТМН HiPace 80 анализатора', 'ABC', b10(4 * 8760), 1.0, 'резервуар смазки опоры — замена не реже раза в 4 года; ресурс принят за B10', 'mfr'),
 ('mvp',  'Форвакуумный насос MVP 015-2', 'ABC', b10(10000), 1.0, 'ресурс мембран и клапанов более 10 000 ч; принят за B10', 'mfr'),
 ('pkr',  'Вакуумметр PKR 251', 'ABC', 1.0e-5, 1.0, 'данных изготовителя нет; оценка (наработка 100 тыс. ч)', 'est'),
 ('psu',  'Источник 24 В LRS-100-24', 'ABC', 1 / 720.6e3, 1.0, 'наработка на отказ 720,6 тыс. ч (MIL-HDBK-217F, 25 °C)', 'mfr'),
 ('pnoz', 'Реле безопасности PNOZ X2.8P', 'ABC', 1.0e-7, 1.0, 'опасные отказы PFH = 2,31·10⁻⁹ 1/ч, износ контактов (2·10⁶ циклов, 2 срабатывания в сутки) 4·10⁻⁹ 1/ч; с запасом на безопасные отказы', 'mfr'),
 ('gen',  'ВЧ/DC-генератор', 'ABC', 2.0e-5, DW, 'собственная разработка; оценка (наработка 50 тыс. ч)', 'est'),
 ('tcon', 'Терморегулятор и DC-SSR', 'ABC', 5.0e-6, DW, 'оценка', 'est'),
 ('sem',  'Вторичный электронный умножитель', 'ABC', b10(5000), DW, 'ресурс обратно пропорционален выходному току; B10 = 5000 ч — оценка', 'est'),
 ('fil',  'Катод EI-источника', 'AB', b10(1000), DW, 'B10 = 1000 ч — оценка; испытание покрытого катода: 500 ч в SF₆ без обрыва', 'est'),
 ('h40',  'Нагреватель печи QX-H40', 'A', 5.0e-6, DW, 'оценка', 'est'),
 ('htl',  'Нагреватель перехода', 'A', 5.0e-6, DW, 'оценка', 'est'),
 ('tc',   'Термопары K, 3 шт.', 'A', 3 * 2.0e-6, DW, 'оценка 2·10⁻⁶ 1/ч на термопару', 'est'),
 ('dh',   'Горячий клапан Swagelok DH', 'A', 2.0e-6, DW, 'оценка', 'est'),
 ('vt',   'Пилотный клапан SMC VT307', 'A', 1.0e-6, DW, 'оценка', 'est'),
 ('bmg',  'Натекатель Swagelok SS-4BMG', 'AC', 5.0e-7, DW, 'оценка', 'est'),
 ('reg',  'Редуктор GCE CSLHESJ', 'AC', 1.0e-6, 1.0, 'оценка (под давлением постоянно)', 'est'),
 ('mv',   'Игольчатый клапан линии He', 'A', 5.0e-7, DW, 'оценка', 'est'),
 ('gate', 'Затвор шлюза VAT 01032', 'B', cyc(4, 50000), DW, '50 000 циклов до первого обслуживания; 4 цикла в час', 'mfr'),
 ('gate2','Затвор ветви ТМН VAT 01032', 'B', cyc(0.25, 50000), DW, '50 000 циклов; 2 цикла в сутки', 'mfr'),
 ('ang',  'Угловой клапан VAT 26428', 'B', cyc(4, 3e6), DW, '3 млн циклов до первого обслуживания; 4 цикла в час', 'mfr'),
 ('fv',   'Магнитный ввод Ferrovac MD40HT', 'B', 2.0e-6, DW, 'оценка', 'est'),
 ('hvcr', 'Ручной клапан SS-4H-VCR', 'B', 5.0e-7, DW, 'оценка', 'est'),
 ('bht',  'Станция нагрева зонда', 'B', 5.0e-6, DW, 'оценка', 'est'),
 ('tmp2', 'ТМН HiPace 80 модуля', 'BC', b10(4 * 8760), 1.0, 'как у ТМН анализатора', 'mfr'),
 ('nx',   'Спиральный насос nXDS6i', 'BC', b10(8760), 1.0, 'обслуживание через 10–12 месяцев; ресурс 8760 ч принят за B10', 'mfr'),
 ('mps',  'Источник ВН Spellman MPS', 'C', 5.0e-6, DW, 'оценка', 'est'),
 ('syr',  'Шприцевой дозатор QX-C-SYR', 'C', 5.0e-6, DW, 'оценка', 'est'),
 ('emi',  'Эмиттер ESI (расходный)', 'C', b10(1000), DW, 'B10 = 1000 ч — оценка (засорение)', 'est'),
]
# Расчётная граница D охватывает и внешний лазер. Серийная модель не выбрана.
# Учитываются внеплановые потери функции после регламентного обслуживания.
# Для сравнения со схемами A–C принят единый фонд 2000 ч, за год меняют
# 600 мишеней. В отдельном варианте ниже использовано только оплаченное время.
D_SAMPLES = 600
D_PRICE = 6000
D_TIME = 1.0
D_LASER = 2500000
D_OPT = 300000
D_CELL = 280000
D_CTRL = 200000
D_GROUP = D_OPT + D_CELL + D_CTRL
D_SERVICE = 0.05
D_POWER = 1.2
D_CONSUMABLES = 150
D_WINDOW = 15000
D_INTERVAL = 150
D_SEAL = 2000
D_EXTRA = [
 ('laser','Внешний лазер с питанием','D',1/40000,DW,'проектная наработка 40 тыс. ч, включая питание','est'),
 ('cool','Охлаждение лазера','D',1/100000,DW,'проектная наработка 100 тыс. ч','est'),
 ('optics','Оптический канал','D',1/20000,DW,'внеплановая потеря пропускания или соосности, оценка 20 тыс. ч','est'),
 ('cover','Уплотнение крышки','D',cyc(D_SAMPLES/H_WORK,D_SEAL),DW,'один цикл на пробу, 600 циклов в год, оценка B10 = 2000 циклов','est'),
 ('ctrl','Управление вводом D','D',1/200000,DW,'контроллер и синхронизация, оценка 200 тыс. ч','est')]
# Терморегулятор печи остаётся в смете покупного блока, но отказ этого
# канала не нарушает анализ D. Печь и линия He в данном тракте отсутствуют.
D_SHARED = {'tmp','mvp','pkr','psu','pnoz','gen','sem','fil'}
assert D_SHARED.issubset({e[0] for e in E})
E = [(*e[:2], e[2]+('D' if e[0] in D_SHARED else ''), *e[3:]) for e in E] + D_EXTRA
CFG = 'ABCD'

def lam_eff(e, scale_est=1.0):
    return e[3] * e[4] * (scale_est if e[6] == 'est' else 1.0)
def Lsys(c, scale_est=1.0, skip=()):
    return sum(lam_eff(e, scale_est) for e in E if c in e[2] and e[0] not in skip)
REL = {'hWork': H_WORK, 'dw': DW, 'elements': [], 'cfg': {}}
for e in E:
    REL['elements'].append({'id': e[0], 'name': e[1], 'cfg': e[2], 'lam': e[3], 'd': e[4], 'lamEff': lam_eff(e), 'basis': e[5], 'src': e[6]})
P = lambda L, t: math.exp(-L * t)
for c in CFG:
    L = Lsys(c); fl = next(e for e in E if e[0] == 'fil')
    out = {'L': L, 'T0h': 1 / L, 'T0months': 1 / L / 730.0, 'P1y': P(L, H_YEAR), 'P1000wh': P(L, 1000 / DW), 'n': sum(1 for e in E if c in e[2])}
    lo, hi = Lsys(c, .5), Lsys(c, 2.0)
    out['P1y_range'] = [P(hi, H_YEAR), P(lo, H_YEAR)]
    out['T0months_range'] = [1 / hi / 730.0, 1 / lo / 730.0]     # диапазон средней наработки при оценках ×2 и ×0,5
    if c in fl[2]:   # дублированный катод: два катода, второй включается при обрыве первого (холодный резерв с безотказным переключением)
        lf = lam_eff(fl)
        Pf = lambda t: math.exp(-lf * t) * (1 + lf * t)
        out['P1y_dual'] = P(L - lf, H_YEAR) * Pf(H_YEAR)
        # Perfect changeover, identical exponential lifetimes and a dormant spare.
        # Integral of exp(-L*t)*(1+lf*t) from zero to infinity.
        out['T0h_dual'] = 1 / L + lf / L**2
    shares = sorted(((lam_eff(e) / L, e[1]) for e in E if c in e[2]), reverse=True)
    out['top'] = [(n, s) for s, n in shares[:6]]
    out['mfrShare'] = sum(lam_eff(e) for e in E if c in e[2] and e[6] == 'mfr') / L
    REL['cfg'][c] = out

# Изменение времени включения затрагивает только периодически работающие блоки.
# Наработка общего тракта и число открываний крышки учитываются отдельно.
D_COMMON = sum(lam_eff(e) for e in E if 'D' in e[2] and e[2]!='D')
D_ADD = sum(lam_eff(e) for e in D_EXTRA)
def d_exposure(hours, samples):
    if not (0<=hours<=H_YEAR and samples>=0):
        raise ValueError('Недопустимая экспозиция')
    lam=sum(e[3]*(1 if e[4]==1 else hours/H_YEAR) for e in E if 'D' in e[2] and e[0]!='cover')
    lam+=cyc(samples/H_YEAR,D_SEAL)
    return {'workHours':hours,'samples':samples,'L':lam,'P1y':P(lam,H_YEAR),'T0months':1/(730*lam)}
rd=REL['cfg']['D']
rd.update({'inletOnly':{str(f):P(D_COMMON+D_ADD*f,H_YEAR) for f in [.5,1,2]},
  'byLoad':{str(n):d_exposure(n*D_TIME,n) for n in [480,600,720]},
  'common':D_COMMON,'inlet':D_ADD,'inletShare':D_ADD/rd['L'],
  'sealCyclesB10':D_SEAL,'billedOnly':d_exposure(D_SAMPLES*D_TIME,D_SAMPLES),
  'monthly':[{'month':i,'P':P(rd['L'],730*i),'low':P(Lsys('D',2),730*i),'high':P(Lsys('D',.5),730*i),
              'dual':P(rd['L'],730*i)*(1+lf*730*i)} for i in range(25)]})
assert abs(rd['L']-D_COMMON-D_ADD)<1e-16
assert abs(rd['L']-d_exposure(H_WORK,D_SAMPLES)['L'])<1e-16
assert abs(rd['P1y_dual']-rd['monthly'][12]['dual'])<1e-10
# --- Р1. Временная зависимость для A–D. Разброс оценочных λ для D.
fig, (left,right)=plt.subplots(1,2,figsize=(W,W*.47),sharey=True)
t=np.linspace(0,24,241)
for ax in (left,right):
    ax.axvline(12,color='#888888',ls=':',lw=.9)
    ax.set(xlim=(0,24),ylim=(0,1.02),xticks=[0,6,12,18,24],xlabel='Время, мес.')
    comma(ax)
left.set_ylabel('Вероятность $P(t)$')
left.set_title('а) Конфигурации A, B и C',loc='left')
right.set_title('б) Ввод D',loc='left')
for c,col,ls,marker in zip('ABC',(C1,C2,C3),('-','--',':'),('o','s','^')):
    lam=REL['cfg'][c]['L']
    left.plot(t,np.exp(-lam*t*730),color=col,ls=ls,lw=1.45,marker=marker,
              mfc='white',ms=4,markevery=(10+15*'ABC'.index(c),60),label='Ввод '+c)
right.fill_between(t,np.exp(-Lsys('D',2)*730*t),np.exp(-Lsys('D',.5)*730*t),
                   color='#d9dde1',lw=0,label='D, разброс оценок')
dcurve=np.exp(-rd['L']*730*t)
right.plot(t,dcurve,color=INK,label='D, один катод')
right.plot(t,dcurve*(1+lf*730*t),color=C3,ls='--',label='D, два катода')
for key,col,dy in [('P1y',INK,-11),('P1y_dual',C3,7)]:
    v=rd[key]; right.plot(12,v,'o',ms=4,color=col)
    right.annotate(cm(v,3),(12,v),xytext=(5,dy),textcoords='offset points',color=INK,fontsize=9.4,
                   bbox=dict(facecolor='white',edgecolor='none',pad=.5,alpha=.92))
left.legend();right.legend()
save(fig,'r1_reliability.png')

# --- Р2. Единый масштаб долей. Тире ставится только для отсутствующего блока.
items=[('fil','Катод EI'),('emi','Эмиттер ESI'),('mvp','Насос MVP 015-2'),
       ('pkr','Вакуумметр PKR 251'),('nx','Насос nXDS6i'),('sem','Умножитель'),
       ('gen','ВЧ/DC-генератор'),('tmp','ТМН анализатора'),('optics','Оптический канал'),
       ('laser','Лазер с питанием'),('cover','Уплотнение крышки'),
       ('cool','Охлаждение лазера'),('ctrl','Управление вводом D')]
by_id={e[0]:e for e in E}
labels=[title+(' *' if by_id[k][6]=='est' else '') for k,title in items]+['Остальные блоки']
rows=len(labels)
fig,ax=plt.subplots(figsize=(W,W*.84))
ax.axis('off')
ax.set(xlim=(-1.72,4.04),ylim=(rows+.91,-1.13))
ax.text(-1.72,-.8,'Блок',weight='bold',va='center')
for i,title in enumerate(labels):
    if i%2==0:ax.axhspan(i-.48,i+.48,facecolor='#f2f3f4',zorder=-2)
    ax.text(-1.72,i,title,va='center',fontsize=9.5)
for i in [-.48,rows-1.5,rows-.49]:
    ax.axhline(i,c='#777e86',lw=.65)
for j,c in enumerate(CFG):
    ax.text(j+.5,-.8,c+', %',weight='bold',ha='center',va='center')
    ax.vlines(j,-.48,rows-.49,color='#aab1b6',lw=.5)
    values=[100*lam_eff(by_id[k])/REL['cfg'][c]['L'] if c in by_id[k][2] else 0 for k,_ in items]
    values.append(100-sum(values))
    assert min(values)>=0 and max(values)<=40
    for i,v in enumerate(values):
        if v:
            ax.barh(i,.58*v/40,.45,left=j+.045,color=C1 if i<len(items) else '#666d72')
        ax.text(j+.94,i,cm(v,1) if v else '—',ha='right',va='center',fontsize=9.5)
ax.text(-1.72,rows+.03,'* Интенсивность отказов задана проектной оценкой. Тире означает отсутствие блока.',fontsize=9.2,va='center')
ax.text(-1.72,rows+.68,'Длина полосы соответствует доле блока в суммарной интенсивности отказов.',fontsize=9.2,va='center')
save(fig,'r2_contrib.png')

# --- Р3. Катод: экспоненциальная модель, модель Вейбулла (износ) и плановая замена
beta, B10f = 2.0, 1000.0
eta = B10f / (-math.log(0.9)) ** (1 / beta)
tau = 800.0                                         # плановая замена катода через 800 ч наработки
th = np.linspace(0, 3000, 3001)
Pexp = np.exp(-b10(B10f) * th); PW = np.exp(-(th / eta) ** beta)
k = np.floor(th / tau); PWr = np.exp(-(tau / eta) ** beta) ** k * np.exp(-((th - k * tau) / eta) ** beta)
Pdual = Pexp * (1 + b10(B10f) * th)
fig, ax = plt.subplots(figsize=(W, W * .48))
ax.plot(th, Pexp, color=C1, label='экспоненциальный закон, $\\lambda$ = 1,05·10$^{-4}$ 1/ч')
ax.plot(th, PW, color=C2,ls='-.', label='Вейбулл, параметр формы 2, тот же ресурс B10')
ax.plot(th, PWr, color=C2, ls='--', lw=1.2, label='закон Вейбулла, плановая замена через 800 ч')
ax.plot(th, Pdual, color=C3,ls=':',lw=2, label='два катода, экспоненциальный закон')
ax.set_xlabel('Наработка катода, ч'); ax.set_ylabel('$P(t)$'); ax.set_xlim(0, 3000); ax.set_ylim(0, 1.02); ax.legend(fontsize=8, loc='lower left'); comma(ax)
save(fig, 'r3_cathode.png')
REL['cathode'] = {'beta': beta, 'eta': eta, 'tau': tau, 'P_tau_W': math.exp(-(tau / eta) ** beta), 'P2000': {'exp': float(np.exp(-b10(B10f) * 2000)), 'weib': float(np.exp(-(2000 / eta) ** beta)),
                  'weibRepl': float(PWr[2000]), 'dual': float(Pdual[2000])}}

# =====================================================================================================================
# 2. ТЕХНИКО-ЭКОНОМИЧЕСКАЯ ОЦЕНКА
# =====================================================================================================================
FX = {'USD': 80.5573, 'EUR': 89.6603, 'CHF': 97.2092}          # ЦБ РФ, 02.11.2026
IMP = 1.25                                                     # доставка, таможенное оформление, наценка поставщика — оценка
R_YEAR = 0.14 + 0.06                                           # ключевая ставка 14 % (23.10.2026) + премия за риск 6 %
rm = (1 + R_YEAR) ** (1 / 12) - 1
def usd(v): return v * FX['USD'] * IMP
# Капитальные вложения, руб. (src: 'mfr' — цена поставщика, 'est' — оценка)
CAP = {
 'an': [('ТМН HiPace 80 с TC 110', usd(7250), 'mfr'), ('Форвакуумный насос MVP 015-2', usd(2950), 'mfr'), ('Вакуумметр PKR 251', usd(2500), 'est'),
        ('Источник LRS-100-24, реле PNOZ X2.8P, терморегулятор, кабели', usd(40) + usd(300) + 60000, 'est'),
        ('Собственные узлы QX анализатора: камеры, стержни с золотым покрытием, источник EI, ВЭУ, генератор, рама', 1500000, 'est')],
 'A':  [('Горячий клапан Swagelok DH', usd(1800), 'est'), ('Пилотный клапан SMC VT307', usd(100), 'est'), ('Натекатель SS-4BMG', usd(700), 'est'),
        ('Редуктор GCE CSLHESJ', usd(1500), 'est'), ('Баллон гелия 6.0, 40 л', 33858 / 1.22, 'mfr'), ('Собственные узлы QX ввода A', 250000, 'est')],
 'B':  [('Затворы VAT 01032, 2 шт.', 2 * usd(4500), 'est'), ('Угловой клапан VAT 26428', usd(1200), 'est'), ('Магнитный ввод Ferrovac MD40HT', 3900 * FX['CHF'] * IMP, 'mfr'),
        ('Ручной клапан SS-4H-VCR', usd(500), 'est'), ('ТМН HiPace 80 модуля', usd(7250), 'mfr'), ('Спиральный насос nXDS6i', usd(9603), 'mfr'),
        ('Собственные узлы QX модуля B', 350000, 'est')],
 'C':  [('Источник ВН Spellman MPS5P10/24', usd(1600), 'est'), ('Натекатель SS-4BMG (N₂)', usd(700), 'est'), ('Редуктор GCE CSLHESJ (N₂)', usd(1500), 'est'),
        ('ТМН HiPace 80 модуля', usd(7250), 'mfr'), ('Спиральный насос nXDS6i', usd(9603), 'mfr'), ('Собственные узлы QX модуля C', 450000, 'est')],
 'D':  [('Внешний лазер с питанием и охлаждением',D_LASER,'est'),
        ('Оптика, окно и оправа',D_OPT,'est'),
        ('Ячейка, крышка и держатель мишени',D_CELL,'est'),
        ('Защитный кожух и управление вводом',D_CTRL,'est')],
 'SL': [('Шлюз подложек: затвор VAT 01032 и магнитный ввод MD40HT', usd(4500) + 3900 * FX['CHF'] * IMP, 'est'), ('Пикоамперметр', usd(3500), 'est'),
        ('Держатель подложек с тормозящей линзой (QX)', 300000, 'est')],
}
capsum = {k: sum(v[1] for v in vv) for k, vv in CAP.items()}
WAGE = 90000 * 1.30 * 12                                  # оператор: 90 тыс. руб./мес. + страховые взносы 30 % — оценка
TARIFF = 9.0                                              # руб./кВт·ч, без НДС — оценка
# Объем и цена услуг (без НДС) — опоры: ГХ-МС 1860 руб./ч (ИНХС РАН, 2026), прямой ESI-МС 3000 руб. (Сколтех, 2026)
SVC = {'A': {'n': 1200, 'price': 1500, 'h': .25}, 'B': {'n': 800, 'price': 2500, 'h': .5}, 'C': {'n': 1000, 'price': 2500, 'h': .33}}
SVC['D']={'n':D_SAMPLES,'price':D_PRICE,'h':D_TIME}
PREP = {'A': {'cost': 130, 'add': 400}, 'B': {'cost': 100, 'add': 300}, 'C': {'cost': 320, 'add': 800}}   # себестоимость подготовки пробы и надбавка к цене, руб.
SL = {'n': 60, 'price': 25000, 'sub': 2000, 'h': 4}       # нанесение частиц: образцов в год, цена, подложка, ч на образец — оценка
# Расходные материалы на пробу, руб. (оценка): A — лайнеры, септы, виалы; B — очистка платиновых кювет; C — растворители,
# шприцы, фильтры и вывоз отходов. Безотходная схема: возврат платины (B), регенерация растворителей и меньше вывоза (C).
# Они пропорциональны числу проб, а не доле времени модуля: в комплекте A, B, C те же пробы требуют тех же материалов.
VAR = {'A': 17.0, 'B': 19.0, 'C': 60.0}; VAR_GREEN = {'A': 0.0, 'B': 12.5, 'C': 30.0}
def annual(mods, prep=False, green=False, sl=False, terms=None):
    """Годовые выручка, текущие затраты и загрузка при проектном объеме. Модули сменные: установлен один, его доля
    календарного года пропорциональна его приборному времени; насосы модуля работают, пока он установлен."""
    if 'D' in mods and (prep or green or sl):
        raise ValueError('Для D не заданы подготовка, возврат или нанесение')
    n_d,price_d,laser=terms if terms else (SVC['D']['n'],SVC['D']['price'],D_LASER)
    services={**SVC,'D':{'n':n_d,'price':price_d,'h':D_TIME}}
    hours = {m: services[m]['n'] * services[m]['h'] for m in mods}; hsum = sum(hours.values())
    share = {m: hours[m] / hsum for m in mods}
    kwh = (0.030 + 0.120 + 0.030) * H_YEAR + (0.040 + 0.030) * H_WORK            # ТМН, MVP, блок круглосуточно; нагрев и генератор — в рабочее время
    for m in mods:
        if m in 'BC': kwh += (0.030 + 0.260) * H_YEAR * share[m]                 # ТМН и nXDS модуля, пока он установлен
    c = usd(300) + usd(150) / 4 + 20 * usd(8) + usd(2000) * H_WORK / 5000          # мембраны MVP, резервуар ТМН, прокладки CF, ВЭУ (ресурс 5000 ч)
    ei = H_WORK * sum(share[m] for m in mods if m in 'ABD')                         # катод EI работает с A, B или D
    c += usd(150) * ei / (1000 * (1.5 if prep else 1))                             # катоды (ресурс 1000 ч; с подготовкой проб ×1,5)
    if 'A' in mods: c += 33858 / 1.22 * share['A'] * (0.5 if green else 1)            # гелий 6.0 (расход — пока ввод A установлен)
    for m in mods:
        if m in 'BC': c += (usd(900) + usd(150) / 4) * share[m]                      # ремкомплект nXDS, резервуар ТМН модуля
    if 'B' in mods: c += usd(400) * share['B']                                       # уплотнения затворов
    if 'C' in mods: c += (usd(100) * H_WORK / (1000 * (2 if prep else 1)) + 12 * 1500) * share['C']   # эмиттеры (по времени распыления), N₂
    for m in mods:
        if m=='D':
            # У D нет печи. Сервисная смета включает обслуживание лазера и охлаждения.
            kwh += D_POWER*hours[m] - .040*H_WORK*share[m]
            c += D_SERVICE*laser+n_d*(D_CONSUMABLES+D_WINDOW/D_INTERVAL)
        else:
            c += SVC[m]['n'] * (VAR[m] - (VAR_GREEN[m] if green else 0))
    if green: c += 15000 - 5000                                                    # угольный фильтр выхлопа насосов; сдача лома металлов (W, Cu, Au, Pt)
    if prep: c += sum(SVC[m]['n'] * PREP[m]['cost'] for m in mods)
    if sl: c += SL['n'] * SL['sub']
    fte = 0.5 + 0.125 * (len(mods) - 1) + (0.25 if sl else 0)
    rev = sum(services[m]['n'] * (services[m]['price'] + (PREP[m]['add'] if prep else 0)) for m in mods) + (SL['n'] * SL['price'] if sl else 0)
    return {'rev': rev, 'cons': c, 'kwh': kwh, 'energy': kwh * TARIFF, 'labor': WAGE * fte, 'fte': fte, 'hours': hsum + (SL['n'] * SL['h'] if sl else 0), 'share': share}
def irr_annual(cf):
    """Годовая ВНД по месячным потокам cf[0..n]: месячная ставка r, при которой Σ cf_i/(1+r)^i = 0; годовая — (1+r)^12 − 1.
    None — если знак ЧДД не меняется на интервале месячных ставок −5…+30 % (нет корня)."""
    f = lambda r: sum(v / (1 + r) ** i for i, v in enumerate(cf))
    lo, hi = -0.05, 0.30
    if f(lo) * f(hi) > 0: return None
    for _ in range(200):
        mid = (lo + hi) / 2
        if f(lo) * f(mid) <= 0: hi = mid
        else: lo = mid
    return (1 + (lo + hi) / 2) ** 12 - 1
TAX = 0.25                                                 # налог на прибыль организаций с 2025 г. (ст. 284 НК РФ)
def scenario(mods, prep=False, green=False, sl=False, months=60, vol=1.0, price=1.0, tax=0.0, wc_months=0.0, infl_price=0.0, infl_cost=0.0):
    """Денежный поток варианта. vol, price — масштаб объема услуг и цены; tax — ставка налога на прибыль (амортизация
    линейная за months, убытки переносятся); wc_months — оборотный капитал в месяцах текущих затрат (вкладывается в
    начале, возвращается в последнем месяце); infl_price, infl_cost — годовой рост цен услуг и затрат."""
    global SVC
    svc0 = json.loads(json.dumps(SVC))
    for m in SVC: SVC[m]['n'] *= vol; SVC[m]['price'] *= price
    try:
        cap = capsum['an'] + sum(capsum[m] for m in mods) + (capsum['SL'] if sl else 0) + (150000 if green and 'C' in mods else 0)   # дистиллятор растворителей
        y = annual(mods, prep, green, sl); fte = y['fte']; rev_y = y['rev']; opx_y = y['cons'] + y['energy'] + y['labor']; hours = y['hours']
    finally:
        SVC = svc0
    ramp = lambda mo: .6 if mo < 12 else .85 if mo < 24 else 1.0
    wc = wc_months * opx_y / 12
    cf = [-cap - wc]; ncf = [-cap - wc]; loss = 0.0; taxes = 0.0
    for mo in range(months):
        gp, gc = (1 + infl_price) ** (mo / 12), (1 + infl_cost) ** (mo / 12)
        r = rev_y / 12 * ramp(mo) * gp; var = (opx_y - WAGE * fte) / 12 * (0.5 + 0.5 * ramp(mo)) * gc; fix = WAGE * fte / 12 * gc
        v = r - var - fix
        if tax:
            base_ = v - cap / months + loss                     # налоговая база месяца с переносом убытка
            if base_ > 0: t_ = tax * base_; loss = 0.0
            else: t_ = 0.0; loss = base_
            v -= t_; taxes += t_
        if mo == months - 1: v += wc
        cf.append(v); ncf.append(v / (1 + rm) ** (mo + 1))
    ccf, cncf = np.cumsum(cf), np.cumsum(ncf)
    def first_pos(a):
        i = np.argmax(a >= 0); return int(i) if a[i] >= 0 else None
    return {'mods': mods, 'prep': prep, 'green': green, 'sl': sl, 'cap': cap, 'rev_y': rev_y, 'opx_y': opx_y, 'fte': fte, 'hours': hours,
            'npv': float(cncf[-1]), 'pi': float(1 + cncf[-1] / (cap + wc)), 'pp': first_pos(ccf), 'dpp': first_pos(cncf), 'irr': irr_annual(cf), 'wc': wc, 'taxes': taxes,
            'cum': cncf.tolist(), 'cumSimple': ccf.tolist()}
SC = {}
for m in ('A', 'B', 'C', 'D', 'ABCD'): SC[m] = scenario(m)
SC['ABC'] = scenario('ABC')
for m in ('A', 'B', 'C', 'ABC'):
    SC[m + '+prep'] = scenario(m, prep=True)
    SC[m + '+green'] = scenario(m, green=True)
SC['ABC+prep+green'] = scenario('ABC', prep=True, green=True)
SC['ABC+prep+green+SL'] = scenario('ABC', prep=True, green=True, sl=True)

# Выручку D не приписываем всему стенду. Маржинальный результат расширения
# равен разности двух синхронных графиков с одним и тем же анализатором.
def d_values(cash):
    def first(arr):return next((i for i,x in enumerate(arr) if x>=0),None)
    sums=np.cumsum(cash).tolist()
    discounted=[v/(1+rm)**i for i,v in enumerate(cash)]
    pv=np.cumsum(discounted).tolist()
    return {'cap':-cash[0], 'cf':cash, 'dcf':discounted, 'cumSimple':sums, 'cum':pv, 'npv':pv[-1],
            'pp':first(sums),'dpp':first(pv),'irr':irr_annual(cash),'pi':1-pv[-1]/cash[0]}

def d_case(n=D_SAMPLES,price=D_PRICE,laser=D_LASER):
    if n<=0 or price<=0 or laser<0 or n*D_TIME+SC['ABC']['hours']>H_WORK:
        raise ValueError('Сценарий выходит за пределы годового фонда или задана неверная цена')
    def stream(mods):
        y=annual(mods, terms=(n,price,laser))
        cap=capsum['an']+sum(capsum[m] for m in mods)+(laser-D_LASER if 'D' in mods else 0)
        cash=[-cap]
        for month in range(60):
            load=.60 if month<12 else .85 if month<24 else 1.
            cash.append((y['rev']*load-y['labor']-(y['cons']+y['energy'])*(.5+.5*load))/12)
        return y,cash
    solo,sc=stream('D')
    all4,ac=stream('ABCD')
    abc,basecf=stream('ABC')
    marginal=[a-b for a,b in zip(ac,basecf)]
    return {'samples':n,'price':price,'laser':laser,'standalone':d_values(sc),'total':d_values(ac),
            'increment':d_values(marginal),'annual':{'standalone':solo,'total':all4,'prior':abc}}

def threshold(key,axis):
    # Для объёма проверяем наименьшее целое число целиком оплаченных проб.
    hi=int((H_WORK-SC['ABC']['hours'])//D_TIME) if axis=='n' else 50000
    value=lambda v:d_case(**{axis:v})[key]['npv']
    lo=1
    if value(hi)<0: return None
    while lo<hi:
        v=(lo+hi)//2
        if value(v)<0: lo=v+1
        else: hi=v
    assert value(lo)>=0 and (lo==1 or value(lo-1)<0)
    return lo

cases={'down':d_case(480,4800,3500000),'base':d_case(),'up':d_case(720,7200,1500000)}
d_base=cases['base']
for k,qx in [('standalone','D'),('total','ABCD')]:
    for field in ('cap','npv','irr','pp','dpp','pi'):
        assert abs((SC[qx][field] or 0)-(d_base[k][field] or 0))<1e-7
for v in cases.values():
    assert abs(v['increment']['npv']+SC['ABC']['npv']-v['total']['npv'])<1e-6
    assert abs(v['increment']['cap']-D_GROUP-v['laser'])<.01
    assert v['annual']['total']['hours']<=H_WORK
need={key:{name:threshold(key,name) for name in ('n','price')} for key in ['standalone','increment']}
one_way={}
for name,span in [('n',(480,720)),('price',(4800,7200)),('laser',(1500000,3500000))]:
    one_way[name]=[{'value':value,**{k:res[k]['npv'] for k in ('standalone','increment')}}
                   for value in span for res in [d_case(**{name:value})]]
DCASE={'basis':{'hours':D_TIME,'powerKW':D_POWER,'serviceRate':D_SERVICE,'perSample':D_CONSUMABLES,
    'windowPrice':D_WINDOW,'windowEvery':D_INTERVAL,'limit':H_WORK,'baseHoursABC':SC['ABC']['hours'],
    'annualRate':R_YEAR,'monthlyRate':rm,'horizon':60,'ramp':[.6,.85,1,1,1]},
    'cases':cases,'threshold':need, 'sensitivity':one_way}
print('D thresholds',need)
for key,case in cases.items():
    print(key, {k:(round(case[k]['npv']),case[k]['pp'],case[k]['dpp']) for k in ('standalone','increment','total')})

# --- Э1. Собственный прибор с одним вводом и комплекты со сменными вводами
mo=np.arange(61)/12
fig,ax=plt.subplots(figsize=(W,W*.54))
for i,(k,col,ls,marker) in enumerate(zip(('A','B','C','D','ABC','ABCD'),
        (C1,C2,C3,INK,C4,C1),('-','--','-.','-',':','--'),('o','s','^','D','v','s'))):
    ax.plot(mo,np.array(SC[k]['cum'])/1e6,color=col,ls=ls,marker=marker,mfc='white',ms=4,
            lw=1.45,markevery=(2+i,9),label=('Ввод '+k if len(k)==1 else 'Комплект '+' + '.join(k)))
ax.axhline(0,color=INK,lw=.7)
ax.set(xlabel='Время от начала проекта, годы',ylabel='Накопленный ЧДД, млн руб.',xlim=(0,5),ylim=(-14,10.4))
ax.legend();comma(ax);save(fig,'e1_npv_modules.png')

# --- Э5. Помесячная динамика D и вклад D в исходный комплект
fig,axs=plt.subplots(2,1,figsize=(W,W*.89))
months=np.arange(61)
for ax,key,title in zip(axs,('standalone','increment'),
    ('а) Покупка анализатора с вводом D','б) Добавление ввода D к комплекту A + B + C')):
    a,b,c=(np.array(cases[k][key]['cum'])/1e6 for k in ('down','base','up'))
    simple=np.array(d_base[key]['cumSimple'])/1e6
    ax.set_title(title,loc='left')
    ax.set_axisbelow(True)
    ax.fill_between(months,a,c,color='#e2e5e7',lw=0,label='Диапазон ЧДД по сценариям')
    for arr in (a,c):
        ax.plot(months,arr,color='#787f85',lw=.9,ls=':')
    ax.axhline(0,color=MUTED,lw=.8)
    ax.plot(months,simple,color=C3,ls='--',lw=1.35,label='Без дисконтирования, базовый вариант')
    ax.plot(months,b,color=INK,lw=1.5,label='ЧДД, базовый вариант')
    for series,field,col,off in ((simple,'pp',C3,12),(b,'dpp',INK,-17)):
        n=d_base[key][field]
        ax.plot(n,series[n],marker='o',ms=4,color=col)
        ax.annotate(str(n)+' мес.',(n,series[n]),xytext=(-4 if key=='standalone' or field=='pp' else 6,off),textcoords='offset points',
            ha='right' if key=='standalone' or field=='pp' else 'left',fontsize=9.4,
            bbox=dict(facecolor='white',edgecolor='none',pad=.7,alpha=.95))
    ax.set(xlim=(0,60),xticks=np.arange(0,61,6),ylabel='Итог, млн руб.')
    comma(ax)
axs[1].set_xlabel('Время от начала проекта, мес.')
axs[0].legend()
save(fig,'e5_d.png')

# --- Э2. Комплект A+B+C: подготовка проб, безотходная схема, нанесение частиц
fig, ax = plt.subplots(figsize=(W, W * .55))
for k, col, ls, lab in (('ABC', C4, '-', 'базовый вариант'), ('ABC+prep', C1, '-', 'с предварительной подготовкой проб'), ('ABC+green', C3, '--', 'возврат растворителя'),
                        ('ABC+prep+green', C2, '-', 'подготовка проб и возврат растворителя'), ('ABC+prep+green+SL', INK, '-', 'то же + нанесение массово отобранных частиц')):
    j=len(ax.lines)
    ax.plot(mo,np.array(SC[k]['cum'])/1e6,color=col,ls=ls,label=lab,
            marker='os^Dv'[j],mfc='white',ms=4.4,markevery=(1+j*2,11),lw=1.3,zorder=10-j)
ax.axhline(0, color=INK, lw=.7)
ax.set_xlabel('Время от начала проекта, годы'); ax.set_ylabel('Накопленный ЧДД, млн руб.'); ax.set_xlim(0, 5); ax.legend(fontsize=8, loc='upper left'); comma(ax)
save(fig, 'e2_npv_scenarios.png')
# --- Э3. Чувствительность ЧДД комплекта A+B+C (базовый вариант) к исходным данным ±20 %
base = SC['ABC']['npv']
def npv_with(**kw):
    global SVC, WAGE, IMP, R_YEAR, rm, CAP, capsum
    save_ = (json.loads(json.dumps(SVC)), WAGE, IMP, R_YEAR, json.loads(json.dumps(CAP)))
    for k, v in kw.items():
        if k == 'demand':
            for m in SVC: SVC[m]['n'] *= v
        elif k == 'price':
            for m in SVC: SVC[m]['price'] *= v
        elif k == 'wage': WAGE *= v
        elif k == 'rate': R_YEAR = R_YEAR * v
        elif k == 'own':
            CAP = {kk: [(n, s * (v if 'Собственные' in n else 1), sr) for n, s, sr in vv] for kk, vv in CAP.items()}
        elif k == 'imp':
            CAP = {kk: [(n, s * (v if sr == 'mfr' or sr == 'est' and 'Собственные' not in n else 1), sr) for n, s, sr in vv] for kk, vv in CAP.items()}
    rm = (1 + R_YEAR) ** (1 / 12) - 1; capsum = {k2: sum(x[1] for x in vv) for k2, vv in CAP.items()}
    r = scenario('ABC')['npv']
    SVC, WAGE, IMP, R_YEAR, CAP = save_; rm = (1 + R_YEAR) ** (1 / 12) - 1; capsum = {k2: sum(x[1] for x in vv) for k2, vv in CAP.items()}
    return r
SENS = []
for key, lab in (('demand', 'объем услуг'), ('price', 'цена услуги'), ('wage', 'оплата труда'), ('own', 'стоимость собственных узлов QX'), ('imp', 'стоимость покупных узлов'), ('rate', 'ставка дисконтирования')):
    SENS.append((lab, npv_with(**{key: .8}), npv_with(**{key: 1.2})))
SENS.sort(key=lambda s: abs(s[2] - s[1]))
fig, ax = plt.subplots(figsize=(W, W * .42))
for i, (lab, lo, hi) in enumerate(SENS):
    ax.barh(i, (lo - base) / 1e6, color='#9da8ae',edgecolor='#344550',lw=.6,hatch='////',height=.55); ax.barh(i, (hi - base) / 1e6, color=C1, height=.55)
ax.set_yticks(range(len(SENS))); ax.set_yticklabels([s[0] for s in SENS]); ax.axvline(0, color=INK, lw=.7); ax.grid(axis='y', visible=False); ax.set_axisbelow(True)
ax.set_xlabel('Изменение ЧДД за 5 лет, млн руб. (базовый ЧДД %s млн руб.)' % cm(base / 1e6, 2))
from matplotlib.patches import Patch
ax.legend(handles=[Patch(facecolor='#9da8ae',edgecolor='#344550',lw=.6,hatch='////',label='параметр −20 %'), Patch(color=C1, label='параметр +20 %')], fontsize=8, loc='lower right'); comma(ax)
save(fig, 'e3_sensitivity.png')

# --- УСТОЙЧИВОСТЬ ОЦЕНКИ К ДОПУЩЕНИЯМ (комплект A, B, C, базовый вариант услуг)
ROB_DEF = [
 ('base',   'Базовый: до налогообложения, постоянные цены', {}),
 ('tax',    'Налог на прибыль 25 %, амортизация за 5 лет', {'tax': TAX}),
 ('wc',     'Оборотный капитал: запас на 2 месяца текущих затрат', {'wc_months': 2}),
 ('infl',   'Рост цен услуг 4 % и затрат 7 % в год', {'infl_price': .04, 'infl_cost': .07}),
 ('lo',     'Спрос 80 % проектного', {'vol': .8}),
 ('hi',     'Спрос 120 % проектного', {'vol': 1.2}),
 ('stress', 'Спрос 80 %, налог, оборотный капитал, рост затрат 7 % при постоянных ценах', {'vol': .8, 'tax': TAX, 'wc_months': 2, 'infl_cost': .07}),
]
ROBUST = []
for key, lab, kw in ROB_DEF:
    r = scenario('ABC', **kw); ROBUST.append({'id': key, 'label': lab, 'npv': r['npv'], 'pi': r['pi'], 'irr': r['irr'], 'pp': r['pp'], 'dpp': r['dpp'], 'taxes': r['taxes'], 'wc': r['wc']})
def breakeven(par, lo, hi, **kw):
    """Масштаб объема (par='vol') или цены (par='price'), при котором ЧДД комплекта A, B, C равен нулю (деление пополам)."""
    f = lambda x: scenario('ABC', **dict(kw, **{par: x}))['npv']
    if f(lo) * f(hi) > 0: return None
    for _ in range(60):
        mid = (lo + hi) / 2
        if f(lo) * f(mid) <= 0: hi = mid
        else: lo = mid
    return (lo + hi) / 2
BREAK = {'vol': breakeven('vol', .3, 2.0), 'price': breakeven('price', .3, 2.0), 'volTax': breakeven('vol', .3, 2.0, tax=TAX), 'volStress': breakeven('vol', .3, 3.0, tax=TAX, wc_months=2, infl_cost=.07)}
# --- Э4. Накопленный ЧДД комплекта A, B, C в сценариях проверки устойчивости
fig, ax = plt.subplots(figsize=(W, W * .74))
for (key, lab, kw), col, ls in zip(ROB_DEF, (C4, C1, C3, C2, MUTED, MUTED, INK), ('-', '-', '--', '-', '--', ':', '-')):
    ax.plot(mo, np.array(scenario('ABC', **kw)['cum']) / 1e6, color=col, ls=ls, marker='os^DvP<'[len(ax.lines)], markevery=(len(ax.lines)+2,10), mfc='white', ms=4, lw=1.35, label={'base':'Базовый сценарий', 'tax':'Налог 25 %', 'wc':'Запас оборотных средств', 'infl':'Цены +4 %, затраты +7 % в год', 'lo':'Спрос 80 %', 'hi':'Спрос 120 %', 'stress':'Совместный стресс-сценарий'}[key])
ax.axhline(0, color=INK, lw=.7)
ax.set_xlabel('Время от начала проекта, годы'); ax.set_ylabel('Накопленный ЧДД, млн руб.'); ax.set_xlim(0, 5); ax.legend(fontsize=7.5, loc='upper center', bbox_to_anchor=(0.5, -0.17), ncol=2); comma(ax)

save(fig, 'e4_robust.png')

ECON = {'dScenarios': DCASE, 'fx': FX, 'imp': IMP, 'rate': R_YEAR, 'wage': WAGE, 'tariff': TARIFF, 'svc': SVC, 'prep': PREP, 'var': VAR, 'varGreen': VAR_GREEN, 'cap': {k: [(n, round(s), sr) for n, s, sr in vv] for k, vv in CAP.items()},
        'capsum': {k: round(v) for k, v in capsum.items()}, 'sl': SL, 'annual': {k: annual(*v) for k, v in {'A': ('A',), 'B': ('B',), 'C': ('C',), 'D': ('D',), 'ABCD':('ABCD',), 'ABC': ('ABC',), 'ABC+prep': ('ABC', True), 'ABC+green': ('ABC', False, True), 'ABC+all': ('ABC', True, True, True)}.items()},
        'sc': {k: {kk: vv for kk, vv in v.items() if kk not in ('cum', 'cumSimple')} for k, v in SC.items()}, 'sens': SENS, 'base': base, 'robust': ROBUST, 'breakeven': BREAK, 'tax': TAX}
json.dump({'rel': REL, 'econ': ECON}, open(os.path.join(ODIR, 'rel_econ.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for c in CFG:
    x = REL['cfg'][c]; print('REL', c, 'L=%.3e' % x['L'], 'T0=%.0f h (%.1f мес, диапазон %.0f…%.0f)' % (x['T0h'], x['T0months'], x['T0months_range'][0], x['T0months_range'][1]), 'P1y=%.3f' % x['P1y'], 'range', ['%.3f' % v for v in x['P1y_range']], 'dual=%s' % ('%.3f' % x['P1y_dual'] if 'P1y_dual' in x else '—'), 'mfr share %.0f%%' % (100 * x['mfrShare']))
print('CATHODE', REL['cathode'])
for k, v in SC.items():
    print('ECON %-20s cap=%6.2f M rev=%5.2f M opx=%5.2f M npv=%6.2f M pi=%.2f pp=%s dpp=%s irr=%s h=%d' % (k, v['cap'] / 1e6, v['rev_y'] / 1e6, v['opx_y'] / 1e6, v['npv'] / 1e6, v['pi'], v['pp'], v['dpp'], ('%.0f%%' % (100 * v['irr'])) if v['irr'] is not None else '—', v['hours']))
print('SENS', [(s[0], round(s[1] / 1e6, 2), round(s[2] / 1e6, 2)) for s in SENS])
for r in ROBUST: print('ROBUST %-8s npv=%6.2f M pi=%.2f irr=%s pp=%s dpp=%s taxes=%.2f M wc=%.2f M' % (r['id'], r['npv'] / 1e6, r['pi'], ('%.1f%%' % (100 * r['irr'])) if r['irr'] is not None else '—', r['pp'], r['dpp'], r['taxes'] / 1e6, r['wc'] / 1e6))
print('BREAKEVEN', {k: (round(v, 3) if v else None) for k, v in BREAK.items()})
