import {ATLAS_SIZE, SKILL_IMAGES, terrainPreviewColumns, terrainPreviewUrl} from '../assets.js';
import {AIRCRAFT, SKILLS} from '../game/equipment.js';
import {ROUTES} from '../game/routes.js';
import {drawRoutePicker} from './route-picker.js';
import {CanvasControls} from './controls.js';
import {stageObjectives} from './screen-description.js';

const FONT='Inter,"PingFang SC","Microsoft YaHei",system-ui,sans-serif';
const PAGE='#0c171d', INK='#edf4f1', MUTED='#a6b9bb', ACCENT='#e4efc4', LINE='#9dbcb45c';
const money=value=>value.toLocaleString('en-US');

export class GameInterface {
  constructor(canvas,activate,atlases,invalidate) {
    this.canvas=canvas;
    this.ctx=canvas.getContext('2d');
    this.controls=new CanvasControls(canvas,activate,invalidate);
    this.touch=matchMedia('(pointer: coarse)');
    this.touch.addEventListener('change',invalidate);
    this.atlases=atlases;
    this.invalidate=invalidate;
  }

  resize(w,h,stage,dpr) {
    this.w=w;
    this.h=h;
    this.stage=stage;
    this.canvas.width=Math.floor(w*dpr);
    this.canvas.height=Math.floor(h*dpr);
  }

  focus(id) {
    this.controls.focus(id);
  }

  box(x,y,w,h,r,fill,stroke) {
    const c=this.ctx;
    c.beginPath();
    c.roundRect(x,y,w,h,r);
    if(fill) {c.fillStyle=fill;c.fill();}
    if(stroke) {c.lineWidth=1;c.strokeStyle=stroke;c.stroke();}
  }

  text(value,x,y,{size=13,color=INK,weight=600,align='left',width}={}) {
    const c=this.ctx;
    c.font=`${weight} ${size}px ${FONT}`;
    c.textAlign=align;
    c.textBaseline='middle';
    c.fillStyle=color;
    if(width) c.fillText(value,x,y,width);
    else c.fillText(value,x,y);
  }

  sprite({atlas,left,top,size,atlasSize=ATLAS_SIZE},x,y,displaySize) {
    const image=this.atlases.get(atlas)?.image;
    if(!image) {
      this.atlases.request(atlas);
      return false;
    }
    const scale=image.naturalWidth/atlasSize,region=size*scale;
    this.ctx.drawImage(image,left*scale,top*scale,region,region,x,y,displaySize,displaySize);
    return true;
  }

  terrainPreview(index,x,y,w,h) {
    if(!this.terrainArt) {
      this.terrainArt=new Image();
      this.terrainArt.addEventListener('load',this.invalidate,{once:true});
      this.terrainArt.src=terrainPreviewUrl;
    }
    const image=this.terrainArt,column=terrainPreviewColumns.indexOf(index);
    if(!image.naturalWidth || column<0) return;
    const tileW=image.naturalWidth/terrainPreviewColumns.length,tileH=image.naturalHeight;
    const scale=Math.max(w/tileW,h/tileH),sourceW=w/scale,sourceH=h/scale,c=this.ctx;
    c.save();
    c.beginPath();c.roundRect(x,y,w,h,5);c.clip();
    c.drawImage(image,column*tileW+(tileW-sourceW)/2,(tileH-sourceH)/2,sourceW,sourceH,x,y,w,h);
    c.restore();
  }

