import * as vscode from 'vscode';

export function getWebviewHtml(_webview: vscode.Webview): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>INU Code Visualizer</title>
  <script src="https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js"></script>
  <style>
    :root { color-scheme: light; }
    body { margin: 0; font-family: system-ui, sans-serif; background: #f8fafc; color: #0f172a; }
    .toolbar { position: sticky; top: 0; z-index: 10; display: flex; gap: 8px; padding: 10px 12px; border-bottom: 1px solid #e2e8f0; background: rgba(255,255,255,.96); }
    button { border: 1px solid #cbd5e1; border-radius: 8px; background: white; color: #0f172a; padding: 7px 10px; cursor: pointer; }
    button:hover { background: #f1f5f9; }
    #viewport { min-height: calc(100vh - 55px); overflow: auto; padding: 24px; }
    #canvas { width: max-content; min-width: 100%; transform-origin: top left; }
    #diagram { display: flex; justify-content: center; min-height: 320px; }
    .error { max-width: 720px; margin: 24px auto; border: 1px solid #fecaca; border-radius: 12px; background: #fff1f2; color: #9f1239; padding: 16px; }
  </style>
</head>
<body>
  <div class="toolbar">
    <button id="refresh">Refresh</button>
    <button id="zoomIn">Zoom +</button>
    <button id="zoomOut">Zoom -</button>
    <button id="reset">Reset</button>
    <button id="svg">SVG export</button>
    <button id="png">PNG export</button>
    <button id="drawio">Draw.io export</button>
  </div>
  <div id="viewport"><div id="canvas"><div id="diagram"></div></div></div>
  <script>
    const vscode = acquireVsCodeApi();
    let scale = 1;
    let currentDiagram = '';
    mermaid.initialize({ startOnLoad: false, theme: 'neutral', securityLevel: 'loose' });

    function applyScale() {
      document.getElementById('canvas').style.transform = 'scale(' + scale + ')';
    }

    async function render(diagram) {
      currentDiagram = diagram;
      const host = document.getElementById('diagram');
      host.innerHTML = '';
      try {
        const id = 'mermaid-' + Date.now();
        const result = await mermaid.render(id, diagram);
        host.innerHTML = result.svg;
      } catch (error) {
        host.innerHTML = '<div class="error"><strong>Unable to render diagram.</strong><br>' +
          String(error && error.message ? error.message : error) + '</div>';
      }
    }

    window.addEventListener('message', (event) => {
      if (event.data.command === 'render') void render(event.data.diagram);
    });
    document.getElementById('refresh').addEventListener('click', () => vscode.postMessage({ command: 'refresh' }));
    document.getElementById('zoomIn').addEventListener('click', () => { scale = Math.min(scale + 0.15, 3); applyScale(); });
    document.getElementById('zoomOut').addEventListener('click', () => { scale = Math.max(scale - 0.15, 0.35); applyScale(); });
    document.getElementById('reset').addEventListener('click', () => { scale = 1; applyScale(); });

    document.getElementById('svg').addEventListener('click', () => {
      const svg = document.querySelector('#diagram svg');
      if (!svg) return;
      vscode.postMessage({ command: 'saveSvg', data: new XMLSerializer().serializeToString(svg) });
    });

    document.getElementById('png').addEventListener('click', () => {
      const svg = document.querySelector('#diagram svg');
      if (!svg) return;
      const source = new XMLSerializer().serializeToString(svg);
      const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const image = new Image();
      image.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = image.width || 1200;
        canvas.height = image.height || 800;
        const context = canvas.getContext('2d');
        context.drawImage(image, 0, 0);
        URL.revokeObjectURL(url);
        vscode.postMessage({ command: 'savePng', data: canvas.toDataURL('image/png').split(',')[1] });
      };
      image.src = url;
    });

    document.getElementById('drawio').addEventListener('click', () => {
      const escaped = currentDiagram.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const xml = '<?xml version="1.0" encoding="UTF-8"?><mxfile host="app.diagrams.net" modified="' +
        new Date().toISOString() + '"><diagram name="INU Visualization">' +
        '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>' +
        '<object id="source" label="' + escaped + '"><mxCell vertex="1" parent="1"><mxGeometry x="40" y="40" width="900" height="500" as="geometry"/></mxCell></object>' +
        '</root></mxGraphModel></diagram></mxfile>';
      vscode.postMessage({ command: 'saveDrawio', data: xml });
    });
  </script>
</body>
</html>`;
}
