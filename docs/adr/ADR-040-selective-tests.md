# ADR-040 — Seleção de testes por impacto

**Aceita em 14/12/2026**

## Contexto

Um ajuste no painel de desempenho não exige abrir todas as cenas do curso a cada tentativa. Ao mesmo tempo, o terminal participa das aulas e dos incidentes. Escolher apenas um arquivo de teste pelo nome da alteração pode esconder uma regressão.

## Decisão

O [seletor](../../scripts/test-impact.mjs) associa caminhos a grupos, une as listas sem duplicar testes e só envia nomes conhecidos ao Playwright. A opção `make test-plan` mostra a seleção antes da execução. Cada novo arquivo de teste E2E deve entrar em pelo menos um grupo. Um [teste de inventário](../../tests/unit/test-impact.test.mjs) verifica essa relação.

| Evento | O que executa |
|---|---|
| Desenvolvimento | `make test-changed` executa os E2E relacionados às alterações locais. `make test-full` executa unitários, paridade e todos os E2E. |
| Commit com hooks | Gitleaks nos arquivos preparados, Trivy e Actionlint. |
| Push com hooks | Segurança completa, depois os E2E ligados aos commits enviados. Uma nova referência ou várias referências acionam todos os E2E. |
| PR | Segurança, pacote do site, unitários e paridade sempre. Playwright, links e manifestos conforme o impacto. Uma nova execução cancela a anterior do mesmo PR. |
| Main, execução manual e Dependabot | Suíte completa. Só a main aprovada pode publicar o site. |

O [script local](../../scripts/changed-files.sh) inclui o índice, alterações fora do índice e arquivos novos. Sem mudanças locais, usa a base comum com `origin/main`. Para incluir também os commits da branch durante a edição, use `make test-changed BASE=origin/main`. O hook considera o conteúdo do checkout atual, por isso valide o commit em uma árvore limpa antes da entrega.

O [workflow](../../.github/workflows/ci-cd.yml) confere os dois pais do merge do PR e compara o resultado com a base. Nos PRs, o job de detecção publica a seleção para os demais jobs. Na main, segurança, pacote, links, manifestos e os dois grupos de testes podem começar juntos. Caminhos sem regra, diferenças vazias, mudanças no motor compartilhado e bases de PR não confirmadas acionam a execução completa. Erros de leitura do Git ou do seletor interrompem a execução. Movimentações contam como remoção e inclusão.

## Exemplos

| Alteração isolada | E2E | Outras verificações condicionais |
|---|---|---|
| `README.md` | Nenhum | Links |
| `js/term/shell.js` | Terminal, comandos das aulas, incidentes e layout | Nenhuma |
| `js/term/files.js` | Mesmo conjunto do terminal | Manifestos |
| `js/sim/scaling.js` | Autoscaling, plantão, YAML e layout | Nenhuma |
| `js/ui.js` | Todos | Links e manifestos |

## Consequências

Unitários e paridade usam Node 22 sem dependências externas no CI. PRs sem E2E dispensam a construção da imagem de navegador. Cada PR usa um único runner de testes. Na main e nas execuções manuais a matriz divide o Playwright entre duas máquinas com dois processos cada. O grupo `course` testa aulas, layout, movimento, navegação, simulados, revisão e CSP. O grupo `practice` testa terminal, incidentes, simulações e dados de estudo. Unitários e paridade executam uma única vez em `course`. O inventário verifica que cada arquivo E2E pertence a exatamente uma partição. Os relatórios de falha têm nomes distintos e uma falha não cancela o outro grupo. O deploy só começa após o sucesso de ambos e de todas as validações obrigatórias.

A divisão prioriza a duração da publicação. Cada máquina prepara sua própria imagem, o que pode aumentar os minutos totais. As verificações dos 390 passos são distribuídas em três blocos de módulos e aguardam a renderização do passo solicitado. A verificação do terminal percorre sugestões e comandos na mesma visita.

Em 14/12/2026, o Playwright levou 3min40s com quatro processos e 2min30s na execução anterior com dois. As revisões diferiam em dois testes. A duração e o consumo reais dependem da carga. Compare os tempos dos jobs e a quantidade de testes executados antes de ajustar o paralelismo.

O [Compose](../../docker-compose.yml) cria uma cópia temporária das dependências da imagem a cada execução de desenvolvimento. Isso evita reutilizar um Playwright incompatível após atualização do navegador. O artefato do GitHub Pages continua estático.
