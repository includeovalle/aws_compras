# Node 22 template Template

## Instalacion:

Este proyecto se compone con dos archivos `package.json` uno en el backend (raiz) otro en la carpeta frontend por lo que cada ambiente maneja sus propias dependencias de manera indepenediente.

Tanto el backend (raiz) como la carpeta frontend contienen un archivo `.nvmrc`

Por lo que descagaremos [NVM](https://github.com/nvm-sh/nvm?tab=readme-ov-file#installing-and-updating)

Posterior a eso instalaremos la version del .nmvrc con el comando en tu terminal:

`nvm install ` tanto en el proyecto raiz como en la carpeta `frontend`

Tenemos todo listo para instalar las dependencias del proyecto; desde la carpeta raiz del proyecto usa el siguiente codigo:

`npm install && cd frontend && npm install`

## Scripts:

### Backend:

    -	`npm run dev
    -	`npm run serve
    -	`db:generate`
    -	`db:push`
    -	`compile`
    -	`test`
    -	`test:all`

### Frontend

    - `npm run dev
    -  `npm run build`

### Backend

El backend esta configurado para servir el build del /frontend/dist.
Esta escrito con node 22+ esto significa que tiene soporte para typescript por defecto.
Adicional estamos evitando el uso de frameworks, por lo que se aprovecha al maximo node.js.
Se ha configurado drizzle para generar las tablas en la base de datos.

### Frontend

En el frontend estamos empaquetando con vite, aprovechando el vite build y sus configuraciones de webpack.
Esta pensado para crear [Web-components](https://developer.mozilla.org/en-US/docs/Web/API/Web_components) de javascript puros a la vez que se trabaja con css y html puros.

Los archivos .js que se quieren incluir en build del frontend se deben incluir en /frontend/vite.config.js

## Estructura

---

```
frontend/
| foro/
| | index.html
| | index.js
| protected/
| | index.html
| | index.js
| public/
| | assets
| styles/
| | components
| | index.css
| | keyframes
| | reset.css
| | utils.css
| | variables.css
| tablero/
| | index.html
| | index.js
| .gitignore
| index.html
| main.js
| package.json
| vite.config.js
```

---

```
backend/
| .git/
| db/
| | drizzle/
| | schema/
| | | users/
| | | index.ts
| | db-read.test.ts
| | deleter.drizzle.ts
| | index.ts
| | pool.deleter.drizzle.ts
| | pool.reader.drizzle.ts
| | pool.writer.drizzle.ts
| | reader.drizzle.ts
| | writer.drizzle.ts
| lib/
| | user/
| | README.md
| | index.ts
| middleware/
| | allowCors.ts
| | index.ts
| | jsonParser.ts
| | parserCookies.ts
| | routerHandler.ts
| | sessionGatedViews.ts
| | sessionHandler.ts
| | staticFileHandler.ts
| scripts/
| | serve.sh*
| src/
| | error/
| | logger/
| | singleton/
| | user/
| | index.ts
| | userInfo.js
| | visionGeneral.js
| test/
| | index.ts
| .gitignore
| .nvmrc
| README.md
| config.ts
| drizzle.config.ts
| index.ts
| package.json
| tsconfig.build.json
| tsconfig.json
| utils.ts
```

NOTA:
Este proyecto necesita valores válidos para la base de datos PostgreSQL en el archivo `.env`
.
Actualizar `lib/db/index` para cargar más o menos roles de usuario para la base de datos

Actualmente :

Se espera que `.env` contenga valores para:

```
PORT=port_for_server_to_run
DB_READ_USER=your_user
DB_WRITE_USER=your_user
DB_DELETE_USER=your_user
DB_HOST=localhost
DATABASE=your_db_name
PASSWORD_WRITE=your_user_password
PASSWORD_READ= your_user_password
PASSWORD_DELETE=your_user_password
DB_PORT=number_for_db_port
```
