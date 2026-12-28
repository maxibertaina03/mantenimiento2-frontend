// Corta la instalación si no la hace pnpm. Con `npm install` se armaría un
// package-lock.json aparte, sin las decisiones de allowBuilds ni el freno a
// los scripts de instalación sin revisar.
const agente = process.env.npm_config_user_agent ?? "";

if (!agente.startsWith("pnpm/")) {
  console.error(
    "Este proyecto se instala con pnpm (la versión está en packageManager de package.json):\n" +
      "  npx -y pnpm@12.30.1 install",
  );
  process.exit(1);
}
