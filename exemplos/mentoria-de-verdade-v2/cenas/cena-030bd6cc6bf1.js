const p=kit.palette,W=kit.w,H=kit.h;
const F=[0.253,0.545,0.871,1.127,1.488,1.709,2.071,2.397,3.148,3.614,4.011,4.337,4.838,5.269];
const ws=kit.words||[];
const T=i=>(ws[i]&&typeof ws[i].t==='number')?ws[i].t:F[i];
const sp=(a,f,z)=>t<a?0:kit.spring(t-a,f||2.4,z||0.55);
const cl=v=>kit.clamp(v,0,1);
const ent=kit.spring(t,2.2,0.6);
const sM=sp(T(3),2.2,0.55);
const pw=kit.lerp(380,680,sM),ph=kit.lerp(240,460,sM);
const X=u=>-pw/2+u*pw,Y=v=>-ph/2+v*ph;
ctx.save();
ctx.translate(W/2,H/2+10);
ctx.rotate(kit.lerp(-0.08,0,sM));
const sc=0.55+0.45*ent;ctx.scale(sc,sc);
ctx.lineCap='round';ctx.lineJoin='round';
ctx.fillStyle=kit.alpha(p.apoio,0.18);ctx.fillRect(-pw/2+14,-ph/2+16,pw,ph);
ctx.fillStyle=p.fundo;ctx.fillRect(-pw/2,-ph/2,pw,ph);
const sA=cl(sp(T(5),2.4,0.6));
if(sA>0){ctx.strokeStyle=kit.alpha(p.apoio,0.14*sA);ctx.lineWidth=1;ctx.beginPath();for(let x=40;x<pw;x+=40){ctx.moveTo(-pw/2+x,-ph/2);ctx.lineTo(-pw/2+x,ph/2);}for(let y=40;y<ph;y+=40){ctx.moveTo(-pw/2,-ph/2+y);ctx.lineTo(pw/2,-ph/2+y);}ctx.stroke();}
ctx.strokeStyle=p.texto;ctx.lineWidth=kit.lerp(4,10,sM);ctx.strokeRect(-pw/2,-ph/2,pw,ph);
const shift=sp(T(11),2.6,0.45);const ex=kit.lerp(0.72,0.84,shift);
const walls=[[0.42,0,0.42,0.38],[0.42,0.56,0.42,1],[0,0.6,0.26,0.6],[0.58,0.48,1,0.48],[ex,0.48,ex,1]];
ctx.lineWidth=6;
for(let i=0;i<walls.length;i++){const w=walls[i];const g=Math.min(1,sp(T(5)+i*0.09,2.6,0.6));if(g<=0)continue;ctx.beginPath();ctx.moveTo(X(w[0]),Y(w[1]));ctx.lineTo(X(kit.lerp(w[0],w[2],g)),Y(kit.lerp(w[1],w[3],g)));ctx.stroke();}
const sD=cl(sp(T(7),2.6,0.6));
if(sD>0){
ctx.strokeStyle=p.fundo;ctx.lineWidth=12;ctx.beginPath();ctx.moveTo(X(0.1),Y(0));ctx.lineTo(X(kit.lerp(0.1,0.3,sD)),Y(0));ctx.moveTo(X(0.6),Y(0));ctx.lineTo(X(kit.lerp(0.6,0.85,sD)),Y(0));ctx.stroke();
ctx.strokeStyle=p.apoio;ctx.lineWidth=2;ctx.beginPath();for(const o of [-4,4]){ctx.moveTo(X(0.1),Y(0)+o);ctx.lineTo(X(kit.lerp(0.1,0.3,sD)),Y(0)+o);ctx.moveTo(X(0.6),Y(0)+o);ctx.lineTo(X(kit.lerp(0.6,0.85,sD)),Y(0)+o);}ctx.stroke();
const doors=[[0.42,0.56,0.18*ph,-Math.PI/2,1],[0.58,0.48,0.16*pw,Math.PI,-1]];
ctx.lineWidth=2.5;
for(const d of doors){const hx=X(d[0]),hy=Y(d[1]),a0=d[3],a1=a0+d[4]*sD*Math.PI/2;ctx.beginPath();ctx.arc(hx,hy,d[2],Math.min(a0,a1),Math.max(a0,a1));ctx.stroke();ctx.beginPath();ctx.moveTo(hx,hy);ctx.lineTo(hx+Math.cos(a1)*d[2],hy+Math.sin(a1)*d[2]);ctx.stroke();}
}
const r=kit.rand(7);
const hand=(pts,g)=>{if(g<=0)return;const n=Math.max(2,Math.ceil(pts.length*Math.min(g,1)));ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<n;i++)ctx.lineTo(pts[i][0],pts[i][1]);ctx.stroke();};
const head=(a,b)=>{const ang=Math.atan2(b[1]-a[1],b[0]-a[0]);ctx.beginPath();for(const da of [2.6,-2.6]){ctx.moveTo(b[0],b[1]);ctx.lineTo(b[0]+Math.cos(ang+da)*20,b[1]+Math.sin(ang+da)*20);}ctx.stroke();};
ctx.strokeStyle=p.destaque;ctx.fillStyle=p.destaque;ctx.lineWidth=5;
const circ=[];const ccx=X(0.71),ccy=Y(0.24),rx=0.2*pw,ry=0.17*ph;
for(let i=0;i<=48;i++){const a=-2.4+i/48*Math.PI*2.25;const j=1+0.05*Math.sin(i*0.6)+(r()-0.5)*0.03;circ.push([ccx+Math.cos(a)*rx*j,ccy+Math.sin(a)*ry*j]);}
hand(circ,cl(sp(T(8),1.8,0.8)));
const sQ=sp(T(8)+0.15,2.6,0.45);
if(sQ>0){ctx.save();ctx.translate(ccx,ccy);ctx.rotate(0.12);ctx.scale(sQ,sQ);ctx.font=kit.font(84,800);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('?',0,4);ctx.restore();}
const gA=cl(sp(T(10),2.4,0.7));
if(gA>0){const a=[X(0.66),Y(0.66)],b=[X(0.88),Y(0.66)];const pts=[];for(let i=0;i<=16;i++){const u=i/16;pts.push([kit.lerp(a[0],b[0],u),kit.lerp(a[1],b[1],u)-Math.sin(u*Math.PI)*18]);}hand(pts,gA);if(gA>0.95)head(pts[15],pts[16]);}
const gG=cl(sp(T(11),2.4,0.6));
if(gG>0){ctx.save();ctx.strokeStyle=kit.alpha(p.destaque,0.7);ctx.setLineDash([10,10]);ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(X(0.72),Y(0.48));ctx.lineTo(X(0.72),Y(kit.lerp(0.48,1,gG)));ctx.stroke();ctx.restore();}
const gN=cl(sp(T(12),2.2,0.7));
if(gN>0){const s0=[X(0.3),Y(1)+28],c=[X(0.46),Y(0.92)],e=[X(0.33),Y(0.8)];const pts=[];for(let i=0;i<=16;i++){const u=i/16,m=1-u;pts.push([m*m*s0[0]+2*m*u*c[0]+u*u*e[0],m*m*s0[1]+2*m*u*c[1]+u*u*e[1]]);}hand(pts,gN);if(gN>0.95)head(pts[15],pts[16]);}
const gK=cl(sp(T(13),2.6,0.7));
if(gK>0){ctx.lineWidth=7;hand([[X(0.09),Y(0.78)],[X(0.12),Y(0.82)],[X(0.15),Y(0.87)],[X(0.2),Y(0.78)],[X(0.25),Y(0.69)]],gK);}
const tape=(txt,x,y,ang,s)=>{if(s<=0)return;ctx.save();ctx.translate(x,y);ctx.rotate(ang);ctx.scale(s,s);ctx.font=kit.font(30,700);const w=ctx.measureText(txt).width+40;ctx.fillStyle=p.texto;ctx.fillRect(-w/2,-25,w,50);ctx.fillStyle=p.fundo;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(txt,0,2);ctx.restore();};
tape('na mesa',X(0.2),Y(0)-52,-0.04,sp(T(3),2.6,0.5));
tape('pergunta clara',X(0.74),Y(0)-52,0.03,sp(T(9),2.6,0.5));
tape('algo concreto',X(0.78),Y(1)+56,-0.03,sp(T(11),2.6,0.5));
tape('próximo passo',X(0.2),Y(1)+56,0.02,sp(T(12),2.6,0.5));
ctx.restore();
