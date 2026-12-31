import { Plus } from 'lucide-react';
import { useState } from 'react';
import {
  useActualizarItemCatalogo,
  useActualizarModelo,
  useCatalogoEquipos,
  useCrearItemCatalogo,
  useCrearModelo,
  useEliminarItemCatalogo,
  useEliminarModelo,
  useTodosLosModelos,
  type ItemCatalogoEquipo,
  type ModeloEquipo,
} from '@/api/catalogosEquipo';
import { confirmar } from '@/lib/confirmar';
import { AccionesVentana, CuerpoVentana, Nota } from './Campos';
import { Lista } from './Datos';
import { Cargando, EstadoVacio, MensajeError } from './Estados';
import { Modal } from './Modal';
import { Pestanas } from './Pestanas';
import { RenglonCatalogo } from './RenglonCatalogo';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { NativeSelect, NativeSelectOption } from './ui/native-select';

type Solapa = 'ubicaciones' | 'tipos' | 'marcas' | 'modelos';

const SOLAPAS: { id: Solapa; titulo: string }[] = [
  { id: 'ubicaciones', titulo: 'Sectores' },
  { id: 'tipos', titulo: 'Tipos' },
  { id: 'marcas', titulo: 'Marcas' },
  { id: 'modelos', titulo: 'Modelos' },
];

/**
 * Las listas de las que salen los desplegables de la ficha del equipo.
 *
 * Existen para que estos datos no sean texto libre. Escritos a mano,
 * "Grundfos", "GRUNDFOS" y "grundfos" son tres marcas distintas para cualquier
 * reporte, y la pregunta "cuántas bombas Grundfos tenemos" deja de tener una
 * respuesta.
 *
 * Los cuatro van juntos en una sola pantalla porque se cargan juntos: quien
 * está dando de alta un equipo nuevo suele encontrarse con que le falta el
 * sector, el tipo y la marca al mismo tiempo.
 */
