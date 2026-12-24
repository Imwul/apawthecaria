// @ts-expect-error Only Vitest loads this file, in Node; the app build intentionally exposes browser types only.
import { readFileSync } from 'node:fs';
import * as ts from 'typescript';

export const appSource: string = readFileSync('src/App.tsx', 'utf8');
const appSyntax = ts.createSourceFile('App.tsx', appSource, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

type Declared = ts.Expression | ts.FunctionDeclaration | undefined;

/** Every named value and function of the app, read once. The last one of a name counts, but not one inside its own namesake. */
const declared = (() => {
  const found = new Map<string, Declared>();
  const within: string[] = [];
  const read = (node: ts.Node) => {
    const name = ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) ? node.name.text
      : ts.isFunctionDeclaration(node) ? node.name?.text : undefined;
    if (name && !within.includes(name)) found.set(name, ts.isFunctionDeclaration(node) ? node : (node as ts.VariableDeclaration).initializer);
    if (name) within.push(name);
    ts.forEachChild(node, read);
    if (name) within.pop();
  };
  read(appSyntax);
  return found;
})();

const initializerOf = (name: string): NonNullable<Declared> => {
  const initializer = declared.get(name);
  if (!initializer) throw new Error(`${name} was not found in the app`);
  return initializer;
};

/** The source of one function or value of the app. */
export const partOf = (name: string): string => initializerOf(name).getText(appSyntax);

/** Runs a function as the app defines it, with everything it reaches for handed in. */
export const appFunction = <T>(name: string, bindings: Record<string, unknown> = {}): T => {
  const javascript = ts.transpileModule(`const result = ${partOf(name)};`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None }
  }).outputText;
  return new Function(...Object.keys(bindings), `${javascript}\nreturn result;`)(...Object.values(bindings)) as T;
};
