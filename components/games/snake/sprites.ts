/**
 * Recortes del spritesheet de frutas de Snake (`/games/snake/fruits.png`, 3790×442).
 *
 * Portado de `references/resources/snake-assets/sprites.js`, que asignaba el atlas
 * a `window.SPRITE_ATLAS` (un global de <script> que acá no existe) y etiquetaba
 * cada recorte con un nombre de fruta.
 *
 * **Los nombres NO se portaron a propósito: estaban mal.** Verificado recortando la
 * hoja sprite por sprite: el atlas llama `banana` al recorte de x=34, que en realidad
 * es una manzana; `orange` al de x=186, que es una banana; y así en toda la fila. Las
 * coordenadas, en cambio, son correctas — los 22 rects caen centrados sobre un sprite
 * cada uno, sin arrastrar píxeles del vecino. Como el juego solo necesita "una fruta
 * al azar", se conserva la geometría y se descarta el mapa de nombres incorrecto.
 *
 * Fila usada: la pixel-art del medio (y=136, alto 160). Fondo transparente.
 * Origen de la imagen: https://www.spriters-resource.com/browser_games/googlesnakegame/
 */

export type SpriteRect = { x: number; y: number; w: number; h: number };

export const SPRITE_SHEET_SRC = "/games/snake/fruits.png";

export const FRUIT_SPRITES: SpriteRect[] = [
  { x: 34, y: 136, w: 110, h: 160 },
  { x: 186, y: 136, w: 150, h: 160 },
  { x: 378, y: 136, w: 110, h: 160 },
  { x: 540, y: 136, w: 130, h: 160 },
  { x: 712, y: 136, w: 130, h: 160 },
  { x: 894, y: 136, w: 110, h: 160 },
  { x: 1066, y: 136, w: 110, h: 160 },
  { x: 1228, y: 136, w: 130, h: 160 },
  { x: 1400, y: 136, w: 130, h: 160 },
  { x: 1582, y: 136, w: 110, h: 160 },
  { x: 1734, y: 136, w: 150, h: 160 },
  { x: 1906, y: 136, w: 150, h: 160 },
  { x: 2068, y: 136, w: 170, h: 160 },
  { x: 2250, y: 136, w: 140, h: 160 },
  { x: 2432, y: 136, w: 130, h: 160 },
  { x: 2604, y: 136, w: 130, h: 160 },
  { x: 2786, y: 136, w: 110, h: 160 },
  { x: 2948, y: 136, w: 130, h: 160 },
  { x: 3110, y: 136, w: 150, h: 160 },
  { x: 3302, y: 136, w: 110, h: 160 },
  { x: 3454, y: 136, w: 150, h: 160 },
  { x: 3637, y: 136, w: 130, h: 160 },
];

/**
 * El último recorte es el único que no es una fruta suelta: es un bol de frutas
 * variadas. Por eso se reserva para la fruta especial — así nunca se confunde
 * con una fruta normal en pantalla.
 */
export const SPECIAL_FRUIT_INDEX = FRUIT_SPRITES.length - 1;

/** Cantidad de recortes elegibles como fruta normal (todos menos el especial). */
export const NORMAL_FRUIT_COUNT = SPECIAL_FRUIT_INDEX;
