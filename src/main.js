import { Mission } from './combat.js';
import { OceanScene } from './scene.js';
import { FlightHud } from './hud.js';
import { GameInterface } from './interface.js';
import { FlightAudio } from './audio.js';
import { FrameClock } from './frame-clock.js';
import { buyUpgrade, loadProfile, recordRun, writeProfile } from './progress.js';

function create(tag,id,className) {
  const node=document.createElement(tag);
  if(id) node.id=id;
  if(className) node.className=className;
  return node;
}

const shell=create('div','shell','game');
const stage=create('main','stage','flight-stage');
const world=create('canvas','world');
const hudCanvas=create('canvas','hud');
const interfaceCanvas=create('canvas','interface','game-interface');
const controls=create('div','','game-controls');
const screenDetails=create('p','screen-details','sr-only');
const announcement=create('p','announcement','sr-only');

stage.tabIndex=-1;
stage.setAttribute('aria-label','风暴水道游戏视图');
stage.setAttribute('aria-describedby','screen-details');
announcement.setAttribute('role','status');
for(const canvas of [world,hudCanvas,interfaceCanvas]) canvas.setAttribute('aria-hidden','true');
stage.append(world,hudCanvas);
shell.append(stage,interfaceCanvas,controls,screenDetails,announcement);
document.body.append(shell);

const clock=new FrameClock();
const profile=loadProfile();
const audio=new FlightAudio(profile.muted);
const held=new Set();
const LEFT=['ArrowLeft','KeyA'],RIGHT=['ArrowRight','KeyD'],DOWN=['ArrowDown','KeyS'],UP=['ArrowUp','KeyW'];
const moveKeys=new Set([...LEFT,...RIGHT,...UP,...DOWN]);
const step=1/60;
const flightHelp='方向键、WASD 或拖动飞行。主炮自动开火。空格释放 EMP，Esc 暂停。';
const mobile=matchMedia('(max-width: 640px) and (pointer: coarse)');
let view,hud,session,report,screen='ready',drag=null,elapsed=0,budget=0,lastRadio='',lastEmp='';
let dirty=true,uiDirty=true,stopped=false,hangarMessage='';

const menu=new GameInterface(interfaceCanvas,controls,activate,()=>{uiDirty=true;});

function describeScreen() {
  if(screen==='records') {
    return profile.history.map(run=>`${run.victory?'突破成功':'任务结束'}，${run.score} 分，完成 ${run.markCount} 项，${run.time} 秒。`).join('') || '暂无战绩';
  }
  if(screen==='hangar') {
    const status=session?.status==='playing'?'任务结束后可升级。':hangarMessage;
    return `机库，${profile.credits} 回收点。${status}`;
  }
  if(screen==='results') {
    const objectives=[['平台',report.victory],['救援',report.rescue],['补给',report.supply]];
    const progress=objectives.map(([name,done])=>`${name}${done?'已完成':'未完成'}`).join('，');
    return `${report.victory?'突破成功':'任务结束'}，${report.score} 分，回收点加 ${report.salvage}，击落 ${report.kills}，受击 ${report.hits}。${progress}。`;
  }
  if(screen==='error') return '图形初始化失败。请用支持 WebGL2 的浏览器打开游戏。';
  return flightHelp;
}

function drawInterface() {
  if(!menu.stage) return;
  menu.draw({screen,profile,session,report,hangarMessage});
  uiDirty=false;
}

function setScreen(next,focus) {
  screen=next;
  shell.dataset.screen=next;
  clearInput();
  budget=0;
  clock.reset(performance.now());
  dirty=true;
  screenDetails.textContent=describeScreen();
  drawInterface();
  if(focus==='stage') stage.focus({preventScroll:true});
  else if(focus) menu.focus(focus);
}

function clearInput() {
  if(drag && stage.hasPointerCapture(drag.id)) stage.releasePointerCapture(drag.id);
  drag=null;
  held.clear();
}

function go(next) {
  if(stopped) return;
  if(next==='ready' && session?.status==='playing') {
    setScreen('paused','resume');
    return;
  }
  hangarMessage='';
  setScreen(next);
}

function begin() {
  if(stopped) return;
  audio.unlock();
  session=new Mission(profile);
  report=null;
  lastRadio='';
  lastEmp='';
  announcement.textContent='';
  setScreen('playing','stage');
  updateBattleUI();
}

function resume() {
  if(stopped || session?.status!=='playing') return;
  audio.unlock();
  setScreen('playing','stage');
}

function finish() {
  report=session.report();
  recordRun(profile,report);
  writeProfile(profile);
  setScreen('results','retry');
}

function updateBattleUI() {
  const {left,cooldown}=session.emp;
  const emp=`${left}:${cooldown>0}`;
  if(lastEmp!==emp) {lastEmp=emp;uiDirty=true;}
  if(lastRadio!==session.radio) {
    lastRadio=session.radio;
    announcement.textContent=lastRadio;
  }
}

