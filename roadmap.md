# Fidelidade das abas do cliente ao Remix
- [x] Preparar os contratos de busca web, leitura de páginas, imagens e áudio com validação JSON/multipart e proteção das chaves, sem alterar planos ou chaves existentes; 92 testes passaram e os cinco endereços na prévia recusaram acesso sem chave com 401. Serviços permanecem desativados, sem envio ao fornecedor ou cobrança.
- [x] Definir abordagem de cobrança delegada por Gabriel: pacotes separados da franquia de tokens; não inventar conversão fixa nem descontar a franquia atual.
- [ ] Implementar encaminhamento, cobrança separada e verificar chamadas reais de busca, páginas, imagens e áudio: depende de modelos compatíveis e tarifas do fornecedor para definir os pacotes separados; publicação também pendente. A conexão cadastrada atualmente só contém modelos de conversa.
- [x] Preparar embeddings com validação de entrada/vetores, combos autorizados, consumo nativo e nome público; 66 testes passaram e a prévia recusou chamadas sem chave e sem entrada com 401/400.
- [ ] Confirmar uma chamada real de embeddings e liberar para clientes: o fornecedor atual só tem combos de chat cadastrados; falta um modelo de embeddings disponível e um combo autorizado. Não anunciar nos planos nem alterar chaves antigas; publicação também pendente.
- [x] Completar Modelos, Chaves de API, Configuração, Seu plano e Conta com os cartões do Remix, mantendo cores, dados reais e proteção das credenciais. Tarifas não disponíveis permanecem não informadas; compra e recarga vão ao WhatsApp, sem copiar PIX ou reset pago.
- [x] Conferir as cinco abas autenticadas em 1580, 390 e 320 px sem transbordamento, selecionar modelos por chave, copiar URL e salvar/reler cadastro com conta temporária; 204 testes passaram e os registros de teste foram removidos.

# Limite simultâneo do Nader Habid
- [x] Aplicar somente à chave do Nader o máximo de 5 chamadas simultâneas, mantendo 15 requisições por minuto e os demais clientes sem limite simultâneo.
- [x] Liberar a vaga no encerramento ou cancelamento em todos os protocolos públicos; sexta chamada recusada no banco e pelo endereço público da prévia com HTTP 429. Suíte completa: 194 testes. Compatibilidade com a versão publicada verificada; campo editável incluído em Acessos.

# Painel no celular
- [x] Ajustar navegação, resumos, abas e formulários para telas estreitas, preservando dados e regras.
- [x] Verificar as nove abas em 320, 390, 768 e 1580 px sem transbordamento; criar e reler uma chave temporária em Chaves, Acessos e Estatísticas. Conferir edição de conexão sem expor credenciais; 20 testes passaram. Conferência com conta de teste, não com a conta do dono; registros e acesso temporários removidos.

# Logs do painel
- [x] Refinar visual e efeitos ao vivo; capturar fornecedor, cache informado, duração e status reais por tentativa de membro do combo, sem estimar histórico. Separar HTTP recebido do resultado da transmissão.
- [x] Validar quatro chamadas reais com JSON e SSE, duração/status e releitura no painel; cache ausente preservado como desconhecido. Privacidade entre contas e celular sem transbordamento verificados; dados temporários removidos; 51 testes direcionados passaram.
- [ ] Publicar a captura dos Logs para as novas chamadas no domínio dos clientes; depende de publicação.
- [x] Substituir Apelidos por Logs com mapa de conexões, fornecedores e tabela no tema do site, usando apenas dados existentes.
- [x] Verificar abertura autenticada com 37 registros reais, atualização manual, computador e celular sem transbordamento; 3 testes passaram e build OK. Campos sem histórico permanecem indisponíveis.
- [x] Tirar o scroll horizontal de dentro do card Ao vivo no celular: mapa em coluna única que cabe na largura do card até 767 px, mapa original com o hub ao centro a partir de 768 px. Medido sem scroll interno em 320, 390, 480, 768 e 1580 px; 7 testes de registro passaram e build OK. Dados fictícios removidos.

# Aplicação real dos planos
- [x] Conferir e aplicar Max na chave indicada, sem trocar a credencial ou apagar consumo.
- [x] Garantir persistência da troca pelo painel e verificar modelos efetivamente autorizados.
- [x] Aplicar franquia diária com renovação em Brasília, confirmada por Gabriel; preservar pacotes Tokens e histórico. Contadores individuais registram somente novas chamadas, sem estimar uso anterior.
- [x] Testar troca e releitura no painel com conta temporária, saldo real da chave indicada, captura diária, bloqueio nos três protocolos, consumo de ontem e retorno a Tokens sem resetar histórico.
- [ ] Publicar a nova apresentação de franquia diária no painel e na consulta pública; a regra de autorização já foi aplicada ao banco compartilhado.

