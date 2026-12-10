export function random(seed) {
  const n=Math.sin(seed*12.9898+7.233)*43758.5453;
  return n-Math.floor(n);
}

export function drift(time,drag) {
  return (1-Math.exp(-time*drag))/drag;
}
