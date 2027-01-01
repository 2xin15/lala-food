const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../app.js'), 'utf8');
const regions = require('../regions.js');

function boot(hash = '#list', cloud = false) {
  const elements = new Map(), events = {}, windowEvents = {}, storage = new Map();
  const counts = { clusters: 0, results: 0, side: 0, me: 0, saves: 0 };
  function element(id) {
    if (elements.has(id)) return elements.get(id);
    const e = {
      id, hidden: false, dataset: {}, style: { setProperty() {} },
      classList: { toggle() {} }, offsetHeight: 100, value: '', parentNode: null,
      textContent: '', handlers: {}, setAttribute() {}, removeAttribute() {},
      toggleAttribute() {}, focus() {}, querySelector() { return null; },
      closest() { return this; }, appendChild(child) { child.parentNode = this; },
      addEventListener(name, fn) { this.handlers[name] = fn; },
      showModal() { this.open = true; }, close() { this.open = false; },
    };
    let html = '';
    Object.defineProperty(e, 'innerHTML', {
      get() { return html; }, set(v) {
        html = v;
        const key = { results: 'results', 'side-rows': 'side', me: 'me' }[id];
        if (key) counts[key]++;
      }
    });
    elements.set(id, e);
    return e;
  }
  const document = {
    getElementById: element, querySelectorAll() { return []; }, querySelector() { return null; },
    documentElement: element('html'), addEventListener(name, fn) { events[name] = fn; },
  };
  const loc = { hash };
  const localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v) };
  const places = [
    { cid:'1', name:'宜蘭牛肉麵', addr:'宜蘭縣宜蘭市中山路', city:'宜蘭縣', cat:'牛肉麵・牛肉湯', lat:24.75, lng:121.75, added:2 },
    { cid:'2', name:'花蓮咖啡', addr:'花蓮縣花蓮市中山路', city:'花蓮縣', cat:'飲料・咖啡・酒', lat:23.98, lng:121.60, added:1 },
  ];
  const map = { fitBounds() {}, getZoom: () => 8, attributionControl: { setPrefix(){return this;}, addAttribution(){return this;} },
    on(){}, once(){}, removeLayer(){}, addLayer(){}, invalidateSize(){} };
  const L = {
    map: () => map, markerClusterGroup() { counts.clusters++; return { addLayer(){} }; },
    marker: () => ({ on(){}, setIcon(){} }), divIcon: x => x,
    latLngBounds: () => ({ pad(){return this;} }),
  };
  const timers = [];
  const sandbox = { document, location: loc, localStorage, sessionStorage: localStorage, L,
    LALA_DATA: { visited: places, wish: [], lists:{} }, LalaRegions: regions,
    matchMedia: () => ({ matches:false, addEventListener(){} }),
    ResizeObserver: class { observe(){} }, getComputedStyle: () => ({ getPropertyValue: () => '' }),
    setTimeout: fn => { timers.push(fn); return timers.length; }, clearTimeout(){},
    addEventListener: (name,fn) => { windowEvents[name] = fn; }, scrollTo(){}, console,
  };
  if (cloud) {
    sandbox.FIREBASE_CONFIG = { apiKey:'fixture' };
    sandbox.LalaCloud = { save() { counts.saves++; return Promise.resolve(); } };
  }
  sandbox.window = sandbox;
  vm.runInNewContext(source, sandbox, { filename:'app.js' });
  const flush = () => { while(timers.length) timers.shift()(); };
  flush();
  return { counts, element, storage, flush,
    route(tab) { loc.hash = '#' + tab; windowEvents.hashchange(); flush(); },
    filter(city) { element('cities').handlers.click({ target: { closest: () => ({ dataset: { city } }) } }); flush(); },
    search(q) { element('q').handlers.input({ target: { value:q } }); flush(); },
    click(selector, dataset={}) { events.click({ target: { closest: s => s === selector ? { dataset } : null } }); flush(); },
    auth(user) { windowEvents['lala-user']({ detail:{ user } }); flush(); },
    marks(marks) { windowEvents['lala-marks']({ detail:{ marks } }); flush(); },
  };
}

test('清單頁篩選不建立隱藏地圖；切頁後套用最新結果', () => {
  const app = boot();
  assert.equal(app.counts.clusters, 0);
  assert.equal(app.counts.side, 0);
  assert.match(app.element('cities').innerHTML, /宜蘭/);
  assert.match(app.element('results').innerHTML, /花蓮咖啡/);
  app.filter('宜蘭縣');
  assert.equal(app.counts.clusters, 0);
  assert.doesNotMatch(app.element('results').innerHTML, /花蓮咖啡/);
  const renders = app.counts.results;
  app.route('map');
  assert.equal(app.counts.clusters, 1);
  assert.match(app.element('side-rows').innerHTML, /宜蘭牛肉麵/);
  assert.doesNotMatch(app.element('side-rows').innerHTML, /花蓮咖啡/);
  app.filter('全部');
  assert.equal(app.counts.results, renders);
  assert.match(app.element('side-rows').innerHTML, /花蓮咖啡/);
  app.route('list');
  assert.equal(app.counts.results, renders + 1);
  assert.match(app.element('results').innerHTML, /花蓮咖啡/);
  app.route('map');
  assert.equal(app.counts.clusters, 2);
});

test('搜尋結果及本機吃過紀錄', () => {
  const app = boot();
  app.search('咖啡');
  assert.match(app.element('results').innerHTML, /花蓮咖啡/);
  assert.doesNotMatch(app.element('results').innerHTML, /宜蘭牛肉麵/);
  app.click('[data-mark]', { kind:'eaten', mark:'eaten', cid:'2' });
  assert.ok(JSON.parse(app.storage.get('lala-marks')).eaten['2']);
  app.route('me');
  assert.match(app.element('me').innerHTML, /花蓮咖啡/);
  app.click('[data-mark]', { mark:'eaten', cid:'2' });
  assert.doesNotMatch(app.element('me').innerHTML, /花蓮咖啡/);
});

test('模擬登入、雲端紀錄與登出，單次快照只重繪我的紀錄一次', () => {
  const app = boot('#me', true);
  app.auth({uid:'fixture', name:'測試'});
  const before = app.counts.me;
  app.marks({ eaten:{'1':1,'2':2}, saved:{} });
  assert.equal(app.counts.me, before + 1);
  assert.match(app.element('me').innerHTML, /宜蘭牛肉麵/);
  assert.match(app.element('me').innerHTML, /花蓮咖啡/);
  app.click('[data-mark]', { mark:'saved', cid:'1' });
  assert.equal(app.counts.saves, 1);
  app.auth(null);
  assert.doesNotMatch(app.element('me').innerHTML, /花蓮咖啡/);
});
