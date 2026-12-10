const LEFT=['ArrowLeft','KeyA'],RIGHT=['ArrowRight','KeyD'];
const DOWN=['ArrowDown','KeyS'],UP=['ArrowUp','KeyW'];
const MOVE_KEYS=new Set([...LEFT,...RIGHT,...DOWN,...UP]);
const axis=(held,positive,negative)=>Number(positive.some(key=>held.has(key)))-Number(negative.some(key=>held.has(key)));

export class FlightInput {
  constructor(stage,{canFly,flight,onEscape,onSkill,onSuspend}) {
    this.stage=stage;
    this.held=new Set();
    this.drag=null;

    stage.addEventListener('pointerdown',e=>{
      if(!canFly() || this.drag || e.button>0) return;
      const {player,worldW,worldH}=flight();
      this.drag={
        id:e.pointerId,startX:e.clientX,startY:e.clientY,shipX:player.x,shipY:player.y,
        target:{x:player.x,y:player.y},scaleX:worldW*2/stage.clientWidth,scaleY:worldH*2/stage.clientHeight
      };
      stage.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    stage.addEventListener('pointermove',e=>{
      const drag=this.drag;
      if(drag?.id!==e.pointerId) return;
      drag.target.x=drag.shipX+(e.clientX-drag.startX)*drag.scaleX;
      drag.target.y=drag.shipY-(e.clientY-drag.startY)*drag.scaleY;
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture']) {
      stage.addEventListener(type,e=>{
        if(this.drag?.id===e.pointerId) this.drag=null;
      });
    }

    addEventListener('keydown',e=>{
      if(e.ctrlKey || e.metaKey || e.altKey) return;
      if(e.code==='Escape' && !e.repeat) {
        onEscape();
        return;
      }
      if(!canFly()) return;
      if(e.code==='Space') {
        if(e.target.closest?.('button')) return;
        e.preventDefault();
        if(!e.repeat) onSkill();
      }
      if(MOVE_KEYS.has(e.code)) {
        e.preventDefault();
        this.held.add(e.code);
      }
    });
    addEventListener('keyup',e=>this.held.delete(e.code));
    addEventListener('blur',onSuspend);
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden && canFly()) onSuspend();
    });
  }

  read() {
    return {x:axis(this.held,RIGHT,LEFT),y:axis(this.held,UP,DOWN),touch:this.drag?.target};
  }

  cancelDrag() {
    if(this.drag) this.clear();
  }

  clear() {
    const drag=this.drag;
    this.drag=null;
    this.held.clear();
    if(drag && this.stage.hasPointerCapture(drag.id)) this.stage.releasePointerCapture(drag.id);
  }
}
