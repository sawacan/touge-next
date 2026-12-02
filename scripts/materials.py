import urllib.request,zipfile,io,pathlib
out=pathlib.Path('public/materials');out.mkdir(parents=True,exist_ok=True)
for name in ['Plaster001','RoofingTiles002','Asphalt001']:
 try:
  data=urllib.request.urlopen('https://ambientcg.com/get?file='+name+'_1K-JPG.zip',timeout=60).read()
  with zipfile.ZipFile(io.BytesIO(data)) as z:
   for f in z.namelist():
    if f.endswith(('_Color.jpg','_NormalGL.jpg')):
     (out/pathlib.Path(f).name).write_bytes(z.read(f))
 except Exception as e: print(name,e)
