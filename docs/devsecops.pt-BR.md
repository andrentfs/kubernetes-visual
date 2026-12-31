# DevSecOps no Kubernetes Visual

**Português (Brasil)** · [English](devsecops.md) · [README](../README.pt-BR.md) · [Relatar uma vulnerabilidade](../SECURITY.md)

O Kubernetes Visual é um site estático. O terminal simula comandos no navegador e o progresso fica no dispositivo do estudante. Por isso, protegemos tanto o JavaScript que chega ao navegador quanto o processo que escolhe quais arquivos serão publicados no GitHub Pages.

## Como ler os selos do README

O GitHub mostra o estado do workflow da `main`. Os outros dois selos incluem o commit da última publicação bem-sucedida no Pages. Se uma execução falhar, o site e esses dois selos continuam na versão publicada. O cache de imagens do GitHub pode atrasar a atualização.

- **Semgrep CI** mede o tempo de `make semgrep` no runner, incluindo a preparação da imagem, e os timeouts reportados pelo scanner do CI. A análise gerenciada do Semgrep Cloud tem seu próprio log.
- **Playwright** soma os testes aprovados de primeira nas duas partes da suíte de navegador. Exclui testes ignorados, instáveis que passaram em nova tentativa e testes unitários.

O [gerador](../scripts/ci-badges.mjs) exige resultados completos das duas partes e do Semgrep para publicar os selos.

## Da proposta à publicação

```mermaid
flowchart TD
    PR[Pull request] --> CI[Análise de segurança, testes e empacotamento]
    CI --> R{Requisitos da main atendidos?}
    R -->|Não| F[Merge bloqueado]
    R -->|Sim| M[Merge na main]
    M --> V[Repetir análises e executar a suíte completa]
    V --> D{Tudo passou e o commit ainda é o atual?}
    D -->|Não| H[Manter a versão publicada]
    D -->|Sim| P[Publicar o artefato no GitHub Pages]
```

1. **Antes do merge.** A regra da `main` exige um PR, 11 verificações do GitHub Actions e a resolução das discussões de revisão. Bloqueia exclusão e push forçado. O autor pode integrar após cumprir os requisitos, sem uma segunda aprovação. A regra permite que a base do PR esteja desatualizada.
2. **Após o merge.** O [workflow de CI/CD](../.github/workflows/ci-cd.yml) repete as análises de segurança e roda todos os testes de navegador, divididos entre curso e prática. Se uma etapa exigida falhar, o código já estará na `main`, mas o site continuará na versão anterior.
3. **Na publicação.** Só uma execução da `main` fora de um PR pode enviar o artefato ao Pages. Imediatamente antes do deploy, o workflow compara o commit testado com a ponta da `main`. Se outro commit chegou, ignora a publicação antiga.

## O que bloqueia uma alteração

As quatro primeiras ferramentas rodam em sequência no job **Security Checks**. A primeira falha interrompe esse job. As demais análises têm jobs próprios e podem terminar de forma independente.

| Controle | O que verifica | Quando falha |
|---|---|---|
| Gitleaks | Segredos no histórico Git disponível, com valores ocultos no log | Detecta um possível segredo |
| Trivy FS | Vulnerabilidades e configurações incorretas no projeto, inclusive dependências de desenvolvimento | Severidade alta ou crítica |
| Actionlint | Sintaxe e referências nos workflows | Encontra erro de validação |
| Semgrep | Padrões de risco no código e nos workflows, inclusive integridade de scripts e estilos externos | Qualquer achado, erro de análise ou nenhum arquivo analisado |
| CodeQL | Fluxos de dados em JavaScript/TypeScript, Python e GitHub Actions, com consultas `security-extended` | Qualquer alerta ou ausência de relatório válido |
| Zizmor | Segurança dos workflows, incluindo uso de permissões e entradas não confiáveis | Severidade média ou superior ou falha na leitura dos workflows |
| Dependency Review | Vulnerabilidades introduzidas pelo PR, inclusive em dependências de desenvolvimento | Severidade moderada ou superior. Roda apenas em PRs |

