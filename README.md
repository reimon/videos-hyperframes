# Estúdio de vídeos

Pasta de trabalho: a raiz deste repositório (onde está o `package.json`).

HyperFrames e GSAP para vídeos verticais com animações acima, gravação abaixo e legendas sincronizadas com a fala. Sem Arcads.

## Como começar

Você pode enviar sua gravação nesta conversa e dizer o tema e o nome do vídeo. Cada trabalho fica em `videos/<nome>`, preservando os anteriores.

1. Importar a gravação, preservando uma cópia do original.
2. Transcrever localmente com Whisper e revisar palavras e tempos.
3. Criar e apresentar o plano de cenas.
4. Aprovar o plano e o enquadramento.
5. Implementar as animações a partir dos tempos reais da fala.
6. Revisar no HyperFrames Studio.
7. Exportar em MP4 quando solicitado.

O template de demonstração tem 10 segundos e narração sintética identificada. O espaço inferior é uma área reservada para sua gravação, sem pessoa inventada.

## Comandos

Execute na pasta do estúdio:

```bash
cd caminho/para/videos-hyperframes
npm run doctor
npm run preview
```

Para um vídeo novo:

```bash
npm run new -- meu-primeiro-video "/caminho/da/minha-gravacao.mov"
# opcional: remover pausas mortas antes da transcrição
npm run trim:silence -- meu-primeiro-video
# transcreve com Whisper local e gera DIRECAO.md automaticamente
npm run transcribe -- meu-primeiro-video
# edite as cenas em videos/meu-primeiro-video/video.json e construa
npm run build -- meu-primeiro-video
# opcional: masterizar áudio (-14 LUFS) com SFX dos beats e trilha opcional
npm run audio:master -- meu-primeiro-video "/caminho/da/trilha.mp3"
npm run build -- meu-primeiro-video
npm run check -- meu-primeiro-video
npm run preview -- meu-primeiro-video
```

Para exportar em MP4 ou gerar pacote ZIP compatível com OpenMotion/HyperFrames:

```bash
npm run render -- meu-primeiro-video
npm run export:zip -- meu-primeiro-video
```

O exemplo de caminho precisa ser substituído pelo arquivo real. O nome deve conter letras minúsculas, números e hífens. Um nome que já existe é recusado para evitar sobrescrita.

Transcrição: o modelo padrão é `small` (baixado pelo Whisper no primeiro uso). Para usar outro:

```bash
npm run transcribe -- meu-primeiro-video medium
```

Modelos ainda ausentes são baixados pelo Whisper. Todo o reconhecimento ocorre localmente. Os tempos por palavra são estimativas e precisam ser revisados.

Depois de revisar a prévia:

```bash
npm run check -- meu-primeiro-video
npm run render -- meu-primeiro-video
```

A exportação usa 1080 × 1920, 60 fps e qualidade `delivery`. O áudio vem uma única vez da gravação. Uma exportação recebe nome próprio em `exports/`, preservando as anteriores.

Para fechar a prévia:

```bash
npm run stop -- meu-primeiro-video
```

## macOS e Linux

- Gravações HDR (HLG ou PQ, como as de iPhone) são convertidas para SDR BT.709 na importação: pelo VideoToolbox no macOS e por `zscale` + `tonemap` nos demais sistemas. O ffmpeg precisa ter esses filtros (`ffmpeg -filters | grep -E "zscale|tonemap"`).
- O recorte de pessoa (`npm run cutout:auto`) usa Apple Vision no macOS. Em Linux usa `scripts/segment_person.py`, que precisa de um destes pacotes Python: `pip install mediapipe opencv-python` (versão do MediaPipe que ainda ofereça `mp.solutions`) ou `pip install "rembg[cpu]"`.
- O enquadramento automático usa Apple Vision no macOS e OpenCV (`opencv-python`) nos demais; sem ele, centraliza a gravação.

## O que editar

