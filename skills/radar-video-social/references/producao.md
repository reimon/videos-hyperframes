# Produção e acabamento já aprovados

## Base local

Raiz: `~/devpro/videos-hyperframes`. Rode `scripts/doctor.py` para localizar dependências e referências, sem ler credenciais. Não reconstrua um projeto pelo gerador de outro formato. Leia os AGENTS.md aplicáveis e preserve alterações salvas no Studio.

- Gravação do usuário: `template/style.json` e `template/video.json`; geradores `scripts/studio.mjs`, `film.mjs` e `layout.mjs`. O preset `split-screen-editorial-v1` preserva a gravação embaixo e gráficos em cima. O enquadramento aprovado está em `assets/split-screen-style.json`; adapte se a nova gravação tiver resolução/posição diferentes, sem aplicar o recorte anterior às cegas.
- Documentário narrado: referências em `videos/rea-engenharia-reversa-02` e `videos/rea-instagram-03`, especialmente `build.mjs`, `motion-v2.mjs` e `vertical-layout.mjs`. São exemplos de implementação, não um roteiro genérico. Gere novos gatilhos, diagramas e cenas para o assunto atual; não copie CUES/REASONS, nomes REA, duração ou IDs editoriais daquele episódio sem adaptação.
- Preset editorial transportável: `assets/editorial-style.json`. Capas de referência: `assets/capa-editorial-vertical.jpg` e `assets/capa-editorial-horizontal.jpg`. Esses arquivos contêm o tema REA como exemplo visual, não identidade permanente.

Crie `videos/<slug>/` para cada episódio, com diretórios `assets`, `audio`, `compositions`, `exports` e `publishing`. Só copie fontes, recursos e código necessários. Não duplique caches, renderizações antigas, conteúdo pessoal ou arquivos de credenciais.

## Narração e sincronização

A geração completa do REA foi autorizada com Charon, pt-BR, modelo local `gemini-3.8-flash-tts`. A integração de amostras existente é `scripts/gemini-tts.mjs`; seu padrão gera apenas os dois primeiros parágrafos. Não o use assim para declarar narração completa. A geração completa de referência fica em `videos/rea-engenharia-reversa-02/generate-narration.mjs`, com texto por capítulo e concatenação. Adapte entradas, IDs e diretório do novo episódio e valide a cobertura do roteiro inteiro. Preserve a versão aprovada da voz; confira disponibilidade do modelo.

Para acabamento cinematográfico de áudio com Ducking dinâmico da trilha sonora (Sidechain), posicionamento de efeitos sonoros (SFX) e masterização em -14 LUFS, consulte `references/recursos-avancados.md` e execute `scripts/audio_pipeline.py`.

Transcreva o áudio real com Whisper local, conserve o ASR original e alinhe termos com o roteiro aprovado. Correções não devem inventar uma fala ausente. Trechos ambíguos da gravação exigem revisão; pergunte só sobre o trecho necessário. Marque timestamps interpolados como estimados. Narração TTS não fornece timestamps nativos quando o provedor não os retorna.

## Formato e Taxa de Quadros (Pergunta Obrigatória ao Usuário)

Antes de iniciar a composição visual ou renderização, pergunte OBRIGATORIAMENTE ao usuário qual o destino e o FPS desejados:
- **Plataforma / Resolução:**
  - **YouTube:** Horizontal Widescreen 16:9 (`1920×1080`)
  - **Instagram / TikTok:** Vertical 9:16 (`1080×1920`) ou Feed 4:5 (`1080×1350`)
  - **LinkedIn:** Quadrado 1:1 (`1080×1080`) ou Horizontal 16:9 (`1920×1080`)
- **Taxa de Quadros:**
  - **60 fps:** Fluidez de estúdio, padrão de alta fidelidade
  - **30 fps:** Renderização mais veloz e arquivos menores

Nunca assuma o formato ou taxa de quadros sem confirmação explícita do usuário.

## Composição e Camadas Visuais

A produção visual é autônoma: a LLM (o agente) lê o `plano-cenas.md`, determina os momentos que pedem apoio visual e invoca as ferramentas diretamente:

1. **Aquisição autônoma de B-Roll:** Para cada cena que requeira vídeo de apoio real (ex: tecnologia, servidores, programação, trabalho, escritório), a LLM executa:
   `python3 scripts/fetch_broll.py --query "<termo em inglês>" --duration <segundos> --output videos/<slug>/assets/broll_cenaX.mp4`
   Os clipes baixados são injetados diretamente na Camada 1 (`.layer-background`) da composição.