# Codex
- [x] Aceitar Responses nativa preservando autenticação, planos, ferramentas e eventos SSE.
- [x] Verificar encaminhamento, consumo, bloqueios e consulta pública: 144 testes passaram; endereço reconhecido na prévia.
- [x] Validar fornecedor real com eventos Responses, chamada de ferramenta, retorno da ferramenta e consumo atualizado na página Codex; chave temporária removida.
- [ ] Publicar e confirmar no aplicativo Codex do cliente: depende de publicação e acesso ao aplicativo dele.

# Chat dentro do painel
- [x] Refinar o visual inspirado no Claude; conferir computador, celular e campo de mensagem com conversa simulada, sem alterar dados da conta.
- [x] Abrir Chat token abaixo da navegação, mantendo criação e histórico no painel.
- [x] Verificar abertura sem sair do painel no navegador; seleção e limpeza de histórico cobertas por testes.

# Modelos por plano
- [x] Confirmar no gateway real e no site publicado que a chave Max lista Haiku 5.5, Sonnet 5.5, Opus 5.5 e Fable 5.1, recusando Fable 5.2 com 403 em Messages, count_tokens, Chat Completions e Responses; reforçar testes de Tokens, Mensal, GPT e Combo (66 testes passaram), sem alterar planos, credenciais ou gastar tokens.
- [x] Retirar DeepSeek do Pro Mensal e Gemini do Enterprise Mensal, mantendo preços e limites.
- [x] Vincular novas chaves aos modelos do plano escolhido, com seleção no painel e bloqueio no gateway.
- [x] Manter as cinco chaves existentes no plano Tokens sem alterar credenciais, saldo, validade ou limites.
- [x] Verificar criação, troca e persistência do plano no painel com conta temporária; catálogo restrito e recusas nas três operações públicas; 114 testes passaram.

# Estatísticas individuais das chaves
- [x] Abrir janela ao clicar na chave com pacote, consumo e saldo.
- [x] Registrar consumo por modelo com segurança e mostrar o mais utilizado sem inventar histórico.
- [x] Verificar 79 testes e janela no navegador em desktop e celular com dados temporários; conferir sem histórico e sem limite.

# Ordem dos modelos
- [x] Exibir Opus 5.5 antes de Fable 5.2 na página principal e nos catálogos do painel.
- [x] Verificar listas no navegador com catálogo simulado e conta temporária; 68 testes passaram e a ordem dos membros permanece intacta.

# Fidelidade do card público
- [x] Reproduzir composição das três capturas nas cores do site sem alterar o consumo.
- [x] Verificar saldo, abas, expansões, cópia e telas estreitas no navegador (dados e resposta simulados; 61 testes passaram).

# Consumo de tokens
- [x] Definir limite por chave; verificar criação/edição no painel e saldo individual público com chave real temporária.
- [x] Aproximar catálogo, documentação e expansões das capturas sem encaminhar clientes ao painel.
- [x] Restringir painel a administradores e verificar recusa com cliente autenticado.
- [x] Adicionar card de clientes abaixo de Abrir Painel, com abas, consulta de combos e exemplos nas cores do site.
- [x] Manter consumo real por conta no painel e consumo individual por chave no card; sem estimar ou preencher histórico.
- [x] Capturar consumo informado pelo fornecedor no Chat e nas chaves dos clientes por conta.
- [x] Exibir e verificar o card de tokens acumulados, soma concorrente e divisão de entrada/saída com dados temporários.
- [ ] Confirmar incremento com resposta real do fornecedor: bloqueado por recusa 400 no Chat e em /messages da conexão ativa.

# Acesso restrito
- [x] Bloquear cadastro público e permitir apenas Gabriel e Paulo no painel.
- [x] Preparar conta de Paulo com senha segura e troca da própria senha no painel.
- [x] Verificar contas permitidas, recusas de acesso e troca de senha com novo login.

# Chat de teste
- [x] Criar conversas separadas com histórico por conta.
- [x] Adicionar aba Chat e seleção dos combos das conexões.
- [x] Enviar mensagens ao provedor conectado com respostas em tempo real.
- [x] Verificar envio, troca de conversas e histórico após recarregar.
- [x] Corrigir envio após trocar de modelo na mesma conversa e verificar histórico preservado.

