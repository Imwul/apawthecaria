// @ts-expect-error Only Vitest loads this file, in Node; the app build intentionally exposes browser types only.
import { readFileSync } from 'node:fs';
import * as ts from 'typescript';

export const appSource: string = readFileSync('src/App.tsx', 'utf8');
const appSyntax = ts.createSourceFile('App.tsx', appSource, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

const initializerOf = (name: string): ts.Expression | ts.FunctionDeclaration => {
  let initializer: ts.Expression | ts.FunctionDeclaration | undefined;
  const find = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === name) initializer = node.initializer;
    else if (ts.isFunctionDeclaration(node) && node.name?.text === name) initializer = node;
    else ts.forEachChild(node, find);
  };
  find(appSyntax);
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
