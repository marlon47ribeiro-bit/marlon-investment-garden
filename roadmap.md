# Tarefas

- [ ] Aprovar planos automaticamente com Pix do PagBank: aguarda o token de integração da conta PagBank (formulário recusado).

- [x] Trocar automaticamente para “Prazo encerrado” às 11:30 com a tela de saque aberta; conferido no celular sem recarregar, regras financeiras inalteradas.

- [x] Revalidar saques de clientes com compra e confirmação em 14/11: 57 testes isolados aprovados, incluindo pedido e releitura às 09:37, 10:30 e 11:29:59; cinco clientes elegíveis encontrados por leitura, sem saques reais.

- [x] Prorrogar os saques de 15/11 até antes das 11:30 de Brasília, mantendo elegibilidade e valores; atualizar aviso e testar limites.

- [x] Estender os saques de 15/11 até antes de 10:30 de Brasília, atualizar avisos e testar limites; 44 testes fictícios aprovados, elegibilidade e saldos preservados.

- [x] Corrigir a validação antiga de segunda a sexta no pedido de saque para respeitar a janela especial existente; manter encerramento às 09:30, sem movimentar valores reais.
- [x] Fazer cada notificação do chat abrir a mensagem correspondente e marcar somente o aviso selecionado como lido; testes fictícios de dono, leitura individual e abertura aprovados.

- [x] Manter entrada automática de novos cadastrados e notificar cada conta sobre mensagens do chat; avisos duráveis privados, evento em tempo real e leitura por conta testados ficticiamente.

- [x] Mostrar no chat quantidade de participantes e usuários online na plataforma, sem identidades; presença única por conta expira após 120 segundos, totais conferidos no chat e em testes.

- [x] Compartilhar cópia rasterizada de comprovantes com ocultação manual de CPF/Pix e confirmação; imagens e PDF de uma página, leitura privada, envio próprio e moderação testados. Revisão visual no navegador com arquivo fictício, sem upload no grupo real.

- [x] Testar chat com identidades fictícias isoladas: 23 testes de envio/releitura, eventos privados, acesso cadastrado, privacidade, moderação e avisos; navegador confirmou bloqueio anônimo, contadores e revisão local no celular. Nenhuma operação financeira nem mensagem de teste no grupo real.

- [x] Criar chat comum com acesso automático aos cadastrados, mensagens em tempo real, códigos sem e-mails, limites de envio e moderação administrativa; envio e recebimento em duas páginas conferidos, cliente sem moderação e mensagem de teste ocultada.

- [x] Adicionar atividade coletiva com semanas encerradas, grupos mínimos e totais aproximados sem identificadores; 24 testes aprovados junto ao chat e banners privados, celular sem cortes, análise básica sem avisos. Sem grupo histórico suficiente ainda: nenhum total fictício exibido.

- [x] Restringir os quatro leitores dos banners financeiros ao próprio cliente ou administrador; 27 testes aprovados, definições aplicadas verificadas e sessões reais de cliente/administrador conferidas. Seis avisos selecionados concluídos, nenhum outro alterado e nenhum valor movimentado.

- [x] Mostrar saldo oficial disponível para saque na aba de correções e no diálogo, com busca por e-mail, eventos privados e atualização periódica; 62 saldos e busca conferidos em sessão administrativa, celular sem cortes e 16 testes aprovados, sem alterar valores.

- [x] Criar aba separada para corrigir rendimentos, com totais por cliente/plano e busca pelo e-mail; busca real, ausência de resultados e confirmação conferidas no celular e computador, sem modificar valores.

- [x] Mostrar lançamentos originais e ajustes separados na carteira, com motivo e data em Brasília; exemplo fictício autenticado no celular e computador, sem cortes ou erros, 23 testes aprovados e nenhum valor real alterado.

- [x] Permitir correção auditada de rendimentos por cliente/plano, com confirmação e saldo integrado; 29 testes aprovados, incluindo execução e releitura em banco fictício isolado, segurança e repetição; diálogo autenticado no celular e computador, zero correções reais realizadas.

- [x] Separar rendimentos, planos e contas/banimentos em abas próprias no administrador; navegação autenticada no celular e computador, confirmação sem executar banimento e 28 testes conferidos, sem alterar valores.

- [x] Mostrar data e horário de vencimento em Brasília na carteira, inclusive grátis; prazos históricos preservados e celular conferido.
- [x] Avisar clientes sobre cada plano vencido dentro da plataforma, com confirmação de leitura privada; aviso real e leitura persistente após recarregar conferidos, 30 testes aprovados, sem mudanças financeiras.

- [x] Ativar automaticamente o grátis de 3 dias em novos perfis; concedido a 24 contas que nunca receberam, nenhuma elegível restante, 15 testes aprovados e carteira autenticada conferida, sem duplicatas ou mudanças em rendimentos/saques.

- [x] Testar banner com dados fictícios: oito cenários em consulta somente leitura, eventos privados simulados e remoção por cancelamento/saída; nove testes aprovados, atualização periódica simulada no navegador sem recarregar e sem gravações financeiras.
- [x] Mostrar data e horário de compra no banner de investimentos em Brasília; leitura autenticada e celular sem cortes conferidos, mantendo eventos privados e sem expor nomes ou contatos.

- [x] Adicionar banner de investimentos confirmados com ID e valor; 20 registros reais, conexão privada ativa, pausa e celular sem cortes verificados; sete testes aprovados, sem movimentar valores para simular confirmações.

- [x] Restringir saques e resgates de 15/11 a clientes com plano pago comprado e confirmado em 14/11 (Brasília); três clientes elegíveis, três caminhos protegidos, conta inelegível bloqueada na leitura real e interface, 18 testes aprovados; saldos e prazos intactos.