| Arquivo | Conteúdo |
|---|---|
| `video.json` | Títulos, cores, proporção da tela, gravação e blocos de animação |
| `legendas.json` | Legendas revisáveis, com início e fim por palavra. É a fonte das legendas: a cada `build` o conteúdo é copiado para `video.json.captions`, e alterações feitas direto em `video.json.captions` são substituídas (com aviso e backup em `work/`) |
| `transcricao-original.json` | Saída original do Whisper, preservada |
| `transcricao.txt` | Texto da fala para revisão |
| `plano.json` | Plano de cenas e estado da aprovação |
| `assets/gravacao-original.*` | Cópia da gravação recebida |
| `assets/gravacao.mp4` | Cópia H.264 compatível com prévia e renderização |
| `index.html` | Composição principal que organiza o vídeo |
| `compositions/split-screen.html` | Tela dividida e timeline GSAP geradas |

Edite `video.json` e rode `npm run build -- nome`. O HTML é gerado de novo, portanto alterações feitas diretamente nele podem ser sobrescritas. Edições no Studio também modificam esse HTML; transfira os ajustes permanentes para `video.json` ou para o gerador antes de reconstruir.

## Trilha da pessoa (`personTrack`)

Mudanças na gravação presas às palavras da fala, em `video.json` (requer `composition: "scenes"`). Cada entrada tem uma janela e uma operação:

```json
"personTrack": [
  {"from": "word:12", "to": "word:40:end", "grade": "quente"},
  {"at": {"palavra": "agora", "ocorrencia": 2}, "to": 30, "grade": {"preset": "cinema", "brilho": 1.05}},
  {"range": "all", "face": {}},
  {"from": 41, "to": 55, "wardrobe": {"roupa": "camisa-azul", "modelo": "kling-flash"}}
]
```

- Âncoras: segundos, `"word:N"` (início da N-ésima palavra das legendas), `"word:N:end"`, `{"palavra": "...", "ocorrencia": N, "borda": "start"|"end"}`, `"start"`, `"end"` ou `"range": "all"`.
- `grade` (sem custo): cor e luz da gravação aplicadas no build por filtro animado no GSAP, com transição (`"transicao"`, padrão 0,6 s). Presets: `natural`, `quente`, `frio`, `contraste`, `suave`, `vivo`, `pb`, `cinema`; ajuste fino com `brilho`, `contraste`, `saturacao`, `sepia` e `matiz`. Janelas de cor não podem se sobrepor.
- `face`, `wardrobe`, `avatar` e `set` dependem de APIs pagas: o build as lista como pendentes e não as aplica.
- `npm run custo -- <projeto>` orça essas operações sem chamar nenhuma API, com preços e margens de `config/precos-api.json` (edite quando os fornecedores mudarem a tabela). `--json` devolve o orçamento em JSON.

## Criar vídeo por tipo (tela inicial)

A tela inicial do dashboard (`npm run dashboard`) é o **Criar vídeo**, uma conversa em quatro passos:

1. **Tipo**: escolha uma das coleções curadas em `config/tipos-video.json` (Explicação na lousa, Papel recortado, Dados que crescem, Tipografia no ritmo, Partículas e formas, Linha do tempo, Antes e depois, Clipe no ritmo) ou, em "Ver todos", qualquer vídeo do catálogo de inspirações. As prévias aparecem depois de baixar o catálogo (`npm run inspiracoes`).
2. **Assunto**: um tema em texto livre ou um vídeo de exemplo (link ou arquivo), mais duração, marca e como vai ter voz: rascunho sem voz, eu gravo, minha voz sem aparecer, voz IA (Gemini) ou avatar (HeyGen), conforme o que estiver configurado.
3. **Roteiro**: a IA local (`scripts/script_writer.mjs`, rota `POST /api/roteiro`) escreve um roteiro novo no estilo escolhido, em blocos de fala com "o que aparece na tela", sem travessões, no tamanho da duração e sem inventar números ou histórias; o que precisa ser conferido vem em "Confira antes". Tudo é editável, e "Ajustar" reescreve só o que for pedido.
4. **"Posso criar o vídeo com este roteiro?"**: o "Sim" roda o motor do Clonar Vídeo (`/api/clone/start` com `estilo`) e, no fim, `applyStylePlan` troca cenas alternadas por cenas sob medida no estilo, desenhadas pela IA com a inspiração e a receita do tipo (se a IA falhar nos selos, entra o exemplo da receita). O projeto guarda `plano-estilo.json` e `video.json.tipo` como crédito. No caminho "Eu gravo", o roteiro vira teleprompter; depois de enviar a gravação e transcrever, o Editor mostra **Aplicar estilo** (`node scripts/studio.mjs apply-style <nome>`).

