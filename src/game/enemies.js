import {ENEMIES, FIELD} from './rules.js';
import {moveEnemy, protectedBy} from './enemy-flight.js';
import {dropBonusSupply, dropPickup} from './pickups.js';
import {earnExperience} from './flight-level.js';
import {sweptEllipseTime} from './swept-hit.js';

const {halfWidth:W,halfHeight:H}=FIELD;

export function spawn(mission,type,x,y,drift=0) {
  const spec=ENEMIES[type],tier=Math.min(mission.stage-1,3);
  const hp=Math.round(spec.hp*(mission.operation?.enemyArmor ?? 1+tier*.16));
  const cadence=mission.operation?.cadence ?? 1-tier*.055;
  const enemy={...spec,hp,maxHp:hp,interval:spec.interval*cadence,
    id:++mission.nextId,type,x,y,originX:x,drift,side:Math.sign(x || drift) || 1,clock:0,phase:'entry',phaseAge:0,passes:0,
    vx:0,vy:0,heading:Math.PI,timer:spec.first,bank:0,dead:false};
  mission.enemies.push(enemy);mission.spawned++;return enemy;
}

function spawnFlankers(mission,side) {
  mission.spawn('flanker',side*8.3,8.85);
  mission.spawn('flanker',-side*8.35,10.6);
}

