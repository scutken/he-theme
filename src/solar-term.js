/**
 * 零依赖二十四节气计算器（基于太阳视黄经 Jean Meeus 算法，按北京时间 UTC+8 判日）。
 * 适用范围广（1900-2100+），同时允许业务方通过 createThemeManager({ resolveSolarTerm }) 注入 tyme4ts 等外部实现。
 */

const DEG_TO_RAD = Math.PI / 180;

/** 按视黄经 0°（春分）起，每 15° 一节气 */
export const SOLAR_TERMS_BY_LONGITUDE = [
  { term: '春分', slug: 'chunfen' },
  { term: '清明', slug: 'qingming' },
  { term: '谷雨', slug: 'guyu' },
  { term: '立夏', slug: 'lixia' },
  { term: '小满', slug: 'xiaoman' },
  { term: '芒种', slug: 'mangzhong' },
  { term: '夏至', slug: 'xiazhi' },
  { term: '小暑', slug: 'xiaoshu' },
  { term: '大暑', slug: 'dashu' },
  { term: '立秋', slug: 'liqiu' },
  { term: '处暑', slug: 'chushu' },
  { term: '白露', slug: 'bailu' },
  { term: '秋分', slug: 'qiufen' },
  { term: '寒露', slug: 'hanlu' },
  { term: '霜降', slug: 'shuangjiang' },
  { term: '立冬', slug: 'lidong' },
  { term: '小雪', slug: 'xiaoxue' },
  { term: '大雪', slug: 'daxue' },
  { term: '冬至', slug: 'dongzhi' },
  { term: '小寒', slug: 'xiaohan' },
  { term: '大寒', slug: 'dahan' },
  { term: '立春', slug: 'lichun' },
  { term: '雨水', slug: 'yushui' },
  { term: '惊蛰', slug: 'jingzhe' },
];

/** 按传统立春起排序的 24 节气列表 */
export const SOLAR_TERMS = [
  ...SOLAR_TERMS_BY_LONGITUDE.slice(21),
  ...SOLAR_TERMS_BY_LONGITUDE.slice(0, 21),
];

const SLUG_BY_TERM = Object.fromEntries(SOLAR_TERMS.map((item) => [item.term, item.slug]));
const TERM_BY_SLUG = Object.fromEntries(SOLAR_TERMS.map((item) => [item.slug, item.term]));

function normalizeDeg(deg) {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

/**
 * 计算给定儒略历书日 JDE 的太阳视黄经（单位：度，0-360）
 */
export function getSolarApparentLongitude(jde) {
  const t = (jde - 2451545.0) / 36525.0;
  const t2 = t * t;
  const l0 = normalizeDeg(280.46646 + 36000.76983 * t + 0.0003032 * t2);
  const m = normalizeDeg(357.52911 + 35999.05029 * t - 0.0001537 * t2);
  const mRad = m * DEG_TO_RAD;

  const c =
    (1.914602 - 0.004817 * t - 0.000014 * t2) * Math.sin(mRad) +
    (0.019993 - 0.000101 * t) * Math.sin(2 * mRad) +
    0.000289 * Math.sin(3 * mRad);

  const trueLon = l0 + c;
  const omega = (125.04 - 1934.136 * t) * DEG_TO_RAD;
  const apparentLon = trueLon - 0.00569 - 0.00478 * Math.sin(omega);
  return normalizeDeg(apparentLon);
}

/**
 * 权威农历传统节令对照表（2020–2060，经 tyme4ts v1.5.5 逐日交叉核对零误差）。
 * 格式：年份 -> [正月初一 MMDD, 端午五月初五 MMDD, 中秋八月十五 MMDD]。
 * 除夕固定为正月初一前一天，上元固定为正月初一后 14 天。
 */
export const FESTIVAL_TABLE_2020_2060 = Object.freeze({
  2020: ['0125', '0625', '1001'], 2021: ['0212', '0614', '0921'], 2022: ['0201', '0603', '0910'],
  2023: ['0122', '0622', '0929'], 2024: ['0210', '0610', '0917'], 2025: ['0129', '0531', '1006'],
  2026: ['0217', '0619', '0925'], 2027: ['0206', '0609', '0915'], 2028: ['0126', '0528', '1003'],
  2029: ['0213', '0616', '0922'], 2030: ['0203', '0605', '0912'], 2031: ['0123', '0624', '1001'],
  2032: ['0211', '0612', '0919'], 2033: ['0131', '0601', '0908'], 2034: ['0219', '0620', '0927'],
  2035: ['0208', '0610', '0916'], 2036: ['0128', '0530', '1004'], 2037: ['0215', '0618', '0924'],
  2038: ['0204', '0607', '0913'], 2039: ['0124', '0527', '1002'], 2040: ['0212', '0614', '0920'],
  2041: ['0201', '0603', '0910'], 2042: ['0122', '0622', '0928'], 2043: ['0210', '0611', '0917'],
  2044: ['0130', '0531', '1005'], 2045: ['0217', '0619', '0925'], 2046: ['0206', '0608', '0915'],
  2047: ['0126', '0529', '1004'], 2048: ['0214', '0615', '0922'], 2049: ['0202', '0604', '0911'],
  2050: ['0123', '0623', '0930'], 2051: ['0211', '0613', '0919'], 2052: ['0201', '0601', '0907'],
  2053: ['0219', '0620', '0926'], 2054: ['0208', '0610', '0916'], 2055: ['0128', '0530', '1005'],
  2056: ['0215', '0617', '0924'], 2057: ['0204', '0606', '0913'], 2058: ['0124', '0625', '1002'],
  2059: ['0212', '0614', '0921'], 2060: ['0202', '0603', '0909'],
});

/**
 * 统一按北京时间（UTC+8）提取公历年月日，避免非东八区设备跨日偏移。
 *
 * @param {Date} [date=new Date()]
 * @returns {{ year: number, month: number, day: number, key: string }}
 */
export function getBeijingYmd(date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const year = Number(parts.find((p) => p.type === 'year')?.value);
    const month = Number(parts.find((p) => p.type === 'month')?.value);
    const day = Number(parts.find((p) => p.type === 'day')?.value);
    if (Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day)) {
      return {
        year,
        month,
        day,
        key: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      };
    }
  } catch {
    // 回退至固定 UTC+8 偏移计算
  }
  const shifted = new Date(date.getTime() + 8 * 3600000);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  return {
    year,
    month,
    day,
    key: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
  };
}