### Canais do Instagram e Biblioteca de roteiros

- **Instalação (uma vez):** `npm run setup:canais` cria `.venv-canais/` com Instaloader, browser_cookie3 e Whisper (torch CPU). Sem o pacote `python3-venv` do sistema, use `npm run setup:canais -- --get-pip`. Deixe o Instagram aberto e logado no Chrome: a sessão é lida dali, nunca é pedida senha, e fica em `library/canais/.sessao` (fora do Git).
- **Aba Canais:** siga perfis por `@perfil` ou link. O estúdio confere uma vez por dia (e no botão **Atualizar agora**), um perfil por vez, com pausas e no máximo 12 Reels por perfil. Se o Instagram pedir pausa, para tudo por 6 h. Mostra novos, **fora da curva** (2x ou mais a mediana de views do perfil), frequência, duração média e histórico de views. "Baixar novos" baixa automaticamente cada Reel novo daquele perfil.
- **Por Reel:** Baixar (entra também na Biblioteca de referências, sem duplicar), **Analisar e tirar roteiro**, Criar vídeo com este como exemplo, Clonar e Salvar MP4.
- **Análise:** Whisper transcreve, o ffmpeg mede os cortes e a IA devolve blocos com tempos, estrutura, tipo de gancho, ritmo, hipótese de por que funcionou, 3 ideias de ângulo próprio e o tipo de vídeo do estúdio mais parecido. O custo da IA fica no roteiro.
- **Aba Roteiros:** busca e filtros (origem, canal, gancho, favoritos), edição, notas, exportar `.md`, **Usar como base no Criar vídeo** e **Copiar estrutura** (só o esqueleto, com o seu tema). Os roteiros escritos no Criar vídeo entram aqui como "meu roteiro". Dados em `library/canais/` e `library/roteiros/`.
- Use para estudar referências: o roteirista reescreve com outras palavras e não republica conteúdo de terceiros.

### Layout, custo e novas versões

- **Layout**: `layout.mode: "tela-cheia"` tira a faixa da gravação e centraliza o painel de cenas com as legendas logo abaixo, sobre o fundo da marca. É o padrão do Criar vídeo quando não há pessoa na tela (rascunho, só voz); "Eu gravo" e avatar usam a tela dividida aprovada.
- **Custo**: cada chamada de IA (roteiro, cenas sob medida, Editor) fica em `videos/<slug>/custo.json` com tokens e o custo que a própria CLI informa (preço de tabela da API). Com login de assinatura na CLI, esse valor não é cobrado à parte; só é cobrado o que roda com chave de API e as APIs pagas do `npm run custo`. O resumo aparece ao fim do Criar vídeo e no Editor.
- **Trocar tipo ou layout**: no Editor, a barra acima do painel abre os tipos e layouts e gera `<slug>-v2`, `-v3`... com a mesma fala, legendas e roteiro, redesenhando as cenas no novo tipo. A versão anterior não é alterada.

## VSL com avatar a partir de um roteiro `.md`

Transforma um roteiro em tabela (`| Tempo | Bloco | Fala | Tela |`, formato de `docs/vsl-teste-vocacional/*.md` do projeto da mentoria) num projeto do estúdio, com o avatar gerado **bloco a bloco** e a legenda com o **texto exato** do roteiro.

