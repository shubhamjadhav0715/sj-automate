from playwright.sync_api import sync_playwright
import subprocess,os,time,secrets,tempfile
with tempfile.TemporaryDirectory() as d, sync_playwright() as p:
 server=subprocess.Popen(['node','server.js'],env={**os.environ,'DB':d+'/test.db'})
 try:
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
  page=browser.new_page(viewport={'width':1440,'height':900})
  page.set_default_timeout(4500)
  page.on('pageerror',lambda e:print('ERROR',e))
  time.sleep(.6)
  page.goto('http://127.0.0.1:8766')
  def click(a):page.locator('[data-a="'+a+'"]').first.click()
  def wait(s):page.get_by_text(s,exact=False).first.wait_for()
  wait('Try Live Demo')
  page.screenshot(path='landing.png',full_page=True)
  click('guest');click('load:0')
  page.locator('#input').fill('{"value":20}')
  click('run');wait('Execution · success')
  page.locator('summary').nth(2).click()
  assert '"value": 40' in page.locator('#log').inner_text()
  for name,w,h in [('desktop',1440,940),('tablet',820,1180),('mobile',390,844)]:
   page.set_viewport_size({'width':w,'height':h})
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),name
   page.screenshot(path=name+'.png',full_page=True)
  page.set_viewport_size({'width':1360,'height':900})
  click('more')
  with page.expect_download() as dl:click('export')
  assert dl.value.path().stat().st_size>50
  click('history');page.locator('dialog #matches button').first.click();wait('Run details');click('close')
  click('templates');click('load:5');click('run');click('submit');wait('Execution · success')
  click('dashboard');wait('Store ·')
  click('account');click('logout')
  user='test'+secrets.token_hex(4);pw=secrets.token_hex(20)
  for a in ['register','login']:
   click(a);page.fill('#username',user);page.fill('#password',pw);click('auth:'+a);wait('Start with a workflow')
   if a=='register':click('account');click('logout')
  click('new');click('add:Interval');click('add:Math')
  page.locator('[data-id="1"]').click();click('link');page.locator('[data-id="2"]').click()
  page.locator('[data-k="by"]').fill('3');click('save');click('run');wait('Execution · success')
  page.locator('summary').last.click()
  assert '"value": 36' in page.locator('#log').inner_text()
  page.on('dialog',lambda d:d.accept());click('more');click('activate');wait('Schedule enabled');click('dashboard');wait('Deactivate');click('history');wait('Execution history')
  print('PASS guest, lead, export, responsive and authenticated schedule journeys')
 finally:server.terminate();server.wait()
