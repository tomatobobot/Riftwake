import {ROUTES} from '../game/routes.js';

export function drawRoutePicker(ui,profile) {
  const {left,top,width}=ui.panel('选择航线',242);
  const w=(width-12)/3;
  for(const [i,[id,route]] of Object.entries(ROUTES).entries()) {
    const x=left+i*(w+6),y=top+26,selected=profile.route===id;
    ui.button(`route-${id}`,'',x,y,w,100,{
      selected,pressed:selected,label:`${route.name}，${route.description}`
    });
    ui.terrainPreview(route.terrain[0].art,x+4,y+4,w-8,71);
    ui.text(route.name,x+w/2,y+88,{align:'center',size:12,width:w-8,color:selected?'#e4efc4':'#edf4f1'});
  }
  ui.text(ROUTES[profile.route].description,left+width/2,top+146,{align:'center',size:11,color:'#a6b9bb',width});
  ui.button('back','确认航线',left,top+161,width,44,{kind:'primary',description:true});
}