# Acesso dos clientes
- [x] Verificar descoberta dos combos com os campos esperados pelo Claude e preservar compatibilidade OpenAI (chave temporária, resposta 200 com um combo).
- [ ] Confirmar descoberta no aplicativo Claude: aguarda publicação; o endereço publicado ainda retorna a lista sem os campos Anthropic.
- [x] Restringir listagem, configuração e chamadas das chaves dos clientes apenas aos combos.
- [x] Corrigir formato JSON da validação Anthropic e verificar chamada real e testes na prévia.
- [ ] Confirmar troca para Fable 5.2 no Claude: aguarda publicação e conexão ativa que ofereça esse combo (catálogo atual não inclui Fable 5.2).
- [x] Preparar API no domínio próprio com autenticação por chave e controles existentes; aguarda publicação para o domínio servir esta versão.
- [x] Exibir configuração para Claude Code e terminal, esclarecendo a limitação do Claude Desktop.
- [x] Testar chamadas reais OpenAI, recusas sem chave, revogação e apresentação no painel.
- [ ] Validar Claude Code: bloqueado pelo provedor, que responde a /messages com eventos incompatíveis com Anthropic; Claude Desktop não permite substituir a API nativa.

# Repor a cópia remixada
- [x] Criar as contas de acesso (suporte@nexapro.site admin, suportezirionai@gmail.com admin, paulojuniorbls@gmail.com cliente) e verificar login das três.
- [x] Reativar o bloqueio de cadastro público depois de criar as contas.
- [ ] Recadastrar as conexões dos provedores: aguarda as chaves de cada fornecedor.
- [ ] Reemitir as chaves dos clientes e as regras de IP.
- [ ] Publicar no domínio painel.tokens-token.com.
# Assinatura Tokens Pro
- [x] Trocar a assinatura dos cards Mensal e GPT de "Nexa Cloud" para "Tokens Pro", mantendo a logo verde (Gabriel, 2026-12-10).
- [x] Cards de Tokens: fundo escuro do site, checks verdes e nome "TOKENS PRO" no topo (Gabriel, 2026-12-10).
- [x] Verificar no navegador a assinatura nos cards Mensal, GPT e Tokens, sem "Nexa" e sem fundo branco/laranja; 114 testes passaram.

# Desenho comum dos planos
- [x] Usar o card de referência dos Tokens também nos planos Mensal e GPT, sem mudar preços, limites ou links.
- [x] Verificar Tokens, Mensal e GPT no navegador em desktop e celular; 114 testes passaram.

# Mensagem pronta no botao contratar plano
- [x] planPurchaseMessage/planPurchaseUrl em src/lib/plans.ts; cards Tokens, Mensal, GPT e Combo usam o link com o texto
- [x] PLANS_WHATSAPP_NUMBER = 5521998816461 (numero enviado pelo Gabriel em 2026-12-10)

# Combo no desenho comum
- [x] Cards de Combo passam a usar o mesmo card de Tokens/Mensal/GPT, com limite diario, preco /mes e selo MELHOR VALOR no 20X
- [x] Lista de beneficios do Combo so com a renovacao do limite (Gabriel confirmou em 2026-12-10)

# Distancia entre cards no PC
- [x] Tokens, Mensal e GPT com 24px entre cards (antes 16px)
- [x] Combo com a mesma distancia do mensal: 24px entre cards (antes 112px)

# Dados do card de atividade
- [x] Mostrar consumo acumulado real e quantidade exata de chaves ativas da conta.
- [x] Mostrar a soma de chamadas registradas, identificando que não há separação diária no histórico existente.
- [x] Verificar com a conta do dono, testes e apresentação no celular.
- [ ] Exibir chamadas exatas de hoje: bloqueado pela ausência de histórico diário; os registros existentes são acumulados.

# Indicador de hoje
- [x] Registrar novos tokens por dia no horário de Brasília, sem preencher histórico inexistente.
- [x] Mostrar o consumo diário ao lado do círculo verde.
- [x] Preencher o círculo somente ao atingir 5.000.000.000 tokens no dia (meta confirmada por Gabriel).
- [x] Testar captura atômica com dados fictícios revertidos, virada do dia e leitura na conta do dono; 126 testes passaram.
- [ ] Observar incremento no painel com uma nova resposta real do fornecedor: aguarda nova chamada; não houve consumo novo durante a conferência.

# Tradução completa das páginas do cliente
- [x] Completar inglês em Minha Chave, Nexa Cloud, Docs, Status, Reembolso, Termos e Entrar, incluindo estados e textos dinâmicos.
- [x] Conferir alternância de idioma, navegação, abas autenticadas e persistência sem alterar dados dos clientes. Conta temporária real e cards preenchidos com respostas fictícias isoladas; 27 testes passaram.

