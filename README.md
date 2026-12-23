# Phonebook Backend

Backend Express para una aplicación de agenda telefónica. Guarda los contactos en MongoDB con Mongoose y sirve la interfaz compilada desde `dist/`.

## Repositories

- [Phonebook](https://github.com/nix-star/fso-phonebook-backend)
- [Pokedex](https://github.com/nix-star/fso-pokedex)

## Deployments

- [Phonebook](https://fso-phonebook-backend-nm85.onrender.com/)
- [Pokedex](https://fso-pokedex-tza7.onrender.com/)

## Requisitos

- Node.js (el workflow de CI usa Node.js 24)
- MongoDB disponible en la URI configurada

## Instalación y ejecución

Instalá las dependencias:

```bash
npm ci
```

Creá un archivo `.env` en la raíz del proyecto:

```env
PORT=3001
MONGODB_URI=mongodb://127.0.0.1:27017/phonebook
E2E_TEST_DATABASE_URI=mongodb://127.0.0.1:27017/phonebook-e2e
```

Usá una base distinta para E2E y no subas `.env` al repositorio. MongoDB debe estar iniciado antes de ejecutar la aplicación.

Para iniciar el servidor:

```bash
npm start
```

Durante el desarrollo, podés usar el modo watch:

```bash
npm run dev
```

La aplicación queda disponible en `http://localhost:3001` si `PORT` tiene el valor del ejemplo.

## API

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/info` | Muestra la cantidad de contactos y la fecha actual. |
| `GET` | `/api/persons` | Devuelve todos los contactos. |
| `GET` | `/api/persons/:id` | Devuelve un contacto por ID. |
| `POST` | `/api/persons` | Crea un contacto. |
| `PUT` | `/api/persons/:id` | Actualiza un contacto. |
| `DELETE` | `/api/persons/:id` | Elimina un contacto. |

Ejemplo de cuerpo para crear o actualizar un contacto:

```json
{
  "name": "Ada Lovelace",
  "number": "040-12345678"
}
```

El nombre es obligatorio y debe tener al menos 3 caracteres. El número es obligatorio, debe tener al menos 8 caracteres y cumplir el formato `2 o 3 dígitos-guion-dígitos`; por ejemplo, `040-12345678`. La regla actual permite **un solo guion**, por lo que `11-5954-1078` no pasa la validación. Los contactos que ya estaban guardados no se vuelven a validar al consultarlos.

Los IDs malformados y los errores de validación responden con HTTP `400`. Al eliminar o actualizar, la API responde `404` si el contacto no existe; una eliminación exitosa responde `204`.

## Pruebas y lint

Las pruebas de API usan un modelo simulado y no necesitan conectarse a MongoDB:

```bash
npm test
```

Para revisar el estilo:

```bash
npm run eslint
```

Las pruebas E2E usan Playwright y una base MongoDB dedicada. Instala Chromium una vez:

```bash
npx playwright install chromium
```

Con MongoDB iniciado y `E2E_TEST_DATABASE_URI` definido en `.env`, ejecutá:

```bash
npm run test:e2e
```

El comando de prueba va separado de la línea `E2E_TEST_DATABASE_URI` de `.env`; no incluyas `npm run test:e2e` dentro del valor de la URI. Playwright inicia el backend en el puerto `3002` por defecto. Podés cambiarlo con `E2E_PORT`.

Las pruebas E2E crean contactos con nombres únicos y los eliminan al terminar. En GitHub Actions se inicia un servicio MongoDB temporal, así que no hace falta configurar una URI de MongoDB como secret.

## Build y despliegue

El directorio `dist/` contiene la interfaz ya compilada que sirve el backend. El workflow de GitHub Actions comprueba que esté presente antes de ejecutar las pruebas E2E.

El script `npm run build:ui` recompila la interfaz desde `../../part2/phonebook`; requiere que el repositorio esté en la estructura de carpetas local de Full Stack Open. No está disponible en un checkout independiente de este backend.

`npm run deploy:full` ejecuta ese build y luego hace `git add .`, `git commit` y `git push`. Usalo solo cuando quieras realizar esas operaciones de Git. El workflow de GitHub Actions despliega mediante el webhook de Render configurado en `RENDER_DEPLOY_HOOK`.

El workflow también usa `DISCORD_WEBHOOK` para las notificaciones. La creación automática de tags necesita que el `GITHUB_TOKEN` tenga permiso de escritura sobre `contents`.
