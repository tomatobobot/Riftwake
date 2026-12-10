import {FIELD} from './rules.js';
import {approach, clamp} from './math.js';
import {earnExperience} from './flight-level.js';

const W=FIELD.halfWidth;

export function enterBoss(mission) {
  mission.boss={x:0,y:15,age:0,phase:1,timer:2.6,pattern:0,beam:null,parts:[
    {id:'port',offset:-2.1,x:-2.1,y:15,radius:1.0,hp:210,maxHp:210},
    {id:'starboard',offset:2.1,x:2.1,y:15,radius:1.0,hp:210,maxHp:210},
    {id:'core',offset:0,x:0,y:15,radius:1.24,hp:510,maxHp:510,locked:true}
  ]};
  mission.setRadio('先击毁两侧炮舱',4);mission.audio.push('warning');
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
    mission.boss.phase=2;mission.boss.parts[2].locked=false;mission.boss.timer=1.1;mission.boss.pattern=0;
    mission.setRadio('核心暴露 · 躲避光束',4);mission.audio.push('warning');
  }
}

export function updateBoss(mission,dt) {
  const b=mission.boss,p=mission.player;
  b.age+=dt;b.timer-=dt;
  b.y=approach(b.y,7.8,dt*4.3);
  b.x=Math.sin(b.age*.49)*(b.phase===1?2.45:3.05);
  for(const part of b.parts) {part.x=b.x+part.offset;part.y=b.y+(part.id==='core'?.32:-.12);}
  if(b.beam) {
    const beam=b.beam;beam.age+=dt;
    if(beam.age>=beam.warning && beam.age<beam.warning+.46 && Math.abs(p.x-beam.x)<beam.width/2+.26 && p.y<b.y) {
      mission.damagePlayer({x:beam.x,y:beam.from});
    }
    if(beam.age>=beam.warning+.46) b.beam=null;
  }
  if(b.timer>0 || b.y>10.4) return;
  b.pattern++;
  const ice=mission.routeId==='ice',harbor=mission.routeId==='harbor';
  if(b.phase===1) {
    const count=harbor?7:ice?3:5,speed=ice?12:8.5;
    for(const part of b.parts.slice(0,2)) if(!part.dead) mission.fan(part,p,ice?.13:.17,count,speed);
    b.timer=ice?1.61:2.05;
  } else if(b.pattern%2===1) {
    const width=harbor?3.25:ice?1.86:2.45;
    const margin=harbor || ice?width/2:1.25;
    b.beam={x:clamp(p.x,-W+margin,W-margin),from:b.y,age:0,warning:ice?1.07:1.4,width};
    mission.audio.push('warning');b.timer=2.45;
  } else {
    mission.fan(b,p,.16,9,9.6);
    mission.fan({x:b.x-2,y:b.y},p,.27,3,6.4);
    b.timer=1.7;
  }
}