  icon(name,x,y,color) {
    const c=this.ctx;
    c.save();
    c.translate(x,y);
    c.fillStyle=color;
    c.strokeStyle=color;
    c.lineWidth=1.65;
    c.lineCap='round';
    c.lineJoin='round';
    c.beginPath();
    if(name==='plane' || name==='muted' || name==='sound') {
      const shape=name==='plane'
        ? [[0,-10],[2,-4],[9,4],[9,7],[2,4],[1,10],[-1,10],[-2,4],[-9,7],[-9,4],[-2,-4]]
        : [[-11,-4],[-7,-4],[-2,-8],[-2,8],[-7,4],[-11,4]];
      c.moveTo(...shape[0]);
      for(const point of shape.slice(1)) c.lineTo(...point);
      c.closePath();
      c.fill();
      if(name!=='plane') {
        c.beginPath();
        if(name==='muted') {c.moveTo(2,5);c.lineTo(10,-4);}
        else c.arc(1,0,7,-.85,.85);
        c.stroke();
      }
    } else if(name==='pause') {
      c.fillRect(-5,-7,3,14);
      c.fillRect(2,-7,3,14);
    } else if(name==='emp') {
      c.moveTo(1,-8);c.lineTo(-4,1);c.lineTo(3,1);c.lineTo(-1,8);c.stroke();
    } else if(name==='missile') {
      c.rotate(.46);
      for(const side of [-4,4]) {
        c.moveTo(side,-8);c.lineTo(side+2,-4);c.lineTo(side+2,4);
        c.lineTo(side-2,4);c.lineTo(side-2,-4);c.closePath();
        c.moveTo(side,6);c.lineTo(side,9);
      }
      c.stroke();
    } else if(name==='arrow') {
      c.moveTo(-8,0);c.lineTo(8,0);c.moveTo(3,-5);c.lineTo(8,0);c.lineTo(3,5);c.stroke();
    }
    c.restore();
  }

  button(id,text,x,y,w,h,options={}) {
    const {kind='quiet',icon,selected=false,disabled=false,label=text}=options;
    const {hovering,active,focused}=this.controls.register(id,{label,rect:[x,y,w,h],disabled});

    const primary=kind==='primary', nav=kind==='nav', plain=kind==='brand'||nav&&!selected;
    const fill=primary?(active?'#c6d4a4':hovering?'#f2f9dc':ACCENT):
      active?'#12252b':selected||hovering?'#263f43':disabled?'#142a33':'#10252deb';
    const color=primary?'#172721':disabled?MUTED:selected&&!nav?ACCENT:plain&&nav&&!hovering?MUTED:INK;
    if(!plain || hovering) this.box(x,y,w,h,8,fill,primary?null:selected&&!nav?'#e4efc491':LINE);
    if(focused) this.box(x-2,y-2,w+4,h+4,10,null,ACCENT);
    const cy=y+h/2;
    if(kind==='brand') {
      this.icon(icon,text?x+11:x+w/2,cy,ACCENT);
      if(text) this.text(text,x+28,cy,{weight:750,size:14});
    } else if(primary) {
      this.text(text,x+w/2,cy,{weight:800,size:16,align:'center',color});
      this.icon('arrow',x+w-25,cy,color);
    } else if(icon && text) {
      const size=13,iconWidth=14,gap=7;
      this.ctx.font=`600 ${size}px ${FONT}`;
      const labelLeft=x+(w-this.ctx.measureText(text).width-iconWidth-gap)/2+iconWidth+gap;
      this.icon(icon,labelLeft-gap-iconWidth/2,cy,selected?ACCENT:color);
      this.text(text,labelLeft,cy,{color,size});
    } else if(icon) {
      this.icon(icon,x+w/2,cy,color);
    } else {
      this.text(text,x+w/2,cy,{align:'center',color,width:w-10});
    }
  }

  header(screen,profile) {
    const left=Math.max(4,(this.w-590)/2),right=this.w-left;
    const style=getComputedStyle(this.canvas.parentElement);
    const safeTop=parseFloat(style.paddingTop)-parseFloat(style.getPropertyValue('--header-height'));
    const y=(this.stage.y+safeTop-44)/2,cx=this.w/2,step=this.w<390?44:54;
    const compact=this.w<310;
    this.button('brand',compact?'':'打飞机',left,y,compact?44:72,44,{kind:'brand',icon:'plane',label:'打飞机，返回出击'});
    const tab=screen==='records'?'records':'ready';
    for(const [i,[name,label]] of [['ready','出击'],['records','战绩']].entries()){
      this.button(`nav-${name}`,label,cx+(i-1)*step,y,step,44,{kind:'nav',selected:tab===name});
    }
    this.button('audio','',right-44,y,44,44,{
      icon:profile.muted?'muted':'sound',label:profile.muted?'开启游戏音效':'关闭游戏音效'
    });
  }

