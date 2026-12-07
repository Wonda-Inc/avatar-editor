import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import run, pick
P = "JSON.stringify({n:[...document.querySelectorAll('[id^=tiles-]')].map(g=>g.id+':'+g.querySelectorAll('button.pick').length), pressed:[...document.querySelectorAll('button.pick[aria-pressed=true]')].map(b=>b.closest('[id^=tiles-]').id+'='+b.textContent).join(' | '), selHidden: getComputedStyle(document.querySelector('#faceshape')).display})"
steps = [
 ('presets', pick('Female010'), 9000, P),
 ('search', "(()=>{const s=document.querySelector('#preset-search');s.value='afro';s.dispatchEvent(new Event('input'))})()", 600, "[...document.querySelectorAll('#tiles-avatar button.pick')].map(b=>b.textContent).join(' | ')"),
 ('search_clear', "(()=>{const s=document.querySelector('#preset-search');s.value='';s.dispatchEvent(new Event('input'))})()", 300, None),
 ('face', "window.__editor.showTab('face')", 800, None),
 ('face_pick', "document.querySelector('#tiles-faceshape button.pick:nth-child(3)').click()", 7000, P),
 ('brow_pick', "document.querySelector('#tiles-brows button.pick:nth-child(4)').click()", 2500, P),
 ('undo', "document.querySelector('#undo').click()", 3000, P),
 ('hair', "window.__editor.showTab('hair')", 800, None),
 ('outfit', "window.__editor.showTab('outfit')", 800, None),
 ('preset_tile', "window.__editor.showTab('presets');document.querySelector('#tiles-avatar button.pick').click()", 9000, P),
]
logs, res = run(steps, os.environ.get('OUT', '/home/claude/test/out_tiles'))
print([l for l in logs if 'PAGEERROR' in l or 'STEPERR' in l] or 'no page errors')
for k, v in res.items(): print('##', k, '=>', v)
