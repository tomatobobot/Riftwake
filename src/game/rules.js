export const FIELD = { halfWidth: 7.6, halfHeight: 12 };
export const BOSS_TIME = 80;
export const MAX_PROJECTILES = 740;
export const PROJECTILE_LIFE = { player: 1.8, hostile: 6 };
export const OVERDRIVE = { grazes: 5, duration: 4, intervalScale: .56, damageScale: 1.52, shotSpeed: 30 };
export const LOADOUTS = {
  focus: { name: '聚焦主炮', description: '双束直射，适合击破装甲与首领部件', interval: .145, damage: 9, angles: [-.016, .016] },
  spread: { name: '扫荡主炮', description: '五路散射，适合拦截横向编队', interval: .165, damage: 7.5, angles: [-.28, -.14, 0, .14, .28] }
};

export const UPGRADES = {
  cannon: { name: '主炮', description: '伤害 +18%', prices: [180, 340, 580] },
  shield: { name: '护盾', description: '起始护盾 +1', prices: [160, 310, 520] },
  emp: { name: '技能', description: '次数 +1，效果增强', prices: [210, 370, 620] }
};

export const ENEMIES = {
  skimmer: { hp: 25, radius: .59, speed: 3, first: 1.8, interval: 2.4, bounty: 24 },
  interceptor: { hp: 38, radius: .59, speed: 3.9, first: 1.15, interval: 1.9, bounty: 34 },
  gunship: { hp: 120, radius: .98, speed: 1.7, first: 1.25, interval: 2.2, bounty: 66 },
  turret: { hp: 95, radius: .78, speed: 1.55, first: .95, interval: 2.1, bounty: 58 },
  thief: { hp: 54, radius: .66, speed: 4, first: 1.2, interval: 2.2, bounty: 50 },
  raider: { hp: 32, radius: .69, speed: 4.1, first: .95, interval: 1.85, bounty: 36 },
  carrier: { hp: 103, radius: .88, speed: 1.9, first: 1.3, interval: 2.45, bounty: 64 },
  flanker: { hp: 31, radius: .64, speed: 5.6, first: 0, interval: 0, bounty: 35 },
  diver: { hp: 38, radius: .61, speed: 6.3, first: 0, interval: 0, bounty: 42 },
  warden: { hp: 72, radius: .82, speed: 2.45, first: 1.75, interval: 2.7, bounty: 54 }
};

// [time in seconds, formation, side]. The sign mirrors a formation across the channel.
export const WAVES = [
  [1.2, 'line', 1], [5, 'flank', -1], [9, 'dive', 1], [13, 'turrets', 1],
  [17, 'pincer', -1], [21, 'guard', 1], [25, 'line', -1], [29, 'intercept', 1],
  [34, 'flank', 1], [38, 'turrets', -1], [42, 'wedge', -1], [46, 'dive', 1],
  [50, 'cross', -1], [55, 'guard', 1], [59, 'line', -1], [63, 'turrets', 1],
  [67, 'wedge', -1], [71, 'pincer', 1], [75, 'escort', 1], [78, 'line', -1]
];
