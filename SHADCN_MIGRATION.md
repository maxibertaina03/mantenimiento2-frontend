# Migración a shadcn/ui

**Estado:** plan aprobado el 30/12/2026. Fases 0 a 4 terminadas en las ramas `shadcn-react-19`, `shadcn-base`, `shadcn-piezas` y `shadcn-menu`, sin publicar. **Avance estimado: 38 %**: el menú, el ingreso, las ventanas, los buscadores, los menús y las confirmaciones ya usan shadcn/ui en todo el sistema; las pantallas siguen con sus propios botones, campos y tablas.

Punto de partida: `develop` en `3960a7e` (versión 1.31.2).

## 1. Diagnóstico

- **Base técnica:** React 18.3, TypeScript 5, Vite 7, React Router 7, React Query 5 y Clerk. Sin Tailwind, Radix, Base UI, React Hook Form ni Zod.
- **Tamaño:** 25 páginas y 100 archivos `.tsx` más (componentes y arranque): unas 27.000 líneas sin contar tests.
- **Interfaz:** toda propia, hecha con HTML nativo y clases de `src/index.css` (5.903 líneas, 563 clases).
- **Bibliotecas visuales:** `lucide-react` (íconos; es la misma que usa shadcn/ui), `recharts` (un solo componente), `@dnd-kit/core` (el tablero) y `UserButton`/`SignIn` de Clerk.
- **Diseño:** los colores, tamaños, radios y sombras ya salen de variables CSS. Es una buena base: esos valores se pueden pasar al tema de shadcn/ui.
- **Separación:** los datos están en `src/api`, la lógica en `src/lib` y los tipos en `src/tipos`. La migración no toca esas carpetas, salvo que una fase lo justifique.

### Qué hay para reemplazar

| Elemento nativo | Cantidad | Pieza de shadcn/ui |
|---|--:|---|
| `<button>` | 447 | Button |
| `<input>` | 153 | Input, Checkbox (26), Radio Group (7) |
| `<select>` | 87 | Native Select o Combobox |
| `<textarea>` | 20 | Textarea |
| `<table>` | 28 | Table (21 se vuelven tarjetas en el celular) |
| `<Modal>` propio | 65 usos en 49 archivos | Dialog |
| `<label>` | 252 | Field y Label |
| `<details>` | 5 | Collapsible |
| `confirm()` y `prompt()` del navegador | 30 | Alert Dialog |
| `style={{…}}` | 68 | Clases y tokens |

### Duplicados e inconsistencias

- **Pestañas:** al menos cuatro estilos (`pestanas-equipo`, `solapa`, `pestanias-clasificacion`, `chip-periodo`). Pasan a Tabs o Toggle Group.
- **Buscadores con lista:** cinco combos con la misma estructura (`Combo*`). Pasan a una sola base, y cada uno conserva su búsqueda y su escaneo.
- **Etiquetas QR:** tres componentes parecidos (`EtiquetasQr*`). Candidatos a compartir una base; se confirma al llegar.
- **Listas de catálogo:** cinco pantallas de alta y baja parecidas (categorías, estanterías, unidades, tipos, catálogos). Misma situación.
- **Obsoletos:** ninguno. Todos los `.tsx` están en uso, así que hoy no hay nada en «Eliminar». `MenuDesplegable` y `BadgeMovimiento` se borran cuando nadie los importe.
- **Cuidado con el CSS:** 49 clases no aparecen escritas en el código, pero muchas se arman en el momento (`estado-${…}`). No se borran sin comprobarlo una por una.

## 2. Hallazgos que condicionan el plan

1. **Hay que pasar a React 19 antes.** Las piezas actuales de shadcn/ui reciben `ref` como una propiedad más. En React 18 esa referencia se pierde, y los menús y globos que se abren desde un botón pueden fallar o ubicarse mal. Las dependencias actuales declaran compatibilidad con React 19.
2. **El CSS actual le gana a Tailwind.** Los estilos fuera de una capa (`@layer`) siempre pisan a los que están adentro. `index.css` tiene que ir en una capa propia, entre la base y las utilidades de Tailwind. De paso hay que revisar sus 5 `!important`, porque dentro de las capas el orden se invierte.
3. **Celulares y tablets viejos.** Tailwind 4 pide Chrome 111, Safari 16.4 o Firefox 128 en adelante. En algo anterior, el sistema se vería roto. En la planta se usan Samsung A14 y otros más viejos: con Chrome actualizado alcanza desde **Android 7**. Android 6 se quedó en Chrome 106 y no llega.
4. **`vite.config.js` está en el repo al lado de `vite.config.ts`.** Lo genera `tsc -b`, y Vite lee primero el `.js`. Al agregar Tailwind hay que regenerarlo; si no, `pnpm dev` y los tests usan la configuración vieja.
5. **`Modal` tiene reglas propias.** No se cierra con Escape ni tocando afuera, porque los usuarios perdían órdenes a medio cargar. El Dialog estándar sí se cierra: hay que desactivarlo y conservar la pregunta.
6. **Los combos leen QR con pistola.** Frenan el Enter final para no guardar una orden a medias. El Combobox usa Enter para elegir: es el punto más delicado de la fase 3.
7. **La impresión depende de clases** (`.sidebar`, `.btn`, `.no-imprimir`, `.solo-imprimir`). Al cambiarlas, el calendario en papel puede salir con botones o con el menú.
8. **shadcn/ui no trae tablas que se vuelvan tarjetas.** Hoy 21 lo hacen en el celular. Hace falta una composición propia sobre Table.

## 3. Decisiones (aprobadas el 30/12/2026)

| Tema | Propuesta | Motivo |
|---|---|---|
| Base de las piezas | **Base UI**, una de las tres que ofrece shadcn/ui | Su Combobox oficial ya está hecho con Base UI. Con Radix quedarían dos bibliotecas |
| Ubicación | `src/componentes/ui`, configurada en `components.json` | Respeta las carpetas en español |
| Desplegables | **Native Select** para listas cortas y Combobox para las largas | Es una pieza oficial, abre el selector del teléfono y conserva los tests (51 usan `selectOptions`) |
| Fechas (20 campos) | Input de tipo fecha | El selector del teléfono es más cómodo, y evita `react-day-picker` y `date-fns` |
| Formularios | Field con el estado y las validaciones actuales | React Hook Form y Zod no se usan: sumarlos sería reescribir la lógica |
| Tablas | Table, sin TanStack Table | El orden, los filtros y las páginas ya funcionan sin él; no aportaría nada nuevo |
| Avisos | Alert, como hoy; sin Sonner | No hay avisos flotantes. Sería una función nueva, a decidir aparte |
| Modo oscuro | Tokens preparados, sin activarlo | Hoy no existe, y duplicaría la revisión visual |
| Clerk, papel, PDF y logo | Se mantienen | No son piezas de interfaz reemplazables |

Quedan **sin uso previsto** por no tener equivalente en el sistema: Context Menu, Menubar, Navigation Menu, Avatar, Accordion, Drawer, Calendar y Date Picker. Se suman solo si aparece un caso.

### Dependencias

| Paquete | Para qué | Fase |
|---|---|--:|
| `react`, `react-dom`, `react-is` 19.3 y sus tipos | Requisito de las piezas | 1 |
| `tailwindcss`, `@tailwindcss/vite` 4.3 | Estilos | 2 |
| `@base-ui/react` 1.10 | Comportamiento y accesibilidad | 2 |
| `class-variance-authority`, `cn`, `tw-animate-css` | Variantes, unión de clases y animaciones | 2 |
| `shadcn` 4.24 | Agregar piezas. Se corre con `npx` y no queda instalado; sus variantes están en `src/estilos/variantes.css` | — |

`cn` es un paquete del autor de shadcn (`shadcn-ui/cn`). Todas pasan por la revisión de scripts de instalación que ya tiene el repo. `recharts` ya está.

## 4. Fases

