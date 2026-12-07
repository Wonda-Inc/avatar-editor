import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import run, pick
Q = lambda s: f"document.querySelector('{s}')"
setpreg = "(()=>{const r=document.querySelector('#p-preg');r.value=0.6;r.dispatchEvent(new Event('input',{bubbles:true}));r.dispatchEvent(new Event('change',{bubbles:true}))})()"
steps = [('F', pick('Female010'), 9000, None),
 ('nurse', Q('[data-outfit=nurse]') + '.click()', 10000, None),
 ('teen', Q('[data-stage=teen]') + '.click()', 1200, Q('#toast') + ".hidden ? 'HIDDEN' : " + Q('#toast') + ".textContent"),
 ('wait', None, 8000, None),
 ('adult', Q('[data-stage=adult]') + '.click()', 2500, None),
 ('preg', setpreg, 1500, "JSON.stringify({doctor: " + Q('[data-outfit=scrubs]') + ".disabled, why: (" + Q('[data-outfit=scrubs] .why') + "||{}).textContent})")]
logs, res = run(steps, '/home/claude/test/out_toast')
print([l for l in logs if 'PAGEERROR' in l] or 'no page errors'); print(res)
