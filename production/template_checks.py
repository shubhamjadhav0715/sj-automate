"""Run from the repository root against the deployed sandbox. No account needed."""
import os,uuid,json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 browser=p.chromium.launch(proxy={'server':os.environ['HTTPS_PROXY']} if os.getenv('HTTPS_PROXY') else None,executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
 page=browser.new_page()
 page.goto(os.environ.get('SJ_ORIGIN','https://sj-automate-studio.sincerenorth256.chatgpt.site').rstrip('/')+'/')
 page.get_by_text("Try Live Demo").first.wait_for()
 def post(op,data={},status=200):
  code,result=page.evaluate("""async ([op,data])=>{let res=await fetch('/api/v1/'+op,{method:'POST',headers:{'X-SJ':'1','content-type':'application/json'},body:JSON.stringify(data)});return [res.status,await res.json()]}""",[op,data])
  assert code==status,(op,code,str(result)[:100])
  return result
 post('guest')
 def template(i):
  with open(f'examples/{i}.json') as file:return json.load(file)
 for i in range(1,13):
  f=template(i)
  if i==1:f['input']={'value':0}
  if i==7:f['nodes'][3]['c']['value']=0
  job=post('run',dict(f=f,key=str(uuid.uuid4())))
  r=post('inspect',job)
  print(i,f['name'],r['state'],[(l['type'],l['status'],l.get('error','')) for l in r['logs']])
  assert r['state']=='success'
  if i==7:
   assert float(r['logs'][2]['output']['price'])>0
   assert r['logs'][4]['status']=='done'
 post('run',dict(f=template(1),key='above-limit'),429)
 post('guest')
 post('inspect',job,400)
 post('run',dict(f=template(13),key='email'),400)
 print('PASS all 12, rate cap, isolation and external email denial')