Cada fase va en su propio PR, con versión y publicación, y se puede volver atrás sin tocar las demás. Mientras dure la migración conviven los dos estilos: para que no se note, las piezas nuevas y las viejas leen los mismos tokens desde la fase 2.

| Fase | Contenido | Archivos | Líneas | Complejidad | Riesgo |
|--:|---|--:|--:|---|---|
| 0 | Preparación: decisiones, equipos de la planta y capturas de referencia | — | — | Baja | Bajo |
| 1 | React 19 | 2 + configuración | 314 | Media | Medio |
| 2 | Tailwind, shadcn/ui, tokens y aspecto nuevo | configuración + `index.css` | — | Alta | Alto |
| 3 | Piezas compartidas | 16 | 1.768 | Alta | Alto |
| 4 | Menú, acceso y pantalla de error | 8 | 727 | Media | Medio |
| 5 | Informática y administración (piloto) | 12 | 2.798 | Media | Bajo |
| 6 | Compras y proveedores | 12 | 3.936 | Alta | Alto |
| 7 | Pañol | 16 | 4.155 | Alta | Alto |
| 8 | Equipos y sectores | 22 | 5.221 | Alta | Medio |
| 9 | Hoy, calendario, órdenes de trabajo, solicitudes y pendientes | 27 | 7.080 | Muy alta | Alto |
| 10 | Informes | 10 | 1.156 | Media | Bajo |
| 11 | Cierre: borrar el CSS viejo, manual y documentación | `index.css` + docs | 5.903 de CSS | Media | Medio |

La fase 9 se parte en dos PR: 9a (Hoy, calendario y pendientes) y 9b (órdenes de trabajo, solicitudes y services).

## 5. Detalle de cada fase

### Fase 0: Preparación

- **Archivos:** Ninguno del código.
- **Cambios:** Confirmar las decisiones de la sección 3. Ver navegador y versión de los celulares y tablets. Sacar capturas de las 25 páginas en computadora y celular con la copia local.
- **Dependencias:** Ninguna.
- **Riesgos:** Encontrar un equipo que no llegue a Chrome 111 o Safari 16.4.
- **Terminada cuando:** Decisiones confirmadas, equipos revisados y capturas guardadas fuera del repo (tienen datos reales).

### Fase 1: React 19

- **Archivos:** `package.json`, `pnpm-lock.yaml`, `src/main.tsx` y los archivos que marque TypeScript (ya se vio `JSX.Element` en `InformesPage.test.tsx`).
- **Cambios:** Subir React y sus tipos, sin cambios visuales.
- **Dependencias:** React 19.3.
- **Riesgos:** Diferencias en efectos, tests o Clerk.
- **Terminada cuando:** Todo verde e inicio de sesión probado con Clerk real.

### Fase 2: Base y aspecto

- **Archivos:** `vite.config.ts` y `.js`, `components.json`, `src/index.css`, `src/componentes/ui/*`, `CLAUDE.md` y `.eslintrc.cjs` si hace falta.
- **Cambios:** Instalar con la herramienta oficial, poner el CSS actual en su capa, unir los tokens y definir el aspecto nuevo (paleta, radios, sombras y foco). Se aprueba antes con una muestra de dos pantallas.
- **Dependencias:** Tailwind, Base UI y auxiliares.
- **Riesgos:** La base de Tailwind saca márgenes, bordes y viñetas que hoy pone el navegador.
- **Terminada cuando:** Las 25 páginas comparadas con las capturas; impresión y celular revisados; peso del CSS anotado.

### Fase 3: Piezas compartidas

- **Archivos:** `componentes/AccionesFila`, `componentes/BadgeMovimiento`, `componentes/CampoNumero`, `componentes/ComboEquipo`, `componentes/ComboEquipoIt`, `componentes/ComboEquipoItParaTrabajo`, `componentes/ComboMaterial`, `componentes/ComboProveedor`, `componentes/Estados`, `componentes/MenuDesplegable`, `componentes/Modal`, `componentes/SelectConAlta`, `componentes/SelectorArchivo`, `componentes/SelectorCatalogo`, `componentes/SelectorDias`, `componentes/VisorFoto`. Nuevos: `Confirmar` (reemplaza `confirm` y `prompt`) y la tabla que se vuelve tarjetas.
- **Cambios:** Cambiar por dentro y mantener las mismas propiedades, para que las pantallas mejoren sin editarlas.
- **Dependencias:** Ninguna nueva.
- **Riesgos:** Modales uno sobre otro, foco y teclado en el celular, escaneo con pistola. `Modal.test` busca clases CSS y hay que adaptarlo.
- **Terminada cuando:** Reglas de `Modal` y escaneo cubiertas por tests; prueba a mano con la pistola.

### Fase 4: Menú, acceso y error

- **Archivos:** `componentes/Layout`, `componentes/LogoLasTres`, `componentes/PanelLogo`, `componentes/PantallaConError`, `componentes/PantallaLogin`, `componentes/ProveedorToken`, `componentes/RutaConPermiso`, `componentes/VersionSistema`.
- **Cambios:** Sidebar en la computadora y Sheet en el celular; se conserva la barra inferior, las secciones que recuerdan si estaban abiertas y la precarga.
- **Dependencias:** Ninguna nueva.
- **Riesgos:** Opciones que aparezcan sin permiso; la impresión oculta `.sidebar`.
- **Terminada cuando:** Menú revisado con cada rol, en computadora y celular.

### Fase 5: Informática y administración

- **Archivos:** `componentes/AccionesCredencial`, `componentes/CredencialesDelEquipo`, `componentes/EtiquetasQrEquiposIt`, `componentes/FormularioCredencial`, `componentes/ImportarEquipos`, `componentes/equiposIt/ModalAltaEquipo`, `componentes/equiposIt/ModalAsignar`, `componentes/equiposIt/ModalDetalleEquipo`, `paginas/CredencialesPage`, `paginas/EquiposItPage`, `paginas/PermisosPage`, `paginas/UsuariosPage`.
- **Cambios:** Primer módulo completo. Fija el patrón de página, formulario y tabla para los demás.
- **Dependencias:** Ninguna nueva.
- **Riesgos:** Una contraseña visible sin pasar por el pedido registrado.
- **Terminada cuando:** El patrón queda escrito acá y lo aprobás antes de seguir.

### Fase 6: Compras y proveedores

- **Archivos:** `componentes/ComprobantesOrden`, `componentes/ContactoProveedor`, `componentes/EnviarOrden`, `componentes/ordenesCompra/DevolverMercaderia`, `componentes/ordenesCompra/ModalDetalleOrden`, `componentes/ordenesCompra/ModalNuevaOrden`, `componentes/ordenesCompra/PreciosDesdeFactura`, `componentes/ordenesCompra/RecibirMercaderia`, `componentes/ordenesCompra/ReclamarFaltante`, `paginas/OrdenesCompraPage`, `paginas/PreciosFacturaPage`, `paginas/ProveedoresPage`.
- **Cambios:** Aplicar el patrón y partir los modales grandes sin cambiar su lógica.
- **Dependencias:** Ninguna nueva.
- **Riesgos:** Totales, recepción en partes y lectura de facturas.
- **Terminada cuando:** Circuito completo en local: crear, emitir, recibir en partes y devolver.

### Fase 7: Pañol

- **Archivos:** `componentes/CategoriasMaterial`, `componentes/ElegirColumnas`, `componentes/EquiposDeMaterial`, `componentes/EstanteriasMaterial`, `componentes/EtiquetasQrMateriales`, `componentes/FiltrosMateriales`, `componentes/FormularioMaterial`, `componentes/FotoMaterial`, `componentes/NuevoMaterialRapido`, `componentes/UnidadesMedida`, `paginas/InventarioPage`, `paginas/MaterialDetallePage`, `paginas/MaterialesPage`, `paginas/MovimientosPage`, `paginas/NuevoMovimientoPage`, `paginas/TomaInventarioPage`.
- **Cambios:** Aplicar el patrón; conservar filtros y página en la dirección.
- **Dependencias:** Ninguna nueva.
- **Riesgos:** Movimientos de stock y conteo escaneando desde el celular.
- **Decidido:** en la lista de materiales, los cuatro íconos en la computadora y un menú «⋯» en el celular.
- **Terminada cuando:** Entrada, salida, corrección y toma de inventario probadas en local.

