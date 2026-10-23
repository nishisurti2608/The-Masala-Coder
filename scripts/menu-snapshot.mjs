import { readFile } from 'node:fs/promises'
import ts from 'typescript'

// Read the restaurant's existing menu literals; never invent missing menu data.
export async function readMenuSnapshot() {
  const source = ts.createSourceFile('App.tsx', await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue
    for (const declaration of statement.declarationList.declarations) {
      if (declaration.name.getText(source) !== 'menuItems') continue
      return declaration.initializer.elements.map((item) => Object.fromEntries(item.properties.map((property) => [
        property.name.getText(source), ts.isNumericLiteral(property.initializer) ? Number(property.initializer.text) : property.initializer.text,
      ])))
    }
  }
  throw new Error('Restaurant menu not found')
}
