# ADR-078 — Módulos menores para análise do Semgrep

**31/12/2026 · Implementada na branch, medição gerenciada pendente** · [Índice](README.md) · [ADR-076](ADR-076-seguranca-ci.md) · [ADR-077](ADR-077-triagem-semgrep.md)

## Problema e evidência

André solicitou eliminar os timeouts sem perder verificações. Na execução gerenciada `304010821`, o Semgrep Pro 1.189.0 informou zero achados, mas registrou sete timeouts em quatro arquivos. Os avisos e as linhas “Skipping” descrevem os mesmos eventos. O log fornecido não especifica o SHA. A referência de tamanho é a revisão `8d522dc` da main.

| Arquivo original | Bytes | Regras que excederam o prazo | Partes após a divisão |
|---|---:|---|---:|
| `i18n/pt.js` | 308.259 | Chave privada | 12 |
| `i18n/en.js` | 306.107 | Chave privada e token básico do Axios | 12 |
| `data/lab/tasks.js` | 167.225 | Chave privada | 8 |
| `js/lab/ui.js` | 157.122 | Duas regras de travessia de diretórios e uma de SQL com node-postgres | 4 |

O scanner interrompeu as regras restantes de `js/lab/ui.js` depois do terceiro timeout. A duração pode depender da estrutura do código, das regras e dos recursos do executor. O tamanho dos arquivos é uma hipótese que podemos testar.

## Decisão

Manter scripts clássicos, distribuição estática e carregamento sob demanda. O [manifesto](../../js/script-parts.js) expande os quatro caminhos originais na mesma ordem para o [navegador](../../js/boot.js) e o [carregador dos testes e geradores](../../tests/tools/load.mjs).

- Cada idioma começa com a interface e as primeiras lições. Os demais arquivos acrescentam assuntos, referências de prova e exercícios na ordem das dependências. A troca de idioma espera o conjunto correspondente.
- O [catálogo](../../data/lab/tasks.js) registra grupos por assunto com auxiliares compartilhados. Preservamos a ordem do índice publicado, as missões e os identificadores usados em provas salvas.
- A [interface do laboratório](../../js/lab/ui.js) controla a sessão e a liberação de relógio e terminal. As telas de [plantão](../../js/lab/ui-oncall.js), [capacidade](../../js/lab/ui-capacity.js) e [treino de diagnóstico](../../js/lab/ui-drill.js) recebem as funções necessárias para compartilhar esse ciclo de vida.

O maior módulo inicial tem 46.569 bytes. O [teste de estrutura](../../tests/unit/script-parts.test.mjs) adota 50 KiB por parte como limite de manutenção desses grupos. Esse valor deixa margem para pequenas alterações e não representa uma garantia de desempenho do Semgrep. A divisão traz mais requisições. Os [testes de navegação](../../tests/e2e/views.spec.mjs) conferem os arquivos solicitados por idioma.

## Alternativas e proteção da cobertura

Aumentar o [tempo por regra no CI](https://docs.semgrep.dev/deployment/customize-ci-jobs) afetaria o scanner executado pelo repositório. O log veio de outra execução, hospedada pelo Semgrep. Elevar apenas o número de timeouts tolerados ainda deixaria avaliações incompletas. Excluir conteúdo, gerar arquivos opacos ou desativar regras reduziria a cobertura.

O [script de CI](../../scripts/semgrep.py) mantém o limite de 30 segundos por regra e arquivo e reprova qualquer erro reportado. Exige também que as 36 partes e o manifesto apareçam nos caminhos analisados. Essa conferência detecta arquivos inteiros ausentes. A execução gerenciada tem motor e regras próprios.

## Critério de conclusão

1. No GitHub Actions, conferir a lista de arquivos do Semgrep, testes unitários, paridade PT/EN, páginas geradas e Playwright completo.
2. Executar uma análise gerenciada por regras no mesmo SHA, com Code e Supply Chain habilitados. Registrar a execução e o SHA ao lado do resultado. Conferir zero timeouts, ausência de interrupções por limite ou erros de análise e inclusão das novas partes. O total de arquivos pode crescer após a divisão.
3. Se alguma regra ainda exceder o prazo, registrar o par arquivo e regra e rever a parte afetada antes de declarar a meta atingida. Sucesso no GitHub Actions ou zero achados isoladamente não demonstram que essa meta foi atingida.
