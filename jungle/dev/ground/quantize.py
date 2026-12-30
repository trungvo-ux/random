"""GLB -> KHR_mesh_quantization: int16 positions (node transform restores them), int8 normals, int16 uv in 1/4096 (JS divides), 8-bit sqrt tint. Vertices merged."""
import json,struct,sys,numpy as np
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def run(path):
    b=open(path,'rb').read(); jl=struct.unpack('<I',b[12:16])[0]; J=json.loads(b[20:20+jl]); B=b[28+jl:]
    def get(i): a=J['accessors'][i]; v=J['bufferViews'][a['bufferView']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); n=NC[a['type']]; d=np.frombuffer(B,CT[a['componentType']],a['count']*n,o).reshape(-1,n); return d/65535. if a['componentType']==5123 and a.get('normalized') else d/255. if a['componentType']==5121 and a.get('normalized') else d
    out=bytearray(); bvs=[];acc=[]
    def put(d,ctype,typ,norm=False,target=34962,mm=None):
        while len(out)%4: out.append(0)
        o=len(out); out.extend(d.tobytes()); bv={'buffer':0,'byteOffset':o,'byteLength':d.nbytes,'target':target}
        if target==34962: bv['byteStride']=d.shape[1]*d.itemsize
        bvs.append(bv); a={'bufferView':len(bvs)-1,'componentType':ctype,'count':len(d),'type':typ}; 
        if norm: a['normalized']=True
        if mm: a['min'],a['max']=mm
        acc.append(a); return len(acc)-1
    for nd in J['nodes']:
        if 'mesh' not in nd: continue
        m=J['meshes'][nd['mesh']]
        for p in m['primitives']:
            A=p['attributes']; P=get(A['POSITION']).astype(float); lo,hi=P.min(0),P.max(0); c=(lo+hi)/2; s=float((hi-lo).max()/2) or 1; q=np.zeros((len(P),4),np.int16); q[:,:3]=np.round((P-c)/s*32767); n=np.zeros((len(P),4),np.int8); n[:,:3]=np.round(get(A['NORMAL'])*127); cols=[q.view(np.uint8).reshape(len(P),-1),n.view(np.uint8).reshape(len(P),-1)]
            if 'TEXCOORD_0' in A: uv=np.round(np.clip(get(A['TEXCOORD_0'])*4096,-32767,32767)).astype(np.int16); cols.append(uv.view(np.uint8).reshape(len(P),-1))
            if 'COLOR_0' in A: k=get(A['COLOR_0']); k=np.hstack([k,np.ones((len(k),1))]) if k.shape[1]==3 else k; k=np.round(np.concatenate([np.sqrt(k[:,:3]),k[:,3:]],1)*255).astype(np.uint8); cols.append(k)
            rows=np.ascontiguousarray(np.hstack(cols)); _,ix,inv=np.unique(rows,axis=0,return_index=True,return_inverse=True); ordr=np.argsort(ix); rank=np.empty_like(ordr); rank[ordr]=np.arange(len(ordr)); keep=ix[ordr]; I=rank[inv.ravel()[get(p['indices']).ravel().astype(int)]]
            T=I.reshape(-1,3); T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]; I=T.reshape(-1,1); q,n=q[keep],n[keep]; NA={'POSITION':put(q,5122,'VEC3',True,mm=([int(x) for x in q[:,:3].min(0)],[int(x) for x in q[:,:3].max(0)])),'NORMAL':put(n,5120,'VEC3',True)}
            if 'TEXCOORD_0' in A: NA['TEXCOORD_0']=put(uv[keep],5122,'VEC2')
            if 'COLOR_0' in A: NA['COLOR_0']=put(k[keep],5121,'VEC4',True)
            p['attributes']=NA; p['indices']=put(I.astype(np.uint16 if len(keep)<65535 else np.uint32),5123 if len(keep)<65535 else 5125,'SCALAR',target=34963); nd['translation']=[float(x) for x in c]; nd['scale']=[s]*3
    while len(out)%4: out.append(0)
    J.update(bufferViews=bvs,accessors=acc,buffers=[{'byteLength':len(out)}],extensionsUsed=['KHR_mesh_quantization'],extensionsRequired=['KHR_mesh_quantization']); [J.pop(k,None) for k in('materials','images','textures','samplers')]
    j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(path,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(out))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(out),b'BIN\0')+bytes(out)); print(path,len(b)//1024,'->',(28+len(j)+len(out))//1024,'KB')
for p in sys.argv[1:]: run(p)
