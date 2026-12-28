# ADR-059 — Comparação de capacidade no pico

**Aceita e implementada em 27/12/2026**

## Pergunta e participantes

Como mostrar o efeito dos ajustes feitos durante o pico e permitir que o aluno teste outra hipótese sem perder o resultado da [ADR-058](ADR-058-capacidade-hpa.md)?

O GPT-6.3 Astra propôs comparar a entrada e a conclusão do pico no relatório e reutilizar o simulador para testar outros requests. O Claude Opus 5.6 apoiou a comparação e apontou que o histórico atual guarda apenas o encerramento de cada fase. Também alertou que copiar os objetos do cluster não preservaria a fase nem as funções de demanda e consumo. Recomendou limitar o experimento a dois campos e incluir uma previsão opcional para estimular uma hipótese antes de cada teste. O Gemini não emitiu parecer por falta de cota. O Astra assumiu o motor e os testes, e o GPT-6.2 Sol ficou com a interface.

## Escolha

O [motor](../../js/lab/capacity.js) registra a entrada logo após processar a mudança para 1.200 mCPU, antes do próximo comando do aluno. A leitura fica separada dos três registros de conclusão. Assim, quem ajustou os recursos preventivamente pode ver que já atendia às metas na entrada. Quem entrou sem request de CPU vê a utilização desconhecida, mesmo que tenha corrigido o problema em seguida.

O [relatório](../../js/lab/ui.js) permite testar um par de requests inteiros por vez, em mCPU e MiB. Os limits são os do pico concluído, mesmo se mudarem na recuperação. Valores não positivos ou acima desses limits são recusados. A previsão de réplicas é opcional e não altera o resultado.

Cada experimento inicia uma sessão padrão com os mesmos controladores e a mesma carga de pico. Só os recursos de checkout são reaplicados. Mudanças feitas em outros objetos durante o exercício não são reproduzidas. O resultado é uma hipótese sob condições controladas, sem alterar a tentativa ou o histórico de treino.

## Alternativas e limites

- Reaproveitar o fim da carga inicial como entrada no pico compararia demandas diferentes. Guardamos a leitura depois da reconciliação do HPA.
- Clonar a sessão ou reexecutar todos os comandos acrescentaria dependências do estado do terminal. Uma sessão nova evita tanto essas dependências quanto uma segunda implementação do cálculo.
- Mantivemos os limits fixos para isolar o efeito dos requests. Se o limite de memória for 512 MiB, por exemplo, o aluno não pode testar uma reserva de 3 GiB nessa tentativa.
- Adiamos o retorno a 300 mCPU no experimento, gráficos, novos nós e estabilização temporal do HPA. A recuperação real da tentativa continua no relatório. Ainda não medimos aprendizagem.

## Evidências

Nos [testes do motor](../../tests/unit/lab.test.mjs), com limits de 1 CPU e 3 GiB, 500 mCPU e 256 MiB por Pod produziram quatro réplicas prontas. Aumentar a reserva para 3 GiB deixou duas pendentes. Com 100 mCPU e 256 MiB, as seis réplicas ficaram prontas, mas não atenderam à meta de CPU. O teste comparou os objetos do cluster, a fase e as leituras antes e depois dos experimentos e confirmou que permaneceram iguais.

Os [testes de navegador](../../tests/e2e/lab.spec.mjs) verificaram em português o envio por teclado, a recusa de memória acima do limit, a comparação com a previsão e a remoção de resultados desatualizados. Em inglês, o relatório reconheceu o ajuste preventivo e exibiu o experimento sem rolagem horizontal a 360 px.
