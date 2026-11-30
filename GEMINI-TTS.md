# Gemini TTS no Mac

Modelo: `gemini-3.8-flash-tts`. Voz inicial: `Charon`, masculina. Direção: português brasileiro, conversa natural, ritmo moderado e pausas curtas. Integração com o motor `media-use` do HyperFrames, sem troca automática de provedor.

A chave fica fora do projeto: `~/.config/videos-hyperframes/gemini-tts.env`, permissão 600; pasta com permissão 700. Os scripts não imprimem a chave. Não inserir credenciais em roteiros, composições ou commits.

Na pasta `/Users/remon/devpro/videos-hyperframes`:

```sh
npm run tts:doctor
npm run tts:gemini -- --project rea-engenharia-reversa-02
```

O segundo comando gera uma amostra dos dois primeiros parágrafos. Opções: `--voice`, `--model`, `--paragraphs`, `--text` e `--out`. A geração envia o texto à API Google e usa a cota da conta. O diagnóstico apenas consulta o modelo.

Para trocar a chave no terminal, com entrada oculta:

```sh
npm run tts:configure
```

A amostra de 15/10/2026 tem 37,56 segundos e fica em `videos/rea-engenharia-reversa-02/audio/gemini-amostra/assets/voice/rea-abertura-ptbr-charon.wav`: WAV PCM 16-bit, 24 kHz, mono. A qualidade da voz aguarda avaliação do usuário.

O roteiro e as composições do vídeo foram preservados. Esta amostra é voz sintética, sem clonagem e sem gerar a narração inteira. Tempos de palavras, quando presentes em `audio_meta.json`, vêm de transcrição e precisam de revisão. Não são timestamps nativos do TTS.

Fonte: https://ai.google.dev/gemini-api/docs/speech-generation
