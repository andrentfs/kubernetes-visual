# ADR-043 — Provas práticas num cluster simulado

**Aceita em 22/12/2026**

## Contexto

A CKA, a CKAD e a CKS são provas práticas: a pessoa resolve tarefas num terminal. O site tinha simulados de múltipla escolha para a KCNA e a KCSA e 16 incidentes guiados, mas nenhum treino em que o cluster muda com o que a pessoa digita e a resposta é corrigida pelo resultado.

## Decisão

- **Cluster em memória, no navegador.** `js/lab/cluster.js` guarda objetos como o API server e roda os controllers até estabilizar. Não há servidor, conta nem custo.
- **Correção pelo estado.** Cada tarefa tem critérios que leem o cluster. Qualquer caminho certo vale. Critérios que só conferem o que não podia mudar não dão pontos sozinhos.
- **Um cluster por tarefa.** O erro numa tarefa não atrapalha as outras.
- **Prova em inglês**, com 2 horas, sem dicas e sem correção até o fim. O treino tem dica, solução e tradução.
- **Sorteio.** Dentro das cotas por domínio, o sorteio prioriza competências distintas e depois tarefas ausentes da última prova concluída da mesma certificação. As vagas restantes seguem a mesma ordem de prioridade. O navegador guarda apenas os IDs para esse fim, fora do backup de progresso. Retomar uma prova mantém as tarefas originais.
- **Histórico do treino.** Antes de resolver, a primeira conferência incorreta após executar um comando registra um erro. Conferir o estado inicial sem comandos não conta. Recomeçar mantém o limite de um erro por abertura. A resolução ainda registra se houve ajuda.
- **Pesos do currículo.** O domínio vale o que diz `data/certs.js`, dividido pelos minutos das tarefas dele.
- **O que não é simulado avisa.** Um comando fora do alcance responde "Este laboratório não simula", em vez de inventar uma saída.

### Conteúdo e regras dos exames

As tarefas são originais, escritas a partir do currículo público. Quem faz a prova aceita um termo de confidencialidade, então **não aceitamos contribuições com questões vistas em prova nem de dumps**. A tela diz que o treino é independente, sem vínculo com a CNCF ou a Linux Foundation.

### Como sabemos que está certo

- 330 comandos foram rodados num Kubernetes v1.37.4 e no simulador. `tests/unit/lab.test.mjs` compara as respostas.
- As soluções das tarefas foram rodadas no mesmo cluster real. As que dependem de logs, métricas ou do kubelet só são conferidas no simulador.
- Os nomes e tipos dos campos vêm do OpenAPI do v1.37.4.

O passo a passo está em [lab-references.md](../lab-references.md).

## Missões integradas de checkout

Em **Praticar → Missões integradas · Checkout**, cada investigação começa em um cluster isolado. As seis missões ficam disponíveis desde o início. A sequência sugerida aumenta a dificuldade e mantém o mesmo cliente e Service no namespace `shop`.

| Nível | Missão | Evidência de recuperação |
|---|---|---|
| Introdução | Checkout A e B | Duas réplicas prontas e dois endpoints do Deployment após corrigir imagem e seletor ou escala e porta |
| Intermediário | DNS | Corefile válido para cluster.local e duas réplicas prontas do CoreDNS |
| Intermediário | NetworkPolicy | O cliente alcança os dois Pods via TCP 80 e o visitante continua bloqueado |
| Avançado | Escala | HPA com métrica de CPU, limites de 3 a 6 réplicas e capacidade disponível |
| Avançado | Armazenamento | PV e PVC originais vinculados, montagem em /data e conteúdo do último pedido salvo em /opt/answers/order.txt |

O terminal mostra evidências iniciais e aceita comandos durante o diagnóstico. A pessoa registra duas respostas antes de verificar a recuperação. O relatório compara as escolhas com as causas e mostra o resultado HTTP e os endpoints antes e depois. Uma hipótese incorreta não impede a conclusão. Todas as missões exigem HTTP funcional, inclusive a de escala, em que a primeira requisição já funciona.

O HPA simulado aplica os limites de réplicas e calcula a utilização de CPU. Não há gerador de carga nem teste de vazão. Na missão de armazenamento, `ls` e `cat` leem um arquivo simulado associado aos UIDs do PV e do PVC. Ele pertence àquela sessão. Recriar os objetos com os mesmos nomes não recupera o arquivo. A nota confere o conteúdo entregue e o estado da montagem.

As missões ficam fora do sorteio das provas e do cálculo de prontidão. O navegador guarda o resumo da última conclusão por missão em `k8s-mission-<id>`, com tempo, verificações, acertos no diagnóstico e uso de ajuda. Recomeçar mantém a marca de ajuda. Sair descarta o cluster e o histórico de comandos. O backup de progresso não inclui os resumos.

## Plantão SRE no terminal

Em **Praticar → Plantão SRE no terminal** (`#sim/lab/sre`), o aluno opera dois Deployments e dois Services no namespace `shop`. O laboratório sorteia uma falha para cada serviço entre zero réplicas, seletor divergente e porta de destino incorreta. São nove pares. O primeiro alerta afeta checkout. A segunda falha afeta payments e começa após confirmar a primeira recuperação no mesmo cluster.

As sondas HTTP simuladas verificam o caminho de client até checkout e dos Pods prontos de checkout até payments. Sem Pod de origem, o relatório da sonda indica que o teste não pôde ser feito. Não há tráfego real, medição de latência ou transação financeira. A verificação exige dois Pods disponíveis de nginx:1.27 por Deployment, seletores e portas corretos, dois endpoints prontos vinculados a cada Deployment e sucesso das duas sondas.

Cada etapa vale até três pontos. O primeiro diagnóstico correto vale um. A recuperação vale outro. Recuperar preservando o outro serviço vale mais um. A avaliação observa o estado após cada comando e gravação do editor. Falhas transitórias dentro de um comando composto podem passar despercebidas. A meta opcional de dez minutos mostra o tempo excedido e permite concluir o exercício sem penalidade.

**Repetir cenário** reinicia o mesmo par. **Novo plantão** exclui o último par do sorteio. Apenas o identificador do sorteio fica no navegador em `k8s-sre-terminal`. Sair ou recarregar descarta a sessão, os comandos e a avaliação. O plantão não altera as notas das provas nem a prontidão.

## Alternativas

| Opção | Por que não |
|---|---|
| Cluster real na nuvem por pessoa | Tem custo e exige servidor e conta |
| Kubernetes em WebAssembly | Download grande e sem suporte oficial no navegador |
| Conferir o texto do comando | Recusa respostas certas por outro caminho |

## Limites

O treino inclui leitura de CRD, configuração de HTTPRoute e análise de alertas do Falco e relatórios de imagens. Os [limites da simulação](../lab-references.md#exercícios-com-extensões-e-relatórios) distinguem arquivos de exercício e recursos do cluster. A apresentação da prova lista o que falta e leva às lições. kubeadm, etcd, Helm, Kustomize e as opções do API server entraram na [ADR-044](ADR-044-node-side-of-the-lab.md).
