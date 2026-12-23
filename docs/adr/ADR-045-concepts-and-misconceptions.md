# ADR-045 — Conceitos, dificuldades específicas e qualidade das perguntas

**Proposta em 23/12/2026** · Etapa 1 implementada, as demais aguardam aprovação do André · Completa a [ADR-008](ADR-008-retrieval-and-spaced-review.md), a [ADR-015](ADR-015-competencies.md) e a [ADR-016](ADR-016-adaptive-review.md) · Revê o envio definido na [ADR-017](ADR-017-study-prompts.md)

## Contexto

Em 23/12/2026 comparamos o projeto (revisão `b0458db`) com o [LearnHarness](https://github.com/amosblomqvist/learnharness) (revisão `0f4252e`), um aplicativo de estudo com IA. O curso já tem previsão, revisão espaçada, confiança, plano diário e mapa de pré-requisitos. A comparação apontou cinco lacunas:

- **O erro não diz qual foi a confusão.** O registro guarda certo ou errado, sem a alternativa escolhida.
- **A revisão repete a mesma pergunta.** Dá para decorar a resposta sem entender o assunto.
- **O pré-requisito só aparece no mapa.** O plano diário não o consulta.
- **O tamanho entrega a resposta.** Marcar sempre a alternativa mais longa acerta entre 60% e 65%, conforme o banco e o idioma. O acaso daria 25%. O teste atual só conta a certa quando ela passa de 1,25 vez a segunda maior.
- **O tutor externo revela cedo.** O prompt não pede confiança, não gradua as dicas e não diz o que fazer depois do primeiro erro.

A leitura das 77 perguntas do piloto também encontrou três defeitos:

| Defeito | Onde | O que está errado |
|---|---|---|
| Gabarito errado | `pods-c4`, em [m02.js](../../data/recall/m02.js) | A alternativa marcada diz que o pod é recriado na hora. A lição Pods, passo 10, e a [documentação](https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/) dizem 5 minutos. Nenhuma alternativa traz esse valor. |
| Conceito errado | `netpol-p2` e o passo 7 da lição NetworkPolicy (texto, legenda, desenho e terminal) | Diz que um `podSelector` sozinho no `from` vale para qualquer namespace, o contrário do que ensina o passo 5. Pela [documentação](https://kubernetes.io/docs/concepts/services-networking/network-policies/), vale só para o namespace da política. A questão `kcsa-151` e o laboratório prático já estão certos. |
| Ajuda não registrada | [ui.js do laboratório](../../js/lab/ui.js) | Resolver com **Dica** grava `independente`. **Ver solução** seguido de **Recomeçar** também. Reproduzido no Chromium com a tarefa `no-endpoints`. O resultado conta na retenção e na prontidão. |

## Decisão

Fazer um piloto com Pods, Services, NetworkPolicy e troubleshooting: 77 perguntas, das quais 72 têm alternativas. São cinco etapas. Cada uma termina com testes, demonstração local e aprovação do André antes da seguinte.

### Etapa 1 · Corrigir os defeitos

- `pods-c4` ganha a alternativa "Cerca de 5 minutos" como certa e perde uma das duas que dizem a mesma coisa.
- No passo 7 de NetworkPolicy, dois itens separados liberam qualquer pod de `loja` **ou** os pods `app=web` do próprio namespace `dados`. O pod `web` de `teste` continua bloqueado. O desenho passa a mostrar a consequência real do hífen a mais: outro app de `loja`, o `blog`, consegue entrar. O `kubectl describe` do terminal segue o formato do programa real.
- O laboratório grava `assistido` quando houve dica ou solução. **Recomeçar** limpa o cluster e mantém a marca de ajuda. Reabrir a tarefa começa uma tentativa nova. O resultado avisa quando houve ajuda.
- Os registros antigos ficam como estão, porque não dá para saber com segurança quais tiveram ajuda.

### Etapa 2 · Alternativas que não se entregam

- Todas as alternativas têm o mesmo formato e nível de detalhe. A justificativa fica na explicação. Cada errada é um engano que alguém cometeria.
- O teste passa a medir a **nota de quem marca sempre a mais longa**, por banco e idioma. No piloto, o limite é 35%. Hoje são 56% em português e 51% em inglês, o que pede reescrever pelo menos 16 perguntas.
- A mesma regra vale para a mais curta, para o viés não trocar de lado.
- Nos bancos fora do piloto, o limite é o valor atual. Ele só pode cair.

### Etapa 3 · Conceitos e hipóteses

Um arquivo novo, `data/recall/concepts.js`, carregado sob demanda, guarda os conceitos. Cada um tem ID estável, nome em PT e EN, lição e passo, pré-requisitos e perguntas. Ele não guarda desempenho. O [Anexo](#anexo--conceitos-do-piloto) traz a proposta inicial.

Uma alternativa errada pode apontar para uma **hipótese**, que é o engano provável. Exemplo com `service-c1`:

| Alternativa | Hipótese |
|---|---|
| Pela lista de IPs que você escreve no Service | `svc-ip-manual` |
| Pelo nome dos pods | `svc-por-nome` |
| Pelo node onde os pods estão | `svc-por-node` |

- A hipótese fica junto da alternativa nos dados e o registro guarda o ID dela, nunca a posição nem o texto. Mudar a ordem ou o idioma não afeta o histórico.
- Alternativa sem engano claro fica sem hipótese. Não há meta de preenchimento.
- Pular, abandonar ou errar antes desta versão não gera hipótese.

| Estado | Regra |
|---|---|
| Provisória | Um erro com a hipótese |
| Recorrente | A mesma hipótese em duas perguntas diferentes, em até 30 dias |
| Superada | Dois acertos independentes em perguntas diferentes do conceito, com 24 horas ou mais entre eles, depois do último erro |

Acerto marcado como chute ou com ajuda não supera a hipótese. O relógio é injetado, como na revisão. Os 30 dias e os dois acertos são valores iniciais, sem validação estatística.

O registro da [ADR-014](ADR-014-learning-history.md) ganha um campo opcional. O validador do [backup](ADR-020-progress-backup.md) rejeita campos desconhecidos, então o formato passa à versão 5 e continua lendo as versões 1 a 4.

### Etapa 4 · Plano diário e revisão

- **Plano.** Hipótese recorrente vem antes de erro repetido. Erro marcado com certeza vem antes de erro comum. Se um pré-requisito do conceito também tem erro pendente, ele vem primeiro. Se não tem evidência, entra uma pergunta sobre ele. Cada bloco mostra o motivo.
- **Revisão.** Quando um cartão vence, a tela mostra outra pergunta do mesmo conceito, a que a pessoa viu há mais tempo. O resultado move o cartão que venceu e o histórico registra a pergunta respondida. Com filtro de prova, a substituta precisa ser da mesma prova. Sem substituta, volta a original.
- Os intervalos da ADR-008 não mudam. Sem dados novos, a ordem do plano é a de hoje, e um teste confere isso.

### Etapa 5 · Tutor externo

O prompt gerado passa a pedir que a IA:

1. resolva a questão antes de apresentá-la;
2. pergunte a confiança junto com a resposta;
3. no primeiro erro, aponte onde o raciocínio quebrou e espere nova tentativa;
4. dê a dica em três níveis, um por pedido: onde olhar, que tipo de problema é, qual recurso ou comando usar;
5. registre como `assistido` tudo o que precisou de dica.

As hipóteses só entram no texto quando a pessoa marca **Incluir memória do tutor**. O contrato de retorno continua na versão 1, e o relato externo segue sem alterar notas, prazos ou prontidão.

**Envio.** Os botões copiam o texto inteiro e abrem `https://chatgpt.com/` ou `https://claude.ai/new` sem conteúdo no endereço. A pessoa cola e envia. O texto deixa de ficar no histórico do navegador, ao custo de um passo a mais. Vale para o treino e para o plantão, que usam a mesma função. A janela abre no clique, antes da cópia terminar, e o link manual fica sempre visível, porque o navegador não informa se bloqueou uma janela aberta com `noopener`.

## Fora deste escopo

| Assunto | Situação |
|---|---|
| Diagnóstico inicial de nível | Próxima ADR. Depende dos conceitos e começa por uma prova. |
| Variantes de incidentes | ADR futura. Seletor e readiness já são os casos 01 e 02. `targetPort` só existe no plantão. |
| Dicas em níveis nos incidentes e nas tarefas | ADR futura, depois de observar o efeito no tutor. |
| Novos painéis | Autonomia e retenção já aparecem em Meu desempenho. Esperar dados do piloto. |
| Revisão de conteúdo das outras 670 perguntas | Recomendada. O piloto teve dois erros de conteúdo em 77. |

## Alternativas

| Opção | Por que não |
|---|---|
| Aproveitar código ou prompts do LearnHarness | A licença é AGPL-3.0 e o projeto é MIT. Usamos só as ideias, com texto e código próprios. |
| IA dentro do site | Exigiria chave ou servidor. Contraria a [ADR-017](ADR-017-study-prompts.md). |
| Conceitos gerados por IA | Sem revisão, um vínculo errado manda a pessoa estudar o assunto errado. |
| Um cartão por conceito em vez de por pergunta | Obrigaria a converter o progresso de quem já usa o curso. |
| Trocar Leitner por FSRS | Não resolve nenhuma das lacunas acima e mudaria os prazos de todos. |
| Fazer tudo de uma vez, com 30 a 50 conceitos | São 2.084 alternativas erradas no banco inteiro, contra 216 no piloto. Melhor ajustar as regras antes. |

## Verificação

| Etapa | O que os testes cobram |
|---|---|
| 1 | Dica, solução e **Solução → Recomeçar** gravam `assistido`. Sem ajuda, `independente`. No passo 7, o terminal bloqueia o pod de `teste` e libera outro app de `loja`. |
| 2 | Nota da mais longa e da mais curta até 35% no piloto. Demais bancos sem piora. Paridade PT e EN. |
| 3 | IDs únicos, sem ciclos, sem referência quebrada, toda pergunta do piloto com conceito. A alternativa certa nunca tem hipótese. Embaralhar ou trocar o idioma grava o mesmo ID. Backup das versões 1 a 5, ida e volta. |
| 4 | Estados da hipótese com relógio injetado. Plano igual ao atual sem dados novos. Substituta do mesmo conceito e da mesma prova. |
| 5 | Endereço aberto exatamente igual à base. Texto completo na cópia. Cancelar não copia nem abre. Cópia bloqueada e texto longo continuam funcionando. Nenhuma chamada a provedores reais. |

Em cada etapa, `make test-changed`, `make test-unit` e `make test-i18n`. Antes de publicar, `make test-full` e `make security`. Os testes que hoje esperam o texto no parâmetro `q`, no treino e no plantão, mudam junto com a decisão de envio.

## Consequências

- Toda pergunta nova das quatro lições precisa de um conceito.
- Três conceitos têm só uma pergunta com alternativas e não conseguem alternar na revisão: `np-soma`, `dx-imagem` e `dx-eventos`.
- Corrigir a lição NetworkPolicy exige gerar de novo as páginas estáticas nos dois idiomas.
- A retenção e a prontidão de quem usou dicas no laboratório podem ter ficado acima do real até esta correção.
- O efeito no aprendizado continua sem medição. O piloto mostra se as regras funcionam, não se as pessoas aprendem mais.

## Anexo · Conceitos do piloto

Proposta inicial para revisão. Perguntas de simulado aparecem sem o prefixo `qz:`.

| Conceito | Ideia | Perguntas |
|---|---|---|
| `pod-compartilha` | O pod é a menor unidade; seus containers dividem rede e volumes | pods-c1, kcna-02, kcna-41 |
| `pod-sidecar` | Dois containers no mesmo pod só quando vivem juntos | pods-c2, kcna-42 |
| `pod-descartavel` | O pod não volta; o substituto é outro | pods-p1, pods-c5, kcna-43, kcna-46 |
| `replicas` | O ReplicaSet mantém a quantidade pedida | pods-p2, pods-a2, pods-c3, kcna-05, kcna-44, kcna-45, kcna-145 |
| `node-perdido` | Espera de 5 minutos antes de substituir | pods-c4, kcna-97 |
| `svc-selector` | O Service acha os pods pelas labels | service-a1, service-c1, kcna-55, kcna-141, trouble-p1 |
| `svc-estavel` | Nome e IP fixos na frente de pods que mudam | m2-r1, kcna-15 |
| `svc-readiness` | Pod não pronto sai dos destinos, sem reiniciar | service-p1, kcna-153 |
| `svc-tipos` | ClusterIP, NodePort e LoadBalancer | service-p2, service-c3, kcna-106 |
| `svc-endpoints` | EndpointSlice guarda os endereços | service-c2, kcna-141 |
| `ingress` | Regras HTTP que dependem de um controller | service-c4, service-c5, kcna-114, kcna-115, kcna-117 |
| `np-padrao` | Sem política, tudo passa | netpol-c5, kcna-16, kcsa-110 |
| `np-negar` | Selecionar sem regras bloqueia | netpol-p1, kcna-118, kcsa-150 |
| `np-liberar` | Liberar por label, namespace ou porta | netpol-a1, kcna-120, kcsa-111, kcsa-112 |
| `np-soma` | Políticas se somam | netpol-c2 |
| `np-e-ou` | Mesmo item é E; itens separados são OU | netpol-p2, kcna-121, kcsa-151 |
| `np-cni` | Quem aplica é o plugin de rede | netpol-c1, kcsa-16 |
| `np-dns` | Saída restrita precisa liberar a porta 53 | netpol-c3, m2-r4, kcna-119 |
| `np-testar` | Testar com uma conexão real; bloqueio vira timeout | netpol-c4, kcsa-113 |
| `dx-pending` | Pending: eventos e scheduler | pods-a1, trouble-c1, trouble-c4, m4-r5, kcna-104, kcna-144 |
| `dx-reinicio` | Container que cai: código de saída e logs anteriores | trouble-c2, kcna-20, kcna-140, kcna-179 |
| `dx-imagem` | Imagem que não baixa | kcna-139 |
| `dx-eventos` | O describe mostra os eventos | kcna-08 |
| `dx-node` | NotReady: começar pelo kubelet | trouble-a1, trouble-c3, kcna-142 |
| `dx-control-plane` | Sem API server, investigar no node | trouble-p2, trouble-c5, m4-r1, kcna-143, kcna-145, kcsa-81 |
