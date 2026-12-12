# ADR-017 — Sessões externas de estudo

**Implementada localmente em 12/12/2026** · [Revisão adaptativa](../adaptive-review.md) · [ADR-008](ADR-008-retrieval-and-spaced-review.md)

## Contexto

O curso estático deve funcionar sem conta ou chave de provedor.

## Decisão

Gerar localmente um prompt PT ou EN com duração, modalidade, temas selecionados e contrato de retorno. Identificar a sessão com aleatoriedade criptográfica. Copiar o prompt ao gerar e exibir a prévia editável desde a primeira linha. Manter ações de cópia e download ao lado da prévia. Oferecer botões separados para ChatGPT e Claude. Só abrir o provedor escolhido após confirmar o compartilhamento e verificar que a sessão ainda está pendente.

Construir o endereço com o parâmetro `q` somente no clique. Usar a versão atual da prévia e abrir uma nova aba com `noopener,noreferrer`. Quando o texto exceder 7.000 caracteres ou o endereço codificado exceder 12.000, copiar o conteúdo integral e abrir uma conversa vazia. São limites locais. Se a cópia falhar, selecionar o texto para cópia manual.

## Consequências

A geração é local. Após a confirmação de envio, a URL pode conter o texto da sessão, ficar no histórico e provocar envio automático pelo site de destino. O preenchimento depende do serviço. A cópia manual e o TXT continuam disponíveis. O texto de avaliações externas não volta ao prompt. A sessão fica pendente no navegador até a importação ou exclusão.
