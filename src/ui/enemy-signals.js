import {protectedBy} from '../game/enemy-flight.js';

function drawLock(c,hud,enemy,unit) {
  const lock=enemy.lock;
  const target=hud.world(lock.x,lock.y);
  const dive=enemy.type==='diver',progress=Math.min(1,enemy.phaseAge/lock.duration);
  const tint=dive?'#ff8068':'#ffc67d';
  const radius=Math.max(7,unit*(1.02-progress*.48));
  c.save();
  c.fillStyle=tint;
  c.globalAlpha=.66+progress*.3;
  c.strokeStyle=tint;
  c.lineWidth=dive?1.65:1.45;
  c.beginPath();
  c.arc(target.x,target.y,radius,0,Math.PI*2);
  c.stroke();
  c.beginPath();
  c.arc(target.x,target.y,2,0,Math.PI*2);
  c.fill();
  c.restore();
}

function drawLink(c,hud,enemy,guard,unit,time) {
  const from=hud.world(guard.x,guard.y),target=hud.world(enemy.x,enemy.y);
  const hit=Math.max(0,1-(time-(enemy.shieldHitAt ?? -Infinity))/.22);
  const radius=Math.max(7,unit*(enemy.radius+hit*.18));
  c.save();
  c.strokeStyle='#76ebd7';
  c.lineWidth=1.2+hit*1.2;
  c.globalAlpha=.57+hit*.42;
  c.setLineDash([3,4]);
  c.beginPath();
  c.moveTo(from.x,from.y);
  c.lineTo(target.x,target.y);
  c.stroke();
  c.setLineDash([]);
  c.globalAlpha=.73+hit*.27;
  c.strokeStyle='#76ebd7';
  c.lineWidth=1.15+hit*1.4;
  c.beginPath();
  c.arc(target.x,target.y,radius,0,Math.PI*2);
  c.stroke();
  c.restore();
}

export function drawEnemySignals(hud,enemies,unit,time) {
  const c=hud.ctx;
  for(const enemy of enemies) {
    if(enemy.dead) continue;
    if(enemy.cargo) {
      const {x,y}=hud.world(enemy.x,enemy.y+enemy.radius+.32);
      c.fillStyle='#ffe5a9';
      c.beginPath();
      c.moveTo(x-6,y-3);
      c.lineTo(x,y+4);
      c.lineTo(x+6,y-3);
      c.lineTo(x,y-1);
      c.closePath();
      c.fill();
    }
    const guard=protectedBy(enemy);
    if(guard) drawLink(c,hud,enemy,guard,unit,time);
    if(enemy.lock) drawLock(c,hud,enemy,unit);
  }
}

export function drawMissileLock(hud,lock,center,unit,reduced) {
  const c=hud.ctx,source=hud.world(lock.source.x,lock.source.y);
  const progress=1-lock.left/lock.duration;
  const radius=Math.max(13,unit*(reduced?1.45:1.9-progress*.48));

  c.save();
  c.strokeStyle='#ff607d';
  c.lineWidth=1.5;
  c.beginPath();
  c.moveTo(source.x,source.y-8);
  c.lineTo(source.x+8,source.y);
  c.lineTo(source.x,source.y+8);
  c.lineTo(source.x-8,source.y);
  c.closePath();
  c.stroke();
  c.lineWidth=2.5;
  for(let i=0;i<4;i++) {
    const angle=i*Math.PI/2+Math.PI/4;
    c.beginPath();
    c.arc(center.x,center.y,radius,angle-.26,angle+.26);
    c.stroke();
  }
  c.strokeStyle='#ffd4c1';
  c.lineWidth=1.25;
  c.beginPath();
  c.arc(center.x,center.y,radius+4,-Math.PI/2,-Math.PI/2+progress*Math.PI*2);
  c.stroke();
  c.restore();
}
