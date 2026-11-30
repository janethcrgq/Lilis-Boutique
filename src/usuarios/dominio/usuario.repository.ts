import { Rol } from './entidades';

export interface UsuarioRepository {
  buscarRol(idUsuario: number): Promise<Rol | null>;
}
