import {AIRCRAFT, SKILLS} from '../game/equipment.js';
import {ROUTES} from '../game/routes.js';
import {OVERDRIVE} from '../game/rules.js';

export function describeScreen({screen,profile,report}) {
  if(screen==='records') {
    return profile.history.map(run=>{
      const level=run.level?`达到 ${run.level} 级，`:'';
      return `${ROUTES[run.route].name}，${run.victory?'突破成功':'任务结束'}，${run.score} 分，${level}完成 ${run.markCount} 项，${run.time} 秒。`;
    }).join('') || '暂无战绩';
  }
  if(screen==='routes') {
    return `选择航线。当前航线为${ROUTES[profile.route].name}。`;
  }
  if(screen==='aircraft') return `请选择战机。当前是${AIRCRAFT[profile.aircraft].name}。`;
  if(screen==='skill') return `请选择技能。当前是${SKILLS[profile.skill].name}。`;
  if(screen==='results') {
    const objectives=[['平台',report.victory],['救援',report.rescue],['补给',report.supply]];
    const progress=objectives.map(([name,done])=>`${name}${done?'已完成':'未完成'}`).join('，');
    return `${report.victory?'突破成功':'任务结束'}，${report.score} 分，达到 ${report.level} 级，击落 ${report.kills}，受击 ${report.hits}。${progress}。`;
  }
  if(screen==='error') return '图形初始化失败。请用支持 WebGL2 的浏览器打开游戏。';
  const grazes=AIRCRAFT[profile.aircraft].grazes ?? OVERDRIVE.grazes;
  return `方向键、WASD 或拖动飞行。主炮自动开火，击落敌机获得经验并自动升级。近距离擦过 ${grazes} 发敌弹会触发火力过载。空格释放${SKILLS[profile.skill].name}，Esc 暂停。`;
}
