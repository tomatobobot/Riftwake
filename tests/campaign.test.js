import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Campaign} from '../src/game/campaign.js';
import {earnExperience} from '../src/game/flight-level.js';
import {upgradeAirframe} from '../src/game/player.js';
import {blankProfile, loadProfile, recordRun, writeProfile} from '../src/game/progress.js';
import {ROUTES} from '../src/game/routes.js';
import {equipSkill} from '../src/game/skills.js';

function exposeCore(mission) {
  mission.enterBoss();
  for(const turret of mission.boss.parts.slice(0,2)) mission.damagePart(turret,turret.hp);
  return mission.boss.parts[2];
}

function clearStage(mission) {
  const core=exposeCore(mission);
  if(mission.boss.final) {
    mission.player.invuln=1;
    for(let phase=2;phase<=3;phase++) {
      assert.equal(mission.boss.phase,phase);
      for(let i=0;i<60*6 && core.locked;i++) mission.updateBoss(1/60);
      assert.equal(core.locked,false);
      mission.damagePart(core,core.hp);
    }
    return;
  }
  mission.damagePart(core,core.hp);
}

test('a new expedition can roll every route order, visiting each route once',()=>{
  const profile={...blankProfile(),route:'ice'};
  const orders=new Set();
  for(const first of [0,.5,.99]) {
    for(const second of [0,.99]) {
      const draws=[first,second];
      const campaign=new Campaign(profile,()=>draws.shift());
      assert.equal(campaign.advance(),null);
      assert.equal(campaign.session.skill.id,null);
      const {routes}=campaign;
      assert.deepEqual(new Set(routes),new Set(Object.keys(ROUTES)));
      orders.add(routes.join(','));
      for(const [index,route] of routes.entries()) {
        const game=campaign.session;
        assert.deepEqual([game.routeId,game.stage,game.stageCount],[route,index+1,3]);
        clearStage(game);
        assert.equal(game.status,'victory');
        assert.equal(game.report().stage,index+1);
        assert.equal(campaign.nextRoute,routes[index+1]);
        campaign.advance();
      }
      assert.equal(campaign.advance(),null);
      assert.equal(draws.length,0);
    }
  }
  assert.equal(orders.size,6);
});

test('the next stage carries earned upgrades and objective rewards, and retries restore its entry state',()=>{
  const campaign=new Campaign(blankProfile()),first=campaign.session,p=first.player;
  upgradeAirframe(first,'heavy');
  equipSkill(first.skill,'missile');
  earnExperience(first,1760);
  p.hull=3;
  p.shield=1;
  p.boost=5;
  p.overdrive=2;
  first.skill.left=2;
  first.skill.cooldown=1;
  first.marks.rescue=true;
  first.marks.supply=true;
  clearStage(first);
  const next=campaign.advance();
  assert.equal(next.player.aircraft,'heavy');
  assert.deepEqual([next.player.hull,next.player.shield],[6,2]);
  assert.equal(next.player.damage,p.damage);
  assert.equal(next.player.weapons.pulse.burstCount,p.weapons.pulse.burstCount);
  assert.deepEqual([next.player.boost,next.player.overdrive],[0,0]);
  assert.equal(next.flight.level,first.flight.level);
  assert.equal(next.flight.lastUpgrade,null);
  assert.deepEqual([next.skill.id,next.skill.left,next.skill.cooldown],['missile',3,0]);
  assert.deepEqual([next.kills,next.score,next.enemies.length,next.effects.length],[0,0,0,0]);
  next.player.hull=1;
  next.skill.left=0;
  next.status='defeat';
  assert.equal(campaign.advance(),null);
  const retry=campaign.retry();
  assert.equal(retry.routeId,next.routeId);
  assert.deepEqual([retry.stage,retry.player.hull,retry.player.shield,retry.skill.left],[2,6,2,3]);
});

test('later boss phases bring reinforcements and the final core locks for the sweep',()=>{
  const campaign=new Campaign(blankProfile(),()=>.99);
  clearStage(campaign.session);
  const second=campaign.advance();
  assert.ok(second.spawn('skimmer',0,8).maxHp>25);
  const secondCore=exposeCore(second);
  assert.ok(second.enemies.some(enemy=>enemy.type==='warden'));
  assert.equal(second.boss.beam,null);
  second.damagePart(secondCore,secondCore.hp);

  const final=campaign.advance();
  exposeCore(final);
  const {beam}=final.boss;
  assert.equal(beam.kind,'sweep');
  assert.equal(final.boss.parts[2].locked,true);
  final.updateBoss(beam.warning+beam.active+beam.release+.01);
  assert.equal(final.boss.beam,null);
  assert.equal(final.boss.parts[2].locked,false);
});

test('stage labels survive local storage with older route-only records',()=>{
  let saved=JSON.stringify({history:[{route:'harbor',score:400,time:20}]});
  const storage={getItem:()=>saved,setItem:(_key,value)=>{saved=value;}};
  const profile=loadProfile(storage);
  recordRun(profile,{route:'ice',stage:3,score:500,time:30,markCount:2});
  writeProfile(profile,storage);
  assert.deepEqual(loadProfile(storage).history.map(run=>[run.route,run.stage]),[['ice',3],['harbor',null]]);
});
