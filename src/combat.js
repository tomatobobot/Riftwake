import { BOSS_TIME, ENEMIES, FIELD, LOADOUTS, WAVES } from './mission.js';
import { sweptHitTime } from './swept-hit.js';

const {halfWidth:W,halfHeight:H} = FIELD;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const approach=(value,target,step)=>value+clamp(target-value,-step,step);
const MAX_PROJECTILES=740;

class Projectiles {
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

export class Mission {
  bullets=new Projectiles();
  enemies=[];
  effects=[];
  audio=[];
  nextId=0;

  constructor(profile) {
    this.loadout=LOADOUTS[profile.loadout] || LOADOUTS.focus;
    const upgrades=profile.upgrades;
    this.player={x:0,y:-8.5,hull:6,maxHull:6,shield:1+upgrades.shield,damage:1+upgrades.cannon*.18,bank:0,
      invuln:0,boost:0,cooldown:0,shieldImpact:null,shieldRefillAt:null,lastDamage:null};
    this.emp={left:1+upgrades.emp,cooldown:0,radius:7.4+upgrades.emp*.6};
    this.time=0;this.wave=0;this.score=0;this.salvage=0;this.kills=0;this.spawned=0;this.hits=0;
    this.boss=null;this.rescue=null;this.supply=null;this.marks={rescue:false,supply:false};
    this.status='playing';this.radio='';this.radioUntil=0;
  }

  setRadio(line,seconds=3.4) {this.radio=line;this.radioUntil=this.time+seconds;}
  flash(x,y,kind='hit',size=1) {
    if(this.effects.length>=48) this.effects.shift();
    const r=kind==='blast'?.46:kind==='emp'?.62:.23;
    this.effects.push({x,y,kind,size,age:r,life:r});
  }

  fire(x,y,angle,speed,owner,damage=1) {
    this.bullets.add({x,y,vx:Math.sin(angle)*speed,vy:Math.cos(angle)*speed,owner,damage,life:owner==='player'?1.8:6});
  }
  fan(source,target,spread,count,speed,owner='enemy') {
    const a=Math.atan2(target.x-source.x,target.y-source.y);
    for(let i=0;i<count;i++) this.fire(source.x,source.y,a+(i-(count-1)*.5)*spread,speed,owner);
  }
  move(input,dt) {
    const p=this.player,x=p.x;
    if(input.touch) {
      p.x=approach(p.x,input.touch.x,19*dt);p.y=approach(p.y,input.touch.y,19*dt);
    } else {
      const norm=Math.hypot(input.x || 0,input.y || 0) || 1;
      p.x+=(input.x || 0)*11.5*dt/norm;p.y+=(input.y || 0)*11.5*dt/norm;
    }
    p.x=clamp(p.x,-W+.43,W-.43);p.y=clamp(p.y,-H+.8,H-3.2);
    p.bank=approach(p.bank,clamp((p.x-x)/Math.max(dt,.001)*.052,-.58,.58),dt*4.4);
    p.invuln=Math.max(0,p.invuln-dt);p.boost=Math.max(0,p.boost-dt);
    this.emp.cooldown=Math.max(0,this.emp.cooldown-dt);
    p.cooldown-=dt;
    if(p.cooldown>0) return;
    const {angles,interval,damage}=this.loadout;
    p.cooldown+=interval*(p.boost>0?.7:1);
    for(let i=0;i<angles.length;i++) this.fire(p.x+(i-(angles.length-1)*.5)*.16,p.y+.74,angles[i],24,'player',damage*p.damage);
    this.audio.push('shot');
  }
  useEmp() {
    if(this.status!=='playing' || this.emp.left===0 || this.emp.cooldown>0) return false;
    const p=this.player,r=this.emp.radius;
    this.emp.left--;this.emp.cooldown=1.35;
    for(let i=this.bullets.active.length-1;i>=0;i--) {
      const b=this.bullets.active[i];
      if(b.owner!=='player' && distance(p,b)<r*1.25) this.bullets.remove(i);
    }
    for(const enemy of this.enemies) if(!enemy.dead && distance(p,enemy)<r) this.damageEnemy(enemy,54);
    for(const part of this.boss?.parts || []) if(!part.dead && !part.locked && distance(p,part)<r) this.damagePart(part,58);
    this.flash(p.x,p.y,'emp',r);this.audio.push('emp');return true;
  }

