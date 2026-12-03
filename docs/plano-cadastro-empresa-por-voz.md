# Cadastro da empresa por voz e primeiro vídeo

Ajudar Reimon a explicar o que a empresa dele faz em uma conversa por voz no Dublo Studio e sair com um **Brand Kit completo** salvo e uma **recomendação de primeiro vídeo pronta para criar em 1 clique**. O Brand Kit, o histórico e os materiais ficam no Mac para orientar todos os próximos vídeos.

**Piloto individual no Dublo Studio.** Reimon vai testar o fluxo no próprio Studio com a empresa dele, usando preferencialmente processamento local no Mac (e aproveitando o que o Dublo já possui em produção).

## Escopo

- **Conversar em português brasileiro por voz com baixa latência.** Reimon inicia a sessão uma vez, fala naturalmente com detecção de fim de fala (VAD por turno) e pode interromper a resposta a qualquer momento com o botão **"Interromper e falar"** (atalho `Espaço`) ou por detecção acústica quando estiver usando fone/AEC. O chat permanece visível para acompanhar o texto e anexar materiais.
- **Anexar imagens, documentos e vídeos de exemplo e colar links durante a conversa.**
  - Quando Reimon colar o **link do site da empresa**, o Studio reutiliza o extrator de marca (`brand_from_url.mjs`) para puxar logo, paleta de cores e resumo inicial automaticamente, deixando a conversa apenas refinar e confirmar os detalhes.
  - Quando colar um **link ou arquivo de vídeo de referência**, o Studio reutiliza o analisador existente (`clone_video.mjs`: `yt-dlp`, `ffprobe` e `whisper`) para extrair duração, fala e quadros, ou avisa com clareza caso o link esteja bloqueado e pede o arquivo MP4/MOV.
  - Empresas sem site nem materiais prontos começam normalmente apenas conversando.
- **Consolidar tudo diretamente no Brand Kit oficial do Dublo (`brands/<id>.json`).** Em vez de criar um perfil isolado, a conversa preenche e atualiza em tempo real um Brand Kit editável com nome, badge, série, cores, logo, resumo do negócio (`businessSummary`), público (`audience`), tom de voz (`tone`) e palavras-chave (`keywords`).
- **Entregar a recomendação pronta para gravar ou gerar com 1 clique.** O assistente apresenta no chat (e resume em voz alta) a ideia do primeiro vídeo, por que começar por ela, a sugestão de abertura e o que preparar. Ao final, oferece o botão **"Criar este primeiro vídeo agora"** para abrir o fluxo **Clonar Vídeo** ou **Criar do roteiro** já preenchido com o Brand Kit e o gancho inicial.
- **Privacidade e processamento local no Mac.** Voz, transcrição, anexos, Brand Kit e histórico ficam salvos localmente no Mac. Ao reabrir a conversa, o histórico em texto, os anexos e o Brand Kit editável são restaurados. O áudio do microfone é processado apenas durante o turno (em memória ou temporário descartado imediatamente após a transcrição) e nunca fica guardado no histórico.

## Fluxo proposto

**Iniciar a conversa → falar, colar site ou anexar materiais → revisar e ajustar o Brand Kit ao vivo → ouvir a recomendação → clicar para iniciar o primeiro vídeo (ou consultar o roteiro para gravar).**

Exemplo: se Reimon colar o site da empresa e depois enviar um vídeo dizendo *"Quero um vídeo com esse ritmo"*, o Studio já identifica a logo e o negócio pelo site, analisa a abertura e as trocas de cena do vídeo de referência em segundo plano e propõe o primeiro vídeo adaptado à oferta da empresa.

## Limite da primeira versão

O piloto entrega a conversa multimodal, o Brand Kit salvo em `brands/<id>.json`, a recomendação falada/escrita e o atalho de 1 clique para preencher o primeiro vídeo (sem renderizar o MP4 automaticamente no fim da conversa). O acesso multiusuário para outras empresas fica para etapas posteriores.

## Arquitetura técnica e aproveitamento do Dublo

