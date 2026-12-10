import {FIELD} from './rules.js';
import {approach, clamp} from './math.js';
import {earnExperience} from './flight-level.js';

const W=FIELD.halfWidth;

export function enterBoss(mission) {
  const armor=1+(mission.stage-1)*.23;
  const turretHp=Math.round(210*armor),coreHp=Math.round(510*armor);
  const cut=mission.marks.jammer;
  mission.boss={x:0,y:15,age:0,phase:1,timer:2.6,pattern:0,beam:null,cut,parts:[
    {id:'port',offset:-2.1,x:-2.1,y:15,radius:1.0,hp:cut?0:turretHp,maxHp:turretHp,dead:cut},
    {id:'starboard',offset:2.1,x:2.1,y:15,radius:1.0,hp:turretHp,maxHp:turretHp},
    {id:'core',offset:0,x:0,y:15,radius:1.24,hp:coreHp,maxHp:coreHp,locked:true}
  ]};
  if(mission.jammer) mission.jammer.dead=true;
  mission.structures=mission.boss.parts;
  mission.setRadio(cut?'左炮停机 · 攻击右炮舱':'先击毁两侧炮舱',4);mission.audio.push('warning');
}

export function damagePart(mission,part,damage) {
  if(part.locked || part.dead) return;
  part.hp=Math.max(0,part.hp-damage);
  if(part.hp>0) return;
  part.dead=true;mission.flash(part.x,part.y,'blast',2);mission.audio.push('blast');
  mission.score+=part.id==='core'?5800:1400;
  if(part.id==='core') {mission.status='victory';return;}
  earnExperience(mission,62);
  if(mission.boss.parts.slice(0,2).every(p=>p.dead)) {
    const boss=mission.boss;
    boss.phase=2;boss.parts[2].locked=false;boss.timer=1.1;boss.pattern=0;
    const reinforces=!boss.cut && (mission.stage>=2 || mission.route.dock);
    if(reinforces) mission.spawnWave('guard',mission.player.x<0?1:-1);
    if(mission.stage>=3) {
      boss.pattern=1;
      startBeam(mission);
      mission.setRadio('核心暴露 · 光束横扫',3);
    } else {
      mission.setRadio(reinforces?'核心暴露 · 敌方增援':'核心暴露 · 躲避光束',4);
      mission.audio.push('warning');
    }
  }
}

function startBeam(mission) {
  const {boss,player,routeId,stage}=mission;
  const ice=routeId==='ice',harbor=routeId==='harbor';
  const width=harbor?3.25:ice?1.86:2.45;
  const margin=harbor || ice?width/2:1.25;
  const start=clamp(player.x,-W+margin,W-margin);
  const end=stage>=3?clamp(start+(start<0?4.7:-4.7),-W+margin,W-margin):start;
  boss.beam={x:start,start,end,from:boss.y,age:0,warning:ice?1.07:1.4,width,active:stage>=3?.96:.46};
  boss.timer=2.45;
  mission.audio.push('warning');
}

export function updateBoss(mission,dt) {
  const b=mission.boss,p=mission.player;
  b.age+=dt;b.timer-=dt;
  b.y=approach(b.y,7.8,dt*4.3);
  b.x=Math.sin(b.age*.49)*(b.phase===1?2.45:3.05);
  for(const part of b.parts) {part.x=b.x+part.offset;part.y=b.y+(part.id==='core'?.32:-.12);}
  if(b.beam) {
    const beam=b.beam;beam.age+=dt;
    const firing=beam.age-beam.warning;
    beam.x=beam.start+(beam.end-beam.start)*clamp(firing/beam.active,0,1);
    if(firing>=0 && firing<beam.active && Math.abs(p.x-beam.x)<beam.width/2+.26 && p.y<beam.from) {
      mission.damagePlayer({x:beam.x,y:beam.from});
    }
    if(firing>=beam.active) b.beam=null;
  }
  if(b.timer>0 || b.y>10.4) return;
  b.pattern++;
  const ice=mission.routeId==='ice',harbor=mission.routeId==='harbor';
  if(b.phase===1) {
    const count=harbor?7:ice?3:5,speed=ice?12:8.5;
    for(const part of b.parts.slice(0,2)) if(!part.dead) mission.fan(part,p,ice?.13:.17,count,speed);
    b.timer=ice?1.61:2.05;
  } else if(b.pattern%2===1) {
    startBeam(mission);
  } else {
    mission.fan(b,p,.16,9,9.6);
    if(!b.cut) mission.fan({x:b.x-2,y:b.y},p,.27,3,6.4);
    b.timer=1.7;
  }
}