  spawn(type,x,y,drift=0) {
    const spec=ENEMIES[type];
    const enemy={...spec,id:++this.nextId,type,x,y,originX:x,maxHp:spec.hp,drift,clock:0,timer:spec.first,bank:0,dead:false};
    this.enemies.push(enemy);this.spawned++;return enemy;
  }
  spawnWave(kind,side) {
    if(kind==='line') {
      for(let i=0;i<5;i++) this.spawn('skimmer',side*(i-2)*2.35,13+i*.77,side);
    } else if(kind==='cross') {
      for(let i=0;i<5;i++) this.spawn('interceptor',side*(7.3-i*.76),12+i*.98,-side);
    } else if(kind==='turrets') {
      this.spawn('turret',side*4.4,13);this.spawn('turret',-side*3.8,15.6);
      for(let i=0;i<3;i++) this.spawn('skimmer',side*(i-1)*2.8,14+i,side);
    } else if(kind==='intercept') {
      for(let i=0;i<3;i++) {
        const enemy=this.spawn('interceptor',i===0?6.2:i===1?-5.7:2.3,10.8+i*.64,i===0?-1:1);
        enemy.huntsRescue=true;
      }
    } else {
      this.spawn('gunship',side*3.5,13);
      [0,1,2].forEach(i=>this.spawn('skimmer',side*(2.4-i*3.4),13.6+i*.73,-side));
    }
  }
  damageEnemy(enemy,amount) {
    enemy.hp-=amount;
    if(enemy.hp>0 || enemy.dead) return;
    enemy.dead=true;this.kills++;this.score+=enemy.bounty*10;this.salvage+=Math.round(enemy.bounty*.38);
    this.flash(enemy.x,enemy.y,'blast',enemy.radius);this.audio.push('blast');
  }
  damagePlayer(source) {
    const p=this.player;
    if(p.invuln>0 || this.status!=='playing') return false;
    this.hits++;p.invuln=.9;
    if(p.shield>0) {
      p.shield--;
      p.lastDamage='shield';
      p.shieldImpact={
        angle:source?Math.atan2(p.y-source.y,source.x-p.x):-Math.PI/2,at:this.time,broken:p.shield===0
      };
      this.audio.push(p.shield?'shieldHit':'shieldBreak');
    } else {
      p.hull--;
      p.lastDamage='hull';
      this.flash(p.x,p.y,p.hull?'hit':'blast',p.hull?1:2.3);
      this.audio.push('hurt');
      if(!p.hull) this.status='defeat';
    }
    return true;
  }
  updateEnemies(dt) {
    for(const e of this.enemies) {
      if(e.dead) continue;
      e.clock+=dt;e.timer-=dt;
      const beforeX=e.x;
      const drone=e.huntsRescue && this.rescue?.state==='flight'?this.rescue:null;
      if(e.type==='thief' && this.supply?.state==='falling') {
        e.x=approach(e.x,this.supply.x,dt*e.speed);e.y=approach(e.y,this.supply.y,dt*e.speed);
      } else if(drone) {
        e.x=approach(e.x,drone.x,dt*2.6);e.y=approach(e.y,drone.y,dt*2.6);
      } else {
        e.y-=e.speed*dt;
        if(e.type==='interceptor') e.x=clamp(e.originX+e.drift*e.clock*2.65,-W+.35,W-.35);
        else if(e.type==='skimmer') e.x=e.originX+Math.sin(e.clock*1.15)*e.drift*1.6;
        else if(e.type==='gunship') e.x=e.originX+Math.sin(e.clock*.8)*1.35;
      }
      e.bank=approach(e.bank,clamp((e.x-beforeX)/dt*.12,-.5,.5),dt*3.2);
      if(e.y<-H-2) {e.dead=true;continue;}
      if(e.y<=H-.8 && e.timer<=0 && (this.player.y<e.y-.65 || drone)) {
        const heavy=e.type==='gunship' || e.type==='turret';
        this.fan(e,drone || this.player,heavy?.2:.14,heavy?5:e.type==='interceptor'?2:1,heavy?7.3:8.8,drone?'hunter':'enemy');
        e.timer=e.interval;
      }
      if(e.type!=='turret' && distance(e,this.player)<e.radius*.7+.32) this.damagePlayer(e);
    }
    for(let i=this.enemies.length-1;i>=0;i--) if(this.enemies[i].dead) this.enemies.splice(i,1);
  }

