import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {build,groupWords} from './layout.mjs';
import {writeDirection} from './direction.mjs';
import {analyzeRhythm} from './rhythm_qa.mjs';
import {estimateBpm} from './beat_grid.mjs';
import {syncInspirations, CATALOG_SOURCE} from './inspirations.mjs';
import {autoFrameProject} from './auto_frame.mjs';
import {syncStudio,detectStudioEdits,recordBuildState} from './sync_studio.mjs';
import {prepProjectMedia} from './media_prep.mjs';
import {runDoctor} from './doctor.mjs';
import {listBrands,applyBrandToProject} from './brands.mjs';
import {draftScenesForProject} from './draft_scenes.mjs';
import {cutoutProjectRecording} from './person_cutout.mjs';
import {estimateProjectCost,formatCostReport} from './cost_estimate.mjs';
import {parseVslAvatarArgs,runVslAvatar,writeScriptCaptions,whisperWords,runQaPremium} from './vsl_avatar.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const args=process.argv.slice(2),command=args.shift() ?? 'help';
const read=(file)=>JSON.parse(fs.readFileSync(file,'utf8'));
const write=(file,obj)=>fs.writeFileSync(file,JSON.stringify(obj,null,2)+'\n');
const run=(bin,params,cwd=root)=>{
 const r=spawnSync(bin,params,{cwd,stdio:'inherit'});
 if(r.error) throw r.error;
 if(r.status!==0) throw new Error(`${bin} terminou com código ${r.status}.`);
};
const capture=(bin,params)=>{
 const r=spawnSync(bin,params,{encoding:'utf8',maxBuffer:8*1024*1024});
 if(r.error) throw r.error;
 if(r.status!==0) throw new Error(r.stderr.trim()||`${bin} falhou.`);
 return r.stdout;
};
const slug=(name)=>{if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name ?? ''))throw new Error('Use um nome sem espaços, como meu-primeiro-video.');return name;};
const project=(name='template')=>{
 const dir=name==='template'?path.join(root,'template'):path.join(root,'videos',slug(name));
 if(!fs.existsSync(path.join(dir,'video.json'))) throw new Error(`Projeto não encontrado: ${name}`);
 return dir;
};
const hf=path.join(root,'node_modules','.bin','hyperframes');
const rebuild=(dir,opts={})=>{
 if(!opts.noSync){
   const det=detectStudioEdits(dir);
   if(det.hasEdits){
     const synced=syncStudio(dir);
     if(synced.changed){
       console.log(`Sincronização automática do Studio (${det.reason}):`);
       synced.changes.forEach(ch=>console.log(`  * ${ch}`));
       if(synced.backupPath) console.log(`  Backup: ${synced.backupPath}`);
     }
   }
 }
 // legendas.json é a fonte das legendas: o build copia para video.json.captions.
 const captionsFile=path.join(dir,'legendas.json');
 if(fs.existsSync(captionsFile)){
   const videoJson=path.join(dir,'video.json');
   const c=read(videoJson);const fromFile=read(captionsFile).captions ?? [];
   if(Array.isArray(c.captions) && c.captions.length && JSON.stringify(c.captions)!==JSON.stringify(fromFile)){
     const workDir=path.join(dir,'work');fs.mkdirSync(workDir,{recursive:true});
     const backup=path.join(workDir,`video-before-captions-${new Date().toISOString().replace(/[:.]/g,'-')}.json`);
     fs.copyFileSync(videoJson,backup);
     console.warn(`Aviso: as legendas de video.json diferem de legendas.json e foram substituídas (legendas.json é a fonte).\n  Backup: ${backup}`);
   }
   c.captions=fromFile;
   write(videoJson,c);
 }
 const res=build(dir);
 recordBuildState(dir);
 return res;
};

