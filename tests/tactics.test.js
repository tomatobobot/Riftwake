import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mission} from '../src/game/mission.js';
import {blankProfile, loadProfile, recordRun, writeProfile} from '../src/game/progress.js';
import {updatePickups} from '../src/game/pickups.js';
import {equipSkill} from '../src/game/skills.js';
import {upgradeAirframe} from '../src/game/player.js';

const create=options=>new Mission({...blankProfile(),...options});

test('alternate routes open with distinct formations and move the objectives',()=>{
  const harbor=create({route:'harbor'}),ice=create({route:'ice'});
  for(const g of [harbor,ice]) for(let i=0;i<80;i++) g.step(1/60);
  const carrier=harbor.enemies.find(enemy=>enemy.type==='carrier');
  assert.ok(carrier);
  assert.equal(ice.enemies.filter(enemy=>enemy.type==='raider').length,3);
  carrier.y=7;carrier.timer=0;
  const count=harbor.enemies.length;
  harbor.updateEnemies(1/60);
  assert.equal(harbor.enemies.length,count+2);
  harbor.updateEnemies(1/60);
  assert.equal(harbor.enemies.length,count+2);
  for(const [g,second,side] of [[harbor,24,1],[ice,21,-1]]) {
    g.time=second-.01;
    g.updateObjectives(0);
    assert.equal(g.rescue,null);
    g.time=second;
    g.updateObjectives(0);
    assert.equal(Math.sign(g.rescue.x),side);
    g.enterBoss();
    assert.equal(g.boss.parts.length,3);
    assert.notEqual(g.route.bossName,'潮汐平台');
  }
});

test('the two airframe passives change overdrive and pickup behavior',()=>{
  const agile=create({}),support=create({});
  upgradeAirframe(agile,'wing');
  upgradeAirframe(support,'tender');
  assert.equal(agile.player.shield,1);
  for(let i=0;i<3;i++) agile.fire(.6,agile.player.y+1,Math.PI,12,'enemy');
  agile.updateBullets(.12);
  assert.equal(agile.hits,0);
  assert.equal(agile.player.overdrive,4);
  assert.ok(support.player.pickupRadius>agile.player.pickupRadius);
  support.pickups.push({kind:'charge',x:1.3,y:support.player.y,age:1,drift:0});
  updatePickups(support,0);
  assert.equal(support.skill.left,2);
});

test('counter catches swept enemy fire and returns actual damage to its target',()=>{
  const g=create({}),p=g.player;
  equipSkill(g.skill,'counter');
  const enemy=g.spawn('gunship',p.x,p.y+4);
  assert.equal(g.useSkill(),true);
  g.fire(p.x,p.y+3,Math.PI,30,'enemy');
  g.updateBullets(.2);
  assert.equal(g.bullets.active[0].owner,'player');
  assert.equal(g.bullets.active[0].style,'counter');
  assert.equal(g.hits,0);
  for(let i=0;i<12;i++) g.updateBullets(1/60);
  assert.ok(enemy.hp<enemy.maxHp);
  g.move({},1.4);
  assert.equal(p.counter,null);
});

test('the escort skill fires two aiming projectiles and then expires',()=>{
  const g=create({}),p=g.player;
  equipSkill(g.skill,'wingmen');
  g.spawn('gunship',p.x-.1,p.y+4);
  assert.equal(g.useSkill(),true);
  g.step(1/60);
  const shots=g.bullets.active.filter(bullet=>bullet.style==='wingmen');
  assert.equal(shots.length,2);
  assert.ok(shots[0].vx>0 && shots[1].vx<0);
  for(let i=0;i<60*5;i++) g.step(1/60);
  assert.equal(p.wingmen,null);
});

test('each module drop consumes both choices and strengthens only the selected system',()=>{
  for(const selection of ['cannon','support']) {
    const g=create({}),p=g.player;
    for(let i=0;i<30;i++) g.damageEnemy(g.spawn('skimmer',0,0),99);
    const baseDamage=p.damage;
    const choices=g.pickups.filter(item=>item.pair===30);
    assert.deepEqual(choices.map(item=>item.kind),['cannon','support']);
    const pick=choices.find(item=>item.kind===selection);
    p.x=pick.x;p.y=pick.y;
    updatePickups(g,.21);
    assert.ok(g.pickups.every(item=>!item.pair));
    assert.equal(p.damage,selection==='cannon'?baseDamage*1.18:baseDamage);
    assert.equal(g.skill.left,selection==='support'?2:0);
    assert.equal(g.skill.rank,selection==='support'?1:0);
    for(let i=30;i<70;i++) g.damageEnemy(g.spawn('skimmer',0,0),99);
    assert.ok(g.pickups.every(item=>!item.pair));
  }
});

test('the retired route preference is dropped and real route records survive reload',()=>{
  let data=JSON.stringify({route:'harbor',history:[{score:410,time:42}]});
  const storage={getItem:()=>data,setItem:(_key,value)=>{data=value;}};
  const profile=loadProfile(storage);
  assert.equal(Object.hasOwn(profile,'route'),false);
  assert.equal(profile.history[0].route,'storm');
  recordRun(profile,new Mission({...profile,route:'ice'}).report());
  writeProfile(profile,storage);
  const restored=loadProfile(storage);
  assert.equal(Object.hasOwn(restored,'route'),false);
  assert.equal(restored.history[0].route,'ice');
});
