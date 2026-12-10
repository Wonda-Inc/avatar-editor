"""Build an outfit kit (kits/<id>_<sex>.json) for the Wonda Avatar Lab from RPM master GLBs at three body shapes
(Thin, Medium, Large = RPM body shape 0, 1, 2).

Kit = the outfit meshes (Wolf3D_Outfit_Top / Bottom / Footwear) and the visible-skin body (Wolf3D_Body), skinned to the
standard RPM skeleton. Base = Medium; morph targets wondaThin / wondaLarge = Thin - Medium, Large - Medium.

Each size in sources.json is either
  {"master_glb": url}                                   every part from one RPM avatar, or
  {"top": <part source>, "rest": {"master_glb": url}}   the top from one source, trousers + shoes + body from another
                                                        avatar of the same body shape (8 Dec 2026: the body mesh is the
                                                        same at a given body shape whatever the clothes, checked).
A part source is {"master_glb": url} or, for a missing size of the top,
  {"guess": {"from": ["thin", "large"], "ref": "tshirt"}}
which predicts the top at this size from the kit's own real top at each listed size, moved by the reference kit's
change between those sizes (its top + trousers + body, nearest points, smoothed: sizeguess.py), then averages the
predictions. Validated on real sizes: averaging both neighbours ≈ 5-6 mm mean error (hoodie, T-shirt), one
neighbour 8-17 mm, body-only reference worse.

- Outfit meshes must have the same topology at the three sizes (checked).
- The body can differ by a few vertices between body shapes (3,310 vs 3,334): matched to the Medium body by UV.
- The body keeps the standard RPM body UVs: the Lab gives it the avatar's own body texture (ownBodyMap: true).
- Textures: each part's texture comes from that part's Medium source (a guessed top: its first neighbour's).

Usage: python3 build_outfit_kit.py <kit id> <female|male> <sources.json> <out.json>
Downloads http(s) sources to ./cache/. Needs numpy, scipy.
"""
import sys, os, json, struct, gzip, base64, urllib.request
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbio import G
from sizeguess import displacement

TOP = 'Wolf3D_Outfit_Top'
REST = ['Wolf3D_Outfit_Bottom', 'Wolf3D_Outfit_Footwear']
BODY = 'Wolf3D_Body'
_glbs = {}


def local(src):
    if not src.startswith('http'):
        return src
    os.makedirs('cache', exist_ok=True)
    p = os.path.join('cache', src.split('/')[-2] + '.glb')
    if not os.path.exists(p):
        urllib.request.urlretrieve(src, p)
    return p


def glb(spec):
    url = spec['master_glb']
    if url not in _glbs:
        _glbs[url] = G(local(url))
    return _glbs[url]


def match_body(med, other):
    """Change from the Medium body's vertices to another body shape (UV + position match)."""
    key_o = np.hstack([other['uv'] * 10, other['pos']])
    d, i = cKDTree(key_o).query(np.hstack([med['uv'] * 10, med['pos']]))
    ok = np.abs(other['uv'][i] - med['uv']).max(1) < 1e-4
    delta = np.zeros_like(med['pos'])
    delta[ok] = other['pos'][i[ok]] - med['pos'][ok]
    if (~ok).any():
        _, nn = cKDTree(med['pos'][ok]).query(med['pos'][~ok], k=6)
        delta[~ok] = delta[ok][nn].mean(1)
    return delta, int((~ok).sum())


def part(g, name):
    m = g.mesh(name)
    if m is not None:
        m = dict(m, src=g, mat=g.j['materials'][m['prim']['material']]['name'])
    return m


def ref_change(refspec, sex, a, b):
    """Reference kit's change from size a to size b: points (top + bottom + body at a) and their displacement."""
    A, B = glb(refspec['sources'][sex][a]), glb(refspec['sources'][sex][b])
    P, D = [], []
    for n in [TOP, 'Wolf3D_Outfit_Bottom']:
        P.append(A.mesh(n)['pos']); D.append(B.mesh(n)['pos'] - A.mesh(n)['pos'])
    ba = A.mesh(BODY); db, _ = match_body(ba, B.mesh(BODY))
    P.append(ba['pos']); D.append(db)
    return np.vstack(P), np.vstack(D)


