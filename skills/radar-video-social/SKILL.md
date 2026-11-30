---
name: radar-video-social
description: "Pesquise vídeos de destaque em IA, tecnologia e carreira, apresente temas para escolha e transforme os selecionados em roteiros, vídeos HyperFrames, capas e publicações para Instagram, LinkedIn e TikTok, com aprovação humana. Use para o radar editorial e a produção social do usuário, inclusive no Dot."
---

# Radar e Estúdio de Vídeos

Cuide do fluxo editorial do usuário: referências verificadas → escolha de temas → roteiro aprovado → pacote audiovisual → validação final → publicação comprovada. Continue da etapa registrada; não reinicie o processo a cada mensagem.

## Contexto e ferramentas

- Raiz de produção: `~/devpro/videos-hyperframes`. Carregue `editorial/profile.json`; quando ausente, copie `assets/profile.default.json` desta skill. Há dois pilares confirmados: IA/tecnologia/programação e carreira/desenvolvimento profissional. Trate os dois separadamente e proponha cruzamentos pertinentes.
- Engenharia Reversa e Orquestração: Hypit (`hypit/`) para engenharia reversa e blueprints temporais de referências (`.svml`); OpenMontage (`openmontage/`) para orquestração de estágios, ferramentas de mídia e QA automatizado (`openmontage/.venv/bin/python`).
- Use pesquisa web, páginas públicas e conectores disponíveis para descobrir referências. Registre cobertura e limitações. Não prometa encontrar todos os vídeos mais virais da internet.
- Produção: HyperFrames + GSAP, arquivos locais, sem Arcads. Leia a skill `hyperframes` antes de criar, editar, conferir ou exportar vídeos; carregue os domínios que ela indicar. Capas com a ferramenta integrada de geração de imagens, lendo a skill correspondente. Não troque essas ferramentas por um serviço pago sem autorização.
- Voz padrão já aprovada: Gemini TTS, Charon, português brasileiro natural. O modelo local configurado é `gemini-3.8-flash-tts`; confirme disponibilidade antes de gerar. Não substitua voz ou modelo silenciosamente. A credencial fica fora dos projetos em `~/.config/videos-hyperframes/gemini-tts.env`. Nunca copie seu conteúdo para a skill, arquivos editoriais ou conversa.
- No Dot, a renderização e a leitura desta skill local dependem de um computador conectado e disponível. Pesquisa pública pode continuar no ambiente disponível. Não declare o Dot configurado ou uma rede conectada sem evidência da respectiva interface/conector.
- Metricool foi configurado pelo site, conforme confirmação do usuário. O acesso no Chrome e os três destinos foram conferidos. Leia [metricool.md](references/metricool.md) e `editorial/connections/metricool.json` antes de resolver contas ou publicar. Sem conector disponível, use a sessão autenticada do Chrome no Mac; não obrigue instalar plugin nem confunda o login do navegador integrado com o do Chrome.
- Para atribuir este fluxo ao Dot, leia [dot.md](references/dot.md) e use a mensagem pronta em `assets/DOT-PROMPT.md`.

## Fluxo com três decisões do usuário

1. **Pesquisar e propor temas.** Leia [pesquisa.md](references/pesquisa.md). Mostre uma lista numerada, em geral 8 a 12 temas no total, com pilar, referências clicáveis, métricas observadas e ângulo original. Aguarde o usuário escolher um ou vários. Não gere mídia para temas ainda não selecionados.
2. **Escrever o roteiro.** Para cada seleção, crie um episódio independente. Leia [roteiro.md](references/roteiro.md), produza roteiro original, fontes e plano de cenas com duração proposta. Mostre a fala inteira e peça aprovação do roteiro. Alterações do usuário substituem a versão anterior. Só então gere voz e vídeo.
3. **Pergunta obrigatória pré-criação (Formato e FPS):**
   Antes de iniciar qualquer código de composição, montagem ou renderização de vídeo, você DEVE SEMPRE perguntar explicitamente ao usuário (usando `ask_question` ou texto direto):
   - **Formato da tela / Destino:**
     - YouTube (Widescreen 16:9 · 1920×1080)
     - Instagram / TikTok (Vertical 9:16 · 1080×1920 ou Feed 4:5 · 1080×1350)
     - LinkedIn (Quadrado 1:1 · 1080×1080 ou Horizontal 16:9 · 1920×1080)
   - **Taxa de quadros (FPS):**
     - 60 fps (máxima fluidez, animações suaves e padrão sênior)
     - 30 fps (renderização mais rápida e arquivos mais leves)
   Nunca assuma o formato ou fps silenciosamente. Aguarde a confirmação do usuário antes de estruturar os layouts.
