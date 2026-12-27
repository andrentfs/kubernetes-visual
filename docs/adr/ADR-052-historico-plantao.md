# ADR-052 — Histórico de desempenho no plantão SRE

27/12/2026 · Implementação local · [Índice de decisões](README.md)

## Pergunta

Que resultados do plantão no terminal ajudam o aluno a escolher o próximo treino sem antecipar a resposta do [post-mortem](ADR-051-post-mortem-plantao.md)?

## Debate e escolha

- GPT-6.3 Astra propôs guardar os 20 plantões completos mais recentes e comparar o resultado com o último do mesmo cenário e modo. A [ADR-048](ADR-048-debates-laboratorio.md) define nove pares de falhas, o primeiro diagnóstico e a nota de seis pontos.
- Claude Opus 5.6 observou que repetição favorece a memória, desistências ficam invisíveis e tempo inclui pausas. Recomendou separar modos e versões da avaliação e considerar a frequência de exposição a cada causa. Adotamos uma janela de três plantões por causa em vez de ordenar os erros pelo total bruto.
- Gemini 4 Neon alertou que recomendações podem entregar a solução, que falhas de armazenamento não devem interromper a sessão e que o corte de 20 pode descartar comparações. Sugeriu contadores adicionais. Preferimos calcular tudo a partir dos registros visíveis para que apagar o histórico elimine também os indicadores.

GPT-6.2 Sol implementou o [motor](../../js/lab/oncall.js) e a [interface](../../js/lab/ui.js). Astra definiu os critérios, revisou a integração e escreveu os testes.

## Regras

1. Só a recuperação confirmada dos dois serviços produz um registro. O relatório compara tempo decorrido, nota e acertos no primeiro diagnóstico com a execução anterior do mesmo par e mesma opção de prazo. O tempo inclui pausas e não altera a nota. Uma única comparação não estabelece tendência.
2. A tela inicial resume os acertos sobre dois diagnósticos por plantão. Para sugerir reforço, cada causa precisa aparecer em pelo menos três plantões da janela. Dois ou mais erros nos três mais recentes que contêm a causa ativam a sugestão. Se a causa aparece duas vezes no mesmo plantão, só a primeira conta para o reforço. Dois acertos consecutivos nessa causa retiram a sugestão.
3. As recomendações aparecem apenas antes do treino. Repetir o cenário conta como novo plantão concluído. Responder, corrigir ou pular o post-mortem não cria outro resultado. O sorteio permanece independente.

## Dados e limites

A chave local `k8s-sre-history-v1` contém data de conclusão, identificador do par, opção de prazo, segundos decorridos, nota e dois indicadores de acerto. Isso amplia a persistência descrita na ADR-048. O [histórico de intervenções](ADR-049-observabilidade-plantao.md), as [verificações parciais](ADR-050-recuperacao-parcial.md), os comandos e as respostas da revisão continuam fora desse registro. A chave fica fora do backup de progresso e pode ser apagada separadamente. Mudanças incompatíveis na pontuação ou na identificação dos pares exigem outra versão ou migração.

O recorte exclui abandonos. Uma causa pouco sorteada pode ficar sem recomendação, e uma comparação antiga pode sair da janela. A melhoria pedagógica e a economia de tokens não foram medidas.

## Evidências

Os [testes unitários](../../tests/unit/lab.test.mjs) verificam a validação dos registros, o limite, a comparação e a recorrência em plantões distintos. Os [testes de navegador](../../tests/e2e/lab.spec.mjs) exercitam a conclusão, repetição, revisão, encerramento antecipado e recarga.