### Fase 8: Equipos y sectores

- **Archivos:** `componentes/CargarFotosPlanta`, `componentes/CatalogosEquipo`, `componentes/ComponentesEquipo`, `componentes/EtiquetasQr`, `componentes/FormularioEquipo`, `componentes/FotoEquipo`, `componentes/ImportarEquiposPlanta`, `componentes/MandarAServicioExterno`, `componentes/ManualesEquipo`, `componentes/OrdenATaller`, `componentes/OtrasFotosEquipo`, `componentes/PlanesEquipo`, `componentes/RepuestosEquipo`, `componentes/ResponsablesEquipo`, `componentes/StickerHerramientas`, `componentes/TiposEquipo`, `componentes/TrabajosDelEquipo`, `componentes/VolvioDelTaller`, `paginas/EquipoPage`, `paginas/EquiposPage`, `paginas/SectorPage`, `paginas/SectoresPage`.
- **Cambios:** Aplicar el patrón; conservar el modo «al pie de la máquina».
- **Dependencias:** Ninguna nueva.
- **Riesgos:** Fotos, QR y muchas pestañas en pantallas chicas.
- **Terminada cuando:** Ficha abierta desde un QR y mandada a un taller en local.

### Fase 9: Trabajo diario

- **Archivos:** `componentes/AtajosRepuestos`, `componentes/CalendarioImpreso`, `componentes/CompletarTarea`, `componentes/ElegirImpresion`, `componentes/ElegirSectores`, `componentes/EnviarOrdenTrabajo`, `componentes/HacerTareas`, `componentes/MasDatosTrabajo`, `componentes/MisOrdenesDeHoy`, `componentes/MisTareasDeHoy`, `componentes/NuevaTarea`, `componentes/PostergarTarea`, `componentes/RegistrarTrabajoEquipo`, `componentes/RutinasDeTareas`, `componentes/ServiceATaller`, `componentes/VenceManana`, `componentes/calendario/TableroTareas`, `componentes/ordenesTrabajo/ModalDetalleOrden`, `componentes/ordenesTrabajo/ModalNuevaOrden`, `componentes/solicitudes/DetalleSolicitud`, `componentes/solicitudes/NuevaSolicitud`, `paginas/CalendarioPage`, `paginas/InicioPage`, `paginas/OrdenesTrabajoPage`, `paginas/PendientesPage`, `paginas/ServiciosPage`, `paginas/SolicitudesPage`.
- **Cambios:** Aplicar el patrón. La grilla del calendario, el arrastre y el papel siguen propios.
- **Dependencias:** Ninguna nueva.
- **Riesgos:** Es lo que más se usa en la planta, y la impresión del calendario.
- **Terminada cuando:** Circuito de una tarea y de una orden en el celular; calendario impreso por semana y por mes.

### Fase 10: Informes

- **Archivos:** `componentes/informes/GastoPorMaterial`, `componentes/informes/GraficoSerie`, `componentes/informes/PestanaCompras`, `componentes/informes/PestanaPanol`, `componentes/informes/PestanaPersonal`, `componentes/informes/PestanaTrabajos`, `componentes/informes/SelectorPeriodo`, `componentes/informes/piezas`, `paginas/InformesPage`, `paginas/MisResultadosPage`.
- **Cambios:** Table, Card y Chart.
- **Dependencias:** Ninguna nueva.
- **Riesgos:** Los colores de los gráficos.
- **Terminada cuando:** Mismos números que antes en cada pestaña.

### Fase 11: Cierre

- **Archivos:** `src/index.css`, `docs/manual` (y sus capturas), `CLAUDE.md`, y `docs/sistema.md` en el repo de la API.
- **Cambios:** Borrar las clases sin uso, dejar solo tokens e impresión, y actualizar el manual.
- **Dependencias:** Se quita lo que haya quedado sin uso.
- **Riesgos:** Borrar una clase que se arma en el momento.
- **Terminada cuando:** Sin clases huérfanas ni controles nativos fuera de `ui/`; una regla de ESLint lo cuida.

### El patrón de una pantalla (fase 5)

Las fases 6 a 10 arman sus pantallas con estas piezas, de `src/componentes`. Se eligen por lo que hacen, no por cómo se ven; si falta una, se agrega ahí y no en la pantalla.

| Parte | Pieza | Archivo |
|---|---|---|
| Título, aclaración y botones | `CabeceraPagina`; el botón principal, al final. En una ficha, `volver` lleva al listado e `insignia` muestra el estado; `imagen`, la foto | `Pagina` |
| Números de arriba | `Resumen` | `Pagina` |
| Buscador y filtros | `BarraFiltros` con `CampoBuscar`; en el celular los filtros quedan detrás de un botón que dice cuántos hay puestos | `Pagina` |
| Listado | `TablaTarjetas`, `Fila`, `CeldaTitulo`, `Celda` y `CeldaAcciones` | `TablaTarjetas` |
| Acciones de una fila | `AccionesFila` dentro de `CeldaAcciones`. Con tres o más, `menuEnTarjeta` y `menu`: en el celular quedan en un «⋯» | `AccionesFila` |
| Páginas | `Paginacion`; con una sola no aparece | `Pagina` |
| Interior de una ventana | `Modal` > `CuerpoVentana` (con `onEnviar` es un formulario) > campos > `AccionesVentana` | `Campos` |
| Campo | `Campo`: ata etiqueta, ayuda y error al control | `Campos` |
| Campo que ya dice qué es | `CampoCompuesto`, para `SelectConAlta` y los buscadores | `Campos` |
| Sí o no | `Casilla` | `Campos` |
| Varios campos por fila | `GrillaCampos` | `Campos` |
| Ficha | `Datos` y `Dato`; un dato vacío no se muestra | `Datos` |
| Lista corta | `Lista` y `Renglon` | `Datos` |
| Números en una línea | `Cifras` | `Datos` |
| Ítem de una lista que se administra | `RenglonCatalogo`: desactivar y, si no se usa, eliminar | `RenglonCatalogo` |
| Correo o dirección web | `Correo` y `TextoOEnlace` | `Datos` |
| Filtros a un toque | `Atajos` | `Pagina` |
| Pestañas | `Pestanas`; con una sola no aparecen. `alerta` pone la cuenta en ámbar | `Pestanas` |
| Un paso adentro de una ventana | `Recuadro` y, al final, `Acciones` | `Campos` |
| Botón que pide un archivo | `BotonArchivo`; si es lo principal de la ventana, `SelectorArchivo` | `BotonArchivo` |
| A quién se le mandó | `ListaEnvios` | `ListaEnvios` |
| Aclaración, subtítulo, aviso | `Nota`, `TituloSeccion`, `Alert` (`role="note"` si no es una novedad) | `Campos`, `Pagina`, `ui` |

Reglas:

- **Tabla o tarjetas según el lugar, no según la pantalla:** `TablaTarjetas` cambia cuando tiene menos de 768 px para ella. Con el menú al costado, eso alcanza a las tablets. Con `angosta` aguanta hasta 576 px: es para las tablas de una ventana.
- **Celular:** todo lo que se toca mide 44 px o más, y los botones de una ventana quedan pegados abajo.
- **`data-slot` en lo propio:** un `h2`, `p`, `ul`, `a` o un `div` con borde lo necesita para no heredar los estilos viejos.
- **Barra de guardar:** la de una pantalla larga lleva `data-slot="barra-guardar"`; sin eso, `Layout` no la deja quedar pegada.
- **Orden de los botones:** lo que borra, a la izquierda; después cancelar o cerrar, y al final el principal.

### Control común a todas las fases

