// PLACEHOLDER by the lead so nobody waits: a small yard with the real shape of data. The level designer replaces this file.
export function createLayout() {
  const B = (id, a, b, mat = 'plaster', tag = 'wall') => ({ id, min: a, max: b, mat, tag });
  return { name: 'Saltgate', sun: [.55, .62, -.42], bounds: { min: [-36, -1, -32], max: [36, 12, 32] },
    boxes: [B('ground', [-36, -1, -32], [36, 0, 32], 'dirt', 'floor'), B('w', [-36.5, 0, -32], [-36, 5, 32]), B('e', [36, 0, -32], [36.5, 5, 32]), B('n', [-36, 0, -32.5], [36, 5, -32]), B('s', [-36, 0, 32], [36, 5, 32.5]),
      B('mid1', [-3, 0, -8], [3, 4, 8]), B('crate1', [8, 0, 2], [9.6, 1.45, 3.6], 'wood', 'crate'), B('crate2', [-10, 0, -4], [-8.4, 1.1, -2.4], 'wood', 'crate'), B('ledge', [14, 0, -20], [22, 1.6, -12], 'stone', 'floor')],
    ramps: [{ id: 'r1', min: [16, 0, -12], max: [19, 1.6, -8], dir: '-z', mat: 'stone' }],
    sites: [{ id: 'A', min: [15, 1.6, -19], max: [21, 1.6, -13], center: [18, 1.6, -16] }, { id: 'B', min: [-25, 0, -19], max: [-19, 0, -13], center: [-22, 0, -16] }],
    spawns: { atk: [-4, -2, 0, 2, 4].map(x => ({ x, y: 0, z: 28, yaw: Math.PI })), def: [-4, -2, 0, 2, 4].map(x => ({ x, y: 0, z: -28, yaw: 0 })) },
    buy: { atk: { min: [-8, 0, 24], max: [8, 3, 32] }, def: { min: [-8, 0, -32], max: [8, 3, -24] } },
    zones: [{ name: 'Mid', min: [-6, 0, -10], max: [6, 5, 10] }], spots: [], props: [] };
}
