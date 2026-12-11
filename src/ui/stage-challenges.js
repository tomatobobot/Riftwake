import {clamp} from '../game/math.js';

const TAU=Math.PI*2;

function drawMine(ctx,hud,mine,time,unit,reduced) {
  const {x,y}=hud.world(mine.x,mine.y);
  if(y<-unit || y>hud.h+unit) return;
  const size=mine.radius*unit,pulse=reduced?.75:.65+.35*Math.sin(time*8+mine.x);
  ctx.save();
  ctx.translate(x,y);
  ctx.fillStyle='#e5724328';
  ctx.strokeStyle='#ffba777d';
  ctx.lineWidth=1.1;
  ctx.beginPath();
  ctx.arc(0,0,size*1.53,0,TAU);
  ctx.fill();
  ctx.stroke();
  ctx.rotate(.18*mine.x);
  ctx.beginPath();
  for(let i=0;i<8;i++) {
    const a=i*TAU/8;
    ctx.lineTo(Math.cos(a)*size*.85,Math.sin(a)*size*.85);
  }
  ctx.closePath();
  ctx.fillStyle='#172c35';
  ctx.strokeStyle='#b6b9a0';
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle='#92684c';
  for(const offset of [-.58,.58]) {
    ctx.fillRect(-size*.17,size*offset,size*.34,size*.11);
    ctx.fillRect(size*offset,-size*.17,size*.11,size*.34);
  }
  ctx.globalAlpha=pulse;
  ctx.fillStyle='#ffb26d';
  ctx.beginPath();
  ctx.arc(0,0,size*.37,0,TAU);
  ctx.fill();
  ctx.fillStyle='#fff2c0';
  ctx.fillRect(-size*.12,-size*.12,size*.24,size*.24);
  ctx.restore();
}

function drawArtilleryMark(ctx,hud,lock,time,unit) {
  const progress=clamp((time-lock.startedAt)/(lock.fireAt-lock.startedAt),0,1);
  ctx.save();
  ctx.fillStyle=`rgba(255,97,64,${.08+progress*.16})`;
  if(lock.low) {
    const {y}=hud.world(0,lock.top);
    ctx.fillRect(0,y,hud.w,hud.h-y);
    ctx.fillStyle='#ff9977df';
    ctx.fillRect(0,y,hud.w,2);
    ctx.fillStyle='#ffe5ae';
    ctx.fillRect(0,y,hud.w*progress,2.5);
    ctx.restore();
    return;
  }
  const {x,y}=hud.world(lock.x,lock.y),radius=lock.radius*unit;
  ctx.strokeStyle='#ff9977df';
  ctx.lineWidth=1.65;
  ctx.beginPath();
  ctx.arc(x,y,radius,0,TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle='#ffe5ae';
  ctx.lineWidth=2.4;
  ctx.beginPath();
  ctx.arc(x,y,radius+3,-Math.PI/2,-Math.PI/2+progress*TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x-5,y);ctx.lineTo(x+5,y);
  ctx.moveTo(x,y-5);ctx.lineTo(x,y+5);
  ctx.stroke();
  ctx.restore();
}

export function drawStageChallenge(hud,challenge,time,unit,reduced) {
  if(!challenge) return;
  const c=hud.ctx;
  if(challenge.kind==='mines') {
    for(const mine of challenge.parts) if(!mine.dead) drawMine(c,hud,mine,time,unit,reduced);
  } else {
    const [battery]=challenge.parts;
    if(battery.dead) return;
    hud.target(battery,'jammer','#ffab79',battery.hp/battery.maxHp);
    if(challenge.lock) drawArtilleryMark(c,hud,challenge.lock,time,unit);
  }
}
