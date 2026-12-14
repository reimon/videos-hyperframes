# Sprint: inserção de efeitos em camada na timeline

## Objetivo

Permitir aplicar `live-cursor`, `clone-row`, `orbit-ring` e `code-body` no ponto escolhido da timeline ou da fala, sem exigir cortes manuais nem configuração repetitiva de arquivos. O efeito substitui temporariamente o conteúdo da trilha de cenas no intervalo escolhido e mantém a gravação sincronizada.

## Decisões de comportamento

- O menu **+ Efeito aqui** usa a posição da agulha como início e duração padrão de **1,5 segundo**, editável antes da aplicação. Limitar o fim à duração do vídeo e informar quando a duração for reduzida. No fim exato do vídeo, orientar o usuário a mover a agulha para um ponto anterior.
- Ao escolher um bloco de legenda, usar seu início e fim reais. Ao escolher uma palavra, usar seus tempos individuais. Se o intervalo não for válido, informar e não alterar o projeto. O usuário pode editar a duração antes de aplicar.
- A ação insere o efeito no rascunho, seleciona a cena no Inspetor e indica alterações pendentes. **Salvar alterações** persiste e atualiza a composição. A interface deve distinguir rascunho de prévia salva.
- O mesmo cálculo e as mesmas validações devem servir à timeline, à legenda e ao Chat IA. Não manter algoritmos divergentes no navegador e no servidor.
- Antes de reconstruir, preservar ou transferir as edições feitas no Studio para a fonte do template. Prévia, check e render continuam lendo o HTML salvo sem reconstrução implícita.

## Arquivos envolvidos

- `scripts/dashboard_ui.js` e `scripts/dashboard_ui.css`: menu, seleção de trecho, estado pendente, progresso e erros.
- `scripts/ai_command.mjs`: `interpretNleCommand`, interpretação dos comandos e resolução de âncoras.
- `scripts/project_editor.mjs` e `scripts/dashboard.mjs`: validação, persistência e interface com o editor. Extrair a operação de intervalo para um módulo compartilhável, conforme a arquitetura escolhida.
- `scripts/person_cutout.mjs`: geração de recorte e resultado do fundo limpo; preservar arquivos válidos em falhas ou novas tentativas.
- `scripts/scenes.mjs` e componentes dos efeitos: sincronização da mídia e composição.
- `scripts/test_studio_features.mjs` e testes de interface pertinentes.

## 1. Inserção e preservação das cenas

Adicionar o menu à `.rm-tl-bar`, com os quatro efeitos e duração editável. Criar uma operação determinística que recebe cenas, intervalo, tipo e parâmetros, valida os dados e retorna o conjunto atualizado e a seleção, sem modificar o estado original em caso de erro. Usar a fábrica existente `makeDefaultScene`, ou extrair uma fábrica compartilhada equivalente. Para `live-cursor`, resolver o nome legível da marca a partir da estrutura real do projeto, com fallback neutro quando não houver nome.

Para a janela `[início, fim)`, remover apenas os trechos de cenas abrangidos, preservar os trechos anteriores e posteriores e inserir o efeito uma vez, inclusive quando a janela atravessar múltiplas cenas ou espaços vazios. Preservar parâmetros e conteúdo fora da janela. Definir e implementar o tratamento de eventos internos com tempos absolutos e de animações ao retomar uma cena: não deslocar nem apagar conteúdo silenciosamente. Se não for possível manter o comportamento de uma cena ou gerar fragmento válido, bloquear a operação com explicação e manter o rascunho intacto. Não criar intervalos de duração zero ou sobrepostos; respeitar a precisão e as regras de duração do projeto.

**Aceite:** inserções dentro de uma cena, em bordas, atravessando cenas e em espaços vazios produzem intervalos válidos e mantêm o conteúdo fora da janela. Cenas incompatíveis ou dados inválidos geram mensagem sem perda de alterações. A cena inserida aparece selecionada e como alteração pendente.

## 2. Inserção por legenda ou palavra

Manter o clique existente para navegar pela legenda e oferecer ação identificável **Aplicar efeito neste trecho**. Exibir e usar os tempos do trecho selecionado; para palavra, usar os tempos individuais e não os do bloco inteiro. Usar as legendas em edição como fonte quando houver alterações pendentes. Se não houver tempo de palavra confiável, informar a limitação e permitir escolher o bloco, sem inventar precisão.

**Aceite:** escolher uma palavra ou bloco insere o efeito no intervalo mostrado, inclusive após edição de legenda ainda não salva. Falta de tempo válido não altera cenas nem legendas.

