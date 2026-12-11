import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Campaign} from '../src/game/campaign.js';
import {Mission} from '../src/game/mission.js';
import {earnExperience} from '../src/game/flight-level.js';
import {upgradeAirframe} from '../src/game/player.js';
import {blankProfile, loadProfile, recordRun, writeProfile} from '../src/game/progress.js';
import {ROUTES} from '../src/game/routes.js';
import {oceanTextureUrls} from '../src/assets.js';
import {AIRCRAFT, SKILLS} from '../src/game/equipment.js';
import {EXPEDITION_LENGTH} from '../src/game/rules.js';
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
      if(phase===2 && mission.boss.apex) {
        assert.equal(mission.boss.attack.gaps.length,mission.boss.finale?5:4);
      }
    }
    return;
  }
  mission.damagePart(core,core.hp);
}

test('a seeded expedition progresses through 20 chapters and ends at the 200th boss',()=>{
  const profile=blankProfile(),campaign=new Campaign(profile,()=>.42);
  assert.equal(campaign.advance(),null);
  assert.equal(campaign.session.skill.id,null);
  const entries=campaign.stages;
  assert.equal(entries.length,200);
  assert.deepEqual(new Set(entries.map(entry=>entry.routeId)),new Set(Object.keys(ROUTES)));
  assert.deepEqual(new Set(entries.map(entry=>entry.terrainArt)),new Set(oceanTextureUrls.keys()));
  assert.deepEqual(new Set(entries.flatMap(entry=>entry.skills)),new Set(Object.keys(SKILLS)));
  assert.deepEqual(new Set(entries.flatMap(entry=>entry.airframes)),
    new Set(Object.keys(AIRCRAFT).filter(id=>id!=='player')));
  assert.deepEqual(new Campaign(profile,()=>.42).stages,entries);
  assert.notDeepEqual(new Campaign(profile,()=>.84).stages,entries);
  const waveSignatures=new Set();
  for(const [index,entry] of entries.entries()) {
    const game=campaign.session;
    assert.notEqual(entry.routeId,entries[index-1]?.routeId);
    assert.deepEqual([game.routeId,game.stage,game.stageCount],[entry.routeId,index+1,EXPEDITION_LENGTH]);
    assert.ok(ROUTES[entry.routeId].terrainOptions.includes(entry.terrainArt));
    assert.equal(game.terrainArt,entry.terrainArt);
    assert.notEqual(game.terrainArt,entries[index-1]?.terrainArt);
    assert.equal(entry.fortress,(index+1)%10===0);
    assert.equal(entry.apex,index===99 || index===199);
    assert.equal(entry.finale,index===199);
    assert.equal(entry.chapter,Math.floor(index/10)+1);
    assert.ok(entry.cadence>0 && entry.pressure<=4);
    assert.ok(entry.route.bossTime>=(entry.fortress?76:56));
    assert.ok(entry.route.waves.filter(([time])=>time>=entry.route.bossTime-30).length>=5);
    assert.ok(entry.route.waves.every(([time],i,waves)=>time<entry.route.bossTime && (!i || time>waves[i-1][0])));
    waveSignatures.add(JSON.stringify(entry.route.waves));
    clearStage(game);
    assert.equal(game.status,'victory');
    assert.equal(game.report().stage,index+1);
    assert.equal(campaign.nextRoute,entries[index+1]?.routeId);
    assert.equal(campaign.save()?.stage,entries[index+1]?.stage);
    campaign.advance();
  }
  assert.equal(waveSignatures.size,200);
  assert.equal(campaign.advance(),null);
  assert.equal(campaign.save(),null);
});

test('the mission continues through the reinforcement waves before spawning the boss',()=>{
  const {session}=new Campaign(blankProfile(),()=>.42);
  const {waves,bossTime}=session.route,art=session.terrainArt;
  const dt=1/60;
  session.player.invuln=bossTime+1;
  for(let frame=0;frame<35*60;frame++) session.step(dt);
  assert.equal(session.boss,null);
  assert.ok(session.wave<waves.length-3);
  for(let frame=35*60;frame<=bossTime*60 && session.time+dt<bossTime;frame++) session.step(dt);
  assert.equal(session.wave,waves.length);
  assert.equal(session.boss,null);
  session.step(dt);
  assert.ok(session.boss);
  assert.equal(session.terrainArt,art);
});

test('opening encounters teach interception, support and weapon targeting, then recur across the expedition',()=>{
  const campaign=new Campaign(blankProfile(),()=>.42),{stages}=campaign;
  assert.deepEqual(stages.slice(0,3).map(({encounter})=>encounter),['courier','crossroads','weaponBoss']);
  for(const encounter of ['courier','crossroads','weaponBoss']) {
    assert.ok(stages.some(entry=>entry.stage>100 && entry.encounter===encounter));
  }
  for(const {route,encounter} of stages) {
    assert.equal(route.waves.filter(([,kind])=>kind==='courier').length,Number(encounter==='courier'));
  }
});

