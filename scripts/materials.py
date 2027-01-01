import urllib.request,zipfile,io,pathlib,os,sys
from concurrent.futures import ThreadPoolExecutor
out=pathlib.Path('public/materials');out.mkdir(parents=True,exist_ok=True)
# The game has a complete embedded PBR fallback; never stall a Pages release on the CDN.
if os.environ.get('TOUGE_FETCH_MAPS')!='1':
 print('Built-in PBR maps enabled; external downloads optional.')
 sys.exit(0)
# CC0 ambientCG, 1K maps, shared by garage and parking scenes.
names=['Plaster001','RoofingTiles002','Asphalt001','Bark001','Rock014','Ground106','Planks001']
def download(name):
 try:
  data=urllib.request.urlopen('https://ambientcg.com/get?file='+name+'_1K-JPG.zip',timeout=12).read()
  count=0
  with zipfile.ZipFile(io.BytesIO(data)) as z:
   for f in z.namelist():
    if f.endswith(('_Color.jpg','_NormalGL.jpg')):
     (out/pathlib.Path(f).name).write_bytes(z.read(f));count+=1
  print(name, 'maps:', count)
 except Exception as e: print(name,e)
with ThreadPoolExecutor(max_workers=4) as pool:
 list(pool.map(download,names))
