# Atalhos para o fluxo com Docker. Só é preciso ter Docker instalado.
COMPOSE ?= docker compose
DEV = $(COMPOSE) --profile dev run --rm dev

.PHONY: up down build test test-unit test-i18n test-e2e actionlint hooks security security-fast gitleaks gitleaks-staged trivy-fs semgrep pages og manifests shell serve preview lighthouse clean

up:          ## Site em http://localhost:8082 (arquivos da pasta, sem cache)
	$(COMPOSE) up site

down:        ## Para tudo
	$(COMPOSE) --profile dev --profile preview down

build:       ## Constrói a imagem de desenvolvimento
	$(COMPOSE) --profile dev build dev

test: build  ## Todos os testes: unitários, paridade PT/EN e E2E
	$(DEV) npm test

.PHONY: test-full test-changed test-plan test-layout test-terminal test-scaling test-sre test-review test-simulations test-quiz test-lessons
test-full: test

test-changed test-plan: build
	bash -o pipefail -c 'bash scripts/changed-files.sh | $(COMPOSE) --profile dev run --rm -T dev node scripts/test-impact.mjs $(patsubst test-%,%,$@)'

test-layout test-terminal test-scaling test-sre test-review test-simulations test-quiz test-lessons: build
	$(DEV) node scripts/test-impact.mjs group $(patsubst test-%,%,$@)

test-unit: build
	$(DEV) npm run test:unit

test-i18n: build
	$(DEV) npm run test:i18n

test-e2e: build
	$(DEV) npm run test:e2e

GITLEAKS_IMAGE := ghcr.io/gitleaks/gitleaks:v8.30.1@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f
TRIVY_IMAGE := aquasec/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36
GITLEAKS := docker run --rm --network none -v "$(CURDIR):/src:ro" -w /src \
  -e GIT_CONFIG_COUNT=1 -e GIT_CONFIG_KEY_0=safe.directory -e GIT_CONFIG_VALUE_0=/src $(GITLEAKS_IMAGE)

ACTIONLINT_IMAGE := rhysd/actionlint:1.7.12@sha256:b1934ee5f1c509618f2508e6eb47ee0d3520686341fec936f3b79331f9315667

actionlint: ## Valida workflows sem acesso à rede
	docker run --rm --network none -v "$(CURDIR):/repo:ro" -w /repo $(ACTIONLINT_IMAGE) $(wildcard .github/workflows/*.yml .github/workflows/*.yaml)

hooks: ## Instala os hooks apenas neste clone
	@current=$$(git config --get core.hooksPath || true); \
	  if [ -n "$$current" ] && [ "$$current" != ".githooks" ]; then echo "core.hooksPath: $$current"; exit 1; fi
	git config --local core.hooksPath .githooks

gitleaks: ## Histórico completo disponível no clone
	$(GITLEAKS) git --redact=100 --log-opts="--all HEAD" .

gitleaks-staged: ## Apenas o que já está no índice
	$(GITLEAKS) git --pre-commit --staged --redact=100 .

trivy-fs: ## Dependências e configuração do projeto
	docker run --rm -v "$(CURDIR):/src:ro" -w /src -v k8s-visual-trivy:/cache \
	  $(TRIVY_IMAGE) fs --cache-dir /cache --scanners vuln,misconfig --include-dev-deps \
	  --severity HIGH,CRITICAL --exit-code 1 --no-progress \
	  --skip-dirs .git --skip-dirs node_modules --skip-dirs test-results --skip-dirs playwright-report .

security-fast: ## Checagem rápida após git add
	$(MAKE) gitleaks-staged
	$(MAKE) trivy-fs
	$(MAKE) actionlint

security: ## Mesma sequência do CI antes do push
	$(MAKE) gitleaks
	$(MAKE) trivy-fs
	$(MAKE) actionlint
	$(MAKE) semgrep

semgrep: ## Análise estática local e no GitHub Actions
	docker run --rm --env SEMGREP_APP_TOKEN -v "$(CURDIR):/src:ro" -w /src \
	  semgrep/semgrep:1.189.0@sha256:2408c330d17e5454690bb878ecbe48161ca20dca131c763128f0dc4b01e27d40 \
	  python3 scripts/semgrep.py

pages: build ## Gera as páginas estáticas por lição e o sitemap (ADR-005)
	$(DEV) node scripts/gen-lesson-pages.mjs

og: build ## Refaz as imagens de compartilhamento que mudaram (ADR-046)
	$(DEV) node scripts/gen-og-images.mjs

manifests: build ## Valida os YAMLs das lições com kubeconform (ADR-006)
	$(DEV) node tests/tools/extract-manifests.mjs build/manifests
	docker run --rm -v "$(CURDIR)/build/manifests:/m:ro" --entrypoint /kubeconform ghcr.io/yannh/kubeconform:v0.8.0 \
	  -strict -summary -kubernetes-version $$($(DEV) node tests/tools/extract-manifests.mjs --k8s-version | tail -1) \
	  -schema-location default \
	  -schema-location 'https://raw.githubusercontent.com/datreeio/CRDs-catalog/main/{{.Group}}/{{.ResourceKind}}_{{.ResourceAPIVersion}}.json' /m

shell: build ## Terminal dentro do container de desenvolvimento
	$(DEV) bash

serve: build ## Site servido pelo container de desenvolvimento em http://localhost:4173
	$(COMPOSE) --profile dev run --rm --service-ports dev npm run serve

preview:     ## Imagem fechada, igual à publicada, em http://localhost:8081
	$(COMPOSE) --profile preview up --build preview

lighthouse: build ## Mede o site (mobile e desktop) com Lighthouse; saída em docs/lighthouse/ (NAME=after)
	$(COMPOSE) up -d site
	$(DEV) bash -c 'export CHROME_PATH=$$(ls -d /ms-playwright/chromium-*/chrome-linux*/chrome | head -1); for f in mobile desktop; do P=""; [ $$f = desktop ] && P="--preset=desktop"; npx -y lighthouse@13.6.0 http://site/ $$P --quiet --chrome-flags="--headless=new --no-sandbox" --output=json --output=html --output-path=docs/lighthouse/$(or $(NAME),latest)-$$f; done'

clean:       ## Remove resultados de testes e encerra os containers
	rm -rf test-results
	$(COMPOSE) --profile dev down -v