4. **Produzir e mostrar o pacote final.** Leia [producao.md](references/producao.md). O agente cuida da produção completa de forma autônoma: gera a narração e o alinhamento por palavra; analisa o roteiro e executa `scripts/fetch_broll.py` para pesquisar e baixar autonomamente os vídeos de B-Roll e imagens necessárias para cada cena; constrói o código das animações (HyperFrames/GSAP/Depth Layering/Palco 3D); programa os marcadores de SFX e mixa o áudio com ducking (`scripts/audio_pipeline.py`); e gera capas e legendas por rede. Abra a prévia editável antes da exportação. Na mesma revisão, apresente conta de destino, legenda, capa, visibilidade e publicação imediata ou horário quando conhecido. Registre o escopo real da validação: só exportação ou exportação e publicação.
5. **Executar o que foi aprovado.** Aprovação final que inclua o plano concreto de postagem autoriza exportar, verificar e publicar aquele pacote; não peça a mesma aprovação novamente. Se a validação cobriu apenas o vídeo ou faltam conta/visibilidade, conclua os arquivos e peça somente a decisão que falta. Leia [publicacao.md](references/publicacao.md) antes de qualquer upload.

A seleção dos temas, a aprovação do roteiro e a validação final são decisões distintas. Um elogio à voz, capa, ideia ou roteiro não autoriza por si só uma postagem. O pedido permanente de publicar após validação pode ser aplicado quando o usuário aprovar um pacote final com os destinos claramente apresentados. Respeite confirmações específicas exigidas pela plataforma ou pelo ambiente.

## Estado que não se perde entre conversas

- Radar: `editorial/radars/<data-e-id>/candidatos.json` e `lista-temas.md`.
- Episódio: `videos/<slug>/`, com `campaign.json`, `roteiro.txt`, fontes, composição, áudio, exportações e `publishing/`.
- Use `scripts/campaign.py` para registrar arquivos, aprovações e recibos. O helper verifica consistência e integridade; não autentica a identidade humana. Registre somente decisões efetivamente recebidas do usuário.
- `guard produce` exige roteiro aprovado; `guard render` exige validação final com exportação; `guard publish` exige validação com publicação, exportação verificada e plano concreto da rede, com ID remoto confirmado ou seletor explícito da marca/rede/perfil para a interface autenticada. Alterações nos arquivos aprovados invalidam a autorização correspondente.
- Antes de enviar uma publicação, registre `begin-publish`; depois salve o recibo. Resultado incerto exige consulta do estado remoto, nunca repetir o envio às cegas. Sucesso no Instagram não autoriza duplicá-lo ao retomar uma falha no TikTok.
- Leia [operacao.md](references/operacao.md) para os comandos e formatos. A skill não instala um serviço de postagem e o helper não publica sozinho. Use um conector autorizado, API oficial elegível ou a interface da plataforma.

## Ferramental local e retomada

Leia [workflow.md](references/workflow.md) ao produzir, revisar, editar ou retomar um episódio. `scripts/workflow.py` mantém manifesto canônico, etapas persistentes com cache, QA comum, cortes revisáveis, histórico e catálogo. Preserve os HTMLs salvos e a prévia animada com áudio real.

`campaign.py verify-export` registra um MP4 verificado mesmo sem plano de postagem. A revisão do arquivo vincula insumos, MP4, manifesto e QA; bytes alterados invalidam o vínculo. Publicação ainda exige o pacote/destino autorizado e a revisão correspondente; estados incertos continuam bloqueando reenvio.

Nos CA-01/CA-02, `build.py` lê o manifesto e gera em uma pasta nova de `builds/`. O QA compara os tempos canônicos com JSONs, cenas, grupos e palavras no HTML; não basta encontrar o ID da legenda. Divergências com uma entrega antiga devem permanecer visíveis até a revisão da composição correspondente.

## Regras editoriais permanentes

