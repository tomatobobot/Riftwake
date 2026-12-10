// Native hit areas share the same bounds as their painted Canvas buttons.
export class CanvasControls {
  constructor(controls,activate,invalidate) {
    this.controls=controls;
    this.buttons=new Map();
    this.hover=matchMedia('(hover: hover) and (pointer: fine)');
    controls.addEventListener('click',event=>{
      const button=event.target.closest('button');
      if(button && !button.disabled) activate(button.id);
    });
    for(const type of ['pointerover','pointerout','pointerdown','pointerup','pointercancel','focusin','focusout']) {
      controls.addEventListener(type,invalidate);
    }
  }

  begin() {
    this.visible=new Map();
  }

  focus(id) {
    this.buttons.get(id)?.focus({preventScroll:true});
  }

  register(id,control) {
    this.visible.set(id,control);
    const element=this.buttons.get(id);
    return {
      hovering:this.hover.matches && element?.matches(':hover') && !control.disabled,
      active:element?.matches(':active') && !control.disabled,
      focused:element?.matches(':focus-visible')
    };
  }

  sync() {
    for(const [id,button] of this.buttons) {
      if(!this.visible.has(id)) {button.remove();this.buttons.delete(id);}
    }
    let previous=null;
    for(const [id,{label,rect,disabled,pressed,current,title,description}] of this.visible) {
      let button=this.buttons.get(id);
      if(!button) {
        button=document.createElement('button');
        button.type='button';
        button.id=id;
        button.className='game-control';
        this.buttons.set(id,button);
      }
      const next=previous?previous.nextElementSibling:this.controls.firstElementChild;
      if(button!==next) this.controls.insertBefore(button,next);
      previous=button;
      const [x,y,w,h]=rect;
      Object.assign(button.style,{left:`${x}px`,top:`${y}px`,width:`${w}px`,height:`${h}px`});
      button.disabled=disabled;
      button.setAttribute('aria-label',label);
      button.title=title || '';
      if(pressed===undefined) button.removeAttribute('aria-pressed');
      else button.setAttribute('aria-pressed',String(pressed));
      if(current) button.setAttribute('aria-current','page');
      else button.removeAttribute('aria-current');
      if(description) button.setAttribute('aria-describedby','screen-details');
      else button.removeAttribute('aria-describedby');
    }
  }
}
