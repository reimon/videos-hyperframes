import fs from 'node:fs';
import path from 'node:path';
import {buildFilm} from './film.mjs';
import {buildScenes} from './scenes.mjs';
import {recordingStyle,motionStyle} from './style.mjs';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const js = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
const num = (v, label) => { const n=Number(v); if (!Number.isFinite(n)) throw new Error(`${label}: número inválido`); return n; };

function renderHighlightedText(text, highlight, markId) {
  const raw = String(text ?? '');
  const target = String(highlight ?? '').trim();
  if (!target) return esc(raw);
  const idx = raw.toLowerCase().indexOf(target.toLowerCase());
  if (idx === -1) return esc(raw);
  const before = raw.slice(0, idx);
  const match = raw.slice(idx, idx + target.length);
  const after = raw.slice(idx + target.length);
  return `${esc(before)}<span id="${markId}" class="emphasis-mark">${esc(match)}</span>${esc(after)}`;
}

export function build(project) {
  const c=JSON.parse(fs.readFileSync(path.join(project,'video.json'),'utf8'));
  if(Array.isArray(c.personTrack) && c.personTrack.length && c.composition!=='scenes') console.warn('Aviso: personTrack só é aplicado com composition "scenes"; nesta composição ele é ignorado.');
  if(c.composition==='narrated-plan') return buildFilm(project,c);
  if(c.composition==='scenes') return buildScenes(project,c);
  const duration=num(c.duration,'duration');
  const motion=motionStyle(c.motion);
  if(duration<=0) throw new Error('O vídeo precisa ter duração positiva.');
  const split=num(c.layout?.topHeight ?? 1080,'topHeight');
  if(split<800 || split>1200) throw new Error('topHeight deve ficar entre 800 e 1200.');
  const theme={background:'#171b1a',foreground:'#f4f0e6',accent:'#eec66d',secondary:'#a5c3b3',...c.theme};
  for(const v of Object.values(theme)) if(!/^#[0-9a-f]{6}$/i.test(v)) throw new Error('Use cores em hexadecimal de seis dígitos.');
  const safeAsset=(name)=>{
    if(!name || path.isAbsolute(name) || name.split(/[\\/]/).includes('..') || !name.startsWith('assets/')) throw new Error('A mídia deve estar dentro de assets/.');
    if(!fs.existsSync(path.join(project,name))) throw new Error(`Arquivo ausente: ${name}`);
    return esc(name);
  };
  const tweens=[];
  const assertions=[{kind:'appearsBy',selector:'#title-0',bySec:Math.min(.75,duration)},{kind:'staysInFrame',selector:'#title-0'}];
  let cards='';
  const blocks=c.blocks ?? [];
  for(const [i,b] of blocks.entries()) {
    const start=num(b.start,'start'),end=num(b.end ?? duration,'end');
    if(start<0||end<=start||end>duration+.001) throw new Error(`Tempos inválidos no bloco ${i+1}`);
    const id=`block-${i}`;
    let inner='';
    const enter=(target,t,extra={})=>tweens.push(`tl.fromTo(${js(target)}, {opacity:0,y:${motion.risePixels}}, {opacity:1,y:0,duration:${motion.entranceSeconds},ease:${js(motion.entranceEase)},immediateRender:false, ...${js(extra)}}, ${t});`);
    if(b.type==='process') {
      if(!Array.isArray(b.items)||b.items.length<1||b.items.length>3) throw new Error('Um processo precisa de 1 a 3 itens.');
      inner=`<div class="process"><div class="process-line" data-layout-ignore></div>${b.items.map((item,j)=>{
        const itemStart=num(item.start ?? start+j*.3,'item.start');
        if(itemStart<start||itemStart+.5>end) throw new Error('O item precisa aparecer dentro do tempo do bloco.');
        const target=`#${id}-item-${j}`;
        enter(target,itemStart);
        tweens.push(`tl.fromTo(${js(target+' .card-progress')},{scaleX:0},{scaleX:1,duration:0.7,ease:'power2.out',immediateRender:false},${itemStart+.15});`);
        assertions.push({kind:'appearsBy',selector:target,bySec:itemStart+.5},{kind:'staysInFrame',selector:target});
        if(j) assertions.push({kind:'before',a:`#${id}-item-${j-1}`,b:target});
        return `<article id="${id}-item-${j}" class="process-card"><div class="card-number">0${j+1}</div><h2>${esc(item.title)}</h2><p>${esc(item.description)}</p><div class="card-progress" data-layout-ignore></div></article>`;
      }).join('')}</div>`;
    } else if(b.type==='words') {
      inner=`<div id="${id}-content" class="words-panel"><p class="eyebrow">${esc(b.label ?? 'CONCEITO')}</p><h2>${esc(b.title)}</h2><p>${esc(b.description)}</p></div>`;
      enter(`#${id}-content`,start);
    } else if(b.type==='comparison') {
      inner=`<div class="comparison">${['left','right'].map((key,j)=>{
        const side=b[key] ?? {};enter(`#${id}-${key}`,start+j*.3);
        return `<article id="${id}-${key}" class="comparison-card"><p class="eyebrow">${esc(side.label)}</p><h2>${esc(side.title)}</h2><p>${esc(side.description)}</p></article>`;
      }).join('')}</div>`;
    } else if(b.type==='stat') {
      const val=num(b.value,'value');
      inner=`<div id="${id}-content" class="stat-panel"><p class="eyebrow">${esc(b.label)}</p><div class="stat-line"><span id="${id}-value">0</span><span>${esc(b.suffix)}</span></div><p>${esc(b.description)}</p></div>`;
      enter(`#${id}-content`,start);
      tweens.push(`tl.to('#${id}-value',{innerText:${val},snap:{innerText:1},duration:1,ease:'power2.out'},${start+.15});`);
    } else if(b.type==='chart') {
      if(!Array.isArray(b.items)||b.items.length<2||b.items.length>6) throw new Error('Um gráfico precisa de 2 a 6 itens.');
      const unit=esc(b.unit ?? '');
      const hasLine=Array.isArray(b.line)&&b.line.length===b.items.length;
      const values=b.items.map((it,j)=>num(it.value,`chart.items[${j}].value`));
      const maxVal=Math.max(1,...values.map(v=>Math.abs(v)));
      const lineVals=hasLine?b.line.map((v,j)=>num(v,`chart.line[${j}]`)):[];
      const maxLine=hasLine?Math.max(1,...lineVals.map(v=>Math.abs(v))):1;
      const svgW=888,baseY=176,topY=34,plotH=baseY-topY;
      const slotW=(svgW-80)/b.items.length;
      const barW=Math.min(86,Math.max(38,Math.round(slotW*0.52)));
      const xAt=(j)=>Math.round(40+slotW*(j+0.5));
      const gridYs=[topY,Math.round(topY+plotH*0.5),baseY];
      const gridSVG=gridYs.map((gy,gIdx)=>`<line id="${id}-grid-${gIdx}" class="chart-grid" x1="24" y1="${gy}" x2="${svgW-24}" y2="${gy}"/>`).join('');
      const barsSVG=b.items.map((item,j)=>{
        const v=values[j];
        const barH=Math.max(6,Math.round((Math.max(0,v)/maxVal)*plotH));
        const barY=baseY-barH;
        const cx=xAt(j);
        const bx=Math.round(cx-barW/2);
        const fill=item.highlight?theme.accent:theme.secondary;
        const valColor=item.highlight?theme.accent:theme.foreground;
        const tBar=start+0.2+j*0.22;
        const tVal=tBar+0.32;
        tweens.push(`tl.fromTo('#${id}-bar-${j}',{attr:{y:${baseY},height:0}},{attr:{y:${barY},height:${barH}},duration:0.55,ease:'power2.out',immediateRender:false},${tBar});`);
        tweens.push(`tl.fromTo('#${id}-val-${j}',{opacity:0,y:8},{opacity:1,y:0,duration:0.28,ease:'power2.out',immediateRender:false},${tVal});`);
        assertions.push({kind:'appearsBy',selector:`#${id}-val-${j}`,bySec:Math.min(end,tVal+0.35)});
        return `<rect id="${id}-bar-${j}" x="${bx}" y="${baseY}" width="${barW}" height="0" rx="8" fill="${fill}"/><text id="${id}-val-${j}" class="chart-val" x="${cx}" y="${Math.max(20,barY-10)}" fill="${valColor}" opacity="0">${esc(v)}${unit}</text><text class="chart-xlabel" x="${cx}" y="206">${esc(item.label)}</text>`;
      }).join('');
      let lineSVG='';
      if(hasLine){
        const pts=lineVals.map((lv,j)=>[xAt(j),Math.round(baseY-(Math.max(0,lv)/maxLine)*(plotH*0.88))]);
        const pathD=pts.map(([x,y],j)=>`${j===0?'M':'L'} ${x} ${y}`).join(' ');
        const lineStart=start+0.35+b.items.length*0.18;
        const lineDur=Math.min(1.4,Math.max(0.55,(end-lineStart)*0.6));
        tweens.push(`tl.fromTo('#${id}-trend',{strokeDashoffset:1},{strokeDashoffset:0,duration:${lineDur},ease:'power2.out',immediateRender:false},${lineStart});`);
        pts.forEach(([x,y],j)=>{
          const dt=lineStart+(j/Math.max(1,pts.length-1))*lineDur;
          tweens.push(`tl.fromTo('#${id}-dot-${j}',{opacity:0,scale:0.4},{opacity:1,scale:1,duration:0.22,ease:'power2.out',immediateRender:false},${dt});`);
        });
        lineSVG=`<path id="${id}-trend" class="chart-trend" pathLength="1" d="${pathD}" fill="none" stroke="${theme.accent}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1" stroke-dashoffset="1"/>${pts.map(([x,y],j)=>`<circle id="${id}-dot-${j}" cx="${x}" cy="${y}" r="6" fill="${theme.accent}" stroke="${theme.background}" stroke-width="2" opacity="0"/>`).join('')}`;
      }
      enter(`#${id}-content`,start);
      gridYs.forEach((_,gIdx)=>tweens.push(`tl.fromTo('#${id}-grid-${gIdx}',{opacity:0},{opacity:0.55,duration:0.35,ease:'power2.out',immediateRender:false},${start+0.08+gIdx*0.07});`));
      inner=`<div id="${id}-content" class="chart-panel"><div class="chart-head"><p class="eyebrow">${esc(b.label ?? 'DADOS')}</p>${b.source?`<span class="chart-source">${esc(b.source)}</span>`:''}</div><svg class="chart-svg" viewBox="0 0 ${svgW} 220" data-layout-ignore>${gridSVG}<line x1="24" y1="${baseY}" x2="${svgW-24}" y2="${baseY}" stroke="${theme.secondary}" stroke-width="2"/>${barsSVG}${lineSVG}</svg></div>`;
    } else if(b.type==='tree') {
      if(!Array.isArray(b.branches)||b.branches.length<2||b.branches.length>3) throw new Error('Uma árvore de decisão precisa de 2 ou 3 ramos.');
      const count=b.branches.length;
      const svgW=888,svgH=74;
      const xs=count===2?[222,666]:[148,444,740];
      enter(`#${id}-content`,start);
      tweens.push(`tl.fromTo('#${id}-root',{opacity:0,scale:0.9},{opacity:1,scale:1,duration:${motion.entranceSeconds},ease:${js(motion.entranceEase)},immediateRender:false},${start+0.08});`);
      const pathsSVG=b.branches.map((br,j)=>{
        const bx=xs[j];
        const d=`M 444 0 L 444 34 L ${bx} 34 L ${bx} ${svgH}`;
        const stroke=br.highlight?theme.accent:theme.secondary;
        const tPath=start+0.28+j*0.2;
        const tCard=tPath+0.25;
        tweens.push(`tl.fromTo('#${id}-path-${j}',{strokeDashoffset:1},{strokeDashoffset:0,duration:0.48,ease:'power2.out',immediateRender:false},${tPath});`);
        tweens.push(`tl.fromTo('#${id}-branch-${j}',{opacity:0,y:${motion.risePixels}},{opacity:1,y:0,duration:${motion.entranceSeconds},ease:${js(motion.entranceEase)},immediateRender:false},${tCard});`);
        assertions.push({kind:'appearsBy',selector:`#${id}-branch-${j}`,bySec:Math.min(end,tCard+0.48)},{kind:'staysInFrame',selector:`#${id}-branch-${j}`});
        return `<path id="${id}-path-${j}" d="${d}" fill="none" stroke="${stroke}" stroke-width="${br.highlight?4:3}" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>`;
      }).join('');
      const cardsHTML=b.branches.map((br,j)=>`<article id="${id}-branch-${j}" class="tree-card ${br.highlight?'is-highlight':''}">${br.tag?`<span class="tree-tag">${esc(br.tag)}</span>`:''}<h3>${esc(br.title)}</h3>${br.description?`<p>${esc(br.description)}</p>`:''}</article>`).join('');
      inner=`<div id="${id}-content" class="tree-panel">${b.label?`<p class="eyebrow tree-eyebrow">${esc(b.label)}</p>`:''}<div id="${id}-root" class="tree-root">${esc(b.root)}</div><svg class="tree-svg" viewBox="0 0 ${svgW} ${svgH}" data-layout-ignore>${pathsSVG}</svg><div class="tree-branches tree-cols-${count}">${cardsHTML}</div></div>`;
    } else if(b.type==='emphasis') {
      const markId=`${id}-mark`;
      const hasHighlight=Boolean(b.highlight && String(b.text ?? '').toLowerCase().includes(String(b.highlight).trim().toLowerCase()));
      const headlineHTML=renderHighlightedText(b.text,b.highlight,markId);
      enter(`#${id}-content`,start);
      tweens.push(`tl.fromTo('#${id}-text',{clipPath:'inset(0 100% 0 0)',opacity:0},{clipPath:'inset(0 0% 0 0)',opacity:1,duration:0.55,ease:'power3.out',immediateRender:false},${start+0.12});`);
      if(hasHighlight){
        const markAt=num(b.highlightAt ?? (start+0.48),'highlightAt');
        tweens.push(`tl.fromTo('#${markId}',{'--hf-highlight-scale':0,color:${js(theme.foreground)}},{'--hf-highlight-scale':1,color:${js(theme.background)},duration:0.35,ease:'power2.out',immediateRender:false},${markAt});`);
      }
      if(b.note) enter(`#${id}-note`,start+0.34);
      assertions.push({kind:'appearsBy',selector:`#${id}-text`,bySec:Math.min(end,start+0.7)},{kind:'staysInFrame',selector:`#${id}-text`});
      inner=`<div id="${id}-content" class="emphasis-panel">${b.label?`<p class="eyebrow">${esc(b.label)}</p>`:''}<h2 id="${id}-text" class="emphasis-headline">${headlineHTML}</h2>${b.note?`<p id="${id}-note" class="emphasis-note">${esc(b.note)}</p>`:''}</div>`;
    } else throw new Error(`Tipo de bloco desconhecido: ${b.type}`);
    if(end<duration) tweens.push(`tl.to('#${id}-inner',{opacity:0,scale:${motion.exitScale},duration:${motion.exitSeconds},ease:${js(motion.exitEase)}},${Math.max(start,end-motion.exitSeconds)});`);
    cards+=`<section id="${id}" class="visual-clip clip" data-start="${start}" data-duration="${end-start}" data-track-index="${i+2}"><div id="${id}-inner" class="visual-inner">${inner}</div></section>`;
  }
  const captions=Array.isArray(c.captions)?c.captions:[];
  let captionHTML='';
  for(const [i,phrase] of captions.entries()) {
    const words=phrase.words ?? [];
    if(!words.length) continue;
    const start=num(words[0].start,'caption.start');
    const end=Math.min(duration,num(phrase.end ?? words.at(-1).end,'caption.end'));
    if(start<0 || end<=start || start>=duration) throw new Error('Legenda com tempos inválidos.');
    captionHTML+=`<div id="caption-group-${i}" class="caption clip" data-start="${start}" data-duration="${end-start}" data-track-index="20" data-track-kind="captions"><p>${words.map((w,j)=>`<span id="caption-${i}-${j}" class="caption-word hf-inline-highlight">${esc(w.word.trim())}</span>`).join(' ')}</p></div>`;
    for(const [j,w] of words.entries()) {
      const t=num(w.start,'word.start'),e=Math.min(end,num(w.end,'word.end'));
      if(t<start||e<t||t>=end) throw new Error('Palavra fora do intervalo da legenda.');
      tweens.push(`tl.set('#caption-${i}-${j}',{'--hf-highlight-scale':1,color:${js(theme.background)}},${t});`);
      tweens.push(`tl.set('#caption-${i}-${j}',{'--hf-highlight-scale':0,color:${js(theme.foreground)}},${e});`);
    }
  }
  let media='';
  if(c.recording) {
    const fit=c.layout?.fit ?? 'contain';
    if(!['contain','cover'].includes(fit)) throw new Error('fit deve ser contain ou cover.');
    const pos=c.layout?.objectPosition ?? '50% 50%';
    if(!/^\d+(?:\.\d+)?% \d+(?:\.\d+)?%$/.test(pos)) throw new Error('objectPosition deve ter dois percentuais.');
    media=`<video id="recording" class="clip recording" ${c.layout.recordingFrame?'data-layout-allow-overflow':''} src="${safeAsset(c.recording)}" playsinline data-start="0" data-duration="${duration}" data-track-index="0" ${c.audio?'muted':'data-has-audio="true" data-volume="1"'} style="object-fit:${fit};object-position:${pos};${recordingStyle(c.layout)}"></video>`;
  } else {
    media=`<div class="placeholder"><div class="viewfinder" data-layout-ignore><svg viewBox="0 0 120 120" aria-hidden="true"><rect x="20" y="33" width="62" height="54" rx="12"/><path d="M82 50l22-12v44L82 70"/></svg></div><p class="placeholder-title">Sua gravação<span>entra aqui.</span></p><p class="placeholder-note">Enquadramento aprovado como padrão.</p><p class="demo-label">DEMONSTRAÇÃO · VOZ SINTÉTICA</p></div>`;
  }
  if(c.audio) media+=`<audio id="narration" src="${safeAsset(c.audio)}" data-start="0" data-duration="${Math.min(duration,num(c.audioDuration ?? duration,'audioDuration'))}" data-track-index="1" data-volume="1"></audio>`;
  const lines=(c.titleLines ?? ['Sua fala','ganha forma.']).map((line,i)=>`<span id="title-${i}" class="title-line ${i===1?'accent':''}">${esc(line)}</span>`).join('');
  (c.titleLines ?? ['Sua fala','ganha forma.']).forEach((_,i)=>{
    if(c.motion?.titleReveal==='wipe') {
      tweens.unshift(`tl.fromTo('#title-${i}',{clipPath:'inset(0 100% 0 0)',opacity:0},{clipPath:'inset(0 0% 0 0)',opacity:1,duration:${motion.entranceSeconds},ease:${js(motion.entranceEase)},immediateRender:false},${.05+i*.14});`);
    } else {
      tweens.unshift(`tl.fromTo('#title-${i}',{y:${motion.risePixels},opacity:0},{y:0,opacity:1,duration:${motion.entranceSeconds},ease:${js(motion.entranceEase)},immediateRender:false},${.05+i*.12});`);
    }
  });
  tweens.push(`tl.fromTo('#timeline-progress',{scaleX:0},{scaleX:1,duration:${duration},ease:'none'},0);`);
  const html=`<!doctype html>
<html lang="pt-BR" data-resolution="portrait"><head><meta charset="UTF-8"><meta name="viewport" content="width=1080,height=1920"><title>${esc(c.name ?? 'Vídeos · template')}</title><script src="assets/vendor/gsap.min.js"></script><style>
@font-face{font-family:Manrope;src:url('assets/fonts/Manrope.ttf') format('truetype');font-weight:200 800;font-display:block}
*{box-sizing:border-box}html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background:${theme.background};color:${theme.foreground};font-family:Manrope,sans-serif}
#root{position:relative;width:100%;height:100%;overflow:hidden;background:${theme.background}}
.top-panel{position:absolute;inset:0 0 auto;height:${split}px;padding:60px 64px;background:${theme.background};overflow:hidden}
.masthead{display:flex;justify-content:space-between;align-items:center;font-size:24px;font-weight:650;letter-spacing:3px;color:${theme.secondary};border-bottom:2px solid #414940;padding-bottom:28px}
.masthead small{font-size:21px;letter-spacing:2px;color:${theme.foreground}}
.heading{position:absolute;top:236px;left:64px;right:64px}
.heading h1{margin:0;font-size:114px;line-height:1.09;letter-spacing:-4.8px;font-weight:800}.title-line{display:block;width:100%;opacity:0}.accent{color:${theme.accent}}
.subtitle{position:absolute;top:-70px;left:0;right:0;margin:0;font-size:23px;font-weight:700;letter-spacing:2.5px;line-height:1.4;color:${theme.secondary}}
.visual-clip{position:absolute;left:64px;right:64px;top:535px;height:350px}.visual-inner{width:100%;height:100%}
.process{height:100%;display:grid;gap:22px;grid-template-rows:repeat(3,101px);position:relative}.process-line{display:none}
.process-card{position:relative;min-width:0;height:101px;padding:16px 28px;background:rgba(165,195,179,.07);border:2px solid rgba(165,195,179,.4);border-radius:22px;overflow:hidden;opacity:0;display:grid;grid-template-columns:35px 1fr;column-gap:28px}
.card-number{grid-row:1/3;align-self:center;font-size:25px;font-weight:750;color:${theme.accent}}
.process-card h2{font-size:33px;letter-spacing:-.8px;margin:0;font-weight:650;line-height:1.2}.process-card p{font-size:20px;line-height:1.4;margin:0;color:${theme.secondary}}
.card-progress{position:absolute;left:91px;right:28px;bottom:9px;height:2px;background:${theme.accent};transform-origin:left center}
.words-panel,.stat-panel{padding:30px 36px;background:#252c28;border:2px solid #455346;border-radius:24px;height:316px;opacity:0}.eyebrow{font-size:23px;font-weight:700;letter-spacing:2px;margin:0 0 20px;color:${theme.accent}}
.words-panel h2{font-size:63px;letter-spacing:-2px;line-height:1.15;margin:0 0 24px}.words-panel>p:last-child,.stat-panel>p:last-child{font-size:30px;line-height:1.4;margin:0;color:${theme.foreground}}
.comparison{display:flex;gap:22px;height:316px}.comparison-card{flex:1;min-width:0;padding:30px;background:#252c28;border:2px solid #455346;border-radius:24px;opacity:0}.comparison-card h2{font-size:42px;margin:0 0 20px;line-height:1.2;letter-spacing:-1px}.comparison-card>p:last-child{font-size:27px;line-height:1.4;margin:0}.stat-line{display:flex;gap:12px;font-size:98px;line-height:1.1;letter-spacing:-4px;font-weight:800;margin-bottom:10px;color:${theme.accent}}
.chart-panel{padding:24px 32px;background:#252c28;border:2px solid #455346;border-radius:24px;height:336px;opacity:0;display:flex;flex-direction:column;justify-content:space-between}.chart-head{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:4px}.chart-head .eyebrow{margin:0}.chart-source{font-size:18px;font-weight:600;color:${theme.secondary}}.chart-svg{width:100%;height:224px;overflow:visible}.chart-grid{stroke:#455346;stroke-width:1.5}.chart-val{font-size:21px;font-weight:800;text-anchor:middle}.chart-xlabel{font-size:20px;font-weight:700;fill:${theme.secondary};text-anchor:middle}
.tree-panel{padding:20px 28px;background:#252c28;border:2px solid #455346;border-radius:24px;height:344px;opacity:0;display:flex;flex-direction:column;align-items:center}.tree-eyebrow{margin:0 0 10px;align-self:flex-start}.tree-root{padding:10px 26px;border:2px solid ${theme.accent};border-radius:16px;background:${theme.background};font-size:25px;font-weight:750;color:${theme.foreground};text-align:center;opacity:0}.tree-svg{width:100%;height:60px;display:block;flex-shrink:0}.tree-branches{width:100%;display:grid;gap:18px;flex:1;align-items:stretch}.tree-cols-2{grid-template-columns:repeat(2,1fr)}.tree-cols-3{grid-template-columns:repeat(3,1fr)}.tree-card{min-width:0;padding:12px 18px;border-radius:18px;border:2px solid rgba(165,195,179,.4);background:rgba(165,195,179,.07);opacity:0;display:flex;flex-direction:column;justify-content:center;gap:4px}.tree-card.is-highlight{border-color:${theme.accent};background:rgba(238,198,109,.12)}.tree-tag{font-size:15px;font-weight:800;letter-spacing:1.5px;color:${theme.accent};text-transform:uppercase}.tree-card h3{margin:0;font-size:25px;font-weight:750;line-height:1.2;letter-spacing:-.5px;color:${theme.foreground}}.tree-card p{margin:0;font-size:18px;line-height:1.35;color:${theme.secondary}}
.emphasis-panel{padding:32px 38px;background:#252c28;border:2px solid #455346;border-radius:24px;height:336px;opacity:0;display:flex;flex-direction:column;justify-content:center}.emphasis-headline{margin:0 0 16px;font-size:50px;line-height:1.18;letter-spacing:-1.5px;font-weight:800;color:${theme.foreground};opacity:0}.emphasis-mark{--hf-highlight-scale:0;display:inline;padding:0 8px;border-radius:8px;background-image:linear-gradient(${theme.accent},${theme.accent});background-repeat:no-repeat;background-size:calc(var(--hf-highlight-scale)*100%) 100%}.emphasis-note{margin:0;font-size:26px;line-height:1.4;color:${theme.secondary};opacity:0}
.footer-note{position:absolute;left:64px;right:64px;bottom:82px;font-size:26px;line-height:1.4;color:${theme.secondary}}
.lower-panel{position:absolute;left:0;right:0;top:${split}px;bottom:0;background:#242d29;overflow:hidden}.lower-panel:after{content:"";position:absolute;top:0;left:0;right:0;height:2px;background:${theme.accent};z-index:6;pointer-events:none}
.recording{position:absolute;inset:0;width:100%;height:100%}
.placeholder{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background-image:radial-gradient(#4a584c 1.4px,transparent 1.4px);background-size:32px 32px}
.viewfinder{width:140px;height:140px;border:2px solid #60725f;border-radius:32px;display:grid;place-items:center;margin-bottom:35px}.viewfinder svg{width:90px;height:90px;fill:none;stroke:${theme.secondary};stroke-width:4}
.placeholder-title{font-size:65px;font-weight:700;letter-spacing:-2px;text-align:center;line-height:1.15;margin:0}.placeholder-title span{display:block;color:${theme.secondary}}.placeholder-note{font-size:27px;color:${theme.foreground};margin:25px 0 0}.demo-label{position:absolute;bottom:66px;font-size:22px;letter-spacing:2px;color:${theme.secondary};margin:0}
.caption{position:absolute;left:75px;right:110px;top:28px;min-height:82px;display:flex;justify-content:center;align-items:flex-start;z-index:5}.caption p{width:100%;margin:0;padding:12px 18px;background:${theme.background};border:2px solid rgba(165,195,179,.4);border-radius:14px;text-align:center;font-size:37px;font-weight:800;line-height:1.5;letter-spacing:-.6px;color:${theme.foreground}}
.hf-inline-highlight{--hf-highlight-scale:0;position:relative;display:inline;border-radius:4px;background-image:linear-gradient(${theme.accent},${theme.accent});background-repeat:no-repeat;background-size:calc(var(--hf-highlight-scale)*100%) 100%}
.timeline-track{position:absolute;bottom:0;left:0;right:0;height:5px;background:#374139;z-index:8}.timeline-progress{height:100%;width:100%;background:${theme.accent};transform-origin:left center}
</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="${duration}" data-width="1080" data-height="1920">
<div class="top-panel"><div class="masthead"><span>${esc(c.series ?? 'VÍDEOS / MODELO 01')}</span><small>${esc(c.badge ?? 'TELA DIVIDIDA')}</small></div><div class="heading"><h1>${lines}</h1><p class="subtitle">${esc(c.subtitle ?? 'Uma ideia por vez. No tempo da sua explicação.')}</p></div>${cards}<p class="footer-note">${esc(c.footer ?? 'Gravação, transcrição e cenas no mesmo ritmo.')}</p></div>
<div class="lower-panel">${media}${captionHTML}</div><div class="timeline-track" data-layout-ignore><div id="timeline-progress" class="timeline-progress"></div></div>
</div><script>
const tl=gsap.timeline({paused:true});
${tweens.join('\n')}
window.__timelines=window.__timelines||{};
window.__timelines['main']=tl;
</script></body></html>`;
  // Keep the Studio's main composition thin. The split screen owns its scene
  // timeline, while HyperFrames handles seeking and media in the mounted scene.
  const styles=html.match(/<style>([\s\S]*?)<\/style>/)[1];
  const sceneStyles=styles.replace(/@font-face\{[^}]+\}/,'').replace(/html,body\{[^}]+\}/,'');
  const body=html.match(/<body>([\s\S]*?)<\/body>/)[1]
    .replace('data-composition-id="main"','data-composition-id="split-screen"')
    .replace("window.__timelines['main']=tl;","window.__timelines['split-screen']=tl;");
  const scene=`<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"></head><body><template><style>${sceneStyles}</style>${body}</template></body></html>`;
  fs.mkdirSync(path.join(project,'compositions'),{recursive:true});
  fs.writeFileSync(path.join(project,'compositions','split-screen.html'),scene);
  fs.writeFileSync(path.join(project,'index.html'),`<!doctype html><html lang="pt-BR" data-resolution="portrait"><head><meta charset="UTF-8"><title>${esc(c.name)}</title><script src="assets/vendor/gsap.min.js"></script><style>@font-face{font-family:Manrope;src:url('assets/fonts/Manrope.ttf') format('truetype');font-weight:200 800;font-display:block}*{box-sizing:border-box}html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background:${theme.background};color:${theme.foreground};font-family:Manrope,sans-serif}#root{position:relative;width:1080px;height:1920px;overflow:hidden}</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="${duration}" data-width="1080" data-height="1920"><div id="split-screen" data-composition-id="split-screen" data-composition-src="compositions/split-screen.html" data-start="0" data-duration="${duration}" data-track-index="0" data-width="1080" data-height="1920" style="position:absolute;inset:0"></div></div><script>window.__timelines=window.__timelines||{};window.__timelines['main']=gsap.timeline({paused:true});</script></body></html>`);
  fs.writeFileSync(path.join(project,'index.motion.json'),JSON.stringify({duration,assertions},null,2)+'\n');
  return {duration,blocks:blocks.length,captions:captions.length};
}

export function groupWords(transcript,duration) {
  const words=(transcript.segments ?? []).flatMap(s=>s.words ?? []).filter(w=>w.word?.trim() && w.start<duration);
  const groups=[];let current=[];
  for(const w of words) {
    current.push({word:w.word.trim(),start:Number(w.start),end:Math.min(duration,Number(w.end))});
    if(current.length===4 || /[.!?]$/.test(w.word.trim())){groups.push({words:current});current=[];}
  }
  if(current.length) groups.push({words:current});
  for(let i=0;i<groups.length;i++) groups[i].end=Math.min(duration,groups[i+1]?.words[0].start ?? duration,groups[i].words.at(-1).end+.16);
  return groups;
}