def resolve(allspec, kid, sex):
    """{size: {mesh name: part dict}} for thin / medium / large, real or guessed."""
    sizes = allspec[kid]['sources'][sex]
    out = {}
    for s, spec in sizes.items():
        if 'master_glb' in spec:
            g = glb(spec)
            out[s] = {n: part(g, n) for n in [TOP] + REST + [BODY]}
        else:
            rest = glb(spec['rest'])
            out[s] = {n: part(rest, n) for n in REST + [BODY]}
            if 'master_glb' in spec['top']:
                out[s][TOP] = part(glb(spec['top']), TOP)
    for s, spec in sizes.items():  # guesses last: they need the real tops of their neighbours
        if 'master_glb' in spec or 'master_glb' in spec['top']:
            continue
        gs = spec['top']['guess']
        refspec = allspec[gs['ref']]
        preds = []
        for n in gs['from']:
            src = out[n][TOP]
            rp, rd = ref_change(refspec, sex, n, s)
            preds.append(src['pos'] + displacement(src['pos'], src['idx'], rp, rd))
        out[s][TOP] = dict(out[gs['from'][0]][TOP], pos=np.mean(preds, 0), guessed=True)
        print(f'{s}: top guessed from {gs["from"]} (reference: {gs["ref"]})')
    return out


