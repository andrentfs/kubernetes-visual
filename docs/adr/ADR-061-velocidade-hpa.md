# ADR-061 — Velocidade de escala do HPA

**Aceita e implementada em 27/12/2026**

## Pergunta e debate

Quanto o HPA pode alterar a escala em um minuto? O que acontece quando a carga cai logo depois de uma expansão?

O GPT-6.3 Astra propôs uma demonstração opcional com limites de subida e descida, inicialmente com históricos independentes. O Claude Opus 5.6 apontou que as políticas usam uma base comum. O Astra conferiu o [cálculo no controlador do Kubernetes](https://github.com/kubernetes/kubernetes/blob/master/pkg/controller/podautoscaler/horizontal.go#L1330-L1385) e corrigiu a proposta. A [documentação de políticas de escala](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#scaling-policies) explica o período retrospectivo de cada política.

O Opus sugeriu um exemplo fixo com queda aos 120 segundos e um teste separado para a inversão aos 75 segundos. Decidimos expor a inversão ao aluno e oferecer também uma queda aos 240 segundos. Assim, até a política de subida mais lenta alcança seis réplicas e passa um período inteiro sem mudanças antes da queda tardia. O GPT-6.2 Sol implementou o motor e a interface. O Astra integrou o relógio das duas demonstrações, escreveu os testes e revisou o resultado. O Antigravity ficou fora desta rodada.

## Decisão

Em **Praticar → Capacidade e HPA no terminal → Relatório → Velocidade de escala do HPA**, o aluno escolhe 1, 2 ou 4 Pods por 60 segundos em cada direção. Pode prever a escala após a queda, avançar 15 ou 60 segundos e consultar o trecho YAML de `spec.behavior` correspondente. Mudar uma escolha reinicia somente essa demonstração.

A [ADR-060](ADR-060-estabilizacao-hpa.md) explica por quanto tempo uma recomendação anterior pode sustentar a escala. Aqui, configuramos `stabilizationWindowSeconds: 0` nas duas direções para isolar a velocidade. Cada demonstração tem seu próprio estado. O [motor](../../js/lab/capacity.js) processa todos os passos de 15 segundos, inclusive nos saltos de um minuto.

Antes da primeira decisão há duas réplicas. A demanda começa em 1.800 mCPU e cai para 300 mCPU. Com request de 500 mCPU por Pod, alvo de 60% e limites de duas a seis réplicas, a recomendação instantânea passa de seis para duas. A [interface](../../js/lab/ui.js) compara essa recomendação com o número aplicado e mostra a diferença em réplicas.

Para calcular a base, subtraímos da escala atual as adições com menos de 60 segundos e somamos as remoções do mesmo período. Ao subir, o teto é a base mais o limite de subida. Ao descer, o piso é a base menos o limite de descida. Uma restrição não pode inverter a direção pedida.

### Exemplo com subida de dois e redução de um

Com queda aos 240 segundos, a escala passa de duas para quatro réplicas no instante inicial e para seis aos 60 segundos. Depois cai para cinco, quatro, três e duas nos instantes 240, 300, 360 e 420 segundos.

Com queda aos 75 segundos, as duas adições do instante 60 ainda contam. A base é quatro, portanto o piso é três. A queda de seis para três respeita a política. Um contador independente de remoções indicaria cinco e ensinaria uma regra incorreta.

## Alternativas e limites

- Uma tabela estática não permitiria testar uma previsão ou mudar apenas um limite.
- Combinando estabilização e velocidade desde o início, o aluno teria de descobrir qual das duas regras impediu a redução. A demonstração mantém as causas separadas.
- A referência instantânea é a recomendação calculada pela demanda. Evitamos chamá-la de configuração padrão de um cluster, pois o cenário desativa a estabilização.
- Apenas uma política do tipo `Pods` por direção é simulada. Percentuais, seleção entre políticas, edição livre do YAML, coleta de métricas e tempo de prontidão ficam fora do escopo. A diferença em réplicas não mede requisições perdidas nem custo financeiro.

## Evidências

Os [testes unitários](../../tests/unit/lab.test.mjs) verificaram as 18 combinações de subida, descida e momento da queda. Conferiram a base contra o número de réplicas de 60 segundos antes, a expiração de eventos, a equivalência entre avanços de 15 e 60 segundos e o isolamento das leituras.

Nos [testes de navegador](../../tests/e2e/lab.spec.mjs), os controles em português e inglês reproduziram a queda de seis para três. Alterar as políticas atualizou o YAML e reiniciou o painel sem mudar o relógio da ADR-060. A versão em inglês foi verificada a 360 px com o YAML aberto. A aprendizagem e o comportamento em clusters reais não foram medidos.