export function updateFlankPressure(mission,dt) {
  const pressure=mission.flankPressure;
  if(!pressure?.left || mission.time>=mission.route.bossTime-6) return;
  const {x,y}=mission.player;
  if(pressure.anchor===null || Math.abs(x-pressure.anchor)>1.35) {
    pressure.anchor=x;
    pressure.held=0;
  }
  pressure.held+=dt;
  const low=mission.operation && mission.stage>=3 && y<-7.85;
  pressure.low=low?pressure.low+dt:0;
  const intercept=pressure.low>=5.6 && !mission.challenge;
  if(mission.time<pressure.nextAt || !intercept && pressure.held<4.3) return;
  if(mission.enemies.some(enemy=>enemy.type==='flanker' && enemy.phase!=='breakaway')) return;

  const side=Math.sign(x) || (pressure.left%2===0?1:-1);
  if(intercept) {
    mission.spawn('flanker',side*8.3,-10.65).lowIntercept=true;
    mission.spawn('flanker',-side*8.9,-9.95).lowIntercept=true;
  } else {
    spawnFlankers(mission,side);
  }
  pressure.left--;
  pressure.held=0;
  pressure.low=0;
  pressure.nextAt=mission.time+15;
  mission.setRadio(intercept?'低空侧翼截击':'侧翼来袭',1.8);
  mission.audio.push('warning');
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
  } else if(kind==='flank') {
    spawnFlankers(mission,side);
    for(let i=0;i<3;i++) mission.spawn('skimmer',(i-1)*2.15,13+i*.83,side);
  } else if(kind==='dive') {
    mission.spawn('diver',side*3.8,12.6);
    mission.spawn('diver',-side*5.5,16.2);
    mission.spawn('interceptor',side*5.9,13.5,-side);
    mission.spawn('skimmer',-side,13.65,side);
  } else if(kind==='guard') {
    const guard=mission.spawn('warden',side*1.9,13.2);
    for(const wing of [-1,1]) {
      const escort=mission.spawn('raider',guard.x+wing*1.85,12.7,wing);
      escort.guard=guard;
    }
    mission.spawn('skimmer',-side*4.9,14.6,side);
  } else if(kind==='weavers') {
    for(let i=0;i<3;i++) mission.spawn('weaver',side*(i-1)*3.15,12.5+i*.9,side);
    mission.spawn('interceptor',side*5.4,14.9,-side);
    mission.spawn('skimmer',-side*5.1,14.3,side);
  } else if(kind==='siege') {
    mission.spawn('siege',side*3.7,12.2);
    for(const wing of [-1,1]) mission.spawn('skimmer',side*2+wing*1.7,13.15,wing);
    mission.spawn('raider',-side*4.1,13.85,side);
  } else if(kind==='blockade') {
    mission.spawn('turret',side*4.8,12.4);
    mission.spawn('turret',-side*4.7,15.4);
    mission.spawn('carrier',side*1.8,13.5);
    mission.spawn('skimmer',-side*2.3,13,side);
  } else if(kind==='needles') {
    mission.spawn('needle',side*3.7,13);
    mission.spawn('needle',-side*2.7,14.6);
    for(let i=0;i<2;i++) mission.spawn('skimmer',side*(i-1)*1.6,14.1+i*.9);
  } else if(kind==='mirrors') {
    for(let i=0;i<4;i++) mission.spawn('mirror',(i%2===0?side:-side)*(2.4+i*.83),12.2+i*.86,side);
  } else if(kind==='bastions') {
    const escort=mission.spawn('warden',side*2,13.7);
    const capital=mission.spawn('bastion',side*3.2,12.5);
    capital.guard=escort;
    mission.spawn('raider',-side*3.1,13.8,-side);
    mission.spawn('skimmer',-side*5.4,12.6,side);
  } else if(kind==='spectra') {
    mission.spawn('trident',side*4.7,12.5);
    mission.spawn('fracture',-side*3.6,12.9,side);
    mission.spawn('fracture',side*1.3,14.1,-side);
    mission.spawn('skimmer',-side*1.6,13.4,side);
  } else if(kind==='relays') {
    mission.spawn('relay',side*3.55,13.1);
    mission.spawn('fracture',-side*2.4,13.7,side);
    mission.spawn('raider',-side*4.8,14.5,-side);
    mission.spawn('skimmer',side*1.4,12.8,side);
  } else if(kind==='gates') {
    mission.spawn('gate',side*3.1,13.1);
    mission.spawn('trident',-side*4.1,13.7);
    mission.spawn('needle',side*5.4,14.3);
  } else if(kind==='dustRaid') {
    mission.spawn('trident',side*4.9,12.5);
    mission.spawn('trident',-side*4.25,14.6);
    mission.spawn('fracture',side*1.1,13.2,-side);
    mission.spawn('fracture',-side*1.7,15.6,side);
  } else if(kind==='marsConvoy') {
    mission.spawn('gate',side*2.8,13.8,side);
    mission.spawn('relay',-side*3.7,14.6);
    mission.spawn('fracture',side*4.2,12.7,-side);
    mission.spawn('skimmer',-side*1.8,12.7,side);
  } else if(kind==='icePatrol') {
    mission.spawn('spider',side*2.6,12.6,-side);
    mission.spawn('spider',-side*3.45,14.45,side);
    mission.spawn('skimmer',-side*1.05,13,side);
    mission.spawn('interceptor',side*5.18,15.15,-side);
  } else if(kind==='dockGuard') {
    mission.spawn('magnetar',side*3.85,12.9);
    mission.spawn('spider',-side*2.5,13.7,side);
    mission.spawn('interceptor',side*1.4,13.25,-side);
    mission.spawn('skimmer',-side*5.3,14.8,side);
  } else if(kind==='courier') {
    const courier=mission.spawn('thief',side*5.85,11.4);
    courier.cargo='splitCell';
    courier.interval=0;
    mission.spawn('interceptor',side*2.45,12.9,-side);
    mission.setRadio('拦截运货机 · 散射晶片',3);
    mission.audio.push('warning');
  } else {
    mission.spawn('gunship',side*3.5,13);
    [0,1,2].forEach(i=>mission.spawn('skimmer',side*(2.4-i*3.4),13.6+i*.73,-side));
  }
}