```bash
# HeyGen (chave em ~/.config/videos-hyperframes/heygen.env)
npm run vsl:avatar -- v8-recuperacao /caminho/v8-whatsapp-email.md --nome "Ana"

# Qualquer outro sistema com linha de comando: {texto} é um .txt com a fala
AVATAR_CMD='meu-cli --texto {texto} --saida {saida} --orientacao {orientacao}' \
  npm run vsl:avatar -- v8-recuperacao /caminho/v8.md --provedor comando --nome "Ana"

# Sistema só com site: o comando lista os blocos, você gera e salva <id>.mp4 na pasta indicada
npm run vsl:avatar -- v8-recuperacao /caminho/v8.md --provedor manual --nome "Ana"
```

- **Pendências bloqueiam.** `**[A CONFIRMAR: ...]**` e `[NOME]` impedem a geração. Use `--nome` e `--resolver resolucoes.json` (`{"início da pendência": "texto final"}`; `""` remove o trecho).
- **Aberturas alternativas:** `--abertura B`. Sem a opção, usa a primeira.
- **Cache por bloco** em `work/avatar-cache/`: mudar um bloco só gera ele de novo. A chave é fornecedor + avatar + voz + orientação + texto falado.
- **Pronúncia:** `config/pronuncia.json` troca só o que o avatar fala (ex.: KatsuAI). A legenda mantém a grafia certa.
- **Legendas:** distribuídas por sílabas e pausas, ancoradas nos silêncios reais de cada bloco. `npm run captions:script -- <nome> --whisper` refina os tempos com o Whisper sem trocar o texto. O `transcribe` comum é recusado nesses projetos (use `--forcar` se quiser mesmo).
- **Ritmo:** cada clipe fora de 90 a 220 palavras/min aparece como alerta.
- **Revisão premium:** `npm run qa:premium -- <nome> [video.mp4]` (sem arquivo, usa o último de `exports/`). Reprova marcador de roteiro na fala, legenda ou cena, quadro preto, falta de áudio, volume fora de -14 LUFS (±1,5), pico acima de -1 dBTP, legenda além do fim, resolução errada e duração a mais de 15% do alvo. Imagem parada por mais de 2,5 s vira aviso. O resultado fica em `QA-PREMIUM.md`.
- **16:9:** roteiro com Formato horizontal gera 1920 × 1080: painel de cenas 1080 × 1080 à esquerda, avatar à direita com a legenda na base. Nas cenas de tela cheia (person-kinetic, broll-full, pip-demo, floating-overlay e as avançadas) a pessoa ocupa o quadro inteiro e a legenda vai para o centro; no modo tela-cheia o painel fica centralizado com a legenda embaixo. `npm run new -- <nome> <video> --orientacao landscape` cria um projeto 16:9 a partir de qualquer gravação.

## Estúdio de VSL (aba VSL)

Área para criar vídeos de vendas, do briefing ao vídeo:

1. **Briefing:** produto, público, dor nas palavras do público, desejo, objeções, mecanismo, provas reais, história, oferta, preço, garantia, bônus, nível de consciência, duração (3 a 20 min) e formato (com rosto, narrada ou texto na tela).
2. **Gerar VSL com IA:** primeiro o plano (big idea, crença central, nome do mecanismo, 5 headlines para o player e 3 leads para teste). Depois o roteiro em 10 seções, de microlead a pós-pitch, com o pitch perto de 2/3 do vídeo. A geração roda em segundo plano e você pode sair da tela.
3. **Plano e Roteiro:** troque a microlead por uma das leads, edite fala e tela bloco a bloco e reescreva uma seção com um ajuste. O medidor mostra palavras, duração e posição do pitch.
4. **Gravar e montar:** teleprompter com rolagem e espelho, envio da gravação (o projeto recebe `roteiro-para-gravar.txt` e `vsl.md`), narração própria, Kokoro, Gemini ou rascunho sem voz, pelo motor do Clonar Vídeo. Também exporta o roteiro em `.md`.
5. **Réguas:** você digita play rate, retenção e conversão e vê a faixa, além do diagnóstico por sintoma, tudo lido da skill vturb.

A IA não inventa provas, números nem histórias. O que faltar vira marcador `[PROVA: ...]` e entra em "Confira antes". Os dados ficam em `library/vsl/<id>/`, fora do Git, com o uso de IA em `custo.json`.