## 3. Arquivos de recorte e fundo

Verificar os arquivos efetivamente existentes e utilizáveis conforme os parâmetros e dependências de cada efeito. Os padrões atuais de `live-cursor`, `clone-row` e `orbit-ring` usam recorte e fundo limpo; `code-body` usa recorte e não exige fundo limpo. Respeitar caminhos personalizados válidos, sem tratar uma propriedade em `video.json` como prova de que o arquivo existe.

Quando faltar algo, apresentar ação para preparar os arquivos, mantendo o efeito como operação pendente até a tarefa terminar. A geração pode produzir o recorte sem produzir o fundo limpo: conferir o resultado e os arquivos separadamente antes de aplicar. Informar progresso e permitir retomar ou cancelar. Em falha, cancelamento ou resultado parcial, manter o projeto e o rascunho utilizáveis, sem declarar sucesso nem criar cena quebrada. Não sobrescrever arquivos válidos sem necessidade; preservar os anteriores durante tentativas e falhas. Evitar tarefas duplicadas e conferir se o projeto e o rascunho ainda são os mesmos ao concluir uma tarefa assíncrona.

**Aceite:** cada efeito só é aplicado quando suas dependências estão disponíveis. Falha parcial, cancelamento e repetição mostram o estado correto, preservam edições e arquivos existentes e permitem nova tentativa.

## 4. Chat IA e edições pendentes

Implementar o suporte em `scripts/ai_command.mjs`, contemplando modo IA e fallback local. Exemplos: “coloca live cursor nos primeiros 2 segundos”, “adiciona clone row quando eu falo planejamento” e “coloca orbit ring de 4s a 6s”. Interpretar o pedido e aplicar a mesma operação validada da timeline, em vez de confiar em uma lista de cenas arbitrária retornada pelo modelo.

Buscar a palavra na transcrição completa e nos tempos individuais, incluindo ocorrências depois das primeiras 25 legendas. Normalizar maiúsculas, acentos e pontuação sem modificar o texto original. Se houver várias ocorrências, apresentar os trechos e tempos para escolha; se não houver correspondência ou tempos válidos, explicar e não alterar o projeto. Usar o estado de legendas e cenas que o usuário vê, inclusive rascunhos pendentes. Impedir que requisições concorrentes, atualização de dados ou geração de recorte descartem alterações; em caso de conflito, preservar o rascunho e pedir uma nova aplicação sobre o estado atual.

O Chat deve seguir o mesmo fluxo de dependências e o mesmo estado de rascunho da inserção manual. Não reconstruir automaticamente por um caminho que ignore alterações do Studio.

**Aceite:** comandos por tempo e palavra produzem o mesmo resultado que a interface, inclusive no modo local. Palavras repetidas pedem escolha; ausência, conflito ou falha deixam o projeto intacto. Alterações pendentes de cenas e legendas permanecem disponíveis.

## 5. Sincronização e validação

Garantir que o recorte referente ao projeto inteiro seja reproduzido no tempo correto da gravação ao entrar em um efeito no meio do vídeo. Verificar início, meio e fim de cada efeito, reprodução contínua e busca direta em ordem diferente. Conferir enquadramento, transições, áudio e legendas na prévia salva e em um MP4 renderizado. Os quatro efeitos devem funcionar sem reiniciar a imagem da pessoa no começo da gravação.

Adicionar testes significativos para intervalos internos, múltiplas cenas, lacunas, bordas e fim do vídeo, fragmentos curtos, eventos internos e rejeição sem mutação. Cobrir dependências por efeito, arquivo ausente, geração parcial, falha, cancelamento, repetição e preservação de rascunhos. Cobrir comandos por tempo e palavra, ocorrência repetida, palavra ausente, palavras após as primeiras 25 legendas e fallback local. Exercitar a interface para seleção, estado pendente, salvamento e retorno da tarefa assíncrona.

Executar `node --check scripts/dashboard_ui.js`, `npm run test:studio` e os testes adicionais criados. Em um projeto de teste, executar `npm run check -- <slug>`, inspecionar quadros no início, meio e fim e conferir a experiência no Editor e no render. Registrar resultados e quaisquer limitações; testes automatizados não substituem a verificação visual.

**Aceite final:** testes pertinentes passam; os quatro efeitos aparecem e permanecem sincronizados na prévia e no render; o fluxo não perde alterações, não inventa tempos e não apresenta sucesso quando faltam arquivos.
