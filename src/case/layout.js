// Where everything sits, in decimetres (1 = 100 mm). Origin: centre of the case floor plan, underside of the body.
// Solved from the owner's photos (2026-10-15): three camera poses and about 80 matched features, good to 3–5 mm.
// The case is 388 × 398 × 608 mm including its 24 mm feet.
export const W = 3.88, D = 3.98, H = 5.86;
export const DESK_Y = -0.245;
export const BASE = 0.92;      // top of the vented base, bottom of the glass
export const FLOOR = 1.388;    // the raised floor plates over the bottom fans
export const HB = 5.35;        // bottom of the hood
export const HOOD = { side: 0.07, front: 0.21, back: 0.07, fold: 0.18 };   // how far the hood leans in by its top edge; the front rises straight to the fold first
export const STRIP = 1.62;     // each side panel's perforated strip, measured from the case edge
export const MB = { x0: -1.513, x1: 1.537, y0: 2.216, y1: 4.656, z: -0.90 };   // ATX board, turned so its I/O edge faces up
export const BZ = MB.z + 0.016;
export const TRAY_Z = -0.99;
export const PUMP = { x: 0.71, y: 3.335 };
export const GPU = { x: -0.277, y: 3.205, h: 1.15, len: 2.86, fanZ: 0.645 };              // 286 × 115 × 51 mm
export const RAD = { x: 1.37, y: 3.42, z: 0.99 };                        // 397 × 119 × 27 mm, 45 mm in from the right panel
export const RAM_Y = [2.67, 2.492], RAM_X = 0.65;
export const PSU = { x: -0.61, y: 0.55, z: -1.095, w: 1.5, h: 0.86, d: 1.7 };
export const VENT = { x: [-0.97, 0.90], z: 0.19, w: 1.59, h: 1.40 };       // floor vents over the bottom fans
export const FLOOR_CUT = { x: [-0.86, 0.825], z: -0.68, w: 0.86, d: 0.2 };  // cable openings behind them
export const TOP_GRILLE = { x: W / 2 - 0.32, z0: -D / 2 + 0.32, z1: D / 2 - HOOD.front - 0.25 };
export const REAR_HEX = { x: 1.44, y0: 1.965, y1: 4.615 };

// Rear fans sit on a diagonal: bottom-left and top-right when you look at the case from behind.
export const FANS = [
  ...[1.2, 0, -1.2].map(dy => ({ group: 'rad', kind: 'spun', size: 1.2, pos: [RAD.x - 0.265, RAD.y + dy, RAD.z], normal: [1, 0, 0] })),
  ...[-0.955, 0.247].map(x => ({ group: 'top', kind: 'hex', size: 1.2, pos: [x, 5.40, 1.035], normal: [0, 1, 0] })),
  ...[-0.955, 0.925].map(x => ({ group: 'floor', kind: 'argb', size: 1.4, pos: [x, FLOOR - 0.16, 0.18], normal: [0, 1, 0] })),
  ...[[0.62, 2.62], [-0.62, 4.0]].map(([x, y]) => ({ group: 'rear', kind: 'plain', size: 1.2, pos: [x, y, -D / 2 + 0.2], normal: [0, 0, 1] })),
];
export const GPU_FANS = [0.916, 0, -0.92];
