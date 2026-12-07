import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import run, pick
Q = lambda s: f"document.querySelector('{s}')"
st = lambda: "JSON.stringify({stage: window.__editor && document.querySelector('[data-stage][aria-pressed=true]').dataset.stage, pregRow: !document.querySelector('#row-preg').hidden, preg: +document.querySelector('#p-preg').value, chips:[...document.querySelectorAll('#summary .chip')].map(c=>c.textContent)})"
setpreg = "(()=>{const r=document.querySelector('#p-preg');r.value=0.9;r.dispatchEvent(new Event('input',{bubbles:true}));r.dispatchEvent(new Event('change',{bubbles:true}))})()"
steps = [
 ('F', pick('Female010') + ";window.__editor.showTab('person')", 9000, "JSON.stringify({groups:[...document.querySelectorAll('#avatar optgroup')].map(g=>g.label+':'+g.children.length), m024:[...document.querySelectorAll('#avatar option')].find(o=>o.text==='Male024_Shirt').label, hairsw:[...document.querySelectorAll('[data-hair]')].map(b=>b.title).join(','), pupBtns: document.querySelectorAll('[data-pup]').length, pin: document.body.innerText.includes('Pinpoint')})"),
 ('teen', Q('[data-stage=teen]') + '.click()', 3000, st()),
 ('teen_preg', setpreg + ";document.querySelector('#view-side').click()", 3000, st()),
 ('teen_front', "document.querySelector('#view-body').click()", 1500, None),
 ('mid_preg', Q('[data-stage=middle]') + '.click()', 3000, st()),
 ('elderly', Q('[data-stage=elderly]') + '.click()', 3000, st()),
 ('child', Q('[data-stage=child]') + '.click()', 3000, st()),
 ('undo_child', "document.querySelector('#undo').click()", 3000, st()),
 ('undo_eld', "document.querySelector('#undo').click()", 3000, st()),
 ('dil_on', "window.__editor.showTab('face');" + Q('[data-pup=dil]') + '.click()', 1500, "JSON.stringify({pup: document.querySelector('[data-pup=dil]').getAttribute('aria-pressed'), chips:[...document.querySelectorAll('#summary .chip')].map(c=>c.textContent)})"),
 ('dil_off', Q('[data-pup=dil]') + '.click()', 1500, "document.querySelector('[data-pup=dil]').getAttribute('aria-pressed')"),
 ('auburn', "window.__editor.showTab('hair');" + Q('[data-hair=\"#75343a\"]') + '.click()', 2500, "[...document.querySelectorAll('#summary .chip')].map(c=>c.textContent).join(' | ')"),
 ('M', "window.__editor.showTab('person');" + pick('Male009'), 9000, st()),
 ('Mteen', Q('[data-stage=teen]') + '.click()', 3000, st()),
]
logs, res = run(steps, os.environ.get('OUT', '/home/claude/test/out_fixes'))
print([l for l in logs if 'PAGEERROR' in l or 'STEPERR' in l] or 'no page errors')
for k, v in res.items(): print('##', k, '=>', v)
