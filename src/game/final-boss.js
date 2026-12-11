import {BOSS_DAMAGE, FIELD} from './rules.js';
import {clamp} from './math.js';
import {beginSweep} from './sweep-beam.js';

const W=FIELD.halfWidth;
const WALL_SPACING=.98;

function queueAttack(mission) {
  const b=mission.boss,p=mission.player;
  b.parts[2].locked=true;
  if(b.pattern++%2===0) {
    b.beam=beginSweep(b,p);
    b.attack={kind:'sweep'};
    mission.setRadio('横扫蓄能',1.1);
  } else {
    const side=p.x>0?-1:1,first=clamp(p.x+side*2.7,-5.3,5.3);
    const direction=first>0?-1:1;
    const ranks=b.phase===2?2:b.finale?5:b.apex?4:3;
    const gaps=Array.from({length:ranks},(_,i)=>{
      const x=first+direction*i*(b.apex?2.34:2.65);
      return Math.abs(x)>5.65?Math.sign(x)*(11.3-Math.abs(x)):x;
    });
    b.attack={kind:'wall',gaps,row:0,nextAt:b.age+1.08,clearAt:Infinity,width:b.apex?2.5:2.65};
    mission.setRadio('弹幕封锁 · 找缺口',1.35);
  }
  mission.audio.push(b.attack.kind==='sweep'?'bossCharge':'warning');
}

export function startFinalCore(mission,phase) {
  const b=mission.boss;
  b.phase=phase;
  b.volley=null;
  b.pattern=phase===2?0:1;
  queueAttack(mission);
}

function cannons(mission) {
  const b=mission.boss;
  if(b.volley) {
    const {part,aim,fireAt}=b.volley;
    if(b.age<fireAt && !part.dead) return;
    if(!part.dead) {
      part.firedAt=b.age;
      mission.fan(part,aim,b.mars?.19:.145,b.apex?9:7,b.apex?12:10.9,'enemy',
        b.mars?'ionEnemy':'strike',BOSS_DAMAGE.cannon);
      mission.audio.push('bossCannon');
    }
    b.volley=null;
    b.timer=.74;
    return;
  }
  if(b.timer>0 || b.y>9.7) return;
  const p=mission.player;
  const guns=b.parts.slice(0,2).filter(part=>!part.dead);
  if(!guns.length) return;
  const part=guns[b.pattern++%guns.length];
  const aim={x:clamp(p.x+p.vx*.17,-W+.4,W-.4),y:Math.min(p.y,part.y-2.7)};
  part.aim=aim;
  b.volley={part,aim,fireAt:b.age+.66};
}

function openCore(mission) {
  const b=mission.boss;
  b.attack=null;
  b.parts[2].locked=false;
  b.openedAt=b.age;
  b.nextAttackAt=b.age+(b.phase===3?2.18:2.55);
  mission.setRadio('核心开放 · 集火',1.3);
}

export function updateFinalBoss(mission) {
  const b=mission.boss;
  if(b.phase===1) {
    cannons(mission);
    return;
  }
  const attack=b.attack;
  if(!attack) {
    if(b.age>=b.nextAttackAt) queueAttack(mission);
    return;
  }
  if(attack.kind==='sweep') {
    if(!b.beam) openCore(mission);
    return;
  }
  if(attack.row<attack.gaps.length && b.age>=attack.nextAt) {
    const gap=attack.gaps[attack.row++];
    for(let lane=-7;lane<=7;lane++) {
      const x=lane*WALL_SPACING;
      if(Math.abs(x-gap)>=attack.width/2) mission.fire(x,b.y-1.25,Math.PI,10.7,'enemy',BOSS_DAMAGE.barrage,'strike');
    }
    attack.nextAt+=b.apex?.51:.55;
    mission.audio.push('bossCannon');
    if(attack.row===attack.gaps.length) attack.clearAt=b.age+.52;
  }
  if(b.age>=attack.clearAt) openCore(mission);
}
