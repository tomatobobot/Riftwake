import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mission} from '../src/game/mission.js';
import {blankProfile,loadProfile,recordRun,writeProfile} from '../src/game/progress.js';
import {OVERDRIVE, WEAPONS} from '../src/game/rules.js';
import {equipSkill} from '../src/game/skills.js';

const fresh=()=>new Mission(blankProfile());
const tick=1/60;

test('controls move on both axes with automatic fire and bounded flight area',()=>{
  const g=fresh();
  for(let i=0;i<240;i++) g.step(tick,{x:1,y:1});
  assert.ok(g.player.x>5 && g.player.x<7.6);
  assert.ok(g.player.y>5 && g.player.y<12);
  assert.ok(g.bullets.active.some(b=>b.owner==='player'));
  assert.ok(g.spawned>=5);
});

test('enemy shots and listed shield layers deal real damage and respect invulnerability',()=>{
  const g=fresh(),p=g.player;
  g.fire(p.x,p.y+1,Math.PI,12,'enemy');g.updateBullets(.08);
  assert.equal(p.shield,0);assert.equal(p.hull,6);assert.equal(g.hits,1);
  assert.deepEqual(p.shieldImpact,{angle:-Math.PI/2,at:g.time,broken:true});
  g.fire(p.x,p.y+1,Math.PI,12,'enemy');g.updateBullets(.08);
  assert.equal(p.hull,6);
  p.invuln=0;g.fire(p.x,p.y+1,Math.PI,12,'enemy');g.updateBullets(.08);
  assert.equal(p.hull,5);assert.equal(p.lastDamage,'hull');
  p.invuln=0;p.shield=2;
  g.fire(p.x,p.y+1,Math.PI,12,'enemy');g.updateBullets(.08);
  assert.equal(p.shield,1);assert.equal(p.shieldImpact.broken,false);
});

test('heavy hits spend available shield layers and carry excess damage into the hull',()=>{
  const g=fresh(),p=g.player;
  const strike=()=>{
    g.fire(p.x,p.y+1,Math.PI,12,'enemy',2,'strike');
    g.updateBullets(.08);
  };
  p.shield=3;
  strike();
  assert.deepEqual([p.shield,p.hull,g.hits],[1,6,1]);
  strike();
  assert.deepEqual([p.shield,p.hull,g.hits],[1,6,1]);
  p.invuln=0;
  strike();
  assert.deepEqual([p.shield,p.hull,g.hits],[0,5,2]);
  assert.ok(p.shieldImpact.broken);
  p.invuln=0;
  p.hull=1;
  strike();
  assert.equal(p.hull,0);
  assert.equal(g.status,'defeat');
  assert.equal(g.aircraftWrecks.length,1);
});

test('a wing-side collision breaks shield, then a separate collision damages hull',()=>{
  const g=fresh(),p=g.player;
  const enemy=g.spawn('skimmer',p.x+.98,p.y);
  enemy.speed=0;
  enemy.interval=0;
  g.step(tick);
  assert.deepEqual([p.shield,p.hull,g.hits],[0,6,1]);
  assert.equal(p.shieldImpact.broken,true);
  assert.ok(g.effects.some(effect=>effect.kind==='impact' && effect.x>p.x));

  p.invuln=0;
  g.step(tick);
  assert.equal(g.hits,1);
  enemy.originX=3;
  g.updateEnemies(.5);
  assert.equal(g.hits,1);
  enemy.originX=.98;
  g.updateEnemies(.5);
  assert.deepEqual([p.shield,p.hull,g.hits],[0,5,2]);
});

test('airframe contact is detected when both aircraft cross within a single step',()=>{
  const g=fresh(),p=g.player;
  p.x=-2.5;
  p.y=-6;
  const enemy=g.spawn('skimmer',0,p.y+.32);
  g.step(.27,{touch:{x:2.5,y:p.y}});
  assert.ok(enemy.y<p.y && p.x===2.5);
  assert.deepEqual([p.shield,p.hull,g.hits],[0,6,1]);
});

test('aircraft near misses, turrets, phase and brief invulnerability do not damage by contact',()=>{
  const g=fresh(),p=g.player;
  const enemy=g.spawn('skimmer',p.x+.95,p.y+1.03);
  enemy.speed=0;
  g.spawn('turret',p.x,p.y);
  g.updateEnemies(tick);
  assert.equal(g.hits,0);
  enemy.x=enemy.originX=p.x;
  enemy.y=p.y;
  p.phase={x:1,y:0,left:.2};
  g.updateEnemies(tick);
  p.phase=null;
  p.invuln=.25;
  g.updateEnemies(tick);
  assert.equal(g.hits,0);
  p.invuln=0;
  g.updateEnemies(tick);
  assert.equal(g.hits,1);
});

