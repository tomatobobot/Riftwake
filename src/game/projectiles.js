import {FIELD, MAX_PROJECTILES} from './rules.js';
import {graze} from './player.js';
import {reflectBullet} from './air-support.js';
import {protectedBy} from './enemy-flight.js';
import {sweptHitTime} from './swept-hit.js';
import {detonateMissile, guideMissile} from './missiles.js';
import {guideEnemyMissile} from './enemy-missiles.js';
import {hitWithRail} from './weapons.js';

const {halfWidth:W,halfHeight:H}=FIELD;

export class Projectiles {
  active=[];
  free=[];
  add(data) {
    if(this.active.length>=MAX_PROJECTILES) return;
    this.active.push(Object.assign(this.free.pop() || {},data));
  }
  remove(index) {
    const removed=this.active[index],tail=this.active.pop();
    if(index<this.active.length) this.active[index]=tail;
    removed.guidance=null;
    removed.pierce=null;
    this.free.push(removed);
  }
  clear() {while(this.active.length) this.remove(this.active.length-1);}
}

export function updateBullets(mission,dt) {
  const p=mission.player;
  const structures=mission.structures;
  for(let i=mission.bullets.active.length-1;i>=0;i--) {
    const b=mission.bullets.active[i];
    if(b.guidance) {
      if(b.owner==='player') guideMissile(mission,b,dt);
      else guideEnemyMissile(mission,b,dt);
    }
    const endX=b.x+b.vx*dt,endY=b.y+b.vy*dt;
    let victim=null,hit=Infinity,stopped=false;
    if(b.pierce) {
      stopped=hitWithRail(mission,b,endX,endY);
    } else if(b.owner==='player') {
      for(const target of mission.enemies) {
        if(target.dead || Math.abs(b.x-target.x)>target.radius+1 || Math.abs(b.y-target.y)>target.radius+1.5) continue;
        const t=sweptHitTime(b.x,b.y,endX,endY,target.x,target.y,target.radius,target.radius*.83);
        if(t<hit) {hit=t;victim=target;}
      }
      for(const part of structures) {
        if(part.dead) continue;
        const t=sweptHitTime(b.x,b.y,endX,endY,part.x,part.y,part.radius,part.radius*.77);
        if(t<hit) {hit=t;victim=part;}
      }
      if(victim && b.guidance) {
        detonateMissile(mission,b,victim,b.x+(endX-b.x)*hit,b.y+(endY-b.y)*hit);
      } else if(victim) {
        const plated=victim.locked || protectedBy(victim);
        if(victim.type) mission.damageEnemy(victim,b.damage);else mission.damagePart(victim,b.damage);
        if(!victim.dead) {
          const x=b.x+(endX-b.x)*hit,y=b.y+(endY-b.y)*hit;
          if(victim.type) {
            victim.hitAt=mission.time;
            victim.hitSide=Math.sign(x-victim.x || b.vx) || 1;
          }
          if(mission.effects.length<32) {
            mission.flash(x,y,plated?'shield':'impact',b.style==='overdrive'?.77:.53,Math.atan2(-b.vy,b.vx));
          }
          mission.audio.push(plated?'armor':'impact');
        }
      }
    } else {
      if(reflectBullet(mission,b,endX,endY)) continue;
      const rescue=mission.rescue;
      if(b.owner==='hunter' && rescue?.state==='flight') {
        const t=sweptHitTime(b.x,b.y,endX,endY,rescue.x,rescue.y,.48,.53);
        if(t!==Infinity) {victim=rescue;hit=t;}
      }
      const t=p.phase?Infinity:sweptHitTime(b.x,b.y,endX,endY,p.x,p.y,.29*p.hitbox,.36*p.hitbox);
      if(t<hit) {
        victim=p;
        const damaged=mission.damagePlayer(b,b.damage);
        if(damaged && b.guidance) {
          mission.flash(b.x+(endX-b.x)*t,b.y+(endY-b.y)*t,'missileBlast',b.damage>1?1.03:.65);
          mission.audio.push('missileImpact');
        }
      }
      else if(victim===rescue && rescue) {
        rescue.hp--;
        if(!rescue.hp) {rescue.state='lost';mission.flash(rescue.x,rescue.y,'blast',.9);mission.setRadio('救援无人机失联');}
      }
      if(!victim && !b.grazed && !p.phase && p.invuln<=0 && p.overdrive<=0 &&
        (endX-p.x)*b.vx+(endY-p.y)*b.vy>=0 &&
        sweptHitTime(b.x,b.y,endX,endY,p.x,p.y,.77,.83)!==Infinity) {
        graze(mission,b,endX,endY);
      }
    }
    b.life-=dt;
    if(victim || stopped || b.life<=0 || Math.abs(endX)>W+4 || Math.abs(endY)>H+5) mission.bullets.remove(i);
    else {b.x=endX;b.y=endY;}
    if(mission.status!=='playing') break;
  }
}
