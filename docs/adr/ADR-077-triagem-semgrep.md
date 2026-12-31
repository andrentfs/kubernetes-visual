# ADR-077 — Triagem dos alertas do Semgrep Cloud

**Proposta de 31/12/2026** · [Índice](README.md) · [ADR-021](ADR-021-semgrep.md) · [ADR-076](ADR-076-seguranca-ci.md)

## Pergunta e evidências

Como tratar os alertas da análise gerenciada sem perder a funcionalidade do terminal, a navegação por links ou a cobertura do CI?

André compartilhou capturas do Semgrep Cloud. O filtro mostra 530 ocorrências abertas e a aba geral mostra 532. Usamos o total filtrado como referência histórica. As telas de detalhe citam `1dc9e82`. Na revisão de `main` em `b191c0e`, os dois arquivos JavaScript citados continuam iguais. As capturas não contêm a exportação completa nem demonstram exploração. Um mesmo trecho pode aparecer em vários fluxos.

| Prioridade | Regra | Ocorrências visíveis | Evidência e ação |
|---|---|---:|---|
| 1 | DOM Based Cross-Site Scripting | 2 | [Interface](../../js/ui.js#L159), linhas 159 e 160. Revisar as duas renderizações de certificações. |
| 1 | `raw-html-concat` | 1 em detalhe | [Etapa da lição](../../js/ui.js#L273). Separar conteúdo textual da marcação. |
| 2 | `detect-non-literal-regexp` | 6 | [Terminal](../../js/lab/session.js#L224). As seis linhas apontam para a mesma compilação em `sed`. Comparar as origens antes de agrupar. |
| 3 | `missing-integrity` | 521 | Comparar cada tag reportada com o inventário de recursos e metadados. |

O [CI](../../.github/workflows/ci-cd.yml) executa o [script do Semgrep](../../scripts/semgrep.py) com conjuntos definidos e uma regra local. A análise gerenciada tem configuração própria. A aprovação no CI, por si só, não resolve ocorrências do painel.

## Decisão proposta

### 1. Validar as rotas e renderizar texto como texto

O [roteador](../../js/ui.js#L244) restringe a certificação a `cka`, `ckad` ou `cks`. A [função parse](../../js/ui.js#L134) procura a lição no catálogo e limita o passo aos índices existentes. O fragmento da URL seleciona conteúdo. A inspeção não demonstrou que ele chega como HTML livre ao navegador.

- Centralizar a renderização inicial e a atualização após carregar as tarefas. Validar a chave da certificação na entrada do renderizador e manter a verificação da tela ativa antes da atualização assíncrona.
- Criar nós DOM para dados variáveis, preencher texto com `textContent` e derivar classes e destinos de links de valores conhecidos. Preservar os escapes existentes durante a migração.
- Verificar em Playwright as três certificações, a troca de tela durante o carregamento, lições e tabelas em PT/EN, rotas inválidas e texto com caracteres especiais. Confirmar que o texto permanece literal e que a navegação válida funciona.

### 2. Limitar o custo das expressões do terminal

O [sed](../../js/lab/session.js#L221) limita o padrão a 300 caracteres e rejeita algumas repetições aninhadas. Essas verificações não garantem um limite de tempo. O risco observado é de perda de responsividade da aba. Incluir `grep` e `awk` na revisão preventiva, sem atribuir a eles os seis alertas.

Prototipar a execução em Web Worker dedicado, com limites de entrada e saída e um prazo controlado pela página. Ao expirar, encerrar o worker, descartar resultados parciais e devolver o controle ao estudante com mensagem em PT/EN. Só aplicar alterações de arquivo após o comando terminar com sucesso. Um temporizador na mesma thread não consegue interromper uma expressão síncrona em execução.

Antes de adotar o protótipo, definir e registrar os limites medidos no CI. Verificar compatibilidade com a CSP, pipelines, substituições, edição de arquivos e restauração de sessões. Simular o prazo expirado com um worker de teste e confirmar que o próximo comando funciona. Se a integração assíncrona for inviável, avaliar um motor de custo previsível e documentar diferenças de sintaxe.

### 3. Separar metadados de recursos sujeitos a integridade

Na revisão `b191c0e`, a contagem de linhas de `link` com `href` HTTP(S) absoluto nos HTMLs rastreados encontrou 312 `alternate`, 105 `canonical` e 104 `icon`. A soma coincide com os 521 avisos. As [páginas de lição](../../licao/ameacas/index.html#L11) ilustram o padrão. A coincidência de totais é uma hipótese de classificação até comparar arquivo, linha e atributos com a exportação.

Manter a [regra local](../../.semgrep/integrity.yml) e seus [casos de teste](../../.semgrep/integrity.html.txt). Preservar links canônicos, idiomas e ícones. Conferir separadamente scripts, folhas de estilo e relações mistas, como `alternate stylesheet`. Para recursos externos aplicáveis, preferir servir localmente ou fixar a versão e validar o hash SRI e o carregamento no navegador. A existência do atributo sozinha não comprova que o hash corresponde ao arquivo. Corrigir o gerador quando a causa for compartilhada entre páginas.

## Critérios de encerramento

1. Obter o inventário filtrado com revisão, identificador, regra, arquivo, linha e fluxo. Conciliar as contagens por versão, mantendo os identificadores mesmo quando a causa é comum.
2. Registrar por grupo a decisão, a evidência e o responsável. Distinguir correção, duplicata vinculada, falso positivo demonstrado e pendência. Evitar exclusões globais, mudanças cosméticas para silenciar regras e encerramento em massa por contagem.
3. Validar as alterações pelo GitHub Actions, registrar SHA e link da execução e comparar com nova análise gerenciada da mesma revisão. Se ela estiver indisponível, manter a confirmação no painel pendente. Seguir a [política de segurança](../../SECURITY.md) para detalhes sensíveis.

Esta proposta complementa a ADR-021 e a ADR-076. As mudanças na aplicação, os testes de regressão e a triagem no painel permanecem pendentes.
