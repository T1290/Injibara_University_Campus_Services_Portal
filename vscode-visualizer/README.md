# INU CampServe Code Visualizer

A separate VS Code extension for visualizing source code and project structure.

## Commands

- **INU Visualizer: Visualize Selected Code or Active File** - `Ctrl+Shift+D`
- **INU Visualizer: Visualize Entire Project**

The default shortcut uses `Cmd+Shift+D` on macOS.

## Supported analysis

- JavaScript and TypeScript use the TypeScript parser.
- Prisma models generate Mermaid ER diagrams.
- Express route modules generate API route flowcharts.
- React/JSX and fallback languages use structural source analysis.
- HTML, CSS, PHP, Python, Java, and additional text sources receive structural or insufficient-context feedback.

## Preview features

- Mermaid webview rendering
- Refresh after source changes
- Zoom and reset controls
- SVG export
- PNG export
- Editable Draw.io XML export

## Development

```powershell
cd vscode-visualizer
npm install
npm run compile
```
