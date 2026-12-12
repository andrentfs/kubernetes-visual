# ADR-011 — Laboratório de incidentes guiados por evidências

- **Status:** proposto (12/12/2026)
- **Escopo:** [Fase 3, T1 e T2](../IMPLEMENTATION_PLAN.md#fase-3--troubleshooting)
- **Relacionados:** [ADR-002](ADR-002-file-structure.md), [ADR-004](ADR-004-simulation-engine.md) e [ADR-008](ADR-008-retrieval-and-spaced-review.md)

## Contexto

A lição `trouble` já ensina diagnóstico em 11 passos. No quinto, o texto explica por que o Service está sem destinos. Para praticar o mesmo caso, o aluno precisa primeiro observar o sintoma e descobrir a causa. Ocultar apenas o texto deixaria pistas no título, no diagrama e nos comandos sugeridos.

O [terminal](../../js/term/engine.js) deriva o estado de cada passo e mantém uma sessão ativa. Hoje a interface recebe texto para exibição. Usar esse texto para avaliar a investigação tornaria o exercício sensível a mudanças de idioma e formatação.

## Decisão proposta

Manter a lição intacta e oferecer um laboratório opcional, carregado sob demanda em `#sim/incident/<id>`. Separar três responsabilidades.

1. **Cenário.** Cada caso declara um identificador estável, estado inicial, sintoma, evidências exigidas, hipóteses com feedback, dica, correção e condição de recuperação. Textos em PT e EN usam os mesmos identificadores. O cenário define quais informações aparecem em cada etapa.
2. **Terminal.** Reutilizar o interpretador e expor uma sessão pública isolada por tentativa. A execução devolve a saída habitual e observações estruturadas sobre os recursos efetivamente consultados. O cenário interpreta essas observações. Manter os métodos de teste com prefixo `_` fora da integração. Terminal e diagrama leem o mesmo estado simulado.
3. **Investigação.** Uma função pura recebe o estado da tentativa e uma ação, e devolve o próximo estado. A interface apenas apresenta as ações permitidas. Para eventos temporais, usar o relógio da ADR-004. As evidências já observadas permanecem ao voltar no tempo. Reiniciar limpa a tentativa e restaura o cenário.

### Quando revelar a resposta

- Começar pelo sintoma. Esconder explicações, títulos e sugestões que entreguem a causa.
- Liberar as hipóteses quando o aluno reunir as evidências exigidas ou pedir uma dica. Marcar a tentativa como assistida nesse segundo caminho. A dica indica o que comparar.
- Aceitar comandos equivalentes em qualquer ordem. Repetir a mesma observação, consultar outro recurso ou digitar um comando inválido não avança a investigação.
- Uma hipótese incorreta orienta nova investigação. A correta revela a causa e libera a escolha da correção. Aplicar a correção ao estado simulado e só concluir quando a condição de recuperação for satisfeita.

**Ajuste proposto a T1.** Substituir a contagem de N comandos por evidências distintas. Uma consulta pode mostrar dois fatos úteis. Dez consultas iguais continuam mostrando um só. O caminho por dica previsto no plano permanece disponível.

### Piloto — Service sem destinos

Reaproveitar o caso do passo 5 de `trouble`. O enunciado informa apenas que os pods estão em execução e o Service `web` está inacessível.

| Evidência | Uma forma de obtê-la no piloto |
|---|---|
| O Service está sem destinos | `kubectl get endpointslices -l kubernetes.io/service-name=web` |
| O seletor do Service é `app=wbe` | `kubectl describe service web` |
| Os pods prontos têm o rótulo `app=web` | `kubectl get pods --show-labels` |

Exigir os três fatos no caminho sem dica. Se o aluno suspeitar da porta, pedir que confira quais pods foram selecionados. Ao identificar a divergência, oferecer a correção do seletor para `app=web`. O piloto aplica a escolha sem exigir edição livre de YAML. A nova consulta e o diagrama devem mostrar o mesmo conjunto de destinos prontos, agora não vazio.

## Alternativas consideradas

- **Adicionar bloqueios à lição atual.** Reaproveita a navegação, mas interfere na leitura livre e mistura o progresso da lição com o da tentativa.
- **Comparar comandos com uma lista literal.** É simples para um caso, mas penaliza aliases e caminhos válidos de diagnóstico.
- **Criar outro terminal para os incidentes.** Facilita respostas específicas no piloto, mas duplica a interpretação de comandos e pode produzir resultados divergentes entre aula e laboratório.

## Consequências e validação

A mudança exige separar a sessão do terminal da interface e testar quais fatos cada saída realmente mostra. O site continua estático e sem backend. O bloqueio é pedagógico. Quem inspeciona os arquivos baixados pode ler a solução.

Antes de expandir para os 16 casos de T2, validar o piloto com:

- Testes unitários para ordem das consultas, alias `k`, repetição, recurso errado, dica, hipótese incorreta, recuperação e reinício.
- Testes de integração que comparem as observações com a saída visível e confirmem que uma tentativa não altera a lição.
- Testes de ponta a ponta em PT e EN, com teclado e em tela pequena, cobrindo os caminhos independente e assistido, inclusive a ausência de respostas antecipadas nos textos acessíveis.

A aprovação desta ADR define o modelo do laboratório. O catálogo completo de T2 e a simulação de permissões para `auth can-i` continuam pendentes. O piloto não depende deles.
