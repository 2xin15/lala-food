// 前端與資料產生器共用的縣市清單。瀏覽器直接載入，Node.js 使用 CommonJS。
(function (root) {
  'use strict';
  const CITIES = Object.freeze([
    '台北市', '新北市', '基隆市', '桃園市', '新竹市', '新竹縣', '苗栗縣',
    '台中市', '彰化縣', '南投縣', '雲林縣', '嘉義市', '嘉義縣',
    '台南市', '高雄市', '屏東縣', '宜蘭縣', '花蓮縣', '台東縣',
    '澎湖縣', '金門縣', '連江縣',
  ]);
  const CITY_ORDER = Object.freeze([...CITIES, '日本', '其他']);
  function cityOf(addr) {
    const normalized = String(addr || '').replace(/臺/g, '台');
    if (/日本|\bJapan\b|\bKyoto\b/i.test(normalized)) return '日本';
    return CITIES.find(city => normalized.includes(city)) || '其他';
  }
  const api = Object.freeze({ CITIES, CITY_ORDER, cityOf });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LalaRegions = api;
})(globalThis);
