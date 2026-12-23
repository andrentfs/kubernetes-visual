# ADR-024 — Publicação estática após o CI

Decisão de 13/12/2026. Substitui a publicação direta da raiz da main descrita nas ADRs 001, 005 e 021.

## Contexto

A publicação automática por branch podia ocorrer antes dos testes. O curso precisa continuar funcionando no GitHub Pages, sem um container de produção, inclusive com os links existentes para as lições.

## Decisão

- Selecionar GitHub Actions como origem do Pages e restringir o ambiente github-pages à main. O [workflow](../../.github/workflows/ci-cd.yml) valida pull requests e prepara o site. A publicação só ocorre na main, após aprovação da segurança, testes, manifestos, links e empacotamento. Execuções manuais na main repetem as verificações.
- Separar o [artefato estático](../../scripts/package-pages.sh) por lista de arquivos e diretórios públicos. Rejeitar links simbólicos. Só o job de publicação recebe permissões de escrita no Pages e de emissão de token OIDC. Conferir a ponta da main antes do deploy.
- Executar Actionlint junto às verificações locais e no CI. Usar `make hooks` para habilitar neste clone a checagem rápida antes do commit e a completa antes do push. O CI continua obrigatório para publicar mesmo quando os hooks locais estão ausentes.
- Configurar o Dependabot semanal para npm, Docker e GitHub Actions. Aguardar sete dias para versões novas, sem atrasar atualizações de segurança. Revisar as propostas, mantendo alinhadas as versões do Playwright e da imagem de desenvolvimento. Não habilitar merge automático.
- Aplicar a CSP em meta no início da página e das lições geradas. A aplicação permite scripts de mesma origem. As lições estáticas executam só um arquivo do próprio site ([ADR-046](ADR-046-share-images.md)), e as páginas de incidentes, nenhum. Estilos inline permanecem permitidos para os diagramas, componentes e páginas geradas. Imagens locais e data URLs atendem aos ícones. Conexões de scripts, incorporação de frames, objetos, alteração da base e envio de formulários ficam bloqueados.

## Consequências

Uma falha preserva a publicação anterior. Após corrigir o problema, enviar a correção ou repetir o workflow da main se a falha for transitória. O site continua estático. A política em meta não implementa diretivas exclusivas de cabeçalho HTTP, como frame-ancestors. Não usar o mesmo domínio para conteúdo não confiável. A integração externa de estudo continua via navegação autorizada pelo estudante.