export function CatalogosEquipo({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const [solapa, setSolapa] = useState<Solapa>('tipos');

  return (
    <Modal titulo="Listas de equipos" abierto={abierto} tamano="ancho" onCerrar={onCerrar}>
      <CuerpoVentana>
        <Pestanas
          etiqueta="Qué lista"
          pestanas={SOLAPAS}
          elegida={solapa}
          onCambio={setSolapa}
        >
          {solapa === 'ubicaciones' && (
            <ListaSimple
              catalogo="ubicaciones-equipo"
              que="sector"
              ejemplo="Caldera"
              ayuda="Dónde está la máquina dentro de la planta."
            />
          )}
          {solapa === 'tipos' && (
            <ListaSimple
              catalogo="tipos-equipo-planta"
              que="tipo"
              ejemplo="Bomba"
              ayuda="Qué clase de máquina es. Sirve para preguntar después cuántas bombas hay y cuánto cuestan."
            />
          )}
          {solapa === 'marcas' && (
            <ListaSimple
              catalogo="marcas-equipo"
              que="marca"
              ejemplo="Grundfos"
              ayuda="Cada marca puede tener sus modelos, que se cargan en la solapa de al lado."
            />
          )}
          {solapa === 'modelos' && <ListaModelos />}
        </Pestanas>

        <AccionesVentana>
          <Button variant="outline" onClick={onCerrar}>
            Cerrar
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}

/** Los tres catálogos que son solo un nombre. */
function ListaSimple({
  catalogo,
  que,
  ejemplo,
  ayuda,
}: {
  catalogo: 'ubicaciones-equipo' | 'tipos-equipo-planta' | 'marcas-equipo';
  que: string;
  ejemplo: string;
  ayuda: string;
}) {
  const catalogos = useCatalogoEquipos();
  const consulta =
    catalogo === 'ubicaciones-equipo'
      ? catalogos.ubicaciones
      : catalogo === 'tipos-equipo-planta'
        ? catalogos.tipos
        : catalogos.marcas;

  const crear = useCrearItemCatalogo(catalogo);
  const actualizar = useActualizarItemCatalogo(catalogo);
  const eliminar = useEliminarItemCatalogo(catalogo);
  const [nombre, setNombre] = useState('');

  const agregar = async () => {
    const limpio = nombre.trim();
    if (!limpio) return;
    await crear.mutateAsync({ nombre: limpio });
    setNombre('');
  };

  const borrar = async (item: ItemCatalogoEquipo) => {
    if (!(await confirmar({
      titulo: `¿Eliminar ${que} "${item.nombre}"?`,
      aceptar: 'Eliminar',
      peligro: true,
    }))) return;
    await eliminar.mutateAsync(item.id);
  };

  if (consulta.isLoading) return <Cargando />;
  if (consulta.error) return <MensajeError error={consulta.error} />;
  const items = consulta.data ?? [];

  return (
    <>
      <Nota>{ayuda}</Nota>

      <div className="flex flex-wrap gap-2">
        <Input
          className="w-auto min-w-0 flex-[1_1_14rem]"
          aria-label={`Nuevo ${que}`}
          value={nombre}
          placeholder={`Nuevo ${que}. Por ejemplo: ${ejemplo}`}
          onChange={(e) => setNombre(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void agregar();
            }
          }}
        />
        <Button
          className="max-sm:h-11 max-sm:w-full"
          onClick={agregar}
          disabled={!nombre.trim() || crear.isPending}
        >
          <Plus aria-hidden />
          {crear.isPending ? 'Agregando…' : 'Agregar'}
        </Button>
      </div>

      {crear.error && <MensajeError error={crear.error} />}
      {eliminar.error && <MensajeError error={eliminar.error} />}

      {items.length === 0 ? (
        <EstadoVacio>Todavía no hay ningún {que} cargado.</EstadoVacio>
      ) : (
        <Lista>
          {items.map((item) => (
            // Solo se borra lo que nadie usa: si está en uso, lo correcto es
            // desactivarlo, que lo saca de los desplegables sin tocar los
            // equipos que ya lo tienen.
            <RenglonCatalogo
              key={item.id}
              nombre={item.nombre}
              uso={item.equipos === 0 ? 'sin uso' : `${item.equipos} equipo(s)`}
              activo={item.activo}
              onAlternar={() => actualizar.mutate({ id: item.id, activo: !item.activo })}
              onEliminar={item.equipos === 0 ? () => borrar(item) : undefined}
            >
              {item.nombre}
            </RenglonCatalogo>
          ))}
        </Lista>
      )}
    </>
  );
}

/** Los modelos, que cuelgan de una marca. */
function ListaModelos() {
  const { marcas } = useCatalogoEquipos();
  const modelos = useTodosLosModelos();
  const crear = useCrearModelo();
  const actualizar = useActualizarModelo();
  const eliminar = useEliminarModelo();

  const [marcaId, setMarcaId] = useState('');
  const [nombre, setNombre] = useState('');

  const agregar = async () => {
    const limpio = nombre.trim();
    if (!limpio || !marcaId) return;
    await crear.mutateAsync({ marcaId, nombre: limpio });
    setNombre('');
  };

  const borrar = async (m: ModeloEquipo) => {
    if (!(await confirmar({
      titulo: `¿Eliminar el modelo "${m.nombre}" de ${m.marcaNombre}?`,
      aceptar: 'Eliminar',
      peligro: true,
    }))) return;
    await eliminar.mutateAsync(m.id);
  };

  if (marcas.isLoading || modelos.isLoading) return <Cargando />;
  if (marcas.error) return <MensajeError error={marcas.error} />;

  const listaMarcas = marcas.data ?? [];
  const lista = modelos.data ?? [];

  if (listaMarcas.length === 0) {
    return (
      <EstadoVacio>
        Un modelo siempre pertenece a una marca, así que primero hay que cargar la marca en la
        solapa de al lado.
      </EstadoVacio>
    );
  }

  return (
    <>
      <Nota>
        Un modelo pertenece a una marca: un «5030» de Grundfos no es el mismo que uno de Siemens.
        Por eso el nombre puede repetirse entre marcas distintas, pero no dentro de la misma.
      </Nota>

      <div className="flex flex-wrap gap-2">
        <NativeSelect
          className="min-w-0 flex-[1_1_9rem]"
          aria-label="Marca del modelo nuevo"
          value={marcaId}
          onChange={(e) => setMarcaId(e.target.value)}
        >
          <NativeSelectOption value="">Marca…</NativeSelectOption>
          {listaMarcas.map((m) => (
            <NativeSelectOption key={m.id} value={m.id}>
              {m.nombre}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Input
          className="w-auto min-w-0 flex-[1_1_14rem]"
          aria-label="Nuevo modelo"
          value={nombre}
          placeholder="Nuevo modelo. Por ejemplo: CR 5-10"
          onChange={(e) => setNombre(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void agregar();
            }
          }}
        />
        <Button
          className="max-sm:h-11 max-sm:w-full"
          onClick={agregar}
          disabled={!nombre.trim() || !marcaId || crear.isPending}
          title={marcaId ? undefined : 'Elegí primero la marca'}
        >
          <Plus aria-hidden />
          {crear.isPending ? 'Agregando…' : 'Agregar'}
        </Button>
      </div>

      {crear.error && <MensajeError error={crear.error} />}
      {eliminar.error && <MensajeError error={eliminar.error} />}

      {lista.length === 0 ? (
        <EstadoVacio>Todavía no hay ningún modelo cargado.</EstadoVacio>
      ) : (
        <Lista>
          {lista.map((m) => (
            <RenglonCatalogo
              key={m.id}
              nombre={m.nombre}
              uso={m.equipos === 0 ? 'sin uso' : `${m.equipos} equipo(s)`}
              activo={m.activo}
              onAlternar={() => actualizar.mutate({ id: m.id, activo: !m.activo })}
              onEliminar={m.equipos === 0 ? () => borrar(m) : undefined}
            >
              <span className="text-muted-foreground">{m.marcaNombre} · </span>
              {m.nombre}
            </RenglonCatalogo>
          ))}
        </Lista>
      )}
    </>
  );
}