  ready(profile) {
    const {x,y,w,h}=this.stage,c=this.ctx;
    const shade=c.createLinearGradient(0,y,0,y+h);
    shade.addColorStop(0,'#06171db5');
    shade.addColorStop(.31,'#06171d00');
    shade.addColorStop(.57,'#081a2000');
    shade.addColorStop(.91,'#081a20dc');
    shade.addColorStop(1,'#07181efa');
    c.fillStyle=shade;
    c.fillRect(x,y,w,h);
    const cx=x+w/2,short=h<450;
    const size=short?34:Math.min(70,Math.max(45,innerWidth*.094));
    const titleY=short?30:Math.min(92,Math.max(42,innerHeight*.1))+size/2;
    this.text('风暴水道',cx,y+titleY,{size,align:'center',weight:850,color:'#f5f7e8'});
    const route=ROUTES[profile.route];
    this.button('route-open',`${route.name} ›`,x+w-118,y+(short?54:13),104,44,{
      label:`选择远征起点，当前${route.name}`
    });
    const bw=Math.min(300,w-28),bx=cx-bw/2;
    const startH=short?44:52,ctaY=y+h-(short?12:Math.min(42,Math.max(20,innerHeight*.05)))-20-startH;
    this.button('start','开始三关远征',bx,ctaY,bw,startH,{kind:'primary'});
    this.text(this.touch.matches?'拖动飞行 · 主炮自动开火':'WASD 移动 · 主炮自动开火',cx,ctaY+startH+15,{
      align:'center',size:12,color:'#c2d0ce',weight:500
    });
  }

  battle(session) {
    const {x,y,w,h}=this.stage,{id,left,cooldown}=session.skill;
    const skill=SKILLS[id];
    this.button('pause','',x+w-58,y+14,44,44,{icon:'pause',label:'暂停游戏'});
    const bx=x+w-116,by=y+h-60,disabled=!skill || left===0 || cooldown>0;
    this.button('skill','',bx,by,102,46,{
      disabled,label:skill?`${skill.name}，自动释放，剩余 ${left} 次。点击可提前释放。`:'技能栏为空，拾取掉落技能后自动使用'
    });
    if(!skill) {
      this.text('技能未装备',bx+51,by+23,{align:'center',size:12,color:MUTED});
      return;
    }
    const c=this.ctx;
    c.save();
    c.globalAlpha=disabled?.53:1;
    if(!this.sprite(SKILL_IMAGES[id],bx+8,by+6,34)) this.icon(id==='missile'?id:'emp',bx+25,by+23,skill.color);
    this.text(`${skill.short} ${left}`,bx+67,by+17,{color:skill.color,align:'center',size:12,width:53});
    this.text('自动',bx+67,by+32,{color:MUTED,align:'center',size:10});
    c.restore();
  }

  panel(title,height,aside='') {
    const stage=this.stage,w=Math.min(stage.w-24,360);
    const x=stage.x+(stage.w-w)/2,y=stage.y+(stage.h-height)/2;
    this.box(x,y,w,height,12,'#11262ef5',LINE);
    const left=x+18,right=x+w-18,top=y+28;
    this.text(title,left,top,{size:24,weight:750,width:right-left});
    if(aside) this.text(aside,right,top,{size:12,color:ACCENT,align:'right',width:w-125});
    return {left,right,top,width:right-left};
  }

  paused() {
    const {left,top,width}=this.panel('已暂停',170);
    this.button('resume','继续战斗',left,top+24,width,46,{kind:'primary'});
    this.button('restart','重打本关',left,top+78,width,44);
  }

