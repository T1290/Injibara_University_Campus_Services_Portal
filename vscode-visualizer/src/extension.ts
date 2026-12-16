import * as vscode from 'vscode';
import { analyzeDocument, analyzeProject } from './analyzer';
import { getWebviewHtml } from './webview';

let panel: vscode.WebviewPanel | undefined;
let refreshDiagram: (() => Promise<void>) | undefined;

function createPanel(context: vscode.ExtensionContext, title: string) {
  if (panel) {
    panel.reveal(vscode.ViewColumn.Beside);
  } else {
    panel = vscode.window.createWebviewPanel(
      'inuCodeVisualizer',
      title,
      vscode.ViewColumn.Beside,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
      },
    );
    panel.onDidDispose(() => {
      panel = undefined;
      refreshDiagram = undefined;
    });
  }
  panel.webview.html = getWebviewHtml(panel.webview);
  panel.webview.onDidReceiveMessage(async (message) => {
    if (message.command === 'refresh' && refreshDiagram) {
      await refreshDiagram();
    }
    if (message.command === 'saveSvg') {
      await saveExport('SVG diagram', 'svg', message.data);
    }
    if (message.command === 'savePng') {
      await saveExport('PNG diagram', 'png', message.data, 'base64');
    }
    if (message.command === 'saveDrawio') {
      await saveExport('Draw.io diagram', 'drawio.xml', message.data);
    }
  }, undefined, context.subscriptions);
}

async function saveExport(title: string, extension: string, data: string, encoding: 'utf8' | 'base64' = 'utf8') {
  const uri = await vscode.window.showSaveDialog({
    saveLabel: `Export ${title}`,
    filters: extension === 'svg'
      ? { 'SVG image': ['svg'] }
      : extension === 'png'
        ? { 'PNG image': ['png'] }
        : { 'Draw.io XML': ['xml'] },
  });
  if (!uri) return;
  const buffer = encoding === 'base64'
    ? Buffer.from(data, 'base64')
    : Buffer.from(data, 'utf8');
  await vscode.workspace.fs.writeFile(uri, buffer);
  void vscode.window.showInformationMessage(`${title} exported.`);
}

async function visualizeActiveDocument(context: vscode.ExtensionContext) {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    void vscode.window.showWarningMessage('Open a source file or select source text first.');
    return;
  }
  const selection = editor.selection;
  const selectedText = selection && !selection.isEmpty
    ? editor.document.getText(selection)
    : undefined;

  try {
    const diagram = analyzeDocument(editor.document, selectedText);
    createPanel(context, 'INU Source Visualization');
    refreshDiagram = async () => {
      const refreshed = analyzeDocument(editor.document, selectedText);
      panel?.webview.postMessage({ command: 'render', diagram: refreshed });
    };
    panel?.webview.postMessage({ command: 'render', diagram });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not analyze the source.';
    void vscode.window.showErrorMessage(message);
  }
}

async function visualizeProject(context: vscode.ExtensionContext) {
  try {
    const diagram = await analyzeProject();
    createPanel(context, 'INU Project Visualization');
    refreshDiagram = async () => {
      const refreshed = await analyzeProject();
      panel?.webview.postMessage({ command: 'render', diagram: refreshed });
    };
    panel?.webview.postMessage({ command: 'render', diagram });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not analyze the project.';
    void vscode.window.showErrorMessage(message);
  }
}

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(
    vscode.commands.registerCommand('inuVisualizer.visualizeSelection', () =>
      visualizeActiveDocument(context),
    ),
    vscode.commands.registerCommand('inuVisualizer.visualizeProject', () =>
      visualizeProject(context),
    ),
  );
}

export function deactivate() {}
