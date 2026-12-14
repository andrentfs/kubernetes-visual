# ADR-034 — Central de alertas e comunicação simulada

**Piloto local · 14/12/2026** · [Plantões SRE](ADR-033-sre-shifts.md)

## Contexto

Um incidente requer comunicar o que já foi confirmado. O aluno pode ajustar o cluster corretamente e mesmo assim anunciar a recuperação antes de verificá-la.

## Decisão

Colocar a entrada do Playground apenas em **07. Extras**, fora da lista de lições. Preservar os links diretos e os atalhos de YAML, rede e investigação do curso. Manter o treino livre e oferecer o desafio no próprio Playground.

O [canal simulado](../../js/sim/shift.js) reúne monitoramento, Produto, Infraestrutura e respostas do aluno. Ao abrir o caso 01, o alerta P1 já está ativo. Produto pede uma atualização aos 15 s. Infraestrutura comunica o orçamento aos 30 s. Quando há um evento novo, a reprodução pausa. O canal mantém as mensagens anteriores. Fora da área visível do aviso, mostrar uma notificação temporária dentro da página. Todas as interações ocorrem dentro do navegador.

O aluno reconhece o alerta, investiga, registra uma hipótese e seleciona o estado que comunicaria. Uma compra testada sob carga sustenta o estado de monitoramento. Só o teste após a normalização sustenta a comunicação final. Uma resposta sem evidência gera feedback imediato e aparece no relatório.

Em **Comunicar equipe**, selecionar Mariana (Produto), Ricardo (Infra) ou a equipe inteira. A situação é estruturada e pode vir acompanhada de uma mensagem opcional de até 240 caracteres. A simulação avalia a situação e o destinatário. O texto livre aparece somente na conversa. O encerramento exige que ambos recebam a confirmação de normalização após a segunda compra, juntos ou separadamente. Uma nova instabilidade invalida essa confirmação.

No desktop, conversa e resposta ficam lado a lado. No celular, o formulário fica abaixo da conversa. O atalho junto ao teste de compra leva ao destinatário. Um segundo atalho retorna ao incidente. As mensagens entram em 180 ms e respeitam a preferência de movimento reduzido.

## Consequências

Não há contas de mensageria, contatos reais ou permissões de notificação. A interação por escolhas permite validar a mensagem sem analisar texto livre. As pessoas são fictícias. Nenhuma mensagem é entregue fora do simulador.

## Aceite

Testar reconhecimento tardio, anúncio prematuro, troca de idioma e retomada pelo relógio. O leitor de tela deve receber o aviso, e a navegação deve funcionar com os menus aberto e recolhido. O contador de aulas permanece inalterado.
