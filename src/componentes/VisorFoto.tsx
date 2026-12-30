import { VisorPantalla } from './VisorPantalla';

/** Una foto a pantalla completa, con su nombre abajo. */
export function VisorFoto({
  url,
  titulo,
  alCerrar,
}: {
  url: string;
  titulo: string;
  alCerrar: () => void;
}) {
  return (
    <VisorPantalla etiqueta={`Foto de ${titulo}`} alCerrar={alCerrar}>
      <figure data-slot="visor-foto" className="grid justify-items-center gap-2.5">
        <img
          src={url}
          alt={titulo}
          className="max-h-[80vh] max-w-[min(92vw,1100px)] rounded-lg bg-card object-contain"
        />
        <figcaption className="text-center font-semibold text-white">{titulo}</figcaption>
      </figure>
    </VisorPantalla>
  );
}