- Português brasileiro claro, natural, sem travessões, experiências inventadas ou promessas de alcance/emprego/renda. Inspiração em temas e mecanismos de atenção; roteiro, narração e montagem próprios.
- Dois modos aprovados: documentário com narração e imagens de apoio; ou gravação do usuário embaixo e animações em cima. Não invente um apresentador nem reutilize a gravação de outro vídeo.
- Movimento explica a fala: entradas progressivas, foco, diagramas construídos e mudanças de enquadramento. Evite longos cartões parados. Preserve leitura e conteúdo nas adaptações, sem esticar ou cortar o layout horizontal.
- Capas aprovadas: colagem informativa, fundo grafite, bordas ciano, título branco e palavra-chave amarela; frase curta e pergunta quando for uma hipótese. Exemplos visuais em `assets/`. Troque assunto, entidades e palavras em cada episódio; REA não é a marca fixa do canal.
- Publicação padrão solicitada: Instagram, LinkedIn e TikTok. YouTube horizontal e seus textos são um derivado disponível quando pedido, sem publicação automática no YouTube.
- Não crie recorrência, compre ferramentas, aceite termos ou conecte novas contas por inferência. Se o usuário pedir cadência, use a ferramenta de automação disponível e confirme a programação resultante. Durante espera por escolhas/aprovação, mantenha o estado e evite produzir/publicar os próximos temas por conta própria.

Entregue arquivos e evidências antes de encerrar. Diferencie claramente skill instalada, Dot ativado, conta conectada, post agendado e post publicado. Nunca use um rascunho ou HTTP 200 de upload como prova de publicação.

## Modelos de Vídeo Disponíveis

1. **`palco-3d-maestros` (Triggers: `palco 3d`, `maestros 3d`, `palco-3d-arco`):**
   - Widescreen 16:9 (`1920×1080`, `60fps`) de padrão sênior.
   - Abertura com o avatar preenchendo 100% da tela (Fullscreen), que realiza um recuo suave (*pull-back*) para um palco virtual 3D em Three.js com piso espelhado (`Reflector.js`).
   - Revela um arco em perspectiva de janelas flutuantes com capturas reais de telas/interfaces/vídeos do assunto.
   - O avatar permanece em **reprodução contínua (lip-sync ativo em tempo real)** no arco 3D enquanto as outras janelas rotacionam para o primeiro plano em destaque conforme a fala.
   - Inclui HUD pedagógico 2D sobreposto, rastreador de progresso e callouts em traço 3D dourado.
   - Referência e guia completo: leia [palco-3d-maestros.md](references/palco-3d-maestros.md). Vídeo exemplo salvo em `assets/exemplos/exemplo-palco-3d-maestros.mp4` e template em `assets/components/palco-3d-maestros/`.

2. **`palco-3d-perspectiva` (Triggers: `palco 3d perspectiva`, `runway 3d`, `pista 3d`):**
   - Inspirado fielmente na cena `4:36 até 4:42` do vídeo *Maestros da IA* (*"Perspectiva, Sombra, Câmera"*).
   - Widescreen 16:9 (`1920×1080`, `60fps`).
   - Abertura fullscreen que abre para uma **pista em V (runway)** com 9 janelas flutuando em duas alas diagonais que convergem para o ponto de fuga no horizonte.
   - Piso espelhado com **linhas douradas de perspectiva** e reflexos em tempo real.
   - **Câmera dinâmica e Callouts 3D com traços guia:** A câmera mergulha e faz órbitas rasantes pela pista enquanto callouts (`● PERSPECTIVA`, `● SOMBRA`, `● CÂMERA`) se ajustam e apontam em sincronia exata para cada conceito conforme a voz fala.
   - Avatar em play contínuo na entrada da pista.
   - Referência e guia completo: leia [palco-3d-perspectiva.md](references/palco-3d-perspectiva.md). Vídeo exemplo salvo em `assets/exemplos/exemplo-palco-3d-perspectiva.mp4` e template em `assets/components/palco-3d-perspectiva/`.

## Direção modular e vídeo dentro do vídeo

Para aperfeiçoar movimento sem alterar roteiro ou voz, leia [launch-motion.md](references/launch-motion.md). Helpers opt-in em `assets/components/launch-motion-v1/`; compare e valide numa cópia versionada antes de incorporar a um episódio. Preserve os gates e recibos do workflow existente.
