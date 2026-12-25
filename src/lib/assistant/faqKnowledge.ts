import { FAQ, type FaqCategory } from '@/lib/faq/faq'
import { portalRulesKnowledge } from './portalRules'

/**
 * The Order Portal FAQ as the assistant's product knowledge, sent with every question so the assistant answers
 * from the same text the FAQ page shows. English is the source text; the assistant replies in the account's language.
 * The text only changes when the FAQ does, so the chat bot's prompt cache stays warm.
 */
export function faqKnowledge(academyBasePath: string, categories: FaqCategory[] = FAQ): string {
  const sections = categories.map((category) => {
    const items = category.items.map((item) => {
      const source = item.slug ? `\nFull article: ${academyBasePath}/${item.slug}` : ''
      return `Q: ${item.q}\nA: ${item.a.trim()}${source}`
    })
    return `## ${category.title}\n\n${items.join('\n\n')}`
  })
  return `# BrightArk Order Portal FAQ\n\n${sections.join('\n\n')}`
}

const cache = new Map<string, string>()

/** The assistant's knowledge: the Portal's own rules first (they win), then the FAQ. */
export function faqKnowledgeFor(academyBasePath: string): string {
  let text = cache.get(academyBasePath)
  if (!text) {
    text = `${portalRulesKnowledge()}\n\n${faqKnowledge(academyBasePath)}`
    cache.set(academyBasePath, text)
  }
  return text
}
