import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mission} from '../src/game/mission.js';
import {AIRCRAFT} from '../src/game/equipment.js';
import {ROUTES} from '../src/game/routes.js';
import {buildExpedition} from '../src/game/expedition.js';
import {EXPEDITION_LENGTH} from '../src/game/rules.js';
import {blankProfile,loadProfile} from '../src/game/progress.js';
import {earnExperience} from '../src/game/flight-level.js';
import {equipSkill} from '../src/game/skills.js';
import {updatePickups} from '../src/game/pickups.js';

const create=route=>new Mission({...blankProfile(),route});
const airframes=g=>g.pickups.filter(item=>item.kind==='airframe');
function destroy(g,count,x=2.8,y=-4) {
  for(let i=0;i<count;i++) {
    const enemy=g.spawn('skimmer',x,y);
    g.damageEnemy(enemy,enemy.hp);
  }
}
function collect(g,item) {
  g.player.x=item.x;
  g.player.y=item.y;
  updatePickups(g,.21);
}

test('takeoff starts in the Sea Eagle and the first dropped refit requires collection',()=>{
  const profile=loadProfile({getItem:()=>JSON.stringify({aircraft:'heavy',upgrades:{cannon:1}})});
  const g=new Mission(profile),p=g.player;
  assert.equal(p.aircraft,'player');
  assert.equal(p.damage,1.18);

  destroy(g,5);
  assert.equal(airframes(g).length,0);
  const enemy=g.spawn('skimmer',2.8,-4);
  g.fire(enemy.x,enemy.y-1.08,0,24,'player',99);
  for(let i=0;i<4;i++) g.updateBullets(1/60);
  const [item]=airframes(g);
  assert.equal(item.airframe,'scout');
  assert.equal(g.kills,6);
  assert.equal(p.aircraft,'player');

  updatePickups(g,.2);
  assert.equal(p.aircraft,'player');
  assert.equal(airframes(g).length,1);
  collect(g,item);
  assert.equal(p.aircraft,'scout');
  assert.ok(p.speed>1 && p.damage>1.18);
  assert.match(g.radio,/疾隼/);
  assert.equal(airframes(g).length,0);
  assert.equal(new Mission(profile).player.aircraft,'player');
});

test('a collected airframe improves raid progression without resetting health, fire timing or skills',()=>{
  const g=create('harbor'),p=g.player;
  earnExperience(g,1190);
  equipSkill(g.skill,'missile');
  p.hull-=2;
  p.weapons.rail.cooldown=.41;
  const initial={maxHull:p.maxHull,health:p.hull,damage:p.damage,level:g.flight.level};
  destroy(g,37);
  const heavy=airframes(g).find(item=>item.airframe==='heavy');
  const tender=airframes(g).find(item=>item.airframe==='tender');
  for(const item of g.pickups) if(item!==heavy) item.x=5.5;
  tender.x=-5;
  collect(g,heavy);
  assert.equal(p.aircraft,'heavy');
  assert.equal(p.maxHull,initial.maxHull+2);
  assert.equal(p.hull,initial.health+2);
  assert.ok(p.damage>initial.damage);
  assert.ok(g.flight.level>=initial.level);
  assert.equal(p.weapons.rail.cooldown,.41);
  assert.equal(g.skill.id,'missile');

  const heavyHull=p.maxHull,heavyShield=p.shield,heavyDamage=p.damage;
  collect(g,tender);
  assert.equal(p.aircraft,'tender');
  assert.equal(p.maxHull,heavyHull);
  assert.equal(p.shield,heavyShield);
  assert.ok(p.damage>heavyDamage);
  assert.ok(p.pickupRadius>1.06);
});

test('standalone routes keep their refit pools and the expedition can drop every aircraft',()=>{
  const found=new Set();
  for(const route of Object.keys(ROUTES)) {
    const g=create(route),names=[];
    for(let count=0;count<53;count++) {
      destroy(g,1);
      for(const item of airframes(g)) {
        if(!names.includes(item.airframe)) names.push(item.airframe);
      }
    }
    assert.deepEqual(names,ROUTES[route].airframes);
    for(const name of names) found.add(name);
    assert.equal(g.player.aircraft,'player');
  }
  for(const operation of buildExpedition(42)) {
    const g=new Mission(blankProfile(),{operation,stage:operation.stage,stageCount:EXPEDITION_LENGTH});
    for(let count=0;count<31;count++) destroy(g,1);
    const drops=airframes(g);
    assert.deepEqual(drops.map(item=>item.airframe),operation.airframes);
    for(const item of drops) found.add(item.airframe);
  }
  assert.deepEqual(found,new Set(Object.keys(AIRCRAFT).filter(id=>id!=='player')));
});
