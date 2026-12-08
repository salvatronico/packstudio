# PackStudio — 3D Parametric Packaging Studio

Aplicación web interactiva de diseño, plegado y visualización 3D de packaging en tiempo real, inspirada en la fluidez de Figma y pensada para diseñadores, imprentas y marcas.

## Características

- **12 formatos 100% paramétricos y plegables (`0% → 100%`)**:
  - **Retail & E-commerce**: Estuche Clásico (`Tuck End`), Caja Mailer (`FEFCO 0427`), Faja Envolvente (`Sleeve`).
  - **Gastronomía & Pizzas**: Pizza Cuadrada, Pizza Octogonal (`45°`), Porción Triangular (Pizza y Torta), Caja Hamburguesa Clamshell, Sándwich Triangular y Caja Lonchera con Asas Caladas (`Gable Box`).
  - **Café & Bar**: Posavasos Redondo, Posavasos Cuadrado Redondeado y Faja Cónica para Vaso de Café (enrollado cónico isométrico real).
- **Flujo completo Troquel SVG → Diseño → Mockup 3D**:
  - Exportación de troquel vectorial **SVG 1:1 en milímetros** con 4 capas separadas (`cut-lines`, `fold-lines`, `face-guides`, `info-panel`) listas para Figma o Adobe Illustrator.
  - Importación Drag & Drop de arte (`PNG`, `JPG`, `SVG`) con alineación UV 1:1, **Guía de diseño 3D** y modos de tinta **Opaca** o **Directa sobre cartón**.
- **Estudio Fotográfico 3D y Exportación PNG HD**:
  - Iluminación con softboxes (`Lightformer`), `AgXToneMapping`, suelo ciclorama infinito y materiales PBR de cartón fino (**Cartulina Blanca**, **Cartón Kraft**, **Cartulina Negra** en acabado **Mate** o **Satinado**).
  - Exportación de renders **PNG (`1x`, `2x`, `3x`)** con fondo de estudio o **fondo transparente (alfa real)**.
- **Constructor y Presets**:
  - Biblioteca filtrable y buscable + pestaña **Crear propio** con inputs *scrubbables* (`W / H / D / T`) y guardado local en **Mis Presets**.

## Desarrollo local

```bash
npm install
npm run dev
```

## Build de producción

```bash
npm run build
```