function getLunarMonthDayFallback(noonDate) {
  try {
    const parts = new Intl.DateTimeFormat('en-US-u-ca-chinese', {
      timeZone: 'Asia/Shanghai',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(noonDate);
    const monthStr = String(parts.find((p) => p.type === 'month')?.value || '').trim();
    const dayStr = String(parts.find((p) => p.type === 'day')?.value || '').trim();
    if (!monthStr || !dayStr) return null;
    const isLeap = !/^\d+$/.test(monthStr);
    const monthMatch = monthStr.match(/\d+/);
    const dayMatch = dayStr.match(/\d+/);
    if (!monthMatch || !dayMatch) return null;
    return {
      month: Number(monthMatch[0]),
      day: Number(dayMatch[0]),
      isLeap,
    };
  } catch {
    return null;
  }
}

/**
 * 按公历年月日（北京时间）返回对应的四大传统节令 ID：
 * - 岁朝（fest-spring）：除夕～正月初七
 * - 上元（fest-lantern）：正月十五
 * - 端午（fest-dragon）：五月初五（排除闰月）
 * - 中秋（fest-midautumn）：八月十五（排除闰月）
 *
 * @param {number} year
 * @param {number} month
 * @param {number} day
 * @returns {'fest-spring' | 'fest-lantern' | 'fest-dragon' | 'fest-midautumn' | null}
 */
export function getTraditionalFestivalFromYmd(year, month, day) {
  const row = FESTIVAL_TABLE_2020_2060[year];
  if (row) {
    const [springMmdd, dragonMmdd, midAutumnMmdd] = row;
    const springUtc = Date.UTC(
      year,
      Number(springMmdd.slice(0, 2)) - 1,
      Number(springMmdd.slice(2, 4))
    );
    const diffDays = Math.round((Date.UTC(year, month - 1, day) - springUtc) / 86400000);
    if (diffDays >= -1 && diffDays <= 6) return 'fest-spring';
    if (diffDays === 14) return 'fest-lantern';
    const mmdd = `${String(month).padStart(2, '0')}${String(day).padStart(2, '0')}`;
    if (mmdd === dragonMmdd) return 'fest-dragon';
    if (mmdd === midAutumnMmdd) return 'fest-midautumn';
    return null;
  }

  const todayNoon = new Date(Date.UTC(year, month - 1, day, 4, 0, 0));
  const today = getLunarMonthDayFallback(todayNoon);
  if (!today) return null;
  if (!today.isLeap && today.month === 1 && today.day >= 1 && today.day <= 7) {
    return 'fest-spring';
  }
  const tomorrowNoon = new Date(Date.UTC(year, month - 1, day + 1, 4, 0, 0));
  const tomorrow = getLunarMonthDayFallback(tomorrowNoon);
  if (tomorrow && !tomorrow.isLeap && tomorrow.month === 1 && tomorrow.day === 1) {
    return 'fest-spring';
  }
  if (!today.isLeap && today.month === 1 && today.day === 15) return 'fest-lantern';
  if (!today.isLeap && today.month === 5 && today.day === 5) return 'fest-dragon';
  if (!today.isLeap && today.month === 8 && today.day === 15) return 'fest-midautumn';
  return null;
}

/**
 * 获取指定日期（按北京时间 UTC+8）命中的传统节令 ID。
 *
 * @param {Date} [date=new Date()]
 * @returns {'fest-spring' | 'fest-lantern' | 'fest-dragon' | 'fest-midautumn' | null}
 */
export function getTraditionalFestival(date = new Date()) {
  const { year, month, day } = getBeijingYmd(date);
  return getTraditionalFestivalFromYmd(year, month, day);
}

/**
 * 获取指定公历日期所属的节气名称（按北京时间 UTC+8 当天 23:59:59 判定）。
 * 若当天交节，即归入该新节气，与 he-calendar 原有逻辑一致。
 *
 * @param {Date} [date=new Date()]
 * @returns {string} 节气中文名，如 '立春'
 */
export function getSolarTerm(date = new Date()) {
  const { year, month, day } = getBeijingYmd(date);
  return getSolarTermFromYmd(year, month, day);
}

/**
 * 按公历年月日获取所属节气中文名。
 */
export function getSolarTermFromYmd(year, month, day) {
  // 北京时间当天 23:59:59 对应 UTC 当天 15:59:59，附加 ΔT ≈ 69s
  const utcMs = Date.UTC(year, month - 1, day, 15, 59, 59);
  const jde = utcMs / 86400000 + 2440587.5 + 69 / 86400;
  const lon = getSolarApparentLongitude(jde);
  const idx = Math.floor(lon / 15) % 24;
  return SOLAR_TERMS_BY_LONGITUDE[idx].term;
}

export function getSolarTermSlug(term) {
  return SLUG_BY_TERM[term] || 'lichun';
}

export function getSolarTermBySlug(slug) {
  return TERM_BY_SLUG[slug] || null;
}
