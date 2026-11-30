import { Injectable } from '@nestjs/common';
import { Rol } from '../dominio/entidades';
import { UsuarioRepository } from '../dominio/usuario.repository';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class UsuarioPrismaRepository implements UsuarioRepository {
  constructor(private readonly prisma: PrismaService) {}

  async buscarRol(idUsuario: number): Promise<Rol | null> {
    const usuario = await this.prisma.usuario.findUnique({
      where: { idUsuario },
    });
    return usuario ? usuario.rol : null;
  }
}
