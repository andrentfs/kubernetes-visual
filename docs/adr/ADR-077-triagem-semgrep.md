# ADR-077 — Triagem dos alertas do Semgrep Cloud

**Decisão de 31/12/2026 · Em validação** · [Índice](README.md) · [ADR-021](ADR-021-semgrep.md) · [ADR-076](ADR-076-seguranca-ci.md)

## Pergunta e evidências

Como tratar os alertas da análise gerenciada sem perder a funcionalidade do terminal, a navegação por links ou a cobertura do CI?

André compartilhou capturas do Semgrep Cloud. O filtro mostra 530 ocorrências abertas e a aba geral mostra 532. Usamos o total filtrado como referência histórica. As telas de detalhe citam `1dc9e82`. Na revisão de `main` em `b191c0e`, os dois arquivos JavaScript citados continuam iguais. As capturas não contêm a exportação completa nem demonstram exploração. Um mesmo trecho pode aparecer em vários fluxos.

| Prioridade | Regra | Ocorrências visíveis | Evidência e ação |
|---|---|---:|---|
| 1 | DOM Based Cross-Site Scripting | 2 | [Interface](https://github.com/andrentfs/kubernetes-visual/blob/b191c0e835668bff5312b5c6ef8f10c2cb1a38a2/js/ui.js#L159), linhas 159 e 160. Revisar as duas renderizações de certificações. |
| 1 | `raw-html-concat` | 1 em detalhe | [Etapa da lição](https://github.com/andrentfs/kubernetes-visual/blob/b191c0e835668bff5312b5c6ef8f10c2cb1a38a2/js/ui.js#L273). Separar conteúdo textual da marcação. |
| 2 | `detect-non-literal-regexp` | 6 | [Terminal](https://github.com/andrentfs/kubernetes-visual/blob/b191c0e835668bff5312b5c6ef8f10c2cb1a38a2/js/lab/session.js#L224). As seis linhas apontam para a mesma compilação em `sed`. Comparar as origens antes de agrupar. |
| 3 | `missing-integrity` | 521 | Comparar cada tag reportada com o inventário de recursos e metadados. |

O [CI](../../.github/workflows/ci-cd.yml) executa o [script do Semgrep](../../scripts/semgrep.py) com conjuntos definidos e uma regra local. A análise gerenciada tem configuração própria. A aprovação no CI, por si só, não resolve ocorrências do painel.

## Proposta inicial

### 1. Validar as rotas e renderizar texto como texto

O [roteador](https://github.com/andrentfs/kubernetes-visual/blob/b191c0e835668bff5312b5c6ef8f10c2cb1a38a2/js/ui.js#L244) restringe a certificação a `cka`, `ckad` ou `cks`. A [função parse](../../js/ui.js#L134) procura a lição no catálogo e limita o passo aos índices existentes. O fragmento da URL seleciona conteúdo. A inspeção não demonstrou que ele chega como HTML livre ao navegador.

- Centralizar a renderização inicial e a atualização após carregar as tarefas. Validar a chave da certificação na entrada do renderizador e manter a verificação da tela ativa antes da atualização assíncrona.
- Criar nós DOM para dados variáveis, preencher texto com `textContent` e derivar classes e destinos de links de valores conhecidos. Preservar os escapes existentes durante a migração.
- Verificar em Playwright as três certificações, a troca de tela durante o carregamento, lições e tabelas em PT/EN, rotas inválidas e texto com caracteres especiais. Confirmar que o texto permanece literal e que a navegação válida funciona.

### 2. Limitar o custo das expressões do terminal

O [sed](https://github.com/andrentfs/kubernetes-visual/blob/b191c0e835668bff5312b5c6ef8f10c2cb1a38a2/js/lab/session.js#L221) limita o padrão a 300 caracteres e rejeita algumas repetições aninhadas. Essas verificações não garantem um limite de tempo. O risco observado é de perda de responsividade da aba. Incluir `grep` e `awk` na revisão preventiva, sem atribuir a eles os seis alertas.

Prototipar a execução em Web Worker dedicado, com limites de entrada e saída e um prazo controlado pela página. Ao expirar, encerrar o worker, descartar resultados parciais e devolver o controle ao estudante com mensagem em PT/EN. Só aplicar alterações de arquivo após o comando terminar com sucesso. Um temporizador na mesma thread não consegue interromper uma expressão síncrona em execução.

Antes de adotar o protótipo, definir e registrar os limites medidos no CI. Verificar compatibilidade com a CSP, pipelines, substituições, edição de arquivos e restauração de sessões. Simular o prazo expirado com um worker de teste e confirmar que o próximo comando funciona. Se a integração assíncrona for inviável, avaliar um motor de custo previsível e documentar diferenças de sintaxe.

### 3. Separar metadados de recursos sujeitos a integridade

Na revisão `b191c0e`, a contagem de linhas de `link` com `href` HTTP(S) absoluto nos HTMLs rastreados encontrou 312 `alternate`, 105 `canonical` e 104 `icon`. A soma coincide com os 521 avisos. As [páginas de lição](../../licao/ameacas/index.html#L11) ilustram o padrão. A coincidência de totais é uma hipótese de classificação até comparar arquivo, linha e atributos com a exportação.

Manter a [regra local](../../.semgrep/integrity.yml) e seus [casos de teste](../../.semgrep/integrity.html.txt). Preservar links canônicos, idiomas e ícones. Conferir separadamente scripts, folhas de estilo e relações mistas, como `alternate stylesheet`. Para recursos externos aplicáveis, preferir servir localmente ou fixar a versão e validar o hash SRI e o carregamento no navegador. A existência do atributo sozinha não comprova que o hash corresponde ao arquivo. Corrigir o gerador quando a causa for compartilhada entre páginas.

## Critérios de encerramento

1. Obter o inventário filtrado com revisão, identificador, regra, arquivo, linha e fluxo. Conciliar as contagens por versão, mantendo os identificadores mesmo quando a causa é comum.
2. Registrar por grupo a decisão, a evidência e o responsável. Distinguir correção, duplicata vinculada, falso positivo demonstrado e pendência. Evitar exclusões globais, mudanças cosméticas para silenciar regras e encerramento em massa por contagem.
3. Validar as alterações pelo GitHub Actions, registrar SHA e link da execução e comparar com nova análise gerenciada da mesma revisão. Se ela estiver indisponível, manter a confirmação no painel pendente. Seguir a [política de segurança](../../SECURITY.md) para detalhes sensíveis.

## Implementação de 31/12/2026

André autorizou a implementação. Esta decisão complementa a ADR-021 e a ADR-076. Os números de linha da triagem acima referem-se à revisão anterior. As mudanças na branch ainda dependem de validação no CI e de conferência no painel.

- **Interface.** A certificação usa uma única função de desenho com lista explícita de chaves e verificação da tela ativa. Títulos, competências, tabelas, comandos e demais dados dos passos entram como nós ou texto. Os ícones SVG são constantes locais. Os [testes de navegação](../../tests/e2e/views.spec.mjs) cobrem conteúdo literal em PT/EN e a resposta atrasada do índice.
- **Terminal.** Adotamos a alternativa de motor de custo previsível. A sessão, a avaliação e a restauração do histórico consomem o resultado imediato de cada comando. Um worker exigiria alterar esse contrato, inclusive para comandos encadeados. O [RE2JS](https://github.com/le0pard/re2js) é carregado sob demanda com o laboratório e substitui a compilação dinâmica nativa de padrões em `sed`, `grep` e `awk`. O padrão não aceita retroreferências nem lookahead. Capturas em substituições do sed continuam disponíveis. O motor continua na thread principal e não oferece um prazo de cancelamento.
- **Limites iniciais.** Até 300 caracteres no padrão compilado e 1.024 instruções por programa. A entrada dos filtros tem limite de 262.144 unidades UTF-16 incluindo separadores e 10.000 linhas. O sed também limita a saída, a expansão e a quantidade de comandos e calcula os resultados de todos os arquivos antes de gravar. São limites de projeto, sem medição de latência até aqui. Os [testes do laboratório](../../tests/unit/lab-host.test.mjs) cobrem a sessão após erros, arquivos, capturas e pipes.
- **Integridade.** A leitura dos 521 links absolutos encontrou somente URLs sob a base do próprio projeto. O [teste de páginas](../../tests/e2e/csp.spec.mjs) usa o parser HTML do navegador para conferir a raiz e as páginas geradas, distingue as relações exatas e rejeita recursos fora da base. Mantivemos as URLs de SEO e a regra local. A contagem não autoriza encerrar IDs em massa. O painel pode continuar exibindo a regra genérica até concluir a triagem.

### Origem do motor

A distribuição UMD de `re2js@2.13.1` e a [licença MIT](../../assets/vendor/re2js/LICENSE) vieram do pacote npm. A integridade SHA-512 do pacote foi conferida com o registro. O [arquivo publicado](../../assets/vendor/re2js/index.umd.js) tem SHA-256 `95ca7cf4b9e25fe17dcc27d124cca7c9290b0fb2f7907a27423ebd7f3ca5f5e1`. Atualizações dessa cópia são manuais. Conferir distribuição, licença, integridade e testes a cada troca.

## Conciliação da exportação de 31/12/2026

O CSV fornecido por André contém 530 IDs distintos com estado `Open`, todos na `main` em `1dc9e82`. As 530 linhas têm severidade média. A confiança varia entre baixa (527), média (1) e alta (2). Os dois registros adicionais do contador geral ficam fora do filtro exportado.

A conferência usou arquivo e linha da URL de cada registro para ler o código da revisão analisada e comparar com `014b7a4` do [PR 13](https://github.com/andrentfs/kubernetes-visual/pull/13). Os IDs e links da organização permanecem fora do repositório.

| Grupo | IDs | Resultado da conferência |
|---|---:|---|
| Canonical | 105 | Uma URL canônica por página. |
| Alternate | 312 | 104 de cada idioma e 104 de `x-default`. |
| Icon | 104 | Referências ao favicon SVG local. |
| DOM XSS | 2 | Renderizações inicial e tardia de certificações substituídas. |
| Raw HTML | 1 | Montagem do passo substituída por nós DOM. |
| RegExp | 6 | Seis IDs no mesmo ponto de compilação de sed. O CSV não discrimina os fluxos. |

Os 521 registros de integridade correspondem a 521 linhas distintas em 105 arquivos. Todos usam a base do projeto e relações exatas, sem scripts, folhas de estilo ou relações mistas. Classificamos esses registros como falsos positivos para SRI. Os nove registros JavaScript aguardam a confirmação da análise gerenciada após a alteração. A conferência do CSV não muda o estado no painel nem autoriza ignorar novas ocorrências da regra.
