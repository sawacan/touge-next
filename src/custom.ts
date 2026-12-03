import {cars,fitCar} from './cars';
import * as pc from 'playcanvas';
export type Sticker={image:string,side:string,x:number,y:number,w:number,h:number,angle:number};
export type Custom={color:string,stickers:Sticker[],wheel?:string,wheelFront?:number,wheelRear?:number};
export function readCustom(name:string):Custom{try{const v=JSON.parse(localStorage.getItem('next-custom-'+name)||'null');if(v&&Array.isArray(v.stickers))return v;}catch{}return {color:'',stickers:[]};}
const originals=new WeakMap<pc.MeshInstance,pc.Material>();
const generations=new WeakMap<pc.Entity,number>();
const zipImages=new Map<string,string>();let zipLoad:Promise<void>|undefined;
async function stickerUrl(url:string){const name=url.split('/').pop()!;if(!zipLoad)zipLoad=(async()=>{const res=await fetch('https://raw.githubusercontent.com/sawacan/touge-next/main/mister_cb_livery.zip');if(!res.ok)throw Error('ZIP '+res.status);const bytes=await res.arrayBuffer(),v=new DataView(bytes);let end=bytes.byteLength-22;while(end>=0&&v.getUint32(end,true)!==0x06054b50)end--;if(end<0)throw Error('ZIP directory');let p=v.getUint32(end+16,true);const count=v.getUint16(end+10,true);for(let i=0;i<count;i++){const method=v.getUint16(p+10,true),size=v.getUint32(p+20,true),n=v.getUint16(p+28,true),extra=v.getUint16(p+30,true),comment=v.getUint16(p+32,true),off=v.getUint32(p+42,true);const filename=new TextDecoder().decode(new Uint8Array(bytes,p+46,n)).split('/').pop()!;p+=46+n+extra+comment;if(!filename.endsWith('.png'))continue;const start=off+30+v.getUint16(off+26,true)+v.getUint16(off+28,true);let blob=new Blob([bytes.slice(start,start+size)]);if(method===8)blob=await new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();else if(method!==0)continue;zipImages.set(filename,URL.createObjectURL(new Blob([blob],{type:'image/png'})));}})();try{await zipLoad;}catch(e){console.warn(e);zipLoad=undefined;}return zipImages.get(name)||url;}
const images=new Map<string,Promise<HTMLImageElement>>();
function image(url:string){let p=images.get(url);if(!p){p=new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>{images.delete(url);reject(new Error('Sticker image unavailable: '+url));};void stickerUrl(url).then(src=>{i.src=src;},reject);});images.set(url,p);}return p;}
function paint(mi:pc.MeshInstance){const m=originals.get(mi)||mi.material;return m instanceof pc.StandardMaterial&&/paint|car.?body|body.?color|bodywork/i.test(m.name+' '+mi.node.name)&&!/glass|window|trim|rubber|light|lamp|lens|wheel|rim|tire|interior|chrome|carbon/i.test(m.name+' '+mi.node.name);}
export function decalBounds(vehicle:pc.Entity,car:pc.Entity){const all=(vehicle.findComponents('render') as pc.RenderComponent[]).flatMap(r=>r.meshInstances);const selected=all.filter(paint);const surfaces=selected.length?selected:all.filter(mi=>mi.material instanceof pc.StandardMaterial&&!/glass|window|wheel|rim|tire|tyre|lamp|light|interior|brake/i.test(mi.material.name+' '+mi.node.name));const inv=car.getWorldTransform().clone().invert();const min=new pc.Vec3(Infinity,Infinity,Infinity),max=new pc.Vec3(-Infinity,-Infinity,-Infinity);for(const mi of surfaces){const mesh=mi.mesh;if(!mesh)continue;const p:number[]=[];mesh.getPositions(p);const tr=new pc.Mat4().mul2(inv,mi.node.getWorldTransform());for(let j=0;j<p.length;j+=3){const v=tr.transformPoint(new pc.Vec3(p[j],p[j+1],p[j+2]));min.x=Math.min(min.x,v.x);min.y=Math.min(min.y,v.y);min.z=Math.min(min.z,v.z);max.x=Math.max(max.x,v.x);max.y=Math.max(max.y,v.y);max.z=Math.max(max.z,v.z);}}if(!Number.isFinite(min.x))return {center:new pc.Vec3(0,.65,0),half:new pc.Vec3(.9,.65,2.2)};return {center:min.clone().add(max).mulScalar(.5),half:max.clone().sub(min).mulScalar(.5)};}
const wheelState=new WeakMap<pc.Entity,{key:string,hidden:pc.MeshInstance[],nodes:pc.Entity[],moves:{node:pc.Entity,pos:pc.Vec3}[]}>();
const wheelAssets=new Map<string,Promise<pc.Asset>>();
const donors=new Map<string,pc.Entity>();
function rim(mi:pc.MeshInstance,name:string){const label=mi.node.name+' '+(mi.material?.name||'');if(/tire|tyre|rubber|brake|disc|caliper|calliper|lamp|light|body|glass/i.test(label))return false;if(name==='RB33')return /^Object_(54|55|56|57)$/.test(mi.node.name)||/rim|alloy/i.test(label);if(name==='SR15')return /3DWheel3A|rim/i.test(label);if(name==='RB34')return /TNR_Rim87A|rim/i.test(label);return /rim|alloy|wheel.?metal|wheel.?chrome/i.test(label);}
async function wheels(app:pc.Application,vehicle:pc.Entity,car:pc.Entity,name:string,data:Custom){
 const choice=data.wheel||'stock',front=Math.max(-5,Math.min(0,Number(data.wheelFront)||0)),rear=Math.max(-5,Math.min(0,Number(data.wheelRear)||0)),key=[choice,front,rear].join(':');
 const previous=wheelState.get(vehicle);if(previous?.key===key)return;
 if(previous){for(const m of previous.hidden)m.visible=true;for(const n of previous.nodes)n.destroy();for(const m of previous.moves)m.node.setLocalPosition(m.pos);}
 const state={key,hidden:[] as pc.MeshInstance[],nodes:[] as pc.Entity[],moves:[] as {node:pc.Entity,pos:pc.Vec3}[]};wheelState.set(vehicle,state);
 const all=(vehicle.findComponents('render') as pc.RenderComponent[]).flatMap(r=>r.meshInstances);
 const inv=car.getWorldTransform().clone().invert();
 const group=(items:pc.MeshInstance[],tr:pc.Mat4)=>{const g:pc.MeshInstance[][]=[[],[],[],[]];for(const m of items){const p=tr.transformPoint(m.aabb.center);if(Math.abs(p.x)<.3||Math.abs(p.z)<.5||p.y>1)continue;g[(p.x>0?1:0)+(p.z>0?2:0)].push(m);}return g;};
 const tg=group(all.filter(m=>rim(m,name)),inv);
 if(tg.some(g=>!g.length))return;
 const tires=group(all.filter(m=>/tire|tyre/i.test(m.node.name+' '+(m.material?.name||''))),inv);
 const box=(items:pc.MeshInstance[])=>{const b=items[0].aabb.clone();for(const m of items.slice(1))b.add(m.aabb);return b;};
 if(choice!=='stock'&&choice!==name&&cars[choice]){
 let pending=wheelAssets.get(choice);if(!pending){pending=new Promise<pc.Asset>((resolve,reject)=>app.assets.loadFromUrl(cars[choice].url,'container',(e,a)=>e||!a?reject(e):resolve(a)));wheelAssets.set(choice,pending);}
 let asset:pc.Asset;try{asset=await pending;}catch(e){wheelAssets.delete(choice);console.warn(e);return;}if(wheelState.get(vehicle)!==state||!vehicle.parent)return;
 let donorRoot=donors.get(choice);if(!donorRoot){donorRoot=new pc.Entity('Wheel source');app.root.addChild(donorRoot);const donor=(asset.resource as {instantiateRenderEntity():pc.Entity}).instantiateRenderEntity();fitCar(donor,donorRoot,choice);donors.set(choice,donorRoot);}
 const sg=group((donorRoot.findComponents('render') as pc.RenderComponent[]).flatMap(r=>r.meshInstances).filter(m=>rim(m,choice)),donorRoot.getWorldTransform().clone().invert());
 if(sg.some(g=>!g.length)){donorRoot.enabled=false;return;}
 try{for(let i=0;i<4;i++){const tb=box(tg[i]),sb=box(sg[i]);const ratio=Math.min(tb.halfExtents.y/Math.max(.001,sb.halfExtents.y),tb.halfExtents.z/Math.max(.001,sb.halfExtents.z),tb.halfExtents.x/Math.max(.001,sb.halfExtents.x));if(!Number.isFinite(ratio)||ratio<=0)throw Error('Invalid rim size');
 for(const m of sg[i]){if(!m.mesh||!m.material)throw Error('Missing rim mesh or material');const node=new pc.Entity('Replacement rim');car.addChild(node);state.nodes.push(node);const world=m.node.getWorldTransform();const pos=world.getTranslation().sub(sb.center).mulScalar(ratio).add(tb.center);node.setLocalPosition(inv.transformPoint(pos));node.setRotation(m.node.getRotation());const ws=world.getScale().mulScalar(ratio),ps=car.getWorldTransform().getScale();node.setLocalScale(ws.x/ps.x,ws.y/ps.y,ws.z/ps.z);node.addComponent('render',{meshInstances:[new pc.MeshInstance(m.mesh,m.material,node)]});}}
 for(const g of tg)for(const m of g){m.visible=false;state.hidden.push(m);}
 }catch(e){for(const n of state.nodes)n.destroy();state.nodes=[];console.warn(e);return;}finally{donorRoot.enabled=false;}
 }
 // Only move isolated wheel/tire nodes; otherwise preserve stock geometry.
 for(let i=0;i<4;i++){const amount=(i>=2?rear:front)/1000;if(!amount||!tires[i].length)continue;const items=[...tg[i],...tires[i]];const nodes=[...new Set(items.map(m=>m.node))];if(nodes.some(n=>!(n instanceof pc.Entity)||n.children.length||all.some(m=>m.node===n&&!items.includes(m))))continue;
 const delta=new pc.Vec3((i%2?1:-1)*amount,0,0);for(const n of nodes){if(!(n instanceof pc.Entity)||!n.parent)continue;state.moves.push({node:n,pos:n.getLocalPosition().clone()});const world=car.getWorldTransform().transformVector(delta);n.setLocalPosition(n.getLocalPosition().clone().add(n.parent.getWorldTransform().clone().invert().transformVector(world)));}
 for(const n of state.nodes){const p=n.getLocalPosition();if((p.x>0?1:0)+(p.z>0?2:0)===i)n.setLocalPosition(p.clone().add(delta));}
 }
}
const liveryMaterials=new WeakMap<pc.MeshInstance,pc.StandardMaterial>();
const liveryTextures=new WeakMap<pc.Entity,pc.Texture>();
const liveryUpdates=new WeakSet<pc.Entity>();
export async function applyCustom(app:pc.Application,vehicle:pc.Entity,car:pc.Entity,data:Custom,name?:string){
 if(name)void wheels(app,vehicle,car,name,data).catch(e=>console.warn('Wheel customization',e));
 const token=(generations.get(vehicle)||0)+1;generations.set(vehicle,token);
 const meshes=(vehicle.findComponents('render') as pc.RenderComponent[]).flatMap(r=>r.meshInstances).filter(paint);
 for(const mi of meshes){if(mi.material&&!originals.has(mi))originals.set(mi,mi.material);}
 const bounds=decalBounds(vehicle,car),center=bounds.center,half=bounds.half;
 const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=2048;const ctx=canvas.getContext('2d')!;
 const sides=['left','right','hood','rear','front'];
 for(const st of data.stickers){const side=sides.indexOf(st.side);if(side<0)continue;let img:HTMLImageElement;try{img=await image(st.image);}catch{continue;}if(generations.get(vehicle)!==token||!vehicle.parent)return;
 const x=(side%2)*1024,y=Math.floor(side/2)*Math.floor(2048/3),h=Math.floor(2048/3),flip=st.side==='left'||st.side==='front'?-1:1;
 ctx.save();ctx.beginPath();ctx.rect(x,y,1024,h);ctx.clip();ctx.translate(x+(st.x+1)*512,y+(1-st.y)*h/2);ctx.scale(flip*512,-h/2);ctx.rotate(st.angle*Math.PI/180);ctx.scale(1,-1);ctx.drawImage(img,-st.w/2,-st.h/2,st.w,st.h);ctx.restore();
 }
 if(generations.get(vehicle)!==token||!vehicle.parent)return;
 const tex=data.stickers.length?new pc.Texture(app.graphicsDevice,{width:2048,height:2048,format:pc.PIXELFORMAT_RGBA8,mipmaps:false,addressU:pc.ADDRESS_CLAMP_TO_EDGE,addressV:pc.ADDRESS_CLAMP_TO_EDGE}):undefined;if(tex)tex.setSource(canvas);
 const inv=car.getWorldTransform().clone().invert();
 if(!liveryUpdates.has(vehicle)){liveryUpdates.add(vehicle);const update=()=>{const matrix=car.getWorldTransform().clone().invert();for(const r of vehicle.findComponents('render') as pc.RenderComponent[])for(const mi of r.meshInstances)liveryMaterials.get(mi)?.setParameter('liveryInverse',matrix.data);};app.on('prerender',update);vehicle.once('destroy',()=>{app.off('prerender',update);liveryTextures.get(vehicle)?.destroy();});}
 // World-to-car transform is refreshed per render, so rotating the garage car preserves projection.
 for(const mi of meshes){const src=originals.get(mi)! as pc.StandardMaterial;const old=liveryMaterials.get(mi);mi.material=src;if(old)old.destroy();liveryMaterials.delete(mi);if(!tex&&!data.color)continue;
 const m=src.clone();if(data.color){m.diffuse=new pc.Color().fromString(data.color);m.diffuseMap=null;m.diffuseVertexColor=false;}
 if(tex){m.setParameter('liveryAtlas',tex);m.setParameter('liveryInverse',inv.data);m.setParameter('liveryCenter',new Float32Array([center.x,center.y,center.z]));m.setParameter('liveryHalf',new Float32Array([Math.max(.001,half.x),Math.max(.001,half.y),Math.max(.001,half.z)]));
 m.getShaderChunks().set('diffusePS',`
 uniform vec3 material_diffuse;
 uniform sampler2D liveryAtlas;
 uniform mat4 liveryInverse;
 uniform vec3 liveryCenter;
 uniform vec3 liveryHalf;
 #ifdef STD_DIFFUSEDETAIL_TEXTURE
 #include "detailModesPS"
 #endif
 void getAlbedo(){
 dAlbedo=material_diffuse.rgb;
 #ifdef STD_DIFFUSE_TEXTURE
 vec3 albedoTexture={STD_DIFFUSE_TEXTURE_DECODE}(texture2DBias({STD_DIFFUSE_TEXTURE_NAME},{STD_DIFFUSE_TEXTURE_UV},{STD_TEXTURE_BIAS})).{STD_DIFFUSE_TEXTURE_CHANNEL};
 #ifdef STD_DIFFUSEDETAIL_TEXTURE
 vec3 albedoDetail={STD_DIFFUSEDETAIL_TEXTURE_DECODE}(texture2DBias({STD_DIFFUSEDETAIL_TEXTURE_NAME},{STD_DIFFUSEDETAIL_TEXTURE_UV},{STD_TEXTURE_BIAS})).{STD_DIFFUSEDETAIL_TEXTURE_CHANNEL};
 albedoTexture=detailMode_{STD_DIFFUSEDETAIL_DETAILMODE}(albedoTexture,albedoDetail);
 #endif
 dAlbedo*=albedoTexture;
 #endif
 #ifdef STD_DIFFUSE_VERTEX
 dAlbedo*=saturate(vVertexColor.{STD_DIFFUSE_VERTEX_CHANNEL});
 #endif
 vec3 p=((liveryInverse*vec4(vPositionW,1.0)).xyz-liveryCenter)/liveryHalf;
 vec3 n=normalize(mat3(liveryInverse)*dNormalW);
 for(int i=0;i<5;i++){
 vec2 q;float facing;
 if(i==0){q=p.zy;facing=n.x;}else if(i==1){q=p.zy;facing=-n.x;}else if(i==2){q=p.xz;facing=n.y;}else if(i==3){q=p.xy;facing=n.z;}else{q=p.xy;facing=-n.z;}
 vec2 uv=q*.5+.5;
 if(uv.x>=0.0&&uv.x<=1.0&&uv.y>=0.0&&uv.y<=1.0&&facing>0.05){
 vec2 cell=vec2(float(i-2*(i/2)),float(i/2));
 vec2 atlas=(cell+vec2(uv.x,1.0-uv.y))*vec2(.5,682.0/2048.0);
 vec4 ink=texture2D(liveryAtlas,atlas);
 dAlbedo=mix(dAlbedo,pow(max(ink.rgb,vec3(0.0)),vec3(2.2)),ink.a*smoothstep(.05,.35,facing));
 }
 }
 }`);}
 m.update();mi.material=m;liveryMaterials.set(mi,m);
 }
 const previous=liveryTextures.get(vehicle);if(previous)previous.destroy();if(tex)liveryTextures.set(vehicle,tex);else liveryTextures.delete(vehicle);
}
export function editor(root:HTMLElement,name:string,preview:(d:Custom)=>void,view:(side:string)=>void,close:()=>void,project:(s:Sticker)=>{x:number,y:number,w:number,h:number}){
 const original=readCustom(name),d:Custom=JSON.parse(JSON.stringify(original));for(const st of d.stickers){if(Math.abs(st.x)>=1.5||Math.abs(st.y)>=1.5){st.x=0;st.y=-.2;}}const panel=document.createElement('div');panel.className='custom-editor';root.append(panel);let index=-1,tab='CUSTOM';let activeSide='left';const overlay=document.createElement('div');overlay.className='livery-overlay';root.append(overlay);let frame=0;const sync=()=>{const st=d.stickers[index];if(st&&tab==='LIVERY EDITOR'){const p=project(st);overlay.style.display='block';overlay.style.left=p.x+'px';overlay.style.top=p.y+'px';overlay.style.width=p.w+'px';overlay.style.height=p.h+'px';overlay.style.transform='translate(-50%,-50%) rotate('+(-st.angle)+'deg)';}else overlay.style.display='none';frame=requestAnimationFrame(sync);};sync();const cleanup=()=>{cancelAnimationFrame(frame);overlay.remove();};const coordinate=document.createElement('span');const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));for(const [kind,label] of [['move',''],['scale','↘'],['width','↔'],['height','↕'],['rotate','⟳']]){const handle=document.createElement('div');handle.className='livery-handle '+kind;handle.textContent=label;overlay.append(handle);handle.onpointerdown=e=>{e.preventDefault();e.stopPropagation();const st=d.stickers[index];if(!st)return;handle.setPointerCapture(e.pointerId);const p=project(st),start={...st},sx=e.clientX,sy=e.clientY;handle.onpointermove=ev=>{if(!handle.hasPointerCapture(ev.pointerId))return;const dx=ev.clientX-sx,dy=ev.clientY-sy,sign=st.side==='left'||st.side==='front'?-1:1;if(kind==='move'){st.x=clamp(start.x+dx*start.w/Math.max(1,p.w)*sign,-1.5,1.5);st.y=clamp(start.y-dy*start.h/Math.max(1,p.h),-1.5,1.5);}else if(kind==='rotate'){st.angle=start.angle-(Math.atan2(ev.clientY-p.y,ev.clientX-p.x)-Math.atan2(sy-p.y,sx-p.x))*180/Math.PI;}else{const a=-start.angle*Math.PI/180,ux=dx*Math.cos(a)+dy*Math.sin(a),uy=-dx*Math.sin(a)+dy*Math.cos(a);if(kind==='scale'){const ratio=clamp(Math.hypot(ev.clientX-p.x,ev.clientY-p.y)/Math.max(1,Math.hypot(sx-p.x,sy-p.y)),.1,8);st.w=clamp(start.w*ratio,.05,4);st.h=clamp(start.h*ratio,.05,4);}if(kind==='width')st.w=clamp(start.w+2*ux*start.w/Math.max(1,p.w),.05,4);if(kind==='height')st.h=clamp(start.h+2*uy*start.h/Math.max(1,p.h),.05,4);}coordinate.textContent='X '+st.x.toFixed(2)+' / Y '+st.y.toFixed(2);refresh();};handle.onpointerup=()=>{handle.onpointermove=null;};};}let timer:number|undefined;
 const refresh=()=>{window.clearTimeout(timer);timer=window.setTimeout(()=>preview(d),100);};
 const button=(label:string,fn:()=>void)=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;return b;};
 function draw(){panel.replaceChildren();panel.classList.toggle('livery-mode',tab==='LIVERY EDITOR');panel.dataset.section=tab;const h=document.createElement('strong');h.textContent=name+'  /  '+tab;panel.append(h);const tabs=document.createElement('div');tabs.className='custom-row custom-tabs';for(const t of (tab==='CUSTOM'?['EXTERIOR','PAINT','LIVERY']:tab==='EXTERIOR'?['CUSTOM','AERO','WHEEL']:tab==='PAINT'?['CUSTOM','BODY COLOR']:tab==='LIVERY'?['CUSTOM','LIVERY EDITOR']:['CUSTOM']))tabs.append(button(t==='CUSTOM'?'‹ BACK':t,()=>{tab=t;if(t==='LIVERY EDITOR')view(activeSide);draw();}));panel.append(tabs);
 if(tab==='CUSTOM'||tab==='EXTERIOR'||tab==='PAINT'||tab==='LIVERY'){}else if(tab==='AERO'){panel.append('COMING SOON');}else if(tab==='WHEEL'){for(const [key,label] of [['stock','純正'],['SR15','ホイール1'],['RB33','ホイール2']]){const b=button(label,()=>{d.wheel=key;refresh();draw();});b.classList.toggle('chosen',(d.wheel||'stock')===key);panel.append(b);}for(const [key,label] of [['wheelFront','フロント'],['wheelRear','リア']] as const){const row=document.createElement('label');const value=document.createElement('span');const input=document.createElement('input');input.type='range';input.min='-5';input.max='0';input.step='1';input.value=String(d[key]||0);value.textContent=input.value+' mm';input.oninput=()=>{d[key]=Number(input.value);value.textContent=input.value+' mm';refresh();};row.append(label+' ',input,value);panel.append(row);}panel.append(button('オフセット初期化',()=>{d.wheelFront=0;d.wheelRear=0;refresh();draw();}));}else if(tab==='BODY COLOR'){const color=document.createElement('input');color.type='color';color.value=d.color||'#d0d0d0';color.oninput=()=>{d.color=color.value;refresh();};panel.append(color,button('純正色に戻す',()=>{d.color='';refresh();draw();}));const swatches=document.createElement('div');swatches.className='paint-swatches';for(const hex of ['#ffffff','#b8bdc7','#353941','#111111','#b62028','#2346a0','#f4c532','#167e58','#713d91','#b68a53']){const b=button('',()=>{d.color=hex;refresh();draw();});b.style.background=hex;b.title=hex;swatches.append(b);}panel.append(swatches);const rgb=d.color||'#d0d0d0';for(const [i,label] of ['R','G','B'].entries()){const row=document.createElement('label');row.textContent=label;row.className='rgb-'+label;const input=document.createElement('input');input.type='range';input.min='0';input.max='255';input.value=String(parseInt(rgb.slice(1+i*2,3+i*2),16));input.oninput=()=>{const c=(d.color||'#d0d0d0').slice(1).match(/../g)!;c[i]=Number(input.value).toString(16).padStart(2,'0');d.color='#'+c.join('');color.value=d.color;refresh();};row.append(input);panel.append(row);}}
 else{const side=document.createElement('select');for(const v of ['left','right','hood','rear','front']){const o=document.createElement('option');o.value=v;o.textContent=v;side.append(o);}side.value=activeSide;side.onchange=()=>{activeSide=side.value;index=-1;view(activeSide);draw();};panel.append(side);const palette=document.createElement('div');palette.className='livery-palette';for(const f of ['mister_cb_left.png','mister_cb_right.png']){const b=button('',()=>{d.stickers.push({image:import.meta.env.BASE_URL+f,side:activeSide,x:0,y:name==='RB34'?-.22:name==='SR14'?-.16:-.2,w:name==='RB33'?1.35:1.45,h:.65,angle:0});index=d.stickers.length-1;view(activeSide);refresh();draw();});const img=document.createElement('img');void stickerUrl(import.meta.env.BASE_URL+f).then(src=>{img.src=src;});img.alt=f;img.onerror=()=>{b.textContent=f+' / missing';};b.append(img);palette.append(b);}panel.append(palette);const list=document.createElement('select');const blank=document.createElement('option');blank.value='-1';blank.textContent='ステッカー選択';list.append(blank);d.stickers.forEach((st,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=(i+1)+' / '+st.side+' / '+st.image.split('/').pop();list.append(o);});list.value=String(index);list.onchange=()=>{index=Number(list.value);if(d.stickers[index]){activeSide=d.stickers[index].side;view(activeSide);}draw();};panel.append(list);const st=d.stickers[index];if(st){coordinate.textContent='X '+st.x.toFixed(2)+' / Y '+st.y.toFixed(2);panel.append(coordinate);const row=document.createElement('div');row.className='custom-row livery-tools';row.append(button('反対側コピー',()=>{activeSide=st.side==='left'?'right':'left';d.stickers.push({...st,side:activeSide,image:st.image.includes('left.png')?st.image.replace('left.png','right.png'):st.image.replace('right.png','left.png')});index=d.stickers.length-1;view(activeSide);refresh();draw();}),button('削除',()=>{d.stickers.splice(index,1);index=-1;refresh();draw();}));panel.append(row);}}
 const end=document.createElement('div');end.className='custom-row custom-actions';end.append(button('保存',()=>{window.clearTimeout(timer);try{localStorage.setItem('next-custom-'+name,JSON.stringify(d));}catch{alert('保存できませんでした');return;}preview(d);panel.remove();cleanup();close();}),button('キャンセル',()=>{window.clearTimeout(timer);preview(original);panel.remove();cleanup();close();}));panel.append(end);}
 draw();
}
