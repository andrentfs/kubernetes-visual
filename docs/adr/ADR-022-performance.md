# ADR-022 — Meu desempenho

Aceita em 13/12/2026. Complementa as ADRs 014 a 020.

## Contexto

A revisão organiza o treino de hoje. O histórico detalhado separa sessões externas e eventos locais, dificultando comparar resultados por período e assunto.

## Decisão

Criar a rota #desempenho com entrada no menu lateral e na barra recolhida. Calcular a visão ao abrir, no navegador, sem nova cópia persistente dos dados.

- Contar cada evento local e cada exercício de avaliação recebida uma vez. Cartões, lições concluídas e sessões pendentes não entram nos totais. Uma ação de laboratório conta como tentativa. A data da IA é a da importação.
- Aplicar origem e período em dias de calendário locais. Calcular autonomia dividindo acertos independentes pelo total de tentativas. Mostrar lacunas sem amostra. Manter as quatro dimensões registradas. YAML é modalidade, sem eixo próprio.
- Agrupar por lição e módulo. Usar a última evidência por competência para sugerir prática e o histórico local completo para confirmar retenção. Exigir pelo menos duas competências consolidadas e nenhuma pendência entre as observadas para destacar uma lição. O nível escolhido orienta o treino. Não há medida calibrada de dificuldade.
- Reutilizar a validação da revisão e o contrato de importação. Encaminhar apenas identificadores do catálogo e modalidade aos atalhos. Nunca reenviar texto de avaliações à IA. Retestes locais usam o fluxo normal de registro e atualizam os cartões.

## Consequências

O painel depende dos registros disponíveis neste navegador (até 2.000 eventos locais e 50 sessões). A origem externa é autodeclarada. Os filtros não mudam o histórico. Novas modalidades exigem versão atualizada do leitor de backup.
