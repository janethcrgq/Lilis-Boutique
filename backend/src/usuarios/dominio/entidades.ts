export type Rol = 'CLIENTE' | 'DUENA' | 'VENDEDORA';

// Lo que se puede mandar a la pagina (sin la contrasenia).
export interface Usuario {
  idUsuario: number;
  nombre: string;
  apellido: string;
  correo: string;
  rol: Rol;
}

export interface UsuarioConContrasenia extends Usuario {
  contraseniaHash: string;
}
