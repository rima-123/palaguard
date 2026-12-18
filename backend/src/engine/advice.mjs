/**
 * Turns a night assessment into a short, time-bound action plan.
 *
 * Only low-cost, low-risk measures that are widely recommended for radiative
 * frost are included. Smoke or smudge fires are deliberately left out: FAO's
 * frost protection manual reports little benefit, and they add to winter air
 * pollution. Chemical sprays are left to local extension advice.
 */

const hhmm = (t) => (t ? t.slice(11, 16) : null);

const TEXT = {
  irrigate: {
    en: (by) => `Give a light irrigation before sunset (by ${by}). Moist soil stores more daytime heat and releases it at night.`,
    hi: (by) => `सूर्यास्त से पहले (${by} बजे तक) हल्की सिंचाई करें। गीली मिट्टी दिन की गर्मी ज़्यादा जमा करती है और रात में छोड़ती है।`,
  },
  cover: {
    en: (by) => `Cover nursery beds and young plants with straw, crop residue or polythene by ${by}. Remove the cover after sunrise.`,
    hi: (by) => `नर्सरी और छोटे पौधों को ${by} बजे तक पुआल, फसल अवशेष या पॉलीथीन से ढक दें। सूर्योदय के बाद ढकाव हटा दें।`,
  },
  no_tillage: {
    en: () => 'Do not hoe or till today. Loose, dry soil loses heat faster than firm, moist soil.',
    hi: () => 'आज निराई गुड़ाई या जुताई न करें। ढीली सूखी मिट्टी, दबी हुई नम मिट्टी से जल्दी ठंडी होती है।',
  },
  harvest: {
    en: (by) => `Harvest whatever is mature before evening (by ${by}). Produce left on the plant is at risk tonight.`,
    hi: (by) => `जो फसल पक चुकी है उसे शाम से पहले (${by} बजे तक) तोड़ लें। पौधे पर बची उपज को आज रात खतरा है।`,
  },
  black_frost: {
    en: () => 'The air is very dry, so you may not see white frost on the leaves. Damage can still happen. Do not wait for visible frost.',
    hi: () => 'हवा बहुत सूखी है, इसलिए पत्तों पर सफेद पाला दिखाई नहीं भी दे सकता। नुकसान फिर भी हो सकता है। पाला दिखने का इंतज़ार न करें।',
  },
  morning_check: {
    en: () => 'After sunrise, look for dark, water-soaked patches on leaves. Do not prune or spray until the plants have thawed and you can see the real damage.',
    hi: () => 'सूर्योदय के बाद पत्तों पर गहरे, पानी से भीगे जैसे धब्बे देखें। जब तक पौधे सामान्य न हो जाएं और असली नुकसान न दिखे, तब तक छंटाई या छिड़काव न करें।',
  },
  ready: {
    en: () => 'Keep your irrigation ready and check again tomorrow afternoon. A small drop in cloud or wind can push this night into the danger zone.',
    hi: () => 'सिंचाई की तैयारी रखें और कल दोपहर फिर जांचें। बादल या हवा थोड़ी भी कम हुई तो यह रात खतरे में आ सकती है।',
  },
  all_clear: {
    en: () => 'No frost protection needed for this night.',
    hi: () => 'इस रात पाले से बचाव की ज़रूरत नहीं है।',
  },
  extension: {
    en: () => 'For crop-specific sprays or severe damage, contact your nearest Krishi Vigyan Kendra (KVK) or the Kisan Call Centre at 1800-180-1551.',
    hi: () => 'फसल के अनुसार छिड़काव या ज़्यादा नुकसान की स्थिति में अपने नज़दीकी कृषि विज्ञान केंद्र (KVK) या किसान कॉल सेंटर 1800-180-1551 से संपर्क करें।',
  },
};

function action(id, priority, by, arg) {
  return {
    id,
    priority,
    by,
    text: { en: TEXT[id].en(arg), hi: TEXT[id].hi(arg) },
  };
}

/**
 * @param {object} night result of assessNight
 * @param {string} crop crop id
 */
export function buildActions(night, crop) {
  const sunset = hhmm(night.sunset) ?? '17:30';
  const out = [];
  if (night.level === 'none') {
    out.push(action('all_clear', 'info', null));
    return out;
  }
  if (night.level === 'watch') {
    out.push(action('ready', 'medium', null));
    if (crop === 'nursery') out.push(action('cover', 'medium', sunset, sunset));
    return out;
  }
  // high or severe
  out.push(action('irrigate', 'high', sunset, sunset));
  if (crop === 'nursery' || crop === 'tomato' || night.level === 'severe') {
    out.push(action('cover', 'high', sunset, sunset));
  }
  if (night.level === 'severe' && (crop === 'tomato' || crop === 'pea')) {
    out.push(action('harvest', 'high', sunset, sunset));
  }
  out.push(action('no_tillage', 'medium', null));
  if (night.frostType === 'black') out.push(action('black_frost', 'medium', null));
  out.push(action('morning_check', 'medium', null));
  out.push(action('extension', 'info', null));
  return out;
}
