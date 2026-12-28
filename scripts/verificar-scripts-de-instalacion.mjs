// Revisa las decisiones sobre los scripts que corren al instalar un paquete
// (preinstall, install, postinstall), que están en `allowBuilds` de
// pnpm-workspace.yaml: `true` lo deja correr, `false` no.
//
// pnpm ya corta la instalación si un paquete con script no está decidido
// (`strictDepBuilds`, prendido por defecto). Esto controla lo demás:
//
//   - que nadie apague ese freno (`strictDepBuilds: false`,
//     `dangerouslyAllowAllBuilds`);
//   - que lo autorizado vaya con la versión exacta (`esbuild@0.28.2: true`):
//     así, al subir ese paquete, la versión nueva queda sin decidir y la
//     instalación frena hasta que alguien mire su script;
//   - que no queden autorizaciones de versiones que ya no se instalan.
//
// Para decidir uno nuevo: mirar qué hace su script y agregarlo a mano en
// allowBuilds, con `true` y su versión, o con `false`.
//
// Lo corre el CI después de instalar; también se puede correr a mano:
//
//   node scripts/verificar-scripts-de-instalacion.mjs
import { readFileSync } from "node:fs";

const config = readFileSync("pnpm-workspace.yaml", "utf8");
const lockfile = readFileSync("pnpm-lock.yaml", "utf8");
const problemas = [];

for (const freno of ["strictDepBuilds: false", "dangerouslyAllowAllBuilds: true"]) {
  if (config.split("\n").some((l) => l.trim() === freno)) {
    problemas.push(`pnpm-workspace.yaml apaga el control de scripts (\`${freno}\`).`);
  }
}

// Las líneas de `allowBuilds:` hasta la próxima clave sin sangría.
const decisiones = [];
let adentro = false;
for (const linea of config.split("\n")) {
  if (/^allowBuilds:\s*$/.test(linea)) {
    adentro = true;
    continue;
  }
  if (!adentro) continue;
  if (/^\S/.test(linea)) break;
  const m = linea.match(/^\s+(['"]?)(.+?)\1:\s*(true|false)\s*$/);
  if (m) decisiones.push({ clave: m[2], permitido: m[3] === "true" });
}

if (decisiones.length === 0) {
  problemas.push("No se encontró `allowBuilds` en pnpm-workspace.yaml.");
}

for (const { clave, permitido } of decisiones) {
  if (!permitido) continue;
  const m = clave.match(/^(@?[^@]+)@(\d[^\s|]*)$/);
  if (!m) {
    problemas.push(
      `\`${clave}: true\` no tiene la versión exacta: al subir, el script nuevo correría sin que nadie lo mire.`,
    );
    continue;
  }
  const [, nombre, version] = m;
  if (!lockfile.includes(`\n  '${nombre}@${version}':`) && !lockfile.includes(`\n  ${nombre}@${version}:`)) {
    problemas.push(
      `\`${clave}: true\` autoriza una versión que ya no se instala: sacala o poné la que está en pnpm-lock.yaml.`,
    );
  }
}

if (problemas.length > 0) {
  console.error("Hay que revisar los scripts de instalación:");
  for (const p of problemas) console.error(`  - ${p}`);
  process.exit(1);
}

console.log(
  `Scripts de instalación decididos en allowBuilds (${decisiones.length}), con la versión exacta en los que corren.`,
);