def main():
    kid, sex, srcfile, out = sys.argv[1:5]
    allspec = json.load(open(srcfile))
    spec = allspec[kid]
    R = resolve(allspec, kid, sex)
    T, M, L = R['thin'], R['medium'], R['large']
    base = M[BODY]['src']  # nodes + skeleton
    for x in (T, M, L):
        for p in x.values():
            assert p['src'].joints() == base.joints(), 'skeletons differ'

    buf = bytearray(); views = []; accs = []

    def add_view(data, target=None):
        while len(buf) % 4: buf.append(0)
        v = {'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(data)}
        if target: v['target'] = target
        buf.extend(data); views.append(v); return len(views) - 1

    def add_acc(arr, ctype, typ, target=None, minmax=False):
        arr = np.ascontiguousarray(arr)
        a = {'bufferView': add_view(arr.tobytes(), target), 'componentType': ctype, 'count': int(arr.shape[0]), 'type': typ}
        if minmax: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        accs.append(a); return len(accs) - 1

    mats = []; meshes = []; mesh_of = {}
    for name in [TOP] + REST + [BODY]:
        m = M[name]
        if m is None:
            continue
        if name == BODY:
            dt, nt = match_body(m, T[name]); dl, nl = match_body(m, L[name])
            print(f'{name}: {len(m["pos"])} verts, unmatched thin {nt}, large {nl}')
        else:
            t, l = T[name], L[name]
            for x in (t, l):
                assert len(x['pos']) == len(m['pos']) and np.array_equal(x['idx'], m['idx']) and np.allclose(x['uv'], m['uv'], atol=1e-5), name + ': topology differs between sizes'
            dt, dl = t['pos'] - m['pos'], l['pos'] - m['pos']
        A = {'POSITION': add_acc(m['pos'].astype(np.float32), 5126, 'VEC3', 34962, True),
             'NORMAL': add_acc(m['nrm'].astype(np.float32), 5126, 'VEC3', 34962),
             'TEXCOORD_0': add_acc(m['uv'].astype(np.float32), 5126, 'VEC2', 34962),
             'JOINTS_0': add_acc(m['j'].astype(np.uint16), 5123, 'VEC4', 34962),
             'WEIGHTS_0': add_acc(m['w'].astype(np.float32), 5126, 'VEC4', 34962)}
        tg = [{'POSITION': add_acc(d.astype(np.float32), 5126, 'VEC3', 34962, True)} for d in (dt, dl)]
        idx = add_acc(m['idx'].astype(np.uint32), 5125, 'SCALAR', 34963)
        mats.append((m['src'], m['mat']))
        meshes.append({'name': name, 'primitives': [{'attributes': A, 'indices': idx, 'material': len(mats) - 1, 'targets': tg}],
                       'weights': [0, 0], 'extras': {'targetNames': ['wondaThin', 'wondaLarge']}})
        mesh_of[name] = len(meshes) - 1
        print(f'{name}: {len(m["pos"])} verts, thin max {np.linalg.norm(dt, axis=1).max()*1000:.1f} mm, large max {np.linalg.norm(dl, axis=1).max()*1000:.1f} mm')

    images = []; textures = []; tex_map = {}

    def tex(g, ti):
        key = (id(g), ti)
        if key in tex_map: return tex_map[key]
        im = g.j['images'][g.j['textures'][ti]['source']]; bv = g.j['bufferViews'][im['bufferView']]
        data = g.b[bv.get('byteOffset', 0): bv.get('byteOffset', 0) + bv['byteLength']]
        images.append({'name': im.get('name', ''), 'mimeType': im['mimeType'], 'bufferView': add_view(data)})
        textures.append({'sampler': 0, 'source': len(images) - 1}); tex_map[key] = len(textures) - 1; return tex_map[key]

    materials = []
    for g, mn in mats:
        src = json.loads(json.dumps(g.mat(mn)))
        pbr = src.get('pbrMetallicRoughness', {})
        for k in ('baseColorTexture', 'metallicRoughnessTexture'):
            if k in pbr: pbr[k] = {'index': tex(g, pbr[k]['index'])}
        for k in ('normalTexture', 'occlusionTexture', 'emissiveTexture'):
            if k in src: src[k] = dict(src[k], index=tex(g, src[k]['index'])); src[k].pop('texCoord', None)
        src.pop('extensions', None)
        materials.append(src)

    j = base.j
    nodes = json.loads(json.dumps(j['nodes']))
    have = set(mesh_of)
    for n in nodes:
        if 'mesh' in n:
            nm = n.get('name')
            if nm in mesh_of: n['mesh'] = mesh_of[nm]; n['skin'] = 0; have.discard(nm)
            else: n.pop('mesh'); n.pop('skin', None); n.pop('weights', None)
    assert not have, f'no node for {have}'
    sk = j['skins'][0]
    ibm = base.acc(sk['inverseBindMatrices']).astype(np.float32)
    skin = {'name': sk.get('name', 'Armature'), 'joints': sk['joints'], 'inverseBindMatrices': add_acc(ibm, 5126, 'MAT4')}
    if 'skeleton' in sk: skin['skeleton'] = sk['skeleton']

    def describe(s):
        v = spec['sources'][sex][s]
        if 'master_glb' in v: return v.get('client_npc_id', v['master_glb'].split('/')[-1])
        t = v['top']
        return {'top': t.get('client_npc_id', 'guessed from ' + '+'.join(t['guess']['from'])) if 'guess' in t else t.get('client_npc_id', ''),
                'rest': v['rest'].get('client_npc_id', '')}
    gl = {'asset': {'version': '2.0', 'generator': 'Wonda Avatar Lab outfit kit builder', 'copyright': 'Ready Player Me',
                    'extras': {'wonda_outfit': kid, 'label': spec.get('label', kid), 'sizes': {s: describe(s) for s in ('thin', 'medium', 'large')}}},
          'scene': 0, 'scenes': j['scenes'], 'nodes': nodes, 'meshes': meshes, 'skins': [skin], 'materials': materials,
          'textures': textures, 'images': images, 'samplers': [j['samplers'][0] if j.get('samplers') else {}],
          'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    while len(buf) % 4: buf.append(0)
    gl['buffers'][0]['byteLength'] = len(buf)
    js = json.dumps(gl, separators=(',', ':')).encode()
    js += b' ' * ((4 - len(js) % 4) % 4)
    glbb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)
    json.dump({'gz': base64.b64encode(gzip.compress(glbb, 9, mtime=0)).decode()}, open(out, 'w'), separators=(',', ':'))
    print(out, 'glb', len(glbb) // 1024, 'KB, json', os.path.getsize(out) // 1024, 'KB')


if __name__ == '__main__':
    main()
