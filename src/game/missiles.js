import {approach, clamp, distance} from './math.js';
import {FIELD, MAX_PROJECTILES} from './rules.js';

const {halfWidth:W,halfHeight:H}=FIELD;
const LAUNCH_ANGLES=[-.84,-.41,.41,.84];
const LIFETIME=2.75;
const SEPARATION=.18;

function angleDelta(heading,current) {
  return Math.atan2(Math.sin(heading-current),Math.cos(heading-current));
}

function available(target) {
  return target && !target.dead && !target.locked && Math.abs(target.x)<=W+1.2 && Math.abs(target.y)<=H+1.1;
}

function acquire(mission,missile,assigned) {
  let choice=null,best=Infinity;
  for(const group of [mission.enemies,mission.boss?.parts ?? []]) {
    for(const target of group) {
      if(!available(target)) continue;
      const dx=target.x-missile.x,dy=target.y-missile.y;
      const range=Math.hypot(dx,dy);
      const angle=Math.abs(angleDelta(Math.atan2(dx,dy),missile.guidance.heading));
      if(range>22 || angle>1.8) continue;
      const preference=range+angle*6.5+(assigned?.has(target)?18:0);
      if(preference>=best) continue;
      best=preference;
      choice=target;
    }
  }
  return choice;
}

export function launchMissiles(mission) {
  if(mission.bullets.active.length+LAUNCH_ANGLES.length>MAX_PROJECTILES) return false;
  const p=mission.player,rank=mission.skill.rank;
  const assigned=new Set();
  for(const [i,heading] of LAUNCH_ANGLES.entries()) {
    const side=Math.sign(heading);
    const wing=i===0 || i===3;
    const x=p.x+side*(wing?.78:.47),y=p.y+(wing?.12:.32);
    const speed=10;
    const guidance={heading,speed,age:0,target:null,radius:1.23+rank*.13};
    const missile={
      x,y,vx:Math.sin(heading)*speed,vy:Math.cos(heading)*speed,owner:'player',
      damage:36+rank*6,style:'missile',life:LIFETIME,guidance
    };
    guidance.target=acquire(mission,missile,assigned);
    if(guidance.target) assigned.add(guidance.target);
    mission.bullets.add(missile);
  }
  mission.flash(p.x,p.y+.21,'missileLaunch',1);
  return true;
}

export function guideMissile(mission,missile,dt) {
  const flight=missile.guidance;
  flight.age+=dt;
  if(flight.age<SEPARATION) return;
  if(!available(flight.target)) flight.target=acquire(mission,missile);
  const desired=flight.target?Math.atan2(flight.target.x-missile.x,flight.target.y-missile.y):0;
  flight.heading+=clamp(angleDelta(desired,flight.heading),-4.4*dt,4.4*dt);
  flight.speed=approach(flight.speed,22,dt*19);
  missile.vx=Math.sin(flight.heading)*flight.speed;
  missile.vy=Math.cos(flight.heading)*flight.speed;
}

export function detonateMissile(mission,missile,victim,x,y) {
  const {radius}=missile.guidance,source={x,y};
  mission.flash(x,y,'missileBlast',radius);
  mission.audio.push('missileImpact');
  const secondaries=mission.enemies.filter(enemy=>enemy!==victim && !enemy.dead && distance(source,enemy)<radius);
  const parts=mission.boss?.parts.filter(part=>part!==victim && !part.dead && !part.locked && distance(source,part)<radius) ?? [];
  if(victim.type) mission.damageEnemy(victim,missile.damage);
  else mission.damagePart(victim,missile.damage);
  for(const enemy of secondaries) mission.damageEnemy(enemy,missile.damage*.43);
  for(const part of parts) mission.damagePart(part,missile.damage*.43);
}
