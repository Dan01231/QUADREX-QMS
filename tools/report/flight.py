"""Ион ¹⁴N₂⁺ в 3D-модели. Сопоставление РК4 приложения с DOP853 в координате z.

Запуск из каталога проекта: python tools/report/flight.py
Работает с исходным ядром через тот же загрузчик, что и prog.mjs. Начальные
условия и геометрия для независимого решения заданы ниже в физических единицах.
"""
from pathlib import Path
from decimal import Decimal as D, localcontext
from math import pi, sin, cos, radians, isclose
import json
import os
import csv
import subprocess
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from scipy.integrate import solve_ivp
from plot_layout import save_plot

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(os.environ.get('QX_REPORT_OUT', ROOT / 'validation/current/report'))
(OUT / 'fig').mkdir(exist_ok=True, parents=True)
PROGRAM = """
import {loadCore} from './tools/report/core.mjs';
const core=loadCore();
const run=core('((s,phase)=>{const p=nitrogenFlightSettings(s);p.theta0=phase;const t=computeIonTrajectory(p.a,p.q,p);return {...p,passed:t.stable,samples:t.points.map(v=>[v.xi,v.x,v.y])}})');
const scans=Array.from({length:41},(_,k)=>run((260+k)/10,0));
const phases=[28,29].flatMap(s=>[90,180,270].map(phi=>run(s,phi)));
const demo=core('[1,10,100,1000,500000000].map(ev=>[ev,energyToXiMax(ev)/Math.PI])');
console.log(JSON.stringify({scans,phases,demo}));
"""
app = json.loads(subprocess.run(
    [os.environ.get('QX_NODE', 'node'), '--input-type=module', '-'],
    cwd=ROOT, input=PROGRAM, text=True, encoding='utf-8', stdout=subprocess.PIPE,
    check=True).stdout)

L, R, F, FRONT = 300., 4., 1.2e6, 4.6  # мм, мм, Гц, мм
MASS = D('14.00307400443') * 2 - D('0.000548579909')
ENERGY = 10  # эВ
def speed(mass, energy):
    """Скорость в мм/с. Сохраняем значащие цифры при малом отличии γ от 1."""
    with localcontext() as ctx:
        ctx.prec = 50
        gamma = 1 + D(energy) / (D(mass) * D('931494103.72'))
        return float(D(299792458000) * (1 - 1 / gamma**2).sqrt())

SPEED = speed(MASS, ENERGY)
K = pi * F / SPEED
def close(x, y, tol=1e-12):
    if not isclose(x, y, rel_tol=tol, abs_tol=1e-12):
        raise ValueError(f'{x} <> {y}')

def reference(setting, phase, end, step=.1):
    """Независимые переменные z и поперечные координаты выражены в мм."""
    ratio = setting / float(MASS)
    a, q = .22 * ratio, .69 * ratio
    theta = radians(phase)
    def equations(z, state):
        x, dx, y, dy = state
        distance = max(0., min(z, L-z, FRONT))
        envelope = sin(.5*pi*distance/FRONT)**2
        weight = K*K * envelope * (a - 2*q*cos(2*K*z+theta))
        return dx, -weight*x, dy, weight*y
    def aperture(z, state):
        return state[0]**2 + state[2]**2 - R*R
    aperture.direction = 1
    aperture.terminal = True
    sol = solve_ivp(equations, (0, end), (.4, 0., .4, 0.), method='DOP853',
                    rtol=1e-11, atol=1e-13, dense_output=True, max_step=step, events=aperture)
    if not sol.success:
        raise ArithmeticError(sol.message)
    return sol

def evaluate(run, profiles, step=.1):
    setting, phase = run['setting'], run['theta0']
    for actual, expected in [(run['mz'], float(MASS)), (run['energyEV'], ENERGY),
        (run['a'], .22*setting/float(MASS)), (run['q'], .69*setting/float(MASS)),
        (run['xiMax'], K*L), (run['x0'], .1), (run['y0'], .1), (run['vx0'], 0), (run['vy0'], 0)]:
        close(actual, expected)
    if not run['fringeFieldsOn']:
        raise ValueError('Краевое поле отключено')
    xi, x, y = np.array(run['samples']).T
    z = L * xi / run['xiMax']
    radius = R * np.hypot(x, y)
    if not np.all(np.diff(z)>0) or np.any(radius[:-1]>=R):
        raise ArithmeticError('Нарушен порядок координат или пропущена граница')
    close(z[-1] if run['passed'] else radius[-1], L if run['passed'] else R, 1e-10)
    sol = reference(setting, phase, L, step)
    passed = len(sol.t_events[0]) == 0
    if run['passed'] != passed:
        raise ArithmeticError(f'Разные исходы при {setting} и фазе {phase}')
    end = float(sol.t[-1])
    # До первой потери в любом из расчетов, без экстраполяции за границу.
    common = z <= end
    xr, _, yr, _ = sol.sol(z[common])
    error = np.hypot(R*x[common]-xr, R*y[common]-yr)
    peak = int(radius.argmax())
    if setting in (28, 29) and phase == 0:
        profiles[int(setting)] = (z, radius)
    return dict(setting=setting, phaseDeg=phase, passed=passed, U=run['U'], V=run['V'],
                a=run['a'], q=run['q'], steps=len(xi)-1, zMm=float(z[-1]),
                tUs=float(xi[-1]/(pi*F)*1e6), rMm=float(radius[-1]),
                maxSampleRMm=float(radius[peak]), zAtMaxSampleMm=float(z[peak]),
                referenceZMm=end, referenceTUs=end/SPEED*1e6,
                deltaZMm=abs(float(z[-1])-end), maxXYErrorMm=float(error.max()))

