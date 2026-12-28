# ADR-056 — Revisão guiada dos incidentes

27/12/2026 · Implementação local · Debate e decisão · [Índice de decisões](README.md)

## Pergunta

O que um replay acrescentaria ao controle de eventos da [ADR-055](ADR-055-central-operacoes-sre.md)? Como comparar a estratégia do aluno com uma referência sem inventar o estado dos recursos nem antecipar a solução?

## Evidência disponível

O [motor](../../js/lab/oncall.js) retém em memória até 80 eventos. Cada um guarda etapa, tempo decorrido, tipo, operação reconhecida, alterações e leituras de HTTP, réplicas disponíveis, Pods e endpoints. Não há manifesto completo por recurso, argumentos ou saída do terminal. Consultas sem alteração podem nem gerar evento. A [interface](../../js/lab/ui.js) já permite selecionar uma leitura no plantão e no relatório.

Os [testes unitários](../../tests/unit/lab.test.mjs) e os [testes de navegador](../../tests/e2e/lab.spec.mjs) da ADR-055 cobrem a base existente. Eles não demonstram que o replay proposto melhora o aprendizado.

## Exemplo de uso proposto

No [incidente de seletor e porta](ADR-054-incidentes-plantao.md), o aluno vê o número de endpoints passar de zero para dois enquanto o HTTP continua falhando. Antes de avançar, a revisão pergunta “O que essa mudança confirma? O que ainda precisa ser testado?”. A próxima leitura mostra quando a sonda voltou a responder. A verificação do plantão indica quando a recuperação foi confirmada.

Após a revisão do alerta, uma referência possível seria conferir a seleção dos Pods, verificar os endpoints, comparar a porta de destino com a porta do processo e testar o fluxo. Corrigir a porta primeiro também pode funcionar. A sequência de leituras não permite concluir quais verificações o aluno fez.

## Propostas e objeções

- GPT-6.3 Astra propôs reutilizar o gráfico e acrescentar comparação lado a lado e saltos entre mudanças relevantes. Comparar cada comando com uma solução padrão exigiria dados que o simulador não coleta.
- Claude Opus 5.6 propôs perguntar o que era possível saber em cada marco. Alertou que uma reprodução animada em um segundo cluster duplicaria a navegação existente e poderia dar a impressão de que medimos o resultado de uma estratégia alternativa.
- Gemini 4 Neon defendeu comparar leituras gravadas em vez de reexecutar comandos. Destacou o corte do histórico e sugeriu incluir o tipo de recurso para contextualizar o verbo. A inspeção do código mostrou que a leitura inicial da etapa e o aviso de corte já existem, mas a sequência intermediária descartada não pode ser recuperada.

## Escolha recomendada

1. Oferecer a revisão somente no relatório, inclusive em plantões incompletos. Reutilizar o controle de eventos com ações de marco anterior e próximo marco, acessíveis por teclado. Destacar o alerta, as mudanças de HTTP, Pods, réplicas ou endpoints e as verificações. Manter os demais eventos acessíveis.
2. Comparar a leitura selecionada com a anterior da mesma etapa. Permitir usar o início do alerta como referência explícita. Se o evento anterior saiu da janela, mostrar a lacuna e identificar a comparação com a leitura inicial. Nunca tratar a injeção da segunda falha como regressão causada pelo aluno.
3. Distinguir falha, ausência de origem e sucesso HTTP. Separar a volta do HTTP da [recuperação confirmada](ADR-050-recuperacao-parcial.md). Descrever a ordem observada, sem atribuir causalidade ou tempo exato de indisponibilidade.
4. Mostrar uma estratégia possível por incidente apenas sob solicitação, após responder ou pular a respectiva análise do [post-mortem](ADR-051-post-mortem-plantao.md). Comparar objetivos e evidências. Não classificar a ordem dos comandos, medir distância de uma solução ideal ou alterar a nota.

Descartamos a reexecução de comandos e a criação de um cluster paralelo. A primeira versão proposta não amplia a coleta, não exporta dados e não persiste a revisão. O tipo do recurso só deve ser adicionado se puder ser identificado com segurança, sem copiar argumentos ou atribuir um alvo incorreto a comandos compostos.

## Critérios propostos no debate

- Validar os três estados HTTP, eventos no mesmo segundo, duas etapas consecutivas, encerramento antecipado e descarte acima de 80 eventos.
- Confirmar que avançar e voltar produz a mesma comparação e não modifica cluster, histórico, pontuação ou progresso.
- Testar teclado, tela de 360 px e textos em português e inglês. Verificar que a referência não aparece durante a missão nem antes da liberação de cada análise.
- Antes de desenvolver, decidir se a primeira entrega incluirá referências revisadas para os 11 tipos de incidente ou começará apenas pela comparação de leituras. Astra recomenda começar pela comparação e validar com alunos o exemplo de seletor e porta.

## Decisão de implementação em 27/12/2026

A entrega inclui as duas etapas. As referências para as 11 causas usam objetivos verificáveis do simulador, o que permitiu incluí-las sem armazenar comandos. O exemplo de seletor e porta continua sendo candidato à validação com alunos. A eficácia pedagógica segue em aberto.

Duas instâncias de GPT-6.2 Sol implementaram a navegação e os textos bilíngues. GPT-6.3 Astra integrou a orientação ao post-mortem e revisou a relação entre leituras, critérios de recuperação e testes.

- A revisão fica no relatório, antes das análises individuais. O controle percorre todos os eventos retidos. Os botões avançam entre alertas, alterações observadas e verificações. A posição na sequência distingue eventos no mesmo segundo.
- Cada comparação usa a mesma etapa. Quando a leitura anterior foi descartada, a tabela usa o início do alerta e a interface indica a lacuna. As etapas inteiramente fora da janela mantêm o resumo original.
- Após responder ou pular uma análise, o aluno pode abrir **Ver um caminho possível**. O texto é carregado sob demanda e apresenta investigação, reparo e confirmação. Mudar a resposta recolhe a análise. Nenhuma escolha altera a pontuação.

Os [testes da interface](../../tests/e2e/lab.spec.mjs) exercitam os marcos por teclado, as duas etapas, o relatório incompleto, o corte do histórico e a liberação independente de referências. Comparam também o estado dos Deployments, das etapas e dos registros antes e depois da navegação. Os [testes das referências](../../tests/unit/lab.test.mjs) conferem a cobertura das 11 causas em português e inglês.
