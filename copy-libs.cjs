// node_modules의 라이브러리를 www/lib로 복사 (빌드 전에 실행)
const fs = require('fs'), path = require('path');
const cp = (src, dst) => { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); };
cp('node_modules/leaflet/dist/leaflet.js', 'www/lib/leaflet/leaflet.js');
cp('node_modules/leaflet/dist/leaflet.css', 'www/lib/leaflet/leaflet.css');
for (const f of fs.readdirSync('node_modules/leaflet/dist/images')) cp(`node_modules/leaflet/dist/images/${f}`, `www/lib/leaflet/images/${f}`);
cp('node_modules/@zxing/browser/umd/zxing-browser.min.js', 'www/lib/zxing-browser.min.js');
console.log('libs copied');