1. `pnpm run build` (incluye TypeScript), `pnpm run lint` sin avisos nuevos y `pnpm test`.
2. Rutas, permisos, formularios, y estados de carga, error y vacío de lo que se tocó.
3. Capturas en computadora y en celular (360 px) contra las de referencia.
4. Teclado: Tab, Enter, Escape y foco visible.
5. Actualizar este documento y `CHANGELOG.md`.

Los tests se adaptan solo cuando buscan una clase o estructura que cambió. Si falla uno de comportamiento, se corrige el componente.

## 6. Estimación

Unas 6 a 10 horas de trabajo de Claude en total, como cálculo aproximado: se corrige con lo que lleven las fases 1 a 3. Aparte va la revisión de cada fase por una persona, que es lo que marca el ritmo. Las fases 6, 7 y 9 conviene publicarlas en un momento tranquilo de la planta.

## 7. Punto de partida para comparar

| Control | Resultado |
|---|---|
| Tests | 737 pasan en 80 archivos (29/12, corridos en dos mitades) |
| ESLint | 0 errores y 8 avisos |
| Build | Compila (`vite build`, 30/12) |
| CSS | 95,3 kB (18,3 kB comprimido) |
| JS, archivo más grande | 373 kB (126 kB comprimido) |

El 29/12 una corrida completa dejó 6 archivos de tests sin ejecutar; repetida en dos mitades pasó todo. En la fase 2 se repitió con un archivo: Vitest no llegó a arrancar el proceso porque la computadora estaba saturada. No es un test que falle. Con `pnpm test --maxWorkers=4` corren los 80 archivos en 2 minutos; hay que mirar siempre que el total sea 80.

## 8. Inventario

125 archivos `.tsx` (sin tests): **2 se reemplazan, 114 se adaptan, 9 se mantienen y ninguno se elimina hoy.** «Usos» cuenta los archivos que lo importan. «Adaptar» quiere decir que conserva su lógica y cambia sus controles.

