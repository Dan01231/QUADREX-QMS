from pathlib import Path
import math,json,numpy as np
W=Path(__file__).resolve().parent;rng=np.random.default_rng(20261014);cases=[]
for i in range(1000):
 typ=['decay','reversible','dimer','bimolecular'][i%4];scale=10**rng.uniform(-7,1);x=10**rng.uniform(-3,3);k=10**rng.uniform(-3,5);T=float(rng.uniform(250,420));ea=float(rng.uniform(0,70));ke=k*math.exp(-ea/.008314*(1/T-1/298.15));t=x/ke/(scale if typ in ['dimer','bimolecular']else 1);times=np.linspace(0,t,1+[1,2,8,32][i%4]);rx=[{'reactants':{'A':1},'products':{'B':1},'k':k,'ea':ea}];init=[scale,0];w=[1,1];ref=[]
 if typ=='decay':ref=[[scale*math.exp(-ke*z),scale*(-math.expm1(-ke*z))]for z in times]
 elif typ=='reversible':
  ratio=10**rng.uniform(-3,3);kr=k*ratio;init=[scale,float(scale*rng.uniform(0,2))];total=sum(init);eq=total*ratio/(1+ratio);rx.append({'reactants':{'B':1},'products':{'A':1},'k':kr,'ea':ea});ref=[[eq+(init[0]-eq)*math.exp(-ke*(1+ratio)*z),total-eq-(init[0]-eq)*math.exp(-ke*(1+ratio)*z)]for z in times]
 elif typ=='dimer':
  rx[0]['reactants']={'A':2};w=[1,2];ref=[[scale/(1+2*ke*scale*z),(scale-scale/(1+2*ke*scale*z))/2]for z in times]
 else:
  b=scale*float(rng.uniform(1.05,4));delta=b-scale;init=[scale,b,0];w=[1,1,2];rx=[{'reactants':{'A':1,'B':1},'products':{'C':1},'k':k,'ea':ea}]
  for z in times:
   e=math.exp(-delta*ke*z);a=delta*scale*e/(delta+scale*(-math.expm1(-delta*ke*z)));ref.append([a,a+delta,scale-a])
 cases.append({'id':i,'family':typ,'order':['A','B','C'][:len(init)],'init':init,'reactions':rx,'T':T,'end':float(t),'steps':len(times)-1,'reference':ref,'weights':w})
for i in range(200):
 n=int(rng.integers(3,13));order=['S'+str(j)for j in range(n)];Q=np.zeros((n,n));rx=[]
 for j in range(n-1):
  k=10**rng.uniform(-3,4)
  for a,b in[(j,j+1),(j+1,j)]:Q[b,a]+=k;Q[a,a]-=k;rx.append({'reactants':{order[a]:1},'products':{order[b]:1},'k':float(k)})
 init=rng.uniform(0,1,n)*10**rng.uniform(-5,1);vals,vecs=np.linalg.eigh(Q);vals[-1]=0.;t=10**rng.uniform(-2,1);steps=[1,2,8,32][i%4];times=np.linspace(0,t,steps+1);ref=[(vecs@(np.exp(vals*z)*(vecs.T@init))).tolist()for z in times];cases.append({'id':1000+i,'family':'symmetric-linear-network','order':order,'init':init.tolist(),'reactions':rx,'T':298.15,'end':float(t),'steps':steps,'reference':ref,'weights':[1]*n})
(W/'cases.json').write_text(json.dumps({'seed':20261014,'cases':cases},indent=2));print('Generated',len(cases),'independent references')