**Exemplos de VSL** (aba VSL > Exemplos): vídeos de vendas de terceiros para estudar a estrutura, guardados na Biblioteca de referências com a tag `vsl`.
- Para adicionar, cole links do YouTube ou do Instagram (um por linha) e as tags (ex.: `carreira`). O estúdio baixa em 480p com o `yt-dlp` e transcreve no computador com o faster-whisper (`npm run video-use:setup-local`). Instagram fechado usa a sessão do Chrome.
- Cada exemplo tem vídeo, transcrição e busca no texto. **Usar em "<VSL aberta>"** liga até 2 exemplos ao briefing. A IA segue a estrutura e o ritmo do exemplo, nunca as frases.
- Pelo terminal: `node scripts/vsl_examples.mjs import --tag carreira <url>...`, `--arquivo lista.txt` (uma URL por linha, com as tags depois) e `node scripts/vsl_examples.mjs transcrever`.
- Os vídeos são de terceiros: só servem para estudo. Não republique nem copie as falas.
- **Mapear estrutura com IA** (no detalhe do exemplo) marca em que minuto começa cada bloco, em que % entra o pitch, o tipo de lead e a ordem da oferta (`library/vsl/mapas/<refId>.json`). O esqueleto mapeado entra no plano das VSLs que usam o exemplo, e o medidor do Roteiro compara o seu pitch com o dele.

**Ferramentas da VSL** (abas depois do roteiro):
- **Ordem de escrita**: a IA escreve mecanismo, prova e oferta primeiro e a abertura por último, já sabendo o que vai prometer.
- **Pesquisa**: lê comentários de vídeos do YouTube sobre o nicho (busca, links e exemplos ligados; sem baixar vídeo) e separa as frases literais de dor, desejo, objeção e crença. **Aplicar ao briefing** junta isso ao briefing. Comentários do Instagram não são lidos. CLI: `node scripts/vsl_research.mjs run <vslId> <config.json>`.
- **Revisão**: triagem do roteiro contra as políticas de anúncios (Meta, Google, YouTube), com trecho, risco, gravidade e reescrita segura. Não substitui a leitura das regras atuais.
- **Leads e formatos** (`scripts/vsl_production.mjs`): prints de prova por marcador `[PROVA: ...]` viram cena `media` no momento da fala; o mesmo roteiro sai como narrada com cenas ou "texto na tela"; para testar leads, o corpo é montado uma vez e cada lead vira uma abertura, e com render cada par vira um MP4 completo em `library/vsl/<id>/variantes/`. A voz nunca lê os marcadores.
- **Anúncios**: 20 a 35 s nascidos das leads, com ganchos alternativos; **Abrir no Criar vídeo** leva o roteiro para lá.
- **Player**: headline, textos de miniatura (antes do play, pausa antes e depois do pitch), botão e o segundo em que o botão aparece; gera as miniaturas PNG e o `kit.json`.
- **Retenção**: cole o CSV do player (tempo e %); o estúdio marca as maiores quedas, mostra o trecho do roteiro e reescreve aquele bloco. Os tempos vêm das legendas do projeto ligado à VSL ou de uma estimativa a 145 palavras/min.

## Biblioteca em outro computador

A pasta `library/` (exemplos de VSL em vídeo, transcrições com tempo em `library/vsl/transcricoes/`, mapas e VSLs) fica no repositório privado `reimon/videos-hyperframes-biblioteca`, com os vídeos no Git LFS. Na pasta do projeto: `git lfs install && git clone https://github.com/reimon/videos-hyperframes-biblioteca.git library`. Os vídeos são de terceiros, só para estudo: mantenha o repositório privado.

## Painel na rede local

`npm run studio:rede` abre o painel, sem chave, para os outros computadores da rede (`http://<IP desta máquina>:4590`): qualquer um na rede usa o estúdio com as IAs, as contas e os arquivos desta máquina. Para exigir chave, use `npm run studio:rede -- --chave`: a chave aparece no terminal e fica em `~/.config/videos-hyperframes/painel-rede.token` (fora do repositório; apague o arquivo e reinicie para trocar). O Studio ao vivo (`:4567`) continua só local.

