import struct, json, numpy as np, io
from PIL import Image
class G:
    def __init__(s,p):
        d=open(p,'rb').read(); l=struct.unpack('<I',d[12:16])[0]; s.j=json.loads(d[20:20+l])
        off=20+l; bl=struct.unpack('<I',d[off:off+4])[0]; s.b=d[off+8:off+8+bl]
    def acc(s,i):
        j=s.j;a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]
        n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        dt={5126:np.float32,5123:np.uint16,5125:np.uint32,5121:np.uint8}[a['componentType']]
        st=v.get('byteStride'); o=v.get('byteOffset',0)+a.get('byteOffset',0); isz=np.dtype(dt).itemsize
        if st and st!=n*isz:
            raw=np.frombuffer(s.b,dtype=np.uint8,count=st*a['count'],offset=o).reshape(a['count'],st)[:,:n*isz]
            return np.frombuffer(raw.tobytes(),dtype=dt).reshape(a['count'],n).copy()
        return np.frombuffer(s.b,dtype=dt,count=a['count']*n,offset=o).reshape(a['count'],n).copy()
    def mesh(s,name):
        for nd in s.j['nodes']:
            if nd.get('name')==name and 'mesh' in nd:
                p=s.j['meshes'][nd['mesh']]['primitives'][0]; A=p['attributes']
                r=dict(pos=s.acc(A['POSITION']),nrm=s.acc(A['NORMAL']),uv=s.acc(A['TEXCOORD_0']),j=s.acc(A['JOINTS_0']),w=s.acc(A['WEIGHTS_0']),idx=s.acc(p['indices']).ravel(),prim=p)
                if 'TANGENT' in A: r['tan']=s.acc(A['TANGENT'])
                return r
    def joints(s): sk=s.j['skins'][0]; return [s.j['nodes'][i]['name'] for i in sk['joints']]
    def image(s,ti):
        im=s.j['images'][s.j['textures'][ti]['source']]; v=s.j['bufferViews'][im['bufferView']]
        return Image.open(io.BytesIO(s.b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]))
    def mat(s,name):
        for m in s.j['materials']:
            if m['name']==name: return m
