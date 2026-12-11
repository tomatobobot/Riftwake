import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mission} from '../src/game/mission.js';
import {AIRCRAFT} from '../src/game/equipment.js';
import {ENEMIES} from '../src/game/rules.js';
import {blankProfile,loadProfile} from '../src/game/progress.js';
import {triggerOverdrive,upgradeAirframe} from '../src/game/player.js';
import {equipSkill} from '../src/game/skills.js';

const dt=1/60;
const create=options=>new Mission({...blankProfile(),...options});
const shots=(g,style)=>g.bullets.active.filter(shot=>shot.style===style);

function moveFor(g,frames) {
  for(let i=0;i<frames;i++) g.move({},dt);
}

function keepRail(g) {
  for(let i=g.bullets.active.length-1;i>=0;i--) {
    if(g.bullets.active[i].style!=='rail') g.bullets.remove(i);
  }
}

test('eighteen playable craft and twenty enemy aircraft are available across the fleet',()=>{
  const players=Object.keys(AIRCRAFT);
  const enemies=Object.keys(ENEMIES).filter(type=>type!=='turret');
  assert.equal(players.length,18);
  assert.equal(enemies.length,20);
  const g=create({});
  g.spawnWave('weavers',1);
  g.spawnWave('siege',-1);
  assert.equal(g.enemies.filter(enemy=>enemy.type==='weaver').length,3);
  assert.equal(g.enemies.filter(enemy=>enemy.type==='siege').length,1);
});

test('the ring drive discharges once per overdrive and split pods cross their fire',()=>{
  const corona=create({});
  upgradeAirframe(corona,'corona');
  triggerOverdrive(corona,2);
  triggerOverdrive(corona,4);
  const ring=shots(corona,'plasma');
  assert.equal(ring.length,12);
  assert.ok(ring.some(shot=>shot.vy<0) && ring.some(shot=>shot.vy>0));

  const prism=create({});
  upgradeAirframe(prism,'prism');
  moveFor(prism,31);
  const cross=shots(prism,'prism');
  assert.equal(cross.length,5);
  assert.equal(cross.filter(shot=>Math.abs(shot.x)>.6 && shot.vx*shot.x<0).length,4);
  assert.ok(cross.some(shot=>shot.x===0 && shot.vx===0));
});

test('crescent wings follow skill casts and monolith recycles four landed rail hits',()=>{
  const crescent=create({});
  upgradeAirframe(crescent,'crescent');
  equipSkill(crescent.skill,'aegis');
  crescent.player.shield=0;
  assert.ok(crescent.useSkill());
  assert.equal(shots(crescent,'prism').length,6);

  const monolith=create({}),p=monolith.player;
  upgradeAirframe(monolith,'monolith');
  p.shield=0;
  for(const y of [-5,-2,1,4]) monolith.spawn('gunship',0,y);
  for(let i=0;i<2;i++) {
    p.weapons.rail.cooldown=0;
    monolith.move({},dt);
    keepRail(monolith);
    monolith.updateBullets(.65);
  }
  assert.equal(p.shield,1);
  assert.ok(p.railContacts>0 && p.railContacts<4);
});

test('rail charges before launch, pierces three targets and leaves later targets intact',()=>{
  const g=create({}),p=g.player;
  const line=[-4,-1,2,5].map(y=>g.spawn('gunship',p.x,y));
  moveFor(g,66);
  assert.equal(shots(g,'rail').length,0);
  moveFor(g,4);
  keepRail(g);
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
  const g=create({});
  g.enterBoss();
  const [a,b,core]=g.boss.parts;
  for(const part of g.boss.parts) part.y=2;
  const behind=g.spawn('gunship',0,7);
  moveFor(g,70);
  keepRail(g);
  g.updateBullets(.5);
  assert.equal(core.hp,core.maxHp);
  assert.equal(behind.hp,behind.maxHp);
  assert.ok(g.effects.some(e=>e.kind==='shield'));
  for(const part of [a,b]) g.damagePart(part,part.hp);
  moveFor(g,125);
  keepRail(g);
  g.updateBullets(.5);
  assert.ok(core.hp<core.maxHp && behind.hp<behind.maxHp);
});

test('one mission fires all four weapons, including three timed pulse bursts',()=>{
  const g=create({});
  moveFor(g,46);
  assert.ok(shots(g,'focus').length>0);
  assert.equal(shots(g,'spread').length,5);
  assert.equal(shots(g,'pulse').length,0);
  moveFor(g,1);
  assert.equal(shots(g,'pulse').length,2);
  moveFor(g,4);
  assert.equal(shots(g,'pulse').length,2);
  moveFor(g,1);
  assert.equal(shots(g,'pulse').length,4);
  moveFor(g,5);
  assert.equal(shots(g,'pulse').length,6);
  assert.equal(g.player.weapons.pulse.burstLeft,0);
  moveFor(g,14);
  assert.equal(shots(g,'rail').length,1);
  assert.equal(new Set(g.bullets.active.map(shot=>shot.style)).size,4);
});

test('legacy weapon selections migrate to the combined arsenal while keeping equipment and credits',()=>{
  const raw={loadout:'rail',aircraft:'petrel',skill:'missile',route:'ice',credits:250,upgrades:{cannon:2}};
  const profile=loadProfile({getItem:()=>JSON.stringify(raw)});
  assert.equal(profile.credits,250);
  assert.equal(Object.hasOwn(profile,'aircraft'),false);
  assert.equal(Object.hasOwn(profile,'skill'),false);
  assert.equal(profile.upgrades.cannon,2);
  assert.equal(Object.hasOwn(profile,'route'),false);
  assert.equal(Object.hasOwn(profile,'loadout'),false);
  const g=new Mission(profile);
  moveFor(g,71);
  assert.deepEqual(new Set(g.bullets.active.map(shot=>shot.style)),new Set(['focus','spread','pulse','rail']));
});

test('Thunder accelerates rail charging and Petrel clears only nearby hostile fire on shield break',()=>{
  const thunder=create({}),normal=create({});
  upgradeAirframe(thunder,'thunder');
  for(const g of [thunder,normal]) moveFor(g,56);
  assert.equal(shots(thunder,'rail').length,1);
  assert.equal(shots(normal,'rail').length,0);
  assert.equal(shots(thunder,'focus').length,shots(normal,'focus').length);

  const petrel=create({}),p=petrel.player;
  upgradeAirframe(petrel,'petrel');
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

test('Comet fires pulses faster and Harpoon pierces a fourth target',()=>{
  const comet=create({}),base=create({}),harpoon=create({});
  upgradeAirframe(comet,'comet');
  upgradeAirframe(harpoon,'harpoon');
  for(const g of [comet,base,harpoon]) moveFor(g,125);
  assert.ok(shots(comet,'pulse').length>shots(base,'pulse').length);
  assert.equal(shots(harpoon,'rail')[0].pierce.left,4);
});

test('Spider evades and counterfires while Magnetar moves across its firing lane',()=>{
  const g=create({}),spider=g.spawn('spider',0,8.3,1),magnetar=g.spawn('magnetar',4,8.25);
  g.updateEnemies(dt);
  assert.equal(spider.phase,'sidestep');
  assert.equal(magnetar.phase,'lock');
  for(let i=0;i<30;i++) g.updateEnemies(dt);
  assert.equal(spider.phase,'recover');
  assert.equal(g.bullets.active.filter(shot=>shot.style==='ionEnemy').length,3);
  for(let i=0;i<110;i++) g.updateEnemies(dt);
  assert.equal(magnetar.bursts,3);
  assert.ok(magnetar.x<0);
});