test('intercepting the timed courier drops scatter ammunition and letting it leave calls a shield ship',()=>{
  const campaign=new Campaign(blankProfile(),()=>0);
  const main=campaign.session;
  const index=main.route.waves.findIndex(([,kind])=>kind==='courier');
  function startEncounter(mission) {
    mission.wave=index;
    mission.time=mission.route.waves[index][0]-1/60;
    mission.step(1/30);
    const courier=mission.enemies.find(enemy=>enemy.cargo==='splitCell');
    assert.ok(courier);
    return courier;
  }

  const courier=startEncounter(main);
  main.fire(courier.x,courier.y-1.2,0,24,'player',courier.hp);
  main.updateBullets(.07);
  assert.ok(courier.dead);
  const loot=main.pickups.find(item=>item.kind==='splitCell');
  assert.ok(loot);
  Object.assign(main.player,{x:loot.x,y:loot.y-.75});
  main.step(1/60);
  assert.equal(main.player.splitBursts,3);
  main.step(1/60);
  assert.equal(main.player.splitBursts,2);
  assert.equal(main.bullets.active.filter(b=>b.style==='pulse').length,4);

  const escape=campaign.retry();
  const fleeing=startEncounter(escape);
  for(let i=0;i<360 && !fleeing.dead;i++) escape.updateEnemies(1/60);
  assert.ok(fleeing.dead);
  assert.equal(escape.enemies.filter(enemy=>enemy.type==='warden').length,1);
  assert.equal(escape.pickups.length,0);
});

test('distinct Mars visits cover its three landscapes and introduce the Mars guard',()=>{
  const profile=blankProfile(),campaign=new Campaign(profile,()=>.42);
  const visits=campaign.stages.filter(entry=>entry.routeId==='mars');
  assert.equal(visits.length,9);
  assert.equal(visits.filter(({stage})=>stage>100).length,4);
  assert.ok([4,5].includes(visits[0].stage));
  assert.deepEqual(visits.slice(0,3).map(({terrainArt})=>terrainArt),[8,9,10]);
  for(const {route} of visits) {
    assert.ok(route.waves.some(([,kind])=>kind==='marsConvoy'));
    assert.ok(route.waves.some(([,kind])=>kind==='dustRaid'));
  }
  const operation=visits[0];
  const mission=new Mission(profile,{operation,stage:operation.stage,stageCount:EXPEDITION_LENGTH});
  mission.time=mission.route.rescueAt;
  mission.updateObjectives(0);
  assert.equal(mission.rescue.state,'waiting');
  assert.match(mission.radio,/火星求救舱/);
  mission.enterBoss();
  mission.updateBoss(3);
  assert.ok(mission.boss.mars && !mission.boss.final);
  assert.equal(mission.bullets.active.filter(shot=>shot.style==='ionEnemy').length,8);
  for(const turret of mission.boss.parts.slice(0,2)) mission.damagePart(turret,turret.hp);
  assert.ok(mission.boss.escorts.corePending);
  mission.player.invuln=10;
  for(let i=0;i<360 && mission.boss.escorts.corePending;i++) mission.updateBoss(1/60);
  assert.ok(mission.enemies.some(enemy=>enemy.type==='gate'));
});

test('both new regions enter the seeded expedition early and return in the second half',()=>{
  for(const seed of [.07,.42,.91]) {
    const campaign=new Campaign(blankProfile(),()=>seed);
    for(const [id,firstStages,airframe,formation,art] of [
      ['glacier',[2,3],'comet','icePatrol',11],
      ['orbit',[8,9],'harpoon','dockGuard',12]
    ]) {
      const visits=campaign.stages.filter(entry=>entry.routeId===id);
      assert.ok(firstStages.includes(visits[0].stage));
      assert.ok(visits.some(entry=>entry.stage>100 && entry.fortress));
      for(const {route,airframes,terrainArt} of visits) {
        assert.equal(terrainArt,art);
        assert.equal(airframes[0],airframe);
        assert.equal(route.waves[0][1],formation);
      }
    }
  }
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
  assert.equal(retry.terrainArt,next.terrainArt);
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

  campaign.advance();
  while(campaign.session.stage<10) {
    clearStage(campaign.session);
    campaign.advance();
  }
  const final=campaign.session;
  exposeCore(final);
  const {beam}=final.boss;
  assert.equal(beam.kind,'sweep');
  assert.equal(final.boss.parts[2].locked,true);
  final.updateBoss(beam.warning+beam.active+beam.release+.01);
  assert.equal(final.boss.beam,null);
  assert.equal(final.boss.parts[2].locked,false);
});

