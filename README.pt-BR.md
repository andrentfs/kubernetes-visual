# Kubernetes Visual

[![CI/CD da main](https://github.com/andrentfs/kubernetes-visual/actions/workflows/ci-cd.yml/badge.svg?branch=main)](https://github.com/andrentfs/kubernetes-visual/actions/workflows/ci-cd.yml)
[![Semgrep CI · duração e timeouts da versão publicada](https://andrentfs.github.io/kubernetes-visual/badges/semgrep.svg)](docs/devsecops.pt-BR.md)
[![Playwright · testes aprovados na versão publicada](https://andrentfs.github.io/kubernetes-visual/badges/playwright.svg)](https://github.com/andrentfs/kubernetes-visual/actions/workflows/ci-cd.yml)

🇧🇷 Português · [🇺🇸 English](README.md)

Aprenda Kubernetes no navegador, sem configurar um cluster. Avance pelos diagramas, execute comandos no terminal simulado e veja como o estado dos recursos muda a cada passo. O curso é gratuito e está disponível em português e inglês.

**[Começar o curso](https://andrentfs.github.io/kubernetes-visual/?lang=pt)** · [Praticar com incidentes](https://andrentfs.github.io/kubernetes-visual/?lang=pt#praticar) · [Revisar pontos fracos](https://andrentfs.github.io/kubernetes-visual/?lang=pt#revisao)

**DevSecOps** · [Português (Brasil)](docs/devsecops.pt-BR.md) · [English](docs/devsecops.md)

![Lição “Quando um node cai” servida pelo container de preview](docs/img/preview-docker.png)

## Conteúdo

- **35 lições e 403 passos** em cada idioma. Os seis módulos principais têm 30 lições e 337 passos. O progresso considera essas 30 lições. A [versão de referência do Kubernetes](data/meta.js) é a v1.37.
- **Cinco lições extras** com 66 passos sobre Istio, Cilium, GitOps, entrega progressiva e DevSecOps. Consulte as [fontes dos extras](docs/extras-references.md).
- **[Seguir pacote](docs/packet-path.md)** do cliente ao pod e de volta. Veja os endereços e portas, compare iptables com eBPF e teste decisões de NetworkPolicy.
- **[Comparar interrupções](docs/disruptions.md)** na lição “Quando um node cai”. Selecione dois cenários, ajuste o PodDisruptionBudget de cada um e acompanhe a identidade dos pods e a disponibilidade no mesmo relógio.
- **[Meu desempenho](docs/adaptive-review.md#meu-desempenho)** reúne resultados locais e avaliações de IA por assunto, módulo e competência. Filtre os últimos 7, 30 ou 90 dias e prepare um treino de reforço.
- **[Revisão adaptativa](docs/adaptive-review.md)** com prioridades por dificuldade, histórico e backup local. Gere uma sessão para ChatGPT ou Claude e importe a avaliação em JSON com prévia.
- **[Consistência e prontidão](docs/adaptive-review.md#consistência-de-estudos)** com calendário anual, metas e competências por domínio de certificação.
- **Treino diário** de 15 a 60 minutos com caderno de erros, notas pessoais, nível automático e memória opcional para o tutor.
- **Prática** com terminal simulado nas 35 lições interativas, perguntas interativas, revisão de módulo e revisão espaçada.
- **Simulados KCNA e KCSA** com 200 questões por prova. Cada tentativa tem 60 questões sorteadas e dura até 90 minutos. Os erros entram na revisão.

**Laboratório de incidentes.** Abra **Praticar** no menu e escolha entre 16 casos. Digite `help` para consultar os comandos do caso. Tab completa comandos de `kubectl` e `k` no laboratório e nas aulas. Veja o [catálogo](docs/IMPLEMENTATION_PLAN.md#catálogo-de-incidentes).

## Desenvolvimento (Docker)

O desenvolvimento é orientado a Docker ([ADR-001](docs/adr/ADR-001-docker-first.md)): só é preciso ter Docker e `make`.

```bash
make up        # site em http://localhost:8082 — lê os arquivos da pasta: edite e recarregue
make test-plan     # mostra o impacto sem executar E2E
make test-changed  # E2E das alterações locais
make test-terminal # terminal, comandos, incidentes e layout
make test-full     # suíte completa
make test      # testes unitários + paridade PT/EN + E2E (Playwright/Chromium)
make hooks          # ativa pre-commit e pre-push neste clone
make security-fast  # após git add, antes do commit
make security       # antes do push
make shell     # terminal dentro do container de desenvolvimento
make preview   # imagem fechada, igual ao que vai publicado, em http://localhost:8081
make down      # para tudo
```

**No Windows** (sem `make`), use os comandos do Docker Compose diretamente:

```powershell
docker compose up site                                    # http://localhost:8082
docker compose --profile dev run --rm dev npm test        # testes
docker compose --profile preview up --build preview       # http://localhost:8081
```

Também dá para rodar só uma parte: `make test-unit`, `make test-i18n`, `make test-e2e`. `make pages` regera as páginas estáticas por lição e o sitemap. `make og` refaz as imagens de compartilhamento que mudaram. `make manifests` valida os YAMLs das lições com o kubeconform (também roda no CI).
O container usa as dependências da imagem atual. A [ADR-040](docs/adr/ADR-040-selective-tests.md) explica a seleção local e nos PRs. Com os hooks ativos, o push executa segurança e os E2E impactados. Também há `make test-layout`, `make test-scaling`, `make test-sre`, `make test-review`, `make test-simulations`, `make test-quiz` e `make test-lessons`.

| Container | Imagem | Uso |
|---|---|---|
| `site` | nginx do [Compose](docker-compose.yml) | Serve a pasta sem cache (desenvolvimento) |
| `dev` | [Imagem do Playwright](docker/Dockerfile.dev) na versão de `@playwright/test` | Testes e ferramentas |
| `preview` | `Dockerfile` (nginx + arquivos do site) | Conferir antes de publicar |

## Segurança e testes

A proteção da `main` exige 11 verificações antes do merge. O GitHub Actions executa a suíte completa de navegador na `main` e confirma que o commit testado ainda é o mais recente antes de publicar no Pages. O guia de DevSecOps explica os controles, seus limites e uma falha real do CodeQL.

[Português (Brasil)](docs/devsecops.pt-BR.md) · [English](docs/devsecops.md)

Com o Docker em execução, rode **`make security-fast`** depois de `git add`. O Gitleaks verifica as mudanças preparadas para commit. O Trivy verifica a árvore de trabalho, incluindo alterações ainda fora do índice. O Actionlint verifica os workflows. O volume local `k8s-visual-trivy` reaproveita a base entre execuções.

Depois do commit, rode **`make security`** antes de `git push`. O [CI](.github/workflows/ci-cd.yml) segue a mesma ordem e interrompe a sequência na primeira falha. O Gitleaks examina o histórico disponível e oculta os valores encontrados. O Trivy FS bloqueia vulnerabilidades e configurações incorretas de severidade HIGH ou CRITICAL, incluindo dependências de desenvolvimento. O Semgrep usa `p/default`, `p/github-actions` e as regras locais. Qualquer achado do Semgrep ou erro de execução reprova a etapa.

Só a etapa do Semgrep recebe o segredo opcional `SEMGREP_APP_TOKEN` na `main` e em PRs internos de proprietários, membros ou colaboradores. Ela valida o token antes da análise. PRs de forks, do Dependabot e execuções sem token usam as regras públicas e a regra local.

A análise autenticada exclui três regras exclusivas do motor Pro para CryptoJS, Express e Koa. A verificação falha se o arquivo de dependências incluir qualquer uma dessas bibliotecas, inclusive de forma transitiva.

A [regra de integridade](.semgrep/integrity.yml) verifica scripts e folhas de estilo externos. Os [testes da regra](.semgrep/integrity.html.txt) distinguem esses recursos de links de idioma, URLs canônicas e ícones. A [ADR-021](docs/adr/ADR-021-semgrep.md) explica a decisão. A [ADR-024](docs/adr/ADR-024-pages-security.md) descreve a publicação condicionada ao CI.

| Suíte | Onde | O que verifica |
|---|---|---|
| Gitleaks | `make gitleaks` | Histórico Git |
| Trivy FS | `make trivy-fs` | Dependências e configuração |
| Actionlint | `make actionlint` | Workflows do GitHub Actions |
| Semgrep | `make semgrep` | Código, workflows e referências a recursos externos |
| Unitários | `tests/unit/` (`node:test`) | Motor do terminal simulado; motor de simulação e modelo de falha de node; dados de certificação; SEO; cenas × textos; páginas por lição atualizadas; checagem rápida dos YAMLs |
| Manifestos (CI) | `tests/tools/extract-manifests.mjs` + kubeconform | Os 28 YAMLs de exemplo contra o schema da versão de referência ([ADR-006](docs/adr/ADR-006-kubeconform.md)) |
| Links (CI) | lychee | Links dos documentos `.md` |
| Paridade PT/EN | `tests/tools/i18n-parity.mjs` | Mesmas chaves, lições, passos, campos e legendas nos dois idiomas |
| E2E | `tests/e2e/` (Playwright) | Todos os passos nos dois idiomas sem erro e sem seta atravessando bloco; terminal; abas CKA/CKAD/CKS; idioma; teclado; layout desktop e celular |

## Estrutura

| Caminho | Conteúdo |
|---|---|
| `index.html` | Estrutura da página e ordem de carregamento dos scripts |
| `css/app.css` | Estilos |
| `data/scenes.js` | Cenas de cada lição (iguais nos dois idiomas) |
| `data/certs.js` | Domínios e competências CKA/CKAD/CKS |
| `i18n/pt.js`, `i18n/en.js` | Textos (só o idioma em uso é baixado) |
| `i18n/labels.js` | Rótulos dos diagramas, nos dois idiomas ([ADR-003](docs/adr/ADR-003-lazy-language.md)) |
| `licao/`, `en/lesson/` | Páginas estáticas por lição, geradas por `scripts/gen-lesson-pages.mjs` ([ADR-005](docs/adr/ADR-005-lesson-pages.md)) |
| `incidente/`, `en/incident/` | Páginas estáticas por incidente, do mesmo gerador ([ADR-041](docs/adr/ADR-041-arrival-and-practice.md)) |
| `js/start.js`, `data/first.js` | Primeira pintura da lição 1 antes de o curso carregar. O `first.js` é gerado |
| `js/practice.js` | Página Praticar e busca dos laboratórios, carregadas sob demanda |
| `js/geometry.js` · `content.js` · `renderer.js` · `ui.js` | Motor isométrico e interface ([ADR-002](docs/adr/ADR-002-file-structure.md)) |
| `js/recall/`, `data/recall/` | Perguntas das lições, revisão de módulo e revisão espaçada |
| `js/quiz/`, `data/quiz/` | Simulados KCNA e KCSA, carregados sob demanda |
| `js/sim/` | Simuladores, carregados sob demanda: `engine.js` (relógio, [ADR-004](docs/adr/ADR-004-simulation-engine.md)), `disruptions.js` + `compare.js`, `packet.js` + `packet-ui.js`, `nodefail.js` (modelo), `ui.js` (tela) |
| `js/term/` | Terminal `kubectl` simulado: `lessons.js` (dados por lição), `files.js` (YAMLs), `jsonpath.js` e `objects.js` (consultas do kubectl), `engine.js` (interpretador) |

O site também abre direto do disco (`index.html`), sem servidor.

## Publicação

O GitHub Pages recebe o artefato estático da `main` após aprovação do CI. O site é estático e não tem etapa de build. `package.json`, `tests/`, `docker/` e `Makefile` são só para desenvolvimento.

## Documentação

- [Arquitetura](docs/ARCHITECTURE.md) · [ADRs](docs/adr/) · [Plano de implementação](docs/IMPLEMENTATION_PLAN.md) · [Roadmap](ROADMAP.md) · [Changelog](CHANGELOG.md)
- [Como criar uma lição](docs/guides/NEW_LESSON.md) · [Como fazer diagramas e animações](docs/guides/ANIMATIONS.md)
- [Como contribuir](CONTRIBUTING.md) · [Código de conduta](CODE_OF_CONDUCT.md) · [Segurança](SECURITY.md)
- [Medições do Lighthouse](docs/lighthouse/README.md)

## Licença

Código sob [MIT](LICENSE). Conteúdo didático (textos, cenas, exemplos e imagens) sob [CC BY 4.0](LICENSE-CONTENT.md).
Kubernetes® é marca registrada da The Linux Foundation; este projeto é independente e não tem vínculo com a CNCF nem com a Linux Foundation.
