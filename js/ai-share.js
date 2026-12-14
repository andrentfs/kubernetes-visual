// Explicit user confirmation before sharing a preview with a provider.
window.K8SShareAI=function(name,area,copy,t,validate) {
  const base=name==='Claude'?'https://claude.ai/new':'https://chatgpt.com/';
  const text=area.value;
  if (!text.trim()) return;
  const url=new URL(base);
  url.searchParams.set('q',text);
  // Same local limits as palacio-ingles. Never truncate the JSON contract.
  const fits=text.length<=7000 && url.href.length<=12000;
  const warning=fits?t(
    `Enviar a prévia ao ${name}? O texto vai no endereço, pode ficar no histórico do navegador e pode ser enviado automaticamente pelo site.`,
    `Send the preview to ${name}? The URL includes the text, which may remain in browser history and may be submitted automatically by the site.`
  ):t(`O texto é longo demais para o link. Copiar o prompt completo e abrir o ${name} para você colar?`,
    `This prompt is too long for a link. Copy it in full and open ${name} so you can paste it?`);
  if (!confirm(warning)) return;
  validate?.();
  if (!fits) {
    return copy(text,base,name).then(ok=>{ if (ok) window.open(base,'_blank','noopener,noreferrer'); });
  }
  // Open in the original click to preserve browser user activation.
  copy(text,base,name);
  window.open(url.href,'_blank','noopener,noreferrer');
};
