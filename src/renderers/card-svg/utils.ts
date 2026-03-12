export function createSvgElement(template: string) {
  const wrapper = document.createElementNS("http://www.w3.org/2000/svg", "g")
  wrapper.innerHTML = template.trim()
  const first = wrapper.firstElementChild

  if (!(first instanceof SVGElement)) {
    throw new Error("Template did not produce an SVG element")
  }

  return first
}
