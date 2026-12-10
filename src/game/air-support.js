import {FIELD, PROJECTILE_LIFE} from './rules.js';
import {clamp} from './math.js';

const W=FIELD.halfWidth;
const MODULE_DEFLECTION={radius:.89,damage:16};

function aim(mission,x,y) {
  let best=Infinity,target=null;
  const candidates=[mission.enemies,mission.structures];
  for(const list of candidates) for(const object of list) {
    if(object.dead || object.locked || object.y<=y+.25 || object.y>FIELD.halfHeight+2) continue;
    const distance=Math.hypot(object.x-x,object.y-y);
    if(distance>=best) continue;
    best=distance;
    target=object;
  }
  return target?Math.atan2(target.x-x,target.y-y):0;
}

export function wingPositions(player) {
  const center=clamp(player.x,-W+1.76,W-1.76);
  return [-1,1].map(side=>({x:center+side*1.38,y:player.y-.63}));
}

export function updateWingmen(mission,dt) {
  const p=mission.player,wingmen=p.wingmen;
  if(!wingmen) return;
  wingmen.left-=dt;
  if(wingmen.left<=0) {
    p.wingmen=null;
    return;
  }
  wingmen.fireIn-=dt;
  if(wingmen.fireIn>0) return;
  wingmen.fireIn+=.42;
  for(const {x,y} of wingPositions(p)) mission.fire(x,y+.4,aim(mission,x,y),25,'player',wingmen.damage,'wingmen');
  mission.audio.push('wingShot');
}

export function reflectBullet(mission,bullet,endX,endY) {
  const p=mission.player;
  const linked=p.combatModule==='counterPulse';
  const passive=linked && !p.phase && !p.invuln && p.counterModuleCooldown===0;
  const field=p.counter ?? (passive?MODULE_DEFLECTION:null);
  if(!field) return false;
  const dx=endX-bullet.x,dy=endY-bullet.y;
  const length=dx*dx+dy*dy;
  const closest=length?clamp(((p.x-bullet.x)*dx+(p.y-bullet.y)*dy)/length,0,1):0;
  const x=bullet.x+dx*closest,y=bullet.y+dy*closest;
  if(Math.hypot(x-p.x,y-p.y)>field.radius) return false;
  const heading=aim(mission,x,y);
  Object.assign(bullet,{
    x,y,vx:Math.sin(heading)*26,vy:Math.cos(heading)*26,owner:'player',
    damage:field.damage,style:'counter',life:PROJECTILE_LIFE.player,grazed:false,guidance:null
  });
  if(linked) p.pulseSpreadReady=true;
  if(field===MODULE_DEFLECTION) p.counterModuleCooldown=5.8;
  if(mission.effects.length<32) mission.flash(x,y,'counterSpark',.57,Math.atan2(-bullet.vy,bullet.vx));
  mission.audio.push('counterHit');
  return true;
}