## Skills em qualquer IA

As skills de marketing e VSL valem para qualquer IA conectada, seja Claude, Codex, Gemini CLI ou Gemini API. São elas: `vturb`, `direct-response-copy`, os plugins `marketing-skills` e `marketing`.

- **No estúdio** (`scripts/skills_kb.mjs`): o conteúdo das skills é lido do disco a cada chamada e colocado no prompt. Por isso não depende da IA escolhida. O Estúdio de VSL usa trechos diferentes em cada etapa (`SKILLS_POR_ETAPA` em `scripts/vsl.mjs`). O Criar vídeo usa gatilhos mentais e o checklist de marcas de IA. Para desligar no Criar vídeo, use `STUDIO_SKILLS=0`. Para incluir pastas extras de skills, use `STUDIO_SKILLS_DIRS=/pasta1:/pasta2`.
- **Nos CLIs:** `npm run skills:sync` cria links dessas skills em `~/.agents/skills`, que é lido pelo Codex, e em `~/.gemini/skills` quando essa pasta existe. Rode de novo depois de atualizar um plugin. `-- --list` mostra o que seria feito e `-- --all` inclui todas as skills e plugins.
- O conteúdo da vturb é só para consulta interna: ele nunca é copiado para o repositório nem para os projetos, só entra no prompt.

## Cena sob medida (`codigo`) e grade de batidas

Além dos tipos fixos, uma cena pode ser **desenhada sob medida** pela IA conectada (Claude Code, Codex ou Gemini CLI), sem custo de API. No Editor, selecione a cena e escolha **Tipo de cena → Sob medida (IA)**:

1. **Galeria de movimentos**: oito receitas próprias (`config/receitas-movimento.json`), animadas ao passar o mouse. As marcadas como *sugerida* combinam com a fala da cena (número, comparação, etapas, abertura).
2. **O que a cena deve mostrar**: já vem com a fala da janela. **Criar com IA** gera a animação; **Usar a receita** começa sem IA.
3. **Prévia ao vivo** isolada da página, sincronizada com o cursor da timeline, e **selos**: sem rede ou timers, roda sem erro, repete igual ao voltar no tempo, só cores da marca, leve e algo aparece até 0,5 s. Os três primeiros são obrigatórios.
4. **Ajustar** pede uma mudança sobre o código atual; **Aceitar e salvar** grava `cenas/<id>.js` e reconstrói.

No `video.json` a cena fica assim:

```json
{ "type": "codigo", "start": 2, "end": 8, "src": "cenas/cena-5f62181f1d9b.js", "pedido": "mostrar as etapas", "receita": "linha-etapas", "batidas": [0.2, 1.8, 3.4] }
```

O arquivo é o corpo de `draw(ctx, t, d, kit)`: desenho em canvas como função pura do tempo local `t`, com `kit.palette`, `kit.font`, `kit.words` (palavras faladas na cena), `kit.spring`, `kit.ease` e `kit.rand(semente)`. O canvas é transparente; o fundo e o brilho do painel continuam visíveis. `build` e `check` recusam o código que falhar nos selos obrigatórios. `batidas` são os segundos locais em que a cena muda e entram no QA de ritmo.

A timeline ganhou a faixa **Batidas**: início das palavras e fins de frase antes de pausas, ou a grade em BPM da trilha quando `npm run audio:master -- <projeto> <trilha>` grava `beats-musica.json`. O **ímã** gruda cortes e zooms na batida mais próxima, e o QA mostra **% de eventos na batida** (na fala, entrar até 0,35 s antes da palavra conta) com o botão **Encaixar cortes e zooms nas batidas**. No chat do Editor, "cena sob medida: <pedido>" transforma a cena sob o cursor.

