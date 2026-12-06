import { Injectable } from '@nestjs/common';
import { Rol, Usuario, UsuarioConContrasenia } from '../dominio/entidades';
import { UsuarioRepository } from '../dominio/usuario.repository';
import { PrismaService } from '../../prisma/prisma.service';

const CAMPOS = { idUsuario: true, nombre: true, apellido: true, correo: true, rol: true } as const;

@Injectable()
export class UsuarioPrismaRepository implements UsuarioRepository {
  constructor(private readonly prisma: PrismaService) {}

  async buscarRol(idUsuario: number): Promise<Rol | null> {
    const usuario = await this.prisma.usuario.findUnique({
      where: { idUsuario },
    });
    return usuario ? usuario.rol : null;
  }

  buscarPorId(idUsuario: number): Promise<Usuario | null> {
    return this.prisma.usuario.findUnique({ where: { idUsuario }, select: CAMPOS });
  }

  buscarPorCorreo(correo: string): Promise<UsuarioConContrasenia | null> {
    return this.prisma.usuario.findUnique({
      where: { correo },
      select: { ...CAMPOS, contraseniaHash: true },
    });
  }
}
