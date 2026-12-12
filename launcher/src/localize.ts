import { activeTable, getLanguage, t } from './i18n'

/**
 * Renders the interface in the selected language, whatever built the markup.
 *
 * Only a fraction of the launcher's strings are produced by `t()`: most labels
 * and descriptions are template literals, and the graphics settings' names and
 * explanations come from Rust already written in English. Rather than wrap
 * every render site, this module walks the rendered DOM once, then again after
 * each mutation, and replaces any text node or attribute whose *whole* value is
 * a key of the active table.
 *
 * Two maps keep it reversible and loop-free:
 *
 * - `sources` remembers the English text of a node, so switching back to
 *   English restores it instead of leaving French behind;
 * - `written` remembers what this module last wrote, so a later write by the
 *   application (a counter, a status pill) is adopted as the new source instead
 *   of being overwritten with a stale translation.
 *
 * Nothing fuzzy happens: a string that is not an exact key is left untouched, so
 * paths, log lines, version numbers and player names pass through.
 */

type Rule = { pattern: RegExp; parts: string[] }

type Compiled = {
  exact: Map<string, string>
  patterns: Rule[]
}

const compiled = new WeakMap<Record<string, string>, Compiled>()
const sources = new Map<Node, string>()
const written = new Map<Node, string>()
const attrSources = new WeakMap<Element, Map<string, string>>()

const ATTRS = ['title', 'aria-label', 'placeholder', 'alt'] as const
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CODE', 'PRE'])

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function compile(table: Record<string, string>): Compiled {
  const cached = compiled.get(table)
  if (cached) return cached
  const exact = new Map<string, string>()
  const patterns: Rule[] = []
  for (const [source, target] of Object.entries(table)) {
    if (!source.includes('{')) {
      exact.set(source, target)
      continue
    }
    const parts = target.split(/\{\d+\}/)
    const pattern = new RegExp(
      `^${source
        .split(/\{\d+\}/)
        .map(escapeRegExp)
        .join('(.+?)')}$`,
    )
    patterns.push({ pattern, parts })
  }
  const result = { exact, patterns }
  compiled.set(table, result)
  return result
}

/**
 * The translated form of one whole string, or the input when it has no key.
 * Surrounding whitespace is kept: most labels live in indented template
 * literals, where the text node starts with a newline and a dozen spaces.
 */
export function translateText(text: string): string {
  const table = activeTable()
  if (!table || !text) return text
  const core = text.trim()
  if (!core || !/\p{L}/u.test(core)) return text
  const rules = compile(table)
  const direct = rules.exact.get(core)
  if (direct !== undefined) return text.replace(core, () => direct)
  for (const rule of rules.patterns) {
    const match = rule.pattern.exec(core)
    if (!match) continue
    let out = rule.parts[0]
    for (let i = 1; i < rule.parts.length; i += 1) out += `${match[i] ?? ''}${rule.parts[i]}`
    return text.replace(core, () => out)
  }
  return text
}

/** What a node should read right now: its source, translated when possible. */
function render(source: string): string {
  return activeTable() ? translateText(source) : source
}

function skipped(element: Element | null): boolean {
  for (let node = element; node; node = node.parentElement) {
    if (SKIP_TAGS.has(node.tagName) || node.hasAttribute('data-no-i18n')) return true
  }
  return false
}

/**
 * Attributes are translated on the element that carries them, including the
 * `<input>` and `<textarea>` a `placeholder` lives on, so the text rules above
 * (which skip those tags) cannot be reused here.
 */
function attributesSkipped(element: Element): boolean {
  for (let node: Element | null = element; node; node = node.parentElement) {
    if (node.hasAttribute('data-no-i18n')) return true
    if (node.tagName === 'SCRIPT' || node.tagName === 'STYLE') return true
  }
  return false
}

function localizeNode(node: Node): void {
  if (node.nodeType === Node.TEXT_NODE) {
    if (node.parentElement && skipped(node.parentElement)) return
    const current = node.nodeValue ?? ''
    const source = sources.get(node) ?? current
    const target = render(source)
    if (target === current) {
      if (source === current) sources.set(node, source)
      return
    }
    written.set(node, target)
    sources.set(node, source)
    node.nodeValue = target
    return
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return
  const element = node as Element
  if (attributesSkipped(element)) return
  for (const name of ATTRS) {
    const current = element.getAttribute(name)
    if (!current) continue
    let map = attrSources.get(element)
    if (!map) {
      map = new Map()
      attrSources.set(element, map)
    }
    const source = map.get(name) ?? current
    const target = render(source)
    if (target === current) {
      if (source === current) map.set(name, source)
      continue
    }
    map.set(name, source)
    element.setAttribute(name, target)
  }
}

function walk(root: Node): void {
  localizeNode(root)
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let text = walker.nextNode()
  while (text) {
    localizeNode(text)
    text = walker.nextNode()
  }
  if (root.nodeType === Node.ELEMENT_NODE) {
    for (const element of (root as Element).querySelectorAll('*')) localizeNode(element)
  }
}

let scheduled = false
const pending = new Set<Node>()

function prune(): void {
  for (const node of sources.keys()) {
    if (!node.isConnected) {
      sources.delete(node)
      written.delete(node)
    }
  }
}

function flush(): void {
  scheduled = false
  const batch = [...pending]
  pending.clear()
  if (!activeTable()) return
  for (const node of batch) if (node.isConnected) walk(node)
  prune()
}

function schedule(node: Node): void {
  pending.add(node)
  if (scheduled) return
  scheduled = true
  queueMicrotask(flush)
}

let observer: MutationObserver | null = null

/**
 * Localizes `root` and every mutation that follows, for the life of the window.
 * Called once at boot; safe to call again after a language change.
 */
export function localizeDocument(root: HTMLElement): void {
  walk(root)
  if (observer) return
  observer = new MutationObserver(records => {
    if (!activeTable()) return
    for (const record of records) {
      if (record.type === 'characterData') {
        const node = record.target
        // A write this module did not make: adopt it as the new source.
        if (written.get(node) !== node.nodeValue) sources.delete(node)
        schedule(node)
        continue
      }
      for (const added of record.addedNodes) {
        if (added.nodeType === Node.TEXT_NODE || added.nodeType === Node.ELEMENT_NODE) schedule(added)
      }
    }
  })
  observer.observe(root, { subtree: true, childList: true, characterData: true })
}

/**
 * Re-runs the whole document in the current language. Needed on a language
 * change: every node translated earlier keeps its English source, so the same
 * walk either re-translates it or restores it.
 */
export function relocalizeDocument(): void {
  const root = document.querySelector<HTMLElement>('#app')
  if (!root) return
  walk(root)
  if (getLanguage() === 'en') {
    sources.clear()
    written.clear()
  }
}

/** Convenience for template literals that would rather ask than be walked. */
export const tr = (text: string): string => t(text)
