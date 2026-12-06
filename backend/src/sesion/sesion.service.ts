import { Inject, Injectable } from '@nestjs/common';
import { NoAutorizadoError } from '../comun/errores';
import type { Usuario } from '../usuarios/dominio/entidades';
import type { UsuarioRepository } from '../usuarios/dominio/usuario.repository';
import { USUARIO_REPOSITORY } from '../usuarios/usuarios.tokens';
import { contraseniaCorrecta } from './contrasenias';
import { crearToken } from './tokens';

// El mismo mensaje si no existe el correo o si la contrasenia esta mal,
// para no decirle a nadie que correos tienen cuenta.
export class CredencialesInvalidasError extends NoAutorizadoError {
  constructor() {
    super('El correo o la contraseña no son correctos.');
  }
}

export class SesionInvalidaError extends NoAutorizadoError {
  constructor() {
    super('Tu sesión terminó. Vuelve a iniciar sesión.');
  }
}

// C2 Iniciar Sesion: la clienta o el personal entra con correo y contrasenia.
@Injectable()
export class SesionService {
  constructor(
    @Inject(USUARIO_REPOSITORY)
    private readonly usuarios: UsuarioRepository,
  ) {}

  async iniciarSesion(correo: string, contrasenia: string): Promise<{ token: string; usuario: Usuario }> {
    const encontrado = await this.usuarios.buscarPorCorreo(correo);
    if (!encontrado || !(await contraseniaCorrecta(contrasenia, encontrado.contraseniaHash))) {
      throw new CredencialesInvalidasError();
    }
    const usuario: Usuario = {
      idUsuario: encontrado.idUsuario,
      nombre: encontrado.nombre,
      apellido: encontrado.apellido,
      correo: encontrado.correo,
      rol: encontrado.rol,
    };
    return { token: crearToken({ idUsuario: usuario.idUsuario, rol: usuario.rol }), usuario };
  }

  // Para que la pagina revise al abrir si su token sigue sirviendo.
  async usuarioActual(idUsuario: number): Promise<Usuario> {
    const usuario = await this.usuarios.buscarPorId(idUsuario);
    if (!usuario) {
      throw new SesionInvalidaError();
    }
    return usuario;
  }
}
