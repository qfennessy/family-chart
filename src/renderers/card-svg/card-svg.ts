import * as d3 from "d3"
import {appendTemplate, CardBodyOutline, CardBodyAddNewRel, CardBody} from "./templates"
import cardElements, {appendElement} from "./elements"
import setupCardSvgDefs from "./defs"
import {plusIcon} from "../icons"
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
  props = setupProps(props);
  setupCardSvgDefs(props.svg, props.card_dim)
  let cached_cards_view: Element | null = null
  let cached_card_count = ""
  let cached_large_tree_mode = false

  return function (this: HTMLElement, d: TreeDatum) {
    const gender_class = d.data.data.gender === 'M' ? 'card-male' : d.data.data.gender === 'F' ? 'card-female' : 'card-genderless'
    const card_dim = props.card_dim

    const card = d3.create('svg:g').attr('class', `card ${gender_class}`).attr('transform', `translate(${[-card_dim.w / 2, -card_dim.h / 2]})`)
    card.append('g').attr('class', 'card-inner').attr('clip-path', 'url(#card_clip)')

    this.innerHTML = ''
    this.appendChild(card.node()!)

    card.on("click", function (e) {
      e.stopPropagation();
      props.onCardClick.call(this, e, d)
    })

    if (d.data._new_rel_data) {
      appendTemplate(CardBodyOutline({d,card_dim,is_new:d.data.to_add}).template, card.node()!, true)
      appendTemplate(CardBodyAddNewRel({d,card_dim,label: d.data._new_rel_data.label}).template, this.querySelector('.card-inner')!, true)
      d3.select(this.querySelector('.card-inner'))
      .append('g')
      .attr('class', 'card-edit-icon')
      .attr('fill', 'currentColor')
      .attr('transform', `translate(-1,2)scale(${card_dim.img_h/22})`)
      .html(plusIcon())
    } else {
      const is_large_tree = shouldUseLargeTreeMode(this)
      appendTemplate(CardBodyOutline({d,card_dim,is_new:d.data.to_add}).template, card.node()!, true)
      appendTemplate(CardBody({d,card_dim,card_display: props.card_display}).template, this.querySelector('.card-inner')!, false)

      if (!is_large_tree && props.img) appendElement(cardElements.cardImage(d, props)!, this.querySelector('.card')!)
      if (!is_large_tree && props.mini_tree) appendElement(cardElements.miniTree(d, props)!, this.querySelector('.card')!, true)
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

  function shouldUseLargeTreeMode(container: HTMLElement) {
    if (!props.large_tree_mode) return false
    const cards_view = container.parentElement
    if (!cards_view) return false
    const card_count = cards_view.getAttribute("data-card-count") || ""

    if (cached_cards_view !== cards_view || cached_card_count !== card_count) {
      cached_cards_view = cards_view
      cached_card_count = card_count

      const parsed_count = Number.parseInt(card_count, 10)
      cached_large_tree_mode =
        Number.isFinite(parsed_count) && parsed_count >= (props.large_tree_threshold ?? 30)
    }

    return cached_large_tree_mode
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
