import {AIRCRAFT} from '../game/equipment.js';
import {ROUTES} from '../game/routes.js';
import {OVERDRIVE} from '../game/rules.js';

export function stageObjectives(report) {
  const items=[['平台',report.victory],['救援',report.rescue],['补给',report.supply]];
  if(report.markTotal===4) items.push(['拆塔',report.jammer]);
  return items;
}

export function describeScreen({screen,profile,report,session,campaign}) {
  if(screen==='records') {
    return profile.history.map(run=>{
      const level=run.level?`达到 ${run.level} 级，`:'';
      return `${ROUTES[run.route].name}，${run.victory?'突破成功':'任务结束'}，${run.score} 分，${level}完成 ${run.markCount} 项，${run.time} 秒。`;
    }).join('') || '暂无战绩';
  }
  if(screen==='routes') {
    return `选择远征起点。当前起点为${ROUTES[profile.route].name}。`;
  }
  if(screen==='results') {
    const progress=stageObjectives(report).map(([name,done])=>`${name}${done?'已完成':'未完成'}`).join('，');
    const next=campaign?.nextRoute;
    const outcome=report.victory?(next?`关卡突破。下一关为${ROUTES[next].name}，保留战机、技能与装备。`:'远征完成。'):'任务结束，可以重打本关。';
    return `第 ${report.stage} 关，${outcome}${report.score} 分，${AIRCRAFT[report.aircraft].name}达到 ${report.level} 级，击落 ${report.kills}，受击 ${report.hits}。${progress}。`;
  }
  if(screen==='error') return '图形初始化失败。请用支持 WebGL2 的浏览器打开游戏。';
  const player=screen==='playing' || screen==='paused'?session.player:null;
  const grazes=player?.grazeGoal ?? OVERDRIVE.grazes;
  const aircraft=player?`第 ${session.stage} 关，共 ${session.stageCount} 关。当前战机是${AIRCRAFT[player.aircraft].name}。`:'远征包含三关，从海鹰开始出击。';
  return `${aircraft}方向键、WASD 或拖动飞行。主炮自动开火，拾取改装会升级战机。近距离擦过 ${grazes} 发敌弹会触发火力过载。拾取的技能会视战况自动使用。空格或点击技能键可提前释放，Esc 暂停。`;
}
