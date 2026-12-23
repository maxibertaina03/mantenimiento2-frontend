// Revisa que todo paquete que corre un script al instalarse (preinstall,
// install, postinstall) esté decidido en `allowScripts` del package.json:
// `true` lo deja correr, `false` no.
//
// Las autorizaciones van con la versión exacta (`esbuild@0.21.5`), así que al
// subir uno de esos paquetes el CI frena hasta que alguien mire el script de la
// versión nueva y la autorice:
//
//   npx -y npm@11.19.0 install-scripts ls          ← qué falta decidir
//   npx -y npm@11.19.0 install-scripts approve X   ← lo deja correr
//   npx -y npm@11.19.0 install-scripts deny X      ← no lo deja correr
//
// Lo corre el CI después de `npm ci`; también se puede correr a mano:
//
//   node scripts/verificar-scripts-de-instalacion.mjs
import { execSync } from "node:child_process";

const NPM = "npx -y npm@11.19.0";

let respuesta;
try {
  respuesta = JSON.parse(
    execSync(`${NPM} install-scripts ls --json`, { encoding: "utf8" }),
  );
} catch (error) {
  console.error("No se pudo leer la lista de scripts de instalación.");
  console.error(error.message);
  process.exit(1);
}

if (!Array.isArray(respuesta.allowScripts)) {
  console.error("La respuesta de npm no trae `allowScripts`:", respuesta);
  process.exit(1);
}

const pendientes = respuesta.allowScripts.flatMap((paquete) =>
  (paquete.changes ?? [])
    .filter((cambio) => cambio.change === "pending")
    .map((cambio) => cambio.key),
);

if (pendientes.length > 0) {
  console.error(
    "Estos paquetes corren scripts al instalarse y nadie los revisó todavía:",
  );
  for (const paquete of pendientes) console.error(`  - ${paquete}`);
  console.error(
    `\nMirá qué hace el script y decidí con \`${NPM} install-scripts approve <paquete>\` o \`deny <paquete>\`.`,
  );
  process.exit(1);
}

console.log(
  "Todos los scripts de instalación están decididos en allowScripts.",
);
