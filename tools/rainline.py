"""LE-021 · data-only asset compiler, Godot runtime and browser payload. Python 3.10+."""
import hashlib, base64, json, math, sys, re, zlib
from pathlib import Path
from math import sin,cos,radians,tau
base=dict(red="ff474b",ice="4defff",gold="ffcf55",acid="b9f266")
ROOT=Path(__file__).resolve().parents[1]/"rainline"
def check(test,detail):
    if not test: raise ValueError(detail)
def encode(obj): return json.dumps(obj,separators=(',',':'),allow_nan=False).encode()
def unique(pairs):
    d=dict(pairs)
    check(len(d)==len(pairs),'duplicate key')
    return d
def load(name):
    return json.loads((ROOT/name).read_bytes(),object_pairs_hook=unique)
def vec(v,n=3):
    check(type(v)==list and len(v)==n and all(type(x)==int and abs(x)<=20000 for x in v),v)
    return v
def sub(a,b):return [x-y for x,y in zip(a,b)]
def cross(a,b):return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
def dot(a,b):return sum(x*y for x,y in zip(a,b))
def unit(v):
    l=math.sqrt(dot(v,v))
    check(l>0,'zero-length direction')
    return [x/l for x in v]
def mesh(p):
    shape,mat,*args=p
    if shape=='box':
        xyz,size,ang=map(vec,args)
        check(min(size)>0,p)
        def turn(x,y,z):
            for i,j,t in [(1,2,ang[0]),(2,0,ang[1]),(0,1,ang[2])]:
                c,s=cos(radians(t)),sin(radians(t))
                a=[x,y,z]
                a[i],a[j]=c*a[i]-s*a[j],s*a[i]+c*a[j]
                x,y,z=a
            return [x+xyz[0],y+xyz[1],z+xyz[2]]
        rings=[[turn(i*size[0]/2,y*size[1]/2,j*size[2]/2) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))] for y in (-1,1)]
    elif shape=='loft':
        n,*levels=args
        check(type(n)==int and 3<=n<=24 and 2<=len(levels)<=16,p)
        rings=[]
        for x,y,z,rx,rz,a in map(lambda row:vec(row,6),levels):
            check(min(rx,rz)>0 and (not rings or y>rings[-1][0][1]),p)
            rings.append([[x+rx*cos(tau*i/n+radians(a)),y,z+rz*sin(tau*i/n+radians(a))] for i in range(n)])
    elif shape=='beam':
        start,end,r,n=args
        check(type(n)==int and 3<=n<=16 and type(r)==int and 1<=r<=5000,p)
        v=unit(sub(vec(end),vec(start)))
        u=unit(cross(v,[0,0,1] if abs(v[2])<.9 else [1,0,0]))
        w=cross(u,v)
        rings=[[[a+r*(b*cos(tau*i/n)+c*sin(tau*i/n)) for a,b,c in zip(pt,u,w)] for i in range(n)] for pt in (start,end)]
    elif shape=='tri':
        yield list(map(vec,args))
        return
    else:raise ValueError(shape)
    for i in range(2,len(rings[0])):
        yield rings[0][0],rings[0][i-1],rings[0][i]
        yield rings[-1][0],rings[-1][i],rings[-1][i-1]
    for a,b in zip(rings,rings[1:]):
        for i in range(len(a)):
            yield a[i-1],b[i-1],a[i]
            yield a[i],b[i-1],b[i]
def bake(data):
    limits=load('limits.json')
    check(set(data)=={'palette','assets'},'top keys')
    pal,assets=data['palette'],data['assets']
    check(set(assets)==set(limits) and 0<len(pal)<=48,'asset list or palette size')
    for k,v in pal.items():
        check(re.fullmatch('[a-z][a-z0-9_]{0,19}',k) and re.fullmatch('[0-9a-fA-F]{6}',v),k)
    for k in ('red','ice','gold','acid'):check(pal.get(k)==base[k],k+' signal colour')
    out={}
    stats={}
    for name,(bounds,cap) in limits.items():
        parts=assets[name]
        check(type(parts)==list and 0<len(parts)<=cap,name)
        tris=[]
        for i,p in enumerate(parts):
            try:
                check(p[1] in pal,'unknown material')
                for tri in mesh(p):
                    a,b,c=pts=[[round(x) for x in pt] for pt in tri]
                    check(any(cross(sub(b,a),sub(c,a))),'degenerate triangle')
                    for pt in pts:
                        check(all(bounds[j]<=pt[j]<=bounds[j+3] for j in range(3)),f'outside bounds {pt}')
                    if name in ('hut','exit'):
                        half,height=(900,2300) if name=='hut' else (1300,3000)
                        check(max(t[0] for t in pts)<=-half or min(t[0] for t in pts)>=half or min(t[1] for t in pts)>=height,'crosses walk lane')
                    tris.append([p[1],*pts])
                    check(len(tris)<=cap,'triangle budget exceeded')
            except Exception as ex:
                raise ValueError(f'{name} part {i} {p}: {ex}') from ex
        signal={'relay':'ice','exit':'acid','cache':'gold','runner':'red','sentry':'red','heavy':'red'}.get(name)
        if signal:check(any(t[0]==signal for t in tris),name+' needs '+signal)
        out[name]=tris
        stats[name]=len(tris)
    return dict(palette=pal,meshes=out),stats

# Ship one compressed mesh library to Pages, the CLI and offline clients.
# Check decoded bytes because DEFLATE encoders differ across Python builds.
if __name__ == '__main__':
    pack,stats=bake(load('art.json'))
    data=encode(pack)
    foundry=(ROOT/'foundry.bin').read_bytes()
    decoded=zlib.decompress(foundry)
    check(hashlib.sha256(decoded).hexdigest()=="f90da8dbb8c718d99f6292de98208bb532400ebf7ef4a8a819d5e388ef4b9c7a",'unexpected Foundry data')
    gear=dict(foundry=base64.b64encode(foundry).decode(),foundrySize=len(decoded))
    target=ROOT.parent/'src/rainline-data.js'
    prefix='// Generated by tools/rainline.py · Apache-2.0\nconst RainlineData='
    suffix=';\nif(typeof module!=="undefined")module.exports=RainlineData;\n'
    files={p.name:p.read_text() for p in sorted(ROOT.glob('*.gd'))}
    if '--check' in sys.argv:
        source=target.read_text()
        check(source.startswith(prefix) and source.endswith(suffix),'unexpected bundle wrapper')
        obj=json.loads(source[len(prefix):-len(suffix)])
        check(all(obj[k]==v for k,v in gear.items()),"stale Foundry payload")
        check(obj['files']==files and obj['size']==len(data),'stale runtime')
        check(zlib.decompress(base64.b64decode(obj['meshes']))==data,'stale artwork')
    else:
        obj=dict(**gear,files=files,size=len(data),meshes=base64.b64encode(zlib.compress(data,9)).decode())
        target.write_text(prefix+encode(obj).decode()+suffix)
    print('Rainline',len(stats),'assets',sum(stats.values()),'triangles')