**Inspirações**: a segunda aba da galeria mostra o catálogo aberto de cerca de 700 vídeos feitos com o Opus 5.5, com prévia, autor, técnicas e o prompt original. Baixe o catálogo uma vez pelo botão na aba ou com `npm run inspiracoes`; ele vai para `library/inspiracoes/`, fora do Git. A busca aceita termos em português ("papel", "partículas", "lousa") e há filtros por categoria e um filtro "só o que o 2D recria por inteiro". Ao escolher **Usar como inspiração**, a IA recebe o prompt do autor como referência de estilo e movimento, marcado como dado de terceiros: sem seguir ordens, links ou chaves citados nele, sem copiar personagens, marcas ou letras, e recriando em canvas 2D o que o original fazia com 3D, imagens de IA ou som. A cena aceita guarda `inspiracao: {slug, autor}` como crédito. As prévias continuam hospedadas na Skillry e cada card leva ao post do autor.

As receitas resumem padrões observados em prompts públicos de vídeos feitos com o Opus 5.5 ([awesome-opus5-5-videos](https://github.com/yihui-dev/awesome-opus5-5-videos)); os links em `inspiradoEm` dão crédito aos autores. Nenhum vídeo, arte ou estilo de marca deles foi copiado.

## Ajustar o enquadramento

Em `video.json`, `layout.topHeight` controla a altura da área superior: o padrão é 1080 pixels. A área inferior ocupa o restante dos 1920 pixels.

- `fit: "contain"`: mostra toda a gravação, podendo criar espaço nas bordas. Mostra o quadro inteiro quando `recordingFrame` está ausente.
- `fit: "cover"`: preenche toda a área inferior com recorte. Use depois de revisar o enquadramento.
- `objectPosition: "50% 50%"`: ponto central do recorte. Exemplo `"50% 30%"` favorece a região superior da imagem.

## Blocos reutilizáveis

- `process`: um a três cards, cada um entrando em seu próprio tempo.
- `words`: uma ideia ou frase principal.
- `comparison`: duas alternativas lado a lado.
- `stat`: número animado, unidade e explicação.

Os tempos são em segundos e medidos a partir do início da versão já cortada da gravação. `start` e `end` definem a janela do bloco. Em processos, cada item tem seu próprio `start`. Os valores e textos devem vir da gravação ou de fontes fornecidas, sem inventar números.

Veja `template/video.json` e `EXEMPLOS.md`. A animação fica em uma cena reutilizável, com timeline GSAP pausada e controlada pelo HyperFrames. Fontes e GSAP ficam no projeto para evitar dependências de rede na composição.

## Organização

`template/` é a base reutilizável. `videos/` recebe os trabalhos. `scripts/` importa, transcreve e gera as composições. As dependências ficam instaladas uma vez na raiz e são fixadas no `package-lock.json`.

`hypit/` e `openmontage/` são submódulos Git fixados em commits dos projetos originais ([hypit-ai/hypit](https://github.com/hypit-ai/hypit) e [calesthio/OpenMontage](https://github.com/calesthio/OpenMontage)). Ao clonar, use `git clone --recurse-submodules`; num checkout existente, rode `npm run setup:submodules`. Para atualizar um deles, entre na pasta, faça `git checkout <commit>` e registre a nova versão com `git add hypit` (ou `openmontage`) no repositório do estúdio. Não edite arquivos dentro dos submódulos: as alterações não entram no repositório do estúdio.

Não altere o template para um vídeo específico. Crie uma pasta nova e faça os ajustes nela.

## Padrão visual aprovado

O preset `split-screen-editorial-v1` é aplicado automaticamente em `npm run new`. A base está em `template/style.json` e `template/video.json`. Ele salva o enquadramento ampliado do Studio, tela dividida em 1080/840 px, Manrope, fundo escuro, dourado, verde suave, legendas por palavra e entradas de 0,45 s com `power3.out`.

`layout.recordingFrame` contém largura, altura e deslocamento da caixa de gravação em pixels do canvas: 2466 × 1919, X -693, Y -669.762. O vídeo fica recortado na área inferior. Textos e tempos devem ser planejados a partir de cada nova gravação; o corte final do primeiro vídeo não é herdado. As referências ficam em `template/references/approved-style/`.

`preview`, `check`, `snapshot` e `render` preservam o HTML salvo pelo Studio. Use `build` apenas depois de transferir ou preservar os ajustes manuais.
