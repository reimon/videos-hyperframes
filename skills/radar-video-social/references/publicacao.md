# Publicação após validação

## Conexão e plano

Esta skill coordena a publicação, mas não guarda sessões de login, tokens ou um publicador próprio. Leia [metricool.md](metricool.md) para os destinos e o acesso verificados. O usuário confirmou que configurou o site. Na conferência de 15/10/2026, o Chrome estava autenticado na marca `kaiketsu_mentoring` e as três redes estavam conectadas; o plugin apareceu como não instalado nesta sessão e o navegador integrado pediu login. Use o Chrome autenticado sem exigir instalação do plugin. Revalide a conexão no ambiente atual antes de agir.

Se um conector Metricool autenticado estiver disponível, consulte as marcas/contas e use-o. Caso contrário, opere pela interface no Chrome do Mac conectado. Não compre assinatura, crie aplicativo de desenvolvedor, amplie permissões ou aceite termos por inferência. Não invente endpoints, IDs remotos nem ferramentas; não extraia credenciais do navegador. Se faltar acesso no ambiente do Dot, continue a pesquisa/produção independente e peça apenas a conexão que falta.

O editor foi inspecionado sem mídia, texto ou postagem salva. Publicação automática foi observada para Instagram e TikTok; o LinkedIn estava selecionável como empresa e tinha aviso de mais 14 dias de promoção. O planejador mostrou 0 de 20 publicações usadas no mês. Esses sinais precisam ser revalidados e não provam que uma postagem já foi enviada. Escopos OAuth não foram consultados.

Antes da validação final, apresente `publication-plan.json`: cada destino traz plataforma, ID real da conta ou `account_selector` da interface conforme `metricool.md`, perfil visível, visibilidade escolhida, modo imediato/agendado, horário/fuso quando houver, arquivo de vídeo previsto, arquivo de legenda, capa e configurações específicas. Valores ausentes ficam nulos e bloqueiam somente a publicação. Não suponha que o perfil usado para navegar seja a conta de destino.

Exemplo de estrutura, a preencher com contas verificadas:

```json
{
  "destinations": [
    {
      "platform": "instagram",
      "account_id": null,
      "handle": null,
      "visibility": null,
      "mode": "publish",
      "scheduled_at": null,
      "timezone": "America/Bahia",
      "media_file": "exports/instagram.mp4",
      "caption_file": "publishing/instagram.txt",
      "cover_file": "publishing/capa-vertical.jpg",
      "options": {}
    }
  ]
}
```

Os caminhos do plano são relativos ao diretório do episódio. Para LinkedIn e TikTok, use destinos separados. Depois de preencher o plano, inclua-o nos arquivos da revisão final. Um novo ID, legenda, arquivo, capa, visibilidade ou horário altera o pacote e pede validação da mudança. Uma aprovação já dada continua válida para arquivos e destinos idênticos.

## Requisitos a conferir ao publicar

Não congele limites de duração/tamanho ou versões de API como verdades permanentes. Consulte o conector e as páginas oficiais no momento de uso.

- **Instagram:** confirme conta elegível e permissões para publicar. Na API, criação/upload do contêiner e processamento não são publicação; espere o estado apropriado e confirme o item publicado. Verifique capa e enquadramento do Reel na prévia oferecida pela plataforma. Documentação: https://developers.facebook.com/docs/instagram-platform/content-publishing/ (acesso web retornou 429 durante esta preparação; conferir de novo ao integrar).
- **LinkedIn:** identifique pessoa ou organização e permissão correspondente. Vídeo processado como `AVAILABLE` ainda precisa de um post. A Videos API permite vincular vídeo, capa e recursos de legenda conforme sua versão; não suponha suporte a SRT em português, pois a documentação consultada restringe legendas auxiliares a inglês. As legendas em pt-BR embutidas no vídeo permanecem visíveis. Fontes: https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/videos-api e https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api.
- **TikTok:** não prometa que um utilitário privado com nova API própria será elegível a postagem pública. As diretrizes consultadas restringem clientes não auditados a privado e não aceitam uma ferramenta destinada somente a contas internas como caso de Direct Post. Use integração elegível ou interface disponível. Consulte creator info, limite de duração e opções de privacidade atuais; a pessoa escolhe a visibilidade e os controles exigidos. Respeite consentimento antes do upload, divulgações aplicáveis e qualquer aceite que precise ser feito pelo usuário. Fonte: https://developers.tiktok.com/doc/content-sharing-guidelines.

## Envio e recuperação

Antes de enviar, registre a exportação com QA comum e vincule a decisão real por `approve-export --export-id ... --actions publish`. Uma aprovação já recebida para o pacote idêntico pode ser vinculada sem pedi-la novamente; entrega apenas para revisão não autoriza esse registro. Alterações em insumos, MP4, manifesto ou QA invalidam o vínculo. Use `campaign.py guard publish --platform ...`, depois `begin-publish` imediatamente antes do primeiro upload. Envie somente os bytes, legenda, capa e destino aprovados. Registre IDs retornados pelo provedor. Espere processamento e confirme URL/visibilidade antes de registrar `published`. Um upload iniciado fica `processing` ou `in_flight`, não publicado. Um agendamento confirmado fica `scheduled`, com recibo e horário, não já publicado.

Se houver timeout após envio, marque `unknown` e consulte o item/agenda pelo ID ou pela chave da tentativa. Nunca reenvie automaticamente quando não sabe se a primeira postagem foi criada. `receipt` registra a reconciliação observada; falha comprovada pode ter uma nova tentativa limitada, sem duplicar redes já concluídas. O helper mantém no máximo duas tentativas automáticas por destino/pacote; além disso, investigue e peça uma decisão se ela for necessária.

Ao encerrar, apresente uma linha por rede: conta, publicado/agendado/pendente/falhou, link ou recibo real e eventual pendência. Não declare três publicações se só uma foi confirmada. Não publique o REA existente durante a instalação desta skill: esta solicitação cria o fluxo reutilizável, não uma campanha retroativa.
