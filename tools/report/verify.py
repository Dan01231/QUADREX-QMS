"""Сверка расчётов QUADREX-QMS со справочными данными: графики (fig/*.png) и таблицы (verify.json)."""
import json, math, numpy as np
from scipy.special import mathieu_a, mathieu_b
from scipy.optimize import brentq, fsolve
from scipy.integrate import solve_ivp
from scipy.linalg import expm
from decimal import Decimal as Dm, getcontext
getcontext().prec = 50
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from plot_layout import save_plot
from matplotlib.ticker import LogLocator

import os
ODIR = os.environ.get('QX_REPORT_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'validation', 'current', 'report')
P = json.load(open(os.path.join(ODIR, 'prog.json'), encoding='utf-8')); MC = json.load(open(os.path.join(ODIR, 'mc_clausing.json'), encoding='utf-8'))
FIG = os.path.join(ODIR, 'fig') + os.sep; os.makedirs(FIG, exist_ok=True); OUT = {}
# --- оформление: одна гарнитура (Liberation Serif ~ Times New Roman), тонкие линии, сетка — волосяная, сплошная
C1, C2, C3, INK, MUTED, GRID = '#263d52', '#81513c', '#31675c', '#0b0b0b', '#2d3034', '#dedede'
plt.rcParams.update({'font.family': ['Times New Roman', 'Liberation Serif', 'DejaVu Serif'], 'mathtext.fontset': 'stix', 'font.size': 10, 'axes.titlesize': 10,
  'axes.labelsize': 10, 'legend.fontsize': 9.4, 'xtick.labelsize': 9.5, 'ytick.labelsize': 9.5, 'axes.edgecolor': MUTED,
  'axes.linewidth': .6, 'xtick.color': MUTED, 'ytick.color': MUTED, 'axes.labelcolor': INK, 'text.color': INK,
  'axes.grid': True, 'grid.color': GRID, 'grid.linewidth': .5, 'grid.linestyle': '-', 'lines.linewidth': 1.6,
  'legend.frameon': False, 'pdf.fonttype': 42, 'figure.dpi': 100, 'savefig.dpi': 300, 'axes.spines.top': False, 'axes.spines.right': False,
  'axes.formatter.use_locale': False})
W = 16/2.54
def comma(ax):            # десятичная запятая на осях (ГОСТ 8.417: десятичный знак — запятая)
    import matplotlib.ticker as mt
    for axis in (ax.xaxis, ax.yaxis):
        if isinstance(axis.get_major_formatter(), mt.ScalarFormatter):
            axis.set_major_formatter(mt.FuncFormatter(lambda v, p: ('%g' % v).replace('.', ',').replace('-', '−')))
def save(fig, name):
    save_plot(fig, os.path.join(FIG, name))

# ===== V1. Диаграмма устойчивости Матьё =====
a0 = lambda q: mathieu_a(0, q); b1 = lambda q: mathieu_b(1, q)
up = lambda q: min(b1(q), -a0(q))
q_ap = brentq(lambda q: b1(q) + a0(q), .6, .8); a_ap = b1(q_ap)
q_max = brentq(b1, .85, .95)
qq = np.linspace(1e-4, q_max, 600); ue = np.array([up(q) for q in qq])
ser = np.array(P['mathieu']['series']); num = np.array(P['mathieu']['numeric'])
d_ser = ser[:, 1] - np.array([max(0, up(q)) if q < q_max else 0 for q in ser[:, 0]])
d_num = num[:, 1] - np.array([max(0, up(q)) if q < q_max else 0 for q in num[:, 0]])
OUT['mathieu'] = {'apexExact': [q_ap, a_ap], 'apexProgram': P['mathieu']['apex'][::-1], 'qMaxExact': q_max, 'qMaxProgram': P['mathieu']['qMaxA0'],
  'maxAbsDevSeries': float(np.max(np.abs(d_ser))), 'qAtMaxDevSeries': float(ser[np.argmax(np.abs(d_ser)), 0]),
  'maxAbsDevNumeric': float(np.max(np.abs(d_num))), 'qAtMaxDevNumeric': float(num[np.argmax(np.abs(d_num)), 0]),
  'table': [[q, up(q), float(np.interp(q, ser[:, 0], ser[:, 1])), float(np.interp(q, num[:, 0], num[:, 1]))] for q in [.2, .4, .6, .7, .8, .9]]}
fig, (ax, bx) = plt.subplots(2, 1, figsize=(W, W*.95), gridspec_kw={'height_ratios': [2.3, 1]}, sharex=True)
ax.fill_between(qq, 0, ue, color='#efeeea', lw=0, label='Первая зона устойчивости')
ax.plot(qq, ue, color=INK, lw=1.0, label='Граница: $\\min(b_1(q), -a_0(q))$, SciPy')
ax.plot(ser[:, 0], ser[:, 1], color=C2, lw=1.4, label='Программа: ряды Мак-Лахлана (engine.js)')
ax.plot(num[:, 0], num[:, 1], 'o', ms=4.2, mfc=C1, mec='white', mew=.6, label='Программа: численный тест устойчивости (RK4)')
ax.plot([q_ap], [a_ap], marker='s', ms=6, mfc='none', mec=INK, mew=1, ls='none', label='Вершина: точное решение')
ax.plot([P['mathieu']['apex'][1]], [P['mathieu']['apex'][0]], marker='x', ms=7, color=C2, mew=1.4, ls='none', label='Вершина: константы программы')
ax.set_ylabel('$a$'); ax.set_ylim(0, .26); ax.set_xlim(0, 1.0); ax.legend(loc='upper left', fontsize=8.5)
ax.axvline(q_max, color=MUTED, ls=':', lw=.8, label=None)
bx.axhline(0, color=MUTED, lw=.6)
bx.plot(ser[:, 0], d_ser, color=C2, lw=1.4, label='Отклонение ряда')
bx.plot(num[:, 0], d_num, 'o', ms=3.6, mfc=C1, mec='white', mew=.5, label='Отклонение теста РК4')
bx.set_xlabel('$q$'); bx.set_ylabel('$\\Delta a$'); bx.legend(loc='lower left', ncol=2, fontsize=8.5)
comma(ax); comma(bx); save(fig, 'v1_mathieu.png')

# ===== V2. Рабочие напряжения U, V в вершине зоны =====
cfg = P['config']; r0 = cfg['r0mm']*1e-3; f = cfg['fHz']; e = 1.602176634e-19; u = 1.66053906892e-27
kv_pf, ku_pf = 7.2226e-8, 1.2122e-8
rows = []
for v in P['voltages']:
    m = v['m']; om = 2*math.pi*f
    Vx = .706*m*u*om**2*r0**2/(4*e); Ux = .23699*m*u*om**2*r0**2/(8*e)
    rows.append([m, v['V'], v['U'], kv_pf*m*r0**2*f**2, ku_pf*m*r0**2*f**2, Vx, Ux])
R = np.array(rows)
OUT['voltages'] = {'r0mm': cfg['r0mm'], 'fMHz': f/1e6, 'rows': rows, 'maxRelVsExact': float(np.max(np.abs(np.r_[R[:, 1]/R[:, 5], R[:, 2]/R[:, 6]] - 1))),
  'maxRelVsPfeiffer': float(np.max(np.abs(np.r_[R[:, 1]/R[:, 3], R[:, 2]/R[:, 4]] - 1)))}
fig, (ax, bx) = plt.subplots(1, 2, figsize=(W, W*.42))
mm = np.logspace(0, math.log10(600), 100)
ax.plot(mm, kv_pf*mm*r0**2*f**2, color=C2, label='$V$, Pfeiffer (6-9)'); ax.plot(mm, ku_pf*mm*r0**2*f**2, color=C2, lw=1.0, ls='--', label='$U$, Pfeiffer (6-8)')
ax.plot(R[:, 0], R[:, 1], 'o', ms=4, mfc=C1, mec='white', mew=.5, label='$V$, программа'); ax.plot(R[:, 0], R[:, 2], 's', ms=3.8, mfc=C1, mec='white', mew=.5, label='$U$, программа')
ax.set_xscale('log'); ax.set_yscale('log'); ax.set_xlabel('$m/z$, а. е. м.'); ax.set_ylabel('Напряжение, В'); ax.legend(fontsize=8)
bx.axhline(0, color=MUTED, lw=.6)
bx.plot(R[:, 0], (R[:, 1]/R[:, 3] - 1)*100, 'o', ms=4, mfc=C1, mec='white', mew=.5, label='$V$: программа / Pfeiffer − 1')
bx.plot(R[:, 0], (R[:, 2]/R[:, 4] - 1)*100, 's', ms=3.8, mfc=C2, mec='white', mew=.5, label='$U$: программа / Pfeiffer − 1')
bx.set_xscale('log'); bx.set_xlabel('$m/z$, а. е. м.'); bx.set_ylabel('Отклонение, %'); bx.set_ylim(-.03, .03); bx.legend(fontsize=8)
comma(bx); save(fig, 'v2_voltages.png')

# ===== V3. Осевая скорость иона: релятивистская формула программы против точного расчёта (mpmath, 50 знаков) =====
uMeV = Dm('931.49410372')
dev = []; tab = []
for r in P['ionSpeed']:
    g = 1 + Dm(repr(r['E']))/(Dm(repr(r['m']))*uMeV*10**6); be = (1 - 1/g**2).sqrt()
    bcl = (2*Dm(repr(r['E']))/(Dm(repr(r['m']))*uMeV*10**6)).sqrt()
    dev.append([r['m'], r['E'], float(abs(Dm(repr(r['beta']))/be - 1)), float(bcl/be - 1)])
    if r['E'] in (10, 1e6, 5e8): tab.append([r['m'], r['E'], r['beta'], float(be), float(abs(Dm(repr(r['beta']))/be - 1)), float(bcl/be - 1)])
OUT['ionSpeed'] = {'maxRel': max(d[2] for d in dev), 'table': tab}
fig, ax = plt.subplots(figsize=(W, W*.45))
EE = np.logspace(0, math.log10(5e8), 200)
for (mname, mval, col, mk) in [('H$^+$ (1,008)', 1.00782503223, C1, 'o'), ('N$_2^+$ (28)', 28, C2, 's'), ('Au$^+$ (197)', 196.96657, C3, 'D')]:
    g = 1 + EE/(mval*931.49410372e6); ax.plot(EE, np.sqrt((EE/(mval*931.49410372e6))*(g+1))/g, color=col, lw=1.2, label='точно, ' + mname)
    pts = [(r['E'], r['beta']) for r in P['ionSpeed'] if abs(r['m'] - mval) < 1e-9]
    ax.plot([p[0] for p in pts], [p[1] for p in pts], mk, ms=4.2, mfc=col, mec='white', mew=.6, ls='none', label='программа, ' + mname)
gH = np.sqrt(2*EE/(1.00782503223*931.49410372e6)); ax.plot(EE[EE > 1e6], gH[EE > 1e6], color=MUTED, lw=.9, label='классическая формула, H$^+$')
ax.set_xscale('log'); ax.set_yscale('log'); ax.set_xlabel('Кинетическая энергия иона $T$, эВ'); ax.set_ylabel('$\\beta = v/c$'); ax.legend(fontsize=7.6, ncol=2, loc='upper left')
save(fig, 'v3_ion_speed.png')

# ===== V4. Длина свободного пробега =====
pf = {'Воздух': 6.7e-3, 'N₂': 5.9e-3, 'He': 17.5e-3}     # l·p, м·Па при 273,15 К (Pfeiffer, табл. 1.5)
lp_prog_air = P['config']['lambdaP']*1e-2*133.322368     # см·Торр -> м·Па
Kn1 = P['knudsen'][0]; lp_prog_he = Kn1['Kn']*Kn1['dMm']*1e-3*Kn1['pMbar']*100
kB = 1.380649e-23
OUT['mfp'] = {'programAirLP_mPa': lp_prog_air, 'pfeiffer273': pf, 'programHeLP_mPa_293': lp_prog_he, 'pfeifferHe293': pf['He']*293.15/273.15,
  'ratioHe': lp_prog_he/(pf['He']*293.15/273.15), 'ratioAir273': lp_prog_air/pf['Воздух'], 'ratioN2_293': lp_prog_air/(pf['N₂']*293.15/273.15),
  'dHeFromPfeiffer_nm': math.sqrt(kB*273.15/(math.sqrt(2)*math.pi*pf['He']))*1e9}
fig, (ax, bx) = plt.subplots(1, 2, figsize=(W, W*.42))
pp = np.logspace(-6, 2, 50)
ax.plot(pp, lp_prog_air/pp, color=C1, label='программа: 5·10$^{-3}$ см·Торр')
ax.plot(pp[::6], pf['Воздух']/pp[::6], 'o', ms=4, mfc=C2, mec='white', mew=.5, ls='none', label='Pfeiffer: воздух, 0 °C')
ax.plot(pp[3::6], pf['N₂']/pp[3::6], 's', ms=3.8, mfc=C3, mec='white', mew=.5, ls='none', label='Pfeiffer: N$_2$, 0 °C')
ax.set_xscale('log'); ax.set_yscale('log'); ax.set_xlabel('Давление $p$, Па'); ax.set_ylabel('$\\bar l$, м'); ax.set_title('Воздух и азот (модель вакуума КМС)'); ax.legend(fontsize=8, loc='upper right')
bx.plot(pp, lp_prog_he/pp, color=C1, label='программа: $d$ = 0,26 нм, 20 °C')
bx.plot(pp[::6], pf['He']*293.15/273.15/pp[::6], 'o', ms=4, mfc=C2, mec='white', mew=.5, ls='none', label='Pfeiffer: He, приведено к 20 °C')
bx.set_xscale('log'); bx.set_yscale('log'); bx.set_xlabel('Давление $p$, Па'); bx.set_title('Гелий (критерий Кнудсена, режим A)'); bx.legend(fontsize=8)
save(fig, 'v4_mean_free_path.png')

# ===== V5. Проводимость короткой трубы: формула программы, Сантелер, Монте-Карло =====
ld = np.linspace(0, 5, 200)
dush = 1/(1 + 3*ld/4)
sant = lambda LR: 1/(1 + 3*LR/8*(1 + 1/(3*(1 + LR/7))))
mcx = np.array([m['Ld'] for m in MC]); mcy = np.array([m['P'] for m in MC]); mcs = np.array([m['sigma'] for m in MC])
M_He = 4.002602e-3; T = 293.15; Rg = 8.31446261815324
vbar = math.sqrt(8*Rg*T/(math.pi*M_He)); Cp_ref = vbar/4*1e-4*1e3   # л/(с·см²)
Cp_prog = 11.6*math.sqrt(28.97/4.002602)
d = 1.6128; A = math.pi*d*d/4; Ld0 = 21/16.128
mc0 = [m for m in MC if abs(m['Ld'] - 1.302) < 1e-6][0]
C_prog = P['conductance']['nominal']['conductanceHeLs']; C_mc = Cp_ref*A*mc0['P']; C_sant = Cp_ref*A*sant(2*Ld0)
S58 = 58.0
OUT['conductance'] = {'CprimeProg': Cp_prog, 'CprimeRef': Cp_ref, 'CprimeChiggiato': 31.1, 'LdNominal': Ld0, 'Pprog': 1/(1 + 3*Ld0/4), 'Psant': sant(2*Ld0), 'Pmc': mc0['P'], 'PmcSigma': mc0['sigma'],
  'Cprog': C_prog, 'Cmc': C_mc, 'Csant': C_sant, 'relC': C_prog/C_mc - 1,
  'Seff58prog': 1/(1/S58 + 1/(Cp_prog*A/(1 + 3*Ld0/4))), 'Seff58mc': 1/(1/S58 + 1/C_mc), 'Seff80prog': P['conductance']['nominal']['effectiveLs'], 'Seff80mc': 1/(1/80 + 1/C_mc),
  'mcTable': [[m['Ld'], m['LR'], m['P'], m['sigma'], sant(m['LR']), 1/(1 + 3*m['Ld']/4)] for m in MC]}
# Sampling uncertainty only: all dimensions, gas properties and pump speed are fixed.
mc_N = mc0['N']
assert mc0['transmitted'] == round(mc_N * mc0['P'])
if abs(mc0['sigma'] - math.sqrt(mc0['P'] * (1 - mc0['P']) / mc_N)) > 1e-12:
    raise ValueError('Inconsistent Monte Carlo standard error')
uC = Cp_ref * A * mc0['sigma']
uS = (S58 / (S58 + C_mc))**2 * uC
OUT['conductance']['uncertainty'] = {
    'trials': mc_N, 'k': 1.96, 'uP': mc0['sigma'], 'uC': uC, 'uS58': uS,
    'UP': 1.96 * mc0['sigma'], 'UC': 1.96 * uC, 'US58': 1.96 * uS,
    'relPressure58': OUT['conductance']['Seff58mc']/OUT['conductance']['Seff58prog'] - 1,
}
fig, (ax, bx) = plt.subplots(2, 1, figsize=(W, W*.8), sharex=True, gridspec_kw={'height_ratios': [2, 1]})
ax.plot(ld, dush, color=C1, label='Программа: $1/(1+3L/4d)$ (Душман)')
ax.plot(ld, [sant(2*x) for x in ld], color=C2,ls='--', label='Формула Сантелера (погрешность < 0,7 %)')
ax.errorbar(mcx, mcy, yerr=3*mcs, fmt='D', ms=4, mfc=C3, mec='white', mew=.5, ecolor=C3, elinewidth=.8, capsize=0)
ax.plot([], [], marker='D',ms=4,mfc=C3,mec='white',mew=.5,ls='none',label='Монте-Карло, N = ' + f'{mc_N:,}'.replace(',', ' ') + ' (±3σ)')
ax.axvline(Ld0, color=MUTED, lw=.6); ax.plot([], [], color=MUTED, lw=.6, label='Патрубок HiPace 80, $L/d$ = 1,302')
ax.set_ylabel('Вероятность прохождения $P$'); ax.legend(fontsize=8.5, loc='upper right')
bx.axhline(0, color=MUTED, lw=.6)
bx.plot(mcx, (1/(1 + 3*mcx/4)/mcy - 1)*100, 'o', ms=4, mfc=C1, mec='white', mew=.5, label='программа / Монте-Карло − 1')
bx.plot(mcx, ([sant(x) for x in 2*mcx]/mcy - 1)*100, 's', ms=3.8, mfc=C2, mec='white', mew=.5, label='Сантелер / Монте-Карло − 1')
bx.set_xlabel('Отношение длины к диаметру $L/d$'); bx.set_ylabel('Отклонение, %'); bx.legend(fontsize=8.5, loc='upper left', ncol=2); bx.set_ylim(-2, 16)
comma(ax); comma(bx); save(fig, 'v5_conductance.png')

# ===== V6. Откачка: однообъёмная модель и сеть из двух узлов =====
pd = P['pumpdown']; tt = np.array([p[0] for p in pd['points']]); pv = np.array([p[1] for p in pd['points']])
ana = pd['p0']*np.exp(-pd['S']*tt/pd['V']) + pd['Q']/pd['S']*(1 - np.exp(-pd['S']*tt/pd['V']))
net = P['network']; Vv = np.array([n['volumeL'] for n in net['config']['nodes']]); Ss = np.array([n['speedLs'] for n in net['config']['nodes']]); Qq = np.array([n['loadMbarLs'] for n in net['config']['nodes']])
Cc = net['config']['edges'][0]['conductanceLs']
Mx = np.array([[-(Ss[0] + Cc)/Vv[0], Cc/Vv[0]], [Cc/Vv[1], -(Ss[1] + Cc)/Vv[1]]]); bq = Qq/Vv
Aug = np.zeros((3, 3)); Aug[:2, :2] = Mx; Aug[:2, 2] = bq
ref_net = []; 
for t, pr in net['transient']:
    y = expm(Aug*t) @ np.array([1e-2, 1e-3, 1.0]); ref_net.append([t, pr, list(y[:2])])
ss = np.linalg.solve(-Mx, bq)
OUT['pumpdown'] = {'maxRel': float(np.max(np.abs(pv/ana - 1))), 'netMaxRel': float(max(abs(a/b - 1) for _, pr, rf in ref_net for a, b in zip(pr, rf))),
  'steadyProg': net['steady']['pressuresMbar'], 'steadyRef': list(ss), 'steadyFormula': [Qq[0]*(1/Cc + 1/Ss[1]), Qq[0]/Ss[1]]}
fig, (ax, bx) = plt.subplots(1, 2, figsize=(W, W*.42))
ax.plot(tt, ana, color=C2, label='аналитическое решение'); ax.plot(tt[::3], pv[::3], 'o', ms=4, mfc=C1, mec='white', mew=.5, ls='none', label='программа')
ax.set_yscale('log'); ax.set_xlabel('Время $t$, с'); ax.set_ylabel('Давление, мбар'); ax.set_title('Один объём: $V$ = 2 л, $S$ = 20 л/с'); ax.legend(fontsize=8)
tl = np.logspace(-3, math.log10(2), 80); yl = np.array([(expm(Aug*t) @ np.array([1e-2, 1e-3, 1.0]))[:2] for t in tl])
bx.plot(tl, yl[:, 0], color=C2, label='камера: матричная экспонента'); bx.plot(tl, yl[:, 1], color=C2, lw=1.0, ls='--', label='у насоса: матричная экспонента')
tn = np.array([r[0] for r in ref_net[1:]]); pn = np.array([r[1] for r in ref_net[1:]])
bx.plot(tn, pn[:, 0], 'o', ms=4, mfc=C1, mec='white', mew=.5, ls='none', label='камера: программа'); bx.plot(tn, pn[:, 1], 's', ms=3.8, mfc=C3, mec='white', mew=.5, ls='none', label='у насоса: программа')
bx.set_xscale('log'); bx.set_yscale('log'); bx.set_xlabel('Время $t$, с'); bx.set_title('Сеть с насосом 67 л/с'); bx.legend(fontsize=7.4)
comma(ax); save(fig, 'v6_pumpdown.png')

# ===== V7. Кинетика: аналитические решения и задача Робертсона =====
K = P['kin']; t = np.array(K['abc']['t']); Y = np.array(K['abc']['y'])
k1, k2 = 1.0, 0.4; Aa = np.exp(-k1*t); Bb = k1/(k2 - k1)*(np.exp(-k1*t) - np.exp(-k2*t)); Cc_ = 1 - Aa - Bb
tr = np.array(K['rev']['t']); yr = np.array(K['rev']['y']); Ar = .25 + .75*np.exp(-4*tr)
ts = np.array(K['second']['t']); ys = np.array(K['second']['y']); As = 1/(1 + 4*ts)
def rob(t, y): return [-.04*y[0] + 1e4*y[1]*y[2], .04*y[0] - 1e4*y[1]*y[2] - 3e7*y[1]**2, 3e7*y[1]**2]
def robJ(t, y): return [[-.04, 1e4*y[2], 1e4*y[1]], [.04, -1e4*y[2] - 6e7*y[1], -1e4*y[1]], [0, 6e7*y[1], 0]]
tro = [r['t'] for r in K['rober']]
sol = solve_ivp(rob, (0, max(tro)), [1, 0, 0], method='Radau', jac=robJ, rtol=1e-12, atol=[1e-16, 1e-22, 1e-16], t_eval=tro, dense_output=True)
robRef = sol.y.T; robProg = np.array([r['y'] for r in K['rober']])
OUT['kinetics'] = {'abcMax': float(np.max(np.abs(Y - np.c_[Aa, Bb, Cc_]))), 'revMax': float(np.max(np.abs(yr[:, 0] - Ar))), 'secondMax': float(np.max(np.abs(ys[:, 0] - As))),
  'robTable': [[tro[i], *robProg[i], *robRef[i]] for i in range(len(tro))], 'robT40HairerWanner': [0.7158270687, 9.185534764e-6, 0.2841637457],
  'robMaxRel': float(np.max(np.abs(robProg/robRef - 1)))}
fig, (ax, bx) = plt.subplots(1, 2, figsize=(W, W*.42))
for yy, lab, col, mk in [(Aa, 'A', C1, 'o'), (Bb, 'B', C2, 's'), (Cc_, 'C', C3, 'D')]: ax.plot(t, yy, color=col, lw=1.2, label=lab + ': аналитически')
for i, (lab, col, mk) in enumerate([('A', C1, 'o'), ('B', C2, 's'), ('C', C3, 'D')]): ax.plot(t[::12], Y[::12, i], mk, ms=3.8, mfc=col, mec='white', mew=.5, ls='none', label=lab + ': программа')
ax.set_xlabel('Время $t$, отн. ед.'); ax.set_ylabel('Концентрация, отн. ед.'); ax.set_title('A → B → C ($k_1$ = 1, $k_2$ = 0,4)'); ax.legend(fontsize=7.2, ncol=1, loc='center right')
tg = np.logspace(-3, 4, 300); yg = sol.sol(tg)
bx.plot(tg, yg[0], color=C1, lw=1.2, label='$y_1$: Radau, $rtol$ = 10$^{-12}$'); bx.plot(tg, yg[1]*1e4, color=C2, lw=1.2, label='10$^4$·$y_2$: Radau'); bx.plot(tg, yg[2], color=C3, lw=1.2, label='$y_3$: Radau')
bx.plot(tro, robProg[:, 0], 'o', ms=4, mfc=C1, mec='white', mew=.5, ls='none', label='программа'); bx.plot(tro, robProg[:, 1]*1e4, 's', ms=3.8, mfc=C2, mec='white', mew=.5, ls='none')
bx.plot(tro, robProg[:, 2], 'D', ms=3.6, mfc=C3, mec='white', mew=.5, ls='none')
bx.set_xscale('log'); bx.set_xlabel('Время $t$'); bx.set_title('Жёсткая задача Робертсона'); bx.legend(fontsize=7.4, loc='upper left', bbox_to_anchor=(0.0, 0.93))
comma(ax); comma(bx); save(fig, 'v7_kinetics.png')

# ===== V8. Аррениус =====
Rx = 8.31446261815324e-3; arr = []
fig, ax = plt.subplots(figsize=(W, W*.45))
for (r, col, mk) in zip(P['arrhenius'], [C1, C2, C3], ['o', 's', 'D']):
    TT = np.linspace(240, 590, 100); kk = r['k']*np.exp(-r['ea']/Rx*(1/TT - 1/298.15))
    ax.plot(1000/TT, np.log(kk), color=col, lw=1.2, label='$E_a$ = %g кДж/моль: по CODATA $R$' % r['ea'])
    pts = np.array(r['pts']); ax.plot(1000/pts[:, 0], np.log(pts[:, 1]), mk, ms=4.2, mfc=col, mec='white', mew=.5, ls='none', label='программа')
    exact = r['k']*np.exp(-r['ea']/Rx*(1/pts[:, 0] - 1/298.15)); arr.append({'k': r['k'], 'ea': r['ea'], 'maxRel': float(np.max(np.abs(pts[:, 1]/exact - 1))),
      'slopeProg': float(np.polyfit(1/pts[:, 0], np.log(pts[:, 1]), 1)[0]), 'slopeExact': -r['ea']/Rx})
ax.set_xlabel('1000/$T$, К$^{-1}$'); ax.set_ylabel('ln $k$')
from matplotlib.lines import Line2D
h = [Line2D([], [], color=c_, lw=1.2) for c_ in (C1, C2, C3)] + [Line2D([], [], marker='o', ls='none', ms=4.2, mfc=MUTED, mec='white')]
ax.legend(h, ['$E_a$ = %g кДж/моль, $R$ по CODATA' % r['ea'] for r in P['arrhenius']] + ['программа (маркеры)'], fontsize=8, loc='upper right'); comma(ax)
OUT['arrhenius'] = arr; save(fig, 'v8_arrhenius.png')

# ===== V9. Изотопные распределения: CIAAW/NIST (независимая свёртка) против программы =====
REF = {'H': [(1.00782503207, .999885), (2.0141017778, .000115)], 'C': [(12.0, .9893), (13.0033548378, .0107)], 'Cl': [(34.968852682, .7576), (36.965902602, .2424)]}
def pattern(form):
    dist = {0: 1.0}
    for el, n in form.items():
        for _ in range(n):
            nd = {}
            for mnom, pr in dist.items():
                for mass, ab in REF[el]:
                    k = mnom + round(mass); nd[k] = nd.get(k, 0) + pr*ab
            dist = nd
    s = max(dist.values()); return {k: v/s*100 for k, v in dist.items() if v/s*100 > .05}
def progpat(lst):
    out = {}
    for p in lst: k = round(p['mass']); out[k] = out.get(k, 0) + p['ab']
    s = max(out.values()); return {k: v/s*100 for k, v in out.items() if v/s*100 > .05}
iso = {}
fig, axs = plt.subplots(1, 3, figsize=(W, W*.36))
for ax, (key, form, lab) in zip(axs, [('cl2', {'Cl': 2}, 'Cl$_2^+$'), ('c6h5cl', {'C': 6, 'H': 5, 'Cl': 1}, 'C$_6$H$_5$Cl$^+$'), ('ccl4', {'C': 1, 'Cl': 4}, 'CCl$_4^+$')]):
    rp = pattern(form); pp_ = progpat(P['iso'][key]); ks = sorted(set(rp) | set(pp_))
    ax.set_axisbelow(True)
    ax.grid(axis='x',visible=False)
    ax.bar(ks, [pp_.get(k, 0) for k in ks], width=.6, color=C1, label='программа')
    ax.plot(ks, [rp.get(k, 0) for k in ks], '_', ms=14, mew=2, color=C2, ls='none', label='CIAAW/NIST')
    ax.set_title(lab); ax.set_xlabel('$m/z$'); ax.set_xticks(ks[::2] if len(ks) > 6 else ks)
    iso[key] = {'ref': rp, 'prog': pp_, 'maxAbs': max(abs(rp.get(k, 0) - pp_.get(k, 0)) for k in ks)}
axs[0].set_ylabel('Отн. интенсивность, %'); axs[0].legend(fontsize=7.6, loc='upper right')
# средние атомные массы по таблице программы против стандартных атомных масс IUPAC/CIAAW
STD = {'H': 1.008, 'C': 12.011, 'N': 14.007, 'O': 15.999, 'S': 32.06, 'Cl': 35.45, 'Ti': 47.867, 'Fe': 55.845, 'Cu': 63.546, 'Ag': 107.8682, 'Ce': 140.116, 'Au': 196.96657}
iso['meanMass'] = {el: [sum(m*a for m, a in v)/sum(a for m, a in v), STD[el], sum(a for m, a in v)] for el, v in P['iso']['table'].items()}
# изотопные составы программы против таблицы CIAAW «Isotopic Compositions of the Elements 2024» (www.ciaaw.org):
# для H, C, N, O, S, Cl — интервалы природных вариаций, для остальных — представительное значение ± стандартная неопределённость
CIAAW = {'H': {1: (.99972, .99999), 2: (.00001, .00028)}, 'C': {12: (.9884, .9904), 13: (.0096, .0116)},
  'N': {14: (.99578, .99663), 15: (.00337, .00422)}, 'O': {16: (.99738, .99776), 17: (.000367, .000400), 18: (.00187, .00222)},
  'S': {32: (.9441, .9529), 33: (.00729, .00797), 34: (.0396, .0477), 36: (.000129, .000187)}, 'Cl': {35: (.755, .761), 37: (.239, .245)},
  'Ti': {46: (.0825, .0003), 47: (.0744, .0002), 48: (.7372, .0003), 49: (.0541, .0002), 50: (.0518, .0002)},
  'Fe': {54: (.05845, .00105), 56: (.91754, .00106), 57: (.02119, .00029), 58: (.00282, .00012)}, 'Cu': {63: (.6915, .0015), 65: (.3085, .0015)},
  'Ag': {107: (.51839, .00008), 109: (.48161, .00008)}, 'Ce': {136: (.00185, .00002), 138: (.00251, .00002), 140: (.88450, .00051), 142: (.11114, .00051)}, 'Au': {197: (1.0, 0.0)}}
INTERVAL = {'H', 'C', 'N', 'O', 'S', 'Cl'}
cia = []
for el, ref in CIAAW.items():
    prog = {round(m): a/100 for m, a in P['iso']['table'][el]}
    for A_, r in ref.items():
        x = prog.get(A_)
        if el in INTERVAL: ok = x is not None and r[0] - 1e-12 <= x <= r[1] + 1e-12; ref_s = (r[0], r[1])
        else: ok = x is not None and abs(x - r[0]) <= r[1] + 1e-12; ref_s = (r[0], r[1])
        cia.append({'el': el, 'A': A_, 'prog': x, 'ref': ref_s, 'interval': el in INTERVAL, 'ok': ok})
iso['ciaaw'] = {'rows': cia, 'outside': [r for r in cia if not r['ok']], 'n': len(cia)}
OUT['isotopes'] = iso; save(fig, 'v9_isotopes.png')

# ===== V10. Тепловая модель A: два тела, излучение + конвекция + теплопроводность опор =====
pr_ = P['thermal']['params']; sig = 5.670374419e-8; Pw = P['thermal']['powers']
def rhs(t, y):
    lf = pr_['furnaceEmissivity']*sig*pr_['furnaceAreaM2']*(y[0]**4 - pr_['ambientK']**4) + (pr_['hWm2K']*pr_['furnaceAreaM2'] + pr_['furnaceMountWK'])*(y[0] - pr_['ambientK'])
    ll = pr_['lineEmissivity']*sig*pr_['lineAreaM2']*(y[1]**4 - pr_['ambientK']**4) + (pr_['hWm2K']*pr_['lineAreaM2'] + pr_['lineMountWK'])*(y[1] - pr_['ambientK'])
    ex = pr_['couplingWK']*(y[0] - y[1])
    return [(Pw[0] - lf - ex)/pr_['furnaceCapacityJK'], (Pw[1] - ll + ex)/pr_['lineCapacityJK']]
cur = P['thermal']['curve']; tt2 = np.array([c[0] for c in cur]); Tp = np.array([c[1] for c in cur])
so = solve_ivp(rhs, (0, tt2[-1]), [298.15, 298.15], method='Radau', rtol=1e-11, atol=1e-9, t_eval=tt2)
Tss = fsolve(lambda y: rhs(0, y), [450, 420], xtol=1e-13)
OUT['thermal'] = {'maxAbsK': float(np.max(np.abs(Tp - so.y.T))), 'steady': list(Tss), 'progEnd': list(Tp[-1]), 'balanceResidualJ': P['thermal']['balanceResidualJ'],
  'tau63': [float(np.interp(.632, (Tp[:, i] - 298.15)/(Tss[i] - 298.15), tt2)) for i in (0, 1)]}
fig, ax = plt.subplots(figsize=(W, W*.42))
ax.plot(so.t/60, so.y[0] - 273.15, color=C1, lw=1.2, label='печь: Radau, $rtol$ = 10$^{-11}$'); ax.plot(so.t/60, so.y[1] - 273.15, color=C2, lw=1.2, label='переход: Radau')
ax.plot(tt2[::5]/60, Tp[::5, 0] - 273.15, 'o', ms=4, mfc=C1, mec='white', mew=.5, ls='none', label='печь: программа')
ax.plot(tt2[::5]/60, Tp[::5, 1] - 273.15, 's', ms=3.8, mfc=C2, mec='white', mew=.5, ls='none', label='переход: программа')
for i, col in ((0, C1), (1, C2)): ax.axhline(Tss[i] - 273.15, color=col, lw=.6, label='установившаяся температура (решение баланса)' if i == 0 else None)
ax.set_xlabel('Время $t$, мин'); ax.set_ylabel('Температура, °C'); ax.legend(fontsize=8, loc='lower right'); comma(ax)
save(fig, 'v10_thermal.png')

OUT['sccm'] = {'prog': P['sccm'], 'ref273': 101325*1e-6/60*10}
json.dump(OUT, open(os.path.join(ODIR, 'verify.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False, default=float)
print(json.dumps({k: (v if not isinstance(v, dict) else {kk: vv for kk, vv in v.items() if not isinstance(vv, list) or len(vv) < 4}) for k, v in OUT.items() if k not in ('isotopes',)}, ensure_ascii=False, default=float, indent=0)[:6000])
