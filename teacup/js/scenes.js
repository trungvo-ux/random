// Staged moments for ?manual, so slow machines can still take a good photograph. teacup.scene('storm')
const stir = (a, secs, rate, r = 0.58, each) => { const w = a.world; w.grab('spoon'); let ph = 0; for (let i = 0; i < secs * 60; i++) { ph += rate / 60 * Math.min(1, i / 60 + 0.3); w.move(r * Math.cos(ph) * w.Rt, r * Math.sin(ph) * w.Rt); each?.(i); a.tick(); } };
const pour = (a, x, z, secs) => { const w = a.world; w.grab('jug'); w.move(x, z); a.step(Math.round(secs * 60)); };
export const scenes = {
  calm: a => a.run(3),
  bloom: a => { a.run(1); pour(a, 0.28, -0.22, 2.6); a.world.drop(); a.run(1.1); },
  pouring: a => { a.run(1); pour(a, 0.2, -0.15, 2.2); },
  stirring: a => { pour(a, 0.25, -0.2, 1.8); a.world.drop(); a.run(0.6); stir(a, 1.6, 6); },
  storm: a => { pour(a, 0.2, -0.2, 2.6); a.world.drop(); stir(a, 6.5, 9.5); a.world.drop(); a.run(2.2); },
  lightning: a => { scenes.storm(a); a.world.strike(); a.step(2); },
  island: a => { const w = a.world; w.boat.s = [0.1, 0.1]; w.dropBiscuit(-0.35, 0.0); a.run(8); },
  collapse: a => { scenes.island(a); a.world.biscuit.b.soft = 0.97; let n = 0; while (!a.world.biscuit?.b.fallen && n++ < 600) a.tick(); a.run(0.5); },
  icebergs: a => { const w = a.world; w.dropCube(-0.4, -0.3); w.dropCube(0.35, 0.1); w.dropCube(0.1, -0.5); a.run(3); },
  monster: a => { const w = a.world; w.dunkBag(0.4, -0.3); w.T = 5; a.run(3.2); },
  skin: a => { const w = a.world; pour(a, 0.2, -0.2, 2); w.drop(); a.run(3); w.temp = 0.24; w.skin = 0.9; a.run(8); w.skin = 1; a.run(6); },
  sunk: a => { a.world.boat.b.heel = 1.6; a.run(1.5); },
  drink: a => { a.run(1); a.world.tiltGoal = 0.6; a.run(1.2); },
  leaves: a => { stir(a, 5, 7); a.world.drop(); a.run(1); a.world.tiltGoal = 1; let n = 0; while (!a.world.reading && n++ < 900) a.tick(); a.run(5); },
  star: a => { const w = a.world; w.grab('spoon'); for (let i = 0; i < 420; i++) { const p = 2.3 * Math.sin(i / 14); w.move(0.6 * Math.cos(p), 0.6 * Math.sin(p)); a.tick(); } w.drop(); w.tiltGoal = 1; let n = 0; while (!w.reading && n++ < 900) a.tick(); a.run(5); },
};
