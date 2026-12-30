# ADR-075 · Memória fragmentada entre dois nós

29/12/2026 · Decisão aceita

## Pergunta

A memória adicional que resolveu os casos da [ADR-074](ADR-074-memoria-adicional-no.md) também resolve o problema quando fica disponível em outro nó?

## Debate

O GPT-6.3 Astra propôs comparar o aumento no próprio nó com a mesma quantidade de memória disponível no node-2. O Claude Opus 5.6 destacou que permitir qualquer nó ampliaria o cenário e sugeriu restringir os destinos aos dois workers. Também recomendou mostrar a sobra individual após o agendamento para evitar que a soma pareça utilizável por um único Pod.

O Gemini 4 Neon observou que o node-2 já existe na sessão, tem reservas do sistema e fica fora do seletor original. Apontou que a verificação de disponibilidade também precisava aceitar o segundo destino. O Astra integrou o motor e os testes. O GPT-6.2 Sol implementou a interface em português e inglês.

## Decisão

Na [comparação de 1536 MiB por Pod](ADR-072-memoria-agendamento-hpa.md), cada cartão com Pods pendentes ganha a seção **E se a memória extra ficasse no node-2?**. A [interface](../../js/lab/ui.js) só inicia as simulações quando o aluno abre a seção.

O [motor](../../js/lab/capacity.js) cria sessões independentes. Antes de criar o checkout, atribui um rótulo comum aos dois workers e seleciona esse grupo. O node-1 conserva a memória original. A memória alocável do node-2 equivale à folga do experimento mais os requests dos Pods de sistema já atribuídos a ele. O exercício normal continua restrito ao node-1.

A primeira simulação usa o aumento que resolveria o caso no node-1. A segunda reserva no node-2 espaço para tantos Pods inteiros quantos ficaram pendentes no plano original. Estes são os resultados esperados com o [agendador](../../js/lab/cluster.js) do laboratório.

| Plano | Folga inicial no node-2 | Prontas no node-1 / node-2 | Sobras no node-1 / node-2 | Total pronto |
| --- | ---: | ---: | ---: | ---: |
| A · teto original | 2630 MiB | 3 / 1 | 442 / 1094 MiB | 4/5 |
| A · teto original | 3072 MiB | 3 / 2 | 442 / 0 MiB | 5/5 |
| B · referência | 582 MiB | 4 / 0 | 954 / 582 MiB | 4/5 |
| B · referência | 1536 MiB | 4 / 1 | 954 / 0 MiB | 5/5 |

Nos casos com quatro réplicas prontas, as sobras somam 1536 MiB. Cada nó isoladamente tem menos que o request de um Pod, então o quinto permanece pendente.

## Alternativas e limites

Um seletor por rótulo compartilhado delimita os dois nós sem exigir uma regra de afinidade mais longa. Descartamos somar a memória disponível antes de agendar e simular a chegada de um novo nó. A distribuição parte de uma nova sessão, sem migração de Pods em execução. A comparação mantém os parâmetros do HPA e os recursos por Pod. Não simula provisionamento automático nem prescreve capacidade para produção.

Os [testes unitários](../../tests/unit/lab.test.mjs) conferem a distribuição, as reservas, as condições do pico e o isolamento. Os [testes de navegador](../../tests/e2e/lab.spec.mjs) verificam PT/EN, teclado, 360 px e o retorno a 256 MiB. O GitHub Actions registra resultados por revisão. O impacto na aprendizagem ainda exige observação com alunos.