test('ordinary bosses bring an entry pair and a second escort from the opposite flank',()=>{
  const mission=new Mission(blankProfile());
  mission.enterBoss();
  mission.updateBoss(.85);
  assert.equal(mission.enemies.length,0);
  mission.updateBoss(.1);
  assert.deepEqual(mission.enemies.map(({type})=>type),['interceptor','skimmer']);
  const side=Math.sign(mission.enemies[0].x);
  assert.equal(Math.sign(mission.enemies[1].x),-side);
  mission.updateBoss(7.55);
  assert.deepEqual(mission.enemies.slice(2).map(({type})=>type),['flanker','interceptor']);
  assert.equal(Math.sign(mission.enemies[2].x),-side);
  mission.updateBoss(10);
  assert.equal(mission.spawned,4);
});

test('fortress escorts wait for squad capacity and a break in heavy fire',()=>{
  const mission=new Mission(blankProfile(),{stage:10});
  mission.enterBoss();
  for(let i=0;i<8;i++) mission.spawn('skimmer',0,4);
  mission.updateBoss(1);
  assert.equal(mission.spawned,8);
  mission.enemies[0].dead=true;
  mission.updateBoss(1/60);
  assert.equal(mission.spawned,11);
  assert.equal(mission.enemies.filter(enemy=>!enemy.dead).length,10);

  for(const enemy of mission.enemies) enemy.dead=true;
  const {boss}=mission;
  mission.damagePart(boss.parts[0],boss.parts[0].hp);
  mission.damagePart(boss.parts[1],boss.parts[1].hp);
  mission.player.invuln=20;
  for(let i=0;i<60*9 && boss.escorts.corePending;i++) {
    mission.updateBoss(1/60);
    if(boss.attack) assert.equal(mission.spawned,11);
  }
  assert.equal(boss.escorts.corePending,false);
  assert.equal(mission.enemies.filter(enemy=>!enemy.dead).length,4);
  assert.ok(mission.enemies.some(enemy=>enemy.type==='warden' && !enemy.dead));
});

test('stage labels survive local storage with older route-only records',()=>{
  let saved=JSON.stringify({history:[{route:'harbor',score:400,time:20},{route:'basalt',stage:100,score:500,time:30}]});
  const storage={getItem:()=>saved,setItem:(_key,value)=>{saved=value;}};
  const profile=loadProfile(storage);
  recordRun(profile,{route:'ice',stage:200,score:900,time:45,markCount:2});
  writeProfile(profile,storage);
  assert.deepEqual(loadProfile(storage).history.map(run=>[run.route,run.stage]),[['ice',200],['harbor',null],['basalt',100]]);
});

test('a version-one checkpoint at stage 100 carries its loadout through stage 101',()=>{
  let raw;
  const storage={getItem:()=>raw,setItem:(_key,value)=>{raw=value;}};
  const profile=blankProfile(),campaign=new Campaign(profile,()=>.13);
  upgradeAirframe(campaign.session,'prism');
  equipSkill(campaign.session.skill,'arc');
  clearStage(campaign.session);
  profile.expedition={...campaign.save(),stage:100};
  writeProfile(profile,storage);
  let loaded=loadProfile(storage);
  const flagship=new Campaign(loaded,()=>.88,loaded.expedition);
  assert.equal(flagship.session.stage,100);
  assert.equal(flagship.session.player.aircraft,'prism');
  clearStage(flagship.session);
  profile.expedition=flagship.save();
  writeProfile(profile,storage);
  loaded=loadProfile(storage);
  const secondHalf=new Campaign(loaded,()=>.77,loaded.expedition);
  assert.deepEqual([secondHalf.session.stage,secondHalf.session.stageCount,secondHalf.session.player.aircraft,
    secondHalf.session.skill.id],[101,200,'prism','arc']);
});

test('stage-entry saves preserve the route seed and loadout, including a win before Next is pressed',()=>{
  let raw;
  const storage={getItem:()=>raw,setItem:(_key,value)=>{raw=value;}};
  const profile=blankProfile(),campaign=new Campaign(profile,()=>.13);
  upgradeAirframe(campaign.session,'kite');
  equipSkill(campaign.session.skill,'arc');
  earnExperience(campaign.session,1720);
  clearStage(campaign.session);
  profile.expedition=campaign.save();
  writeProfile(profile,storage);
  const loaded=loadProfile(storage);
  const resumed=new Campaign(loaded,()=>.88,loaded.expedition);
  const expected=campaign.advance();
  assert.deepEqual(resumed.stages,campaign.stages);
  assert.equal(resumed.session.terrainArt,expected.terrainArt);
  assert.deepEqual(resumed.session.player,expected.player);
  assert.deepEqual(resumed.session.skill,expected.skill);
  assert.equal(resumed.session.stage,2);
  resumed.session.status='defeat';
  assert.deepEqual(resumed.save(),profile.expedition);
});
