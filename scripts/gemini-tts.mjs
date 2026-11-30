#!/usr/bin/env node
import {readFileSync, writeFileSync, mkdirSync, existsSync, statSync, chmodSync} from 'node:fs';
import {resolve, join, dirname} from 'node:path';
import {homedir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {parseEnv} from 'node:util';
import {pathToFileURL} from 'node:url';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i=args.indexOf(`--${name}`);
  if(i<0)return fallback;
  if(!args[i+1] || args[i+1].startsWith('--'))throw new Error(`Falta o valor de --${name}.`);
  return args[i+1];
};
const studio=resolve(dirname(fileURLToPath(import.meta.url)), '..');
const model=option('model','gemini-3.8-flash-tts');
const voice=option('voice','Charon');
const credential=join(homedir(),'.config/videos-hyperframes/gemini-tts.env');
let secret='';
try {
  const local=existsSync(credential)?parseEnv(readFileSync(credential,'utf8')):{};
  secret=process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || local.GEMINI_API_KEY;
  if(!secret)throw new Error('Configure a chave com npm run tts:configure.');
  if(existsSync(credential) && (statSync(credential).mode&0o077))chmodSync(credential,0o600);
  if(args.includes('--doctor')) {
    const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}`,{headers:{'x-goog-api-key':secret},signal:AbortSignal.timeout(30000)});
    const data=await response.json();
    if(!response.ok)throw new Error(`Gemini HTTP ${response.status}: ${data.error?.message || 'Falha na autenticação.'}`);
    console.log(JSON.stringify({ok:true,model:data.name,credentialFile:credential,voice},null,2));
  } else {
    const slug=option('project','rea-engenharia-reversa-02');
    if(!/^[a-z0-9-]+$/.test(slug))throw new Error('Nome de projeto inválido.');
    const project=join(studio,'videos',slug);
    const textPath=resolve(option('text',join(project,'roteiro-para-gravar.txt')));
    const paragraphs=Number(option('paragraphs','2'));
    if(!Number.isInteger(paragraphs)||paragraphs<1)throw new Error('--paragraphs deve ser um inteiro positivo.');
    const text=readFileSync(textPath,'utf8').trim().split(/\n\s*\n/).slice(0,paragraphs).join('\n\n');
    if(!text)throw new Error('O roteiro está vazio.');
    const sampleDir=resolve(option('out',join(project,'audio','gemini-amostra')));
    mkdirSync(sampleDir,{recursive:true});
    const style='Fale em português brasileiro (pt-BR), com voz masculina adulta natural. Tom de conversa, claro, curioso e seguro, como alguém explicando tecnologia a um amigo. Ritmo moderado, aproximadamente 150 palavras por minuto. Varie a entonação de forma discreta. Faça pausas curtas entre frases e uma pequena pausa entre os parágrafos. Sem voz de propaganda, sem exagerar os graves e sem dramatização.';
    const request={provider:'gemini',tts_model:model,voice,lang:'pt',style,lines:[{id:'rea-abertura-ptbr-charon',text}],bgm:{mode:'none'}};
    const requestPath=join(sampleDir,'audio_request.json');
    const metaPath=join(sampleDir,'audio_meta.json');
    const previous=existsSync(requestPath)?readFileSync(requestPath,'utf8'):'';
    const serialized=JSON.stringify(request,null,2)+'\n';
    const voiceDir=join(sampleDir,'assets','voice');
    mkdirSync(voiceDir,{recursive:true});
    let wav=join(voiceDir,'rea-abertura-ptbr-charon.wav');
    const reuse=args.includes('--reuse-existing');
    if(reuse && (!existsSync(wav)||previous!==serialized))throw new Error('O áudio existente não corresponde exatamente a este pedido.');
    if(!reuse){
      let suffix=2;
      while(existsSync(wav))wav=join(voiceDir,`rea-abertura-ptbr-charon-${suffix++}.wav`);
      const adapter=join(homedir(),'.agents/skills/media-use/audio/scripts/lib/gemini-tts.mjs');
      if(!existsSync(adapter))throw new Error('Adaptador Gemini do HyperFrames não está instalado.');
      process.env.GEMINI_API_KEY=secret;
      const {synthesizeGemini}=await import(pathToFileURL(adapter).href);
      const result=await synthesizeGemini({text,voiceId:voice,model,style,wavAbs:wav});
      if(!result.ok)throw new Error(result.error||'Falha na geração de áudio.');
    }
    const probe=spawnSync('ffprobe',['-v','error','-show_entries','format=duration:stream=codec_name,sample_rate,channels','-of','json',wav],{encoding:'utf8',timeout:15000});
    if(probe.status!==0)throw new Error('Não foi possível validar o áudio gerado.');
    const info=JSON.parse(probe.stdout);
    const duration=Number(info.format?.duration);
    if(!(duration>0))throw new Error('O áudio gerado está vazio.');
    const generated=[{id:'rea-abertura-ptbr-charon',path:wav,duration_s:duration,words:[]}];
    const meta={tts_provider:'gemini',tts_model:model,voice_id:voice,language:'pt-BR',sample:true,voices:generated,total_duration_s:duration,bgm:null,sfx:[],timing_status:'not-transcribed',transcription:'Separate local review; sample generation does not require ASR.'};
    writeFileSync(requestPath,serialized);
    writeFileSync(join(sampleDir,'texto-amostra.txt'),text+'\n');
    writeFileSync(metaPath,JSON.stringify(meta,null,2)+'\n');
    console.log(JSON.stringify({ok:true,model,voice,language:'pt-BR',sample:true,reused:reuse,voices:generated.map(v=>({file:v.path,durationSeconds:v.duration_s})),metadata:metaPath},null,2));
  }
} catch(error) {
  console.error(secret?String(error.message).split(secret).join('[redacted]'):error.message);
  process.exitCode=1;
}
