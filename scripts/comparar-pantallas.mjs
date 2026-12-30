/**
 * Saca la misma foto de cada pantalla en dos versiones del sistema y dice
 * cuáles cambiaron. Es el control visual de la migración a shadcn/ui.
 *
 * Las dos versiones corren contra la misma API local, así que los datos y el
 * día son iguales y lo único que puede cambiar es la pantalla. Solo NAVEGA y
 * abre ventanas: no envía ningún formulario.
 *
 *   node scripts/comparar-pantallas.mjs <carpeta> <url-de-antes> <url-de-ahora>
 *
 * La carpeta va SIEMPRE fuera del repo: las fotos tienen datos reales.
 */
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const [carpeta, antes, ahora] = process.argv.slice(2);
if (!carpeta || !antes || !ahora) {
  console.error('Uso: node scripts/comparar-pantallas.mjs <carpeta> <url-de-antes> <url-de-ahora>');
  process.exit(1);
}
if (resolve(carpeta).startsWith(resolve('.'))) {
  console.error('La carpeta tiene que estar fuera del repo: las fotos tienen datos reales.');
  process.exit(1);
}
// Sin esto, un typo en el puerto podría apuntar a un sistema de verdad.
for (const url of [antes, ahora]) {
  if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname)) {
    console.error(`${url} no es local.`);
    process.exit(1);
  }
}

const NAVEGADORES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
];
const navegador = NAVEGADORES.find((c) => existsSync(c));
if (!navegador) {
  console.error('No encontré Chrome ni Edge instalados.');
  process.exit(1);
}

const TAMANOS = [
  { nombre: 'compu', width: 1480, height: 900, mobile: false },
  { nombre: 'celular', width: 360, height: 780, mobile: true },
  // Lo que sale por la impresora: solo el calendario tiene versión de papel.
  { nombre: 'papel', width: 1040, height: 720, mobile: false, papel: true, solo: ['calendario'] },
];

const boton = (texto) =>
  `[...document.querySelectorAll('main button')].find((b) => ${texto}.test(b.textContent))?.click()`;
const enlace = (ruta) => `document.querySelector('main a[href^="${ruta}"]')?.click()`;
const fila = `document.querySelector('main tbody tr td')?.click()`;

/** `abrir` es siempre un clic que navega o abre una ventana, nunca un envío. */
const PANTALLAS = [
  ['inicio', '/inicio'],
  ['materiales', '/materiales'],
  ['material', '/materiales', enlace('/materiales/')],
  ['material-nuevo', '/materiales', boton('/nuevo material/i')],
  ['movimientos', '/movimientos'],
  ['movimiento-nuevo', '/movimientos/nuevo'],
  ['inventario', '/inventario'],
  ['toma', '/inventario', fila],
  ['ordenes-compra', '/ordenes-compra'],
  ['orden-compra-nueva', '/ordenes-compra', boton('/nueva orden/i')],
  ['orden-compra', '/ordenes-compra', boton('/^\\s*ver\\s*$/i')],
  ['proveedores', '/proveedores'],
  ['equipos', '/equipos'],
  ['equipo', '/equipos', fila],
  ['equipo-nuevo', '/equipos', boton('/nuev[ao] (equipo|m[aá]quina)/i')],
  ['servicios', '/servicios'],
  ['ordenes-trabajo', '/ordenes-trabajo'],
  ['orden-trabajo-nueva', '/ordenes-trabajo', boton('/nueva orden/i')],
  ['solicitudes', '/solicitudes'],
  ['sectores', '/sectores'],
  ['sector', '/sectores', enlace('/sectores/')],
  ['calendario', '/calendario'],
  ['pendientes', '/pendientes'],
  ['informes', '/informes'],
  ['mis-resultados', '/mis-resultados'],
  ['equipos-it', '/equipos-it'],
  ['credenciales', '/credenciales'],
  ['usuarios', '/usuarios'],
  ['permisos', '/permisos'],
];

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const PUERTO = 9352;
const chrome = execFile(navegador, [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--lang=es-AR',
  `--user-data-dir=${mkdtempSync(join(tmpdir(), 'comparar-'))}`,
  `--remote-debugging-port=${PUERTO}`,
  'about:blank',
]);

let wsUrl;
for (let i = 0; i < 60 && !wsUrl; i++) {
  try {
    wsUrl = (await (await fetch(`http://127.0.0.1:${PUERTO}/json/version`)).json())
      .webSocketDebuggerUrl;
  } catch {
    await esperar(250);
  }
}
const ws = new WebSocket(wsUrl);
await new Promise((ok) => (ws.onopen = ok));

let siguiente = 0;
const pendientes = new Map();
/** Errores de consola y excepciones, por pestaña. */
const errores = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id) {
    pendientes.get(m.id)?.(m.result ?? m.error);
    pendientes.delete(m.id);
  } else if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    errores.get(m.sessionId)?.push(d.exception?.description?.split('\n')[0] ?? d.text);
  } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    errores
      .get(m.sessionId)
      ?.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 200));
  }
};
const cdp = (method, params = {}, sessionId) =>
  new Promise((r) => {
    const id = ++siguiente;
    pendientes.set(id, r);
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });

async function pestana(tamano) {
  const { browserContextId } = await cdp('Target.createBrowserContext');
  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true });
  errores.set(sessionId, []);
  await cdp('Page.enable', {}, sessionId);
  await cdp('Runtime.enable', {}, sessionId);
  await cdp(
    'Emulation.setDeviceMetricsOverride',
    { width: tamano.width, height: tamano.height, mobile: tamano.mobile, deviceScaleFactor: 1 },
    sessionId,
  );
  if (tamano.papel) await cdp('Emulation.setEmulatedMedia', { media: 'print' }, sessionId);
  if (tamano.mobile) await cdp('Emulation.setTouchEmulationEnabled', { enabled: true }, sessionId);
  return sessionId;
}