test('each missed projectile charges overdrive once, and upgraded volleys expire',()=>{
  const g=fresh(),p=g.player;
  function pass(offset) {
    g.fire(p.x+offset,p.y+1,Math.PI,12,'enemy');
    g.updateBullets(.095);
  }
  g.fire(p.x+.58,p.y+1,Math.PI,12,'enemy');
  g.updateBullets(.04);
  assert.equal(p.charge,0);
  g.updateBullets(.055);
  assert.equal(p.charge,1);
  g.updateBullets(.025);
  assert.equal(p.charge,1);
  g.bullets.clear();
  pass(1.05);
  assert.equal(p.charge,1);
  for(let i=1;i<OVERDRIVE.grazes;i++) pass(.58);
  assert.equal(p.charge,0);
  assert.equal(p.overdrive,OVERDRIVE.duration);
  assert.equal(p.shield,1);
  pass(.63);
  assert.equal(p.charge,0);
  g.move({},tick);
  assert.ok(g.bullets.active.some(b=>b.style==='overdrive' && b.damage>WEAPONS.focus.damage));
  p.overdrive=tick/2;
  p.weapons.focus.cooldown=0;
  g.move({},tick);
  assert.ok(g.bullets.active.some(b=>b.owner==='player' && b.style==='focus' && b.damage===WEAPONS.focus.damage));
});

test('hit feedback starts at the swept contact point',()=>{
  const g=fresh();
  const target=g.spawn('skimmer',0,0);
  g.fire(0,-1.5,0,24,'player',WEAPONS.focus.damage);
  g.updateBullets(.1);
  const effect=g.effects.find(e=>e.kind==='impact');
  assert.ok(effect);
  assert.ok(Math.abs(effect.y+target.radius*.83)<1e-9);
  assert.equal(target.hitAt,g.time);
  assert.ok(g.audio.includes('impact'));
});

test('rescue succeeds after approach and escort, and targeted enemy fire can interrupt it',()=>{
  const g=fresh();g.time=27;g.updateObjectives(0);
  const {rescue}=g;
  g.player.x=rescue.x;g.player.y=rescue.y;
  for(let i=0;i<36;i++) g.updateObjectives(tick);
  assert.equal(rescue.state,'flight');
  for(let i=0;i<195;i++) g.updateObjectives(tick);
  assert.equal(rescue.state,'saved');assert.equal(g.marks.rescue,true);assert.equal(g.flight.experience,95);
  g.updateObjectives(4);assert.equal(g.flight.experience,95);

  const other=fresh();other.time=27;other.updateObjectives(0);
  other.rescue.state='flight';other.rescue.hp=1;
  other.fire(other.rescue.x,other.rescue.y+.9,Math.PI,8,'hunter');other.updateBullets(.1);
  assert.equal(other.rescue.state,'lost');assert.equal(other.marks.rescue,false);
});

test('a contested crate grants one reward or adds an enemy gunship when stolen',()=>{
  const g=fresh();g.time=52;g.updateObjectives(0);
  const drop=g.supply;g.player.x=drop.x;g.player.y=drop.y-2.0;
  for(let i=0;i<90;i++) g.updateObjectives(tick);
  assert.equal(drop.state,'taken');assert.equal(g.player.shield,2);assert.equal(g.flight.experience,80);
  assert.equal(g.player.shieldRefillAt,g.time);
  g.updateObjectives(1);assert.equal(g.flight.experience,80);

  const other=fresh();other.time=52;other.updateObjectives(0);
  for(let i=0;i<450 && other.supply.state==='falling';i++) {other.updateObjectives(tick);other.updateEnemies(tick);}
  assert.equal(other.supply.state,'stolen');assert.equal(other.marks.supply,false);
  assert.ok(other.enemies.some(enemy=>enemy.type==='gunship'));
});

test('EMP clears hostile fire locally, damages enemies and spends a charge once',()=>{
  const g=fresh(),p=g.player;
  equipSkill(g.skill,'emp');
  const enemy=g.spawn('skimmer',p.x,p.y+2);
  g.fire(p.x,p.y+1,Math.PI,4,'enemy');g.fire(7,11,Math.PI,4,'enemy');g.fire(p.x,p.y,0,9,'player');
  assert.equal(g.useSkill(),true);assert.equal(g.skill.left,0);assert.equal(enemy.dead,true);
  assert.equal(g.bullets.active.filter(b=>b.owner==='enemy').length,1);
  assert.equal(g.bullets.active.filter(b=>b.owner==='player').length,1);
  assert.equal(g.useSkill(),false);
});

test('the boss core is protected until both wings are lost and its marked beam deals damage',()=>{
  const g=fresh();g.enterBoss();const {boss}=g;
  const [port,starboard,core]=boss.parts;
  g.damagePart(core,999);assert.equal(core.hp,core.maxHp);
  g.damagePart(port,999);assert.equal(core.locked,true);
  g.damagePart(starboard,999);assert.equal(boss.phase,2);assert.equal(core.locked,false);
  boss.y=7.8;g.updateBoss(1.12);assert.ok(boss.beam);
  g.updateBoss(boss.beam.warning-.01);assert.equal(g.hits,0);
  g.updateBoss(.03);assert.equal(g.hits,1);
  assert.deepEqual([g.player.shield,g.player.hull],[0,5]);
  g.damagePart(core,999);assert.equal(g.status,'victory');assert.equal(g.report().victory,true);
});

