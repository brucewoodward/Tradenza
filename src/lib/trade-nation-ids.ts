export function tnSerials(notes: string | null) {
  return Array.from((notes ?? '').matchAll(/\bTN (\d+)\b/g), (match) => match[1])
}
