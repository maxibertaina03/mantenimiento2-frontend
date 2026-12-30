import { Check, Copy, Eye, EyeOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  useHistorialCredencial,
  useRevelarCredencial,
  useRotarCredencial,
  type Credencial,
  type SecretoRevelado,
} from '@/api/credenciales';
import { AccionesVentana, Campo, Casilla, CuerpoVentana, Nota } from './Campos';
import { Correo, Dato, Datos, Lista, Renglon, TextoOEnlace } from './Datos';
import { Cargando, EstadoVacio, MensajeError } from './Estados';
import { Modal } from './Modal';
import { TituloSeccion } from './Pagina';
import { Alert, AlertDescription } from './ui/alert';
import { Button } from './ui/button';
import { Input } from './ui/input';

/** Cuántos segundos queda la contraseña en pantalla antes de taparse sola. */
const SEGUNDOS_VISIBLE = 30;

const fecha = (iso: string) =>
  new Date(iso).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });

/**
 * Ver la contraseña.
 *
 * Se tapa sola a los treinta segundos y al cerrar. No es teatro: la pantalla
 * queda abierta en una oficina donde pasa gente, y una contraseña que quedó
 * visible en un monitor es la forma más común de que se filtre una.
 */
export function VerSecreto({
  credencial,
  onCerrar,
  segundosVisible = SEGUNDOS_VISIBLE,
}: {
  credencial: Credencial;
  onCerrar: () => void;
  /** Se puede acortar en las pruebas, para no esperar medio minuto de verdad. */
  segundosVisible?: number;
}) {
  const revelar = useRevelarCredencial();
  const [revelado, setRevelado] = useState<SecretoRevelado | null>(null);
  const [visible, setVisible] = useState(false);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => setVisible(false), segundosVisible * 1000);
    return () => clearTimeout(t);
  }, [visible, segundosVisible]);

  const pedir = async () => {
    const r = await revelar.mutateAsync(credencial.id);
    setRevelado(r);
    setVisible(true);
  };

  const copiar = async () => {
    if (!revelado) return;
    try {
      await navigator.clipboard.writeText(revelado.secreto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sin permiso de portapapeles no hay nada que hacer: queda mostrarla.
      setVisible(true);
    }
  };

  return (
    <Modal titulo={credencial.nombre} abierto onCerrar={onCerrar}>
      <CuerpoVentana>
        {/* Uno debajo del otro: una dirección de correo o un enlace largos, uno
            al lado del otro, se pisaban. */}
        <Datos enColumna>
          <Dato etiqueta="Usuario">
            <Correo valor={credencial.usuario ?? '—'} />
          </Dato>
          <Dato etiqueta="Dónde se usa">
            {credencial.url && <TextoOEnlace valor={credencial.url} />}
          </Dato>
          <Dato etiqueta="Equipo">{credencial.equipoItNombre}</Dato>
          <Dato etiqueta="Notas">
            {credencial.notas && <span className="whitespace-pre-line">{credencial.notas}</span>}
          </Dato>
        </Datos>

        {!revelado && (
          <>
            <Alert variant="aviso" role="note">
              <AlertDescription>
                Al mostrarla queda registrado que <strong>vos</strong> la viste, con la fecha y la
                hora. El registro se puede consultar en el historial.
              </AlertDescription>
            </Alert>
            {revelar.error && <MensajeError error={revelar.error} />}
            <AccionesVentana>
              <Button variant="outline" onClick={onCerrar}>
                Cancelar
              </Button>
              <Button onClick={pedir} disabled={revelar.isPending} autoFocus>
                <Eye aria-hidden />
                {revelar.isPending ? 'Pidiendo…' : 'Mostrar la contraseña'}
              </Button>
            </AccionesVentana>
          </>
        )}

        {revelado && (
          <>
            <Campo
              etiqueta="Contraseña"
              ayuda={
                visible
                  ? `Se va a tapar sola en ${segundosVisible} segundos.`
                  : 'Está tapada. Podés copiarla sin mostrarla.'
              }
            >
              {(p) => (
                <Input
                  {...p}
                  readOnly
                  className="font-mono"
                  type={visible ? 'text' : 'password'}
                  value={revelado.secreto}
                  onFocus={(e) => e.currentTarget.select()}
                />
              )}
            </Campo>

            <AccionesVentana>
              <Button variant="outline" onClick={() => setVisible((v) => !v)}>
                {visible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                {visible ? 'Tapar' : 'Mostrar'}
              </Button>
              <Button variant="outline" onClick={copiar}>
                {copiado ? <Check aria-hidden /> : <Copy aria-hidden />}
                {copiado ? 'Copiada' : 'Copiar'}
              </Button>
              <Button onClick={onCerrar}>Listo</Button>
            </AccionesVentana>
          </>
        )}
      </CuerpoVentana>
    </Modal>
  );
}

/**
 * Cambiar la contraseña.
 *
 * Pide escribirla dos veces. Una credencial que se guarda mal tipeada no avisa:
 * se descubre el día que alguien la necesita y no entra, que suele ser el peor
 * día posible.
 */
export function RotarCredencial({
  credencial,
  onCerrar,
}: {
  credencial: Credencial;
  onCerrar: () => void;
}) {
  const rotar = useRotarCredencial();
  const [secreto, setSecreto] = useState('');
  const [repetida, setRepetida] = useState('');
  const [motivo, setMotivo] = useState('');
  const [visible, setVisible] = useState(false);

  const coinciden = secreto.length > 0 && secreto === repetida;
  const noCoinciden = repetida.length > 0 && secreto !== repetida;

  const confirmar = async () => {
    if (!coinciden) return;
    await rotar.mutateAsync({ id: credencial.id, secreto, motivo: motivo.trim() || undefined });
    onCerrar();
  };

  return (
    <Modal titulo={`Cambiar la contraseña de ${credencial.nombre}`} abierto onCerrar={onCerrar}>
      <CuerpoVentana>
        <Nota>
          La contraseña anterior no se guarda. Queda anotado que se cambió, cuándo y quién.
        </Nota>

        <Campo etiqueta="Contraseña nueva">
          {(p) => (
            <Input
              {...p}
              type={visible ? 'text' : 'password'}
              value={secreto}
              autoFocus
              autoComplete="new-password"
              onChange={(e) => setSecreto(e.target.value)}
            />
          )}
        </Campo>

        <Campo etiqueta="Repetila" error={noCoinciden && 'No son iguales.'}>
          {(p) => (
            <Input
              {...p}
              type={visible ? 'text' : 'password'}
              value={repetida}
              autoComplete="new-password"
              onChange={(e) => setRepetida(e.target.value)}
            />
          )}
        </Campo>

        <Casilla etiqueta="Mostrar lo que escribo" marcada={visible} onCambio={setVisible} />

        <Campo etiqueta="Por qué se cambia (opcional)">
          {(p) => (
            <Input
              {...p}
              value={motivo}
              placeholder="Venció, se fue alguien, sospecha…"
              onChange={(e) => setMotivo(e.target.value)}
            />
          )}
        </Campo>

        {rotar.error && <MensajeError error={rotar.error} />}

        <AccionesVentana>
          <Button variant="outline" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button onClick={confirmar} disabled={!coinciden || rotar.isPending}>
            {rotar.isPending ? 'Guardando…' : 'Cambiar la contraseña'}
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}

/** Cuándo se cambió, y quién vio la contraseña. */
export function HistorialCredencial({
  credencial,
  onCerrar,
}: {
  credencial: Credencial;
  onCerrar: () => void;
}) {
  const { data, isLoading, error } = useHistorialCredencial(credencial.id);

  return (
    <Modal titulo={`Historial de ${credencial.nombre}`} abierto tamano="ancho" onCerrar={onCerrar}>
      <CuerpoVentana>
        {isLoading && <Cargando />}
        {error && <MensajeError error={error} />}

        {data && (
          <>
            <TituloSeccion>Cambios de contraseña</TituloSeccion>
            {data.rotaciones.length === 0 ? (
              <EstadoVacio>Nunca se cambió desde que se cargó.</EstadoVacio>
            ) : (
              <Lista>
                {data.rotaciones.map((r) => (
                  <Renglon key={r.id}>
                    <span>{fecha(r.rotadaEn)}</span>
                    <span className="text-right text-muted-foreground">
                      {r.rotadaPor ?? 'alguien'}
                      {r.motivo ? ` · ${r.motivo}` : ''}
                    </span>
                  </Renglon>
                ))}
              </Lista>
            )}

            <TituloSeccion>Quién vio la contraseña</TituloSeccion>
            {data.vistas.length === 0 ? (
              <EstadoVacio>Todavía nadie la miró.</EstadoVacio>
            ) : (
              <Lista className="max-h-88 overflow-y-auto">
                {data.vistas.map((v) => (
                  <Renglon key={v.id}>
                    <span>{v.usuario}</span>
                    <span className="text-right text-muted-foreground">{fecha(v.vistaEn)}</span>
                  </Renglon>
                ))}
              </Lista>
            )}
            {/* Se muestran las últimas cincuenta: el listado completo de vistas
                crece sin techo y nadie lee más allá de las primeras. */}
            <Nota>Se muestran las últimas 50 consultas.</Nota>
          </>
        )}

        <AccionesVentana>
          <Button variant="outline" onClick={onCerrar}>
            Cerrar
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
