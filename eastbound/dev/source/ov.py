import pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.compute as pc, pyarrow.parquet as pq, os, sys, time
os.environ.setdefault('AWS_CA_BUNDLE',os.path.expanduser('~/.ccr/ca-bundle.crt'))
fs.initialize_s3(fs.S3LogLevel.Error); 
import pyarrow as pa
s=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'),tls_ca_file_path=None) 
B=(-122.430,37.755,-122.265,37.845)
for th,ty,cols in (('transportation','segment',['id','geometry','names','class','subtype','subclass_rules','road_flags','level_rules','routes']),('buildings','building',['id','geometry','height','num_floors','names','class','roof_shape','facade_color']),('buildings','building_part',None),('base','water',['id','geometry','subtype','names'])):
    t=time.time(); d=ds.dataset(f'overturemaps-us-west-2/release/2026-12-16.0/theme={th}/type={ty}/',filesystem=s,format='parquet'); f=(pc.field('bbox','xmin')<B[2])&(pc.field('bbox','xmax')>B[0])&(pc.field('bbox','ymin')<B[3])&(pc.field('bbox','ymax')>B[1])
    c=[x for x in (cols or d.schema.names) if x in d.schema.names]; r=d.to_table(columns=c,filter=f); pq.write_table(r,f'ov-{ty}.parquet'); print(ty,r.num_rows,time.time()-t,flush=True)
