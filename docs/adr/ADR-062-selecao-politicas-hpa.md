# ADR-062 — Políticas percentuais e seleção no HPA

**Aceita e implementada em 27/12/2026**

## Pergunta e debate

Quando uma política limita a escala em Pods e outra em percentual, qual mudança o HPA pode aplicar? Por que `Max` pode deixar menos réplicas que `Min`?

O GPT-6.3 Astra propôs ampliar o painel da [ADR-061](ADR-061-velocidade-hpa.md) com uma política percentual opcional por direção. O Claude Opus 5.6 apoiou a reutilização do painel e destacou três riscos. O aluno pode interpretar `Max` como maior número final de réplicas, confundir arredondamento da redução com arredondamento do saldo ou entender que `Disabled` bloqueia o HPA inteiro. Recomendou exibir a mudança candidata, identificar empates e omitir a comparação na direção desativada.

O Astra conferiu a [documentação de políticas do HPA](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/#scaling-policies) e as [fórmulas do controlador](https://github.com/kubernetes/kubernetes/blob/master/pkg/controller/podautoscaler/horizontal.go#L1331-L1380). O GPT-6.2 Sol implementou o motor e o painel em tarefas separadas. O Astra ajustou o tratamento de políticas desativadas, integrou e testou a solução. Mantivemos o Antigravity fora desta rodada.

## Decisão

Em **Capacidade e HPA no terminal → Relatório → Velocidade de escala do HPA → Políticas avançadas**, o aluno pode adicionar uma política `Percent` de 25%, 50% ou 100% à política `Pods` de cada direção. Mantivemos apenas `Pods` com `Max` na configuração inicial. Mudar uma opção reinicia somente a simulação de velocidade.

As duas políticas usam a mesma base móvel de 60 segundos da ADR-061. Para os percentuais disponíveis, o [motor](../../js/lab/capacity.js) arredonda a magnitude da mudança para cima em ambas as direções. Com base cinco e 50%, a variação é de três réplicas. Na descida, isso produz um piso de duas.

- `Max` escolhe a maior mudança permitida.
- `Min` escolhe a menor mudança permitida.
- `Disabled` mantém a escala atual quando a direção solicitada está bloqueada. Não há política vencedora nesse caso.

Com seis réplicas, recomendação de duas e limites de um Pod e 50%, `Max` permite remover três e deixa três. Já `Min` permite remover uma e deixa cinco. A [interface](../../js/lab/ui.js) identifica a decisão antes de aplicar a recomendação e a faixa de duas a seis réplicas. O trecho YAML de `spec.behavior` é gerado a partir da configuração da simulação, com `selectPolicy` explícito nas duas direções.

## Alternativas e limites

- Um painel separado duplicaria o relógio e dificultaria comparar o mesmo pico com e sem percentual. Os controles ficam recolhidos até o aluno decidir usá-los.
- O Opus sugeriu 10% como menor valor. Escolhemos 25% porque 10% sempre resulta na variação de um Pod entre duas e seis réplicas. Com 25%, o aluno pode observar a mudança de um para dois Pods.
- Mantivemos `selectPolicy` acessível mesmo com uma única política para que o aluno possa testar `Disabled` sem ativar percentuais. Com uma única política, `Min` e `Max` coincidem.
- O exercício aceita um período comum, uma política de cada tipo por direção e estabilização desativada. Períodos diferentes exigiriam bases próprias. A [ADR-060](ADR-060-estabilizacao-hpa.md) continua tratando a estabilização separadamente.
- Com a subida bloqueada desde o início, as duas réplicas iniciais permanecem durante o pico. Não há redução a observar quando a demanda volta ao nível inicial.

## Evidências

Os [testes unitários](../../tests/unit/lab.test.mjs) cobrem empate, arredondamento em bases ímpares, limite de seis réplicas, escolha na descida, bloqueio por direção e isolamento da configuração exportada. As 18 combinações da ADR-061 continuam cobertas. Ainda não medimos o impacto na aprendizagem nem executamos o cenário em um cluster real.

Os [testes de navegador](../../tests/e2e/lab.spec.mjs) verificaram os dois idiomas a 360 px, a abertura pelo teclado, a decisão de cada direção e a leitura do YAML gerado. No exemplo de redução, observaram três réplicas com Max, cinco com Min e seis com Disabled.
