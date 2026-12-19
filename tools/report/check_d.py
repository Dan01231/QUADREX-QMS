"""Независимый контроль разделов 7 и 8.8 и выгрузка помесячных потоков ввода D.
Используется только стандартная библиотека Python. Проверяются исходные
проектные допущения для ввода D. Цены и ресурс заданы по сценариям.
"""
from pathlib import Path
import math, csv, json, os, argparse

def check(a,b,tol=1e-6):
    if abs(a-b)>tol or not math.isfinite(a-b):
        raise ArithmeticError(f'{a} <> {b}')

def probability(h=2000,n=600,factor=1,local=1):
    # Экспозиция блока (ч) × его λ (ч⁻¹). Для крышки экспозиция в циклах.
    loss=-math.log(.9)
    fixed=loss/4+8760*(loss/10000+1/720600+1e-7)
    shared=8760/100000+h*(1/50000+loss/5000+loss/1000)
    d=h*(1/40000+1/100000+1/20000+1/200000)+.1*n/2000
    return math.exp(-fixed-factor*(shared+local*d))

usd=80.5573*1.25
common=(7250+2950+2500+40+300)*usd+1560000
module=300000+280000+200000
def yearly(n,price,laser,add):
    investment=module+laser
    supplies=laser/20+250*n
    kwh=1.2*n
    if add:
        # Перераспределение расходов трех уже работающих трактов.
        h=1030+n
        change=1/h-1/1030
        prior=300*33858/1.22+730*937.5*usd+400*400*usd+330*(200*usd+18000)
        supplies+=prior*change+300*usd*330*(1/1030-1/h)
        kwh+=730*8760*.29*change-80*n/h
        payroll=175500
    else:
        investment+=common
        supplies+=(300+150/4+20*8+2000*2000/5000+150*2)*usd
        kwh+=.18*8760+.03*2000
        payroll=702000
    return investment,n*price,supplies+9*kwh,payroll

def discounted(n,price,laser,add):
    inv,rev,other,pay=yearly(n,price,laser,add)
    # Контроль ЧДД суммой пяти срочных рент с месячным начислением.
    rate=math.expm1(math.log1p(.2)/12)
    annuity=(1-1/1.2)/rate
    return -inv+annuity*sum((load*rev-(1+load)*other/2-pay)/12/1.2**j
                            for j,load in enumerate([.6,.85,1,1,1]))

def verify(source,directory=None):
    data=json.loads(Path(source).read_text(encoding='utf8'))
    rel=data['rel']['cfg']['D']; cfg=data['econ']['dScenarios']
    els={v['id']for v in data['rel']['elements'] if 'D' in v['cfg']}
    should=set('tmp mvp pkr psu pnoz gen sem fil laser cool optics cover ctrl'.split())
    if els!=should or len(els)!=rel['n']:raise ValueError(els)
    check(rel['L'],-math.log(probability())/8760,1e-14)
    check(rel['P1y'],probability(),1e-12)
    check(rel['T0months'],-12/math.log(probability()),1e-10)
    extra=-math.log(.9)*2
    check(rel['P1y_dual'],probability()*(1+extra),1e-12)
    for i,scale in enumerate([2,.5]):
        check(rel['P1y_range'][i],probability(factor=scale),1e-12)
        check(rel['inletOnly'][str(scale)],probability(local=scale),1e-12)
    for x in rel['monthly']:
        m=x['month']
        for key,factor in [('P',1),('low',2),('high',.5)]:
            check(x[key],probability(factor=factor)**(m/12),1e-12)
        check(x['dual'],probability()**(m/12)*(1+extra*m/12),1e-12)
    for n in [480,600,720]:
        check(rel['byLoad'][str(n)]['P1y'],probability(n,n),1e-12)
    lines=[]
    for case,label in [('down','Нижний'),('base','Базовый'),('up','Верхний')]:
        v=cfg['cases'][case]
        n,p,c=v['samples'],v['price'],v['laser']
        if n+1030>2000:raise ValueError('Недостаточно времени анализатора')
        for key,detail in [('standalone','Покупка'),('increment','Дооснащение')]:
            add=key=='increment';r=v[key]
            check(r['npv'],discounted(n,p,c,add))
            init,rev,other,pay=yearly(n,p,c,add)
            check(r['cap'],init)
            simple=pv=-init;h1=h2=None
            for m in range(61):
                f=0 if not m else .6 if m<=12 else .85 if m<=24 else 1
                cash=-init if not m else (f*rev-pay-(1+f)*other/2)/12
                net=cash/(1.2**(m/12))
                if m:
                    simple+=cash;pv+=net
                    if h1 is None and simple>=0:h1=m
                    if h2 is None and pv>=0:h2=m
                check(cash,r['cf'][m]);check(net,r['dcf'][m])
                check(pv,r['cum'][m]);check(simple,r['cumSimple'][m])
                lines.append([label,detail,n,p,c,m,round(f*100),*[f'{t:.2f}'.replace('.',',') for t in (cash,net,simple,pv)]])
            if [h1,h2]!=[r['pp'],r['dpp']]:raise ValueError((key,h1,h2))
            check(sum(value/(1+r['irr'])**(m/12)for m,value in enumerate(r['cf'])),0,1e-5)
            check(r['pi'],1+pv/init,1e-10)
            if case=='base':
                z=cfg['threshold'][key]
                for title in ('n','price'):
                    cost=lambda value:discounted(value,p,c,add) if title=='n' else discounted(n,value,c,add)
                    if not cost(z[title]-1)<0<=cost(z[title]):raise ValueError((key,title,z))
        check(v['total']['npv'],v['increment']['npv']+data['econ']['sc']['ABC']['npv'])
    if directory:
        Path(directory).mkdir(parents=True,exist_ok=True)
        with (Path(directory)/'D-monthly.csv').open('w',encoding='utf-8-sig',newline='')as f:
            dest=csv.writer(f,delimiter=';')
            dest.writerow(['Сценарий','Вариант','Проб за год','Цена пробы, руб.','Лазер, руб.','Месяц',
                'Загрузка, %','Поток, руб.','Дисконтированный поток, руб.','Накопленный поток, руб.','ЧДД, руб.'])
            dest.writerows(lines)
        with (Path(directory)/'D-reliability.csv').open('w',encoding='utf-8-sig',newline='')as f:
            dest=csv.writer(f,delimiter=';')
            dest.writerow(['Месяц','Один катод','Оценочные интенсивности ×2','Оценочные интенсивности ×0,5','Два катода'])
            for row in rel['monthly']:dest.writerow([row['month']]+[f'{row[k]:.8f}'.replace('.',',') for k in ['P','low','high','dual']])
    print('OK D',len(els),'блоков,', len(rel['monthly']),'месяцев с нулевой точкой,',len(lines),'строк потоков и 4 порога')
    return len(lines)

if __name__=='__main__':
    output=Path(os.getenv('QX_REPORT_OUT',Path(__file__).resolve().parents[2]/'validation/current/report'))
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--source',type=Path,default=output/'rel_econ.json')
    cli.add_argument('--csv',type=Path,help='Каталог для двух сверочных таблиц в CSV')
    args=cli.parse_args()
    verify(args.source,args.csv)
