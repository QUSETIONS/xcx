/** Optional account sections must not blank the entire profile when one endpoint fails. */
export async function optionalSections(tasks) {
  const entries = Object.entries(tasks)
  const results = await Promise.allSettled(entries.map(([, task]) => Promise.resolve().then(task)))
  const data = {}, failed = []
  results.forEach((result, index) => {
    const key = entries[index][0]
    if (result.status === 'fulfilled') data[key] = result.value
    else { data[key] = null; failed.push(key) }
  })
  return { ...data, failed }
}
