import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { UsuarioActual } from '../comun/decoradores/usuario-actual.decorator';
import type { DatosSesion } from './tokens';
import { IniciarSesionDto } from './dto/iniciar-sesion.dto';
import { SesionService } from './sesion.service';

@Controller('sesion')
export class SesionController {
  constructor(private readonly sesion: SesionService) {}

  // Iniciar sesion: regresa { token, usuario }.
  @Post()
  @HttpCode(200)
  iniciar(@Body() datos: IniciarSesionDto) {
    return this.sesion.iniciarSesion(datos.correo, datos.contrasenia);
  }

  // Quien tiene la sesion abierta.
  @Get()
  actual(@UsuarioActual() sesion: DatosSesion) {
    return this.sesion.usuarioActual(sesion.idUsuario);
  }
}
