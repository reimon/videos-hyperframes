# Atribuir a responsabilidade ao Dot

Documentação oficial consultada em 15/10/2026:

- https://learn.chatgpt.com/docs/dots/computers-and-apps
- https://learn.chatgpt.com/docs/build-skills

O usuário confirmou que usa seu Dot dentro do Codex. A skill instalada no Mac pode ser lida pelo Dot com o computador conectado e disponível. A conexão de computador do Dot é própria; não deduza que a conexão do Codex/Work Sync já a autoriza. A documentação informa que o Mac precisa estar online e com o app ChatGPT aberto para uso pelo Dot.

Nesta sessão, a automação de interface recusou acesso ao app Codex. Nenhuma configuração interna de Dot foi alterada, nenhuma tarefa recorrente foi criada e nenhum agente foi alegado como ativado. Não tente contornar essa restrição editando bancos/configurações internas do aplicativo. O arquivo `assets/DOT-PROMPT.md` é a atribuição pronta para o usuário enviar ao seu Dot.

Envie o conteúdo do prompt ao Dot. Ele deverá confirmar que consegue ler a skill e o perfil no computador conectado, revalidar no Chrome as contas do Metricool registradas em `editorial/connections/metricool.json` e iniciar o radar, apresentando temas antes de produzir. Se a skill ainda não aparecer no seletor, a documentação orienta que mudanças são detectadas automaticamente e reiniciar o aplicativo pode atualizar a descoberta. Como alternativa, o prompt aponta o caminho exato do SKILL.md.

Instalar uma skill não cria nem ativa automaticamente uma responsabilidade no Dot. Instalar Metricool não identifica automaticamente a marca ou as redes a publicar. Use confirmação na interface ou leitura do conector para cada estado.
