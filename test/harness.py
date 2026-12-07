import sys,os,json,threading,functools,http.server,socketserver
from playwright.sync_api import sync_playwright
ROOT=os.environ.get('LABROOT','/home/claude/lab')
def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self,*a):pass
        def end_headers(self): self.send_header('Cache-Control','no-store'); super().end_headers()
    socketserver.ThreadingTCPServer.allow_reuse_address=True
    s=socketserver.ThreadingTCPServer(('127.0.0.1',0),functools.partial(Q,directory=ROOT)); s.daemon_threads=True
    threading.Thread(target=s.serve_forever,daemon=True).start(); return s.server_address[1]
MAN=json.loads(open(ROOT+'/data/manifest.js').read().split('window.__LAB_MANIFEST =',1)[1].strip().rstrip(';'))
BLOB={a['url'].split('/')[-1]:a['label'] for a in MAN['avatars'] if a['url'].startswith('/_blob/')}
def pick(label): return f"document.querySelector('#avatar').value=[...document.querySelector('#avatar').options].find(o=>o.text.startsWith('{label}')).value;document.querySelector('#avatar').dispatchEvent(new Event('change'))"
def run(steps,out):
    os.makedirs(out,exist_ok=True); port=serve(); logs=[]; results={}
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg=b.new_page(viewport={'width':1100,'height':720})
        pg.add_init_script("(()=>{let s=12345;Math.random=()=>{s=(s*16807)%2147483647;return (s-1)/2147483646};})();")
        pg.on('console',lambda m: logs.append(f'{m.type}: {m.text}') if m.type in ('error','warning') else None)
        pg.on('pageerror',lambda e: logs.append(f'PAGEERROR: {e}'))
        pg.on('response',lambda r: logs.append(f'HTTP{r.status}: {r.url}') if r.status>=400 else None)
        def route(r):
            bid=r.request.url.split('/_blob/')[1].split('?')[0]; lab=BLOB.get(bid,'Female')
            f='avatars/Male009_Tee-shirt.json' if lab.startswith('Male') else 'avatars/Female010_Tee-shirt.json'
            r.fulfill(path=os.path.join(ROOT,f),content_type='application/json')
        pg.route('**/_blob/**',route)
        pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_timeout(6000)
        pg.evaluate("const f=document.querySelector('#faceidle'); if(f&&f.checked){f.click()}")
        for i,(name,js,wait,probe) in enumerate(steps):
            if js:
                try: pg.evaluate(js)
                except Exception as e: logs.append(f'STEPERR {name}: {e}')
            pg.wait_for_timeout(wait)
            pg.screenshot(path=f'{out}/{i:02d}_{name}.png')
            if probe:
                try: results[name]=pg.evaluate(probe)
                except Exception as e: results[name]='PROBEERR '+str(e)
        b.close()
    return logs,results
