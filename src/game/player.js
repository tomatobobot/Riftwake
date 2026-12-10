import {FIELD} from './rules.js';
import {approach, clamp, distance} from './math.js';

const {halfWidth:W,halfHeight:H}=FIELD;

export function createPlayer(upgrades) {
  return {
    x:0,y:-8.5,hull:6,maxHull:6,shield:1+upgrades.shield,damage:1+upgrades.cannon*.18,bank:0,
    invuln:0,boost:0,cooldown:0,shieldImpact:null,shieldRefillAt:null,lastDamage:null
  };
}

export function createEmp(upgrades) {
  return {left:1+upgrades.emp,cooldown:0,radius:7.4+upgrades.emp*.6};
}

export function move(mission,input,dt) {
  const p=mission.player,x=p.x;
  if(input.touch) {
    p.x=approach(p.x,input.touch.x,19*dt);p.y=approach(p.y,input.touch.y,19*dt);
  } else {
    const norm=Math.hypot(input.x || 0,input.y || 0) || 1;
    p.x+=(input.x || 0)*11.5*dt/norm;p.y+=(input.y || 0)*11.5*dt/norm;
  }
  p.x=clamp(p.x,-W+.43,W-.43);p.y=clamp(p.y,-H+.8,H-3.2);
  p.bank=approach(p.bank,clamp((p.x-x)/Math.max(dt,.001)*.052,-.58,.58),dt*4.4);
  p.invuln=Math.max(0,p.invuln-dt);p.boost=Math.max(0,p.boost-dt);
  mission.emp.cooldown=Math.max(0,mission.emp.cooldown-dt);
  p.cooldown-=dt;
  if(p.cooldown>0) return;
  const {angles,interval,damage}=mission.loadout;
  p.cooldown+=interval*(p.boost>0?.7:1);
  for(let i=0;i<angles.length;i++) mission.fire(p.x+(i-(angles.length-1)*.5)*.16,p.y+.74,angles[i],24,'player',damage*p.damage);
  mission.audio.push('shot');
}

export function useEmp(mission) {
  if(mission.status!=='playing' || mission.emp.left===0 || mission.emp.cooldown>0) return false;
  const p=mission.player,r=mission.emp.radius;
  mission.emp.left--;mission.emp.cooldown=1.35;
  for(let i=mission.bullets.active.length-1;i>=0;i--) {
    const b=mission.bullets.active[i];
    if(b.owner!=='player' && distance(p,b)<r*1.25) mission.bullets.remove(i);
  }
  for(const enemy of mission.enemies) if(!enemy.dead && distance(p,enemy)<r) mission.damageEnemy(enemy,54);
  for(const part of mission.boss?.parts || []) if(!part.dead && !part.locked && distance(p,part)<r) mission.damagePart(part,58);
  mission.flash(p.x,p.y,'emp',r);mission.audio.push('emp');return true;
}

export function damagePlayer(mission,source) {
  const p=mission.player;
  if(p.invuln>0 || mission.status!=='playing') return false;
  mission.hits++;p.invuln=.9;
  if(p.shield>0) {
    p.shield--;
    p.lastDamage='shield';
    p.shieldImpact={
      angle:source?Math.atan2(p.y-source.y,source.x-p.x):-Math.PI/2,at:mission.time,broken:p.shield===0
    };
    mission.audio.push(p.shield?'shieldHit':'shieldBreak');
  } else {
    p.hull--;
    p.lastDamage='hull';
    mission.flash(p.x,p.y,p.hull?'hit':'blast',p.hull?1:2.3);
    mission.audio.push('hurt');
    if(!p.hull) mission.status='defeat';
  }
  return true;
}
