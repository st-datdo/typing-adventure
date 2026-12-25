export function startRequest<T>(
  load: (signal: AbortSignal) => Promise<T>,
  onResult: (result: T) => void,
): () => void {
  const controller = new AbortController()
  const { signal } = controller
  void load(signal).then((result) => {
    if (!signal.aborted) onResult(result)
  })
  return () => controller.abort()
}
