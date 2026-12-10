import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mission} from '../src/game/mission.js';
import {blankProfile, loadProfile, writeProfile} from '../src/game/progress.js';
import {MAX_SHIELD, MAX_SKILL_CHARGES} from '../src/game/equipment.js';
import {updatePickups} from '../src/game/pickups.js';
import {equipSkill} from '../src/game/skills.js';
import {upgradeAirframe} from '../src/game/player.js';

const create=options=>new Mission({...blankProfile(),...options});

test('each airframe changes flight, durability and actual gun damage',()=>{
  const normal=create({}),scout=create({}),heavy=create({});
  upgradeAirframe(scout,'scout');
  upgradeAirframe(heavy,'heavy');
  for(const g of [normal,scout,heavy]) g.move({x:1},1/60);
  assert.ok(scout.player.x>normal.player.x && normal.player.x>heavy.player.x);
  assert.ok(heavy.player.hull>normal.player.hull && normal.player.hull===scout.player.hull);
  assert.ok(heavy.player.shield>normal.player.shield);
  assert.ok(heavy.bullets.active[0].damage>normal.bullets.active[0].damage);
});

test('phase dash follows the current direction, phases through bullets, and expires',()=>{
  const g=create({}),p=g.player;
  upgradeAirframe(g,'scout');
  equipSkill(g.skill,'phase');
  assert.equal(g.useSkill({touch:{x:-5,y:p.y}}),true);
  assert.equal(g.skill.left,0);
  assert.equal(g.useSkill(),false);
  g.move({},.1);
  assert.ok(p.x<-2);
  g.fire(p.x,p.y+1,Math.PI,12,'enemy');
  g.updateBullets(.09);
  assert.equal(p.shield,1);
  assert.ok(g.bullets.active.some(b=>b.owner==='enemy'));
  g.move({},.3);
  assert.equal(p.phase,null);
  g.fire(p.x,p.y+1,Math.PI,12,'enemy');
  g.updateBullets(.09);
  assert.equal(p.shield,0);
});

test('rail lance pierces forward targets and honors the boss core armor',()=>{
  const g=create({}),p=g.player;
  equipSkill(g.skill,'lance');
  const near=g.spawn('skimmer',p.x,-4);
  const farther=g.spawn('interceptor',p.x+.36,1);
  const behind=g.spawn('skimmer',p.x,-9.5);
  const offLane=g.spawn('skimmer',p.x+3,0);
  g.enterBoss();
  for(const part of g.boss.parts) part.y=8;
  const core=g.boss.parts[2];
  assert.equal(g.useSkill(),true);
  assert.equal(near.dead,true);
  assert.equal(farther.dead,true);
  assert.equal(behind.hp,behind.maxHp);
  assert.equal(offLane.hp,offLane.maxHp);
  assert.equal(core.hp,core.maxHp);
  assert.ok(g.effects.some(effect=>effect.kind==='lance'));
});

test('kills drop four usable items and recovery applies once within its caps',()=>{
  const g=create({}),p=g.player;
  const regular=item=>!item.pair && item.kind!=='skill' && item.kind!=='airframe';
  const rewards=[
    ['rapid',()=>{p.boost=0;},()=>assert.equal(p.boost,6.5)],
    ['shield',()=>{p.shield=MAX_SHIELD-1;},()=>assert.equal(p.shield,MAX_SHIELD)],
    ['charge',()=>{g.skill.left=MAX_SKILL_CHARGES-1;},()=>assert.equal(g.skill.left,MAX_SKILL_CHARGES)],
    ['repair',()=>{p.hull=4;},()=>assert.equal(p.hull,5)]
  ];
  for(const [index,[kind,prepare,verify]] of rewards.entries()) {
    while(g.kills<10+index*8) g.damageEnemy(g.spawn('skimmer',p.x,p.y),99);
    const drops=g.pickups.filter(regular);
    assert.deepEqual(drops.map(item=>item.kind),[kind]);
    for(const item of g.pickups) if(!regular(item)) item.x=5;
    prepare();
    updatePickups(g,.21);
    verify();
    assert.equal(g.pickups.some(regular),false);
  }
  assert.equal(g.skill.id,null);
  updatePickups(g,.21);
  assert.equal(p.hull,5);
});

test('legacy selections are retired while earned skill upgrades are kept',()=>{
  let data=JSON.stringify({loadout:'spread',credits:190,upgrades:{emp:2},skill:'lance',aircraft:'heavy'});
  const storage={getItem:()=>data,setItem:(_key,value)=>{data=value;}};
  const profile=loadProfile(storage);
  assert.equal(Object.hasOwn(profile,'aircraft'),false);
  assert.equal(Object.hasOwn(profile,'skill'),false);
  writeProfile(profile,storage);
  const restored=loadProfile(storage);
  assert.equal(restored.credits,190);
  const g=new Mission(restored);
  assert.equal(g.player.aircraft,'player');
  assert.equal(g.skill.id,null);
  assert.equal(g.skill.left,0);
  equipSkill(g.skill,'lance');
  assert.equal(g.skill.left,3);
});
