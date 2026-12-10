export const AIRCRAFT={
  player:{name:'海鹰',description:'均衡速度 · 6 格机体',hull:6,shield:1,speed:1,damage:1,hitbox:1},
  scout:{name:'疾隼',description:'高速小机身 · 5 格机体',hull:5,shield:1,speed:1.24,damage:.94,hitbox:.86},
  heavy:{name:'重明',description:'低速重火力 · 8 格机体 · 双护盾',hull:8,shield:2,speed:.81,damage:1.19,hitbox:1.18}
};

export const SKILLS={
  emp:{name:'电磁脉冲',short:'EMP',description:'清除附近敌弹并震伤敌机',cooldown:1.35,color:'#9ceeff'},
  phase:{name:'相位冲刺',short:'冲刺',description:'沿操控方向冲刺，期间可穿过敌弹',cooldown:1.1,color:'#83ffd6'},
  lance:{name:'紫电贯穿',short:'贯穿',description:'直线贯穿前方的编队和部件',cooldown:1.55,color:'#d5b4ff'}
};

export const PICKUPS={
  rapid:{name:'速射电池',short:'速射',reward:'加速射击',color:'#ffc67b'},
  shield:{name:'护盾芯片',short:'护盾',reward:'护盾 +1',color:'#94eaff'},
  charge:{name:'技能电池',short:'充能',reward:'技能 +1',color:'#d9b0ff'},
  repair:{name:'维修包',short:'维修',reward:'机体 +1',color:'#a7efbe'}
};

export const MAX_SHIELD=6;
export const MAX_SKILL_CHARGES=5;
export const MAX_PICKUPS=12;
