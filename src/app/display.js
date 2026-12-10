import {AtlasTextures} from '../render/atlas-textures.js';
import {OceanScene} from '../render/scene.js';
import {FlightHud} from '../ui/hud.js';
import {GameInterface} from '../ui/interface.js';
import {describeScreen} from '../ui/screen-description.js';

function create(tag,id,className) {
  const node=document.createElement(tag);
  if(id) node.id=id;
  if(className) node.className=className;
  return node;
}

export class GameDisplay {
  constructor(root,state,activate,renderBudget,requestFrame) {
    this.state=state;
    this.renderBudget=renderBudget;
    this.requestFrame=requestFrame;
    this.sceneDirty=true;
    this.uiDirty=true;
    this.lastRadio='';
    this.lastSkill='';
    this.lastLevel=1;
    this.lastAirframe=null;

    this.shell=create('div','shell','game');
    this.stage=create('main','stage','flight-stage');
    this.world=create('canvas','world');
    this.hudCanvas=create('canvas','hud');
    const interfaceCanvas=create('canvas','interface','game-interface');
    const controls=create('div','','game-controls');
    this.details=create('p','screen-details','sr-only');
    this.announcement=create('p','announcement','sr-only');

    this.stage.tabIndex=-1;
    this.stage.setAttribute('aria-label','风暴水道游戏视图');
    this.stage.setAttribute('aria-describedby','screen-details');
    this.announcement.setAttribute('role','status');
    for(const canvas of [this.world,this.hudCanvas,interfaceCanvas]) canvas.setAttribute('aria-hidden','true');
    this.stage.append(this.world,this.hudCanvas);
    this.shell.append(this.stage,interfaceCanvas,controls,this.details,this.announcement);
    root.append(this.shell);
    this.atlases=new AtlasTextures(renderBudget.lowPower,()=>{
      this.sceneDirty=true;
      this.uiDirty=true;
      this.requestFrame();
    });
    this.menu=new GameInterface(interfaceCanvas,controls,activate,this.atlases,()=>{
      this.uiDirty=true;
      this.requestFrame();
    });
  }

  initializeWorld(onContextLost) {
    this.view=new OceanScene(this.world,()=>{
      this.sceneDirty=true;
      this.requestFrame();
    },this.renderBudget,this.atlases);
    this.hud=new FlightHud(this.hudCanvas,this.view);
    this.world.addEventListener('webglcontextlost',event=>{
      event.preventDefault();
      onContextLost();
    });
  }

  observeLayout(onResize) {
    this.resize();
    const observer=new ResizeObserver(()=>{
      if(this.resize()) onResize();
    });
    observer.observe(this.shell);
    observer.observe(this.stage);
  }

  resize() {
    const {clientWidth:w,clientHeight:h,offsetLeft:x,offsetTop:y}=this.stage;
    if(!w || !h) return;
    const radius=parseFloat(getComputedStyle(this.stage).borderTopLeftRadius);
    const sw=this.shell.clientWidth,sh=this.shell.clientHeight,dpr=globalThis.devicePixelRatio || 1;
    const layout=`${sw},${sh},${x},${y},${w},${h},${radius},${dpr}`;
    if(layout===this.layout) return;
    this.layout=layout;
    this.menu.resize(sw,sh,{x,y,w,h,radius},this.renderBudget.overlayRatio(sw,sh,dpr));
    if(this.view && this.state.screen!=='error') {
      this.view.resize(w,h);
      this.hud.resize(w,h,this.renderBudget.overlayRatio(w,h,dpr));
      this.sceneDirty=true;
    }
    this.drawInterface();
    this.requestFrame();
    return true;
  }

  showScreen(focus) {
    this.shell.dataset.screen=this.state.screen;
    this.sceneDirty=true;
    this.details.textContent=describeScreen(this.state);
    this.drawInterface();
    this.requestFrame();
    if(focus==='stage') this.stage.focus({preventScroll:true});
    else if(focus) this.menu.focus(focus);
  }

  showError() {
    this.showScreen();
    this.announce(this.details.textContent);
  }

  refreshInterface({scene=false}={}) {
    this.details.textContent=describeScreen(this.state);
    this.uiDirty=true;
    if(scene) this.sceneDirty=true;
    this.requestFrame();
  }

  announce(text) {
    this.announcement.textContent=text;
  }

  resetBattle() {
    this.lastRadio='';
    this.lastSkill='';
    this.lastLevel=1;
    this.lastAirframe=null;
    this.announce('');
  }

  syncBattle() {
    const {session}=this.state,{id,left,cooldown}=session.skill;
    const skill=`${id}:${left}:${cooldown>0}`;
    if(this.lastSkill!==skill) {
      this.lastSkill=skill;
      this.uiDirty=true;
    }
    if(this.lastAirframe!==session.player.aircraft) {
      this.lastAirframe=session.player.aircraft;
      this.details.textContent=describeScreen(this.state);
    }
    const {level,lastUpgrade}=session.flight;
    if(level!==this.lastLevel) this.announce(`战机升到 ${level} 级。${lastUpgrade.label}。`);
    else if(this.lastRadio!==session.radio) this.announce(session.radio);
    this.lastLevel=level;
    this.lastRadio=session.radio;
  }

  drawInterface() {
    if(!this.menu.stage) return;
    this.menu.draw(this.state);
    this.uiDirty=false;
  }

  draw(elapsed,ticked,aftermath) {
    const {session,screen}=this.state;
    if(ticked || this.sceneDirty) {
      this.view.draw(session,screen,elapsed,aftermath,this.state.profile.route);
      this.hud.draw(session,screen);
      this.sceneDirty=false;
    }
    if(this.uiDirty) this.drawInterface();
  }
}