test('actual fixed-step auto fire can finish the route with changing position, while holding still loses',()=>{
  function simulate(active,route='storm') {
    const g=new Mission({...blankProfile(),route});let target;
    for(let frame=0;frame<60*125 && g.status==='playing';frame++) {
      const p=g.player;
      if(active && frame%4===0) {
        const part=g.boss?.parts.find(k=>!k.dead && !k.locked);
        const objective=g.rescue?.state==='waiting'?g.rescue:g.supply?.state==='falling' && g.supply.age>.75?g.supply:null;
        const nearest=g.enemies.filter(e=>!e.dead && e.y>p.y).sort((a,b)=>Math.abs(a.x-p.x)+.12*a.y-Math.abs(b.x-p.x)-.12*b.y)[0];
        const pickup=g.pickups.find(item=>item.age>.18 && Math.hypot(item.x-p.x,item.y-p.y)<5.9 &&
          (item.kind==='airframe' || item.kind==='skill' && (!g.skill.id || g.skill.left<=1) ||
            item.kind==='shield' && p.shield<1 || item.kind==='repair' && p.hull<p.maxHull));
        const preferredX=objective?.x ?? part?.x ?? pickup?.x ?? nearest?.x ?? 0;
        const preferredY=objective?Math.min(7.6,objective.y-1):g.boss?-3.7:pickup?.y ?? -7;
        let best=-Infinity;
        for(const dx of [-2.2,-1.05,0,1.05,2.2]) for(const dy of [-1.6,0,1.6]) {
          const x=Math.max(-7.1,Math.min(7.1,p.x+dx)),y=Math.max(-10.7,Math.min(8.2,p.y+dy));
          let merit=-Math.abs(x-preferredX)*.93-Math.abs(y-preferredY)*.52-Math.abs(dx)*.09-Math.abs(dy)*.09;
          for(const b of g.bullets.active) if(b.owner!=='player') {
            for(const seconds of [.11,.22,.31]) {
              const step=Math.min(1,seconds/.15);
              const dist=Math.hypot(p.x+(x-p.x)*step-b.x-b.vx*seconds,p.y+(y-p.y)*step-b.y-b.vy*seconds);
              merit-=Math.max(0,.85-dist)*33;
            }
          }
          for(const e of g.enemies) if(!e.dead && e.type!=='turret') merit-=Math.max(0,e.radius+.95-Math.hypot(x-e.x,y-e.y+e.speed*.21))*10;
          for(const e of g.enemies) if(e.lock && Math.hypot(x-e.lock.x,y-e.lock.y)<1.6) merit-=12;
          const beam=g.boss?.beam;
          if(beam && beam.age>.52 && y<beam.from && Math.abs(x-beam.x)<beam.width*.5+.4) merit-=30;
          if(merit>best) {best=merit;target={x,y};}
        }
      }
      if(active && g.skill.id && g.skill.left &&
        g.bullets.active.filter(b=>b.owner!=='player' && Math.hypot(b.x-p.x,b.y-p.y)<3.8).length>(p.hull<=3?3:7)) {
        g.useSkill({touch:target});
      }
      g.step(tick,{touch:target});g.audio.length=0;
    }
    return g;
  }
  assert.equal(simulate(false).status,'defeat');
  for(const route of ['storm','harbor','ice']) {
    const run=simulate(true,route);
    assert.equal(run.status,'victory',route);
    assert.ok(run.time>run.route.bossTime && run.kills>40,route);
    assert.equal(run.report().route,route);
    assert.notEqual(run.report().aircraft,'player',route);
    if(route==='storm') {
      assert.equal(run.marks.rescue,true);
      assert.equal(run.marks.supply,true);
    }
  }
});

test('flight level records and existing equipment upgrades survive an independent save',()=>{
  const raw={credits:180,upgrades:{shield:1},skill:'missile'};
  const profile=loadProfile({getItem:()=>JSON.stringify(raw)});
  recordRun(profile,{victory:true,score:12340,time:91,markCount:2,level:5});
  const data=new Map();
  const storage={setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)};
  writeProfile(profile,storage);
  const loaded=loadProfile(storage),g=new Mission(loaded);
  assert.equal(loaded.best,12340);assert.equal(loaded.history[0].markCount,2);
  assert.equal(loaded.history[0].level,5);
  assert.equal(Object.hasOwn(loaded,'skill'),false);assert.equal(g.player.shield,2);
  assert.equal(g.flight.level,1);assert.equal(loaded.credits,180);
});
