# ADR-076 — Segurança do código e da cadeia de entrega

**Decisão de 30/12/2026** · [Índice](README.md) · [ADR-021](ADR-021-semgrep.md) · [ADR-024](ADR-024-pages-security.md)

## Pergunta e contexto

Como impedir alterações diretas na main e avaliar também dependências novas, fluxos de dados e os próprios workflows? André solicitou as quatro proteções e o Codex preparou esta implementação. Não houve debate entre modelos. Na revisão inicial da main em `e40796e`, o GitHub indicava ausência de proteção e de configuração padrão do CodeQL.

## Decisão

- Manter o [CI/CD](../../.github/workflows/ci-cd.yml) nos runners Ubuntu padrão do GitHub. Usar CodeQL com consultas de segurança estendidas para JavaScript, Python e Actions. Exigir relatórios SARIF com resultados de execução e zero alertas. Guardar o relatório de falhas por sete dias.
- Usar Zizmor para bloquear problemas de severidade média ou superior e problemas de leitura dos workflows. Em PRs, o Dependency Review verifica novas dependências com vulnerabilidades moderadas ou superiores, inclusive de desenvolvimento. O Trivy mantém a análise do conjunto instalado.
- Proteger a main no GitHub com PR obrigatório, verificações do GitHub Actions, bloqueio de exclusão e de push forçado. Permitir que o autor integre após os checks sem exigir outro revisor. A configuração remota é independente do arquivo YAML.
- O [fluxo do Dependabot](../../.github/workflows/dependabot-merge.yml) exige as verificações novas, preserva as restrições de origem, assinatura, versão e SHA e não executa código do PR. Uma alteração de política ou de nome de job exige revisar também o conjunto obrigatório no GitHub.
- Exigir CodeQL e Zizmor antes do deploy da main. A comparação de dependências exige uma base de PR e roda apenas em PRs.

## Permissões, alternativas e limites

O CI usa leitura do conteúdo e descarta as credenciais após o checkout. A publicação mantém as permissões específicas de Pages e identidade. O fluxo privilegiado do Dependabot mantém as permissões necessárias para fazer merge e disparar o CI. Não acrescentar escrita em eventos de segurança para publicar SARIF. Os relatórios ficam no Actions, sem histórico na aba Code Scanning. Descartamos executar apenas depois do merge porque o objetivo é avaliar o PR.

A proteção por nome de check não impede que um colaborador proponha mudanças no próprio workflow. A revisão humana continua importante. A execução de validação consta no PR da branch `ci/adr-076`. A aprovação dos checks não comprova uma atualização automática futura do Dependabot.

## Revisão do gatilho do Dependabot em 30/12/2026

O [Zizmor na revisão 4dc0665](https://github.com/andrentfs/kubernetes-visual/actions/runs/52776242978/job/163353541547) apontou o uso de `workflow_run` para iniciar uma tarefa com permissão de escrita após a execução de um PR. O fluxo anterior já evitava checkout do PR. A nova decisão retira o gatilho privilegiado ligado ao PR e preserva a automação existente para atualizações menores e de correção assinadas. Essa automação restrita revisa a orientação inicial da [ADR-024](ADR-024-pages-security.md) sobre merge automático.

O workflow consulta a API a cada seis horas ou por disparo manual na main. O checkout esparso usa o SHA da main que iniciou a execução e seleciona apenas o [script de verificação](../../scripts/dependabot_merge.py). Não baixa código nem artefatos do PR. Exige sucesso do CI para o SHA, os onze checks, a identidade do bot, a assinatura e a correspondência do SHA no merge. O CI da main continua obrigatório antes da publicação. A alternativa de silenciar o aviso manteria o mesmo gatilho. A contrapartida é a espera até a próxima execução agendada, que pode sofrer atrasos. A validação em PR verifica o arquivo. A execução agendada depende da integração na main.

## Análise completa no PR

A [validação da main em c47bce3](https://github.com/andrentfs/kubernetes-visual/actions/runs/52804249340) bloqueou a publicação por oito alertas de JavaScript após o PR 10 ter passado. O workflow passa a solicitar ao CodeQL a desativação da otimização de consultas por diferenças nos PRs. A intenção é verificar também caminhos que atravessam arquivos sem alterações. O custo potencial é maior tempo de análise. Os mesmos critérios de reprovação continuam valendo.