**Como chegamos a 11 verificações?** Security Checks, três análises do CodeQL, Zizmor e Dependency Review somam seis. As outras cinco são detecção de alterações, testes automatizados, validação de exemplos Kubernetes, verificação de links e empacotamento. A [seleção por impacto](adr/ADR-040-selective-tests.md) pode dispensar testes de navegador, manifests ou links no PR. O Kubeconform verifica a estrutura dos exemplos segundo o schema do Kubernetes. Um YAML válido ainda pode conceder permissões excessivas.

## Quem tem acesso a quê

- **CI.** O token do GitHub tem leitura do conteúdo por padrão. O checkout não mantém credenciais no Git e as Actions usadas pelo CI estão fixadas por SHA. Apenas o job de deploy recebe `pages: write` e `id-token: write`.
- **Semgrep.** A etapa valida o `SEMGREP_APP_TOKEN` opcional antes de usá-lo na `main` e em PRs internos de proprietários, membros ou colaboradores. Forks e PRs do Dependabot usam regras públicas e a [regra local de integridade](../.semgrep/integrity.yml). O [script](../scripts/semgrep.py) documenta as exceções do motor Community e bloqueia a introdução das bibliotecas afetadas em análises autenticadas.
- **Dependabot.** As [atualizações semanais](../.github/dependabot.yml) cobrem npm, Docker, Compose e Actions. Um [workflow separado](../.github/workflows/dependabot-merge.yml) com escrita consulta os PRs a cada seis horas ou sob demanda. O [script da main](../scripts/dependabot_merge.py) verifica autoria, assinatura, versão, checks e SHA sem executar código do PR. Só atualizações elegíveis de correção ou versão menor com um único commit podem entrar automaticamente.
- **Arquivos públicos.** O [empacotador](../scripts/package-pages.sh) copia uma lista definida de arquivos e diretórios, rejeita links simbólicos e exige uma declaração de Content Security Policy em cada HTML. Essa checagem confirma a presença da política. Avaliar se as diretivas são suficientemente restritivas exige revisão.

## Exemplo real de leitura do CI

Uma [execução da main](https://github.com/andrentfs/kubernetes-visual/actions/runs/52804249340) encontrou oito alertas após um PR aprovado. No [PR #11](https://github.com/andrentfs/kubernetes-visual/pull/11), passamos a solicitar ao CodeQL consultas completas também nos PRs. Uma das correções fez o simulador de YAML renderizar os nomes e valores dos pods como texto, evitando que o navegador os interpretasse como HTML.

O primeiro commit ficou vermelho no histórico. Confira sempre o SHA mais recente. A [revisão corrigida](https://github.com/andrentfs/kubernetes-visual/actions/runs/52805809937) passou e a [execução da main](https://github.com/andrentfs/kubernetes-visual/actions/runs/52810816250) publicou o site.

## Como investigar uma falha

1. Na aba **Checks** do PR, confira o commit e abra o primeiro passo com falha no job. Anote a regra, o arquivo e a linha. No CodeQL, os relatórios SARIF de falha ficam nos artefatos da execução por sete dias.
2. Verifique o caminho dos dados e o impacto. Corrija a causa e acrescente um teste de regressão quando possível. Se um segredo real foi exposto, revogue ou rotacione a credencial imediatamente. Apagar a linha não invalida a chave.
3. Envie a correção ao PR e confira a nova execução. Se houver risco de exploração, siga a [política de comunicação privada](../SECURITY.md). Não publique credenciais ou detalhes sensíveis em issues.

## Como reutilizar a estrutura

Comece pelo [workflow](../.github/workflows/ci-cd.yml) e pelo [Makefile](../Makefile). Adapte as linguagens, testes, arquivos públicos e destino de publicação. Configure a proteção da branch separadamente no GitHub. Ao renomear jobs, atualize também os checks obrigatórios e a lista do script do Dependabot. Revise com atenção mudanças nos próprios workflows e scripts que recebem segredos ou permissões de escrita.

Os controles cobrem as regras e os arquivos analisados. Ainda é preciso revisar a lógica da aplicação e o comportamento do site em execução. As decisões estão na [ADR-021](adr/ADR-021-semgrep.md), na [ADR-024](adr/ADR-024-pages-security.md) e na [ADR-076](adr/ADR-076-seguranca-ci.md).
