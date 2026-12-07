"""Build an outfit kit (kits/<id>_<sex>.json) for the Wonda Avatar Lab from three RPM master GLBs of the same outfit
at three body shapes (Thin, Medium, Large).

Kit = the outfit meshes (Wolf3D_Outfit_Top / Bottom / Footwear) and the visible-skin body (Wolf3D_Body), skinned to the
standard RPM skeleton. Base = Medium; morph targets wondaThin / wondaLarge = Thin - Medium, Large - Medium.

- Outfit meshes must have the same topology at the three sizes (checked).
- RPM trims the body under the clothes, and the trimmed body can differ by a few vertices between body shapes
  (T-shirt: 3,310 vs 3,334). Body vertices are matched to the Medium body by UV (+ position); a Medium vertex with no
  match takes the mean change of its matched neighbours.
- The body keeps the standard RPM body UVs, so the Lab gives it the avatar's own body texture (ownBodyMap: true).

Usage: python3 build_outfit_kit.py <kit id> <sex> <sources.json> <out.json>
       sources.json: {"<kit id>": {"label": ..., "sources": {"<sex>": {"thin": {"master_glb": url or path}, ...}}}}
Downloads http(s) sources to ./cache/.
"""
import sys, os, json, struct, gzip, base64, urllib.request
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbio import G

OUTFIT = ['Wolf3D_Outfit_Top', 'Wolf3D_Outfit_Bottom', 'Wolf3D_Outfit_Footwear']
BODY = 'Wolf3D_Body'


def local(src):
    if not src.startswith('http'):
        return src
    os.makedirs('cache', exist_ok=True)
    p = os.path.join('cache', src.split('/')[-2] + '.glb')
    if not os.path.exists(p):
        urllib.request.urlretrieve(src, p)
    return p


def match_body(med, other):
    """Positions of the Medium body's vertices at another size (UV + position match)."""
    key_o = np.hstack([other['uv'] * 10, other['pos']])
    d, i = cKDTree(key_o).query(np.hstack([med['uv'] * 10, med['pos']]))
    ok = np.abs(other['uv'][i] - med['uv']).max(1) < 1e-4
    delta = np.zeros_like(med['pos'])
    delta[ok] = other['pos'][i[ok]] - med['pos'][ok]
    if (~ok).any():
        t = cKDTree(med['pos'][ok])
        _, nn = t.query(med['pos'][~ok], k=6)
        delta[~ok] = delta[ok][nn].mean(1)
    return delta, int((~ok).sum())


def main():
    kid, sex, srcfile, out = sys.argv[1:5]
    spec = json.load(open(srcfile))[kid]
    S = {k: G(local(v['master_glb'])) for k, v in spec['sources'][sex].items()}
    T, M, L = S['thin'], S['medium'], S['large']
    assert T.joints() == M.joints() == L.joints(), 'skeletons differ'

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

    j = M.j
    mat_names = []; meshes = []; mesh_of = {}
    for name in OUTFIT + [BODY]:
        m = M.mesh(name)
        if m is None:
            continue
        if name == BODY:
            dt, nt = match_body(m, T.mesh(name))
            dl, nl = match_body(m, L.mesh(name))
            print(f'{name}: {len(m["pos"])} verts, unmatched thin {nt}, large {nl}')
        else:
            t, l = T.mesh(name), L.mesh(name)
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
        mat_names.append(j['materials'][m['prim']['material']]['name'])
        meshes.append({'name': name, 'primitives': [{'attributes': A, 'indices': idx, 'material': len(mat_names) - 1, 'targets': tg}],
                       'weights': [0, 0], 'extras': {'targetNames': ['wondaThin', 'wondaLarge']}})
        mesh_of[name] = len(meshes) - 1
        print(f'{name}: {len(m["pos"])} verts, thin max {np.linalg.norm(dt, axis=1).max()*1000:.1f} mm, large max {np.linalg.norm(dl, axis=1).max()*1000:.1f} mm')

    images = []; textures = []; tex_map = {}

    def tex(ti):
        if ti in tex_map: return tex_map[ti]
        im = j['images'][j['textures'][ti]['source']]; bv = j['bufferViews'][im['bufferView']]
        data = M.b[bv.get('byteOffset', 0): bv.get('byteOffset', 0) + bv['byteLength']]
        images.append({'name': im.get('name', ''), 'mimeType': im['mimeType'], 'bufferView': add_view(data)})
        textures.append({'sampler': 0, 'source': len(images) - 1}); tex_map[ti] = len(textures) - 1; return tex_map[ti]

    materials = []
    for mn in mat_names:
        src = json.loads(json.dumps(M.mat(mn)))
        pbr = src.get('pbrMetallicRoughness', {})
        for k in ('baseColorTexture', 'metallicRoughnessTexture'):
            if k in pbr: pbr[k] = {'index': tex(pbr[k]['index'])}
        for k in ('normalTexture', 'occlusionTexture', 'emissiveTexture'):
            if k in src: src[k] = dict(src[k], index=tex(src[k]['index'])); src[k].pop('texCoord', None)
        src.pop('extensions', None)
        materials.append(src)

    nodes = json.loads(json.dumps(j['nodes']))
    for n in nodes:
        if 'mesh' in n:
            nm = n.get('name')
            if nm in mesh_of: n['mesh'] = mesh_of[nm]; n['skin'] = 0
            else: n.pop('mesh'); n.pop('skin', None); n.pop('weights', None)
    sk = j['skins'][0]
    ibm = M.acc(sk['inverseBindMatrices']).astype(np.float32)
    skin = {'name': sk.get('name', 'Armature'), 'joints': sk['joints'], 'inverseBindMatrices': add_acc(ibm, 5126, 'MAT4')}
    if 'skeleton' in sk: skin['skeleton'] = sk['skeleton']
    srcs = {k: v.get('client_npc_id', v['master_glb'].split('/')[-1]) for k, v in spec['sources'][sex].items()}
    gl = {'asset': {'version': '2.0', 'generator': 'Wonda Avatar Lab outfit kit builder', 'copyright': 'Ready Player Me',
                    'extras': {'wonda_outfit': kid, 'label': spec.get('label', kid), 'sizes': srcs}},
          'scene': 0, 'scenes': j['scenes'], 'nodes': nodes, 'meshes': meshes, 'skins': [skin], 'materials': materials,
          'textures': textures, 'images': images, 'samplers': [j['samplers'][0] if j.get('samplers') else {}],
          'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    while len(buf) % 4: buf.append(0)
    gl['buffers'][0]['byteLength'] = len(buf)
    js = json.dumps(gl, separators=(',', ':')).encode()
    js += b' ' * ((4 - len(js) % 4) % 4)
    glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)
    json.dump({'gz': base64.b64encode(gzip.compress(glb, 9, mtime=0)).decode()}, open(out, 'w'), separators=(',', ':'))
    print(out, 'glb', len(glb) // 1024, 'KB, json', os.path.getsize(out) // 1024, 'KB')


if __name__ == '__main__':
    main()
