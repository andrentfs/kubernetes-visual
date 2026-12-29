# ADR-066 — Leituras do HPA no momento da hipótese

**29/12/2026 · Decisão implementada**

## Pergunta e debate

O que o cluster mostrava quando o aluno registrou sua primeira hipótese? A [ADR-065](ADR-065-contexto-hipotese-hpa.md) distingue respostas anteriores e posteriores à intervenção, mas o relatório da [ADR-064](ADR-064-diagnostico-hpa.md) comparava somente o alerta inicial e a recuperação.

O GPT-6.3 Astra propôs registrar uma leitura intermediária ou pedir que o aluno selecionasse uma evidência antes de responder. O Gemini 4 Neon observou que três evidências associadas a três causas poderiam revelar o diagnóstico. Também apontou a repetição de valores em telas estreitas e sugeriu identificar tentativas diferentes. O GPT-6.2 Sol implementou a captura e a interface em tarefas separadas. O Astra integrou as partes, resumiu leituras coincidentes e escreveu os testes.

## Decisão

O [motor](../../js/lab/capacity.js) guarda uma cópia da leitura na primeira resposta válida junto com a hipótese, o contexto e o número da tentativa. Novas verificações atualizam somente o estado atual. Reiniciar o caso incrementa a tentativa e preserva a primeira resposta. Uma resposta inválida não fixa a leitura.

A [interface](../../js/lab/ui.js) libera a comparação depois da recuperação. O aluno pode reabri-la para cada incidente no resumo. As seis leituras são réplicas desejadas, prontas e pendentes, utilização de CPU e requests de CPU e memória. Ao lado de um valor alterado, o painel mostra o anterior. Se as seis leituras da hipótese coincidem com as iniciais ou finais, uma frase indica a equivalência.

Um HPA excluído aparece como ausente, distinto de um HPA presente com utilização desconhecida. A ausência do Deployment também é indicada nos campos que dependem dele. Se houve reinício depois da resposta, o painel identifica a troca de tentativa para evitar atribuir a recuperação a uma sequência contínua de ações.

## Alternativas e limites

- Mantivemos o formulário e a pontuação. Exigir uma evidência em uma lista fechada poderia induzir a escolha e mudaria a avaliação anterior.
- Registrar o terminal inteiro acrescentaria dados desnecessários. As leituras são temporárias e não demonstram quais comandos o aluno executou ou quais sinais consultou.
- Igualdade das seis leituras não implica igualdade de todas as configurações. Uma intervenção revertida pode deixar as métricas iguais e ainda constar no indicador da ADR-065.
- A revisão oferece observações do simulador. Ainda não medimos o efeito pedagógico.

## Evidências e validação

A [execução de ed629e6](https://github.com/andrentfs/kubernetes-visual/actions/runs/52446060273) validou a base da ADR-065. Os [testes do motor](../../tests/unit/lab.test.mjs) desta decisão cobrem isolamento das leituras, respostas inválidas, recursos ausentes e reinícios. Os [testes de navegador](../../tests/e2e/lab.spec.mjs) exercitam o relatório, a revisão dos três incidentes, a equivalência e a limpeza da rodada em português e inglês a 360 px. Os resultados da revisão ficam nas [execuções da branch de CI](https://github.com/andrentfs/kubernetes-visual/actions/workflows/ci-cd.yml?query=branch%3Aci%2Fadr-066).
