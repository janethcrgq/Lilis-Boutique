# Lili's Boutique

Tienda en línea de Lili's Boutique (Cd. Obregón, Sonora). El proyecto tiene dos partes,
cada una con su propio `package.json`:

| Carpeta     | Qué es                                                         | Puerto |
|-------------|----------------------------------------------------------------|--------|
| `backend/`  | API REST en NestJS 12 + Prisma 6 + MySQL                       | 3000   |
| `frontend/` | Página web en React 19 + Vite (React Router para las pantallas) | 5173   |

El frontend llama a la API del backend. La persona que usa la página se identifica con el
header `x-id-cliente` (se elige en "Entrar como" de la cabecera).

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
- `FRONTEND_URL`: dirección del frontend al que se le permite llamar a la API (CORS).
  Si no se pone, se usa `http://localhost:5173`.
- `BANCO_BOUTIQUE` y `CLABE_BOUTIQUE`: datos que ve la clienta al pagar con transferencia.

Pruebas:

```bash
npm test          # pruebas unitarias (44)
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

Clientas (proceso de compra):

| Ruta                | Pantalla                                      |
|---------------------|-----------------------------------------------|
| `/catalogo`         | Catálogo (`?categoria=Vestidos` para filtrar) |
| `/bolsa`            | Bolsa de compra                               |
| `/entrega`          | Dirección o recoger en boutique               |
| `/pago`             | Método de pago                                |
| `/confirmacion`     | Confirmación del pedido                       |
| `/pedidos/:id`      | Estado del pedido, pago y comprobante         |
| `/mis-pedidos`      | Mis pedidos                                   |

Panel de la boutique (Dueña y Vendedora):

| Ruta                       | Pantalla                                   |
|----------------------------|--------------------------------------------|
| `/panel/pagos`             | Aprobar transferencias y cobrar con folio  |
| `/panel/reporte`           | Reporte de ingresos (solo la Dueña)        |
| `/panel/catalogo`          | Catálogo de productos (solo la Dueña)      |
| `/panel/productos/nuevo`   | Agregar producto                           |
| `/panel/productos/:id`     | Editar producto                            |

### Usuarios de prueba (después de `npm run seed`)

- Clientas: María López (3), Sofía Ramírez (4), Daniela Torres (5).
- Panel: Ana Lilia Hermosillo, Dueña (1); Liliana Valdez, Vendedora (2).

Tarjetas de prueba: cualquier número válido es aprobado; si termina en `0002` el banco lo
rechaza y si termina en `0119` la pasarela no responde.
