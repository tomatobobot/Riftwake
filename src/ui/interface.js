import {aircraftAtlasUrl, AIRCRAFT_IMAGES, equipmentAtlasUrl, fleetAtlasUrl, missileIconUrl, oceanTextureUrls, SKILL_IMAGES, squadronAtlasUrl, tacticsAtlasUrl} from '../assets.js';
import {AIRCRAFT, SKILLS} from '../game/equipment.js';
import {ROUTES} from '../game/routes.js';
import {drawEquipmentPicker} from './equipment-picker.js';
import {drawRoutePicker} from './route-picker.js';
import {CanvasControls} from './controls.js';

const FONT='Inter,"PingFang SC","Microsoft YaHei",system-ui,sans-serif';
const PAGE='#0c171d', INK='#edf4f1', MUTED='#a6b9bb', ACCENT='#e4efc4', LINE='#9dbcb45c';
const money=value=>value.toLocaleString('en-US');

export class GameInterface {
  constructor(canvas,controls,activate,invalidate) {
    this.canvas=canvas;
    this.ctx=canvas.getContext('2d');
    this.controls=new CanvasControls(controls,activate,invalidate);
    this.touch=matchMedia('(pointer: coarse)');
    this.touch.addEventListener('change',invalidate);
    this.art={};
    this.terrainArt=new Map();
    this.invalidate=invalidate;
    for(const [name,url] of [['aircraft',aircraftAtlasUrl],['equipment',equipmentAtlasUrl],
      ['tactics',tacticsAtlasUrl],['squadron',squadronAtlasUrl],['fleet',fleetAtlasUrl],['missile',missileIconUrl]]) {
      const image=new Image();
      image.addEventListener('load',()=>{
        this.art[name]=image;
        invalidate();
      });
      image.src=url;
    }
  }

