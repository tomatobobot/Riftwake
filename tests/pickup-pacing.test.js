import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mission} from '../src/game/mission.js';
import {blankProfile} from '../src/game/progress.js';
import {MAX_SHIELD, MAX_SKILL_CHARGES, PICKUP_SPRITE_SIZE} from '../src/game/equipment.js';
import {guideEnemyMissile} from '../src/game/enemy-missiles.js';

const start=()=>new Mission(blankProfile());
const consumable=item=>!item.pair && item.kind!=='skill' && item.kind!=='airframe';

function kill(g) {
  const enemy=g.spawn('skimmer',0,6);
  g.damageEnemy(enemy,enemy.hp);
}

test('loot opportunities are spread out by kill count, with one module choice',()=>{
  const g=start();
  const schedule={consumables:[],skill:[],airframe:[],modules:[]};
  for(let i=0;i<80;i++) {
    kill(g);
    for(const item of g.pickups) {
      const kind=item.pair?'modules':consumable(item)?'consumables':item.kind;
      schedule[kind].push(g.kills);
    }
    g.pickups.length=0;
  }
  assert.deepEqual(schedule,{
    consumables:[10,18,26,34,42,50,58,66,74],
    skill:[3,15,37,62],
    airframe:[6,23,46],
    modules:[30,30]
  });
});

test('uncollected consumables stay capped at two without blocking rare drops',()=>{
  const g=start();
  for(let i=0;i<62;i++) {
    kill(g);
    assert.ok(g.pickups.filter(consumable).length<=2);
  }
  assert.equal(g.pickups.filter(consumable).length,2);
  assert.equal(g.pickups.filter(item=>item.kind==='skill').length,4);
  assert.equal(g.pickups.filter(item=>item.kind==='airframe').length,3);
  assert.equal(g.pickups.filter(item=>item.pair).length,2);
});

test('a fresh airframe drop is collected on sprite contact outside the old center radius',()=>{
  const g=start(),p=g.player;
  for(let i=0;i<6;i++) kill(g);
  const item=g.pickups.find(item=>item.kind==='airframe');
  p.x=1.72;
  p.y=item.y;
  g.step(1/60);
  assert.equal(p.aircraft,'scout');
  assert.equal(g.pickups.length,0);
  assert.ok(g.audio.includes('levelUp'));
});

test('flight collects a falling pickup grazed between two fixed steps',()=>{
  const g=start(),p=g.player;
  const radius=p.pickupRadius+PICKUP_SPRITE_SIZE*.5;
  p.x=radius-.005;
  p.y=-6.25;
  p.phase={x:0,y:1,left:.2,duration:.2};
  const item={kind:'rapid',x:0,y:-6,age:0,drift:0};
  g.pickups.push(item);
  g.step(1/60);
  assert.ok(Math.hypot(p.x,p.y-item.y)>radius);
  assert.ok(Math.hypot(p.x,-6.25+6)>radius);
  assert.equal(g.pickups.length,0);
  assert.equal(p.boost,6.5);
});

test('capped supplies are collected once and preserve each resource cap',()=>{
  const g=start(),p=g.player;
  p.shield=MAX_SHIELD;
  g.skill.left=MAX_SKILL_CHARGES;
  for(const kind of ['repair','shield','charge']) {
    g.pickups.push({kind,x:p.x,y:p.y,age:0,drift:0});
  }
  g.step(1/60);
  assert.equal(g.pickups.length,0);
  assert.deepEqual([p.hull,p.shield,g.skill.left],[p.maxHull,MAX_SHIELD,MAX_SKILL_CHARGES]);
  g.step(1/60);
  assert.equal(g.audio.filter(sound=>sound==='pickup').length,3);
});

test('drops from enemies outside the flight area can be collected at the edge',()=>{
  const g=start(),p=g.player;
  g.kills=9;
  const enemy=g.spawn('skimmer',-9.5,-12.6);
  g.damageEnemy(enemy,enemy.hp);
  p.x=-7.17;
  p.y=-11.2;
  g.step(1/60);
  assert.equal(g.pickups.length,0);
  assert.equal(p.boost,6.5);
});

test('an armored cache releases one shield cell on destruction within the existing supply cap',()=>{
  const g=new Mission({...blankProfile(),route:'glacier'}),p=g.player;
  g.time=g.route.bossTime*g.route.cache.at;
  g.updateObjectives(0);
  assert.ok(g.structures.includes(g.cache));
  g.pickups.push({kind:'rapid',x:0,y:0,age:0},{kind:'repair',x:0,y:0,age:0});
  const {cache}=g;
  cache.y=2;
  g.fire(cache.x,0,0,20,'player',cache.hp);
  g.updateBullets(.15);
  assert.ok(cache.dead);
  g.damagePart(cache,cache.maxHp);
  assert.deepEqual(g.pickups.map(item=>item.kind),['repair','shieldCell']);
  p.x=cache.x;
  p.y=cache.y;
  p.shield=1;
  g.step(1/60);
  assert.equal(p.shield,3);
});

test('orbit consumables charge rail, prime three pulse bursts and break missile guidance on contact',()=>{
  const g=new Mission({...blankProfile(),route:'orbit'}),p=g.player;
  const source=g.spawn('magnetar',0,5);
  g.enemyMissileLock={source,left:.5};
  const missile={x:0,y:3,guidance:{age:0,tracking:true,heading:Math.PI,speed:8}};
  for(const kind of ['capacitor','splitCell','decoy']) {
    g.pickups.push({kind,x:p.x,y:p.y,age:0});
  }
  g.step(1/60);
  assert.deepEqual([p.weapons.rail.cooldown,p.railBoost,p.splitBursts,p.decoy],[0,6,3,8]);
  assert.equal(g.enemyMissileLock,null);
  guideEnemyMissile(g,missile,1/60);
  assert.equal(missile.guidance.tracking,false);
  g.move({},1/60);
  assert.equal(p.splitBursts,2);
  assert.equal(g.bullets.active.filter(b=>b.style==='pulse').length,4);
  assert.equal(g.bullets.active.filter(b=>b.style==='rail').length,1);
});
