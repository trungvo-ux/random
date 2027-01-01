import os; os.environ['CURL_CA_BUNDLE']=os.path.expanduser('~/.ccr/ca-bundle.crt'); os.environ['GDAL_DISABLE_READDIR_ON_OPEN']='EMPTY_DIR'
import rasterio, numpy as np
from rasterio.windows import from_bounds
from PIL import Image
u='https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/10/S/EG/2026/5/S2A_10SEG_20260515_0_L2A/TCI.tif'
with rasterio.open(u) as d:
    print(d.bounds,d.crs); b=(538000,4168000,576000,4196000); w=from_bounds(*b,d.transform); a=d.read(window=w,boundless=True); print(a.shape); Image.fromarray(a.transpose(1,2,0)).save('sat.png')
