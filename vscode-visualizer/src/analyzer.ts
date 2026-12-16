import * as ts from 'typescript';
import * as vscode from 'vscode';

function safeNodeId(value: string, prefix: string): string {
  const normalized = value.replace(/[^a-zA-Z0-9]/g, '_');
  return `${prefix}_${normalized || 'Node'}`;
}

function mermaidEscape(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').replace(/[\[\]{}]/g, ' ').replace(/"/g, "'");
}

function functionFlowchart(sourceFile: ts.SourceFile, label: string): string | null {
  const functions = sourceFile.statements.filter((statement): statement is ts.FunctionDeclaration =>
    ts.isFunctionDeclaration(statement),
  );
  const arrowFunctions: ts.VariableDeclaration[] = [];

  sourceFile.forEachChild((node) => {
    if (ts.isVariableStatement(node)) {
      node.declarationList.declarations.forEach((declaration) => {
        if (declaration.initializer && (
          ts.isArrowFunction(declaration.initializer) ||
          ts.isFunctionExpression(declaration.initializer)
        )) {
          arrowFunctions.push(declaration);
        }
      });
    }
  });

  const namedFunctions = [
    ...functions.map((entry) => entry.name?.text).filter((entry): entry is string => Boolean(entry)),
    ...arrowFunctions.map((entry) => entry.name && ts.isIdentifier(entry.name) ? entry.name.text : null)
      .filter((entry): entry is string => Boolean(entry)),
  ];

  if (namedFunctions.length === 0) return null;
  const lines = [`flowchart TD`, `  START(["${mermaidEscape(label)}"])`];
  namedFunctions.forEach((name, index) => {
    const id = safeNodeId(name, 'FN');
    lines.push(`  START --> ${id}["${mermaidEscape(name)}"]`);
    if (index > 0) {
      const previous = safeNodeId(namedFunctions[index - 1], 'FN');
      lines.push(`  ${previous} --> ${id}`);
    }
  });
  return lines.join('\n');
}

function prismaErDiagram(text: string): string | null {
  const modelNames = [...text.matchAll(/\bmodel\s+(\w+)\s*\{/g)].map((match) => match[1]);
  if (modelNames.length === 0) return null;
  const lines = ['erDiagram'];
  modelNames.forEach((name) => lines.push(`  ${name} {`));
  modelNames.forEach((name) => {
    const block = text.match(new RegExp(`model\\\\s+${name}\\\\s*\\\\{([\\\\s\\\\S]*?)\\\\n\\\\}`));
    if (!block) return;
    const fields = block[1]
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('//') && !line.startsWith('@@'))
      .slice(0, 12);
    fields.forEach((field) => {
      const parts = field.split(/\s+/);
      if (parts.length >= 2) lines.push(`    ${parts[1]} ${parts[0]} ${parts.slice(2).join('_')}`);
    });
    lines.push('  }');
  });
  return lines.join('\n');
}

function apiRouteDiagram(text: string): string | null {
  const routes = [...text.matchAll(/\.(get|post|put|patch|delete)\s*\(\s*["'`]([^"'`]+)["'`]/gi)];
  if (routes.length === 0) return null;
  const lines = ['flowchart LR', '  CLIENT["API client"]', '  ROUTER["Express route module"]'];
  routes.slice(0, 30).forEach((match, index) => {
    const method = match[1].toUpperCase();
    const path = match[2];
    const id = `R${index}`;
    lines.push(`  ROUTER --> ${id}["${method} ${mermaidEscape(path)}"]`);
  });
  return lines.join('\n');
}

function structuralFallback(text: string, label: string, languageId: string): string {
  const lines = ['flowchart TD', `  START(["${mermaidEscape(label)}"])`];
  const patterns = {
    function: /\b(?:function\s+(\w+)|(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>)/g,
    class: /\bclass\s+(\w+)/g,
    component: /\b(?:function|const)\s+(\w+)(?=.*(?:return\s*\(|React))/gs,
  };

  const names = new Set<string>();
  for (const pattern of Object.values(patterns)) {
    for (const match of text.matchAll(pattern)) names.add(match[1] || match[2] || '');
  }

  const entries = [...names].filter(Boolean).slice(0, 25);
  if (entries.length === 0) {
    return `${lines[0]}\n  START --> CONTEXT["${languageId} source context is insufficient"]\n  CONTEXT --> TIP["Select a function, class, model, route module, or component"]`;
  }
  entries.forEach((name) => {
    const id = safeNodeId(name, 'N');
    lines.push(`  START --> ${id}["${mermaidEscape(name)}"]`);
  });
  return lines.join('\n');
}

export function analyzeDocument(document: vscode.TextDocument, selectedText?: string): string {
  const text = selectedText?.trim() || document.getText();
  const label = selectedText?.trim() ? `Selected code: ${document.fileName.split(/[\\/]/).pop()}` : document.fileName.split(/[\\/]/).pop() || 'Source';

  if (text.length < 20) {
    throw new Error('The selected text or active file is too small to create a meaningful diagram. Select a function, class, route module, model, or component.');
  }

  if (document.languageId === 'prisma' || document.fileName.endsWith('.prisma')) {
    const prisma = prismaErDiagram(text);
    if (prisma) return prisma;
  }

  if (/\b(router|app)\.(get|post|put|patch|delete)\s*\(/i.test(text) || document.fileName.includes('routes')) {
    const routes = apiRouteDiagram(text);
    if (routes) return routes;
  }

  if (['typescript', 'typescriptreact', 'javascript', 'javascriptreact'].includes(document.languageId)) {
    const sourceFile = ts.createSourceFile(
      document.fileName,
      text,
      ts.ScriptTarget.Latest,
      true,
      document.languageId.includes('tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    const flow = functionFlowchart(sourceFile, label);
    if (flow) return flow;
  }

  return structuralFallback(text, label, document.languageId);
}

export async function analyzeProject(): Promise<string> {
  const files = await vscode.workspace.findFiles(
    '{frontend/src/**/*.{js,jsx,ts,tsx},backend/src/**/*.ts,backend/prisma/*.prisma}',
    '{**/node_modules/**,**/dist/**,**/.git/**}',
    300,
  );

  if (files.length === 0) {
    throw new Error('No supported project source files were found in the workspace.');
  }

  const lines = ['flowchart LR', '  SPA["React SPA"]', '  API["Express API"]', '  DB[("PostgreSQL")]'];
  let routeCount = 0;
  let modelCount = 0;
  let componentCount = 0;

  for (const file of files) {
    const relative = vscode.workspace.asRelativePath(file);
    if (relative.startsWith('backend/prisma/')) modelCount++;
    else if (relative.startsWith('backend/src/routes/')) routeCount++;
    else if (relative.startsWith('frontend/src/pages/') || relative.startsWith('frontend/src/components/')) componentCount++;
  }

  lines.push(`  SPA -->|"REST /api/v1"| API`);
  lines.push(`  API -->|"Prisma"| DB`);
  lines.push(`  API --> ROUTES["${routeCount} route modules"]`);
  lines.push(`  DB --> MODELS["${modelCount} Prisma schema files"]`);
  lines.push(`  SPA --> UI["${componentCount} page/component areas"]`);
  lines.push(`  AUTH["Auth / RBAC"]`);
  lines.push(`  API --> AUTH`);
  lines.push(`  WORK["Requests / Assignments / Work / Reports"]`);
  lines.push(`  API --> WORK`);
  return lines.join('\n');
}
