const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  
  // Capture console logs
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', err => console.log('PAGE ERROR:', err.stack));
  
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle2' });
  
  const res = await page.evaluate(() => {
    return {
      appExists: !!document.getElementById('app'),
      cesiumExists: !!document.getElementById('cesiumContainer'),
      appDisplay: document.getElementById('app') ? window.getComputedStyle(document.getElementById('app')).display : null,
      opsWidth: document.querySelector('.ops-console') ? document.querySelector('.ops-console').getBoundingClientRect().width : null,
      opsY: document.querySelector('.ops-console') ? document.querySelector('.ops-console').getBoundingClientRect().y : null,
      html: document.body.innerHTML.substring(0, 500)
    };
  });
  
  console.log('DEBUG_RESULT=' + JSON.stringify(res));
  await browser.close();
})();
