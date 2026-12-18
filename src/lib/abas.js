// Abas (role="tablist") pelo teclado: setas, Home e End trocam de aba e levam o foco junto.
// Uso: <div role="tablist" onKeyDown={teclasDeAbas}> com botões role="tab" e tabIndex={ativa ? 0 : -1}.
export function teclasDeAbas(e) {
  const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!passo && e.key !== 'Home' && e.key !== 'End') return;
  const abas = [...e.currentTarget.querySelectorAll('[role="tab"]:not([disabled])')];
  const atual = abas.indexOf(document.activeElement);
  if (atual < 0 || !abas.length) return;
  e.preventDefault();
  const proxima = e.key === 'Home' ? 0 : e.key === 'End' ? abas.length - 1 : (atual + passo + abas.length) % abas.length;
  abas[proxima].focus();
  abas[proxima].click();
}
