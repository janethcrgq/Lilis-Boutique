// Antes estaban en backend/test/direccion-entrega.spec.ts y leian public/js/direccionEntrega.js.
import { describe, expect, it } from 'vitest';
import { validarDireccion } from './direccion.js';

const zonas = [{ idZona: 1 }];

describe('BUG-02: mensajes por campo en el formulario', () => {
  it('marca todos los obligatorios vacios y enfoca el primero', () => {
    const r = validarDireccion({}, zonas);
    expect(r.datos).toBeNull();
    for (const id of ['calle', 'numero', 'colonia', 'zona']) {
      expect(r.errores[id]).toBe('Este campo es requerido');
    }
    expect(r.primero).toBe('calle');
  });

  it('marca solo la calle omitida y limpia el error al corregir', () => {
    const valores = { calle: '  ', numero: '10', colonia: 'Centro', zona: '1' };
    const r = validarDireccion(valores, zonas);
    expect(r.datos).toBeNull();
    expect(r.errores.calle).toBe('Este campo es requerido');
    expect(r.errores.numero).toBe('');

    const corregido = validarDireccion({ ...valores, calle: 'Hidalgo' }, zonas);
    expect(corregido.datos).toEqual({ calle: 'Hidalgo', numeroCasa: '10', colonia: 'Centro', idZona: 1 });
    expect(corregido.errores.calle).toBe('');
  });

  it('impide continuar con una zona fuera de cobertura', () => {
    const r = validarDireccion({ calle: 'Hidalgo', numero: '10', colonia: 'Centro', zona: 'fuera' }, zonas);
    expect(r.datos).toBeNull();
  });
});
