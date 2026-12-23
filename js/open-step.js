/* Páginas de texto das lições (ADR-046): licao/rollout/#5 abre a lição interativa no passo 5.
   Sem número depois do #, a página continua como está, que é a versão que os buscadores leem. */
(function () {
  'use strict';
  var step = /^#(\d{1,2})$/.exec(location.hash);
  var page = /\/(licao|en\/lesson)\/([a-z]+)\/(?:index\.html)?$/.exec(location.pathname);
  if (!step || !page) return;
  var en = page[1] !== 'licao';
  location.replace((en ? '../../../' : '../../') + '?lang=' + (en ? 'en' : 'pt') + '#' + page[2] + '-' + step[1]);
})();
