import { useMemo, useState } from 'react';
import { useAsignarEquipo } from '@/api/equiposIt';
import { useCrearResponsable, useResponsables } from '@/api/responsables';
import { AccionesVentana, Campo, CuerpoVentana, Nota } from '@/componentes/Campos';
import { SelectorCatalogo } from '@/componentes/SelectorCatalogo';
import { MensajeError } from '@/componentes/Estados';
import { Modal } from '@/componentes/Modal';
import { Button } from '@/componentes/ui/button';
import { Input } from '@/componentes/ui/input';
import type { EquipoIt } from '@/tipos/equipoIt';
import { nombreDelEquipo } from './comun';

export function ModalAsignar({ equipo, alCerrar }: { equipo: EquipoIt; alCerrar: () => void }) {
  // Responsables, NO usuarios del sistema: quien tiene el equipo casi nunca
  // entra al sistema, y a veces ni siquiera es una persona.
  const { data: responsables } = useResponsables(true);
  const crearResponsable = useCrearResponsable();
  const asignar = useAsignarEquipo(equipo.id);
  const [responsableId, setResponsableId] = useState<string>('');
  const [motivo, setMotivo] = useState('');

  const opciones = useMemo(() => responsables ?? [], [responsables]);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    await asignar.mutateAsync({
      responsableId: responsableId || null,
      motivo: motivo || undefined,
    });
    alCerrar();
  };

  return (
    <Modal titulo={`¿Quién tiene ${nombreDelEquipo(equipo)}?`} abierto onCerrar={alCerrar}>
      <CuerpoVentana onEnviar={enviar}>
        <Nota>
          Actualmente: <strong>{equipo.responsableNombre ?? 'en depósito'}</strong>
        </Nota>

        <SelectorCatalogo
          id="asignar-responsable"
          etiqueta="Queda a cargo de"
          valor={responsableId}
          opciones={opciones}
          creando={crearResponsable.isPending}
          placeholder="— Devolver a depósito —"
          placeholderNuevo="Nombre de la persona o del sector"
          ayuda="Puede ser una persona o un sector. No es un usuario del sistema."
          onCambiar={setResponsableId}
          onCrear={async (nombre) => (await crearResponsable.mutateAsync({ nombre })).id}
        />

        <Campo etiqueta="Motivo">
          {(p) => (
            <Input
              {...p}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ingreso de personal, cambio de sector, reparación…"
              minLength={3}
            />
          )}
        </Campo>

        {asignar.error && <MensajeError error={asignar.error} />}

        <AccionesVentana>
          <Button variant="outline" onClick={alCerrar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={asignar.isPending}>
            {asignar.isPending ? 'Guardando…' : 'Confirmar'}
          </Button>
        </AccionesVentana>
      </CuerpoVentana>
    </Modal>
  );
}
