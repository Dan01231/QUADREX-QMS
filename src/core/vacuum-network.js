/* Этап 3: изотермическая молекулярная сеть. P: мбар; V: л; C,S: л/с;
   Q: мбар·л/с. Постоянные параметры шага, без атмосферного участка.
   V_i P'_i=Q_i−S_i P_i+Σ C_ij(P_j−P_i).
   Экспонента положительной системы вычисляется пуассоновским рядом
   (uniformization), с ограничением аргумента и явным бюджетом.
   Интегралы P вычисляются той же экспонентой для газового баланса. */
const QXVacuumNetwork=Object.freeze({
  compile(config){
    if(!config||!Array.isArray(config.nodes)||!config.nodes.length||config.nodes.length>32||!Array.isArray(config.edges))throw new Error('Invalid network');
    const finite=(x,positive=false)=>Number.isFinite(x)&&(positive?x>0:x>=0),ids=new Set(),nodes=config.nodes.map(n=>{
      if(!n||typeof n.id!=='string'||!n.id||ids.has(n.id)||!finite(n.volumeL,true)||!finite(n.speedLs)||!finite(n.loadMbarLs))throw new Error('Invalid network node');
      ids.add(n.id);return {id:n.id,volumeL:n.volumeL,speedLs:n.speedLs,loadMbarLs:n.loadMbarLs};
    }),edgeIds=new Set(),index=new Map(nodes.map((n,i)=>[n.id,i])),edges=config.edges.map(e=>{
      if(!e||typeof e.id!=='string'||!e.id||edgeIds.has(e.id)||!index.has(e.a)||!index.has(e.b)||e.a===e.b||!finite(e.conductanceLs)||!finite(e.diameterMm,true))throw new Error('Invalid network edge');
      edgeIds.add(e.id);return {id:e.id,a:index.get(e.a),b:index.get(e.b),conductanceLs:e.conductanceLs,diameterMm:e.diameterMm};
    });
    const matrix=nodes.map((n,i)=>nodes.map((_,j)=>i===j?-n.speedLs/n.volumeL:0));
    for(const e of edges){const c=e.conductanceLs;matrix[e.a][e.a]-=c/nodes[e.a].volumeL;matrix[e.a][e.b]+=c/nodes[e.a].volumeL;matrix[e.b][e.b]-=c/nodes[e.b].volumeL;matrix[e.b][e.a]+=c/nodes[e.b].volumeL;}
    if(matrix.some(r=>r.some(v=>!Number.isFinite(v))))throw new Error('Network coefficient overflow');
    const loads=nodes.map(n=>n.loadMbarLs/n.volumeL);if(loads.some(v=>!Number.isFinite(v)))throw new Error('Network load overflow');
    return {nodes,edges,matrix,loads,rate:Math.max(...matrix.map((r,i)=>-r[i]))};
  },
  advance(config,pressuresMbar,dt,options={}){
    const c=this.compile(config),n=c.nodes.length,tolerance=options.tolerance??1e-13,budget=options.maxSubsteps??20000;
    if(!Array.isArray(pressuresMbar)||pressuresMbar.length!==n||pressuresMbar.some(p=>!Number.isFinite(p)||p<0)||!Number.isFinite(dt)||dt<0||!Number.isFinite(tolerance)||tolerance<1e-14||tolerance>1e-6||!Number.isInteger(budget)||budget<1)throw new Error('Invalid network state or tolerance');
    let p=pressuresMbar.slice(),integrals=Array(n).fill(0),substeps=dt===0?0:Math.max(1,Math.ceil(c.rate*dt/16));
    if(!Number.isFinite(substeps)||substeps>budget)throw new Error('Network step budget exceeded');
    if(c.rate===0){for(let i=0;i<n;i++){integrals[i]=p[i]*dt+.5*c.loads[i]*dt*dt;p[i]+=c.loads[i]*dt;}}
    else for(let step=0;step<substeps;step++){
      const h=dt/substeps,u=c.rate*h;let term=p.concat(Array(n).fill(0),1),weight=Math.exp(-u),sum=term.map(x=>weight*x),weightSum=weight,done=false;
      for(let k=1;k<=160;k++){
        const next=Array(2*n+1).fill(0);
        for(let i=0;i<n;i++){next[i]=(1+c.matrix[i][i]/c.rate)*term[i]+c.loads[i]/c.rate*term[2*n];for(let j=0;j<n;j++)if(j!==i)next[i]+=c.matrix[i][j]/c.rate*term[j];next[n+i]=term[n+i]+term[i]/c.rate;}
        next[2*n]=term[2*n];term=next;weight*=u/k;weightSum+=weight;for(let i=0;i<sum.length;i++)sum[i]+=weight*term[i];
        if(k>u+8&&1-weightSum<=tolerance){done=true;break;}
      }
      if(!done)throw new Error('Network exponential did not converge');
      p=sum.slice(0,n);for(let i=0;i<n;i++)integrals[i]+=sum[n+i];
      if(sum.some(x=>!Number.isFinite(x)||x<0))throw new Error('Nonphysical network result');
    }
    const inventory=values=>values.reduce((a,x,i)=>a+x*c.nodes[i].volumeL,0),initialMbarL=inventory(pressuresMbar),finalMbarL=inventory(p),injectedMbarL=c.nodes.reduce((a,x)=>a+x.loadMbarLs*dt,0),pumpedMbarL=c.nodes.reduce((a,x,i)=>a+x.speedLs*integrals[i],0),residualMbarL=finalMbarL-initialMbarL-injectedMbarL+pumpedMbarL;
    if([initialMbarL,finalMbarL,injectedMbarL,pumpedMbarL,...p,...integrals,residualMbarL].some(x=>!Number.isFinite(x)))throw new Error('Network balance overflow');
    const edgeTransferMbarL=c.edges.map(e=>({id:e.id,value:e.conductanceLs*(integrals[e.a]-integrals[e.b])}));if(edgeTransferMbarL.some(e=>!Number.isFinite(e.value)))throw new Error('Network edge transfer overflow');
    return {pressuresMbar:p,integralsMbarS:integrals,edgeTransferMbarL,balance:{initialMbarL,finalMbarL,injectedMbarL,pumpedMbarL,residualMbarL,relativeResidual:Math.abs(residualMbarL)/Math.max(initialMbarL,injectedMbarL,pumpedMbarL,1e-30)},substeps,tolerance};
  },
  steady(config){
    const c=this.compile(config),n=c.nodes.length,reachable=new Set(c.nodes.map((x,i)=>x.speedLs>0?i:-1).filter(i=>i>=0));let changed=true;
    while(changed){changed=false;for(const e of c.edges)if(e.conductanceLs>0&&(reachable.has(e.a)||reachable.has(e.b))){for(const i of [e.a,e.b])if(!reachable.has(i)){reachable.add(i);changed=true;}}}
    if(reachable.size!==n)throw new Error('No steady pump path');
    const a=c.matrix.map((r,i)=>r.map(x=>-x*c.nodes[i].volumeL).concat(c.nodes[i].loadMbarLs));
    for(let k=0;k<n;k++){let pivot=k;for(let i=k+1;i<n;i++)if(Math.abs(a[i][k])>Math.abs(a[pivot][k]))pivot=i;
      [a[k],a[pivot]]=[a[pivot],a[k]];const d=a[k][k];if(!Number.isFinite(d)||Math.abs(d)<1e-14*Math.max(...a[k].slice(0,n).map(Math.abs)))throw new Error('Ill-conditioned steady network');
      for(let j=k;j<=n;j++)a[k][j]/=d;for(let i=0;i<n;i++)if(i!==k){const factor=a[i][k];for(let j=k;j<=n;j++)a[i][j]-=factor*a[k][j];}
    }
    const p=a.map(r=>r[n]);if(p.some(x=>!Number.isFinite(x)||x<0))throw new Error('Invalid steady pressure');
    const residual=c.matrix.map((r,i)=>(r.reduce((v,x,j)=>v+x*p[j],0)+c.loads[i])*c.nodes[i].volumeL),scale=Math.max(...c.nodes.map(x=>x.loadMbarLs),1e-30);
    if(Math.max(...residual.map(Math.abs))/scale>1e-8)throw new Error('Steady network balance failed');
    return {pressuresMbar:p,residualMbarLs:residual};
  },
  regime(config,pressuresMbar,temperatureK=293.15){
    const c=this.compile(config);if(!Array.isArray(pressuresMbar)||pressuresMbar.length!==c.nodes.length||pressuresMbar.some(p=>!Number.isFinite(p)||p<0))throw new Error('Invalid regime pressure');
    return c.edges.filter(e=>e.conductanceLs>0).map(e=>({id:e.id,knudsen:QXInletFlow.knudsen(Math.max(pressuresMbar[e.a],pressuresMbar[e.b]),e.diameterMm,temperatureK),molecular:QXInletFlow.knudsen(Math.max(pressuresMbar[e.a],pressuresMbar[e.b]),e.diameterMm,temperatureK)>=10}));
  }
});
window.__QX_DONE = (window.__QX_DONE || []).concat("src/core/vacuum-network.js");
