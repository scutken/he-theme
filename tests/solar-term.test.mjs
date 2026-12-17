import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { SOLAR_TERMS, getSolarTermFromYmd, getSolarTermSlug, getSolarTermBySlug } from '../src/solar-term.js';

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