  results(report,nextRoute,stageCount) {
    const title=report.victory?(nextRoute?'关卡突破':'远征完成'):'任务结束';
    const {left,top,width}=this.panel(title,244,`第${report.stage}/${stageCount}关`);
    const goals=stageObjectives(report),badge=Math.min(55,(width-(goals.length-1)*6)/goals.length);
    for(const [i,[name,done]] of goals.entries()) {
      const x=left+i*(badge+6);
      this.box(x,top+23,badge,24,5,done?'#d9eac52b':'#a9c5c01a');
      this.text(`${done?'✓':'◇'} ${name}`,x+badge/2,top+35,{align:'center',size:11,width:badge-3,color:done?ACCENT:MUTED});
    }
    const stats=[['得分',money(report.score)],['等级',`Lv.${report.level}`],['击落',report.kills],['受击',report.hits]];
    const tile=(width-15)/4;
    for(const [i,[label,value]] of stats.entries()) {
      const x=left+i*(tile+5);
      this.box(x,top+54,tile,39,5,'#a9c5c00d',LINE);
      this.text(label,x+tile/2,top+65,{align:'center',color:MUTED,size:10});
      this.text(value,x+tile/2,top+81,{align:'center',weight:750,width:tile-7});
    }
    const note=nextRoute?`下一站 · ${ROUTES[nextRoute].name}`:AIRCRAFT[report.aircraft].name;
    this.text(note,left+width/2,top+105,{align:'center',color:MUTED,size:11,width});
    if(nextRoute) {
      this.button('next-stage','进入下一关',left,top+116,width,44,{
        kind:'primary',label:`进入下一关，${ROUTES[nextRoute].name}`
      });
    } else {
      this.button('retry',report.victory?'再次远征':'重打本关',left,top+116,width,44,{kind:'primary'});
    }
    this.button('back',report.victory && !nextRoute?'返回出击':'结束远征',left,top+166,width,44);
  }

  records(profile) {
    const rows=profile.history,rowH=this.stage.h<360?26:38,listH=Math.max(34,rows.length*rowH);
    const {left,right,top,width}=this.panel('战绩',112+listH,rows.length?`最佳 ${money(profile.best)}`:'');
    if(!rows.length) this.text('暂无战绩',left,top+36,{color:MUTED});
    for(const [i,run] of rows.entries()) {
      const y=top+22+i*rowH;
      const chapter=run.stage?`第${run.stage}关 · `:'';
      this.text(chapter+(run.victory?'突破成功':'任务结束'),left,y+8,{size:12});
      const level=run.level?` · Lv.${run.level}`:'';
      this.text(`${ROUTES[run.route].name} · ${run.markCount}/${run.markTotal} · ${run.time} 秒${level}`,left,y+21,{color:MUTED,size:10,width:width-56});
      this.text(money(run.score),right,y+13,{size:14,align:'right',color:ACCENT});
    }
    this.button('back','返回出击',left,top+26+listH,width,44);
  }

  draw(state) {
    const {screen,profile,session,report,campaign}=state;
    if(screen!==this.screen) {
      this.controls.reset();
      this.screen=screen;
    }
    const c=this.ctx,{x,y,w,h,radius}=this.stage;
    c.setTransform(this.canvas.width/this.w,0,0,this.canvas.height/this.h,0,0);
    c.clearRect(0,0,this.w,this.h);
    this.controls.begin();
    const backdrop=c.createRadialGradient(this.w/2,y+Math.min(250,h/2),0,this.w/2,y+Math.min(250,h/2),this.w/2);
    backdrop.addColorStop(0,'#25424a');
    backdrop.addColorStop(1,'#25424a00');
    c.fillStyle=backdrop;
    c.fillRect(0,0,this.w,this.h);
    this.header(screen,profile);
    c.save();
    c.beginPath();
    c.roundRect(x,y,w,h,radius);
    c.clip();
    c.clearRect(x,y,w,h);
    if(screen==='ready') this.ready(profile);
    else if(screen==='playing') this.battle(session);
    else {
      c.fillStyle='#07151bab';
      c.fillRect(x,y,w,h);
      if(screen==='paused') this.paused();
      if(screen==='results') this.results(report,campaign?.nextRoute,session.stageCount);
      if(screen==='routes') drawRoutePicker(this,profile);
      if(screen==='records') this.records(profile);
      if(screen==='error') {
        c.fillStyle=PAGE;
        c.fillRect(x,y,w,h);
        const {left,top,width}=this.panel('图形初始化失败',96);
        this.text('请用支持 WebGL2 的浏览器打开游戏。',left,top+35,{color:MUTED,width});
      }
    }
    c.restore();
    this.box(x+.5,y+.5,w-1,h-1,radius,null,'#8caaa760');
    this.controls.sync();
  }
}
