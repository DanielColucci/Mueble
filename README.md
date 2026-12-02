# Modelador 3D de Base para TV (Medidas Reales)

Aplicación web estática (HTML + CSS + JS + Three.js) lista para desplegar directamente en **Vercel**, adaptada a **teléfono y PC**, diseñada para modelar la cubierta personalizada de tu mueble tubular de TV y calcular con precisión las muescas para los tubos redondos.

## Despliegue en Vercel (sin compilación)
1. Sube esta carpeta completa (`index.html`, `styles.css`, `vercel.json` y la carpeta `js/`) a un repositorio de GitHub, o arrástrala directamente en Vercel / usa `vercel` CLI.
2. En Vercel, deja **Framework Preset: Other** y **Build Command: (vacío)** / **Output Directory: `.`**.
3. Vercel servirá automáticamente `index.html` en la raíz.

## Medidas cargadas por defecto
- **Caja actual de referencia:** 122 cm largo × 74 cm fondo
- **Hueco interior del mueble (`adentro`):** 70 cm largo × 40 cm fondo
- **Espacio entre tubos (`pata a pata`):** 72 cm largo × 42 cm fondo
- **Tubo redondo (medido 4 × 4 cm):** Diámetro Ø = 4.0 cm, Radio r = 2.0 cm, Circunferencia = 12.57 cm
- **Televisor:** 110 cm ancho × 64 cm alto · Distancia entre patas TV = 74 cm