- [x] Liberar saques somente em 15/11/2026 das 08h30 até antes das 09h30 de Brasília, com retorno automático à regra de segunda a sexta 10h–17h; oito limites reais no banco e aviso no celular conferidos, 106 testes aprovados.

- [x] Adicionar banimento reversível e cancelamento confirmado no administrador, com motivo, auditoria, bloqueios autorizados e preservação de valores e histórico; confirmações autenticadas no celular e negação real para clientes verificadas.
- [ ] Conferir aplicação efetiva e leitura posterior de um banimento e cancelamento: aguarda conta/plano de teste autorizado; nenhum cliente real foi banido e nenhum plano real foi cancelado para teste.

- [x] Exibir 57 saldos no administrador com eventos privados e atualização periódica; total de clientes, igualdade com saldo oficial, atualização manual e bloqueio real para cliente conferidos. Sem alterar valores para simular evento financeiro.
- [x] Reduzir recarregamentos repetidos na navegação/foco e carregar geração PDF apenas no envio; banco sem saturação, navegação autenticada no celular conferida sem erros e cinco testes aprovados. Travada intermitente exata não reproduzida.
- [x] Colocar a marca acima de cada página bancária sem cobrir dados; original preservado byte a byte em anexo PDF, três testes aprovados e imagem conferida.
- [x] Comprovantes privados de saques pagos: botão no administrador, marca acima do documento sem capa separada, original intacto em anexo, mesmo PDF para visualizar e baixar; três testes aprovados e página final conferida.
- [ ] Conferir envio e abertura de um comprovante bancário real pelo cliente: aguarda arquivo real do administrador; nenhum documento fictício foi anexado a pagamentos reais.

- [x] Preservar valores, prazos e condições: contratos registrados e imutáveis; 22 planos diários antigos mantêm 30 dias, novos mantêm 20 dias; 118 rendimentos somando R$ 360,46 intactos; bloqueios reais de alteração por ADM e carteira verificados, 86 testes aprovados.

- [x] Restaurar os seis planos de valor à escolha com 20 dias, preservando preços fixos e ciclos; Pix de R$ 21,37 e leitura na carteira conferidos, 83 testes aprovados.
- [x] Exibir explicações em todos os novos planos; 16 grupos no administrador e página com formulário de rendimentos por plano conferidos. Compra de teste permanece pendente, sem confirmar pagamento nem criar rendimentos fictícios.

- [x] Corrigir solicitações fora do horário em todos os caminhos de saque e exibir Brasília; alterar planos diários para 20 dias; limites e rejeição real verificados.
- [x] Substituir valores livres por valores fixos entre R$ 100 e R$ 1.000, sem alterar investimentos existentes; preços testados e compra conferida.

- [x] Separar planos expirados no administrador e no seletor de rendimentos, preservando lançamentos e saldos; regras de prazo testadas.
- [x] Criar uma página administrativa por plano, com seus clientes, expirados e lançamentos; navegação autenticada e celular verificados.

- [x] Passar os saques automaticamente no banner e destacar cada um como pago; passagem, pausa, retomada, ID, valor, horário e navegação verificados no celular.

- [x] Atualizar banner quando um saque se torna pago, via avisos privados; conexão real e quatro testes verificados, sem alterar pagamentos para teste.

- [x] Exibir banner de saques pagos aos clientes, somente ID e valor líquido; privacidade e saques reais verificados no celular e computador, dois testes aprovados.

- [x] Restringir consultas de planos pagos e impedir rendimentos próprios: verificações reais com administrador e cliente, 50 testes aprovados.
- [x] Ampliar administrador com indicados, ativações e giros por cliente; formulário de rendimentos preservado e celular verificado.
- [ ] Investigar R$ 180 indevidos: mistura de dados na troca de sessão e saldo com histórico parcial corrigidos; saldo real conferido (cliente R$ 3,93, ADM R$ 12,66). Episódio exato aguarda conta afetada/reprodução, sem apagar valores legítimos.
- [ ] Integrar verificação antirobô no cadastro e entrada: não ativada; depende das chaves do serviço e de configuração de CAPTCHA validada no serviço de autenticação.

- [x] Remover promoção automática a administrador por e-mail: gatilho removido e função desativada no banco, administrador autorizado preservado, três testes aprovados.

- [x] Implementar a roleta de indicações: um giro por indicado com plano pago, prêmio de R$ 0,50 a R$ 6,00 e saldo seguro; página e saldo verificados no celular e computador, 42 testes aprovados.
- [ ] Verificar um giro real com prêmio de R$ 0,50–6,00 e crédito único no saldo: a conta autorizada marlon.47ribeiro@gmail.com tem zero giros disponíveis; aguarda uma indicação paga elegível ou autorização de outra conta com giro, sem criar crédito fictício.

- [x] Comprar e ativar planos dentro da área de Planos, sem navegar para a carteira; Pix e registro pendente verificados.

- [x] Deixar o lançamento de rendimentos como primeira aba do Administrador e organizar os clientes por plano.

- [x] Aplicar taxa de 10% aos resgates diários e exigir plano pago para sacar.
- [x] Adicionar plano grátis de 3 dias, uma ativação por cliente.
- [x] Permitir lançamentos diários de rendimentos pelo administrador.
- [x] Exibir rendimentos e regras nas carteiras; verificar ativação e lançamento.
- [x] Ajustar e verificar o painel do administrador no celular.
- [ ] Verificar solicitação de saque completa: bloqueada fora das 10h–17h de São Paulo; não alterar horários nem criar saldo fictício.
- [x] Escrever Marvex Invest nos caminhões das fotos dos planos