profiles = {}
scans = [evaluate(q, profiles) for q in app['scans']]
extra = [evaluate(q, profiles) for q in app['phases']]
demo = []
for ev, cycles in app['demo']:
    exact = F*L/speed(100, ev)
    close(cycles, exact)
    demo.append(dict(energyEV=ev, periods=cycles, reference=exact))
if len(scans)!=41 or len(extra)!=6 or len(demo)!=5:
    raise ValueError('Неполное покрытие')
fine = [evaluate(q, {}, .05) for q in app['scans'] if q['setting'] in (28,29)]
for item in fine:
    coarse = next(q for q in scans if item['setting']==q['setting'])
    close(item['referenceZMm'], coarse['referenceZMm'], 1e-9)
    print(item)
summary = dict(
    version=json.loads((ROOT/'package.json').read_text(encoding='utf8'))['version'],
    massU=float(MASS), energyEV=ENERGY, frequencyHz=F, lengthMm=L, apertureMm=R,
    fieldRampMm=FRONT, speedMS=SPEED/1000, fullPeriods=K*L/pi,
    scanCount=len(scans), transmitted=sum(q['passed'] for q in scans),
    maxDeltaZMm=max(q['deltaZMm'] for q in scans),
    maxXYErrorMm=max(q['maxXYErrorMm'] for q in scans),
    phaseCount=len(extra), phaseMaxDeltaZMm=max(q['deltaZMm'] for q in extra))
print(summary)
results = dict(**summary, scan=scans, phaseTests=extra, demo100=demo, fine=fine)
(OUT/'flight.json').write_text(json.dumps(results, indent=2, allow_nan=False)+'\n', encoding='utf8')
with (OUT/'flight.csv').open('w', encoding='utf-8-sig', newline='') as f:
    writer = csv.DictWriter(f, fieldnames=list(scans[0]))
    writer.writeheader()
    writer.writerows(scans+extra)

# Показываем весь интервал каждого пролёта. Масштабы оси z различаются.
plt.rcParams.update({'font.family':['Times New Roman','Liberation Serif','DejaVu Serif'],
    'font.size':10.3, 'pdf.fonttype':42, 'mathtext.fontset':'stix',
    'axes.spines.top':False, 'axes.spines.right':False, 'path.simplify':False})
fig, axes = plt.subplots(2, 1, figsize=(6.33, 3.95))
for ax, setting, span, spacing, ink in zip(axes,[28,29],[300,40],[50,5],['#264761','#754733']):
    z, rr = profiles[setting]
    ax.set(xlim=(0,span), ylim=(0,4.48), yticks=[0,1,2,3,4],
           xticks=np.arange(0,span+.1,spacing), ylabel='Радиус r, мм')
    ax.grid(color='#dedede', lw=.42)
    ax.tick_params(length=3, pad=3, labelsize=9.7)
    ax.set_axisbelow(True)
    ax.axhline(R, color='#373737', lw=.76, linestyle=(0,(5,3)))
    ax.set_title(f'Настройка m/z = {setting}', loc='left', fontsize=10.3, pad=5, fontweight='bold')
    ax.set_title('Проход до 300 мм' if setting==28 else 'Граница апертуры на 37,30 мм',
                 loc='right', fontsize=10.3, pad=5)
    ax.plot(z, rr, lw=.9 if setting==28 else 1.16, color=ink)
    ax.plot(z[-1], rr[-1], marker='o', color=ink, mec='white', mew=.55, ms=5.7, clip_on=False)
axes[-1].set_xlabel('Расстояние от входа z, мм')
save_plot(fig, OUT/'fig/flight.png')
