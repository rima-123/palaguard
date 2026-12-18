/**
 * Crop catalogue with indicative critical temperatures.
 *
 * criticalC = plant tissue temperature (deg C) at or below which frost damage
 * is expected to begin for that growth stage.
 *
 * IMPORTANT: these are indicative values compiled from general agronomy
 * references (for example FAO "Frost Protection: fundamentals, practice and
 * economics", 2005, and Kansas State University publication C646 for wheat).
 * They vary by variety, hardening and duration of exposure, and they have NOT
 * been validated by an agronomist for this project. See docs/ARCHITECTURE.md.
 */
export const CROPS = {
  potato: {
    name: { en: 'Potato', hi: 'आलू' },
    stages: {
      vegetative: { name: { en: 'Vegetative growth', hi: 'वानस्पतिक वृद्धि' }, criticalC: -1.0 },
      tuber_bulking: { name: { en: 'Tuber bulking', hi: 'कंद बनने की अवस्था' }, criticalC: -1.0 },
    },
  },
  mustard: {
    name: { en: 'Mustard', hi: 'सरसों' },
    stages: {
      vegetative: { name: { en: 'Vegetative growth', hi: 'वानस्पतिक वृद्धि' }, criticalC: -3.0 },
      flowering: { name: { en: 'Flowering', hi: 'फूल आने की अवस्था' }, criticalC: -1.0 },
      pod_filling: { name: { en: 'Pod filling', hi: 'फली भरने की अवस्था' }, criticalC: -2.0 },
    },
  },
  wheat: {
    name: { en: 'Wheat', hi: 'गेहूं' },
    stages: {
      tillering: { name: { en: 'Tillering', hi: 'कल्ले निकलने की अवस्था' }, criticalC: -11.0 },
      jointing: { name: { en: 'Jointing', hi: 'गांठ बनने की अवस्था' }, criticalC: -4.0 },
      heading_flowering: { name: { en: 'Heading and flowering', hi: 'बाली और फूल की अवस्था' }, criticalC: -1.0 },
    },
  },
  tomato: {
    name: { en: 'Tomato', hi: 'टमाटर' },
    stages: {
      vegetative: { name: { en: 'Vegetative growth', hi: 'वानस्पतिक वृद्धि' }, criticalC: -0.5 },
      flowering_fruiting: { name: { en: 'Flowering and fruiting', hi: 'फूल और फल की अवस्था' }, criticalC: -0.5 },
    },
  },
  chickpea: {
    name: { en: 'Chickpea (gram)', hi: 'चना' },
    stages: {
      vegetative: { name: { en: 'Vegetative growth', hi: 'वानस्पतिक वृद्धि' }, criticalC: -5.0 },
      flowering_podding: { name: { en: 'Flowering and podding', hi: 'फूल और फली की अवस्था' }, criticalC: -1.5 },
    },
  },
  pea: {
    name: { en: 'Pea', hi: 'मटर' },
    stages: {
      vegetative: { name: { en: 'Vegetative growth', hi: 'वानस्पतिक वृद्धि' }, criticalC: -4.0 },
      flowering_podding: { name: { en: 'Flowering and podding', hi: 'फूल और फली की अवस्था' }, criticalC: -2.0 },
    },
  },
  nursery: {
    name: { en: 'Vegetable nursery (seedlings)', hi: 'सब्जी की नर्सरी (पौध)' },
    stages: {
      seedling: { name: { en: 'Seedlings', hi: 'पौध' }, criticalC: 0.0 },
    },
  },
};

export function getCritical(crop, stage) {
  const c = CROPS[crop];
  if (!c) return null;
  const s = c.stages[stage];
  if (!s) return null;
  return s.criticalC;
}

/** Public catalogue for the frontend. */
export function listCrops() {
  return Object.entries(CROPS).map(([id, c]) => ({
    id,
    name: c.name,
    stages: Object.entries(c.stages).map(([sid, s]) => ({ id: sid, name: s.name, criticalC: s.criticalC })),
  }));
}
