"""Независимый расчёт вероятности прохождения молекул через круглую трубу (молекулярный режим) методом
Монте-Карло пробных частиц: косинусный закон входа и диффузного переотражения от стенки (Клаузинг)."""
import numpy as np, json, sys, os
OUT = os.environ.get('QX_REPORT_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'validation', 'current', 'report')
os.makedirs(OUT, exist_ok=True)
def transmission(LR, N=2_000_000, seed=1, R=1.0):
    rng = np.random.default_rng(seed); L = LR*R
    r = R*np.sqrt(rng.random(N)); ph = 2*np.pi*rng.random(N)
    x, y, z = r*np.cos(ph), r*np.sin(ph), np.zeros(N)
    st = np.sqrt(rng.random(N)); ct = np.sqrt(1 - st**2); ph = 2*np.pi*rng.random(N)
    dx, dy, dz = st*np.cos(ph), st*np.sin(ph), ct
    out = 0; idx = np.arange(N)
    while idx.size:
        X, Y, Z, DX, DY, DZ = x[idx], y[idx], z[idx], dx[idx], dy[idx], dz[idx]
        a = DX*DX + DY*DY; b = 2*(X*DX + Y*DY); c = X*X + Y*Y - R*R
        with np.errstate(divide='ignore', invalid='ignore'):
            t = np.where(a > 1e-300, (-b + np.sqrt(np.maximum(b*b - 4*a*c, 0)))/(2*a), np.inf)
        zh = Z + t*DZ
        thru = zh >= L; back = zh <= 0; wall = ~(thru | back)
        out += int(thru.sum())
        w = idx[wall]; tw = t[wall]
        xh, yh, zhw = X[wall] + tw*DX[wall], Y[wall] + tw*DY[wall], zh[wall]
        nx, ny = -xh/R, -yh/R                          # внутренняя нормаль стенки
        st = np.sqrt(rng.random(w.size)); ct = np.sqrt(1 - st**2); ph = 2*np.pi*rng.random(w.size)
        t2x, t2y = -ny, nx                             # n × e_z
        dx[w] = ct*nx + st*np.sin(ph)*t2x; dy[w] = ct*ny + st*np.sin(ph)*t2y; dz[w] = st*np.cos(ph)
        s = R/np.hypot(xh, yh); x[w], y[w], z[w] = xh*s*(1 - 1e-12), yh*s*(1 - 1e-12), zhw
        idx = w
    p = out/N
    return p, np.sqrt(p*(1 - p)/N)
if __name__ == '__main__':
    res = []
    trials = int(sys.argv[1]) if len(sys.argv) > 1 else 2_000_000
    if trials < 2: raise ValueError('Specify at least two independent trajectories per point')
    for LR in [0.25, 0.5, 1.0, 1.5, 2.0, 2.604, 3.0, 4.0, 6.0, 8.0, 10.0]:
        p, s = transmission(LR, N=trials, seed=int(LR*1000) + 7)
        res.append({'LR': LR, 'Ld': LR/2, 'P': p, 'sigma': s, 'N': trials, 'transmitted': round(p*trials)}); print(LR, p, s, flush=True)
    json.dump(res, open(os.path.join(OUT, 'mc_clausing.json'), 'w'), indent=1)
