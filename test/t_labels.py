import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import run, pick
opts = lambda i: f"[...document.querySelector('#{i}').options].map(o=>(o.label||o.text)+(o.label&&o.label!==o.text?' ['+o.text+']':'')).join(' | ')"
steps = [
 ('F', pick('Female010'), 9000, "JSON.stringify({sel: document.querySelector('#avatar').selectedOptions[0].label, text: document.querySelector('#avatar').selectedOptions[0].text, groups:[...document.querySelectorAll('#avatar optgroup')].map(g=>g.label+':'+g.children.length), chips:[...document.querySelectorAll('#summary .chip')].map(c=>c.textContent), pid: document.querySelector('#preset-id').textContent})"),
 ('Fhair', None, 500, opts('hairstyle')), ('Ffaces', None, 100, opts('faceshape')), ('Fbrows', None, 100, opts('brows')), ('Fglasses', None, 100, opts('glasses')),
 ('Fpick', "(()=>{const s=document.querySelector('#hairstyle');s.value='Female025';s.dispatchEvent(new Event('change',{bubbles:true}))})()", 6000, "[...document.querySelectorAll('#summary .chip')].map(c=>c.textContent).join(' | ')"),
 ('M', pick('Male009'), 9000, opts('beardstyle')), ('Mhair', None, 300, opts('hairstyle')), ('Mfaces', None, 100, opts('faceshape')), ('Mbrows', None, 100, opts('brows')),
 ('Mexport', "window.__editor.showTab('presets')", 300, "(async()=>{const b=await window.__viewer.exportGlb();const dv=new DataView(b);const n=dv.getUint32(12,true);const j=JSON.parse(new TextDecoder().decode(new Uint8Array(b,20,n)));const w=j.asset.extras.wonda_avatar;return w.source_avatar+' '+w.settings.hairStyle})()"),
]
logs, res = run(steps, os.environ.get('OUT', '/home/claude/test/out_labels'))
print([l for l in logs if 'PAGEERROR' in l or 'STEPERR' in l] or 'no page errors')
for k, v in res.items(): print('##', k, '=>', v)