2. **Depth Layering e Títulos 3D:** Aplique o modelo de camadas de `references/recursos-avancados.md` e `assets/components/depth-layer/depth-layer.html`. Títulos de impacto entram na Camada 2 passando por trás do apresentador/avatar (Camada 3), com Safe Zone delimitada para o rosto.
3. **SFX e Ducking:** A LLM gera `videos/<slug>/audio/sfx_cues.json` conectando os keyframes de transição e ênfase a efeitos sonoros (`whoosh`, `pop`, `click`, `impact`) e roda `scripts/audio_pipeline.py`.

Formato principal: 1080 × 1920, 60 fps. Quando pedido, reflow horizontal 1920 × 1080; não estique nem recorte a versão pronta. No documentário, use imagens reais pertinentes, diagramas, revelações por palavra, foco sincronizado a termos e movimentos de escala/translação limitados para não esconder informação. Captações e diagramas devem caber completos; só recorte intencionalmente quando o usuário aprovar esse foco.

Na referência vertical editorial: x útil de 84 a 924 px, cabeçalho por volta de y=142, título/explicação na região superior, visuais no meio e legendas por volta de y=1480. Legendas em grupos de até cinco palavras e 42 caracteres, fonte de referência 46 px, com destaque da palavra falada. Esses valores são um ponto de partida, não prova de encaixe; revalide cada texto e as interfaces atuais das redes.

Mantenha o estilo em movimento: fluxos construídos em etapas, cartões que recebem foco na fala, contadores com contexto e mudanças visuais justificadas. Não preencha o vídeo com cartões imóveis por longos períodos. Movimentos precisam ser determinísticos e seek-safe, com fonte e GSAP locais, timeline pausada e duração explícita.

## Capas e textos

Use a skill de imagens e a ferramenta integrada. Inspecione referências locais antes de passar seus caminhos. Gere capa vertical e, quando solicitada, companheira horizontal: fundo grafite, ciano nas bordas, título branco com termo-chave amarelo, colagem de entidades reais do episódio, pequena linha que explique o assunto. Texto dominante curto; não transforme hipótese em afirmação. Inspecione acentos, ortografia, cortes, contraste e fidelidade das referências. Não prometa reprodução literal de texto minúsculo de uma captura redesenhada.

Salve os arquivos finais dentro do projeto; preserve versões anteriores. Conversão mecânica de formato/tamanho pode ser feita com FFmpeg, sem substituir a edição visual por código. Registre o prompt usado. Prepare legendas diferentes para Instagram, LinkedIn e TikTok, algumas hashtags relevantes, uma chamada curta de Stories e, quando solicitado, título/descrição/capítulos para YouTube. Evite inserir hashtags como regra de quantidade rígida ou alegar efeito garantido.

## Revisão, render e evidência

Rode o check completo do HyperFrames e inspecione quadros de todos os momentos visuais, incluindo início/meio/fim. Abra a prévia persistente no Studio e confirme HTTP 200 e projeto correto. Mostre os arquivos, o plano por rede e a ação que a aprovação autorizará. Não publique nem exporte antes da aprovação aplicável.

Após aprovação final, renderize os arquivos salvos, sem build que apague mudanças do Studio. Capture hashes antes/depois. MP4 H.264/yuv420p, AAC e faststart quando aplicável. Valide com ffprobe resolução, fps, duração e áudio; decodifique o arquivo inteiro e compare quadros inicial/intermediário/final à prévia. Confira também o alinhamento do áudio em trechos distribuídos. `workflow.py qa` verifica estrutura/decodificação, tempos e transporte de áudio; `campaign.py verify-export` vincula esses resultados e os bytes ao conjunto aprovado; a inspeção visual e o teste de sincronismo continuam sendo responsabilidade do agente.

Guarde o MP4 e o relatório em `exports/`, copie a entrega para uma pasta acessível e só então execute a publicação autorizada. Não diga que houve conferência visual, comparação de áudio ou publicação se esses passos não ocorreram.

Use o manifesto e QA compartilhados de [workflow.md](workflow.md). Uma nova narração ou edição muda os insumos: revise/alinha o manifesto antes de produzir dependentes. Sugestões de repetição são candidatos para revisão, nunca cortes automáticos. Importe componentes versionados do catálogo e adapte identidade, texto e tempos, sem herdar os IDs ou conteúdos de CA-01/CA-02.
