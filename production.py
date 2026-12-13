import os,secrets
from playwright.sync_api import sync_playwright
base=os.environ.get('SJ_ORIGIN','https://sj-automate-studio.sincerenorth256.chatgpt.site').rstrip('/')+'/'
with sync_playwright() as p:
 browser=p.chromium.launch(proxy={'server':os.environ['HTTPS_PROXY']} if os.getenv('HTTPS_PROXY') else None,executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':1440,'height':950})
 page.set_default_timeout(60000)
 page.on('pageerror',lambda e:print('ERROR',e))
 page.on('response',lambda r:print(r.status,r.url,r.text()[:130] if r.status>=400 else ''))
 def click(a):page.locator('[data-a="'+a+'"]').first.click()
 def wait(s):page.get_by_text(s,exact=False).first.wait_for()
 def shot(name):page.screenshot(path='production/'+name+'.png',full_page=True)
 def run():
  with page.expect_response('**/api/v1/run') as pending: click('run')
  assert pending.value.ok
  page.locator('#log h3').filter(has_text='Execution · success').wait_for()
 try:
  page.goto(base);wait('Try Live Demo');shot('landing')
  page.goto(base+'?demo');wait('Start with a workflow');shot('templates')
  click('load:0');page.fill('#input','{"value":20}');run()
  page.locator('#log summary').nth(2).click()
  assert '"value": 40' in page.locator('#log').inner_text()
  for n,w,h in [('desktop',1440,950),('tablet',820,1180),('mobile',390,844)]:
   page.set_viewport_size({'width':w,'height':h})
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
   shot(n)
  page.set_viewport_size({'width':1440,'height':950})
  click('history');page.locator('dialog #matches button').first.click();wait('Run details');click('close')
  print('PASS guest, branch, history, viewport')
  click('templates');click('load:6');run()
  page.locator('#log summary').nth(2).click()
  print(page.locator('#log').inner_text()[:620]);shot('crypto')
  click('account');click('logout');wait('Try Live Demo')
  auth='qa'+secrets.token_hex(6);password=secrets.token_hex(24)
  for op in ['register','login']:
   click(op);page.fill('#username',auth);page.fill('#password',password);click('auth:'+op);wait('Start with a workflow')
   if op=='register':
    click('new');page.fill('#title','Production calculation');click('add:Manual');click('add:Math')
    page.locator('[data-id="1"]').click();click('link');page.locator('[data-id="2"]').click()
    page.fill('[data-k="by"]','3');click('save');wait('Saved a version');run()
    page.locator('#log summary').last.click();assert '"value": 36' in page.locator('#log').inner_text()
    click('account');click('logout');wait('Try Live Demo')
  click('dashboard');wait('Production calculation');wait('Successful');shot('overview')
  click('saved:0');run();click('account');click('logout');wait('Try Live Demo');wait('Try Live Demo')
  print('PASS registration, login, creation, execution, saved workflow and logout')
 except Exception:
  print(page.locator('body').inner_text()[-460:]);raise
