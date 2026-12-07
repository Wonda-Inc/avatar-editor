"""Extract the Wonda platform animations from the reference RPM atlas avatars into Lab clips.

Input : customAvatars/reference/glb_feminine_atlas_textured.glb, glb_masculine_atlas_textured.glb
Output: <site>/clips/wonda/F/<Name>.json and .../M/<Name>.json, three.js AnimationClip JSON.
  - bone rotations  -> "<Bone>.quaternion" (constant tracks collapsed to one key)
  - Hips translation -> "Hips.position" (the Lab rescales it to each avatar's hip height)
  - face weights    -> "__morph__.morphTargetInfluences[<ARKit/viseme name>]", only targets the clip uses;
                       the Lab binds them to every mesh that has that blendshape.
  - other translations and all scales are dropped (constant bind values; avatars keep their own proportions).
Usage: python3 extract_wonda_clips.py <reference_dir> <site_dir>
"""
import json, struct, sys, os
import numpy as np

def load(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n])
    off = 20 + n; m = struct.unpack('<I', b[off:off + 4])[0]; bin_ = b[off + 8:off + 8 + m]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0); c = {'VEC3': 3, 'VEC4': 4, 'VEC2': 2, 'SCALAR': 1}[a['type']]
        dt = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5125: np.uint32, 5122: np.int16, 5120: np.int8}[a['componentType']]
        arr = np.frombuffer(bin_, dt, a['count'] * c, o).astype(np.float64)
        if a.get('normalized'):
            arr = arr / {5121: 255, 5123: 65535, 5120: 127, 5122: 32767}[a['componentType']]
        return arr.reshape(a['count'], c) if c > 1 else arr
    return j, acc

SKIP = {'Default_movements'}  # a platform field, not a preview animation (Elie, 4 Dec)
R = lambda a, d=4: [round(float(x), d) for x in np.ravel(a)]

def extract(src, outdir):
    j, acc = load(src); nodes = j['nodes']
    tn = j['meshes'][0]['extras']['targetNames']
    os.makedirs(outdir, exist_ok=True); index = []
    for a in j['animations']:
        if a['name'] in SKIP:
            continue
        tracks = []; dur = 0
        for c in a['channels']:
            s = a['samplers'][c['sampler']]; t = c['target']; p = t['path']
            times = acc(s['input']); v = acc(s['output']); dur = max(dur, float(times[-1]))
            interp = s.get('interpolation', 'LINEAR')
            if interp == 'CUBICSPLINE':
                raise SystemExit('cubic spline not handled')
            name = nodes[t['node']].get('name') if 'node' in t else None
            if p == 'rotation':
                if np.ptp(v, axis=0).max() < 1e-5:
                    tracks.append({'name': f'{name}.quaternion', 'type': 'quaternion', 'times': [0], 'values': R(v[0], 5)})
                else:
                    tr = {'name': f'{name}.quaternion', 'type': 'quaternion', 'times': R(times), 'values': R(v, 5)}
                    if interp == 'STEP': tr['interpolation'] = 2300
                    tracks.append(tr)
            elif p == 'translation' and name == 'Hips':
                tr = {'name': 'Hips.position', 'type': 'vector', 'times': R(times), 'values': R(v)}
                if interp == 'STEP': tr['interpolation'] = 2300
                tracks.append(tr)
            elif p == 'weights':
                V = v.reshape(len(times), len(tn))
                for k, nm in enumerate(tn):
                    col = V[:, k]
                    if col.max() < 0.005 and col.min() > -0.005:
                        continue
                    if np.ptp(col) < 1e-4:
                        tracks.append({'name': f'__morph__.morphTargetInfluences[{nm}]', 'type': 'number', 'times': [0], 'values': R(col[:1])})
                    else:
                        tracks.append({'name': f'__morph__.morphTargetInfluences[{nm}]', 'type': 'number', 'times': R(times), 'values': R(col)})
        clip = {'name': a['name'], 'duration': round(dur, 4), 'tracks': tracks, 'wonda': 1}
        f = os.path.join(outdir, a['name'] + '.json')
        json.dump(clip, open(f, 'w'), separators=(',', ':'))
        index.append((a['name'], round(dur, 2), os.path.getsize(f)))
    return index

if __name__ == '__main__':
    ref, site = sys.argv[1], sys.argv[2]
    for sex, fn in [('F', 'glb_feminine_atlas_textured.glb'), ('M', 'glb_masculine_atlas_textured.glb')]:
        for row in extract(os.path.join(ref, fn), os.path.join(site, 'clips', 'wonda', sex)):
            print(sex, *row)
