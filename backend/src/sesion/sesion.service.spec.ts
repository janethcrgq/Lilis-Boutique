import type { UsuarioConContrasenia } from '../usuarios/dominio/entidades';
import type { UsuarioRepository } from '../usuarios/dominio/usuario.repository';
import { cifrarContrasenia, contraseniaCorrecta } from './contrasenias';
import { CredencialesInvalidasError, SesionService } from './sesion.service';
import { crearToken, DURACION_SESION_MS, leerToken } from './tokens';

describe('C2 Iniciar Sesion', () => {
  let servicio: SesionService;
  let maria: UsuarioConContrasenia;

  beforeAll(async () => {
    maria = {
      idUsuario: 3,
      nombre: 'Maria',
      apellido: 'Lopez',
      correo: 'maria@correo.com',
      rol: 'CLIENTE',
      contraseniaHash: await cifrarContrasenia('secreta-123'),
    };
    const repo: UsuarioRepository = {
      buscarRol: () => Promise.resolve(null),
      buscarPorId: (id) => Promise.resolve(id === 3 ? maria : null),
      buscarPorCorreo: (correo) => Promise.resolve(correo === maria.correo ? maria : null),
    };
    servicio = new SesionService(repo);
  });

  it('entra con el correo y la contrasenia correctos y no regresa el hash', async () => {
    const { token, usuario } = await servicio.iniciarSesion('maria@correo.com', 'secreta-123');
    expect(usuario).toEqual({ idUsuario: 3, nombre: 'Maria', apellido: 'Lopez', correo: 'maria@correo.com', rol: 'CLIENTE' });
    expect(leerToken(token)).toEqual({ idUsuario: 3, rol: 'CLIENTE' });
  });

  it('rechaza una contrasenia incorrecta o un correo sin cuenta con el mismo mensaje', async () => {
    await expect(servicio.iniciarSesion('maria@correo.com', 'otra')).rejects.toThrow(CredencialesInvalidasError);
    await expect(servicio.iniciarSesion('nadie@correo.com', 'secreta-123')).rejects.toThrow('El correo o la contraseña no son correctos.');
  });

  it('las contrasenias del seed anterior (pendiente) no sirven para entrar', async () => {
    expect(await contraseniaCorrecta('pendiente', 'pendiente')).toBe(false);
  });

  it('un token alterado o vencido ya no sirve', () => {
    const token = crearToken({ idUsuario: 3, rol: 'CLIENTE' }, 1_000);
    expect(leerToken(token, 2_000)).toEqual({ idUsuario: 3, rol: 'CLIENTE' });
    expect(leerToken(token, 1_000 + DURACION_SESION_MS)).toBeNull();

    // Cambiar el rol a DUENA sin volver a firmar.
    const [cuerpo, firma] = token.split('.');
    const datos = JSON.parse(Buffer.from(cuerpo, 'base64url').toString('utf8')) as Record<string, unknown>;
    const alterado = Buffer.from(JSON.stringify({ ...datos, rol: 'DUENA' })).toString('base64url');
    expect(leerToken(`${alterado}.${firma}`, 2_000)).toBeNull();
  });
});