function launchEmp() {
  if(screen==='playing' && session.useEmp()) updateBattleUI();
}

function activate(id) {
  if(stopped) return;
  if(id.startsWith('nav-')) {go(id.slice(4));return;}
  if(id.startsWith('loadout-') && screen==='ready') {
    profile.loadout=id.slice(8);
    writeProfile(profile);
    uiDirty=true;
    return;
  }
  if(id.startsWith('upgrade-') && session?.status!=='playing') {
    if(buyUpgrade(profile,id.slice(8))) {
      writeProfile(profile);
      hangarMessage='升级完成';
      screenDetails.textContent=describeScreen();
      announcement.textContent=hangarMessage;
      uiDirty=true;
    }
    return;
  }
  switch(id) {
    case 'start':
    case 'restart':
    case 'retry': begin();break;
    case 'resume': resume();break;
    case 'pause': setScreen('paused','resume');break;
    case 'emp': launchEmp();break;
    case 'brand':
    case 'back': go('ready');break;
    case 'result-hangar': go('hangar');menu.focus('nav-hangar');break;
    case 'audio':
      audio.muted=profile.muted=!profile.muted;
      audio.unlock();
      writeProfile(profile);
      uiDirty=true;
      break;
  }
}

const axis=(positive,negative)=>Number(positive.some(key=>held.has(key)))-Number(negative.some(key=>held.has(key)));

function bind() {
  stage.addEventListener('pointerdown',e=>{
    if(screen!=='playing' || drag || e.button>0) return;
    const p=session.player;
    drag={
      id:e.pointerId,startX:e.clientX,startY:e.clientY,shipX:p.x,shipY:p.y,target:{x:p.x,y:p.y},
      scaleX:view.worldW*2/stage.clientWidth,scaleY:view.worldH*2/stage.clientHeight
    };
    stage.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  stage.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId) return;
    drag.target.x=drag.shipX+(e.clientX-drag.startX)*drag.scaleX;
    drag.target.y=drag.shipY-(e.clientY-drag.startY)*drag.scaleY;
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture']) stage.addEventListener(type,e=>{
    if(drag?.id===e.pointerId) drag=null;
  });
  addEventListener('keydown',e=>{
    if(stopped || e.ctrlKey || e.metaKey || e.altKey) return;
    if(e.code==='Escape' && !e.repeat) {
      if(screen==='playing') setScreen('paused','resume');
      else if(screen==='paused') resume();
      else if(screen!=='ready') go('ready');
      return;
    }
    if(screen!=='playing') return;
    if(e.code==='Space') {
      if(e.target.closest?.('button')) return;
      e.preventDefault();
      if(!e.repeat) launchEmp();
    }
    if(moveKeys.has(e.code)) {e.preventDefault();held.add(e.code);}
  });
  addEventListener('keyup',e=>held.delete(e.code));
  addEventListener('blur',()=>{if(screen==='playing') setScreen('paused');else clearInput();});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && screen==='playing') setScreen('paused');
  });
  world.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    stopped=true;
    setScreen('error');
  });
}

function resize() {
  const {clientWidth:w,clientHeight:h,offsetLeft:x,offsetTop:y}=stage;
  if(!w || !h) return;
  if(drag) clearInput();
  const radius=parseFloat(getComputedStyle(stage).borderTopLeftRadius);
  menu.resize(shell.clientWidth,shell.clientHeight,{x,y,w,h,radius});
  if(view && !stopped) {
    view.resize(w,h);
    hud.resize(w,h);
    dirty=true;
  }
  drawInterface();
}

function run(now) {
  if(stopped) return;
  requestAnimationFrame(run);
  const fps=screen==='playing'?(mobile.matches?40:60):screen==='ready' && !view.reduced?(mobile.matches?16:24):0;
  const dt=fps?clock.tick(now,fps):null;
  if(screen==='playing' && dt!==null) {
    budget+=dt;
    const input={x:axis(RIGHT,LEFT),y:axis(UP,DOWN),touch:drag?.target};
    while(budget>=step && session.status==='playing') {session.step(step,input);budget-=step;}
    for(const type of session.audio) audio.play(type);
    session.audio.length=0;
    if(session.status!=='playing') finish();
    else updateBattleUI();
  }
  if(dt!==null) elapsed+=dt;
  if(dt!==null || dirty) {
    view.draw(session,screen,elapsed);
    hud.draw(session,screen);
    dirty=false;
  }
  if(uiDirty) drawInterface();
}

try {
  view=new OceanScene(world,()=>{dirty=true;});
  hud=new FlightHud(hudCanvas,view);
  bind();
  resize();
  setScreen('ready');
  requestAnimationFrame(run);
} catch (error) {
  console.error(error);
  stopped=true;
  resize();
  setScreen('error');
  announcement.textContent=screenDetails.textContent;
}
const observer=new ResizeObserver(resize);
observer.observe(shell);
observer.observe(stage);
