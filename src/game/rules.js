export const FIELD = { halfWidth: 7.6, halfHeight: 12 };
export const BOSS_TIME = 80;
export const BOSS_DAMAGE = { missile:2, beam:2, cannon:2, barrage:2, flagshipSweep:3 };
export const EXPEDITION_LENGTH = 200;
export const MAX_PROJECTILES = 740;
export const MAX_AIRCRAFT_WRECKS = 12;
export const PROJECTILE_LIFE = { player: 1.8, hostile: 6 };
export const OVERDRIVE = { grazes: 5, duration: 4, intervalScale: .56, damageScale: 1.52, shotSpeed: 30 };
export const WEAPONS = {
  focus: { startup:0, interval:.24, damage:7.3, speed:24, muzzleY:.74, muzzleSpacing:.16, angles:[-.016,.016] },
  spread: { startup:.49, interval:1.23, damage:6.8, speed:24, muzzleY:.47, muzzleSpacing:.29, angles:[-.28,-.14,0,.14,.28] },
  pulse: { startup:.77, interval:1.62, damage:8.8, speed:29, muzzleY:.37, muzzleSpacing:.66, angles:[-.065,.065], burst:3, spacing:.077 },
  rail: { startup:1.14, interval:2.05, damage:56, speed:43, muzzleY:.78, pierce:3 }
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
  warden: { hp: 72, radius: .82, speed: 2.45, first: 1.75, interval: 2.7, bounty: 54 },
  weaver: { hp: 30, radius: .58, speed: 4.6, first: 1.6, interval: 2.2, bounty: 40 },
  siege: { hp: 86, radius: .97, speed: 3.2, first: 0, interval: 0, bounty: 68 },
  needle: { hp: 56, radius: .64, speed: 4.5, first: 0, interval: 0, bounty: 51 },
  mirror: { hp: 49, radius: .62, speed: 4.65, first: 1.05, interval: 1.85, bounty: 45 },
  bastion: { hp: 156, radius: 1.07, speed: 1.55, first: 1.2, interval: 2.9, bounty: 92 },
  trident: { hp: 58, radius: .69, speed: 5.1, first: 0, interval: 0, bounty: 56 },
  fracture: { hp: 44, radius: .67, speed: 4.55, first: 1.15, interval: 2.25, bounty: 46 },
  gate: { hp: 148, radius: 1.06, speed: 1.73, first: 1.65, interval: 3.1, bounty: 90 },
  relay: { hp: 98, radius: .95, speed: 3.4, first: 0, interval: 0, bounty: 72 },
  spider: { hp: 51, radius: .74, speed: 4.65, first: 1.5, interval: 2.65, bounty: 51 },
  magnetar: { hp: 115, radius: 1.0, speed: 3.6, first: 0, interval: 0, bounty: 78 }
};

// [time in seconds, formation, side]. The sign mirrors a formation across the channel.
export const WAVES = [
  [1.2, 'line', 1], [5, 'flank', -1], [9, 'dive', 1], [13, 'turrets', 1],
  [17, 'weavers', -1], [21, 'guard', 1], [25, 'line', -1], [29, 'intercept', 1],
  [34, 'flank', 1], [38, 'turrets', -1], [42, 'siege', -1], [46, 'dive', 1],
  [50, 'cross', -1], [55, 'guard', 1], [59, 'line', -1], [63, 'turrets', 1],
  [67, 'wedge', -1], [71, 'pincer', 1], [75, 'escort', 1], [78, 'line', -1]
];
