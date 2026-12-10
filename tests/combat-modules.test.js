import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Campaign} from '../src/game/campaign.js';
import {Mission} from '../src/game/mission.js';
import {updatePickups} from '../src/game/pickups.js';
import {blankProfile} from '../src/game/progress.js';

const dt=1/60;

function collectModule(mission,kind) {
  for(let i=0;i<30;i++) {
    const enemy=mission.spawn('skimmer',0,0);
    mission.damageEnemy(enemy,enemy.hp);
  }
  const pair=mission.pickups.filter(item=>item.pair);
  assert.deepEqual(pair.map(item=>item.kind),['railGraze','counterPulse']);
  const loot=pair.find(item=>item.kind===kind);
  Object.assign(mission.player,{x:loot.x,y:loot.y});
  updatePickups(mission,.21);
  assert.equal(mission.player.combatModule,kind);
  assert.ok(!mission.pickups.some(item=>item.pair));
}

test('a grazing shot accelerates the real rail cooldown once',()=>{
  const mission=new Mission(blankProfile(),{stage:2,stageCount:3}),p=mission.player;
  collectModule(mission,'railGraze');
  p.weapons.rail.cooldown=1.3;
  mission.fire(p.x+.64,p.y+1,Math.PI,12,'enemy');
  mission.updateBullets(.12);
  assert.equal(mission.hits,0);
  assert.equal(p.charge,1);
  assert.equal(p.weapons.rail.cooldown,.78);
  mission.updateBullets(dt);
  assert.equal(p.weapons.rail.cooldown,.78);
});

test('a successful module reflection spreads the next pulse burst and gets one passive deflection',()=>{
  const mission=new Mission(blankProfile(),{stage:2,stageCount:3}),p=mission.player;
  collectModule(mission,'counterPulse');
  mission.fire(p.x+.57,p.y+1.45,Math.PI,12,'enemy');
  mission.updateBullets(.1);
  assert.equal(mission.bullets.active[0].style,'counter');
  assert.equal(p.pulseSpreadReady,true);
  assert.ok(p.counterModuleCooldown>0);
  mission.fire(p.x+.57,p.y+1.45,Math.PI,12,'enemy');
  mission.updateBullets(.1);
  assert.ok(mission.bullets.active.some(shot=>shot.owner==='enemy'));

  for(const weapon of Object.values(p.weapons)) weapon.cooldown=Infinity;
  p.weapons.pulse.cooldown=0;
  mission.move({},dt);
  const first=mission.bullets.active.filter(shot=>shot.style==='pulse');
  assert.equal(first.length,4);
  assert.ok(first.some(shot=>Math.abs(shot.vx)>10));
  assert.equal(p.pulseSpreadReady,false);
  mission.move({},.1);
  assert.equal(mission.bullets.active.filter(shot=>shot.style==='pulse').length,8);
});

test('the selected module crosses stages while waiting bonuses reset at entry',()=>{
  const campaign=new Campaign(blankProfile());
  while(campaign.session.stage<6) {
    const mission=campaign.session;
    mission.enterBoss();
    for(const part of mission.boss.parts) mission.damagePart(part,part.hp);
    campaign.advance();
  }
  const second=campaign.session;
  collectModule(second,'counterPulse');
  second.player.pulseSpreadReady=true;
  second.player.counterModuleCooldown=1;
  second.enterBoss();
  for(const part of second.boss.parts) second.damagePart(part,part.hp);
  const final=campaign.advance();
  assert.equal(final.player.combatModule,'counterPulse');
  assert.equal(final.player.pulseSpreadReady,false);
  assert.equal(final.player.counterModuleCooldown,0);
  assert.equal(campaign.retry().player.combatModule,'counterPulse');
});
