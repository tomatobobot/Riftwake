import {AIRCRAFT_IMAGES, SKILL_IMAGES} from '../assets.js';
import {AIRCRAFT, SKILLS} from '../game/equipment.js';

const INK='#edf4f1',MUTED='#a6b9bb',MINT='#e4efc4';

export function drawEquipmentPicker(ui,slot,profile) {
  const aircraft=slot==='aircraft';
  const data=aircraft?AIRCRAFT:SKILLS;
  const options=Object.entries(data);
  const art=aircraft?AIRCRAFT_IMAGES:SKILL_IMAGES;
  const chosen=profile[slot];
  const compact=ui.stage.h<(aircraft?366:290);
  const rows=Math.ceil(options.length/3);
  const start=compact?18:24,rowGap=compact?46:74,cardHeight=compact?44:69;
  const bottom=start+(rows-1)*rowGap+cardHeight,back=bottom+19;
  const height=28+back+48;
  const {left,top,width}=ui.panel(aircraft?'选择战机':'选择技能',height);
  const cell=(width-12)/3;

  for(const [index,[id,option]] of options.entries()) {
    const x=left+index%3*(cell+6),y=top+start+Math.floor(index/3)*rowGap,center=x+cell/2;
    const active=chosen===id;
    ui.button(`${slot}-${id}`,'',x,y,cell,cardHeight,{
      selected:active,pressed:active,label:`${option.name}，${option.description}`
    });
    const color=active?MINT:INK;
    const size=compact?24:45;
    if(!ui.sprite(art[id],center-size/2,y+3,size)) {
      ui.icon(aircraft?'plane':id==='missile'?'missile':'emp',center,y+size/2+3,color);
    }
    ui.text(option.name,center,y+(compact?35:57),{size:12,align:'center',color,width:cell-7});
  }
  ui.text(data[chosen].description,left+width/2,top+bottom+9,{
    color:MUTED,size:11,align:'center',width
  });
  ui.button('back','返回出击',left,top+back,width,44);
}
