import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import {
  SOLAR_TERMS,
  getSolarTerm,
  getSolarTermFromYmd,
  getSolarTermSlug,
  getSolarTermBySlug,
  getBeijingYmd,
  getTraditionalFestival,
  getTraditionalFestivalFromYmd,
} from '../src/solar-term.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('SOLAR_TERMS contains all 24 terms starting at 立春', () => {
  assert.equal(SOLAR_TERMS.length, 24);
  assert.equal(SOLAR_TERMS[0].term, '立春');
  assert.equal(SOLAR_TERMS[23].term, '大寒');
  assert.equal(getSolarTermSlug('立春'), 'lichun');
  assert.equal(getSolarTermBySlug('dongzhi'), '冬至');
});

test('all 24 solar terms occur in sequence within a calendar year', () => {
  const seen = new Set();
  const d = new Date(Date.UTC(2026, 0, 1));
  while (d.getUTCFullYear() === 2026) {
    seen.add(getSolarTermFromYmd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  assert.equal(seen.size, 24);
});

test('cross-check 2020-2035 daily solar terms against he-calendar tyme4ts if available', async () => {
  const tymePath = path.resolve(__dirname, '../../he-calendar/node_modules/tyme4ts/dist/lib/index.mjs');
  if (!fs.existsSync(tymePath)) {
    return;
  }

  const { SolarDay } = await import(pathToFileURL(tymePath).href);
  const mismatches = [];

  for (let year = 2020; year <= 2035; year++) {
    const d = new Date(Date.UTC(year, 0, 1));
    while (d.getUTCFullYear() === year) {
      const m = d.getUTCMonth() + 1;
      const day = d.getUTCDate();
      const solarDay = SolarDay.fromYmd(year, m, day);
      const expected = (solarDay.getTerm() || solarDay.getTermDay().getSolarTerm()).getName();
      const actual = getSolarTermFromYmd(year, m, day);
      if (actual !== expected) {
        mismatches.push(`${year}-${m}-${day}: expected ${expected}, got ${actual}`);
      }
      d.setUTCDate(d.getUTCDate() + 1);
    }
  }

  assert.deepEqual(mismatches, [], `Found solar term mismatches:\n${mismatches.join('\n')}`);
});

test('getSolarTerm resolves by Beijing timezone (UTC+8)', () => {
  // 2026-02-04T16:30:00Z = 2026-02-05 00:30 UTC+8 (already 2026-02-05 in Beijing -> 立春)
  const bj = getBeijingYmd(new Date('2026-02-04T16:30:00Z'));
  assert.equal(bj.key, '2026-02-05');
  assert.equal(getSolarTerm(new Date('2026-02-04T16:30:00Z')), '立春');
  assert.equal(getTraditionalFestival(new Date('2026-02-15T16:30:00Z')), 'fest-spring'); // 2026-02-16 除夕 UTC+8
});

test('cross-check 2020-2060 daily traditional festivals against he-calendar tyme4ts if available', async () => {
  const tymePath = path.resolve(__dirname, '../../he-calendar/node_modules/tyme4ts/dist/lib/index.mjs');
  if (!fs.existsSync(tymePath)) {
    return;
  }

  const { SolarDay } = await import(pathToFileURL(tymePath).href);
  const mismatches = [];
  let totalDays = 0;

  for (let year = 2020; year <= 2060; year++) {
    for (let month = 1; month <= 12; month++) {
      const dim = new Date(Date.UTC(year, month, 0)).getUTCDate();
      for (let day = 1; day <= dim; day++) {
        totalDays += 1;
        const sd = SolarDay.fromYmd(year, month, day);
        const ld = sd.getLunarDay();
        const lm = ld.getMonth();
        const lday = ld.getDay();
        let expected = null;
        if (lm === 1 && lday >= 1 && lday <= 7) expected = 'fest-spring';
        else {
          const nextLd = sd.next(1).getLunarDay();
          if (nextLd.getMonth() === 1 && nextLd.getDay() === 1) expected = 'fest-spring';
          else if (lm === 1 && lday === 15) expected = 'fest-lantern';
          else if (lm === 5 && lday === 5) expected = 'fest-dragon';
          else if (lm === 8 && lday === 15) expected = 'fest-midautumn';
        }
        const actual = getTraditionalFestivalFromYmd(year, month, day);
        if (actual !== expected) {
          mismatches.push(`${year}-${month}-${day}: expected ${expected}, got ${actual}`);
        }
      }
    }
  }

  assert.equal(totalDays, 14976);
  assert.deepEqual(mismatches, [], `Found festival mismatches:\n${mismatches.join('\n')}`);
  // Explicit boundary checks (2027, 2028 leap 5th month, 2030)
  assert.equal(getTraditionalFestivalFromYmd(2027, 2, 5), 'fest-spring');
  assert.equal(getTraditionalFestivalFromYmd(2027, 2, 12), 'fest-spring');
  assert.equal(getTraditionalFestivalFromYmd(2027, 2, 13), null);
  assert.equal(getTraditionalFestivalFromYmd(2027, 2, 20), 'fest-lantern');
  assert.equal(getTraditionalFestivalFromYmd(2028, 6, 27), null);
  assert.equal(getTraditionalFestivalFromYmd(2030, 2, 1), null);
  assert.equal(getTraditionalFestivalFromYmd(2030, 2, 2), 'fest-spring');
  assert.equal(getTraditionalFestivalFromYmd(2030, 2, 9), 'fest-spring');
  assert.equal(getTraditionalFestivalFromYmd(2030, 2, 17), 'fest-lantern');
});
