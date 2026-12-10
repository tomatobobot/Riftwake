import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mission} from '../src/game/mission.js';
import {AIRCRAFT} from '../src/game/equipment.js';
import {ENEMIES} from '../src/game/rules.js';
import {blankProfile,loadProfile,writeProfile} from '../src/game/progress.js';

const dt=1/60;
const create=options=>new Mission({...blankProfile(),...options});

test('nine playable craft and eleven enemy aircraft are available across the fleet',()=>{
  const players=Object.keys(AIRCRAFT);
  const enemies=Object.keys(ENEMIES).filter(type=>type!=='turret');
  assert.equal(players.length,9);
  assert.equal(enemies.length,11);
  const g=create({});
  g.spawnWave('weavers',1);
  g.spawnWave('siege',-1);
  assert.equal(g.enemies.filter(enemy=>enemy.type==='weaver').length,3);
  assert.equal(g.enemies.filter(enemy=>enemy.type==='siege').length,1);
});

test('rail charges before launch, pierces three targets and leaves later targets intact',()=>{
  const g=create({loadout:'rail'}),p=g.player;
  const line=[-4,-1,2,5].map(y=>g.spawn('gunship',p.x,y));
  g.move({},.4);
  assert.equal(g.bullets.active.length,0);
  g.move({},.12);
  const shell=g.bullets.active[0];
  assert.equal(shell.style,'rail');
  assert.equal(shell.pierce.left,3);
  g.updateBullets(.5);
  assert.ok(line[0].hp<line[1].hp && line[1].hp<line[2].hp);
  assert.equal(line[3].hp,line[3].maxHp);
  assert.equal(g.bullets.active.length,0);
  assert.equal(g.effects.filter(e=>e.kind==='railHit').length,3);
  g.fire(0,0,0,10,'player');
  assert.equal(g.bullets.active[0].pierce,null);
});

test('rail rounds stop at closed armor and damage the exposed boss core',()=>{
  const g=create({loadout:'rail'});
  g.enterBoss();
  const [a,b,core]=g.boss.parts;
  for(const part of g.boss.parts) part.y=2;
  const behind=g.spawn('gunship',0,7);
  g.move({},.52);
  g.updateBullets(.5);
  assert.equal(core.hp,core.maxHp);
  assert.equal(behind.hp,behind.maxHp);
  assert.ok(g.effects.some(e=>e.kind==='shield'));
  for(const part of [a,b]) g.damagePart(part,part.hp);
  g.move({},.72);
  g.updateBullets(.5);
  assert.ok(core.hp<core.maxHp && behind.hp<behind.maxHp);
});

test('pulse fires three timed bursts and all four loadout names remain persistable',()=>{
  const g=create({loadout:'pulse'});
  g.move({},dt);
  assert.equal(g.bullets.active.length,2);
  for(let i=0;i<4;i++) g.move({},dt);
  assert.equal(g.bullets.active.length,2);
  g.move({},dt);
  assert.equal(g.bullets.active.length,4);
  for(let i=0;i<5;i++) g.move({},dt);
  assert.equal(g.bullets.active.length,6);
  assert.ok(g.bullets.active.every(shot=>shot.style==='pulse'));
  assert.equal(g.player.burstLeft,0);
  let json;
  const storage={getItem:()=>json,setItem:(_,value)=>{json=value;}};
  for(const loadout of ['focus','spread','rail','pulse']) {
    writeProfile({...blankProfile(),loadout,aircraft:'petrel'},storage);
    assert.equal(loadProfile(storage).loadout,loadout);
    assert.equal(loadProfile(storage).aircraft,'petrel');
  }
});

test('Thunder accelerates rail charging and Petrel clears only nearby hostile fire on shield break',()=>{
  const thunder=create({loadout:'rail',aircraft:'thunder'}),normal=create({loadout:'rail'});
  for(const g of [thunder,normal]) for(let i=0;i<25;i++) g.move({},dt);
  assert.equal(thunder.bullets.active[0]?.style,'rail');
  assert.equal(normal.bullets.active.length,0);

  const petrel=create({aircraft:'petrel'}),p=petrel.player;
  petrel.fire(p.x,p.y+.43,Math.PI,10,'enemy');
  petrel.fire(p.x+1.25,p.y+1.2,Math.PI,1,'enemy');
  petrel.fire(p.x+4.5,p.y+1.2,Math.PI,1,'enemy');
  petrel.step(dt);
  assert.equal(p.shield,0);
  assert.equal(p.hull,p.maxHull);
  assert.equal(petrel.bullets.active.filter(b=>b.owner==='enemy').length,1);
  assert.ok(petrel.effects.some(effect=>effect.kind==='emp'));
});

test('weavers evade an aligned player and siege aircraft warn before three volleys',()=>{
  const g=create({}),weaver=g.spawn('weaver',0,8.3),siege=g.spawn('siege',-4,8.2);
  g.updateEnemies(dt);
  assert.equal(weaver.phase,'sidestep');
  for(let i=0;i<37;i++) g.updateEnemies(dt);
  assert.equal(weaver.phase,'recover');
  assert.ok(weaver.x>2.2);
  assert.equal(siege.phase,'lock');
  const strikes=g.bullets.active.filter(b=>b.style==='strike').length;
  assert.equal(strikes,3);
  for(let i=0;i<55;i++) g.updateEnemies(dt);
  assert.equal(siege.phase,'breakaway');
  assert.equal(siege.bursts,3);
  assert.equal(g.bullets.active.filter(b=>b.style==='strike').length,9);
});
