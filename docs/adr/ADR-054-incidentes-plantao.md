# ADR-054 — Ampliação dos incidentes no plantão SRE

27/12/2026 · Implementação local · [Índice de decisões](README.md)

## Pergunta e debate

Como ampliar os nove pares da [ADR-048](ADR-048-debates-laboratorio.md) sem alterar o significado do [histórico local](ADR-052-historico-plantao.md) nem invalidar o [treino adaptativo](ADR-053-treino-adaptativo.md)?

- GPT-6.3 Astra propôs reutilizar o cluster simulado e aceitar apenas incidentes observáveis e corrigíveis pelo terminal.
- Claude Opus 5.6 recomendou liberar em ondas, começando com Pods. Alertou que combinações arbitrárias de falhas simultâneas tornariam a avaliação ambígua e sugeriu exigir domínio individual antes de combiná-las.
- Gemini 4 Neon destacou que um rollout pode manter Pods antigos atendendo ao tráfego. Propôs preservar os identificadores existentes e validar em etapas as causas que mascaram outras falhas.

## Decisão

Os índices de 0 a 8 mantêm os pares originais de réplicas, seletor e porta. Acrescentamos os demais pares em ordem estável. O catálogo passa a ter 11 tipos e 121 pares ordenados, incluindo repetições. Futuras expansões devem preservar os 121 índices. A primeira etapa trata checkout e a segunda, payments. Uma falha de DNS pode afetar ambas as sondas em qualquer etapa.

Mantivemos a avaliação de seis pontos. Só um tipo reúne duas falhas simultâneas, ambas no mesmo Service. A hipótese conjunta vale um diagnóstico. Corrigir apenas o seletor revela a porta incorreta e mantém o alerta aberto. Optamos por oferecer esse caso desde o início porque ele tem um critério de recuperação testável e o histórico curto não comprova domínio. Não geramos combinações arbitrárias de falhas simultâneas.

## Evidências esperadas no terminal

| Incidente novo | Evidência | Condição de recuperação |
|---|---|---|
| Imagem | ImagePullBackOff | Restaurar nginx:1.27 |
| Comando | CrashLoopBackOff e saída 1 | Restaurar o comando padrão |
| Memória | OOMKilled, limite de 1 MiB | Permitir o consumo simulado de 8 MiB |
| Readiness | Sonda na porta 8080, Pods sem prontidão | Manter HTTP GET em / na porta 80 |
| NetworkPolicy | Endpoints disponíveis e entrada bloqueada | Restabelecer o fluxo HTTP previsto |
| PVC | Pods pendentes e referência a claim inexistente | Montar o claim correto, vinculado, em /data |
| CoreDNS | Duas sondas falham por nome | Restaurar duas réplicas e resolução de nomes |
| Seletor e porta | Ausência de endpoints seguida de falha HTTP | Corrigir os dois campos |

Para falhas no template, o simulador reduz as réplicas a zero antes da injeção e volta a duas. Isso representa uma indisponibilidade já instalada. Durante a interrupção injetada do DNS, a avaliação de impacto no serviço vizinho usa o IP do Service. As sondas exibidas continuam usando nomes. A [recuperação parcial](ADR-050-recuperacao-parcial.md) e o [post-mortem](ADR-051-post-mortem-plantao.md) continuam disponíveis.

## Validação e limites

Duas instâncias de GPT-6.2 Sol implementaram o [motor](../../js/lab/oncall.js) e a [interface bilíngue](../../js/lab/ui.js). Astra integrou a [simulação de memória](../../js/lab/cluster.js), revisou os critérios e escreveu os [testes de recuperação](../../tests/unit/lab.test.mjs) e de [navegador](../../tests/e2e/lab.spec.mjs). A cobertura dos pares pelo terminal permitiu reunir as etapas propostas em uma entrega.

O consumo de memória é fixo no plantão. O PVC verifica vínculo e montagem, sem testar integridade do conteúdo. A política de rede é avaliada pela conectividade exigida, sem garantia de privilégio mínimo. Não medimos eficácia pedagógica nem equivalência com um cluster de produção.