| Archivo | Líneas | Usos | Botones | Campos | Select | Tablas | Situación | Fase | Pieza de shadcn/ui |
|---|--:|--:|--:|--:|--:|--:|---|--:|---|
| `App.tsx` | 238 | 1 | 0 | 0 | 0 | 0 | Mantener | 1 | Rutas y permisos: no se toca |
| `componentes/AccionesCredencial.tsx` | 342 | 2 | 8 | 5 | 0 | 0 | Adaptar | 5 | Button, Dialog; el registro de quién mira no se toca |
| `componentes/AccionesFila.tsx` | 109 | 9 | 4 | 0 | 0 | 0 | Adaptar | 3 | Button (ícono) + Tooltip |
| `componentes/AtajosRepuestos.tsx` | 69 | 2 | 1 | 0 | 0 | 0 | Adaptar | 9 | Button |
| `componentes/BadgeMovimiento.tsx` | 12 | 2 | 0 | 0 | 0 | 0 | Reemplazar | 3 | Badge con variantes |
| `componentes/CalendarioImpreso.tsx` | 260 | 2 | 0 | 0 | 0 | 0 | Mantener | 9 | Diseño para papel, en milímetros |
| `componentes/CampoNumero.tsx` | 71 | 19 | 0 | 1 | 0 | 0 | Adaptar | 3 | Input; conserva la lógica del texto a medio escribir |
| `componentes/CargarFotosPlanta.tsx` | 249 | 1 | 3 | 2 | 0 | 0 | Adaptar | 8 | Progress |
| `componentes/CatalogosEquipo.tsx` | 310 | 1 | 8 | 2 | 1 | 0 | Adaptar | 8 | Tabs, Table, AlertDialog |
| `componentes/CategoriasMaterial.tsx` | 186 | 1 | 4 | 2 | 0 | 1 | Adaptar | 7 | Table, AlertDialog |
| `componentes/ComboEquipo.tsx` | 175 | 5 | 3 | 1 | 0 | 0 | Adaptar | 3 | Combobox con foto; conserva escaneo |
| `componentes/ComboEquipoIt.tsx` | 126 | 3 | 2 | 1 | 0 | 0 | Adaptar | 3 | Combobox; conserva escaneo |
| `componentes/ComboEquipoItParaTrabajo.tsx` | 134 | 1 | 1 | 1 | 0 | 0 | Adaptar | 3 | Combobox |
| `componentes/ComboMaterial.tsx` | 187 | 6 | 2 | 1 | 0 | 0 | Adaptar | 3 | Combobox; conserva escaneo QR y «Crear material» |
| `componentes/ComboProveedor.tsx` | 86 | 8 | 2 | 1 | 0 | 0 | Adaptar | 3 | Combobox |
| `componentes/CompletarTarea.tsx` | 170 | 1 | 4 | 1 | 0 | 0 | Adaptar | 9 | Field, Textarea |
| `componentes/ComponentesEquipo.tsx` | 295 | 1 | 11 | 3 | 0 | 0 | Adaptar | 8 | Item, Button |
| `componentes/ComprobantesOrden.tsx` | 175 | 1 | 3 | 1 | 1 | 0 | Adaptar | 6 | Item, AlertDialog |
| `componentes/ContactoProveedor.tsx` | 100 | 3 | 3 | 2 | 0 | 0 | Adaptar | 6 | Field, Input |
| `componentes/CredencialesDelEquipo.tsx` | 107 | 1 | 2 | 0 | 0 | 0 | Adaptar | 5 | Item, Button |
| `componentes/ElegirColumnas.tsx` | 195 | 4 | 5 | 1 | 0 | 1 | Adaptar | 7 | Dialog, Checkbox |
| `componentes/ElegirImpresion.tsx` | 108 | 1 | 2 | 3 | 1 | 0 | Adaptar | 9 | Radio Group, Checkbox |
| `componentes/ElegirSectores.tsx` | 70 | 2 | 1 | 0 | 1 | 0 | Adaptar | 9 | Badge, Native Select |
| `componentes/EnviarOrden.tsx` | 268 | 1 | 7 | 0 | 0 | 0 | Adaptar | 6 | Dialog, Button |
| `componentes/EnviarOrdenTrabajo.tsx` | 208 | 3 | 4 | 0 | 0 | 0 | Adaptar | 9 | Dialog, Button |
| `componentes/EquiposDeMaterial.tsx` | 67 | 1 | 0 | 0 | 0 | 0 | Adaptar | 7 | Item |
| `componentes/Estados.tsx` | 59 | 89 | 1 | 0 | 0 | 0 | Adaptar | 3 | Alert, Spinner, Empty (misma interfaz para sus 89 usos) |
| `componentes/EstanteriasMaterial.tsx` | 131 | 1 | 4 | 1 | 0 | 0 | Adaptar | 7 | Item, AlertDialog |
| `componentes/EtiquetasQr.tsx` | 190 | 1 | 2 | 1 | 1 | 0 | Adaptar | 8 | Dialog, Checkbox |
| `componentes/EtiquetasQrEquiposIt.tsx` | 180 | 1 | 2 | 1 | 1 | 0 | Adaptar | 5 | Dialog, Checkbox |
| `componentes/EtiquetasQrMateriales.tsx` | 195 | 1 | 2 | 1 | 1 | 0 | Adaptar | 7 | Dialog, Checkbox |
| `componentes/FiltrosMateriales.tsx` | 190 | 1 | 1 | 2 | 6 | 0 | Adaptar | 7 | Native Select, Input, Checkbox |
| `componentes/FormularioCredencial.tsx` | 235 | 2 | 2 | 6 | 0 | 0 | Adaptar | 5 | Field, Input, Textarea |
| `componentes/FormularioEquipo.tsx` | 285 | 2 | 2 | 6 | 4 | 0 | Adaptar | 8 | Field, Input, Native Select |
| `componentes/FormularioMaterial.tsx` | 241 | 2 | 5 | 2 | 3 | 0 | Adaptar | 7 | Field, Input, Native Select |
| `componentes/FotoEquipo.tsx` | 72 | 1 | 0 | 0 | 0 | 0 | Adaptar | 8 | Button |
| `componentes/FotoMaterial.tsx` | 86 | 1 | 1 | 0 | 0 | 0 | Adaptar | 7 | Button, AlertDialog |
| `componentes/HacerTareas.tsx` | 220 | 5 | 5 | 0 | 0 | 0 | Adaptar | 9 | Dialog, Progress |
| `componentes/ImportarEquipos.tsx` | 263 | 1 | 3 | 0 | 0 | 2 | Adaptar | 5 | Dialog, Table |
| `componentes/ImportarEquiposPlanta.tsx` | 270 | 1 | 3 | 1 | 0 | 1 | Adaptar | 8 | Dialog, Table |
| `componentes/Layout.tsx` | 386 | 1 | 3 | 0 | 0 | 0 | Adaptar | 4 | Sidebar + Sheet (celular); la barra inferior sigue propia |
| `componentes/LogoLasTres.tsx` | 71 | 3 | 0 | 0 | 0 | 0 | Mantener | 4 | SVG de la marca |
| `componentes/MandarAServicioExterno.tsx` | 180 | 1 | 5 | 2 | 1 | 0 | Adaptar | 8 | Field, Native Select |
| `componentes/ManualesEquipo.tsx` | 170 | 1 | 3 | 1 | 0 | 0 | Adaptar | 8 | Item, AlertDialog |
| `componentes/MasDatosTrabajo.tsx` | 120 | 3 | 1 | 1 | 1 | 0 | Adaptar | 9 | Collapsible, Field |
| `componentes/MenuDesplegable.tsx` | 91 | 2 | 2 | 0 | 0 | 0 | Reemplazar | 3 | Dropdown Menu |
| `componentes/MisOrdenesDeHoy.tsx` | 127 | 1 | 3 | 0 | 0 | 0 | Adaptar | 9 | Item, Button |
| `componentes/MisTareasDeHoy.tsx` | 284 | 1 | 7 | 0 | 0 | 0 | Adaptar | 9 | Item, Button |
| `componentes/Modal.tsx` | 169 | 49 | 3 | 0 | 0 | 0 | Adaptar | 3 | Dialog + AlertDialog; conserva «solo se sale a propósito» |
| `componentes/NuevaTarea.tsx` | 222 | 1 | 4 | 3 | 1 | 0 | Adaptar | 9 | Field, Input |
| `componentes/NuevoMaterialRapido.tsx` | 230 | 1 | 6 | 2 | 2 | 0 | Adaptar | 7 | Field, Input |
| `componentes/OrdenATaller.tsx` | 138 | 1 | 4 | 0 | 0 | 0 | Adaptar | 8 | Dialog, Checkbox |
| `componentes/OtrasFotosEquipo.tsx` | 238 | 1 | 5 | 2 | 0 | 0 | Adaptar | 8 | Button, AlertDialog |
| `componentes/PanelLogo.tsx` | 78 | 2 | 2 | 0 | 0 | 0 | Adaptar | 4 | Dialog para ampliar |
| `componentes/PantallaConError.tsx` | 48 | 1 | 1 | 0 | 0 | 0 | Adaptar | 4 | Alert + Button |
| `componentes/PantallaLogin.tsx` | 68 | 1 | 1 | 0 | 0 | 0 | Adaptar | 4 | Card; el formulario es de Clerk |
| `componentes/PlanesEquipo.tsx` | 305 | 3 | 5 | 5 | 0 | 0 | Adaptar | 8 | Badge, Field, AlertDialog |
| `componentes/PostergarTarea.tsx` | 106 | 5 | 2 | 2 | 0 | 0 | Adaptar | 9 | Field, Input |
| `componentes/ProveedorToken.tsx` | 14 | 1 | 0 | 0 | 0 | 0 | Mantener | 4 | Sesión: no tiene interfaz |
| `componentes/RegistrarTrabajoEquipo.tsx` | 279 | 4 | 4 | 3 | 2 | 0 | Adaptar | 9 | Field, Input |
| `componentes/RepuestosEquipo.tsx` | 321 | 1 | 7 | 2 | 0 | 0 | Adaptar | 8 | Item, Input, AlertDialog |
| `componentes/ResponsablesEquipo.tsx` | 222 | 1 | 5 | 2 | 0 | 0 | Adaptar | 8 | Item, AlertDialog |
| `componentes/RutaConPermiso.tsx` | 36 | 1 | 0 | 0 | 0 | 0 | Mantener | 4 | Permisos: no se toca |
| `componentes/RutinasDeTareas.tsx` | 150 | 1 | 3 | 4 | 1 | 0 | Adaptar | 9 | Item, Field |
| `componentes/SelectConAlta.tsx` | 135 | 2 | 2 | 1 | 1 | 0 | Adaptar | 3 | Native Select + Input + Button |
| `componentes/SelectorArchivo.tsx` | 126 | 5 | 1 | 2 | 0 | 0 | Adaptar | 3 | Button + Input de archivo |
| `componentes/SelectorCatalogo.tsx` | 151 | 2 | 3 | 1 | 1 | 0 | Adaptar | 3 | Native Select + Input |
| `componentes/SelectorDias.tsx` | 79 | 2 | 3 | 0 | 0 | 0 | Adaptar | 3 | Toggle Group |
| `componentes/ServiceATaller.tsx` | 97 | 1 | 2 | 0 | 1 | 0 | Adaptar | 9 | Field, Native Select |
| `componentes/StickerHerramientas.tsx` | 73 | 1 | 0 | 0 | 0 | 0 | Mantener | 8 | Dibujo propio |
| `componentes/TiposEquipo.tsx` | 218 | 1 | 4 | 4 | 0 | 1 | Adaptar | 8 | Table, AlertDialog |
| `componentes/TrabajosDelEquipo.tsx` | 211 | 2 | 2 | 0 | 0 | 0 | Adaptar | 8 | Item, Badge |
| `componentes/UnidadesMedida.tsx` | 273 | 1 | 7 | 2 | 1 | 1 | Adaptar | 7 | Table, AlertDialog |
| `componentes/VenceManana.tsx` | 112 | 1 | 2 | 0 | 0 | 0 | Adaptar | 9 | Alert |
| `componentes/VersionSistema.tsx` | 26 | 1 | 0 | 0 | 0 | 0 | Mantener | 4 | Texto; solo clases |
| `componentes/VisorFoto.tsx` | 58 | 3 | 1 | 0 | 0 | 0 | Adaptar | 3 | Dialog a pantalla completa |
| `componentes/VolvioDelTaller.tsx` | 117 | 2 | 2 | 2 | 0 | 0 | Adaptar | 8 | Field, Input |
| `componentes/calendario/TableroTareas.tsx` | 528 | 1 | 3 | 1 | 1 | 0 | Adaptar | 9 | Card; el arrastre (dnd-kit) no se toca |
| `componentes/equiposIt/ModalAltaEquipo.tsx` | 361 | 1 | 2 | 11 | 4 | 0 | Adaptar | 5 | Field, Input, Native Select |
| `componentes/equiposIt/ModalAsignar.tsx` | 73 | 1 | 2 | 1 | 0 | 0 | Adaptar | 5 | Field, Input |
| `componentes/equiposIt/ModalDetalleEquipo.tsx` | 180 | 1 | 3 | 0 | 0 | 0 | Adaptar | 5 | Badge, Button, AlertDialog |
| `componentes/informes/GastoPorMaterial.tsx` | 186 | 1 | 2 | 1 | 0 | 1 | Adaptar | 10 | Table, Input |
| `componentes/informes/GraficoSerie.tsx` | 101 | 4 | 0 | 0 | 0 | 0 | Adaptar | 10 | Chart (sobre Recharts, que ya se usa) |
| `componentes/informes/PestanaCompras.tsx` | 130 | 1 | 0 | 0 | 0 | 1 | Adaptar | 10 | Table, Card |
| `componentes/informes/PestanaPanol.tsx` | 134 | 1 | 0 | 0 | 0 | 2 | Adaptar | 10 | Table, Card |
| `componentes/informes/PestanaPersonal.tsx` | 130 | 1 | 0 | 0 | 0 | 1 | Adaptar | 10 | Table, Card |
| `componentes/informes/PestanaTrabajos.tsx` | 104 | 1 | 0 | 0 | 0 | 1 | Adaptar | 10 | Table, Card |
| `componentes/informes/SelectorPeriodo.tsx` | 78 | 2 | 1 | 2 | 1 | 0 | Adaptar | 10 | Toggle Group, Input |
| `componentes/informes/piezas.tsx` | 98 | 7 | 0 | 0 | 0 | 0 | Adaptar | 10 | Card |
| `componentes/ordenesCompra/DevolverMercaderia.tsx` | 325 | 1 | 4 | 5 | 0 | 0 | Adaptar | 6 | Field, Input, Checkbox |
| `componentes/ordenesCompra/ModalDetalleOrden.tsx` | 686 | 1 | 15 | 1 | 0 | 1 | Adaptar | 6 | Tabs, Table, Badge; conviene partirlo (687 líneas) |
| `componentes/ordenesCompra/ModalNuevaOrden.tsx` | 625 | 1 | 5 | 3 | 3 | 1 | Adaptar | 6 | Field, Table, Native Select; conviene partirlo |
| `componentes/ordenesCompra/PreciosDesdeFactura.tsx` | 603 | 1 | 7 | 2 | 3 | 0 | Adaptar | 6 | Card, Input; la lectura de la factura no se toca |
| `componentes/ordenesCompra/RecibirMercaderia.tsx` | 162 | 1 | 2 | 2 | 0 | 1 | Adaptar | 6 | Table, Input |
| `componentes/ordenesCompra/ReclamarFaltante.tsx` | 178 | 1 | 3 | 0 | 0 | 0 | Adaptar | 6 | Textarea, Button |
| `componentes/ordenesTrabajo/ModalDetalleOrden.tsx` | 628 | 6 | 16 | 1 | 1 | 1 | Adaptar | 9 | Tabs, Table, Badge; conviene partirlo (629 líneas) |
| `componentes/ordenesTrabajo/ModalNuevaOrden.tsx` | 198 | 2 | 2 | 2 | 3 | 0 | Adaptar | 9 | Field, Radio Group |
| `componentes/solicitudes/DetalleSolicitud.tsx` | 258 | 2 | 8 | 2 | 1 | 0 | Adaptar | 9 | Field, Badge |
| `componentes/solicitudes/NuevaSolicitud.tsx` | 221 | 1 | 3 | 3 | 2 | 0 | Adaptar | 9 | Field, Textarea |
| `main.tsx` | 76 | 0 | 0 | 0 | 0 | 0 | Mantener | 1 | Arranque: solo cambia con React 19 |
| `paginas/CalendarioPage.tsx` | 773 | 1 | 20 | 1 | 1 | 0 | Adaptar | 9 | Tabs, Button; la grilla del mes sigue propia |
| `paginas/CredencialesPage.tsx` | 371 | 1 | 5 | 2 | 2 | 0 | Adaptar | 5 | Card, Input, Checkbox, AlertDialog |
| `paginas/EquipoPage.tsx` | 615 | 1 | 20 | 0 | 0 | 0 | Adaptar | 8 | Tabs, Card, Badge; conviene partirla (616 líneas) |
| `paginas/EquiposItPage.tsx` | 359 | 1 | 8 | 1 | 5 | 1 | Adaptar | 5 | Table, Input, Native Select, Badge |
| `paginas/EquiposPage.tsx` | 432 | 1 | 10 | 2 | 5 | 1 | Adaptar | 8 | Table, Dropdown Menu, Pagination |
| `paginas/InformesPage.tsx` | 87 | 1 | 2 | 0 | 0 | 0 | Adaptar | 10 | Tabs |
| `paginas/InicioPage.tsx` | 470 | 1 | 1 | 0 | 0 | 0 | Adaptar | 9 | Card, Badge, Collapsible |
| `paginas/InventarioPage.tsx` | 186 | 1 | 3 | 1 | 2 | 1 | Adaptar | 7 | Table, Radio Group |
| `paginas/MaterialDetallePage.tsx` | 236 | 1 | 3 | 0 | 0 | 1 | Adaptar | 7 | Card, Table |
| `paginas/MaterialesPage.tsx` | 411 | 1 | 6 | 1 | 0 | 1 | Adaptar | 7 | Table, Pagination, Dropdown Menu |
| `paginas/MisResultadosPage.tsx` | 108 | 1 | 1 | 0 | 0 | 0 | Adaptar | 10 | Card |
| `paginas/MovimientosPage.tsx` | 536 | 1 | 6 | 7 | 5 | 1 | Adaptar | 7 | Table, Field, Pagination |
| `paginas/NuevoMovimientoPage.tsx` | 227 | 1 | 1 | 4 | 1 | 0 | Adaptar | 7 | Card, Field, Radio Group |
| `paginas/OrdenesCompraPage.tsx` | 415 | 1 | 8 | 3 | 3 | 1 | Adaptar | 6 | Table, Native Select, Toggle Group |
| `paginas/OrdenesTrabajoPage.tsx` | 392 | 1 | 4 | 7 | 5 | 1 | Adaptar | 9 | Table, Native Select, Input |
| `paginas/PendientesPage.tsx` | 538 | 1 | 15 | 5 | 2 | 0 | Adaptar | 9 | Item, Checkbox, Tabs |
| `paginas/PermisosPage.tsx` | 151 | 1 | 2 | 1 | 1 | 0 | Adaptar | 5 | Card, Checkbox, Native Select |
| `paginas/PreciosFacturaPage.tsx` | 35 | 2 | 0 | 0 | 0 | 0 | Mantener | 6 | Solo envuelve a PreciosDesdeFactura |
| `paginas/ProveedoresPage.tsx` | 364 | 1 | 8 | 7 | 0 | 1 | Adaptar | 6 | Table, Pagination, Field |
| `paginas/SectorPage.tsx` | 218 | 1 | 3 | 0 | 0 | 0 | Adaptar | 8 | Tabs, Card |
| `paginas/SectoresPage.tsx` | 92 | 1 | 0 | 1 | 0 | 0 | Adaptar | 8 | Card |
| `paginas/ServiciosPage.tsx` | 275 | 1 | 5 | 0 | 0 | 1 | Adaptar | 9 | Table, Toggle Group |
| `paginas/SolicitudesPage.tsx` | 197 | 1 | 4 | 0 | 1 | 0 | Adaptar | 9 | Table, Badge |
| `paginas/TomaInventarioPage.tsx` | 765 | 1 | 16 | 3 | 1 | 0 | Adaptar | 7 | Tabs, Input, Progress; conviene partirla (766 líneas) |
| `paginas/UsuariosPage.tsx` | 176 | 1 | 0 | 0 | 2 | 1 | Adaptar | 5 | Table, Native Select, AlertDialog |