  resize(w,h,stage) {
    this.w=w;
    this.h=h;
    this.stage=stage;
    const dpr=Math.min(devicePixelRatio || 1,2.5,Math.sqrt(1750000/(w*h)));
    this.canvas.width=Math.round(w*dpr);
    this.canvas.height=Math.round(h*dpr);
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

  sprite({atlas,left,top,size},x,y,displaySize) {
    const image=this.art[atlas];
    if(!image) return false;
    this.ctx.drawImage(image,left,top,size,size,x,y,displaySize,displaySize);
    return true;
  }

  terrainPreview(index,x,y,w,h) {
    if(!this.terrainArt.has(index)) {
      const image=new Image();
      image.addEventListener('load',this.invalidate);
      image.src=oceanTextureUrls[index];
      this.terrainArt.set(index,image);
    }
    const image=this.terrainArt.get(index);
    if(!image.complete || !image.naturalWidth) return;
    const ratio=Math.max(w/image.naturalWidth,h/image.naturalHeight),c=this.ctx;
    const dw=image.naturalWidth*ratio,dh=image.naturalHeight*ratio;
    c.save();
    c.beginPath();c.roundRect(x,y,w,h,5);c.clip();
    c.drawImage(image,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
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
    const {kind='quiet',icon,selected=false,disabled=false,pressed,label=text,current,title,description}=options;
    const {hovering,active,focused}=this.controls.register(id,{
      label,rect:[x,y,w,h],disabled,pressed,current,title,description
    });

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
      this.button(`nav-${name}`,label,cx+(i-1)*step,y,step,44,{kind:'nav',selected:tab===name,current:tab===name});
    }
    this.button('audio','',right-44,y,44,44,{
      icon:profile.muted?'muted':'sound',pressed:!profile.muted,label:profile.muted?'开启游戏音效':'关闭游戏音效'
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
      label:`选择航线，当前${route.name}`
    });
    const bw=Math.min(300,w-28),bx=cx-bw/2;
    const startH=short?44:52,ctaY=y+h-(short?12:Math.min(42,Math.max(20,innerHeight*.05)))-20-startH;
    const optionY=ctaY-52,optionW=(bw-8)/2;
    const aircraft=AIRCRAFT[profile.aircraft],skill=SKILLS[profile.skill];
    this.equipmentButton('aircraft-open',aircraft.name,`选择战机，当前${aircraft.name}`,
      AIRCRAFT_IMAGES[profile.aircraft],'plane',bx,optionY,optionW);
    this.equipmentButton('skill-open',skill.short,`选择技能，当前${skill.name}`,
      SKILL_IMAGES[profile.skill],profile.skill==='missile'?'missile':'emp',bx+optionW+8,optionY,optionW);
    this.button('start','开始出击',bx,ctaY,bw,startH,{kind:'primary',description:true});
    this.text(this.touch.matches?'拖动飞行 · 主炮自动开火':'WASD 移动 · 主炮自动开火',cx,ctaY+startH+15,{
      align:'center',size:12,color:'#c2d0ce',weight:500
    });
  }

  equipmentButton(id,name,label,frame,fallback,x,y,w) {
    this.button(id,'',x,y,w,44,{label});
    if(!this.sprite(frame,x+6,y+7,30)) this.icon(fallback,x+21,y+22,ACCENT);
    this.text(name,x+40,y+22,{size:12,width:w-55});
    this.text('›',x+w-12,y+22,{size:16,align:'center',color:MUTED});
  }

  battle(session) {
    const {x,y,w,h}=this.stage,{id,left,cooldown}=session.skill;
    const {name,short,color}=SKILLS[id];
    this.button('pause','',x+w-58,y+14,44,44,{icon:'pause',label:'暂停游戏',title:'暂停 · Esc'});
    const bx=x+w-116,by=y+h-60,disabled=left===0 || cooldown>0;
    this.button('skill','',bx,by,102,46,{
      disabled,label:`释放 ${name}，剩余 ${left} 次`,title:`${name} · 空格`
    });
    const c=this.ctx;
    c.save();
    c.globalAlpha=disabled?.53:1;
    if(!this.sprite(SKILL_IMAGES[id],bx+8,by+6,34)) this.icon(id==='missile'?id:'emp',bx+25,by+23,color);
    this.text(`${short} ${left}`,bx+67,by+23,{color,align:'center',size:12,width:53});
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
    this.button('restart','重新出击',left,top+78,width,44);
  }

  results(report) {
    const {left,top,width}=this.panel(report.victory?'突破成功':'任务结束',244);
    for(const [i,[name,key]] of [['平台','victory'],['救援','rescue'],['补给','supply']].entries()) {
      const x=left+i*62,done=report[key];
      this.box(x,top+23,55,24,5,done?'#d9eac52b':'#a9c5c01a');
      this.text(`${done?'✓':'◇'} ${name}`,x+27.5,top+35,{align:'center',size:11,color:done?ACCENT:MUTED});
    }
    const stats=[['得分',money(report.score)],['等级',`Lv.${report.level}`],['击落',report.kills],['受击',report.hits]];
    const tile=(width-15)/4;
    for(const [i,[label,value]] of stats.entries()) {
      const x=left+i*(tile+5);
      this.box(x,top+55,tile,45,5,'#a9c5c00d',LINE);
      this.text(label,x+tile/2,top+68,{align:'center',color:MUTED,size:10});
      this.text(value,x+tile/2,top+86,{align:'center',weight:750,width:tile-7});
    }
    this.button('retry','再次出击',left,top+112,width,46,{kind:'primary',description:true});
    this.button('back','返回出击',left,top+166,width,44);
  }

  records(profile) {
    const rows=profile.history,rowH=this.stage.h<360?26:38,listH=Math.max(34,rows.length*rowH);
    const {left,right,top,width}=this.panel('战绩',112+listH,rows.length?`最佳 ${money(profile.best)}`:'');
    if(!rows.length) this.text('暂无战绩',left,top+36,{color:MUTED});
    for(const [i,run] of rows.entries()) {
      const y=top+22+i*rowH;
      this.text(run.victory?'突破成功':'任务结束',left,y+8,{size:12});
      const level=run.level?` · Lv.${run.level}`:'';
      this.text(`${ROUTES[run.route].name} · ${run.markCount}/3 · ${run.time} 秒${level}`,left,y+21,{color:MUTED,size:10,width:width-56});
      this.text(money(run.score),right,y+13,{size:14,align:'right',color:ACCENT});
    }
    this.button('back','返回出击',left,top+26+listH,width,44,{description:true});
  }

  draw(state) {
    const {screen,profile,session,report}=state;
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
      if(screen==='results') this.results(report);
      if(screen==='aircraft' || screen==='skill') drawEquipmentPicker(this,screen,profile);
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
