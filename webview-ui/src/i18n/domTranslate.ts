/**
 * Tradução da interface para português do Brasil, feita sobre o DOM.
 *
 * Os componentes continuam escrevendo em inglês; aqui os textos que aparecem na
 * tela (e os atributos `title`, `aria-label`, `placeholder` e `alt`) são trocados
 * pela tabela de `ptBR.ts`. Um MutationObserver traduz também o que o React
 * desenhar depois. Texto fora da tabela fica em inglês.
 *
 * Idioma: `localStorage['pixel-agents.lang']` = 'pt-BR' | 'en'. Sem valor, segue
 * o idioma do navegador (qualquer `pt-*` liga a tradução).
 */

import { PT_BR, PT_BR_PATTERNS } from './ptBR';

const STORAGE_KEY = 'pixel-agents.lang';
const ATTRS = ['title', 'aria-label', 'placeholder', 'alt'] as const;
/** Não traduzir dentro destes elementos (terminal do agente, código, campos). */
const SKIP_SELECTOR = '.xterm, script, style, textarea, code, pre, canvas';

function wantsPortuguese(): boolean {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'pt-BR') return true;
    if (saved === 'en') return false;
  } catch {
    // localStorage indisponível: cai no idioma do navegador
  }
  return typeof navigator !== 'undefined' && /^pt\b/i.test(navigator.language);
}

function lookup(original: string): string | undefined {
  if (original.startsWith('Hi again! ')) {
    const rest = lookup(original.slice('Hi again! '.length));
    return rest === undefined ? undefined : `Olá de novo! ${rest}`;
  }
  const exact = PT_BR[original];
  if (exact !== undefined) return exact;
  for (const [re, build] of PT_BR_PATTERNS) {
    const m = re.exec(original);
    if (m) return build(...m);
  }
  return undefined;
}

/** Traduz `text` mantendo os espaços das pontas; undefined se não houver tradução. */
function translate(text: string): string | undefined {
  const trimmed = text.trim();
  if (!trimmed) return undefined;
  const out = lookup(trimmed.replace(/\s+/g, ' '));
  if (out === undefined) return undefined;
  const lead = text.slice(0, text.length - text.trimStart().length);
  const trail = text.slice(text.trimEnd().length);
  return lead + out + trail;
}

function skipped(el: Element | null): boolean {
  return !!el && !!el.closest(SKIP_SELECTOR);
}

function translateTextNode(node: Text): void {
  if (skipped(node.parentElement)) return;
  const out = translate(node.nodeValue ?? '');
  if (out !== undefined && out !== node.nodeValue) node.nodeValue = out;
}

function translateAttrs(el: Element): void {
  if (skipped(el)) return;
  for (const name of ATTRS) {
    const value = el.getAttribute(name);
    if (!value) continue;
    const out = translate(value);
    if (out !== undefined && out !== value) el.setAttribute(name, out);
  }
}

function translateTree(root: Node): void {
  if (root.nodeType === Node.TEXT_NODE) {
    translateTextNode(root as Text);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const el = root as Element;
  if (skipped(el)) return;
  translateAttrs(el);
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) translateTextNode(n as Text);
    else translateAttrs(n as Element);
  }
}

/** Traduz uma frase gerada em código (ex.: falas da introdução); devolve o original se a tradução estiver desligada ou faltar. */
export function tr(text: string): string {
  if (!wantsPortuguese()) return text;
  return translate(text) ?? text;
}

export function startPortugueseTranslation(): void {
  if (typeof document === 'undefined' || !wantsPortuguese()) return;
  document.documentElement.lang = 'pt-BR';

  const run = () => {
    translateTree(document.body);
    new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'childList') r.addedNodes.forEach(translateTree);
        else if (r.type === 'characterData') translateTree(r.target);
        else if (r.type === 'attributes' && r.target.nodeType === Node.ELEMENT_NODE) {
          translateAttrs(r.target as Element);
        }
      }
    }).observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...ATTRS],
    });
  };

  if (document.body) run();
  else document.addEventListener('DOMContentLoaded', run, { once: true });
}
