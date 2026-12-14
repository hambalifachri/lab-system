const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({headless:true, channel:'msedge'});
  try {
    const page = await browser.newPage();
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    const code = 'LAB-20260901-492FC41C';
    const url = 'https://lab-system-5lq.pages.dev/booking-status?code=' + code;
    await page.route('**/*', async route => {
      const u = new URL(route.request().url());
      const file = u.pathname === '/booking-status' ? 'booking-status.html' : u.pathname.slice(1);
      if (['booking-status.html','lab.css','booking-print.js','booking-print.css'].includes(file)) {
        await route.fulfill({body:fs.readFileSync(path.join('frontend',file)), contentType:file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'text/html'});
      } else await route.continue();
    });
    await page.goto(url);
    await page.locator('#bookingDocument').waitFor({state:'attached'});
    await page.waitForFunction(() => document.querySelector('#bookingDocument h1'));
    assert.deepEqual(errors, []);
    await page.emulateMedia({media:'print'});
    assert.equal(await page.locator('.booking-screen').isVisible(),false);
    assert.match(await page.locator('#bookingDocument').innerText(), /3 orang/);
    assert.match(await page.locator('#bookingDocument').innerText(), /WIB/);
    assert.match(await page.locator('#bookingDocument').innerText(), /nomor pegawai/);
    fs.mkdirSync('output/pdf',{recursive:true});
    await page.pdf({path:'output/pdf/'+code+'.pdf',preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false});
    await page.screenshot({path:'output/pdf/booking-print-preview.png',fullPage:true});
    for (const width of [390,1280]) {
      await page.emulateMedia({media:'screen'});
      await page.setViewportSize({width,height:900});
      assert.equal(await page.locator('#bookingDocument').isVisible(),false);
      assert.equal(await page.locator('#resultCard').isVisible(),true);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
    }
    console.log('PASS: live booking data, print-only layout, WIB, rules, desktop/mobile and PDF export');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
