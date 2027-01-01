const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { CITIES, CITY_ORDER, cityOf } = require('../regions.js');

test('全部 22 個縣市皆可分類、篩選，臺台同義', () => {
  assert.equal(CITIES.length, 22);
  assert.equal(new Set(CITIES).size, 22);
  for (const city of CITIES) {
    assert.equal(cityOf('300' + city + '中山路1號'), city);
    assert.equal(cityOf(city.replace(/台/g, '臺') + '中山路'), city);
    assert.ok(CITY_ORDER.includes(city));
  }
  assert.equal(cityOf('日本 Kyoto'), '日本');
  assert.equal(cityOf('Japan, Tokyo'), '日本');
  assert.equal(cityOf('Seoul, Korea', 37), '其他');
  assert.equal(cityOf(null), '其他');
});

test('現有兩份清單的縣市與地址一致', () => {
  const raw = fs.readFileSync(require.resolve('../data.js'), 'utf8');
  const data = JSON.parse(raw.replace(/^window\.LALA_DATA\s*=\s*/, '').replace(/;\s*$/, ''));
  for (const list of [data.visited, data.wish]) {
    assert.ok(list.length > 0);
    for (const p of list) {
      assert.equal(p.city, cityOf(p.addr), p.name);
      assert.ok(CITY_ORDER.includes(p.city), p.name);
    }
  }
});
