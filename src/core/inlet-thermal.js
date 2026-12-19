/* Два сосредоточенных тепловых тела: блок печи и переход.
   Температура тела не тождественна температуре пробы. Параметры сценарные.
   RK4, шаг ограничен по дифференциальной тепловой проводимости. */
const QXInletThermal = Object.freeze({
  parameters(o){
    const c=Object.assign({ambientK:298.15,furnaceCapacityJK:27,lineCapacityJK:40,furnaceAreaM2:.005,lineAreaM2:.0055,furnaceEmissivity:.3,lineEmissivity:.4,hWm2K:5,furnaceMountWK:.02,lineMountWK:.01,couplingWK:.02},o||{});
    for(const [k,v]of Object.entries(c))if(!Number.isFinite(v)||v<0)throw new Error('Invalid thermal parameter '+k);
    if(c.ambientK<=0||c.furnaceCapacityJK<=0||c.lineCapacityJK<=0||c.furnaceEmissivity>1||c.lineEmissivity>1)throw new Error('Invalid heat capacity / emissivity');
    return c;
  },
  losses(y,c){
    const sigma=5.670374419e-8;
    return [c.furnaceEmissivity*sigma*c.furnaceAreaM2*(y[0]**4-c.ambientK**4)+(c.hWm2K*c.furnaceAreaM2+c.furnaceMountWK)*(y[0]-c.ambientK),c.lineEmissivity*sigma*c.lineAreaM2*(y[1]**4-c.ambientK**4)+(c.hWm2K*c.lineAreaM2+c.lineMountWK)*(y[1]-c.ambientK)];
  },
  advance(y,powers,dt,options){
    const c=this.parameters(options);
    if(y.length!==2||powers.length!==2||y.some(v=>!Number.isFinite(v)||v<=0)||powers.some(v=>!Number.isFinite(v)||v<0)||!Number.isFinite(dt)||dt<0)throw new Error('Invalid thermal state');
    const start=y.slice(),state=y.slice();let remaining=dt,lossJ=0,steps=0;
    const rhs=v=>{const loss=this.losses(v,c),exchange=c.couplingWK*(v[0]-v[1]);return {d:[(powers[0]-loss[0]-exchange)/c.furnaceCapacityJK,(powers[1]-loss[1]+exchange)/c.lineCapacityJK],loss:loss[0]+loss[1]};};
    while(remaining>0){
      if(++steps>200000)throw new Error('Thermal step budget exhausted');
      const maxT=Math.max(...state)+1;
      const kf=4*5.670374419e-8*c.furnaceEmissivity*c.furnaceAreaM2*maxT**3+c.hWm2K*c.furnaceAreaM2+c.furnaceMountWK+2*c.couplingWK;
      const kl=4*5.670374419e-8*c.lineEmissivity*c.lineAreaM2*maxT**3+c.hWm2K*c.lineAreaM2+c.lineMountWK+2*c.couplingWK;
      const h=Math.min(remaining,.25,.2/Math.max(kf/c.furnaceCapacityJK,kl/c.lineCapacityJK,1e-12));
      if(h<=0||remaining-h===remaining)throw new Error('Thermal step underflow');
      const a=rhs(state),b=rhs(state.map((v,i)=>v+h*a.d[i]/2)),d=rhs(state.map((v,i)=>v+h*b.d[i]/2)),e=rhs(state.map((v,i)=>v+h*d.d[i]));
      for(let i=0;i<2;i++)state[i]+=h*(a.d[i]+2*b.d[i]+2*d.d[i]+e.d[i])/6;
      if(state.some(v=>!Number.isFinite(v)||v<=0))throw new Error('Nonphysical thermal result');
      lossJ+=h*(a.loss+2*b.loss+2*d.loss+e.loss)/6;remaining-=h;
    }
    const storedJ=c.furnaceCapacityJK*(state[0]-start[0])+c.lineCapacityJK*(state[1]-start[1]);
    return {temperaturesK:state,inputJ:(powers[0]+powers[1])*dt,lossJ,storedJ,balanceResidualJ:storedJ-(powers[0]+powers[1])*dt+lossJ,steps};
  }
});
window.__QX_DONE = (window.__QX_DONE || []).concat("src/core/inlet-thermal.js");
