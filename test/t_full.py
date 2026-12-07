# full-mirror smoke test: every hairstyle, beard style and glasses option once, then look for HTTP errors
import os
from harness import run, pick
opt=lambda i: f"(()=>{{const s=document.querySelector('#{i}');return [...s.options].map(o=>o.value)}})()"
def cycle(i): return f"(async()=>{{const s=document.querySelector('#{i}');for(const o of [...s.options]){{s.value=o.value;s.dispatchEvent(new Event('change'));await new Promise(r=>setTimeout(r,700))}}}})()"
steps=[('F',pick('Female010'),9000,opt('hairstyle')),('Fhair',cycle('hairstyle'),40000,None),('Fglasses',cycle('glasses'),8000,None),
       ('M',pick('Male009'),9000,opt('beardstyle')),('Mbeard',cycle('beardstyle'),15000,None),('Mhair',cycle('hairstyle'),30000,None)]
logs,res=run(steps,os.environ.get('OUT','/home/claude/test/out_full'))
print('\n'.join(l for l in logs if 'HTTP' in l or 'PAGEERROR' in l)[:3000] or 'no HTTP errors, no page errors')
print({k:len(v) if isinstance(v,list) else v for k,v in res.items()})
