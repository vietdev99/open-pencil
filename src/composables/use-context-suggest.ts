import { ref } from 'vue'
import { generateText } from 'ai'
import { useEditorStore } from '@/stores/editor'
import { useAIChat } from '@/composables/use-chat'

export function useContextSuggest() {
  const loading = ref(false)
  const error = ref<string | null>(null)

  async function suggestContext(nodeId: string): Promise<string | null> {
    const store = useEditorStore()
    const { isConfigured, createModel } = useAIChat()
    const node = store.graph.getNode(nodeId)
    if (!node) return null

    if (!isConfigured.value) {
      error.value = 'AI not configured'
      return null
    }

    loading.value = true
    error.value = null

    try {
      // Build a compact node description for the AI
      const props: string[] = [
        `Type: ${node.type}`,
        `Name: ${node.name}`,
      ]
      if (node.width) props.push(`Size: ${Math.round(node.width)}x${Math.round(node.height)}`)
      if (node.childIds?.length) props.push(`Children: ${node.childIds.length}`)
      if (node.type === 'TEXT' && node.text) {
        props.push(`Text: "${node.text.slice(0, 100)}"`)
      }

      const prompt = `Based on these design element properties, suggest a brief AI context annotation (1-2 sentences) describing what this element represents in the UI and its purpose:\n\n${props.join('\n')}\n\nRespond with ONLY the context text, no explanation.`

      const model = createModel()
      const result = await generateText({
        model,
        prompt,
        maxOutputTokens: 150
      })

      return result.text.trim()
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
      return null
    } finally {
      loading.value = false
    }
  }

  return { loading, error, suggestContext }
}
