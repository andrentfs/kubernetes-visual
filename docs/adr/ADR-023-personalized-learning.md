# ADR-023 — Treino diário personalizado

**Três etapas implementadas em 13/12/2026.** · [Plano diário atual](ADR-019-daily-plan.md) · [Meu desempenho](ADR-022-performance.md) · [Roadmap](../../ROADMAP.md)

## Contexto

Hoje, Meu desempenho mostra como o aluno evolui e Revisão sugere até três prioridades. Quem dispõe de 30 minutos ainda precisa decidir quanto tempo dedicar a cada dificuldade, escolher uma atividade e lembrar onde parou. Uma resposta correta logo depois de uma dica pode esconder uma lacuna que reaparece dias depois.

## Decisão

Adicionar **Começar meu treino de hoje** à Revisão. A ação monta uma sequência de atividades a partir do tempo disponível, das dificuldades registradas e dos prazos de revisão. Meu desempenho continua sendo o lugar para acompanhar resultados e investigar as evidências de cada recomendação.

Manter o curso estático, com dados no navegador e prática local disponível sem conta, backend ou API paga. A integração com ChatGPT e Claude permanece opcional.

## Escopo da primeira entrega

O [guia de uso](../adaptive-review.md#treino-diário-e-caderno-de-erros) descreve o fluxo implementado. Responder uma questão do treino conclui o bloco, independentemente do acerto. Lições e incidentes mantêm a conclusão manual. A indicação de confiança está disponível nas perguntas da revisão e nos retestes. Para verificar variedade de cenários, a primeira versão usa atividades distintas da mesma lição e dimensão. A preferência manual serve de base para um único ajuste automático por tema.

## Ordem de entrega e critérios de aceite

### Primeira etapa · Aprender com os erros

1. **Caderno de erros.** Agrupar erros e respostas assistidas por competência. Mostrar tentativas em ordem cronológica, origem, dicas, retestes e próxima revisão. Permitir criar, editar e excluir notas pessoais e iniciar um treino com os itens selecionados. Um acerto isolado mantém o item em consolidação. Uma recaída reabre a dificuldade sem apagar os acertos anteriores.
2. **Plano de estudo inteligente.** Oferecer 15, 30, 45 ou 60 minutos. Combinar prioridades do caderno, revisões vencidas e prática nova. Mostrar o motivo e a duração estimada de cada bloco. A soma deve caber no tempo escolhido. Permitir trocar, pular e retomar blocos após recarregar a página. Pular não conta como acerto. Sem histórico, oferecer uma atividade introdutória ou avaliação diagnóstica.
3. **Tutor com memória.** Para cada tema selecionado, distinguir lição concluída, prática registrada e retenção confirmada. Gerar um resumo opcional com contagens por resultado e origem, recorrência, data da última tentativa e nível sugerido. Permitir inspecionar, editar ou retirar o resumo antes de compartilhar. Excluir notas pessoais, transcrições e textos de avaliações importadas. O curso reconstrói a memória a cada sessão. O treino continua disponível sem compartilhar o resumo.

#### Como decidir o próximo treino

Usar a [ordem de prioridades da revisão](ADR-016-adaptive-review.md). Reservar espaço para uma variação do tema quando o aluno acertou após receber ajuda. Antes de preencher o tempo restante com conteúdo novo, incluir os retestes vencidos que couberem. Explicar os motivos e mostrar o que ficou para depois. Não antecipar o prazo de um cartão só para preencher o plano.

| Evidência observada | Próxima ação | Efeito na retenção |
|---|---|---|
| Lição concluída sem tentativa | Propor uma pergunta diagnóstica | Continua sem avaliação |
| Vários acertos na mesma sessão | Trocar o cenário e agendar o reteste | Repetições em menos de 24 horas não avançam a sequência espaçada |
| Acerto logo após uma dica | Pedir uma justificativa em outro exemplo, sem ajuda | O resultado assistido permanece no histórico |
| Prazo vencido sem nova resposta | Incluir o tema automaticamente na fila de revisão | Sinalizar que falta confirmar a retenção, sem registrar erro |
| Erro local em competência antes consolidada | Reabrir o item no caderno e propor reforço | Reiniciar a sequência e preservar as tentativas anteriores |

Quando o aluno quiser, permitir que indique **chute**, **dúvida** ou **certeza** antes de revelar a resposta. Uma resposta errada marcada com certeza sugere revisar o raciocínio. Um acerto marcado como chute sugere testar outro exemplo. Usar essa informação apenas para orientar o treino. Omitir a indicação deve manter o fluxo atual.

#### Ajuste de dificuldade

Oferecer **Automático** como opção adicional a Soft, Médio e Hard. No modo manual, preservar a escolha e mostrar a recomendação separadamente. No automático, começar em Médio na ausência de preferência. Aplicar a mudança apenas ao próximo treino, no máximo um nível por vez, e permitir desfazer.

- **Reduzir** quando houver pelo menos dois erros ou respostas assistidas nas três últimas tentativas locais da competência.
- **Aumentar** quando a retenção estiver confirmada e as três últimas tentativas locais forem independentes em pelo menos dois cenários distintos.
- **Manter** nos demais casos. Se não houver identificador de cenário, não inferir variedade a partir da quantidade de tentativas. Não aplicar a mesma mudança duas vezes com as mesmas evidências.

Em sessões com vários temas, indicar a recomendação de cada um no prompt. O nível geral permanece como referência. Exibir o motivo da sugestão, por exemplo “Você precisou de ajuda em duas das últimas três tentativas”. Os limites são hipóteses iniciais do produto, sujeitos a revisão com dados de uso.

### Segunda etapa · Aplicar o conhecimento

O [mapa](../adaptive-review.md#mapa-de-conhecimento) usa uma árvore de listas expansíveis com controles nativos. Os [incidentes surpresa](../adaptive-review.md#incidentes-surpresa) reutilizam o simulador, as regras de evidência e os mesmos identificadores do laboratório guiado. O detalhamento das ações fica apenas na memória da sessão. O identificador do último sorteio fica na aba para evitar repetição.

4. **Mapa de conhecimento.** Apresentar uma árvore expansível de módulos, lições e competências. Ao selecionar um item, exibir os pré-requisitos, os assuntos que dependem dele, as evidências recentes e atalhos para estudar ou testar. Relações entre ramos devem apontar para a mesma competência, sem duplicar contagens. Validar referências e rejeitar ciclos. Permitir estudar fora da ordem sugerida.

   | Estado | Sinal visual | Ação principal |
   |---|---|---|
   | Sem avaliação | Cinza · círculo vazio | Fazer diagnóstico |
   | Revisão pendente | Laranja · relógio | Retestar |
   | Erro recente | Vermelho · exclamação | Rever o erro |
   | Em consolidação | Amarelo · círculo parcial | Praticar uma variação |
   | Retenção confirmada | Verde · marca de seleção | Ver evidências |

   Mostrar rótulos e ícones junto das cores, com navegação por teclado e lista equivalente no celular. Em cada ramo, mostrar quantas competências foram avaliadas e quantas têm retenção confirmada sobre o total. Um único acerto em Pods não torna todo o módulo Workloads verde.

5. **Incidentes surpresa.** Sortear um dos [casos do laboratório](ADR-011-guided-incidents.md) sem revelar a causa ou a lição de origem. Evitar repetir o último caso quando houver alternativas. Oferecer modo livre e desafio com cronômetro, inicialmente de 15 minutos. Ao expirar, registrar o tempo e permitir continuar, sem declarar recuperação ou falha automática.

   Avaliar quatro etapas observáveis. Aceitar caminhos alternativos que produzam evidências equivalentes no simulador.

   | Etapa | O que observar |
   |---|---|
   | Investigação | Quais consultas produziram evidências pertinentes e quais foram redundantes |
   | Diagnóstico | Qual hipótese o aluno escolheu e qual evidência indicou para sustentá-la |
   | Correção | Se a intervenção tratou a causa e qual foi seu efeito |
   | Verificação | Se uma nova consulta confirmou a recuperação |

   No encerramento, revelar o caso, reconstruir a sequência de ações, indicar dicas usadas por etapa e oferecer um novo caso com sintoma semelhante. Registrar apenas identificadores de ações e evidências do simulador. Não salvar comandos livres nem presumir o raciocínio do aluno a partir da velocidade ou do número de comandos.

### Terceira etapa · Medir progresso de longo prazo

A tela de [consistência](../adaptive-review.md#consistência-de-estudos) agrega os eventos locais e os totais arquivados após o limite de 2.000 eventos. As sessões de IA permanecem como fonte única dos totais externos, o que permite recalcular o histórico após exclusões. A versão 3 do backup aceita as versões 1 e 2.

A tela de [prontidão](../adaptive-review.md#prontidão-para-certificações) cobre as cinco matrizes disponíveis no projeto. As 400 questões de simulado têm um subtema por questão. Os casos operacionais representam recortes das habilidades. As lacunas de prática impedem a publicação de um índice geral para CKA, CKAD e CKS. Os testes verificam a fórmula, os vínculos de domínio e os limites de amostra. A validade preditiva não foi avaliada.

6. **Consistência de estudos.** Permitir meta semanal, calendário anual, sequência de dias ativos e conquistas por retenção. Contar cada dia de prática uma vez no fuso local. Medir tempo ativo somente após instrumentar pausas, inatividade e abas ocultas. Não inferir duração a partir de registros antigos ou do tempo planejado.

   Comparar a última semana completa, de segunda a domingo, com a anterior, e o último mês civil completo com o anterior. Mostrar dias ativos, tempo medido, tentativas, autonomia, uso de ajuda e competências com retenção confirmada. Exibir os denominadores e manter o mesmo filtro de origem nos dois períodos. Uma mudança de 3/5 para 4/5 representa +20 pontos percentuais de autonomia. Sem tentativas em um período, mostrar “sem base para comparação”. Se faltar histórico para reconstruir a retenção passada, omitir essa variação.

7. **Prontidão para certificações.** Começar pelo [mapa de cobertura de KCNA e KCSA](../exam-coverage.md). Expandir para CKAD, CKA e CKS quando houver matrizes verificadas e tarefas práticas correspondentes. Registrar fonte, versão, pesos e data de revisão da matriz. Exibir as lacunas do próprio curso separadamente das dificuldades do aluno.

#### Método proposto para prontidão

Calcular os indicadores por domínio sobre competências distintas da matriz. Contar cada competência uma vez por domínio. Para competências operacionais, exigir evidência prática local. Uma questão conceitual ou um relato externo não substitui a execução.

| Indicador | Cálculo |
|---|---|
| Cobertura do curso | Competências com atividade adequada disponível ÷ competências previstas |
| Cobertura do aluno | Competências com tentativa local adequada nos últimos 90 dias ÷ competências previstas |
| Autonomia recente | Competências cuja última tentativa adequada nos últimos 90 dias foi independente ÷ competências avaliadas nesse período |
| Retenção demonstrada | Competências com retenção local vigente em atividade adequada ÷ competências previstas |

Exibir a fração junto ao percentual. Se 8 de 10 competências foram avaliadas, 6 tiveram último acerto independente e 4 têm retenção vigente, o domínio mostra 80% de cobertura do aluno, 75% de autonomia e 40% de retenção demonstrada. As duas competências sem avaliação permanecem identificadas como desconhecidas.

Classificar a **confiança nas evidências** por domínio segundo os critérios iniciais abaixo. Aplicar primeiro a regra de insuficiência.

- **Insuficiente** quando faltar a matriz, a cobertura do aluno for inferior a 50% ou houver prática em menos de três dias distintos no período.
- **Alta** quando a cobertura do aluno atingir pelo menos 80%, houver prática em cinco ou mais dias e pelo menos um reteste espaçado nos últimos 30 dias.
- **Moderada** nos demais casos com amostra suficiente.

A confiança descreve a quantidade, a variedade e a atualidade das evidências. É possível ter alta confiança de que um domínio precisa de reforço. Os limites são propostas de produto, sem validação estatística.

Somente após validar os critérios, calcular um índice geral pela soma da retenção demonstrada de cada domínio multiplicada pelo respectivo peso curricular. Exigir pesos que somem 100%, cobertura integral do curso e amostra suficiente em todos os domínios. Caso contrário, mostrar “dados insuficientes” e listar o que falta. Nunca redistribuir o peso de um domínio ausente. O índice mede preparação demonstrada no curso e não estima a chance de aprovação.

## Exemplo de treino de 30 minutos

| Duração | Atividade | Evidência esperada |
|---|---|---|
| 5 min | Retestar responsabilidades dos componentes | Resposta sem dica |
| 5 min | Reordenar camadas de um Dockerfile | Justificativa sobre invalidação do cache |
| 5 min | Comparar políticas de concorrência de CronJobs | Previsão do que ocorre quando execuções coincidem |
| 10 min | Investigar um incidente no laboratório | Diagnóstico e recuperação verificada |
| 5 min | Resolver uma variação local ou com IA | Resultado com origem e uso de ajuda |

O exemplo ilustra a distribuição do tempo. A seleção real depende do histórico de cada aluno.

## Dados e limites

- Reutilizar o [histórico local](ADR-014-learning-history.md), os cartões e as [avaliações externas](ADR-018-external-feedback.md). Não somar o contador do cartão à tentativa já registrada. Avaliações externas podem sugerir treino. Apenas prática local confirma retenção e altera os prazos.
- Compartilhar os [critérios de retenção](../adaptive-review.md) entre caderno, plano, mapa e painel. Soft, Médio e Hard descrevem o nível solicitado. Não atribuir bônus por selecionar Hard.
- Para distinguir cenários, registrar o identificador da atividade e, quando informado, o grau de certeza. Preservar a ausência desses campos nos registros antigos. Para o calendário anual, manter totais diários por origem a partir da ativação da medição, sem somá-los novamente aos eventos detalhados. Atualizar os totais externos ao excluir avaliações.
- Persistir somente o estado adicional necessário, como notas, metas e andamento do plano. Versionar o [backup](ADR-020-progress-backup.md), testar a leitura de arquivos antigos e preservar notas quando o histórico limitado descartar uma tentativa. Ao excluir uma avaliação, recalcular as sugestões derivadas dela.
- Validar cada entrega em português e inglês, no celular e no desktop. Cobrir primeiro acesso, histórico parcial, retomada, uso sem IA e indisponibilidade de armazenamento.

## Verificação antes de liberar cada etapa

| Cenário de teste | Resultado esperado |
|---|---|
| Primeiro acesso, sem histórico, com 15 minutos | Plano dentro do limite, sem fraquezas inventadas, com opção de treino local |
| Dica seguida de três acertos no mesmo dia | Caderno preserva a dica e o mapa não indica retenção confirmada |
| Prazo vencido após domínio anterior | Plano inclui reteste sem criar erro fictício |
| Reabrir duas vezes o mesmo treino automático | O nível muda uma única vez e a justificativa continua visível |
| Desativar a memória do tutor | Prévia sem resumo de desempenho, anotações ou textos importados |
| Incidente resolvido por caminho alternativo | Recuperação reconhecida após verificação, com evidências e dicas por etapa |
| Mês anterior sem histórico disponível | Comparativo sem variação percentual inventada |
| Certificação com um domínio sem amostra | Índice geral oculto e lacuna identificada |

## Alternativas e consequências

Um plano fixo por módulo seria mais simples, mas repetiria assuntos já consolidados e ignoraria dificuldades recentes. Delegar todo o planejamento ao provedor de IA exigiria compartilhar o histórico e tornaria a prática dependente de um serviço externo.

O planejamento local mantém as recomendações auditáveis e permite testar as mesmas regras com um relógio controlado. Em contrapartida, trocar de navegador exige transferir o backup. O histórico disponível limita a análise de longo prazo. O calendário deve distinguir períodos sem dados de dias comprovadamente sem atividade.