## 9. Seguimiento

| Fase | Estado | Versión | Notas |
|--:|---|---|---|
| 0 | Terminada | — | Decisiones aprobadas. Capturas de referencia fuera del repo, con `scripts/comparar-pantallas.mjs`. Falta confirmar si queda algún equipo con Android 6 |
| 1 | Terminada, sin publicar | — | React 19.3.1. Ver abajo |
| 2 | Terminada, sin publicar | — | Antes de publicarla: confirmar que no quede ningún equipo con Android 6. Ver abajo |
| 3 | Terminada, sin publicar | — | Antes de publicarla: probar con una pistola QR de verdad. Ver abajo |
| 4 | Terminada, sin publicar | — | Antes de publicarla: entrar desde un celular y cerrar la sesión desde el menú. Ver abajo |
| 5 | Terminada, sin publicar | — | Patrón aprobado (sección 5). Ver abajo |
| 6 | Terminada, sin publicar | — | Antes de publicarla: probar la pistola QR en una orden nueva, con dos materiales seguidos. Ver abajo |
| 7 | Terminada, sin publicar | — | Antes de publicarla: probar la pistola QR en una toma de inventario. Ver abajo |
| 8 | Terminada, sin publicar | — | Antes de publicarla: escanear con un celular la etiqueta de una máquina y subirle una foto. Ver abajo |
| 9 | Pendiente | — | |
| 10 | Pendiente | — | |
| 11 | Pendiente | — | |

