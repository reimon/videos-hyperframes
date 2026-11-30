import fs from 'node:fs';
import path from 'node:path';
import {recordingStyle,motionStyle} from './style.mjs';
const E=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const J=v=>JSON.stringify(v).replace(/</g,'\\u003c');
export function buildFilm(project,c){
 const p=JSON.parse(fs.readFileSync(path.join(project,'plano.json'),'utf8'));
 const D=Number(c.duration),H=c.layout.topHeight;
 const motion=motionStyle(c.motion);
 if(!p.approved)throw new Error('O plano precisa estar aprovado para montar as cenas.');
 if(H!==1080)throw new Error('Este plano aprovado usa o painel superior de 1080 px.');
 const B=c.theme.background,F=c.theme.foreground,A=c.theme.accent,S=c.theme.secondary;
 const code=[],assertions=[],cues=[];
 const tween=(id,from,to,t)=>code.push(`tl.fromTo(${J('#'+id)},${J(from)},${J({...to,immediateRender:false})},${t});`);
 const show=(id,t,d=motion.entranceSeconds,kind='rise')=>{
  const from=kind==='pop'?{opacity:0,scale:.82}:kind==='slide'?{opacity:0,x:36}:{opacity:0,y:motion.risePixels};
  const to=kind==='pop'?{opacity:1,scale:1}:kind==='slide'?{opacity:1,x:0}:{opacity:1,y:0};
  tween(id,from,{...to,duration:d,ease:motion.entranceEase},t);
 };
 const fade=(id,t,d=.25)=>code.push(`tl.to(${J('#'+id)},{opacity:0,scale:.96,duration:${d},ease:'power2.in'},${t});`);
 const mark=(id,t,span=.35)=>tween(id,{'--mark':0},{'--mark':1,duration:span,ease:'power2.out'},t);
 const draw=(id,t,d=.55)=>tween(id,{strokeDashoffset:1},{strokeDashoffset:0,duration:d,ease:'power2.out'},t);
 const text=(id,txt,css='')=>`<span id="${id}" class="reveal line ${css}">${E(txt)}</span>`;
 const headline=(inside,cls='')=>`<h1 class="hero ${cls}">${inside}</h1>`;
 const eyebrow=(id,txt)=>`<p id="${id}" class="eyebrow reveal">${E(txt)}</p>`;
 const note=(id,txt,cls='')=>`<p id="${id}" class="note reveal ${cls}">${E(txt)}</p>`;
 const box=(id,txt,num,cls='')=>`<div id="${id}" class="option reveal ${cls}">${num?`<span class="number">${num}</span>`:''}<p>${E(txt)}</p><span class="box-tick" aria-hidden="true" data-layout-ignore></span></div>`;
 const head=(id,title,word,at)=>{show(id,at);assertions.push({kind:'appearsBy',selector:'#'+id,bySec:at+.48},{kind:'staysInFrame',selector:'#'+id});cues.push({target:id,spoken:word,start:at});return text(id,title);};
 let stages='';
 const add=(n,start,end,body)=>{
  stages+=`<section id="stage-${n}" class="stage clip" data-start="${start}" data-duration="${end-start}" data-track-index="${n}"><div id="group-${n}" class="stage-inner">${body}</div></section>`;
  if(n<11)fade('group-'+n,end-.18,.18);
 };
 // 01: question and branch at the spoken cue.
 show('ey01',.08);show('h01a',1.38);show('h01b',2.62);mark('h01b',2.62);show('n01',3.58);show('g01',3.58,.4,'pop');draw('route01a',3.58);draw('route01b',3.73);
 assertions.push({kind:'appearsBy',selector:'#h01b',bySec:3.12},{kind:'staysInFrame',selector:'#h01b'});
 add(1,0,7.32,eyebrow('ey01','SEU MOMENTO')+headline(text('h01a','Quem é você')+text('h01b','hoje?','marked'))+`<div id="g01" class="diagram reveal"><svg viewBox="0 0 940 210" data-layout-ignore><path id="route01a" class="route" pathLength="1" d="M470 35 C470 140 290 125 180 175"/><path id="route01b" class="route" pathLength="1" d="M470 35 C470 140 650 125 760 175"/><circle cx="470" cy="35" r="14" fill="${A}"/><circle cx="180" cy="175" r="10" fill="${S}"/><circle cx="760" cy="175" r="10" fill="${S}"/></svg></div>`+note('n01','Quais caminhos fazem sentido?'));
 // 02: retain the opening question as a small context anchor.
 show('ey02',8.48);show('h02a',10.92);show('h02b',11.12);show('n02',7.4,.45,'pop');
 add(2,7.32,12.36,eyebrow('ey02','KAIKETSU')+headline(text('h02a','Entender')+text('h02b','seu momento.','gold'))+`<div id="n02" class="context-node reveal">Quem é você hoje?</div>`);
 // 03: the three choices arrive only as mentioned.
 show('ey03',12.40);show('h03a',12.48);show('h03b',12.58);[13.46,14.48,16.56].forEach((t,i)=>{show('choice'+i,t,.45,'slide');assertions.push({kind:'appearsBy',selector:'#choice'+i,bySec:t+.48});if(i)assertions.push({kind:'before',a:'#choice'+(i-1),b:'#choice'+i});});
 add(3,12.36,18.40,eyebrow('ey03','ANTES DA DECISÃO')+headline(text('h03a','Qual caminho')+text('h03b','faz sentido?','gold'))+`<div class="options">${box('choice0','Mudar de área','01')}${box('choice1','Buscar outra vaga','02')}${box('choice2','Desenvolver habilidade','03')}</div>`);
 // 04: the choices withdraw, the professional moment stays.
 show('ey04',18.42);show('h04a',18.72);show('h04b',20.84);mark('h04b',20.84);show('n04',18.40,.1,'pop');fade('n04',19.28,.4);show('m04',20.84,.45,'pop');
 add(4,18.40,22.70,eyebrow('ey04','PONTO DE PARTIDA')+headline(text('h04a','Seu momento')+text('h04b','profissional.','marked medium'))+`<div id="n04" class="retiring reveal"><span>Mudar de área</span><span>Buscar outra vaga</span><span>Desenvolver habilidade</span></div><div id="m04" class="context-node reveal">Entender antes de escolher</div>`);
 // 05: diagnosis produces a reading, never an invented score.
 show('ey05',22.78);show('ctx05',22.78);show('h05a',24.92);show('h05b',28.20,.28);show('g05',24.92,.4,'pop');draw('path05',27.02,.65);show('profile05',28.20,.28,'pop');
 add(5,22.70,28.66,eyebrow('ey05','LEITURA DO PERFIL')+headline(text('h05a','Diagnóstico')+text('h05b','Seu perfil','gold'))+`<div id="g05" class="diagram flow reveal"><div id="ctx05" class="flow-node reveal">Seu momento</div><svg viewBox="0 0 320 160" data-layout-ignore><path id="path05" class="route" pathLength="1" d="M5 80 L295 80 M275 60 L295 80 L275 100"/></svg><div id="profile05" class="flow-node reveal">Seu perfil</div></div>`);
 // 06: the old and new questions share one anchor.
 show('ctx06',28.70,.25,'pop');fade('ctx06',31.70);show('ey06',30.86);show('q06old',32.40);fade('q06old',35.22,.15);show('q06new',35.39,.55,'pop');show('h06a',35.39);show('h06b',37.04);show('h06c',40.24,.38);mark('h06b',37.04);
 add(6,28.66,41.76,eyebrow('ey06','A PERGUNTA MUDA')+`<div class="question-slot"><div id="q06old" class="question reveal">O que eu<br>poderia fazer?</div><div id="q06new" class="question reveal">${text('h06a','O que faz')}${text('h06b','sentido para','marked')}${text('h06c','minha carreira?')}</div></div><div id="ctx06" class="context-node reveal">Seu perfil</div>`);
 assertions.push({kind:'appearsBy',selector:'#h06c',bySec:40.70},{kind:'before',a:'#q06old',b:'#q06new'});
 // 07: routes expand from the profile, one coherent line is emphasized.
 show('ey07',42.06);show('profile07',43.14,.45,'pop');show('h07a',46.08);show('h07b',47.70);show('g07',45.44,.2);draw('path07a',45.44);draw('path07b',45.68);draw('path07c',45.92);tween('path07b',{stroke:S},{stroke:A,duration:.4,ease:'power2.out'},47.70);show('tip07',47.70,.4,'pop');
 add(7,41.76,50.10,eyebrow('ey07','KAIKETSU · DIREÇÃO')+headline(text('h07a','Caminhos')+text('h07b','coerentes.','gold'))+`<div id="profile07" class="graph-profile reveal">Seu perfil</div><div id="g07" class="diagram graph reveal"><svg viewBox="0 0 940 255" data-layout-ignore><path id="path07a" class="route" pathLength="1" d="M175 130 C430 130 470 40 780 40"/><path id="path07b" class="route" pathLength="1" d="M175 130 L780 130"/><path id="path07c" class="route" pathLength="1" d="M175 130 C430 130 470 220 780 220"/><circle cx="780" cy="40" r="11" fill="${S}"/><circle cx="780" cy="130" r="11" fill="${A}"/><circle cx="780" cy="220" r="11" fill="${S}"/></svg><span id="tip07" class="graph-label reveal">Coerência com seu perfil</span></div>`);
 // 08: confirmed wording shows direction, then the plan/development gap.
 show('ey08',50.18);show('q08old',51.12);show('no08',52.46);fade('q08old',56.62,.18);show('q08new',56.83,.5,'pop');show('pairs08',51.12,.45,'pop');show('plan08',52.46);mark('develop08',56.62);
 add(8,50.10,59.02,eyebrow('ey08','DA DIREÇÃO AO PLANO')+`<div class="question-slot"><div id="q08old" class="question reveal">Direção<span id="no08" class="line reveal gold small">ainda não é plano.</span></div><div id="q08new" class="question reveal">O que<span id="develop08" class="line marked">desenvolver?</span></div></div><div id="pairs08" class="direction-pair reveal"><span>Direção</span><i data-layout-ignore></i><span id="plan08" class="reveal">Plano</span></div>`);
 assertions.push({kind:'appearsBy',selector:'#q08new',bySec:57.30});
 // 09: the connected plan evolves from the direction.
 show('ey09',59.08);show('h09a',60.62);show('h09b',61.20);show('flow09',59.28,.3);show('node09a',59.28,.4,'pop');show('node09b',60.62,.4,'pop');draw('connector09',61.20);show('sequence09',63.12,.45,'pop');mark('h09b',66.06,.25);
 add(9,59.02,67.24,eyebrow('ey09','DIREÇÃO VIRA AÇÃO')+headline(text('h09a','Plano de')+text('h09b','desenvolvimento.','gold medium'))+`<div id="flow09" class="diagram flow reveal"><div id="node09a" class="flow-node reveal">Direção</div><svg viewBox="0 0 320 160" data-layout-ignore><path id="connector09" class="route" pathLength="1" d="M5 80 L295 80 M275 60 L295 80 L275 100"/></svg><div id="node09b" class="flow-node reveal">Plano</div></div>`+note('sequence09','Entendimento → Direção → Desenvolvimento'));
 // 10: callback activates each step exactly as it is spoken.
 show('ey10',67.28);show('h10',67.36);[67.80,69.82,72.44].forEach((t,i)=>{show('recap'+i,t,.45,'slide');tween('recap'+i,{borderColor:S},{borderColor:A,duration:.35,ease:'power2.out'},t);});
 add(10,67.24,74.24,eyebrow('ey10','A SEQUÊNCIA')+headline(text('h10','Construir o caminho.','small'))+`<div class="options recap">${box('recap0','Entender quem é','01')}${box('recap1','Ganhar direção','02')}${box('recap2','Construir o caminho','03')}</div>`);
 assertions.push({kind:'before',a:'#recap0',b:'#recap1'},{kind:'before',a:'#recap1',b:'#recap2'});
 // 11/12: held closing headline, CTA stays entirely in the upper panel.
 show('ey11',74.30);show('h11a',74.24);show('h11b',76.18);show('h11c',76.96,.35);mark('h11b',76.18);show('close-rule',77.42,.2);tween('close-rule',{scaleX:0},{scaleX:1,duration:.45,ease:'power2.out'},77.42);
 add(11,74.24,D,eyebrow('ey11','KAIKETSU · SEU PRÓXIMO PASSO')+headline(text('h11a','Seu próximo')+text('h11b','passo','marked')+text('h11c','profissional.'))+`<div id="close-rule" class="close-rule reveal" data-layout-ignore></div>`);
 show('link12',79.16,.4,'pop');show('arrow12',79.34,.2,'pop');tween('arrow12',{y:-12},{y:9,duration:.5,ease:'power3.out'},79.34);
 add(12,77.84,D,`<div id="link12" class="cta reveal"><p>Link abaixo</p><span id="arrow12" class="reveal" aria-hidden="true" data-layout-ignore>↓</span></div>`);
 assertions.push({kind:'appearsBy',selector:'#h11c',bySec:77.40},{kind:'appearsBy',selector:'#link12',bySec:79.65},{kind:'staysInFrame',selector:'#link12'});
 // A persistent journey rail connects the twelve moments without fake metrics.
 tween('rail-progress',{scaleX:0},{scaleX:1,duration:D,ease:'none'},0);
 [[24.92,'rail-profile'],[43.14,'rail-direction'],[61.20,'rail-plan']].forEach(([t,id])=>tween(id,{color:S},{color:A,duration:.4,ease:'power2.out'},t));
 const styles=`@font-face{font-family:Manrope;src:url('../assets/fonts/Manrope.ttf') format('truetype');font-weight:200 800;font-display:block}*{box-sizing:border-box}#root{position:absolute;inset:0;width:100%;height:100%;overflow:hidden;background:${B};color:${F};font-family:Manrope,sans-serif}.masthead{position:absolute;left:64px;right:64px;top:60px;display:flex;justify-content:space-between;font-size:23px;font-weight:650;letter-spacing:3px;color:${S};border-bottom:2px solid rgba(165,195,179,.35);padding-bottom:26px}.masthead .brand{color:${F};letter-spacing:2px}.stage{position:absolute;inset:0}.stage-inner{position:absolute;inset:0}.eyebrow{position:absolute;left:64px;right:64px;top:166px;font-size:23px;line-height:1.4;font-weight:700;letter-spacing:2.5px;color:${S};margin:0}.hero{position:absolute;left:64px;right:64px;top:236px;margin:0;font-size:114px;line-height:1.09;letter-spacing:-4.8px;font-weight:800}.line{display:block;width:100%;}.line.medium{font-size:94px;letter-spacing:-3.2px}.line.small,.hero.small{font-size:80px;letter-spacing:-3px}.hero>.small{font-size:82px}.gold{color:${A}}.reveal{opacity:0}.marked{--mark:0;background-image:linear-gradient(${A},${A});background-size:calc(var(--mark)*100%) 5px;background-repeat:no-repeat;background-position:0 100%;padding-bottom:6px}.diagram{position:absolute;left:64px;right:64px;top:570px;height:220px}.diagram svg{display:block;width:100%;height:100%}.route{fill:none;stroke:${S};stroke-width:5;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:1}.note{position:absolute;left:64px;right:64px;top:836px;margin:0;font-size:32px;line-height:1.4;color:${S};letter-spacing:-.5px}.context-node{position:absolute;left:64px;top:640px;max-width:860px;font-size:37px;font-weight:650;line-height:1.4;color:${A};border:2px solid rgba(165,195,179,.4);border-radius:20px;padding:24px 30px;background:${B}}.options{position:absolute;left:64px;right:64px;top:535px;display:grid;gap:22px}.option{height:101px;display:flex;align-items:center;gap:28px;padding:20px 28px;border:2px solid rgba(165,195,179,.4);border-radius:22px;background:rgba(165,195,179,.07);position:relative}.option p{margin:0;font-size:38px;line-height:1.15;font-weight:650;letter-spacing:-.8px}.number{font-size:25px;font-weight:750;color:${A};font-variant-numeric:tabular-nums}.box-tick{position:absolute;right:28px;width:8px;height:8px;border-radius:50%;background:${A}}.retiring{position:absolute;left:64px;right:64px;top:620px;display:flex;gap:16px}.retiring span{font-size:22px;line-height:1.35;border:1px solid ${S};padding:16px 20px;border-radius:12px;color:${S}}.flow{display:flex;align-items:center;height:180px;gap:14px;top:635px}.flow svg{width:270px;flex:1;height:160px}.flow-node{border:2px solid rgba(165,195,179,.4);background:${B};border-radius:22px;font-size:32px;line-height:1.25;letter-spacing:-.8px;padding:24px;width:310px;text-align:center}.question-slot{position:absolute;left:64px;right:64px;top:252px;height:365px}.question{position:absolute;inset:0;font-size:105px;line-height:1.12;letter-spacing:-3.8px;font-weight:800}.question .small{font-size:76px;margin-top:28px;letter-spacing:-2.5px}.graph-profile{position:absolute;left:64px;top:677px;font-size:28px;font-weight:700;color:${A};border:2px solid ${S};border-radius:18px;padding:23px 26px;background:${B};z-index:2}.diagram.graph{top:570px;height:255px}.graph-label{position:absolute;right:5px;top:263px;font-size:28px;color:${A}}.direction-pair{position:absolute;left:64px;right:64px;top:710px;display:flex;align-items:center;justify-content:space-between;gap:35px;font-size:44px;line-height:1.3;font-weight:700}.direction-pair>span{border-bottom:3px solid ${A};padding:20px 25px;min-width:280px}.direction-pair i{height:2px;background:${S};flex:1}.recap{top:465px;gap:24px}.recap .option{height:131px}.recap .option p{font-size:41px}.close-rule{position:absolute;left:64px;right:64px;top:735px;height:4px;background:${A};transform-origin:left center}.cta{position:absolute;left:64px;right:64px;top:806px;height:110px;border-top:2px solid rgba(165,195,179,.4);display:flex;justify-content:space-between;align-items:center;color:${A}}.cta p{font-size:52px;line-height:1.2;font-weight:750;margin:0;letter-spacing:-1.5px}.cta>span{font-size:80px;line-height:1}.rail{position:absolute;left:64px;right:64px;top:954px;height:72px}.rail-labels{display:flex;justify-content:space-between;font-size:22px;letter-spacing:1.5px;font-weight:650;color:${S}}.rail-line{height:3px;background:rgba(165,195,179,.25);margin-top:24px}.rail-progress{height:100%;width:100%;background:${A};transform-origin:left center}`;
 const sub=(id,css,body,script,height)=>`<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"></head><body><template><style>${css}</style><div id="root" data-composition-id="${id}" data-width="1080" data-height="${height}" data-duration="${D}">${body}</div><script>const tl=gsap.timeline({paused:true});\n${script}\nwindow.__timelines[${J(id)}]=tl;</script></template></body></html>`;
 const topBody=`<div class="masthead"><span>SEU PRÓXIMO PASSO</span><span class="brand">Kaiketsu</span></div>${stages}<div class="rail"><div class="rail-labels"><span id="rail-profile">PERFIL</span><span id="rail-direction">DIREÇÃO</span><span id="rail-plan">DESENVOLVIMENTO</span></div><div class="rail-line" data-layout-ignore><div id="rail-progress" class="rail-progress"></div></div></div>`;
 fs.mkdirSync(path.join(project,'compositions'),{recursive:true});
 fs.writeFileSync(path.join(project,'compositions','upper.html'),sub('upper',styles,topBody,code.join('\n'),H));
 // Captions retain user-confirmed words and use one native caption track.
 let captionHosts='';
 for(let chunk=0;chunk<Math.ceil(c.captions.length/20);chunk++){
 const groups=c.captions.slice(chunk*20,chunk*20+20);
 const origin=groups[0].words[0].start===0?1.251937:groups[0].words[0].start;
 const clipEnd=Math.min(D,groups.at(-1).end),clipDuration=clipEnd-origin;
 let captions='',captionCode=[];
 for(const [localIndex,g] of groups.entries()){
  const i=chunk*20+localIndex;
  const first=g.words[0];if(!first)continue;
  const start=first.start===0?1.251937:first.start,end=Math.min(D,g.end);
  const parts=g.words.map((w,j)=>`<span id="cw-${i}-${j}" class="word">${E(w.word)}</span>`).join(' ');
  captions+=`<p id="caption-${i}" class="caption clip" data-start="${start-origin}" data-duration="${end-start}" data-track-index="20" data-track-kind="captions">${parts}</p>`;
  for(const [j,w] of g.words.entries()){
   const at=Math.max(start,w.start),stop=Math.min(end,w.end);
   captionCode.push(`tl.set('#cw-${i}-${j}',{'--active':1,color:${J(B)}},${at-origin});`);
   captionCode.push(`tl.set('#cw-${i}-${j}',{'--active':0,color:${J(F)}},${stop-origin});`);
  }
 }
 const captionStyle=`@font-face{font-family:Manrope;src:url('../assets/fonts/Manrope.ttf') format('truetype');font-weight:200 800;font-display:block}*{box-sizing:border-box}#root{position:absolute;inset:0;width:100%;height:100%;font-family:Manrope,sans-serif;color:${F};pointer-events:none;background:transparent}.caption{position:absolute;top:28px;left:75px;right:110px;margin:0;text-align:center;font-size:37px;font-weight:800;line-height:1.5;letter-spacing:-.6px;padding:12px 18px;border-radius:14px;background:${B};border:2px solid rgba(165,195,179,.4)}.word{--active:0;background-image:linear-gradient(${A},${A});background-repeat:no-repeat;background-size:calc(var(--active)*100%) 100%;border-radius:4px}`;
 const captionId=`captions-${chunk}`;
 const captionSource=sub(captionId,captionStyle,captions,captionCode.join('\n'),1920-H).replace(`data-duration="${D}"`,`data-duration="${clipDuration}"`);
 fs.writeFileSync(path.join(project,'compositions',captionId+'.html'),captionSource);
 captionHosts+=`<div id="${captionId}" class="caption-host clip" data-composition-id="${captionId}" data-composition-src="compositions/${captionId}.html" data-start="${origin}" data-duration="${clipDuration}" data-track-index="2" data-track-kind="captions" data-width="1080" data-height="${1920-H}"></div>`;
 }
 const index=`<!doctype html><html lang="pt-BR" data-resolution="portrait"><head><meta charset="UTF-8"><meta name="viewport" content="width=1080,height=1920"><title>${E(c.name)}</title><script src="assets/vendor/gsap.min.js"></script><style>@font-face{font-family:Manrope;src:url('assets/fonts/Manrope.ttf') format('truetype');font-weight:200 800;font-display:block}*{box-sizing:border-box}html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background:${B};color:${F};font-family:Manrope,sans-serif}#root{position:relative;width:100%;height:100%;overflow:hidden;background:${B}}#recording{position:absolute;left:0;top:${H}px;width:1080px;height:${1920-H}px;object-fit:${c.layout.fit};object-position:${c.layout.objectPosition};background:rgba(165,195,179,.07)}#upper{position:absolute;left:0;top:0;width:1080px;height:${H}px;z-index:1}#captions{position:absolute;left:0;top:${H}px;width:1080px;height:${1920-H}px;z-index:3}#divider{position:absolute;left:0;right:0;top:${H}px;height:2px;background:${A};z-index:4}</style></head><body><div id="root" data-composition-id="main" data-duration="${D}" data-width="1080" data-height="1920"><video id="recording" class="clip" ${c.layout.recordingFrame?'data-layout-allow-overflow':''} style="${recordingStyle(c.layout)}" src="${E(c.recording)}" playsinline data-has-audio="true" data-volume="1" data-start="0" data-duration="${D}" data-track-index="0"></video><div id="upper" class="clip" data-composition-id="upper" data-composition-src="compositions/upper.html" data-start="0" data-duration="${D}" data-track-index="1" data-width="1080" data-height="${H}"></div><div id="captions" class="clip" data-composition-id="captions" data-composition-src="compositions/captions.html" data-start="0" data-duration="${D}" data-track-index="2" data-track-kind="captions" data-width="1080" data-height="${1920-H}"></div><div id="divider" data-layout-ignore></div></div><script>window.__timelines['main']=gsap.timeline({paused:true});</script></body></html>`;
 fs.writeFileSync(path.join(project,'index.html'),index.replace('#captions{','.caption-host{').replace(/<div id="captions" class="clip"[\s\S]*?<\/div>/,captionHosts));
 fs.writeFileSync(path.join(project,'index.motion.json'),JSON.stringify({duration:D,assertions},null,2)+'\n');
 fs.writeFileSync(path.join(project,'animation-cues.json'),JSON.stringify({duration:D,source:'plano.json e legendas.json; fala corrigida pelo usuário',scenes:p.scenes.map(s=>({id:s.id,start:s.start,end:s.end,cues:s.cues})),rules:['spring-pop-entrance','scale-swap-transition','asr-keyword-glow'],captionStyle:'inline-highlight adaptado do template',timingAdjustment:{firstCaptionStart:1.251937,basis:'Primeiro início sustentado após o sinal breve inicial, detectado no áudio; sem cortar a gravação.'}},null,2)+'\n');
 return {duration:D,scenes:p.scenes.length,captions:c.captions.length,composition:'narrated-plan'};
}