O piloto nasce integrado ao Dublo Studio atual (`dashboard.mjs` + `dashboard_ui.html`), antes da criação de qualquer projeto em `videos/`:

- **Voz (STT e TTS) com meta de latência < 2,5 s:**
  - *Entrada (STT):* captura no navegador com VAD por turno e envio do trecho para `whisper.cpp` local (modelo multilíngue em cache no M2 Max de 32 GB), descartando o áudio bruto logo após transcrever.
  - *Saída (TTS):* síntese de voz em português brasileiro usando vozes do macOS (`say` / `AVSpeechSynthesizer`) ou `speechSynthesis` para resposta imediata, com botão visível de interrupção e suporte opcional a interrupção acústica (barge-in) quando houver fone ou cancelamento de eco.
- **Cérebro da conversa vs. análise visual em segundo plano:**
  - *Conversa por voz (rápida):* modelo de texto leve via **Ollama** quando offline, ou seleção das CLIs locais já detectadas pelo Dublo (`agy`, `claude`, `codex`, `gemini` via `ai_command.mjs`) quando online, mantendo o turno ágil.
  - *Anexos visuais e documentos (assíncrono):* processamento em segundo plano para PDF, imagens e quadros-chave de vídeo usando um modelo de visão no Ollama (ou extração de texto/miniaturas), sem travar o chat por voz.
- **Persistência:** conversas e anexos salvos em pasta local do estúdio (`work/brand-sessions/<id>/`) e o perfil consolidado salvo diretamente como Brand Kit padrão (`brands/<id>.json` + `brands/logos/`).

## Etapas propostas

1. **Provar o loop de voz rápido no Mac (< 2,5 s).** Ligar o microfone no Studio com VAD por turno, transcrever em português brasileiro via `whisper.cpp` local, gerar resposta curta e reproduzir em voz alta com voz brasileira do macOS. Validar o botão/atalho **"Interromper e falar"** com a rede desligada e medir a latência ponta a ponta antes de habilitar barge-in automático no alto-falante.
2. **Conectar a conversa ao Brand Kit editável.** Ligar o modelo de conversa ao painel lateral de Brand Kit ao vivo (reutilizando `brands.mjs` e `brand_from_url.mjs`). Garantir que correções manuais no painel sejam lidas no turno seguinte da conversa e que tudo persista ao fechar e reabrir o Studio.
3. **Adicionar materiais e links na conversa.** Integrar PDF, imagem, link de site (`brand_from_url.mjs`) e vídeo MP4/link (`clone_video.mjs` + análise visual em segundo plano). Testar tanto um link acessível quanto um link bloqueado, confirmando que o Studio informa o que conseguiu extrair e pede o arquivo quando necessário, sem bloquear o chat.
4. **Entregar a recomendação e o atalho de 1 clique.** Usar o Brand Kit confirmado e o objetivo do momento para gerar a ideia, o motivo de começar por ela, a frase de abertura e a lista do que preparar/gravar, exibindo no chat, resumindo em voz alta e conectando o botão **"Criar este primeiro vídeo agora"** ao fluxo **Clonar Vídeo / Criar do roteiro**.

## Como saber se o piloto funcionou

- **Modo offline e latência:** com a rede desligada e os modelos locais ativos, completar uma conversa em português brasileiro em até ~2,5 s por turno, interromper uma resposta, corrigir um detalhe no Brand Kit e ouvir a resposta seguinte já usando a correção.
- **Empresa sem site:** completar uma conversa do zero para um negócio sem página na web, saindo com um `brands/<id>.json` válido e instruções concretas para gravar o primeiro vídeo.
- **Links e anexos:** com a rede ligada, colar um link de site (preenchendo logo/cores/resumo), um vídeo acessível e um link bloqueado; o Studio explica o que conseguiu ler e mantém a conversa fluida enquanto processa anexos.
- **Continuidade e privacidade:** fechar e reabrir o Studio e encontrar histórico, anexos, Brand Kit e recomendação intactos, sem nenhum arquivo de gravação do microfone salvo no histórico ou em pastas temporárias.
