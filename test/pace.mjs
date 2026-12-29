// Expected straight-line horizontal speed after unprotected flight.
// The takeoff and touchdown samples are instantaneous.
export function afterAir(speed,ticks){
  return speed<=9.5?speed:9.5+(speed-9.5)*Math.exp(-.8*ticks/120);
}

export function afterPerfectHop(speed,ticks){
  return 9.5+(speed-9.5)*Math.exp(-.16*ticks/120);
}

// Elapsed seconds from the initial plant, including any W release.
export function wallPace(entry,elapsed){
  return 9.5+(entry-9.5)*Math.exp(-.22*Math.max(0,elapsed-.35));
}
