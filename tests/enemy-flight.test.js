import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mission} from '../src/game/mission.js';
import {blankProfile} from '../src/game/progress.js';
import {protectedBy} from '../src/game/enemy-flight.js';
import {equipSkill} from '../src/game/skills.js';
import {upgradeAirframe} from '../src/game/player.js';

const dt=1/60;
const create=options=>new Mission({...blankProfile(),...options});

function advance(g,stop,limit=600) {
  for(let i=0;i<limit && !stop();i++) {
    g.time+=dt;
    g.updateEnemies(dt);
  }
  assert.ok(stop(),'Expected flight phase was never reached');
}

test('flankers enter from both sides, aim at the moving player and sweep across',()=>{
  const g=create({}),p=g.player;
  g.spawnWave('flank',1);
  const [east,west]=g.enemies.filter(enemy=>enemy.type==='flanker');
  assert.ok(east.x>7.6 && west.x<-7.6);
  p.x=2;p.vx=6;
  advance(g,()=>east.phase==='lock');
  assert.ok(east.lock.x>p.x);
  assert.ok(g.bullets.active.every(b=>b.style!=='strike'));
  const target=east.lock;
  p.x=-4;
  advance(g,()=>east.phase==='sweep');
  const shot=g.bullets.active.find(b=>b.style==='strike');
  assert.ok(shot);
  assert.ok(shot.vx<0);
  assert.ok(target.x>2);
  advance(g,()=>east.phase==='breakaway');
  assert.ok(east.x<1);
  advance(g,()=>east.dead && west.dead);
});

test('a dive is committed to its marked path, then climbs for one more pass',()=>{
  const g=create({}),p=g.player;
  const enemy=g.spawn('diver',4,13);
  advance(g,()=>enemy.phase==='lock');
  const target=enemy.lock;
  const high=enemy.y;
  p.x=-5;
  advance(g,()=>enemy.phase==='dive');
  assert.equal(enemy.pass.x,target.x);
  assert.equal(enemy.pass.cy,target.cy);
  advance(g,()=>enemy.phase==='climb');
  assert.equal(enemy.y,target.y);
  assert.equal(g.hits,0);
  advance(g,()=>enemy.phase==='lock');
  assert.ok(enemy.y>target.y+8);
  assert.ok(enemy.y<high);
  assert.equal(enemy.lock.x,p.x);
  p.x=4;
  advance(g,()=>enemy.phase==='breakaway');
  assert.equal(enemy.passes,2);
  advance(g,()=>enemy.dead);
});

test('live shield links reduce a real cannon hit and end on emitter destruction',()=>{
  const g=create({});
  g.spawnWave('guard',1);
  const emitter=g.enemies.find(enemy=>enemy.type==='warden');
  const escort=g.enemies.find(enemy=>enemy.guard===emitter);
  emitter.y=6;escort.y=5;
  assert.equal(protectedBy(escort),emitter);
  g.fire(escort.x,escort.y-1.05,0,24,'player',12);
  for(let i=0;i<5;i++) g.updateBullets(dt);
  assert.ok(escort.hp<escort.maxHp && escort.hp>escort.maxHp-6);
  assert.ok(g.effects.some(effect=>effect.kind==='shield'));
  g.damageEnemy(emitter,100);
  assert.equal(protectedBy(escort),null);
  const before=escort.hp;
  g.damageEnemy(escort,12);
  assert.equal(escort.hp,before-12);
});

test('prototype formations send a locked trident across the field and a gate launches shielded drones',()=>{
  const slash=create({});
  slash.spawnWave('spectra',1);
  const trident=slash.enemies.find(enemy=>enemy.type==='trident');
  advance(slash,()=>trident.phase==='lock');
  const lock=trident.lock;
  advance(slash,()=>trident.phase==='slash');
  const entryX=trident.x;
  advance(slash,()=>trident.phase==='breakaway');
  assert.ok(entryX-trident.x>5.5);
  assert.equal(trident.mark,lock);
  assert.equal(slash.bullets.active.filter(shot=>shot.style==='ionEnemy' && Math.hypot(shot.vx,shot.vy)>13).length,3);

  const deploy=create({});
  const gate=deploy.spawn('gate',3.2,7);
  advance(deploy,()=>gate.deployed);
  const drones=deploy.enemies.filter(enemy=>enemy.type==='fracture');
  assert.equal(drones.length,2);
  assert.ok(drones.every(drone=>protectedBy(drone)===gate));
  deploy.damageEnemy(gate,gate.hp);
  assert.ok(drones.every(drone=>!protectedBy(drone)));
});

test('new player planes enable side cannons and skill-triggered overdrive',()=>{
  const g=create({});
  upgradeAirframe(g,'manta');
  for(let i=0;i<45;i++) g.move({},dt);
  const extra=g.bullets.active.filter(b=>b.style==='pods');
  assert.equal(extra.length,2);
  assert.ok(extra[0].x<-.7 && extra[0].vx<0 && extra[1].x>.7 && extra[1].vx>0);
  const lark=create({});
  upgradeAirframe(lark,'lark');
  equipSkill(lark.skill,'phase');
  assert.equal(lark.useSkill({x:1}),true);
  assert.equal(lark.player.overdrive,2.6);
  lark.move({},dt);
  assert.ok(lark.bullets.active.every(b=>b.style==='overdrive'));

});