**Componentes migrados:** Layout, MenuPrincipal, PanelLogo, PantallaConError, PantallaLogin, VersionSistema, AccionesFila, BadgeMovimiento, CampoNumero, los cinco buscadores (material, equipo, equipo de informática, equipo para trabajo y proveedor), Estados, MenuDesplegable, Modal, SelectConAlta, SelectorArchivo, SelectorCatalogo, SelectorDias, VisorFoto, los doce de la fase 5, los doce de la fase 6 y los dieciséis de la fase 7.

**Piezas listas en `src/componentes/ui`:** Alert, Alert Dialog, Badge, Button, Card, Checkbox, Collapsible, Combobox, Dialog, Dropdown Menu, Field, Input, Input Group, Label, Native Select, Progress, Radio Group, Separator, Sheet, Sidebar, Table, Tabs, Textarea, Toggle y Toggle Group.

### Fase 1, React 19 (30/12/2026)

- **Cambios:** `react`, `react-dom`, `react-is` y sus tipos. En el código, un solo tipo en `InformesPage.test.tsx`.
- **Versión `~19.3` y no `^19`:** Clerk declara compatibilidad versión por versión y todavía no acepta la 19.4.
- **Tests:** 737 pasan, en 80 archivos. TypeScript sin errores; ESLint con los mismos 8 avisos.
- **Pantallas:** 58 comparaciones contra la 1.31.2 (29 vistas, en computadora y celular), con los mismos datos: ninguna diferencia ni errores nuevos en la consola.
- **Peso:** el archivo de React pasa de 183 a 263 kB (de 60 a 84 kB comprimido). Se baja una vez y queda guardado.
- **Ingreso:** probado en local con un usuario real; entra bien.

**Problemas encontrados:** los de la sección 2, y que `@clerk/clerk-react` figura como obsoleto: su reemplazo es `@clerk/react`. No frena la migración; conviene hacerlo aparte.

### Fase 2, base y aspecto (30/12/2026)

- **Aspecto elegido:** el estilo B de la muestra, con los colores de siempre. Cambian los pesos de letra, los bordes, las sombras y las tarjetas de Hoy; los títulos de grupo y de tabla dejan de ir en mayúsculas.
- **Estilos en capas:** `src/index.css` tiene los tokens (los de siempre y los de shadcn/ui, que apuntan a los mismos valores). El CSS anterior está en `src/estilos/legado.css` y se vacía a medida que avanzan las fases.
- **Reinicio de Tailwind limitado:** `src/estilos/base.css` lo aplica solo a los elementos con `data-slot`, que son los de las piezas nuevas. Así no toca las pantallas sin migrar. En la fase 11 se cambia por el original.
- **Tests:** 737 pasan, en 80 archivos. TypeScript sin errores; ESLint con los mismos 8 avisos.
- **Pantallas:** 59 comparaciones contra la 1.31.2. Ningún texto cambió, sin desbordes nuevos ni errores nuevos en la consola. En 19 cambió el alto, por el aspecto nuevo. El calendario en papel sale igual.
- **Peso del CSS:** de 95,3 a 130,2 kB (de 18,3 a 24,3 kB comprimido). Baja cuando se borre el CSS anterior.

**Para tener en cuenta desde la fase 3:**

- El Button nuevo es `type="button"` si no se aclara. En los formularios hay que poner `type="submit"`, o el botón no guarda.
- En el celular, las tarjetas de Órdenes de trabajo cortan los títulos largos a la derecha. Ya pasaba en la 1.31.2; se corrige con la tabla que se vuelve tarjetas.

### Fase 3, piezas compartidas (30/12/2026)

- **Mismas propiedades, otro interior:** las pantallas usan los componentes igual que antes, así que el cambio llegó a todas sin reescribirlas.
- **Ventanas:** el foco queda adentro y vuelve al botón que las abrió. Las reglas de siempre se conservan: Escape y tocar afuera preguntan antes de cerrar, y una ventana sobre otra se cierra de a una.
- **Confirmaciones:** se reemplazaron las 30 de `confirm()` y `prompt()`, en todas las pantallas y no solo en las piezas. Se piden con `confirmar()` y `pedirTexto()` de `src/lib/confirmar.ts`. Las fases 5 a 9 ya no tienen que hacerlo.
- **Buscadores:** los cinco comparten `BuscadorConLista`. Enter elige lo marcado y nunca envía el formulario. La lista se abre al tocar, escribir o usar las flechas, y ya no por recibir el foco.
- **Cambio de plan:** la tabla que se vuelve tarjetas pasa a la fase 5, para diseñarla con una tabla real.
- **Tests:** 751 pasan, en 81 archivos. TypeScript sin errores; ESLint con los mismos 8 avisos.
- **Uso real en Chrome:** 44 controles de teclado, foco, ventanas, menús, celular y lectura de QR. La pistola se simuló tecleando rápido: falta probar con una de verdad.
- **Pantallas:** 59 comparaciones contra la fase 2. Ningún texto cambió, sin desbordes ni errores nuevos. El calendario en papel sale igual.
- **Peso del CSS:** de 130,2 a 158,6 kB (de 24,3 a 27,9 kB comprimido). Ya se quitaron unas 77 reglas viejas sin uso.

### Fase 4, menú, acceso y error (30/12/2026)

- **Menú:** Sidebar en la computadora y Sheet en el celular, con el mismo contenido (`MenuPrincipal`). Las opciones y las secciones abiertas están en `src/lib/menu.ts`. Se conservan los permisos, la barra inferior, las secciones que se recuerdan, el contador de solicitudes y la precarga.
- **Sidebar recortado:** `ui/sidebar.tsx` tiene solo las partes que se usan. Quedaron afuera el modo angosto, el atajo Ctrl+B, la cookie y las ayudas flotantes, porque serían funciones nuevas y pedían tres piezas más. No conviene volver a bajarlo con `shadcn add`.
- **El cajón del celular no es modal:** la ventana de la sesión de Clerk se dibuja afuera, y uno modal la cerraría antes de poder usarla. Lo de atrás queda bloqueado con `inert`.
- **Ingreso:** la tarjeta de Clerk usa el azul y la letra del sistema.
- **Corte de celular:** la variante `celular:` (768 px, solo en pantalla) coincide con el de `legado.css`. Lo que no se imprime lleva la clase `no-imprimir`.
- **Tests:** 766 pasan, en 82 archivos. TypeScript sin errores; ESLint con los mismos 8 avisos. `Layout.test.tsx` controla qué ve cada uno de los seis roles; esa parte se escribió y pasó con el menú anterior antes de cambiarlo.
- **Uso real en Chrome:** 29 controles del menú y de la pantalla de error, y el ingreso y el registro en computadora y celular, sin iniciar sesión.
- **Pantallas:** 59 comparaciones contra la fase 3. Ningún texto cambió, sin desbordes. En el celular, la barra de arriba mide 4 px más para que el botón llegue a 44 px. El calendario en papel sale igual.
- **Peso del CSS:** de 158,6 a 163,3 kB (de 27,9 a 28,4 kB comprimido).

### Fase 5, informática y administración (30/12/2026)