try {
 if(command==='new') {
   const name=slug(args[0]),source=args[1] && path.resolve(args[1]);
   if(!source||!fs.statSync(source).isFile())throw new Error('Informe o nome do vídeo e o caminho da sua gravação.');
   const dest=path.join(root,'videos',name);
   if(fs.existsSync(dest))throw new Error('Esse projeto já existe. Escolha outro nome para preservar os arquivos.');
   const probe=JSON.parse(capture('ffprobe',['-v','error','-show_format','-show_streams','-of','json',source]));
   if(!probe.streams.some(s=>s.codec_type==='video'))throw new Error('O arquivo precisa conter vídeo.');
   let duration=Number(probe.format.duration);
   if(!Number.isFinite(duration)||duration<=0)throw new Error('Não foi possível medir a duração da gravação.');
   fs.cpSync(path.join(root,'template'),dest,{recursive:true,filter:p=>!p.split(path.sep).some(x=>['.hyperframes','work','exports'].includes(x))});
   for(const d of ['work','exports'])fs.mkdirSync(path.join(dest,d),{recursive:true});
   fs.copyFileSync(source,path.join(dest,'assets','gravacao-original'+path.extname(source).toLowerCase()));
   const sourceVideo=probe.streams.find(s=>s.codec_type==='video');
   const hdr=['arib-std-b67','smpte2084'].includes(sourceVideo.color_transfer);
   // HDR para SDR: VideoToolbox no macOS; zscale + tonemap (libzimg) nos demais sistemas.
   const ffFilters=hdr?capture('ffmpeg',['-hide_banner','-filters']):'';
   const hasFilter=(name)=>new RegExp(`\\s${name}\\s`).test(ffFilters);
   const hdrMethod=!hdr?null:(process.platform==='darwin' && hasFilter('scale_vt'))?'videotoolbox':(hasFilter('zscale') && hasFilter('tonemap'))?'zscale':null;
   if(hdr && !hdrMethod) throw new Error('Esta gravação é HDR. A conversão HDR para SDR precisa do VideoToolbox (macOS) ou de um ffmpeg com os filtros zscale e tonemap. O original foi preservado.');
   const inputOptions=hdrMethod==='videotoolbox'?['-hwaccel','videotoolbox','-hwaccel_output_format','videotoolbox_vld']:[];
   const hdrPrimaries=sourceVideo.color_primaries && sourceVideo.color_primaries!=='unknown'?sourceVideo.color_primaries:'bt2020';
   const hdrMatrix=sourceVideo.color_space && sourceVideo.color_space!=='unknown'?sourceVideo.color_space:'bt2020nc';
   const hdrRange=sourceVideo.color_range==='pc'?'pc':'tv';
   const filter=hdrMethod==='videotoolbox'
     ?`scale_vt=color_matrix=bt709:color_primaries=bt709:color_transfer=bt709,hwdownload,format=${sourceVideo.pix_fmt.includes('10')?'p010le':'nv12'},format=yuv420p,fps=60`
     :hdrMethod==='zscale'
       ?`setparams=color_primaries=${hdrPrimaries}:color_trc=${sourceVideo.color_transfer}:colorspace=${hdrMatrix}:range=${hdrRange},zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,fps=60`
       :'fps=60';
   const colorOptions=hdr?['-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709']:[];
   run('ffmpeg',['-n','-hide_banner','-loglevel','error',...inputOptions,'-i',source,'-map','0:v:0','-map','0:a?','-vf',filter,'-c:v','libx264','-preset','fast','-crf','18','-g','30','-keyint_min','30','-sc_threshold','0','-pix_fmt','yuv420p',...colorOptions,'-c:a','aac','-b:a','192k','-movflags','+faststart',path.join(dest,'assets','gravacao.mp4')]);
   const originalDuration=duration;
   duration=Number(JSON.parse(capture('ffprobe',['-v','error','-show_entries','format=duration','-of','json',path.join(dest,'assets','gravacao.mp4')])).format.duration);
   const c=read(path.join(dest,'video.json'));
   c.name=name;c.duration=duration;c.recording='assets/gravacao.mp4';c.audio=null;c.badge='SEU VÍDEO';
   c.composition='scenes';
   c.titleLines=['Sua próxima','explicação.'];c.subtitle='Defina as cenas a partir da sua fala.';c.blocks=[];c.captions=[];
   c.scenes=[{type:'hook',start:0,end:Number(duration.toFixed(3)),eyebrow:'RASCUNHO',lines:[{text:'Defina as cenas',at:0.2},{text:'a partir da fala.',at:Math.min(1.0,Math.max(0.4,duration/2)),accent:true}]}];
   c.punch={origin:'48% 42%',scale:1.09};c.punchIns=[];
   c.captionStyle={maxWords:3,maxChars:24,fontSize:48,pause:0.3,keywords:[]};
   c.demo=false;
   const oIdx=args.indexOf('--orientacao');
   const orientacao=oIdx!==-1?args[oIdx+1]:args.find(x=>x.startsWith('--orientacao='))?.split('=')[1];
   if(orientacao && !['portrait','landscape'].includes(orientacao)) throw new Error('--orientacao deve ser portrait ou landscape.');
   // O recordingFrame do template é do painel vertical; em 16:9 a gravação ocupa a coluna ou o quadro.
   if(orientacao==='landscape'){const {recordingFrame,...rest}=c.layout??{};c.layout={...rest,orientation:'landscape',fit:'cover',objectPosition:'50% 40%'};}
   write(path.join(dest,'video.json'),c);
   write(path.join(dest,'legendas.json'),{reviewed:false,language:'pt-BR',captions:[]});
   for(const file of ['transcricao-original.json','transcricao.txt']) fs.rmSync(path.join(dest,file),{force:true});
   fs.writeFileSync(path.join(dest,'STORYBOARD.md'),`# ${name}\n\nPlano pendente da transcrição e revisão da gravação.\n`);
   fs.writeFileSync(path.join(dest,'assets','MEDIA.md'),`# Mídia\n\nGravação recebida: assets/gravacao-original${path.extname(source).toLowerCase()}.\nCópia normalizada: assets/gravacao.mp4.\nA fala e os dados das cenas devem vir desta gravação.\n`);
   write(path.join(dest,'plano.json'),{status:'rascunho',approved:false,duration,scenes:[],notes:'Apresentar plano de cenas para aprovação antes de implementar animações sobre a gravação.'});
   write(path.join(dest,'source.json'),{originalFile:path.basename(source),originalDuration,duration,importedAt:new Date().toISOString(),hasAudio:probe.streams.some(s=>s.codec_type==='audio'),sourceTransfer:sourceVideo.color_transfer,hdrToSdr:hdr,hdrMethod,normalization:`H.264, 60 fps, áudio original transcodificado uma vez${hdr?`, HDR para SDR BT.709 via ${hdrMethod==='videotoolbox'?'VideoToolbox':'zscale + tonemap (hable)'}`:''}`});
   const meta=read(path.join(dest,'meta.json'));meta.name=name;meta.id=`video-${name}`;write(path.join(dest,'meta.json'),meta);
   fs.writeFileSync(path.join(dest,'BRIEF.md'),`---\nworkflow: general-video\nflow: automation\nstoryboard: yes\n---\n\n# ${name}\n\nGravação original preservada. Tela dividida, animações acima e gravação abaixo. Planejar com transcrição real, sem inventar conteúdo. Sem Arcads. Aprovar plano e enquadramento antes de implementar.\n`);
   if(orientacao!=='landscape') try {
     const af=autoFrameProject(dest);
     console.log(`Enquadramento automático (${af.detection.method}): ${af.framing.recordingFrame.width}x${af.framing.recordingFrame.height} em (${af.framing.recordingFrame.x}, ${af.framing.recordingFrame.y}), punch ${af.framing.punchOrigin}.`);
   } catch(afErr) {
     console.warn(`Aviso no enquadramento automático: ${afErr.message}`);
   }
   const restNew=args.slice(2);
   const bIdx=restNew.indexOf('--brand');
   const brandArg=bIdx!==-1?restNew[bIdx+1]:restNew.find(a=>a.startsWith('--brand='))?.split('=')[1];
   if(brandArg){
     const applied=applyBrandToProject(root,dest,brandArg);
     console.log(`Brand Kit aplicado: ${applied.brand.name} (${applied.brand.id})`);
   }
   build(dest);recordBuildState(dest);console.log(`Vídeo importado em ${dest}\nPróximo passo: npm run transcribe -- ${name}`);
 } else if(command==='transcribe') {
   const dir=project(args[0]);const c=read(path.join(dir,'video.json'));
   if(!c.recording)throw new Error('Este projeto não tem uma gravação real.');
   // Projeto de roteiro (vsl-avatar): a legenda vem do texto exato; o Whisper só refina tempos.
   if(fs.existsSync(path.join(dir,'vsl-blocos.json')) && !args.includes('--forcar'))throw new Error(`Este projeto veio de um roteiro e as legendas usam o texto exato dele. Para refinar os tempos com o Whisper sem trocar o texto: npm run captions:script -- ${args[0]} --whisper. Para transcrever mesmo assim: acrescente --forcar.`);
   const model=args.slice(1).find(a=>a!=='--forcar') ?? 'small';
   if(!['tiny','base','small','medium','large-v3','turbo'].includes(model))throw new Error('Modelo de Whisper desconhecido.');
   fs.mkdirSync(path.join(dir,'work'),{recursive:true});
   const wav=path.join(dir,'work','audio.wav');
   run('ffmpeg',['-y','-hide_banner','-loglevel','error','-i',path.join(dir,c.recording),'-vn','-ac','1','-ar','16000',wav]);
   run('whisper',[wav,'--model',model,'--language','Portuguese','--word_timestamps','True','--output_format','json','--output_dir',path.join(dir,'work'),'--fp16','False']);
   const transcript=read(path.join(dir,'work','audio.json'));
   write(path.join(dir,'transcricao-original.json'),transcript);
   c.captions=groupWords(transcript,c.duration);write(path.join(dir,'video.json'),c);
   write(path.join(dir,'legendas.json'),{reviewed:false,language:'pt-BR',captions:c.captions});
   fs.writeFileSync(path.join(dir,'transcricao.txt'),transcript.text.trim()+'\n');
   const dirStats=writeDirection(dir);
   console.log('Transcrição concluída. Revise transcricao.txt, legendas.json e DIRECAO.md antes da montagem.', dirStats);
 } else if(command==='build') {
   const dir=project(args[0]);
   const rest=args.slice(1);
   const noSync=rest.includes('--no-sync');
   const szArg=rest.find(a=>a==='--safe-zones'||a.startsWith('--safe-zones='));
   if(szArg) process.env.HF_SAFE_ZONES=szArg.includes('=')?szArg.split('=')[1]:'all';
   console.log(rebuild(dir,{noSync}));
 } else if(command==='sync') {
   const dir=project(args[0]);
   const dryRun=args.slice(1).includes('--dry-run');
   const res=syncStudio(dir,{dryRun});
   if(!res.changed){
     console.log(`Nenhuma alteração pendente do Studio para transferir (${res.detectionReason}).`);
   } else {
     console.log(`${dryRun?'Prévia de sincronização (--dry-run)':'Sincronização do Studio concluída'}:`);
     res.changes.forEach(ch=>console.log(`  * ${ch}`));
     if(res.backupPath) console.log(`Backup salvo em: ${res.backupPath}`);
   }
 } else if(command==='cutout-auto') {
   const dir=project(args[0]);
   const rest=args.slice(1);
   const getFlag=(f)=>{const i=rest.indexOf(f);return i!==-1?rest[i+1]:undefined;};
   const res=cutoutProjectRecording(dir,{
     start:getFlag('--start'),
     duration:getFlag('--duration'),
     fps:Number(getFlag('--fps') ?? 30),
     quality:Number(getFlag('--quality') ?? 1),
   });
   console.log(`Recorte automático (${res.method ?? 'segmentação'}) concluído: ${res.relativePath} (${res.frames} quadros, ${res.width}x${res.height}, ${res.duration}s).`);
 } else if(command==='draft-scenes') {
   const dir=project(args[0]);
   const dryRun=args.slice(1).includes('--dry-run');
   const res=draftScenesForProject(dir,{dryRun});
   console.log(`${dryRun?'Prévia de rascunho (--dry-run)':'Rascunho de cenas gerado'} em ${args[0]}: ${res.sceneCount} cenas (${res.uniqueTypes.join(', ')}), ${res.punchIns} punch-ins, ${res.keywords} palavras-chave.`);
   if(res.backupPath) console.log(`  Backup salvo em: ${res.backupPath}`);
   if(!dryRun) console.log(`  Rode: npm run build -- ${args[0]} && npm run qa:rhythm -- ${args[0]}`);
 } else if(command==='brand-list') {
   const all=listBrands(root);
   if(!all.length) console.log('Nenhum Brand Kit encontrado em brands/.');
   else {
     console.log(`Brand Kits disponíveis (${all.length}):`);
     all.forEach(b=>console.log(`  * ${b.id.padEnd(16)} ${b.name} | fundo ${b.theme.background}, destaque ${b.theme.accent}, áudio ${b.audioPreset}`));
   }
 } else if(command==='brand-apply') {
   const dir=project(args[0]);
   const brandId=args[1];
   if(!brandId) throw new Error('Informe o projeto e o Brand Kit: npm run brand:apply -- <projeto> <brand>');
   const dryRun=args.slice(2).includes('--dry-run');
   const res=applyBrandToProject(root,dir,brandId,{dryRun});
   console.log(`${dryRun?'Prévia de Brand Kit (--dry-run)':'Brand Kit aplicado'}: ${res.brand.name} (${res.brand.id}) em ${res.project}`);
   console.log(`  Tema: fundo ${res.brand.theme.background}, texto ${res.brand.theme.foreground}, destaque ${res.brand.theme.accent}, secundário ${res.brand.theme.secondary}`);
   if(!dryRun) console.log(`  Rode: npm run build -- ${args[0]}`);
 } else if(command==='media-prep') {
   const dir=project(args[0]);
   const srcFile=args[1];
   if(!srcFile) throw new Error('Informe o projeto e o caminho do vídeo: npm run media:prep -- <projeto> <arquivo> [--name nome] [--fps 30] [--keep-audio]');
   const rest=args.slice(2);
   const getFlag=(flag)=>{const idx=rest.indexOf(flag);return idx!==-1?rest[idx+1]:undefined;};
   const res=prepProjectMedia(dir,srcFile,{
     name:getFlag('--name'),
     fps:Number(getFlag('--fps') ?? 30),
     gop:Number(getFlag('--gop') ?? 15),
     subdir:getFlag('--subdir') ?? 'broll',
     keepAudio:rest.includes('--keep-audio'),
   });
   console.log(`Mídia preparada para render determinístico: ${res.relativePath}`);
   console.log(`  ${res.width}x${res.height} · ${res.fps} fps · ${res.duration}s · GOP ${res.gop} (maior intervalo keyframe: ${res.maxKeyframeGapSec ?? 'n/d'}s)`);
 } else if(command==='frame-auto') {
   const dir=project(args[0]);
   const dryRun=args.slice(1).includes('--dry-run');
   const af=autoFrameProject(dir,{dryRun});
   console.log(`${dryRun?'Prévia de enquadramento (--dry-run)':'Enquadramento automático aplicado'} (${af.detection.method}, rosto ${af.detection.detected?'detectado':'por fallback'}):`);
   console.log(`  Vídeo: ${af.sourceVideo.width}x${af.sourceVideo.height} (${af.sourceVideo.duration}s)`);
   console.log(`  recordingFrame: ${af.framing.recordingFrame.width}x${af.framing.recordingFrame.height}, x=${af.framing.recordingFrame.x}, y=${af.framing.recordingFrame.y} (zoom ${af.framing.zoomFactor}x)`);
   console.log(`  punch.origin: ${af.framing.punchOrigin}`);
   if(!dryRun) console.log(`  safe-zones.json salvo. Rode: npm run build -- ${args[0]}`);
 } else if(['preview','check','render','snapshot','stop'].includes(command)) {
   const dir=project(args[0]);
   const rawMore=args.slice(1);
   const szArg=rawMore.find(a=>a==='--safe-zones'||a.startsWith('--safe-zones='));
   const more=rawMore.filter(a=>a!==szArg);
   // Preview/check/render must keep edits saved by the person in Studio.
   if(command==='preview' && szArg){
     process.env.HF_SAFE_ZONES=szArg.includes('=')?szArg.split('=')[1]:'all';
     rebuild(dir);
   } else if(command==='render'){
     const idxPath=path.join(dir,'index.html');
     if(!fs.existsSync(idxPath) || fs.readFileSync(idxPath,'utf8').includes('id="safe-zone-guide"')){
       process.env.HF_SAFE_ZONES='off';
       rebuild(dir);
     }
   } else if(command!=='stop' && !fs.existsSync(path.join(dir,'index.html'))) {
     rebuild(dir);
   }
   if(command==='preview'){
     const hasPort=more.some(a=>a==='--port'||a.startsWith('--port='));
     run(hf,['preview','--background',...(hasPort?[]:['--port','4567']),...more],dir);
   }
   if(command==='stop')run(hf,['preview','--stop'],dir);
   if(command==='check'){
     const checkArgs=['check','--snapshots',...more];
     const c=read(path.join(dir,'video.json'));
     const dur=Number(c.duration ?? 0);
     const hasScope=more.some(a=>a==='--range'||a.startsWith('--range=')||a==='--at'||a.startsWith('--at='));
     if(!hasScope && c.recording && dur>30){
       let pts=[];
       const rf=path.join(dir,'ritmo.json');
       if(fs.existsSync(rf)){
         const sc=(read(rf).scenes ?? []).map(s=>Number(((s.start+s.end)/2).toFixed(2))).filter(t=>t>0.5 && t<dur-0.5);
         if(sc.length<=9) pts=sc;
         else for(let k=0;k<9;k++) pts.push(sc[Math.round(k*(sc.length-1)/8)]);
       }
       if(!pts.length) for(let k=0;k<9;k++) pts.push(Number((1.2+k*(dur-2.4)/8).toFixed(2)));
       // A composição guarda a duração com 3 casas; um intervalo além dela derruba o check.
       checkArgs.push('--range',`0,${Math.floor(dur*1000)/1000}`,'--at',pts.join(','));
     }
     run(hf,checkArgs,dir);
     const r=analyzeRhythm(dir);
     console.log(`QA de ritmo (${r.pass?'APROVADO':'ATENÇÃO'}): ${r.visualBeats} eventos (${r.beatsPerMin}/min), 1ª mudança ${r.firstChangeSec}s, maior janela ${r.maxGap.span}s, ${r.sceneCount} cenas (${r.uniqueSceneTypes.length} tipos).`);
     if(r.warnings.length) r.warnings.forEach(w=>console.log(`  ! ${w}`));
   }
   if(command==='snapshot')run(hf,['snapshot',...more],dir);
   if(command==='render') {
     fs.mkdirSync(path.join(dir,'exports'),{recursive:true});
     const out=path.join(dir,'exports',`video-${new Date().toISOString().replace(/[:.]/g,'-')}.mp4`);
     run(hf,['render','--fps','60','--quality','delivery','--output',out,...more],dir);
   }
 } else if(command==='direction') {
   const dir=project(args[0]);
   const res=writeDirection(dir);
   console.log(`Direção gerada em ${path.join(dir,'DIRECAO.md')}:`, res);
 } else if(command==='inspiracoes') {
   const r=await syncInspirations(root);
   console.log(`Catálogo de inspirações baixado: ${r.total} vídeos (${r.animados} com prévia animada) em library/inspiracoes/. Fonte: ${CATALOG_SOURCE}`);
 } else if(command==='qa-rhythm') {
   const dir=project(args[0]);
   const r=analyzeRhythm(dir);
   console.log(`QA de ritmo (${r.pass?'APROVADO':'ATENÇÃO'}): ${r.visualBeats} eventos (${r.beatsPerMin}/min), 1ª mudança ${r.firstChangeSec}s, maior janela ${r.maxGap.span}s, ${r.sceneCount} cenas (${r.uniqueSceneTypes.length} tipos).`);
   if(r.warnings.length) r.warnings.forEach(w=>console.log(`  ! ${w}`));
 } else if(command==='audio-master') {
   const name=args[0];
   const dir=project(name);
   const c=read(path.join(dir,'video.json'));
   if(!c.recording) throw new Error('Este projeto não tem gravação para masterizar o áudio.');
   const rest=args.slice(1);
   const noSfx=rest.includes('--no-sfx');
   const noVoiceFx=rest.includes('--no-voice-fx');
   const presetIdx=rest.indexOf('--preset');
   const presetArg=presetIdx!==-1?rest[presetIdx+1]:(rest.find(a=>a.startsWith('--preset='))?.split('=')[1] ?? c.audioPreset ?? 'editorial');
   const skipVals=new Set(presetIdx!==-1?[rest[presetIdx+1]]:[]);
   const bgmArg=rest.find(a=>!a.startsWith('--') && !skipVals.has(a));
   fs.mkdirSync(path.join(dir,'work'),{recursive:true});
   const voiceWav=path.join(dir,'work','voice-for-mix.wav');
   run('ffmpeg',['-y','-hide_banner','-loglevel','error','-i',path.join(dir,c.recording),'-vn','-ac','2','-ar','48000',voiceWav]);
   const outMaster=path.join(dir,'assets','audio-master.m4a');
   const qaOut=path.join(dir,'audio-qa.json');
   const pyArgs=[path.join(root,'scripts','audio_pipeline.py'),'--voice',voiceWav,'--output',outMaster,'--preset',presetArg,'--qa-out',qaOut];
   if(noVoiceFx) pyArgs.push('--no-voice-fx');
   if(bgmArg) {
     pyArgs.push('--bgm',path.resolve(bgmArg));
     try {
       const grid=estimateBpm(path.resolve(bgmArg));
       fs.writeFileSync(path.join(dir,'beats-musica.json'),JSON.stringify({...grid,trilha:path.basename(bgmArg),geradoEm:new Date().toISOString()},null,2)+'\n');
       console.log(`Trilha em ${grid.bpm} BPM (fase ${grid.offset}s): grade salva em beats-musica.json para o ímã da timeline e o QA de ritmo.`);
     } catch(e) { console.warn(`Aviso: não foi possível estimar o BPM da trilha (${e.message}).`); }
   }
   const cuesFile=path.join(dir,'sfx-cues.json');
   if(!noSfx && fs.existsSync(cuesFile)) pyArgs.push('--cues',cuesFile);
   run('python3',pyArgs,root);
   c.audio='assets/audio-master.m4a';
   write(path.join(dir,'video.json'),c);
   console.log(`Áudio masterizado (preset ${presetArg}) vinculado em video.json (assets/audio-master.m4a) e QA salvo em audio-qa.json. Rode: npm run build -- ${name}`);
 } else if(command==='trim-silence') {
   const name=args[0];
   const dir=project(name);
   const c=read(path.join(dir,'video.json'));
   if(!c.recording) throw new Error('Este projeto não tem gravação para cortar silêncios.');
   fs.mkdirSync(path.join(dir,'work'),{recursive:true});
   const recPath=path.join(dir,c.recording);
   const cutPath=path.join(dir,'work','gravacao-cut.mp4');
   run('python3',[path.join(root,'scripts','cut_silence.py'),recPath,'--output',cutPath,...args.slice(1)],root);
   const newDur=Number(JSON.parse(capture('ffprobe',['-v','error','-show_entries','format=duration','-of','json',cutPath])).format.duration);
   fs.copyFileSync(cutPath,recPath);
   c.duration=newDur;
   write(path.join(dir,'video.json'),c);
   console.log(`Silêncios removidos (nova duração: ${newDur.toFixed(2)}s). Original preservado em assets/gravacao-original.*. Rode: npm run transcribe -- ${name}`);
 } else if(command==='export-zip') {
   const targetName=args[0] ?? 'template';
   const dir=project(targetName);
   if(!fs.existsSync(path.join(dir,'index.html'))) rebuild(dir);
   fs.mkdirSync(path.join(dir,'exports'),{recursive:true});
   const zipName=`${targetName==='template'?'template':slug(targetName)}-openmotion.zip`;
   const zipOut=path.join(dir,'exports',zipName);
   fs.rmSync(zipOut,{force:true});
   const include=['index.html','compositions','assets','hyperframes.json','meta.json'].filter(item=>fs.existsSync(path.join(dir,item)));
   if(!include.includes('index.html')) throw new Error('index.html ausente para empacotar.');
   run('zip',['-r','-q',zipOut,...include,'-x','*.DS_Store','*/.DS_Store'],dir);
   console.log(`Pacote OpenMotion/HyperFrames exportado: ${zipOut}`);
 } else if(command==='apply-style') {
   const dir=project(args[0]);
   const planFile=path.join(dir,'plano-estilo.json');
   if(!fs.existsSync(planFile)) throw new Error('Este projeto não tem plano-estilo.json. Crie o vídeo pela tela Criar vídeo.');
   const c=read(path.join(dir,'video.json'));
   if(!(c.captions??[]).length) throw new Error('Transcreva a gravação antes de aplicar o estilo (npm run transcribe -- '+args[0]+').');
   const {applyStylePlan}=await import('./script_writer.mjs');
   if(!(c.scenes??[]).length || c.demo) draftScenesForProject(dir);
   const plano=read(planFile);
   const st=await applyStylePlan(dir,{root,plano,log:(m)=>console.log(m)});
   console.log(rebuild(dir,{noSync:true}));
   console.log(`Estilo ${plano.tipo.nome} aplicado: ${st.trocadas} cenas sob medida (${st.viaIa} pela IA).`);
 } else if(command==='custo') {
   const rep=estimateProjectCost(project(args[0]),root);
   console.log(args.includes('--json')?JSON.stringify(rep,null,2):formatCostReport(rep));
 } else if(command==='doctor') {
   const rep=runDoctor(root,{json:args.includes('--json')});
   if(!rep.ok) process.exitCode=1;
 } else if(command==='vsl-avatar') {
   const res=runVslAvatar(root,parseVslAvatarArgs(args));
   res.report.forEach(r=>console.log(`  ${r.id} ${r.bloco||''}: ${r.palavras} palavras (${r.fonte})`));
   if(res.alertas.length){console.warn('Confira estes blocos antes de seguir:');res.alertas.forEach(a=>console.warn(`  ${a}`));}
   console.log(`Projeto: ${res.dest}\nPróximos passos: revisar legendas.json -> npm run draft:scenes -- ${path.basename(res.dest)} -> npm run build -- ${path.basename(res.dest)} -> npm run audio:master -- ${path.basename(res.dest)} -> npm run render -- ${path.basename(res.dest)} -> npm run qa:premium -- ${path.basename(res.dest)}`);
 } else if(command==='captions-script') {
   const dir=project(args[0]);
   const heard=args.includes('--whisper')?whisperWords(dir,args.find(a=>/^(tiny|base|small|medium|large-v3|turbo)$/.test(a))||'small'):null;
   writeScriptCaptions(dir,{heard}).forEach(r=>console.log(`  ${r.id} ${r.bloco||''}: ${r.palavras} palavras (${r.fonte})`));
   console.log('Legendas refeitas com o texto do roteiro. Revise legendas.json.');
 } else if(command==='qa-premium') {
   const dir=project(args[0]);
   const res=runQaPremium(root,dir,args[1]);
   console.log(res.md);
   if(!res.aprovado) process.exitCode=1;
 } else console.log('Comandos: vsl-avatar <nome> <roteiro.md> [opções] | captions-script <nome> [--whisper] | qa-premium <nome> [video.mp4] | new <nome> <gravação> | frame-auto <nome> [--dry-run] | media-prep <nome> <video> [--name n] | sync <nome> [--dry-run] | trim-silence <nome> | transcribe <nome> [modelo] | direction <nome> | build [nome] [--no-sync] [--safe-zones] | audio-master <nome> [trilha] | preview [nome] [--safe-zones] | check [nome] | qa-rhythm [nome] | render [nome] | export-zip [nome] | custo [nome] [--json] | inspiracoes | apply-style <nome> | stop [nome] | doctor. Sem nome, usa template.');
} catch(e) { console.error(`Não foi possível concluir: ${e.message}`);process.exitCode=1; }
