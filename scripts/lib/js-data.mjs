// Lit les fichiers de données JavaScript de paldb.cc (`var nom = <JSON>;` en série)
// SANS exécuter le code : chaque valeur est découpée en respectant les chaînes et
// les crochets, puis passée à JSON.parse. Un fichier qui ne suivrait plus ce
// format lève une erreur au lieu d'être exécuté.

/** Fin (exclue) de la valeur JSON qui commence à `start`. */
function jsonValueEnd(text, start) {
  const open = text[start]
  if (open !== '{' && open !== '[') {
    // scalaire : jusqu'au prochain « ; » ou retour à la ligne
    const m = /[;\n]/.exec(text.slice(start))
    return m ? start + m.index : text.length
  }
  let depth = 0
  let inStr = false
  for (let i = start; i < text.length; i++) {
    const c = text[i]
    if (inStr) {
      if (c === '\\') i++
      else if (c === '"') inStr = false
      continue
    }
    if (c === '"') inStr = true
    else if (c === '{' || c === '[') depth++
    else if (c === '}' || c === ']') {
      depth--
      if (depth === 0) return i + 1
    }
  }
  throw new Error('valeur JSON non terminée')
}

/** { nom: valeur } pour chaque `var|let|const nom = <JSON>` de premier niveau. */
export function parseJsDataAssignments(text) {
  const out = {}
  const re = /(?:^|[;\n])\s*(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=\s*/g
  let m
  while ((m = re.exec(text))) {
    const start = m.index + m[0].length
    const end = jsonValueEnd(text, start)
    const raw = text.slice(start, end).trim()
    try {
      out[m[1]] = JSON.parse(raw)
    } catch (e) {
      throw new Error(`« ${m[1]} » n'est pas du JSON : ${e.message}`)
    }
    re.lastIndex = end
  }
  return out
}
