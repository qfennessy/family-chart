import * as d3 from "d3"
import { CardBodyOutline, CardBodyAddNewRel, CardBody } from "./templates"
import cardElements, { appendElement } from "./elements"
import setupCardSvgDefs from "./defs"
import { plusIcon } from "../icons"
import { TreeDatum } from "../../types/treeData"
import { CardDim } from "./templates"
import { Store } from "../../types/store"

// todo: remove store from props
interface CardSvgProps {
  store: Store
  svg: SVGElement
  card_dim: CardDim
  card_display: (data: TreeDatum['data']) => string
  onCardClick: (e: MouseEvent, d: TreeDatum) => void
  img?: boolean
  mini_tree?: boolean
  link_break?: boolean
  large_tree_mode?: boolean
  large_tree_threshold?: number
  onMiniTreeClick?: (e: MouseEvent, d: TreeDatum) => void
  onLineBreakClick?: (e: MouseEvent, d: TreeDatum) => void
  onCardUpdate?: (d: TreeDatum) => void
}

export default function CardSvg(props: CardSvgProps) {
  props = setupProps(props)
  const card_dim = props.card_dim
  setupCardSvgDefs(props.svg, props.card_dim)

  return function (this: HTMLElement, d: TreeDatum) {
    const gender_class = getGenderClass(d)

    if (d.data._new_rel_data) {
      renderNewRelCard(this, d, gender_class)
    } else {
      renderPersonCard(this, d, gender_class)
    }

    if (props.onCardUpdate) props.onCardUpdate.call(this, d)
  }

  function setupProps(props: CardSvgProps) {
    const default_props = {
      img: true,
      mini_tree: true,
      link_break: false,
      large_tree_mode: false,
      large_tree_threshold: 30,
      card_dim: {w:220,h:70,text_x:75,text_y:15,img_w:60,img_h:60,img_x:5,img_y:5}
    }
    const card_dim = Object.assign({}, default_props.card_dim, props?.card_dim || {})
    return Object.assign({}, default_props, props || {}, {card_dim}) as CardSvgProps
  }

  function renderNewRelCard(container: HTMLElement, d: TreeDatum, gender_class: string) {
    const card = resetCard(container, d, gender_class)
    const inner = ensureCardInner(card)

    syncOutline(card, d)
    inner.innerHTML = CardBodyAddNewRel({d, card_dim, label: d.data._new_rel_data.label}).template
    d3.select(inner)
      .append('g')
      .attr('class', 'card-edit-icon')
      .attr('fill', 'currentColor')
      .attr('transform', `translate(-1,2)scale(${card_dim.img_h/22})`)
      .html(plusIcon())
  }

  function renderPersonCard(container: HTMLElement, d: TreeDatum, gender_class: string) {
    cleanupContainer(container)
    const card = ensureCard(container, d, gender_class)
    const inner = ensureCardInner(card)
    const is_large_tree = shouldUseLargeTreeMode(container)

    cleanupCard(card)
    syncOutline(card, d)
    inner.innerHTML = CardBody({d, card_dim, card_display: props.card_display}).template
    syncCardImage(card, d, !is_large_tree && !!props.img)
    syncMiniTree(card, d, !is_large_tree && !!props.mini_tree)
  }

  function shouldUseLargeTreeMode(container: HTMLElement) {
    if (!props.large_tree_mode) return false
    const cards_view = container.parentElement
    if (!cards_view) return false
    return cards_view.childElementCount >= (props.large_tree_threshold || 0)
  }

  function resetCard(container: HTMLElement, d: TreeDatum, gender_class: string) {
    container.innerHTML = ''
    return ensureCard(container, d, gender_class)
  }

  function ensureCard(container: HTMLElement, d: TreeDatum, gender_class: string) {
    let card = container.querySelector('.card') as SVGGElement | null
    if (!card) {
      card = d3.create('svg:g')
        .attr('class', `card ${gender_class}`)
        .attr('transform', `translate(${[-card_dim.w / 2, -card_dim.h / 2]})`)
        .node() as SVGGElement
      card.appendChild(d3.create('svg:g').attr('class', 'card-inner').attr('clip-path', 'url(#card_clip)').node()!)
      container.appendChild(card)
    }

    card.setAttribute('class', `card ${gender_class}`)
    card.setAttribute('transform', `translate(${[-card_dim.w / 2, -card_dim.h / 2]})`)
    d3.select(card).on("click.f3", function (e) {
      e.stopPropagation()
      props.onCardClick.call(this, e, d)
    })

    return card
  }

  function ensureCardInner(card: SVGGElement) {
    let inner = card.querySelector('.card-inner') as SVGGElement | null
    if (!inner) {
      inner = d3.create('svg:g').attr('class', 'card-inner').attr('clip-path', 'url(#card_clip)').node() as SVGGElement
      card.appendChild(inner)
    }
    inner.setAttribute('clip-path', 'url(#card_clip)')
    inner.dataset.f3Reusable = 'true'
    return inner
  }

  function cleanupCard(card: SVGGElement) {
    // Reused subtrees opt into persistence with data-f3-reusable so future
    // extensions only need to mark themselves instead of editing a whitelist.
    Array.from(card.children).forEach(el => {
      if (!(el instanceof SVGElement)) return
      if (el.dataset.f3Reusable === 'true') return
      el.remove()
    })
  }

  function cleanupContainer(container: HTMLElement) {
    // Preserve the reused card shell while restoring the old behavior for any
    // direct children appended by onCardUpdate callbacks.
    Array.from(container.children).forEach(child => {
      if (!(child instanceof SVGElement)) return
      if (child.classList.contains('card')) return
      child.remove()
    })
  }

  function syncOutline(card: SVGGElement, d: TreeDatum) {
    const outline = createSvgElement(CardBodyOutline({d, card_dim, is_new: !!d.data.to_add}).template)
    outline.dataset.f3Reusable = 'true'
    const current = card.querySelector('.card-outline')
    const inner = ensureCardInner(card)

    if (current) current.replaceWith(outline)
    else card.insertBefore(outline, inner)
  }

  function syncCardImage(card: SVGGElement, d: TreeDatum, show_image: boolean) {
    const current = card.querySelector('.card_image') as SVGGElement | null
    if (!show_image) {
      current?.remove()
      return
    }

    const image_key = `${d.data.data.avatar || ''}|${d.data.data.gender}|${card_dim.img_w}|${card_dim.img_h}|${card_dim.img_x}|${card_dim.img_y}`
    if (current?.dataset.imageKey === image_key) return

    current?.remove()
    const image = cardElements.cardImage(d, props)
    if (!image) return
    if (image instanceof SVGElement) image.dataset.imageKey = image_key
    if (image instanceof SVGElement) image.dataset.f3Reusable = 'true'
    appendElement(image, card)
  }

  function syncMiniTree(card: SVGGElement, d: TreeDatum, show_mini_tree: boolean) {
    const current = card.querySelector('.card_family_tree')
    current?.remove()
    if (!show_mini_tree) return

    const mini_tree = cardElements.miniTree(d, props)
    if (!mini_tree) return
    if (mini_tree instanceof SVGElement) mini_tree.dataset.f3Reusable = 'true'
    appendElement(mini_tree, card, true)
  }

  function createSvgElement(template: string) {
    const wrapper = document.createElementNS("http://www.w3.org/2000/svg", 'g')
    wrapper.innerHTML = template.trim()
    const first = wrapper.firstElementChild
    if (!first) throw new Error('Template did not produce an SVG element')
    return first as SVGElement
  }

  function getGenderClass(d: TreeDatum) {
    if (d.data.data.gender === 'M') return 'card-male'
    if (d.data.data.gender === 'F') return 'card-female'
    return 'card-genderless'
  }
}

/**
 * @deprecated Use cardSvg instead. This export will be removed in a future version.
 */
export function Card(props: CardSvgProps & {store: Store}) {
  if (props.onCardClick === undefined) props.onCardClick = (e, d) => {
    props.store.updateMainId(d.data.id)
    props.store.updateTree({})
  }
  return CardSvg(props)
}