  updateObjectives(dt) {
    const p=this.player;
    if(this.time>=27 && !this.rescue) {
      this.rescue={x:-4.3,y:10.5,hold:0,hp:3,state:'waiting',age:0};
      this.setRadio('靠近信标救援',4);
    }
    const rescue=this.rescue;
    if(rescue?.state==='waiting') {
      rescue.y-=2.05*dt;
      rescue.hold=distance(rescue,p)<2.25?rescue.hold+dt:Math.max(0,rescue.hold-dt*1.8);
      if(rescue.hold>=.48) {rescue.state='flight';rescue.age=0;this.setRadio('护送无人机');this.audio.push('pickup');}
      else if(rescue.y<-H-1) rescue.state='missed';
    } else if(rescue?.state==='flight') {
      rescue.age+=dt;rescue.y-=2.75*dt;rescue.x=approach(rescue.x,-6.8,dt*1.65);
      if(rescue.age>=3.15) {
        rescue.state='saved';this.marks.rescue=true;this.score+=1000;this.salvage+=95;
        this.setRadio('救援成功');this.audio.push('pickup');
      }
    }
    if(this.time>=52 && !this.supply) {
      const thief=this.spawn('thief',-5.6,13.5);
      this.supply={x:4.1,y:10.1,thief,state:'falling',age:0,claim:0};
      this.setRadio('靠近补给箱回收',4);
    }
    const drop=this.supply;
    if(drop?.state!=='falling') return;
    drop.age+=dt;drop.y-=2.1*dt;
    if(drop.age<.75) return;
    if(distance(drop,p)<1.28) {
      drop.state='taken';this.marks.supply=true;p.shield++;p.boost=8;this.salvage+=80;this.score+=820;
      p.shieldRefillAt=this.time;
      this.setRadio('护盾恢复 · 射速提升');this.audio.push('pickup');
    } else if(!drop.thief.dead && distance(drop,drop.thief)<1.15) {
      drop.claim+=dt;
      if(drop.claim>=2.6) {
        drop.state='stolen';drop.thief.dead=true;
        this.spawn('gunship',drop.x,Math.min(H+1,drop.y+4));
        this.setRadio('补给被夺');this.audio.push('warning');
      }
    } else if(drop.y<-H-1) drop.state='missed';
  }

  enterBoss() {
    this.boss={x:0,y:15,age:0,phase:1,timer:2.6,pattern:0,beam:null,parts:[
      {id:'port',offset:-2.1,x:-2.1,y:15,radius:1.0,hp:210,maxHp:210},
      {id:'starboard',offset:2.1,x:2.1,y:15,radius:1.0,hp:210,maxHp:210},
      {id:'core',offset:0,x:0,y:15,radius:1.24,hp:510,maxHp:510,locked:true}
    ]};
    this.setRadio('先击毁两侧炮舱',4);this.audio.push('warning');
  }
  damagePart(part,damage) {
    if(part.locked || part.dead) return;
    part.hp=Math.max(0,part.hp-damage);
    if(part.hp>0) return;
    part.dead=true;this.flash(part.x,part.y,'blast',2);this.audio.push('blast');
    this.score+=part.id==='core'?5800:1400;this.salvage+=part.id==='core'?210:62;
    if(part.id==='core') {this.status='victory';return;}
    if(this.boss.parts.slice(0,2).every(p=>p.dead)) {
      this.boss.phase=2;this.boss.parts[2].locked=false;this.boss.timer=1.1;this.boss.pattern=0;
      this.setRadio('核心暴露 · 躲避光束',4);this.audio.push('warning');
    }
  }
  updateBoss(dt) {
    const b=this.boss,p=this.player;
    b.age+=dt;b.timer-=dt;
    b.y=approach(b.y,7.8,dt*4.3);
    b.x=Math.sin(b.age*.49)*(b.phase===1?2.45:3.05);
    for(const part of b.parts) {part.x=b.x+part.offset;part.y=b.y+(part.id==='core'?.32:-.12);}
    if(b.beam) {
      const beam=b.beam;beam.age+=dt;
      if(beam.age>=beam.warning && beam.age<beam.warning+.46 && Math.abs(p.x-beam.x)<beam.width/2+.26 && p.y<b.y) {
        this.damagePlayer({x:beam.x,y:beam.from});
      }
      if(beam.age>=beam.warning+.46) b.beam=null;
    }
    if(b.timer>0 || b.y>10.4) return;
    b.pattern++;
    if(b.phase===1) {
      for(const part of b.parts.slice(0,2)) if(!part.dead) this.fan(part,p,.17,5,8.5);
      b.timer=2.05;
    } else if(b.pattern%2===1) {
      b.beam={x:clamp(p.x,-W+1.25,W-1.25),from:b.y,age:0,warning:1.4,width:2.45};
      this.audio.push('warning');b.timer=2.45;
    } else {
      this.fan(b,p,.16,9,9.6);
      this.fan({x:b.x-2,y:b.y},p,.27,3,6.4);
      b.timer=1.7;
    }
  }

