import {ENEMIES, FIELD} from './rules.js';
import {approach, clamp, distance} from './math.js';
import {dropPickup} from './pickups.js';

const {halfWidth:W,halfHeight:H}=FIELD;

export function spawn(mission,type,x,y,drift=0) {
  const spec=ENEMIES[type];
  const enemy={...spec,id:++mission.nextId,type,x,y,originX:x,maxHp:spec.hp,drift,clock:0,timer:spec.first,bank:0,dead:false};
  mission.enemies.push(enemy);mission.spawned++;return enemy;
}

export function spawnWave(mission,kind,side) {
  if(kind==='line') {
    for(let i=0;i<5;i++) mission.spawn('skimmer',side*(i-2)*2.35,13+i*.77,side);
  } else if(kind==='cross') {
    for(let i=0;i<5;i++) mission.spawn('interceptor',side*(7.3-i*.76),12+i*.98,-side);
  } else if(kind==='turrets') {
    mission.spawn('turret',side*4.4,13);mission.spawn('turret',-side*3.8,15.6);
    for(let i=0;i<3;i++) mission.spawn('skimmer',side*(i-1)*2.8,14+i,side);
  } else if(kind==='intercept') {
    for(let i=0;i<3;i++) {
      const enemy=mission.spawn('interceptor',i===0?6.2:i===1?-5.7:2.3,10.8+i*.64,i===0?-1:1);
      enemy.huntsRescue=true;
    }
  } else if(kind==='pincer') {
    for(const flank of [-1,1]) {
      for(let i=0;i<2;i++) {
        const delay=flank===side?0:.86;
        mission.spawn('interceptor',flank*(7.15-i*.87),12.7+i*.9+delay,-flank);
      }
    }
    mission.spawn('skimmer',side*1.9,14.1,side);
  } else if(kind==='wedge') {
    mission.spawn('gunship',side*1.15,13.15);
    mission.spawn('skimmer',-side*2.1,12.5,side);
    mission.spawn('skimmer',side*3.9,12.5,-side);
    mission.spawn('interceptor',-side*5.9,14.5,side);
  } else if(kind==='zipper') {
    for(let i=0;i<5;i++) {
      const flank=i%2===0?side:-side;
      mission.spawn(i%2===0?'raider':'interceptor',flank*(6.1-i*.56),12.6+i*.78,-flank);
    }
  } else if(kind==='blockade') {
    mission.spawn('turret',side*4.8,12.4);
    mission.spawn('turret',-side*4.7,15.4);
    mission.spawn('carrier',side*1.8,13.5);
    mission.spawn('skimmer',-side*2.3,13,side);
  } else {
    mission.spawn('gunship',side*3.5,13);
    [0,1,2].forEach(i=>mission.spawn('skimmer',side*(2.4-i*3.4),13.6+i*.73,-side));
  }
}

export function damageEnemy(mission,enemy,amount) {
  enemy.hp-=amount;
  if(enemy.hp>0 || enemy.dead) return;
  enemy.dead=true;mission.kills++;mission.score+=enemy.bounty*10;mission.salvage+=Math.round(enemy.bounty*.38);
  dropPickup(mission,enemy);
  mission.flash(enemy.x,enemy.y,'blast',enemy.radius);mission.audio.push('blast');
}

export function updateEnemies(mission,dt) {
  for(const e of mission.enemies) {
    if(e.dead) continue;
    e.clock+=dt;e.timer-=dt;
    const beforeX=e.x;
    const drone=e.huntsRescue && mission.rescue?.state==='flight'?mission.rescue:null;
    if(e.type==='thief' && mission.supply?.state==='falling') {
      e.x=approach(e.x,mission.supply.x,dt*e.speed);e.y=approach(e.y,mission.supply.y,dt*e.speed);
    } else if(drone) {
      e.x=approach(e.x,drone.x,dt*2.6);e.y=approach(e.y,drone.y,dt*2.6);
    } else {
      e.y-=e.speed*dt;
      if(e.type==='interceptor') e.x=clamp(e.originX+e.drift*e.clock*2.65,-W+.35,W-.35);
      else if(e.type==='skimmer') e.x=e.originX+Math.sin(e.clock*1.15)*e.drift*1.6;
      else if(e.type==='gunship') e.x=e.originX+Math.sin(e.clock*.8)*1.35;
      else if(e.type==='raider') e.x=clamp(e.originX+e.drift*(2.2*e.clock+1.22*Math.sin(e.clock*3.3)),-W+.38,W-.38);
    }
    e.bank=approach(e.bank,clamp((e.x-beforeX)/dt*.12,-.5,.5),dt*3.2);
    if(e.y<-H-2) {e.dead=true;continue;}
    if(e.y<=H-.8 && e.timer<=0 && (mission.player.y<e.y-.65 || drone)) {
      const heavy=e.type==='gunship' || e.type==='turret' || e.type==='carrier';
      const count=heavy?5:e.type==='raider'?3:e.type==='interceptor'?2:1;
      mission.fan(e,drone || mission.player,heavy?.2:.14,count,heavy?7.3:8.8,drone?'hunter':'enemy');
      if(e.type==='carrier' && !e.deployed && e.y>3.5) {
        e.deployed=true;
        mission.spawn('skimmer',e.x-1,e.y-.37,-1);
        mission.spawn('skimmer',e.x+1,e.y-.37,1);
      }
      e.timer=e.interval;
    }
    if(e.type!=='turret' && distance(e,mission.player)<e.radius*.7+.32*mission.player.hitbox) mission.damagePlayer(e);
  }
  for(let i=mission.enemies.length-1;i>=0;i--) if(mission.enemies[i].dead) mission.enemies.splice(i,1);
}