export function damageEnemy(mission,enemy,amount) {
  const guard=protectedBy(enemy);
  if(guard) {
    amount*=.38;
    enemy.shieldHitAt=mission.time;
  }
  enemy.hp-=amount;
  if(enemy.hp>0 || enemy.dead) return;
  enemy.dead=true;mission.kills++;mission.score+=enemy.bounty*10;
  earnExperience(mission,enemy.bounty);
  dropPickup(mission,enemy);
  if(enemy.cargo) {
    dropBonusSupply(mission,enemy,enemy.cargo);
    mission.setRadio('货物掉落 · 飞近拾取',2.3);
  }
  if(enemy.type==='turret') mission.flash(enemy.x,enemy.y,'blast',enemy.radius);
  else mission.destroyAircraft(enemy,enemy.radius);
  mission.audio.push('blast');
}

function collideAirframes(mission,enemy,fromX,fromY,playerFromX,playerFromY) {
  const p=mission.player;
  if(enemy.type==='turret') return;
  const halfX=enemy.radius*.86+p.hitbox*.56;
  const halfY=enemy.radius*.86+p.hitbox*.72;
  const endX=enemy.x-p.x,endY=enemy.y-p.y;
  if(enemy.ramming) {
    enemy.ramming=(endX/halfX)**2+(endY/halfY)**2<=1;
    return;
  }
  if(p.phase || p.invuln>0 || mission.status!=='playing') return;
  const startX=fromX-playerFromX,startY=fromY-playerFromY;
  const t=sweptEllipseTime(startX,startY,endX,endY,halfX,halfY);
  if(t===Infinity) return;

  const dx=startX+(endX-startX)*t,dy=startY+(endY-startY)*t;
  if(!mission.damagePlayer({x:p.x+dx,y:p.y+dy})) return;
  enemy.ramming=(endX/halfX)**2+(endY/halfY)**2<=1;
  enemy.hitAt=mission.time;
  enemy.hitSide=Math.sign(-dx) || 1;
  const x=playerFromX+(p.x-playerFromX)*t+dx*.5;
  const y=playerFromY+(p.y-playerFromY)*t+dy*.5;
  mission.flash(x,y,'impact',1.06,Math.atan2(-dy,dx));
}

export function updateEnemies(mission,dt,playerFromX=mission.player.x,playerFromY=mission.player.y) {
  for(const e of mission.enemies) {
    if(e.dead) continue;
    const {x,y}=e;
    e.clock+=dt;e.phaseAge+=dt;e.timer-=dt;
    const drone=e.huntsRescue && mission.rescue?.state==='flight'?mission.rescue:null;
    moveEnemy(mission,e,drone,dt);
    collideAirframes(mission,e,x,y,playerFromX,playerFromY);
    if(e.y<-H-2 || e.phase==='breakaway' && (Math.abs(e.x)>W+1.8 || e.y>H+2.4)) {
      e.dead=true;
      if(e.cargo) {
        mission.spawn('warden',e.side*3.95,13.2);
        mission.setRadio('运货机逃脱 · 护盾舰增援',2.5);
        mission.audio.push('warning');
      }
      continue;
    }
    const fires=e.interval>0 && e.phase!=='sidestep';
    if(fires && e.y<=H-.8 && e.timer<=0 && (mission.player.y<e.y-.65 || drone)) {
      const heavy=e.type==='gunship' || e.type==='turret' || e.type==='carrier' || e.type==='bastion' || e.type==='gate';
      const count=heavy?5:e.type==='raider'?3:e.type==='interceptor' || e.type==='mirror'?2:1;
      mission.fan(e,drone || mission.player,heavy?.2:.14,count,heavy?7.3:8.8,drone?'hunter':'enemy');
      if((e.type==='carrier' || e.type==='bastion' || e.type==='gate') && !e.deployed && e.y>3.5) {
        e.deployed=true;
        const type=e.type==='gate'?'fracture':e.type==='bastion'?'mirror':'skimmer';
        for(const side of [-1,1]) {
          const craft=mission.spawn(type,e.x+side,e.y-.37,side);
          if(e.type==='gate') craft.guard=e;
        }
      }
      e.timer=e.interval;
    }
  }
  for(let i=mission.enemies.length-1;i>=0;i--) if(mission.enemies[i].dead) mission.enemies.splice(i,1);
}