const evaluar = async (s, expression) =>
  (await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, s))
    ?.result?.value;

/** Espera a que haya título, no quede nada cargando y el texto deje de cambiar. */
async function esperarQuieta(s) {
  let anterior = null;
  let iguales = 0;
  for (let i = 0; i < 80 && iguales < 3; i++) {
    await esperar(200);
    const estado = await evaluar(
      s,
      `(() => {
        const t = document.body.innerText;
        const fotos = [...document.images].every((i) => i.complete);
        // Los gráficos se dibujan un rato después que el resto.
        const graficos = [...document.querySelectorAll('.recharts-responsive-container')]
          .every((g) => g.querySelector('.recharts-bar-rectangle, .recharts-line-dots, .recharts-line-curve'));
        return document.querySelector('h1') && graficos && fotos && !/Cargando|Buscando|Iniciando el servidor/.test(t) ? t : null;
      })()`,
    );
    iguales = estado !== null && estado === anterior ? iguales + 1 : 0;
    anterior = estado;
  }
  return iguales >= 3;
}

async function foto(s, base, [, ruta, abrir]) {
  errores.get(s).length = 0;
  await cdp('Page.navigate', { url: base.replace(/\/$/, '') + ruta }, s);
  let quieta = await esperarQuieta(s);
  if (abrir) {
    await evaluar(s, abrir);
    quieta = await esperarQuieta(s);
  }
  // Sin foco, cursor ni animaciones: dos fotos iguales tienen que dar iguales.
  await evaluar(
    s,
    `document.activeElement?.blur(); window.scrollTo(0, 0);
     document.head.insertAdjacentHTML('beforeend', '<style>*{animation:none!important;transition:none!important;caret-color:transparent!important}</style>')`,
  );
  await esperar(150);
  // La página entera, y no solo lo que entra en la pantalla (con un tope).
  const [width, alto] = await evaluar(s, '[innerWidth, document.documentElement.scrollHeight]');
  const clip = { x: 0, y: 0, width, height: Math.min(alto, 5000), scale: 1 };
  const { data } = await cdp(
    'Page.captureScreenshot',
    { format: 'png', captureBeyondViewport: true, clip },
    s,
  );
  // Sin el menú: en el celular, según la versión, está oculto o ni existe hasta
  // abrirlo. Lo que muestra a cada rol lo controla Layout.test.tsx.
  const texto = await evaluar(
    s,
    `[...document.querySelectorAll('main, [role=dialog], [role=alertdialog]')]
      .map((e) => e.innerText).join(' ')`,
  );
  const desborda = await evaluar(s, 'document.documentElement.scrollWidth > innerWidth + 1');
  return { data, texto, desborda, quieta, errores: [...errores.get(s)] };
}

/** Porcentaje de puntos distintos entre dos fotos; lo calcula el navegador. */
const diferencia = (s, a, b) =>
  evaluar(
    s,
    `(async () => {
      const puntos = async (d) => {
        const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode();
        const c = new OffscreenCanvas(i.width, i.height).getContext('2d');
        c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data;
      };
      const [x, y] = [await puntos('${a}'), await puntos('${b}')];
      if (x.length !== y.length) return -1;
      let n = 0;
      for (let k = 0; k < x.length; k += 4)
        if (Math.abs(x[k]-y[k]) + Math.abs(x[k+1]-y[k+1]) + Math.abs(x[k+2]-y[k+2]) > 30) n++;
      return (n / (x.length / 4)) * 100;
    })()`,
  );

/**
 * Sin mayúsculas ni espacios, que los pone el estilo, ni orden: una ventana
 * puede dibujarse en otro lugar de la página.
 */
const soloTexto = (t) => t.toLowerCase().split(/\s+/).sort().join(' ');

let conProblemas = 0;
async function recorrer(tamano) {
  const lineas = [];
  const [viejo, nuevo, calculo] = [await pestana(tamano), await pestana(tamano), await pestana(tamano)];
  for (const p of PANTALLAS.filter(([n]) => !tamano.solo || tamano.solo.includes(n))) {
    const [a, b] = await Promise.all([foto(viejo, antes, p), foto(nuevo, ahora, p)]);
    for (const [cual, f] of [['antes', a], ['ahora', b]]) {
      const dir = join(carpeta, cual, tamano.nombre);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, `${p[0]}.png`), Buffer.from(f.data, 'base64'));
    }
    const pct = await diferencia(calculo, a.data, b.data);
    const notas = [];
    if (pct < 0) notas.push('cambió el alto');
    if (soloTexto(a.texto) !== soloTexto(b.texto)) notas.push('CAMBIÓ EL TEXTO');
    if (b.desborda && !a.desborda) notas.push('DESBORDA A LO ANCHO');
    if (!a.quieta || !b.quieta) notas.push('no terminó de cargar');
    const nuevos = b.errores.filter((e) => !a.errores.includes(e));
    if (nuevos.length) notas.push(`ERRORES NUEVOS: ${[...new Set(nuevos)].join(' | ')}`);
    if (notas.length) conProblemas++;
    lineas.push(`${tamano.nombre.padEnd(8)} ${p[0].padEnd(22)} ${(pct < 0 ? '—' : pct.toFixed(2)).padStart(6)} %  ${notas.join('; ')}`);
  }
  return lineas;
}

try {
  const partes = await Promise.all(TAMANOS.map(recorrer));
  console.log(partes.flat().join('\n'));
  console.log(`\n${partes.flat().length} comparaciones, ${conProblemas} para mirar.`);
} finally {
  ws.close();
  chrome.kill();
}
