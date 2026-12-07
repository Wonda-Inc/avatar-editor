# Step 4: greyed options with reasons; Person wins (Child/Teen puts the preset's outfit back, with a notice).
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'harness.py')) else '/home/claude/lab-staging/test')
from harness import run, pick
Q = lambda s: f"document.querySelector('{s}')"
why = lambda s: f"(({Q(s)}.querySelector(':scope > .why')||{{}}).textContent||'')"
st = ("JSON.stringify({stage: document.querySelector('[data-stage][aria-pressed=true]').dataset.stage,"
      " outfit: (document.querySelector('[data-outfit][aria-pressed=true] .tn')||{}).textContent,"
      " preg: {hidden: " + Q('#row-preg') + ".hidden, disabled: " + Q('#p-preg') + ".disabled, why: " + why('#row-preg') + "},"
      " doctor: {disabled: " + Q('[data-outfit=scrubs]') + ".disabled, why: " + why('[data-outfit=scrubs]') + "},"
      " nurse: {disabled: " + Q('[data-outfit=nurse]') + ".disabled, why: " + why('[data-outfit=nurse]') + "},"
      " size: {disabled: " + Q('[data-body=\"0\"]') + ".disabled, why: " + why('#row-body') + "},"
      " toast: " + Q('#toast') + ".hidden ? '' : " + Q('#toast') + ".textContent})")
mst = ("JSON.stringify({beardHidden: " + Q('#row-beardstyle') + ".hidden, beardDisabled: " + Q('#beardstyle') + ".disabled, tilesDisabled: [...document.querySelectorAll('#tiles-beardstyle button.pick')].every(b=>b.disabled), why: " + why('#row-beardstyle') + ", pregHidden: " + Q('#row-preg') + ".hidden})")
setpreg = "(()=>{const r=document.querySelector('#p-preg');r.value=0.6;r.dispatchEvent(new Event('input',{bubbles:true}));r.dispatchEvent(new Event('change',{bubbles:true}))})()"
steps = [
 ('F', pick('Female010') + ";window.__editor.showTab('person')", 9000, st),
 ('elderly', Q('[data-stage=elderly]') + '.click()', 2500, st),
 ('child', Q('[data-stage=child]') + '.click()', 2500, st),
 ('adult_nurse', Q('[data-stage=adult]') + '.click();setTimeout(()=>' + Q('[data-outfit=nurse]') + '.click(),1500)', 12000, st),
 ('teen_fallback', Q('[data-stage=teen]') + '.click()', 9000, st),
 ('undo', Q('#undo') + '.click()', 9000, st),
 ('preg', Q('[data-outfit=\"\"]') + '.click()', 9000, None),
 ('preg_set', setpreg, 2000, st),
 ('gown_size', Q('[data-outfit=gown]') + '.click()', 10000, st),
 ('M_child', pick('Male009') + ";setTimeout(()=>{" + Q('[data-stage=child]') + ".click();window.__editor.showTab('hair')},6000)", 14000, mst),
 ('M_adult', Q('[data-stage=adult]') + ".click()", 3000, mst),
]
logs, res = run(steps, os.environ.get('OUT', '/home/claude/test/out_step4'))
print([l for l in logs if 'PAGEERROR' in l or 'STEPERR' in l] or 'no page errors')
for k, v in res.items(): print('##', k, '=>', v)
