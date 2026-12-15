# ADR-033 — Plantões SRE progressivos

**Sete ambientes e cinco prévias locais · 14/12/2026** · [Plano de implementação](../IMPLEMENTATION_PLAN.md#plantões-sre-progressivos) · [Roadmap](../../ROADMAP.md)

A numeração 027 a 032 fica reservada para as propostas anteriores. As etapas após o piloto dependem de validação com alunos. O ponto de partida implementado localmente é o [plantão de autoscaling da ADR-026](ADR-026-autoscaling.md#plantão-sre-e-orçamento).

## Estado do piloto

Acesse **07. Extras → Playground de Autoscaling → Plantão SRE**. **Novo plantão** sorteia outro ambiente. **Repetir ambiente** reinicia o mesmo. O treino livre continua em `#sim/scaling/oncall`. O Playground não altera o progresso do curso.

Os números dos ambientes identificam variações reproduzíveis. A tabela do catálogo abaixo descreve os grupos pedagógicos planejados.

| Link local | Grupo | Situação inicial |
|---|---|---|
| `#sim/oncall/01` | 01 | 900 req/s, 12 pods, HPA no teto |
| `#sim/oncall/02` | 02 | 360 req/s, 9 pods, banco saturado |
| `#sim/oncall/03` | 01 | 720 req/s, 8 pods, métricas ausentes |
| `#sim/oncall/04` | 01 | 640 req/s, 4 de 16 pods prontos, capacidade fixa |
| `#sim/oncall/05` | 03 | 400 req/s, 10 pods, consumo crescente de memória na v2 |
| `#sim/oncall/06` | 01 · rede | 560 req/s, 4 pods prontos, porta do Service divergente |
| `#sim/oncall/07` | 06 · variante | 480 req/s, teto de 6 réplicas e banco com 96 conexões |

P1 está disponível. O piloto de P2 usa [estimativas de ocupação](ADR-035-service-objectives.md) e o de P5 inclui sorteio e análise opcional. P3 inclui o primeiro modelo de vazamento. P4 oferece um incidente composto de CPU e banco. O banco passou a acompanhar a fila de reconexões. O histórico de desempenho segue em planejamento.

### Prévias opcionais

Abra **Prévias · fora do sorteio** no Plantão SRE. Os exercícios 08 a 11 têm parâmetros fixos. O 12 tem nove variantes. Permanecem fora do sorteio e das notas enquanto aguardam validação pedagógica.

| Link local | Grupo | Decisão a avaliar |
|---|---|---|
| `#sim/oncall/08` | 04 | Com 640 req/s, B indisponível e A limitada a quatro pods, habilitar a reserva C. Após o pico, restaurar A e B com um pod por zona. |
| `#sim/oncall/09` | 05 | Sustentar 900 req/s sob teto de US$ 0,40/h. Solicitar uma exceção de três minutos para preservar as compras e devolver a capacidade. |
| `#sim/oncall/10` | 06 | Resolver a queda de B e a pressão no banco a 480 req/s. Registrar duas hipóteses, testar sob carga, restaurar a distribuição e repetir o teste. |
| `#sim/oncall/11` | 03 · variante | A 480 req/s, compare pedidos de memória e CPU antes de provisionar nodes. |
| `#sim/oncall/12` | 01 · surpresa | Começar com tráfego normal e reagir ao chamado da campanha. |

No ambiente 11, um pod reserva 250m e 512 Mi. O número de pods por node é o menor entre os dois quocientes inteiros de capacidade por pedido. O node de 1000m oferece 1024 Mi e o de 2000m oferece 2048 Mi. O painel separa o uso relativo de CPU das reservas para agendamento. O caso não modela consumo real de RAM, pressão no sistema ou expulsão de pods. O Cluster Autoscaler simulado chega a seis nodes pequenos por US$ 0,60/h. O Karpenter simulado mantém o node inicial e adiciona dois grandes e um pequeno, totalizando US$ 0,56/h.

O modelo zonal representa um node em A e um único pool adicional em B ou C. Selecionar B durante o pico remove o pool alternativo e impede provisionamento em B. O fim do pico marca a volta de B. A distribuição final simula a reposição dos dois pods em dois nodes. O modelo abstrai migração, latência entre zonas e os detalhes de escalonamento de um cluster real.

Decisões complementares sobre [mensagens](ADR-034-simulated-alerts.md), [objetivos de serviço](ADR-035-service-objectives.md), [custos](ADR-036-simulated-costs.md), [relatório e IA](ADR-037-shift-review.md) e [variantes futuras](ADR-038-surprise-shifts.md).

## Contexto

A loja recebe 900 req/s, os 12 pods estão prontos e a CPU média equivale a 150% dos pedidos. O HPA recomenda 23 réplicas, mas o limite é 12. Aumentar esse limite pode resolver a saturação. Em outro plantão, a mesma loja recebe 360 req/s e o banco já esgotou as conexões. Cada réplica adicional pode abrir mais conexões e agravar a falha.

Queremos que o aluno saiba responder a três perguntas. O que está afetando o cliente? Qual intervenção tem chance de ajudar e quanto vai custar? Que evidência permite desfazer as medidas de emergência e encerrar o plantão?

## Decisão proposta

Criar uma série de plantões no Playground. Preservar `#sim/scaling/oncall` como treino livre, com explicações e previsão de custo. Oferecer a série em `#sim/oncall`, com links reproduzíveis no formato `#sim/oncall/01`. O endereço sem número abre o piloto. Os [16 casos guiados](ADR-011-guided-incidents.md) mantêm seus identificadores, rotas e histórico.

O aluno assume o serviço, recebe um alerta, escolhe o que investigar e pode intervir antes de conhecer a causa. Cada ação altera o mesmo estado que alimenta o diagrama, as consultas, as métricas e o custo. Uma decisão ruim pode piorar o incidente. Deve ser possível observar a consequência e tentar outra abordagem.

### Experiência do plantão

| Momento | O que o aluno vê e decide | Evidência para avançar |
|---|---|---|
| Receber o alerta | Sintoma, demanda, impacto no cliente, meta de serviço, tempo e orçamento. | Identificar o sinal que merece investigação. |
| Investigar | Comparar tráfego oferecido e atendido, erros, latência, recursos, mudanças recentes e dependências. | Selecionar uma hipótese e os dados observados que a sustentam. |
| Decidir | Comparar manter a configuração, intervir ou reverter. Ver escopo, demora e custo projetado. | Registrar a ação, o efeito esperado e quando desfazê-la. |
| Estabilizar | Acompanhar o provisionamento, a fila e a recuperação em ciclos de 15 s. | Repetir uma operação do cliente e manter as metas pelo intervalo exigido. |
| Normalizar | Retirar capacidade temporária, restaurar automação e confirmar que o sintoma não voltou. | Nova verificação sob carga normal e custo dentro da meta final. |
| Encerrar | Comparar o antes e o depois e revisar decisões, dicas e alternativas. | Exibir o resultado por dimensão e oferecer um novo plantão com sintoma parecido. |

Na série, o alerta inicial, o título, a URL, as sugestões e os nomes acessíveis preservam a investigação. A recomendação exata do HPA pode ser descoberta consultando o controlador. Mostrar a solução comentada ao pedir ajuda ou no encerramento. Distinguir a hipótese declarada pelo aluno do efeito medido pelo simulador.

### Primeiro catálogo

A ordem abaixo é de implementação. O modo surpresa pode apresentar as variantes em outra ordem. Os números e limiares são parâmetros pedagógicos, ajustáveis após testes com alunos.

| ID e nível sugerido | Situação e sinais que diferenciam a causa | Decisões e consequências | Prova específica de recuperação |
|---|---|---|---|
| 01 · Soft | Loja sob pico. CPU alta, HPA no teto, todos os pods agendados. | Aumentar o máximo ou fixar réplicas temporariamente. Comparar capacidade fixa, Cluster Autoscaler e Karpenter. | Atender 900 req/s, CPU até 80%, nenhuma pendência e custo até US$ 0,60/h. Depois voltar a 60 req/s, dois pods, um node e HPA ativo. |
| 02 · Médio | Mesmo alerta de lentidão. CPU na meta, conexões do banco no limite e espera crescente. | Ajustar o pool por réplica ou reverter a alteração que ampliou o pool. Mais pods podem aumentar a disputa. | Confirmar uma compra simulada, fila em queda, conexões dentro do limite e ausência de novos timeouts na janela final. |
| 03 · Médio | Após uma versão nova, a memória cresce sob tráfego constante. Reinícios aliviam o sintoma por pouco tempo. | Comparar reiniciar, elevar temporariamente o limite e reverter a versão. Incluir memória no agendamento e na previsão de capacidade. | Manter a mesma carga por pelo menos o intervalo em que a falha reaparecia, sem novo OOM, com memória estável e limite temporário removido. |
| 04 · Hard | Perda de uma zona. Pods deixam de responder juntos e há réplicas sem destino nas zonas saudáveis. | Conferir distribuição e restrições de agendamento. Provisionar nas zonas disponíveis e redistribuir quando a zona voltar. | Atender o tráfego durante a indisponibilidade, sem colocar pods na zona perdida. Após o retorno, restaurar a distribuição e remover capacidade excedente. |
| 05 · Hard | Novo pico com orçamento apertado. A solução de um plantão anterior agora ultrapassa o teto. | Comparar tipos de node, ativar uma degradação permitida para funções secundárias ou solicitar uma exceção temporária simulada. | Preservar o fluxo de compras, justificar o impacto secundário e voltar ao teto antes do prazo da exceção. |
| 06 · Hard | Incidente composto. Uma zona falha durante o pico e o banco se aproxima do limite. | Ordenar intervenções, acompanhar o novo gargalo e reverter uma mudança que piorou o serviço. | Demonstrar recuperação de ambos os problemas, custo final aceitável e automação restaurada. |

Cada caso precisa de pelo menos duas intervenções plausíveis e uma ação que pareça correta, mas falhe por uma razão observável. Aceitar soluções alternativas que satisfaçam o contrato. Variantes podem mudar a demanda, o preço, o limite ou a causa, mantendo uma solução verificável.

### Demonstração de referência para o piloto

1. Abrir os casos 01 e 02 separadamente. Nos dois há lentidão nas compras. Comparar as medições antes de intervir.
2. No caso 01, manter o teto de 12. Como não há pods pendentes, o provisionador não recebe demanda por novas máquinas. Alterar o máximo para 23. Observar 11 pods pendentes antes da chegada dos nodes.
3. Com a política didática de Karpenter, acrescentar 2000m e 1000m aos três nodes de 1000m existentes. O custo passa de US$ 0,30/h para US$ 0,58/h. Com 23 pods de 250m, a demanda de 4500m corresponde a cerca de 78,3% dos pedidos. Repetir a compra e observar a janela de estabilidade.
4. Em outra tentativa, fixar 28 réplicas. Dois nodes adicionais de 2000m levam o custo a US$ 0,66/h. Reduzir para 23 pode manter as duas máquinas grandes. Verificar a ocupação antes de consolidar. Reativar o HPA com limite suficiente antes de retirar o controle manual.
5. No caso 02, usar como dados de teste 96 conexões disponíveis, 9 pods e até 16 conexões por pod. Separar o máximo potencial de 144 das conexões realmente abertas. Sob carga, o caso deve reproduzir saturação e fila. Elevar só o teto do HPA com CPU na meta não alivia o banco. Forçar mais réplicas com o mesmo pool aumenta a demanda potencial. Testar um pool menor e comparar vazão, espera e erros antes de concluir.

## Avaliação de impacto e custo

- **Serviço.** Cada caso define a operação crítica, os limites de erro e latência e a janela de observação. Para o piloto, propor sucesso mínimo de 99% e p95 de até 500 ms nas compras por quatro ciclos consecutivos. Validar os limiares com dados simulados antes de aprovar o caso. Exibir amostra e período. Sem solicitações ou sem telemetria, indicar evidência insuficiente.
- **Demanda.** Contar as operações oferecidas, concluídas, recusadas e ainda na fila. Uma operação admitida uma vez não se torna uma nova compra ao repetir uma tentativa interna. Bloquear o Ingress, zerar réplicas ou descartar pedidos não resolve o incidente. A demanda do desafio vem do roteiro.
- **Recuperação.** Separar serviço estabilizado, causa corrigida e plantão encerrado. Uma melhora transitória não basta. Uma nova violação reinicia a janela. Aplicar a janela específica mais longa quando houver risco de recaída. A fase normal precisa de nova verificação.
- **Orçamento.** Mostrar custo atual por hora, projeção após a ação, diferença por hora e gasto acumulado. Manter preços fictícios explícitos. Somar, por ciclo, a tarifa dos nodes ativos multiplicada por 15/3600. Registrar pico de custo e duração acima do teto. Uma exceção tem teto, prazo e motivo próprios. A restauração do serviço continua visível mesmo se o orçamento ficar pendente.
- **Fim do tempo.** Preservar o estado para análise e permitir continuar dentro dos limites da [ADR-026](ADR-026-autoscaling.md). Ao atingir o limite máximo, oferecer resumo parcial ou nova tentativa. Expiração não comprova recuperação.

### Níveis disponíveis no piloto

O seletor de orientação atua na tentativa em andamento. Soft exibe o próximo passo. Médio mostra uma pista geral da fase. Hard deixa o diagnóstico a cargo do aluno. Médio e Hard oferecem **Pedir dica**. O nível muda o apoio pedagógico e preserva a carga, os preços e as condições de recuperação. A complexidade técnica depende do ambiente escolhido.

O relógio permanece parado ao pedir ajuda durante uma pausa. O relatório conta uma dica por estado observado na tentativa. Voltar a um estado não apaga uma dica já lida. Ao repetir, a contagem volta a zero e o nível é preservado. A comparação da [ADR-037](ADR-037-shift-review.md) fica na aba. O registro de notas e o backup dos plantões continuam condicionados à validação pedagógica de P5.

### Dificuldade e revisão planejadas

**Soft** apresenta sinais explicados e dicas opcionais. **Médio** oferece sintomas semelhantes e exige comparar evidências. **Hard** combina restrições e atrasos, com menos orientações. O aluno pode escolher o nível. O relógio é simulado, com pausa, avanço e retorno. A interface distingue o tempo simulado do tempo real de estudo.

O relatório final mostra a linha do tempo, a primeira mitigação eficaz, o tempo até a estabilidade, os ciclos fora da meta, o custo, a reversão e o uso de ajuda. Explicar por que uma alternativa teria outro efeito usando a mesma versão e o mesmo estado inicial. Em uma segunda tentativa, trocar uma condição para testar transferência do aprendizado.

Manter a primeira entrega exploratória. A integração futura com [Meu desempenho](ADR-022-performance.md) e [treino diário](ADR-023-personalized-learning.md) requer competências mapeadas e testes de deduplicação. Considerar investigação, diagnóstico, intervenção e verificação separadamente. Dicas afetam a etapa correspondente. Voltar no tempo, abrir o resumo novamente ou trocar o idioma não cria acertos adicionais. Uma resolução isolada não comprova retenção.

## Arquitetura e limites

- Reutilizar o [relógio determinístico](ADR-004-simulation-engine.md), o [modelo de escala](../../js/sim/scaling.js) e as regras de evidência do [laboratório](ADR-011-guided-incidents.md). Separar regras de domínio e apresentação. Carregar os casos sob demanda.
- Cada caso declara ID, versão, variante reproduzível, textos PT/EN, estado inicial, eventos externos, sinais disponíveis, ações com atraso e reversão, política de custo, critérios de recuperação, dicas, referências e testes. Validar a ficha antes de incluí-la no sorteio.
- A previsão usa uma cópia do estado e não avança o relógio. O replay recompõe recursos, filas, custos e janelas. Mudar uma ação após voltar no tempo descarta o futuro substituído, preservando o registro de ajuda já recebida.
- O modelo atual da ADR-026 cobre CPU e capacidade. A série exige modelos novos para vazão e latência, conexões, uso de memória e distribuição por zona. Documentar fórmulas, simplificações e exemplos numéricos em cada entrega. Para o p95, usar amostras ou histogramas combináveis, sem calcular média de percentis.
- Manter execução local no navegador e publicação estática no GitHub Pages. Sem credenciais, máquinas reais ou despesas. Não exigir integração com IA. A primeira entrega guarda a tentativa em memória. Se houver persistência posterior, versionar o backup e guardar apenas identificadores e métricas necessárias, conforme [histórico local](ADR-014-learning-history.md) e [backup](ADR-020-progress-backup.md).
- Garantir navegação por teclado, texto equivalente aos gráficos, indicação de estado além da cor e leitura no celular. O alerta deve anunciar mudanças de severidade sem repetir a mesma mensagem a cada ciclo.

## Ordem de entrega e critérios de aceite

| Etapa | Entrega | Critério para avançar |
|---|---|---|
| P1 | Estrutura comum, métricas de cliente, custos, relatório e caso 01 | Reproduzir os dois caminhos numéricos do piloto. Cobrir o intervalo entre solicitar e receber um node. Bloqueio de tráfego, telemetria ausente e redução prematura não podem gerar sucesso. |
| P2 | Banco de dados e caso 02 | Os dois alertas iniciais são equivalentes. A mesma decisão produz efeitos distintos. Validar fila, conexões reais e potenciais, compra de teste e reversão. |
| P3 | Memória e zona, casos 03 e 04 | Testar recaída após reinício e impedir agendamento na zona indisponível. Exigir prova sob carga e após normalização. |
| P4 | Orçamento restrito e incidente composto, casos 05 e 06 | Testar exceção expirada, custo de pico, mitigação parcial e pelo menos um caminho viável por variante. |
| P5 | Sorteio, revisão e desempenho | Validar com alunos se conseguem explicar o gargalo em uma variante inédita. Testar ajuda, replay, histórico, backup e ausência de registros duplicados antes de ativar a avaliação. |

Em todas as etapas, testar funções do modelo com entradas fixas e reproduzir o fluxo em Playwright nos dois idiomas, no celular e no desktop. Preservar os laboratórios existentes. A expansão depende dos resultados do piloto.

## Alternativas e consequências

Estender cada caso com uma sequência fixa de botões facilitaria os testes, mas penalizaria outras soluções válidas. Um cluster real daria maior fidelidade e exigiria infraestrutura, custos e isolamento por aluno. O modelo determinístico permite comparar decisões no mesmo cenário e manter o site estático. Em troca, cada novo mecanismo exige hipóteses explícitas e revisão pedagógica para evitar ensinar uma simplificação como regra universal.

## Evidências desta tentativa

O relatório mostra a investigação, causas confirmadas sem duplicação, teste de compra no pico, verificação atual em carga normal, destinatários avisados e tempo acima do orçamento. Ao voltar na linha do tempo, o cálculo considera apenas o trecho ativo. O resumo é calculado em memória e dispensa IA. Nenhum ponto é enviado ao painel.

Os [testes do simulador](../../tests/unit/shift.test.mjs) cobrem o recálculo e os [testes de navegador](../../tests/e2e/shift.spec.mjs) verificam o relatório e os avisos.
