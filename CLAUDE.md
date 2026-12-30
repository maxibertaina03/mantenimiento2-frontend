# Instrucciones para Claude

Pantallas del sistema de mantenimiento de una planta láctea. React 19 + TypeScript +
Vite + React Query, desplegado en Vercel. La API es `mantenimiento2-backend`. Lo usan
operarios desde el celular y la tablet, y la oficina desde la computadora.

## Idioma

Todo en español, con voseo: respuestas, comentarios de revisión, textos de pantalla,
código, commits y documentación (el manual está en `docs/manual`).

## Reglas

- Ningún secreto ni dato real en el repo: es público.
- Y tiene que seguir público: Vercel (plan Hobby) bloquea la publicación de un repo
  privado cuando los commits tienen coautores. Si se vuelve privado, la web deja de
  actualizarse sin ningún error en el CI.
- Commits `tipo(ámbito): título` de hasta 72 caracteres
  (`node scripts/verificar-commits.mjs`). A main solo se llega por PR desde develop.
- Colores, tamaños y radios salen de las variables de `src/index.css`; íconos de
  `lucide-react` con la clase `icono`, nunca emojis.
- La interfaz se está pasando a shadcn/ui (`SHADCN_MIGRATION.md`): lo nuevo usa las piezas
  de `src/componentes/ui`, y a `src/estilos/legado.css` no se le agregan reglas.
- Reusar los componentes que ya existen (`Modal`, `SelectConAlta`, `ComboEquipo`,
  `ComboEquipoIt`, `MenuDesplegable`) antes de crear otros. Un buscador nuevo se arma
  sobre `BuscadorConLista`, que ya resuelve el teclado y la pistola de QR.
- Una pantalla se arma con las piezas de `Pagina`, `TablaTarjetas`, `Campos`, `Datos` y `Pestanas`
  (`src/componentes`); cuál va en cada caso está en `SHADCN_MIGRATION.md`, «El patrón de
  una pantalla».
- Para preguntar, `confirmar()` y `pedirTexto()` de `src/lib/confirmar.ts`; nunca
  `confirm()` ni `prompt()` del navegador.
- Que funcione en el celular: botones fáciles de tocar y sin scroll horizontal.

## Verificar un cambio

`pnpm run build`, `pnpm test` (vitest) y `pnpm run lint`. Se instala con pnpm, no con npm.

## Al revisar un PR

Importan sobre todo: pantallas que se rompen o quedan vacías ante un error de la API,
permisos (un botón que aparece para quien no puede usarlo), contraseñas que se muestran
sin pasar por el pedido registrado, y lo que deje de funcionar en el celular.
