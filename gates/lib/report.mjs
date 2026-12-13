/** Uma linha por regra, arquivo e dependência, ordenada pelo número da regra e depois pelo arquivo. */
export function formatList(violations) {
  const ordered = [...violations].sort(
    (a, b) => ruleNumber(a) - ruleNumber(b) || compare(a.file, b.file) || compare(a.dependency ?? '', b.dependency ?? ''),
  )
  return [...new Set(ordered.map(formatLine))]
}

function formatLine({ rule, file, dependency }) {
  return [rule, file, dependency].filter(Boolean).join(' ')
}

function ruleNumber({ rule }) {
  return Number(rule.slice(1))
}

function compare(a, b) {
  return a < b ? -1 : a > b ? 1 : 0
}
