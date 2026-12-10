import {FIELD, MAX_PROJECTILES} from './rules.js';
import {sweptHitTime} from './swept-hit.js';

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
    this.free.push(removed);
  }
  clear() {while(this.active.length) this.remove(this.active.length-1);}
}

export function updateBullets(mission,dt) {
  const p=mission.player;
  for(let i=mission.bullets.active.length-1;i>=0;i--) {
    const b=mission.bullets.active[i],endX=b.x+b.vx*dt,endY=b.y+b.vy*dt;
    let victim=null,hit=Infinity;
    if(b.owner==='player') {
      for(const target of mission.enemies) {
        if(target.dead || Math.abs(b.x-target.x)>target.radius+1 || Math.abs(b.y-target.y)>target.radius+1.5) continue;
        const t=sweptHitTime(b.x,b.y,endX,endY,target.x,target.y,target.radius,target.radius*.83);
        if(t<hit) {hit=t;victim=target;}
      }
      for(const part of mission.boss?.parts || []) {
        if(part.dead) continue;
        const t=sweptHitTime(b.x,b.y,endX,endY,part.x,part.y,part.radius,part.radius*.77);
        if(t<hit) {hit=t;victim=part;}
      }
      if(victim) {
        if(victim.type) mission.damageEnemy(victim,b.damage);else mission.damagePart(victim,b.damage);
        if(mission.effects.length<24) mission.flash(endX,endY,victim.locked?'shield':'hit',.4);
      }
    } else {
      const rescue=mission.rescue;
      if(b.owner==='hunter' && rescue?.state==='flight') {
        const t=sweptHitTime(b.x,b.y,endX,endY,rescue.x,rescue.y,.48,.53);
        if(t!==Infinity) {victim=rescue;hit=t;}
      }
      const t=sweptHitTime(b.x,b.y,endX,endY,p.x,p.y,.29,.36);
      if(t<hit) {victim=p;mission.damagePlayer(b);}
      else if(victim===rescue && rescue) {
        rescue.hp--;
        if(!rescue.hp) {rescue.state='lost';mission.flash(rescue.x,rescue.y,'blast',.9);mission.setRadio('救援无人机失联');}
      }
    }
    b.life-=dt;
    if(victim || b.life<=0 || Math.abs(endX)>W+4 || Math.abs(endY)>H+5) mission.bullets.remove(i);
    else {b.x=endX;b.y=endY;}
    if(mission.status!=='playing') break;
  }
}
