// THE ONLY PLACE that knows about pictures and models.
// To swap in final art: drop the file into /assets with the same name, or change a path here.
// Every entry has an emoji fallback that is shown if its file is missing.
const A = 'assets/';

export const CHARACTERS = {
  warrior: {
    id: 'warrior', name: 'לוחם המספרים', traits: 'אמיץ · סקרן · הרפתקן', emoji: '🐲',
    theme: { main: '#17a2c9', soft: '#d7f3fb', deep: '#0b6fa4' },
    images: [A + 'char-warrior-1.png', A + 'char-warrior-2.png', A + 'char-warrior-3.png'],
    // 3D models (GLB), one per stage. null = the picture is used as a standing card in the 3D map.
    models: [null, null, null],
  },
  wizard: {
    id: 'wizard', name: 'קוסמת המספרים', traits: 'יצירתית · חכמה · סקרנית', emoji: '🦄',
    theme: { main: '#c558c9', soft: '#f9e1fa', deep: '#8a3aa8' },
    images: [A + 'char-wizard-1.png', A + 'char-wizard-2.png', A + 'char-wizard-3.png'],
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

export const stationBackground = (id) => `${A}bg-station-${id}.png`;
export const MAP_FLAT = A + 'map-landscape.png';

export const characterImage = (charId, stage) => CHARACTERS[charId].images[stage - 1];

// <img> with an emoji fallback (the swap happens in main.js on the image's error event).
export function pic(src, emoji, cls = '', alt = '') {
  return `<img class="pic ${cls}" src="${src}" data-fallback="${emoji}" alt="${alt}" draggable="false">`;
}
export const characterPic = (charId, stage, cls = '') => pic(characterImage(charId, stage), CHARACTERS[charId].emoji, cls, CHARACTERS[charId].name);
export const itemPic = (id, cls = '') => pic(ITEMS[id].image, ITEMS[id].emoji, cls, ITEMS[id].name);
