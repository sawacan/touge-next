// Fictional original road; no real road or commercial game track is copied.
// Designed as valley road, cut-bank hillside, irregular switchbacks, and ridge crossing.
import * as pc from 'playcanvas';
export const sakuraRoute:number[][]=[[-547.42,365.0,882.93],[-543.0,373.44,794.64],[-512.1,383.59,706.34],[-454.71,392.7,640.12],[-392.9,398.9,618.05],[-313.44,401.88,625.12],[-235.74,404.82,609.22],[-183.65,410.43,570.37],[-143.92,416.15,502.39],[-110.37,419.89,434.4],[-49.44,422.01,397.32],[42.38,424.06,391.14],[118.31,426.27,404.38],[203.07,429.44,423.81],[295.78,433.04,397.32],[359.35,436.1,344.34],[392.9,439.39,281.65],[399.08,441.17,251.64],[389.37,442.58,232.21],[365.53,444.3,227.8],[342.58,446.35,241.04],[325.8,449.47,274.59],[296.66,453.43,309.03],[251.64,457.52,322.27],[188.95,462.71,309.91],[123.61,467.66,286.95],[63.57,472.21,252.52],[-11.48,477.56,226.03],[-99.77,483.81,220.73],[-187.18,489.71,195.13],[-233.09,493.07,150.98],[-246.34,494.86,114.78],[-236.63,495.8,96.24],[-213.67,496.87,90.94],[-191.6,498.14,105.95],[-173.94,499.97,135.97],[-139.5,502.38,156.28],[-88.29,506.09,150.1],[-13.24,512.84,125.38],[52.98,519.48,97.12],[125.38,526.07,90.94],[203.07,528.89,98.89],[277.24,531.69,86.53],[336.4,539.66,37.08],[357.59,547.52,-35.32],[344.34,551.95,-80.35],[322.27,554.67,-104.19],[294.02,556.87,-113.9],[270.18,558.52,-105.07],[252.52,560.36,-77.7],[229.56,562.11,-49.44],[192.48,563.7,-42.38],[143.03,565.78,-63.57],[89.18,568.33,-103.3],[49.44,570.84,-157.16],[46.8,573.21,-231.33],[67.99,574.65,-292.25],[116.55,575.01,-331.1],[185.42,575.62,-339.93],[258.7,578.6,-326.68],[313.44,581.88,-336.4],[355.82,586.01,-376.13],[370.83,589.64,-421.16],[355.82,592.33,-452.94],[326.68,594.6,-460.89],[299.31,596.81,-448.53],[275.47,599.78,-414.98],[241.92,602.59,-395.55],[183.65,607.04,-403.5],[113.02,613.52,-437.05],[60.92,619.79,-487.38],[40.61,624.88,-547.42],[62.69,629.45,-611.87],[122.73,633.11,-645.42],[204.84,637.06,-652.49],[279.89,641.42,-675.44],[331.1,646.79,-736.36],[380.54,652.99,-805.23],[459.12,655.72,-837.02],[547.42,658.9,-834.37],[621.58,665.93,-862.62],[674.56,674.16,-920.9],[686.04,681.74,-988.88],[662.2,687.74,-1041.86],[606.57,693.54,-1074.53],[534.17,698.95,-1074.53],[460.01,703.87,-1059.52],[385.84,708.47,-1071.88],[324.92,712.72,-1118.67],[308.14,715.29,-1178.71],[326.68,715.88,-1240.52],[383.19,716.26,-1287.31],[462.66,717.38,-1300.56],[551.83,720.0,-1288.2]];
export const sakuraParking=[{"index":90,"length":94,"depth":27,"name":"山頂・桜霞展望台"},{"index":78,"length":80,"depth":19,"name":"尾根の桜並木"},{"index":57,"length":76,"depth":20,"name":"渓谷休憩広場"},{"index":41,"length":78,"depth":19,"name":"山腹の茶屋"},{"index":5,"length":76,"depth":20,"name":"麓の桜公園"}];
export function sakuraSamples(){
 const pts:number[][]=[];
 for(let i=0;i<sakuraRoute.length-1;i++){const a=sakuraRoute[Math.max(0,i-1)],b=sakuraRoute[i],c=sakuraRoute[i+1],d=sakuraRoute[Math.min(sakuraRoute.length-1,i+2)];const n=Math.ceil(Math.hypot(c[0]-b[0],c[2]-b[2])/4);for(let j=0;j<n;j++){const t=j/n;pts.push(b.map((x,k)=>.5*(2*x+(-a[k]+c[k])*t+(2*a[k]-5*x+4*c[k]-d[k])*t*t+(-a[k]+3*x-3*c[k]+d[k])*t*t*t)));}}
 return [...pts,sakuraRoute[sakuraRoute.length-1]];
}
const mapSamples=sakuraSamples();
export const sakuraLength=mapSamples.slice(1).reduce((v,p,i)=>v+Math.hypot(p[0]-mapSamples[i][0],p[1]-mapSamples[i][1],p[2]-mapSamples[i][2]),0);
export function sakuraMap(){
 const xs=mapSamples.map(p=>p[0]),zs=mapSamples.map(p=>p[2]),loX=Math.min(...xs),hiX=Math.max(...xs),loZ=Math.min(...zs),hiZ=Math.max(...zs),s=146/Math.max(hiX-loX,hiZ-loZ);
 return mapSamples.filter((_,i)=>i%3===0||i===mapSamples.length-1).map(p=>[85+(p[0]-(loX+hiX)/2)*s,85+(p[2]-(loZ+hiZ)/2)*s]);
}
export function cherryTexture(device:pc.GraphicsDevice){
 const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d')!;
 let seed=632177;const r=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let j=0;j<35;j++){const a=r()*Math.PI*2,dist=Math.sqrt(r())*105,x=128+Math.cos(a)*dist,y=128+Math.sin(a)*dist*.84;for(let i=0;i<70;i++){const k=r()*Math.PI*2,rr=Math.sqrt(r())*27,px=x+Math.cos(k)*rr,py=y+Math.sin(k)*rr*.75;if(Math.hypot(px-128,py-128)>122)continue;const z=1.3+r()*2.7,shade=r();ctx.fillStyle=shade<.12?'#927365':shade<.40?'#c68f9f':shade<.73?'#dfb4c0':'#f9e2e5';for(let p=0;p<5;p++){const t=p*Math.PI*2/5+k;ctx.beginPath();ctx.ellipse(px+Math.cos(t)*z*.65,py+Math.sin(t)*z*.65,z*.65,z*.43,t,0,Math.PI*2);ctx.fill();}}}
 const t=new pc.Texture(device,{width:256,height:256,mipmaps:true});t.setSource(c);return t;
}

