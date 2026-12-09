export default function recolherConteudo(conteudo: HTMLElement) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null

  return conteudo.animate(
    { height: [`${conteudo.offsetHeight}px`, '0px'] },
    { duration: 220, easing: 'ease-out', fill: 'forwards' },
  )
}
