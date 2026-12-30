import { Check, FileText } from 'lucide-react';
import { useState } from 'react';
import { useImportarEquipos } from '@/api/equiposIt';
import { leerInventario, type FilaInventario } from '@/lib/csvImportacion';
import { AccionesVentana, CuerpoVentana, Nota } from './Campos';
import { MensajeError } from './Estados';
import { Modal } from './Modal';
import { Resumen, TituloSeccion } from './Pagina';
import { SelectorArchivo } from './SelectorArchivo';
import { Celda, CeldaTitulo, Fila, TablaTarjetas } from './TablaTarjetas';
import { Alert, AlertDescription } from './ui/alert';
import { Button } from './ui/button';
import type { ResultadoImportacion } from '@/tipos/equipoIt';

const MAX_VISTA_PREVIA = 8;

/**
 * Importación del inventario desde un CSV.
 *
 * El archivo se lee en el navegador y se muestra una vista previa ANTES de
 * mandar nada: importar 60 equipos a ciegas y descubrir después que el archivo
 * estaba mal es mucho peor que revisar tres filas antes de confirmar.
 */
export function ImportarEquipos({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const [filas, setFilas] = useState<FilaInventario[]>([]);
  const [ignoradas, setIgnoradas] = useState<string[]>([]);
  const [faltantes, setFaltantes] = useState<string[]>([]);
  const [nombreArchivo, setNombreArchivo] = useState('');
  const [errorLectura, setErrorLectura] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoImportacion | null>(null);

  const importar = useImportarEquipos();

  const limpiar = () => {
    setFilas([]);
    setIgnoradas([]);
    setFaltantes([]);
    setNombreArchivo('');
    setErrorLectura(null);
    setResultado(null);
  };

  const cerrar = () => {
    limpiar();
    onCerrar();
  };

  const elegirArchivo = async (archivo: File | undefined) => {
    if (!archivo) return;
    limpiar();
    setNombreArchivo(archivo.name);
    try {
      const contenido = await archivo.text();
      const { filas: leidas, columnasIgnoradas, columnasFaltantes } = leerInventario(contenido);

      if (leidas.length === 0) {
        setErrorLectura(
          'No se encontraron filas con datos. Revisá que el archivo sea el CSV del inventario y que tenga encabezados.',
        );
        return;
      }
      setFilas(leidas);
      setIgnoradas(columnasIgnoradas);
      setFaltantes(columnasFaltantes);
    } catch {
      setErrorLectura('No se pudo leer el archivo. ¿Es un CSV?');
    }
  };

  const confirmar = async () => {
    const r = await importar.mutateAsync({ filas });
    setResultado(r);
  };

  return (
    <Modal titulo="Importar inventario" abierto={abierto} tamano="ancho" onCerrar={cerrar}>
      <CuerpoVentana>
        {!resultado && (
          <>
            <Nota>
              Subí el archivo <strong>CSV</strong> de la exportación de Notion. Si volvés a
              importar el mismo inventario, los equipos se actualizan en vez de duplicarse.
            </Nota>

            <SelectorArchivo
              accept=".csv,text/csv"
              icono={<FileText />}
              titulo="Elegí el archivo CSV del inventario"
              ayuda="El que se exporta de la planilla, con los encabezados en la primera fila"
              onElegir={(archivos) => elegirArchivo(archivos[0])}
            />

            {errorLectura && (
              <Alert variant="error">
                <AlertDescription>{errorLectura}</AlertDescription>
              </Alert>
            )}

            {filas.length > 0 && (
              <>
                <Alert variant="exito" role="status">
                  <Check aria-hidden />
                  <AlertDescription>
                    Se leyeron <strong>{filas.length} equipos</strong> de {nombreArchivo}.
                  </AlertDescription>
                </Alert>

                {ignoradas.length > 0 && (
                  <Nota>
                    Columnas que no se importan: {ignoradas.join(', ')}.{' '}
                    {ignoradas.some((c) => /contrase/i.test(c)) && (
                      <strong>
                        Las contraseñas quedan fuera del sistema a propósito: guardalas en un
                        gestor de contraseñas.
                      </strong>
                    )}
                  </Nota>
                )}

                {faltantes.length > 0 && (
                  <Nota>
                    No se encontraron estas columnas: {faltantes.join(', ')}. Esos datos van a
                    quedar vacíos.
                  </Nota>
                )}

                <TituloSeccion>Vista previa</TituloSeccion>
                <TablaTarjetas angosta columnas={['Equipo', 'Tipo', 'Modelo', 'Estado', 'Ubicación', 'Asignado a']}>
                  {filas.slice(0, MAX_VISTA_PREVIA).map((f, i) => (
                    <Fila key={i}>
                      <CeldaTitulo>{f.nombreEquipo ?? '—'}</CeldaTitulo>
                      <Celda etiqueta="Tipo">{f.tipo ?? '—'}</Celda>
                      <Celda etiqueta="Modelo">{f.modelo ?? '—'}</Celda>
                      <Celda etiqueta="Estado">{f.estado ?? '—'}</Celda>
                      <Celda etiqueta="Ubicación">{f.ubicacion ?? '—'}</Celda>
                      <Celda etiqueta="Asignado a">{f.asignadoA ?? '—'}</Celda>
                    </Fila>
                  ))}
                </TablaTarjetas>
                {filas.length > MAX_VISTA_PREVIA && (
                  <Nota>
                    …y {filas.length - MAX_VISTA_PREVIA} equipos más.
                  </Nota>
                )}

                <Nota>
                  Quienes figuren como asignados y todavía no estén cargados se van a dar de alta
                  como <strong>responsables</strong>. No son usuarios del sistema: no tienen clave
                  ni entran a ningún lado, solo dicen quién tiene cada equipo. La marca y la
                  ubicación que traiga la planilla se cargan en sus catálogos.
                </Nota>
              </>
            )}

            {importar.error && <MensajeError error={importar.error} />}

            <AccionesVentana>
              <Button variant="outline" onClick={cerrar}>
                Cancelar
              </Button>
              <Button
                disabled={filas.length === 0 || importar.isPending}
                onClick={confirmar}
              >
                {importar.isPending ? 'Importando…' : `Importar ${filas.length} equipos`}
              </Button>
            </AccionesVentana>
          </>
        )}

        {resultado && <ResultadoImportado resultado={resultado} onCerrar={cerrar} />}
      </CuerpoVentana>
    </Modal>
  );
}

function ResultadoImportado({
  resultado,
  onCerrar,
}: {
  resultado: ResultadoImportacion;
  onCerrar: () => void;
}) {
  return (
    <>
      <Resumen
        datos={[
          { numero: resultado.creados, texto: 'creados' },
          { numero: resultado.actualizados, texto: 'actualizados' },
          ...(resultado.conError > 0
            ? [{ numero: resultado.conError, texto: 'con error' }]
            : []),
        ]}
      />

      {resultado.usuariosCreados.length > 0 && (
        <>
          <TituloSeccion>Responsables dados de alta</TituloSeccion>
          <Nota>
            {resultado.usuariosCreados.join(' · ')}
          </Nota>
        </>
      )}

      {resultado.revisarMarca.length > 0 && (
        <>
          <TituloSeccion>Revisar la marca</TituloSeccion>
          <Nota>
            No se pudo reconocer la marca de estos equipos; el dato se guardó completo en el
            modelo: {resultado.revisarMarca.join(' · ')}
          </Nota>
        </>
      )}

      {resultado.errores.length > 0 && (
        <>
          <TituloSeccion>Filas que no se importaron</TituloSeccion>
          <TablaTarjetas angosta columnas={['Fila', 'Equipo', 'Motivo']}>
            {resultado.errores.map((e, i) => (
              <Fila key={i}>
                <CeldaTitulo>{e.fila}</CeldaTitulo>
                <Celda etiqueta="Equipo">{e.equipo}</Celda>
                <Celda etiqueta="Motivo">{e.motivo}</Celda>
              </Fila>
            ))}
          </TablaTarjetas>
          <Nota>
            Corregí esas filas en la planilla y volvé a importar: los equipos que ya entraron se
            actualizan, no se duplican.
          </Nota>
        </>
      )}

      <AccionesVentana>
        <Button onClick={onCerrar}>
          Listo
        </Button>
      </AccionesVentana>
    </>
  );
}
