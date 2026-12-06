import { Rol, Usuario, UsuarioConContrasenia } from './entidades';

export interface UsuarioRepository {
  buscarRol(idUsuario: number): Promise<Rol | null>;
  buscarPorId(idUsuario: number): Promise<Usuario | null>;
  buscarPorCorreo(correo: string): Promise<UsuarioConContrasenia | null>;
}
