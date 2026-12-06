# Lili's Boutique

Tienda en línea de Lili's Boutique (Cd. Obregón, Sonora). El proyecto tiene dos partes,
cada una con su propio `package.json`:

| Carpeta     | Qué es                                                         | Puerto |
|-------------|----------------------------------------------------------------|--------|
| `backend/`  | API REST en NestJS 12 + Prisma 6 + MySQL                       | 3000   |
| `frontend/` | Página web en React 19 + Vite (React Router para las pantallas) | 5173   |

El frontend llama a la API del backend. Para comprar o usar el panel hay que **iniciar sesión**
con correo y contraseña; el catálogo se puede ver sin cuenta.

## Requisitos

- Node.js 20 o más nuevo
- MySQL con la base `lilis_boutique` creada

## Backend

```bash
cd backend
npm install
cp .env.example .env        # y pon tu usuario y contraseña de MySQL
npx prisma migrate deploy   # crea las tablas
npm run seed                # datos de prueba (clientas, productos, pedidos)
npm run start:dev           # http://localhost:3000
```

Variables del `.env`:

- `DATABASE_URL`: conexión a MySQL.
- `PORT`: puerto de la API (3000).
- `SESION_SECRETO`: texto largo y secreto con el que se firman los tokens de sesión. Si falta,
  el backend inventa uno al arrancar y todas las sesiones se cierran cada vez que se reinicia.
- `FRONTEND_URL`: dirección del frontend al que se le permite llamar a la API (CORS).
  Si no se pone, se usa `http://localhost:5173`.
- `BANCO_BOUTIQUE` y `CLABE_BOUTIQUE`: datos que ve la clienta al pagar con transferencia.

Pruebas:

```bash
npm test          # pruebas unitarias (74)
npm run test:e2e  # prueba e2e (necesita la base de datos)
```

Las imágenes de productos y los comprobantes se guardan en `backend/uploads/` y la API los
sirve en `http://localhost:3000/uploads/...`.

## Frontend

Con el backend encendido:

```bash
cd frontend
npm install
npm run dev       # http://localhost:5173
```

Si el backend está en otra dirección, crea `frontend/.env` (ver `.env.example`):

```
VITE_API_URL=http://localhost:3000
```

Otros comandos:

```bash
npm test          # pruebas del formulario de dirección (3)
npm run build     # versión para publicar en frontend/dist
```

### Pantallas

Clientas (proceso de compra; todas menos el catálogo piden iniciar sesión):

| Ruta                | Pantalla                                      |
|---------------------|-----------------------------------------------|
| `/iniciar-sesion`   | Iniciar sesión (clientas y personal)          |
| `/catalogo`         | Catálogo (`?categoria=Vestidos` para filtrar) |
| `/bolsa`            | Bolsa de compra                               |
| `/entrega`          | Dirección o recoger en boutique               |
| `/pago`             | Método de pago                                |
| `/confirmacion`     | Confirmación del pedido                       |
| `/pedidos/:id`      | Estado del pedido, pago y comprobante         |
| `/mis-pedidos`      | Mis pedidos                                   |

Panel de la boutique (piden sesión de la Dueña o la Vendedora):

| Ruta                       | Pantalla                                   |
|----------------------------|--------------------------------------------|
| `/panel/pedidos`           | Pedidos: lista, búsqueda y pestañas        |
| `/panel/pedidos/:id`       | Detalle: aprobar/rechazar pago, cobrar y entregar, entregar, cancelar |
| `/panel/pagos`             | Aprobar transferencias y cobrar con folio  |
| `/panel/reporte`           | Reporte de ingresos (solo la Dueña)        |
| `/panel/catalogo`          | Catálogo de productos (solo la Dueña)      |
| `/panel/productos/nuevo`   | Agregar producto                           |
| `/panel/productos/:id`     | Editar producto                            |

## Iniciar sesión

- `POST /sesion` con `{ correo, contrasenia }` regresa `{ token, usuario }`. El token dura 8 horas.
- El frontend guarda el token y lo manda en cada petición: `Authorization: Bearer <token>`.
- `GET /sesion` dice quién tiene la sesión abierta. Cerrar sesión es borrar el token en la página.
- Las contraseñas se guardan con hash (`scrypt`), nunca tal cual.
- Sin sesión la API responde 401; con la sesión de otro rol, 403. El catálogo (`/productos`) y
  las zonas de envío no piden sesión.

### Cuentas de prueba (después de `npm run seed`)

| Correo                        | Rol       |
|-------------------------------|-----------|
| `maria@correo.com`            | Clienta   |
| `sofia@correo.com`            | Clienta   |
| `daniela@correo.com`          | Clienta   |
| `duena@lilisboutique.com`     | Dueña     |
| `vendedora@lilisboutique.com` | Vendedora |

Todas usan la contraseña de prueba `CONTRASENIA_PRUEBA` de `backend/src/datos/seed.ts`.
Si tu base de datos se llenó antes de que existiera el inicio de sesión, vuelve a correr
`npm run seed` (borra los datos y los carga de nuevo): las cuentas viejas no tienen contraseña
y no pueden entrar.

Tarjetas de prueba: cualquier número válido es aprobado; si termina en `0002` el banco lo
rechaza y si termina en `0119` la pasarela no responde.