- **Alcance:** Equipos IT, Contraseñas, Usuarios y Permisos, con todas sus ventanas. Los permisos, los pedidos a la API y los textos son los mismos.
- **Contraseñas:** abrir «Ver» no pide la clave; recién al tocar «Mostrar la contraseña» se hace el pedido, uno solo, que queda registrado. Se sigue tapando sola a los 30 segundos.
- **Se corrigió de paso:**
  - Los correos largos se cortaban en el celular.
  - Marca y modelo quedaban uno en cada punta de la tarjeta.
  - Los filtros de Equipos IT no dejaban leer qué decían.
  - En una tablet, la tabla de Equipos IT no entraba.
  - La barra de «Guardar cambios» de Permisos nunca quedaba pegada abajo: había que bajar toda la pantalla para guardar.
- **Quién tuvo el equipo:** la ficha ahora muestra si está cargando o si falló. Antes decía «Sin movimientos registrados» en los dos casos.
- **Tests:** 775 pasan, en 84 archivos. TypeScript sin errores; ESLint con los mismos 8 avisos. Los tests nuevos cubren `Campo`, `Casilla`, `BarraFiltros`, `Paginacion` y `TablaTarjetas`.
- **Lo que se envía:** los siete formularios (alta, edición y asignación de un equipo, credencial nueva, cambio de contraseña, rol y permisos) mandan a la API exactamente lo mismo que en la fase 4.
- **Uso real en Chrome:** 113 controles entre computadora y celular, de 360 a 1366 px, con los envíos interceptados. Uno no pasa: ver «Queda pendiente».
- **Pantallas:** 59 comparaciones contra la fase 4. Solo cambian las cuatro pantallas de la fase, y ninguna perdió texto. En el celular, los filtros pasan a estar detrás del botón «Filtros». El calendario en papel sale igual.
- **Peso del CSS:** de 163,3 a 170,4 kB (de 28,4 a 29,7 kB comprimido). Se quitaron unas 150 líneas viejas.

**Queda pendiente:** en la ficha de un equipo de informática, «Nueva orden» y «Registrar trabajo» miden 37 px en el celular. Son de `TrabajosDelEquipo`, que se migra en la fase 8.

### Fase 6, compras y proveedores (30/12/2026)

- **Alcance:** Órdenes de compra, Precios desde la factura y Proveedores, con todas sus ventanas. Los permisos, los pedidos a la API y los textos son los mismos.
- **Archivos partidos, sin cambiar su lógica:** el detalle de una orden (de 692 a unas 450 líneas), la orden nueva (de 628 a unas 370) y los precios desde la factura (de 603 a unas 430). Las partes están en `componentes/ordenesCompra`.
- **Se corrigió de paso:**
  - En el celular se cortaban el nombre de un material largo, quién pidió la orden y quién la recibió.
  - En la orden nueva, dos equipos compartían la misma clave interna en la tabla.
  - Las tablas de estas ventanas se volvían tarjetas también en la computadora.
  - Las pestañas ahora se recorren con las flechas del teclado.
- **Circuito completo en la base local:** crear una orden con dos materiales y una herramienta, emitirla, recibirla en parte, reclamar, corregir un precio, devolver con nota de crédito y cerrar con faltante. Se hizo en la versión anterior y en la nueva (en computadora y en celular): lo que se envía es idéntico. Correo y WhatsApp quedaron interceptados: no salió ningún mensaje.
- **Lectura de facturas:** con una factura inventada, en PDF y en foto, las dos versiones proponen y guardan lo mismo, también con IVA de 10,5 %.
- **Tests:** 779 pasan, en 86 archivos. TypeScript sin errores; ESLint con los mismos 8 avisos.
- **Pantallas:** 59 comparaciones contra la fase 5. Solo cambian las de la fase, y ninguna perdió una palabra.
- **Celular (360 px):** nada se sale de la pantalla y todo lo que se toca mide 44 px o más.
- **Peso del CSS:** de 170,4 a 183,6 kB (de 29,7 a 30,6 kB comprimido). Se quitaron unas 350 líneas viejas.

**No se probó:** el envío real de un correo, que no cambió, ni una pistola QR física.

### Fase 7, pañol (31/12/2026)

- **Alcance:** Materiales y su ficha, categorías, unidades, estanterías, etiquetas QR, movimientos y tomas de inventario. Los permisos, los pedidos a la API y los datos que se envían son los mismos.
- **Lista de materiales:** en la computadora siguen los cuatro íconos; en el celular, un «⋯» arriba a la derecha de cada tarjeta, con los nombres escritos.
- **Registrar un movimiento:** el tipo se elige con tres botones, que también se recorren con las flechas del teclado.
- **Archivos partidos, sin cambiar su lógica:** la toma de inventario (de 775 a 346 líneas, partes en `componentes/tomaInventario`) y los movimientos (partes en `componentes/movimientos`).
- **Circuito completo en la base local**, en la versión anterior y en la nueva, en computadora y en celular: alta de categoría, unidad, estantería y materiales; filtros, exportar y etiquetas; entrada, salida, ajuste y corrección; toma con escaneo simulado, reubicación, confirmación y anulación. Lo que se envía es idéntico.
- **Tests:** 782 pasan, en 86 archivos (3 nuevos). TypeScript sin errores; ESLint con los mismos 8 avisos.
- **Pantallas:** 59 comparaciones contra la fase 6. Solo cambian las del pañol; la diferencia de Informes es la animación del gráfico.
- **Celular (360 px):** nada se sale de la pantalla y todo lo que se toca mide 44 px o más.
- **Peso del CSS:** 183,6 kB, igual que en la fase 6 (30,2 kB comprimido). Se quitaron unas 510 líneas viejas.

**No se probó:** una pistola QR física ni la cámara de un celular real.

**Problemas que ya estaban y siguen igual** (son de lógica, no de aspecto):

1. Al corregir un movimiento, su fecha pierde los segundos. Si hubo otro en el mismo minuto, puede quedar antes que él y cambiar el stock recalculado.
2. Al entrar a «Registrar movimiento» desde la ficha de un material no se ve el stock actual, ni el aviso de que la salida lo supera.

### Fase 8, equipos y sectores (31/12/2026)

- **Alcance:** Equipos y herramientas, su ficha y sus ventanas; sectores; y las listas de tipos y responsables de informática. Los permisos, los pedidos a la API y los datos que se envían son los mismos.
- **Al escanear el QR:** se conserva el modo «al pie de la máquina», con sus botones grandes y «Ver ficha completa».
- **Teclado:** el nombre de cada equipo ahora es un enlace; antes solo se entraba con el mouse.
- **Ficha partida, sin cambiar su lógica:** el resumen, lo que hay que mirar y el modo rápido están en `componentes/equipos`.
- **Circuito completo en la base local**, en la versión anterior y en la nueva: listas, alta, filtros, etiquetas, fotos y manuales (con el servidor simulado), repuestos, planes, componentes, trabajos, mandar a un taller y volver, sectores e importación de una carpeta. La versión nueva se recorrió entera en computadora y en celular. Lo que se envía es idéntico en todo lo que se pudo comparar; cada parte se comparó al menos en uno de los dos, porque el guion no pudo terminar en la versión anterior ni los repuestos, planes y manuales en la computadora, ni la importación en el celular.
- **Tests:** 786 pasan, en 87 archivos (1 nuevo). TypeScript sin errores; ESLint con los mismos 8 avisos.
- **Pantallas:** 59 comparaciones contra la fase 7. Cambian las de equipos y sectores; en Materiales, el borde de las fotos pasó de negro a gris, y en el celular los números de arriba van con letra más chica. La diferencia de Informes y Mis resultados es la animación del gráfico.
- **Celular (360 px):** nada se sale de la pantalla y todo lo que se toca mide 44 px o más, salvo los siete días del plan, que siguen en 40 px para entrar en una línea.
- **Bordes:** un `border` sin color ahora sale gris en toda la página, lleve o no `data-slot`.
- **Peso del CSS:** 173,6 kB (28,3 kB comprimido); en la fase 7 eran 183,6 kB. Se quitaron unas 760 líneas viejas.

**No se probó:** escanear una etiqueta con un celular real, ni sacar y subir una foto de verdad.
