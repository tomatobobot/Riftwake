import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mission} from '../src/game/mission.js';
import {buildExpedition} from '../src/game/expedition.js';
import {blankProfile} from '../src/game/progress.js';
import {equipSkill} from '../src/game/skills.js';
import {upgradeAirframe} from '../src/game/player.js';

const dt=1/60;
const missiles=mission=>mission.bullets.active.filter(bullet=>bullet.style==='enemyMissile');

function scenario({edge=false,heavy=false}={}) {
  const game=new Mission(blankProfile());
  game.wave=game.route.waves.length;
  game.time=12;
  if(heavy) upgradeAirframe(game,'heavy');
  if(edge) game.player.x=-6.9;
  for(const weapon of Object.values(game.player.weapons)) weapon.cooldown=Infinity;
  const source=game.spawn('carrier',edge?-4:0,3);
  source.timer=Infinity;
  return {game,source};
}

function launch(game) {
  for(let i=0;i<75 && !missiles(game).length;i++) game.step(dt);
  assert.equal(missiles(game).length,1);
  const [shot]=missiles(game);
  assert.equal(shot.damage,1);
  return shot;
}

test('only one missile lock starts at once and destroying its carrier interrupts launch',()=>{
  const {game,source}=scenario();
  game.spawn('warden',-2,2.9).timer=Infinity;
  game.step(dt);
  assert.equal(game.enemyMissileLock.source,source);
  assert.equal(game.audio.filter(sound=>sound==='missileLock').length,1);
  for(let i=0;i<59;i++) game.step(dt);
  assert.equal(missiles(game).length,0);
  game.damageEnemy(source,source.hp);
  game.step(dt);
  assert.equal(game.enemyMissileLock,null);
  assert.equal(missiles(game).length,0);
  assert.ok(!game.audio.includes('enemyMissile'));
});

test('holding still takes a hit after launch, while a lateral cut or inward turn can break tracking',()=>{
  const {game:still}=scenario();
  launch(still);
  for(let i=0;i<140 && !still.hits;i++) still.step(dt);
  assert.equal(still.hits,1);
  assert.equal(still.player.shield,0);
  assert.ok(still.effects.some(event=>event.kind==='missileBlast'));

  for(const edge of [false,true]) {
    const {game}=scenario({edge,heavy:true});
    const missile=launch(game);
    const originalHeading=missile.guidance.heading;
    let dodged=false,lostLock=false;
    for(let i=0;i<200 && missiles(game).length;i++) {
      const {x,y}=game.player;
      dodged ||= Math.hypot(missile.x-x,missile.y-y)<(edge?6.1:4.2);
      game.step(dt,dodged?{x:1,y:edge?1:0}:{});
      if(missile.guidance?.tracking===false) {
        assert.notEqual(missile.guidance.heading,originalHeading);
        lostLock=true;
      }
    }
    assert.ok(dodged && lostLock);
    assert.equal(game.hits,0);
    assert.equal(missiles(game).length,0);
  }
});

test('tracking missiles are cleared by EMP and a reflected missile cannot seek the player',()=>{
  const {game:emp}=scenario();
  const empMissile=launch(emp),p=emp.player;
  Object.assign(empMissile,{x:p.x,y:p.y+3});
  equipSkill(emp.skill,'emp');
  assert.equal(emp.useSkill(),true);
  assert.equal(missiles(emp).length,0);

  const {game:counter}=scenario();
  const shot=launch(counter),pilot=counter.player;
  Object.assign(shot,{x:pilot.x,y:pilot.y+1.25});
  equipSkill(counter.skill,'counter');
  assert.equal(counter.useSkill(),true);
  counter.updateBullets(dt);
  assert.equal(shot.owner,'player');
  assert.equal(shot.style,'counter');
  assert.equal(shot.guidance,null);
  assert.equal(counter.hits,0);
});

test('the boss missile pod and suppression cannon can be disabled independently',()=>{
  function weaponBoss() {
    const operation=buildExpedition(0)[2];
    const game=new Mission(blankProfile(),{stage:3,operation});
    game.wave=game.route.waves.length;
    game.time=game.route.bossTime;
    game.player.invuln=30;
    for(const weapon of Object.values(game.player.weapons)) weapon.cooldown=Infinity;
    game.enterBoss();
    return game;
  }
  const missileFirst=weaponBoss();
  const [port,starboard]=missileFirst.boss.parts;
  for(let i=0;i<145 && !missileFirst.enemyMissileLock;i++) missileFirst.step(dt);
  assert.equal(missileFirst.enemyMissileLock?.source,port);
  missileFirst.damagePart(port,port.hp);
  assert.equal(missileFirst.enemyMissileLock,null);
  for(let i=0;i<130;i++) missileFirst.step(dt);
  assert.ok(missileFirst.bullets.active.some(shot=>shot.style==='strike'));
  assert.ok(!starboard.dead && missileFirst.boss.parts[2].locked);
  assert.equal(missiles(missileFirst).length,0);

  const cannonFirst=weaponBoss();
  const right=cannonFirst.boss.parts[1];
  cannonFirst.damagePart(right,right.hp);
  for(let i=0;i<230 && !missiles(cannonFirst).length;i++) cannonFirst.step(dt);
  assert.equal(missiles(cannonFirst).length,1);
  assert.ok(!cannonFirst.bullets.active.some(shot=>shot.style==='strike'));
  const [missile]=missiles(cannonFirst),p=cannonFirst.player;
  assert.equal(missile.damage,2);
  Object.assign(missile,{x:p.x,y:p.y+.08});
  p.invuln=0;
  cannonFirst.updateBullets(dt);
  assert.deepEqual([p.shield,p.hull,cannonFirst.hits],[0,5,1]);
});
