/**
 * Disposición estática de las 13 filas de Ranaria (tipo, dirección, velocidad
 * base y densidad de vehículos/troncos por carril). Coordenadas en celdas de
 * grilla: RanariaGame.tsx las convierte a píxeles/frame al construir el
 * estado mutable de cada carril, que ya no vive acá.
 */

export const BOARD = { cols: 13, rows: 13, cell: 44 } as const;

export const GOAL_ROW = 0;
export const RIVER_ROWS = [1, 2, 3, 4, 5] as const;
export const SAFE_MID_ROW = 6;
export const ROAD_ROWS = [7, 8, 9, 10, 11] as const;
export const START_ROW = 12;
export const START_COL = 6;

/** Columnas de los 5 huecos de meta en la fila GOAL_ROW. */
export const GOAL_HOMES = [1, 4, 6, 8, 11] as const;

export type LaneType = "goal" | "river" | "safe" | "road";
export type LaneItemKind = "log" | "turtle" | "car" | "truck";

export interface LaneItemTemplate {
  col: number;
  width: number;
  kind: LaneItemKind;
}

export interface LaneLayout {
  row: number;
  type: LaneType;
  dir?: 1 | -1;
  speed?: number;
  items?: LaneItemTemplate[];
}

export const LANES: LaneLayout[] = [
  { row: GOAL_ROW, type: "goal" },

  {
    row: 1,
    type: "river",
    dir: 1,
    speed: 1.0,
    items: [
      { col: 0, width: 3, kind: "log" },
      { col: 5, width: 2, kind: "turtle" },
      { col: 9, width: 3, kind: "log" },
    ],
  },
  {
    row: 2,
    type: "river",
    dir: -1,
    speed: 1.3,
    items: [
      { col: 1, width: 2, kind: "turtle" },
      { col: 6, width: 4, kind: "log" },
      { col: 11, width: 2, kind: "turtle" },
    ],
  },
  {
    row: 3,
    type: "river",
    dir: 1,
    speed: 0.9,
    items: [
      { col: 2, width: 4, kind: "log" },
      { col: 8, width: 3, kind: "log" },
    ],
  },
  {
    row: 4,
    type: "river",
    dir: -1,
    speed: 1.6,
    items: [
      { col: 0, width: 2, kind: "turtle" },
      { col: 4, width: 2, kind: "turtle" },
      { col: 8, width: 2, kind: "turtle" },
    ],
  },
  {
    row: 5,
    type: "river",
    dir: 1,
    speed: 1.2,
    items: [
      { col: 1, width: 3, kind: "log" },
      { col: 7, width: 4, kind: "log" },
    ],
  },

  { row: SAFE_MID_ROW, type: "safe" },

  {
    row: 7,
    type: "road",
    dir: -1,
    speed: 1.4,
    items: [
      { col: 0, width: 1, kind: "car" },
      { col: 4, width: 1, kind: "car" },
      { col: 8, width: 1, kind: "car" },
    ],
  },
  {
    row: 8,
    type: "road",
    dir: 1,
    speed: 1.8,
    items: [
      { col: 2, width: 2, kind: "truck" },
      { col: 8, width: 2, kind: "truck" },
    ],
  },
  {
    row: 9,
    type: "road",
    dir: -1,
    speed: 2.2,
    items: [
      { col: 1, width: 1, kind: "car" },
      { col: 5, width: 1, kind: "car" },
      { col: 9, width: 1, kind: "car" },
    ],
  },
  {
    row: 10,
    type: "road",
    dir: 1,
    speed: 1.6,
    items: [
      { col: 0, width: 2, kind: "truck" },
      { col: 7, width: 2, kind: "truck" },
    ],
  },
  {
    row: 11,
    type: "road",
    dir: -1,
    speed: 2.5,
    items: [
      { col: 3, width: 1, kind: "car" },
      { col: 6, width: 1, kind: "car" },
      { col: 10, width: 1, kind: "car" },
    ],
  },

  { row: START_ROW, type: "safe" },
];
