from harness import run, pick
FACE="document.querySelector('#view-face').click()"
lips=lambda v: f"document.querySelector('[data-lips=\"{v}\"]').click()"
skin=lambda v: f"document.querySelector('[data-skin=\"{v}\"]').click()"
sel=lambda i,v: f"document.querySelector('#{i}').value='{v}';document.querySelector('#{i}').dispatchEvent(new Event('change'))"
steps=[('F010', pick('Female010'), 9000, None),('F010_f', FACE, 2000, None),
 ('nude', lips('nude'), 2000, None),('rose', lips('rose'), 2000, None),('mauve', lips('mauve'), 2000, None),('brick', lips('brick'), 2000, None),
 ('dark', skin('#543021'), 2500, None),('dark_nude', lips('nude'), 2000, None),('dark_coral', lips('coral'), 2000, None),('dark_berry', lips('berry'), 2000, None),
 ('F011', pick('Female011'), 9000, "state=>0"),('F011_f', FACE, 2000, "document.querySelector('#brows').options.length"),
 ('M001', pick('Male001'), 9000, None),('M001_f', FACE, 2000, None)]
logs,res=run(steps,'/home/claude/test/out7')
print('\n'.join(l for l in logs if 'PAGEERROR' in l or 'STEPERR' in l)[:2000]); print(res)