  updateBullets(dt) {
    const p=this.player;
    for(let i=this.bullets.active.length-1;i>=0;i--) {
      const b=this.bullets.active[i],endX=b.x+b.vx*dt,endY=b.y+b.vy*dt;
      let victim=null,hit=Infinity;
      if(b.owner==='player') {
        for(const target of this.enemies) {
          if(target.dead || Math.abs(b.x-target.x)>target.radius+1 || Math.abs(b.y-target.y)>target.radius+1.5) continue;
          const t=sweptHitTime(b.x,b.y,endX,endY,target.x,target.y,target.radius,target.radius*.83);
          if(t<hit) {hit=t;victim=target;}
        }
        for(const part of this.boss?.parts || []) {
          if(part.dead) continue;
          const t=sweptHitTime(b.x,b.y,endX,endY,part.x,part.y,part.radius,part.radius*.77);
          if(t<hit) {hit=t;victim=part;}
        }
        if(victim) {
          if(victim.type) this.damageEnemy(victim,b.damage);else this.damagePart(victim,b.damage);
          if(this.effects.length<24) this.flash(endX,endY,victim.locked?'shield':'hit',.4);
        }
      } else {
        const rescue=this.rescue;
        if(b.owner==='hunter' && rescue?.state==='flight') {
          const t=sweptHitTime(b.x,b.y,endX,endY,rescue.x,rescue.y,.48,.53);
          if(t!==Infinity) {victim=rescue;hit=t;}
        }
        const t=sweptHitTime(b.x,b.y,endX,endY,p.x,p.y,.29,.36);
        if(t<hit) {victim=p;this.damagePlayer(b);}
        else if(victim===rescue && rescue) {
          rescue.hp--;
          if(!rescue.hp) {rescue.state='lost';this.flash(rescue.x,rescue.y,'blast',.9);this.setRadio('救援无人机失联');}
        }
      }
      b.life-=dt;
      if(victim || b.life<=0 || Math.abs(endX)>W+4 || Math.abs(endY)>H+5) this.bullets.remove(i);
      else {b.x=endX;b.y=endY;}
      if(this.status!=='playing') break;
    }
  }

  step(dt,input={}) {
    if(this.status!=='playing' || dt<=0) return;
    this.time+=dt;this.move(input,dt);
    while(this.wave<WAVES.length && this.time>=WAVES[this.wave][0]) {
      const [,kind,side]=WAVES[this.wave++];this.spawnWave(kind,side);
    }
    this.updateObjectives(dt);
    if(this.time>=BOSS_TIME && !this.boss) this.enterBoss();
    this.updateEnemies(dt);
    if(this.status!=='playing') return;
    if(this.boss) this.updateBoss(dt);
    if(this.status!=='playing') return;
    this.updateBullets(dt);
    for(let i=this.effects.length-1;i>=0;i--) {
      this.effects[i].age-=dt;if(this.effects[i].age<=0) this.effects.splice(i,1);
    }
  }

  report() {
    const victory=this.status==='victory';
    const markCount=Number(victory)+Number(this.marks.rescue)+Number(this.marks.supply);
    return {victory,markCount,score:this.score,salvage:Math.floor(this.salvage*(victory?1:.6)),kills:this.kills,
      hits:this.hits,time:this.time,rescue:this.marks.rescue,supply:this.marks.supply};
  }
}