# Ciclos de franquia em 24 horas
- [x] Guardar o ciclo e seu consumo real por chave, sem alterar pacotes Tokens.
- [x] Bloquear franquia esgotada antes do prazo; manter saldo após 24 horas e renovar quando ele zerar.
- [x] Atualizar saldos, horários e textos no painel do cliente e do dono, em português e inglês.
- [x] Testar os exemplos confirmados no banco e no navegador com dados temporários removidos; 217 testes passaram.
- [ ] Publicar a nova apresentação e os textos; a regra de autorização já está no banco compartilhado.

# Preços de Tokens na /tokens-pro
- [x] Reajustar os pacotes de tokens da /tokens-pro: 30M R$29,90 · 50M R$39,90 · 100M R$49,90 · 150M R$64,90 · 200M R$79,90 · 250M R$99,90, mantendo a /planos da GG Max com os preços anteriores.
- [x] Conferir os valores nos cards, na janela de compra e na /planos no navegador; 40 testes passaram e build OK.
- [ ] Publicar os novos preços no domínio dos clientes; depende de publicação.

# Atalho administrativo em Minha Chave
- [x] Autorizar somente a conta confirmada vendas@nexapro.site como administradora, preservando clientes e chaves existentes.
- [x] Adicionar atalho ao Painel com verificação administrativa no servidor e cache separado por conta.
- [x] Conferir navegação com sessão real de vendas e recusa para cliente comum; 12 testes passaram. A senha informada foi recusada e não foi alterada.
- [ ] Publicar o botão no domínio dos clientes; depende de publicação.

# Conversão exclusiva da Deploy
- [x] Converter Messages para Chat Completions somente em api.deploy.com, usando os membros salvos no combo, ferramentas e streaming; manter outros fornecedores e Responses nativos.
- [x] Confirmar chamadas reais JSON, SSE, ferramenta JSON/SSE e retorno da ferramenta na prévia; cinco chamadas com 835 tokens informados e registrados, saldo e logs relidos, registros temporários removidos. Contagem nativa de tokens indisponível na Deploy segue para outro membro sem estimativas.
- [ ] Publicar a correção no domínio dos clientes; depende de publicação.

# Diagnóstico administrativo de erro 400
- [x] Adicionar formulário em Logs para erro 400, fornecedor, endpoint e payload, com revisão dos segredos mascarados antes do envio; nada salvo no histórico do painel.
- [x] Analisar incompatibilidades com AI Gateway somente após verificação administrativa, sem executar correções ou reenviar inferências do cliente; resposta estruturada, hipóteses separadas e exemplo copiável mascarado.
- [x] Conferir análise real com conta temporária, uma chamada de IA, mascaramento na entrada/saída, cópia JSON, celular em 390 px e recusa após remover o papel administrativo. Papel temporário removido; 42 testes passaram e build OK.
- [ ] Publicar o recurso para os administradores no domínio dos clientes; depende de publicação.

# Detalhes das chamadas com falha
- [x] Capturar resposta bruta mascarada e causa por tentativa, sem alterar consumo, protocolos ou fallback.
- [x] Adicionar página administrativa individual, com tempo real, estados sem histórico e retorno aos Logs.
- [x] Verificar captura com fornecedor de teste real: HTTP 200 e validação 502, resposta mascarada persistida, duração 234 ms, cópia, releitura, retorno aos Logs, 390 px, ausência de histórico e isolamento entre contas; cliente sem papel administrativo recusado. Dados temporários removidos; 72 testes passaram e build OK.
- [ ] Publicar os detalhes e a captura das novas falhas no domínio dos clientes; depende de publicação por Gabriel.

# Cache de contexto de 1 hora
- [x] Ativar cache nativo de 1 hora nos pedidos Claude, preservando configurações existentes e protocolos sem suporte.
- [x] Testar pedidos aceitos e recusa da configuração sem interromper o cliente; 88 testes passaram e chamadas reais responderam 200 com consumo informado, sem fabricar cache quando o fornecedor não o relatou. Registros temporários removidos.
- [ ] Publicar a configuração no domínio dos clientes; depende de publicação por Gabriel.

# Reserva após 90 segundos
- [x] Priorizar claude-nexa-economy após tempo limite, apenas entre membros ativos do combo autorizado e sem repetir tentativas.
- [x] Preservar o nome público do combo nas respostas, consumo real e detalhes privados da falha; 94 testes passaram, incluindo JSON Claude/GPT, streaming, cancelamento, permissões e corpo Claude interrompido antes da entrega. Cenários de tempo limite usam fornecedores simulados, sem gastar saldo de clientes.
- [ ] Publicar a prioridade de reserva no domínio dos clientes; depende de publicação por Gabriel.
