// THE ONLY PLACE that knows about pictures and models.
// To swap in final art: drop the file into /assets with the same name, or change a path here.
// Every entry has an emoji fallback that is shown if its file is missing.
const A = 'assets/';

export const CHARACTERS = {
  warrior: {
    id: 'warrior', name: 'לוחם המספרים', traits: 'אמיץ · סקרן · הרפתקן', emoji: '🐲',
    theme: { main: '#17a2c9', soft: '#d7f3fb', deep: '#0b6fa4' },
    images: [A + 'char-warrior-1.png', A + 'char-warrior-2.png', A + 'char-warrior-3.png'],
    // Where worn items sit on each stage's picture, in % of the picture box (x from the left, y from the top).
    // `has` lists items already drawn into that picture, so they are not added twice.
    anchors: [
      { head: [47, 19], ear: [70, 26], neck: [48, 64], chest: [49, 71], hand: [33, 80], back: [73, 62], float: [80, 14] },
      { head: [57, 21], ear: [70, 18], neck: [58, 54], chest: [58, 61], hand: [70, 68], back: [37, 60], float: [84, 14], has: ['item-backpack'] },
      { head: [57, 17], ear: [72, 22], neck: [57, 47], chest: [57, 57], hand: [44, 69], back: [38, 54], float: [86, 12] },
    ],
    // 3D models (GLB), one per stage. null = the picture is used as a standing card in the 3D map.
    models: [null, null, null],
  },
  wizard: {
    id: 'wizard', name: 'קוסמת המספרים', traits: 'יצירתית · חכמה · סקרנית', emoji: '🦄',
    theme: { main: '#c558c9', soft: '#f9e1fa', deep: '#8a3aa8' },
    images: [A + 'char-wizard-1.png', A + 'char-wizard-2.png', A + 'char-wizard-3.png'],
    anchors: [
      { head: [50, 19], ear: [74, 22], neck: [50, 65], chest: [50, 71], hand: [37, 82], back: [72, 62], float: [84, 14] },
      { head: [56, 21], ear: [72, 18], neck: [58, 57], chest: [58, 63], hand: [73, 70], back: [40, 66], float: [84, 14], has: ['item-backpack', 'item-scarf', 'item-wand'] },
      { head: [56, 15], ear: [72, 18], neck: [57, 51], chest: [57, 58], hand: [44, 68], back: [40, 56], float: [86, 12] },
    ],
    models: [null, null, null],
  },
};

export const ITEMS = {
  'collect-crystal': { name: 'קריסטלים', emoji: '💎' },
  'collect-star': { name: 'כוכב', emoji: '⭐' },
  'collect-compass': { name: 'מצפן', emoji: '🧭' },
  'collect-potion': { name: 'שיקוי', emoji: '🧪' },
  'collect-chest': { name: 'תיבת פרסים', emoji: '🎁' },
  'collect-wings': { name: 'כנפיים', emoji: '🪽' },
  'collect-trophy': { name: 'גביע', emoji: '🏆' },
  'collect-crown': { name: 'כתר', emoji: '👑' },
  'item-backpack': { name: 'תיק הרפתקאות', emoji: '🎒' },
  'item-power-crystal': { name: 'קריסטל כוחות', emoji: '🔷' },
  'item-scarf': { name: 'צעיף מיוחד', emoji: '🧣' },
  'item-wand': { name: 'שרביט קסם', emoji: '🪄' },
  'item-glow-star': { name: 'כוכב זוהר', emoji: '🌟' },
  'item-ribbon': { name: 'סרט קסום', emoji: '🎀' },
};
for (const id of Object.keys(ITEMS)) ITEMS[id].image = A + id + '.png';

// How each wearable is put on: which anchor, its size (% of the character box), a tilt,
// and whether it goes behind the character.
export const WEAR = {
  'item-backpack': { at: 'back', size: 34, rot: -8, behind: true },
  'item-power-crystal': { at: 'chest', size: 13, rot: 0 },
  'item-scarf': { at: 'neck', size: 30, rot: 0 },
  'item-wand': { at: 'hand', size: 30, rot: -20 },
  'item-glow-star': { at: 'float', size: 17, rot: 0, floats: true },
  'item-ribbon': { at: 'ear', size: 20, rot: 15 },
  'collect-crown': { at: 'head', size: 30, rot: -4, lift: 7 },
};
export const WEAR_ORDER = ['item-backpack', 'item-scarf', 'item-power-crystal', 'item-wand', 'item-ribbon', 'collect-crown', 'item-glow-star'];

export const stationBackground = (id) => `${A}bg-station-${id}.png`;
export const MAP_FLAT = A + 'map-landscape.png';
// Painted floating island per station for the 3D map. Missing files fall back to the islands built in code.
export const islandImage = (id) => `${A}island-${id}.png`;

export const characterImage = (charId, stage) => CHARACTERS[charId].images[stage - 1];

// <img> with an emoji fallback (the swap happens in main.js on the image's error event).
export function pic(src, emoji, cls = '', alt = '') {
  return `<img class="pic ${cls}" src="${src}" data-fallback="${emoji}" alt="${alt}" draggable="false">`;
}
export const characterPic = (charId, stage, cls = '') => pic(characterImage(charId, stage), CHARACTERS[charId].emoji, cls, CHARACTERS[charId].name);
export const itemPic = (id, cls = '') => pic(ITEMS[id].image, ITEMS[id].emoji, cls, ITEMS[id].name);
