// How long a small battery lasts. Currents in microamps, from the written lesson.

const BATTERY_UAH = 220_000;
const AWAKE = { ua: 4000, ms: 5 };
export const ASLEEP_UA = 2;
export const RESISTOR_UA = 330; // 3.3 V over 10,000 ohms

/** The average if it wakes up every `s` seconds for 5 ms. 0 means that it never sleeps. */
export const averageUa = (s: number, asleep = ASLEEP_UA) => (s === 0 ? AWAKE.ua : (AWAKE.ua * AWAKE.ms + asleep * (s * 1000 - AWAKE.ms)) / (s * 1000));
export const days = (ua: number) => BATTERY_UAH / ua / 24;
