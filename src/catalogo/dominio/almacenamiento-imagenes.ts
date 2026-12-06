// Adaptador al lugar donde viven las imagenes de las variantes.
// La base de datos solo guarda la URL que regresa guardar().
export interface AlmacenamientoImagenes {
  // extension con punto: '.jpg', '.png' o '.webp'.
  guardar(contenido: Buffer, extension: string): Promise<string>;
  // Si la imagen ya no existe no pasa nada.
  eliminar(url: string): Promise<void>;
}
