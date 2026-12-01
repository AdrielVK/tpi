# TP Integrador SIG: guía de puesta en marcha

Esta guía permite levantar el entorno completo (base espacial + servidor de mapas) en tu máquina después de clonar el repositorio.

## Qué se levanta

| Servicio | Contenedor | Para qué sirve | Puerto en tu máquina |
|---|---|---|---|
| PostgreSQL + PostGIS | `sig_postgis` | Base de datos espacial (`tpi`, esquema `ign250`) | `5433` |
| GeoServer | `sig_geoserver` | Servidor de mapas (WMS / WFS / WFS-T) | `8081` |
| pgAdmin web (opcional) | `sig_pgadmin` | Administración de la base | `5050` |

## Estructura del repositorio

```
tpi/
├── frontend/            App web (React + OpenLayers)
├── servidor/
│   ├── docker-compose.yml
│   ├── scripts/         cargar_capas.sh, crear_geoserver.sh
│   ├── estilos/         SLD de GeoServer
│   ├── capas/           (NO está en Git) manual del IGN y carpeta datos/
│   └── tpi.dump         (NO está en Git) respaldo de la base, se baja de Drive
└── README.md
```

---

## 1. Requisitos previos

- **Git**.
- **Docker Desktop** (Windows/Mac) o Docker Engine + plugin compose (Linux).
  - En Windows: Docker Desktop → *Settings → Resources → WSL Integration* → activar tu distribución.
  - Trabajá siempre desde la **terminal de WSL** (Ubuntu), no desde PowerShell.
- **QGIS** (para explorar datos y armar el mapa final).
- Opcional: **pgAdmin 4** de escritorio.

Verificá que Docker funciona:

```bash
docker --version
docker compose version
```

## 2. Clonar el repositorio

```bash
git clone <URL_DEL_REPO>
cd tpi
```

> Cloná dentro del sistema de archivos de WSL (por ejemplo `~/develop/tpi`), no en `/mnt/c/...`. Es mucho más rápido.

## 3. Descargar los archivos que no están en Git

Se bajan del Drive del equipo (pedir el link):

1. **`tpi.dump`** → guardarlo en `servidor/tpi.dump`.
2. **Capas del IGN** (solo si vas a recargar datos desde cero) → `servidor/capas/datos/`.

## 4. Verificar que los puertos estén libres

Se usan los puertos `5433`, `8081` y `5050`. Verificá en PowerShell (Windows):

```powershell
netstat -ano | findstr ":5433 :8081 :5050"
```

Si alguno está ocupado, cambiá **solo el número de la izquierda** en `servidor/docker-compose.yml` (por ejemplo `"5434:5432"`) y **avisá al equipo**, porque cambian las URLs de conexión.

## 5. Levantar los contenedores

```bash
cd servidor
docker compose up -d
docker compose ps
```

Esperá a que:

- `sig_postgis` figure como `Up`.
- `sig_geoserver` figure como `Up (healthy)`. **La primera vez tarda 1 a 3 minutos.**

Para seguir el arranque de GeoServer:

```bash
docker compose logs -f geoserver
```

Se sale con `Ctrl + C`. El arranque terminó cuando aparece `Server startup in [...] milliseconds`.

## 6. Restaurar la base de datos

Desde `servidor/`, con `tpi.dump` en esa carpeta:

```bash
docker exec sig_postgis psql -U postgres -d tpi -c "CREATE EXTENSION IF NOT EXISTS postgis;"
docker exec -i sig_postgis pg_restore -U postgres -d tpi --no-owner < tpi.dump
```

Pueden aparecer algunos avisos (`already exists`) sobre la extensión; no son un problema.

Verificá la restauración:

```bash
docker exec sig_postgis psql -U postgres -d tpi -c "SELECT count(*) FROM geometry_columns WHERE f_table_schema='ign250';"
```

Debe devolver **47** (o **48** si ya existe la tabla `observaciones`).

## 7. Recrear la configuración de GeoServer

El data directory de GeoServer es un volumen local de cada máquina, así que cada uno lo arma con el script del repo:

```bash
chmod +x scripts/crear_geoserver.sh
./scripts/crear_geoserver.sh
```

Cada línea de publicación debe devolver `HTTP 201`. El workspace y el store pueden devolver `HTTP 401` o `409` si ya existían; no es un problema.

Después de publicar las capas, cargá los estilos SLD (vías de comunicación, símbolos puntuales y localidades):

```bash
chmod +x scripts/estilos.sh
./scripts/estilos.sh
```

Si GeoServer escucha solo por IPv6 en Windows, ejecutá `GEOSERVER_URL='http://[::1]:8081' ./scripts/estilos.sh`.

Debe devolver `HTTP 201` al crear cada estilo y `HTTP 200` al asignarlo. El script es idempotente (si el estilo ya existe, lo actualiza con `PUT`).

Entrá a la interfaz:

- URL: <http://localhost:8081/geoserver>
- Usuario: `admin`
- Contraseña: `geoserver`

Revisá en *Data → Layers* que estén las capas del workspace `sig`.

### Criterio de color de las vías de comunicación

**Clasificación.** La capa `red_vial` no distingue urbano/rural: la jerarquía se arma combinando `administra` × `tipo`. La red `Vecinal` es la red local (calles y caminos). Los cinco niveles de más a menos importante (grosores del tramo más cercano, < 1:500.000):

| Nivel | Filtro sobre `red_vial` | Grosor | Color | Casing |
|---|---|---|---|---|
| 1. Ruta nacional / internacional | `administra IN (Nacional, Internacional)` | 4.0 px (2x) | `#b3261e` | `#5c0f0a` |
| 2. Ruta provincial pavimentada | `Provincial` + `tipo LIKE '%Pavimentado%'` | 3.0 px (1.5x) | `#e07b27` | `#7d420c` |
| 3. Ruta provincial de tierra | `Provincial` + no pavimentado | 2.0 px (1x) | `#f0b95f` | `#92701f` |
| 4. Calle/camino local pavimentado | `Vecinal` + pavimentado | 2.0 px (1x) | `#f6dea6` | `#8f8260` |
| 5. Calle/camino local sin pavimentar | `Vecinal` + no pavimentado | 1.6 px (0.8x) | `#fbf2d8` | `#9a9384` |

Partición verificada: 8060 + 7678 + 9255 + 2744 + 91218 = 118955 features, sin solapamiento.

**Adaptación por escala.** El ancho no es fijo en todos los zooms (aplica a `red_vial` y `vias_secundarias`). El SLD usa cuatro tramos con `MinScaleDenominator`/`MaxScaleDenominator`:

| Escala de visualización | Factor de ancho |
|---|---|
| < 1:500.000 | 100% |
| 1:500.000 – 1:1.000.000 | ~88% |
| 1:1.000.000 – 1:2.000.000 | ~75% |
| ≥ 1:2.000.000 | piso constante |

Desde 1:2.000.000 el trazo no se reduce más: a nivel país queda fino pero legible y no se forma un "bulto". La leyenda se pide con `SCALE=250000` para mostrar una sola entrada por clase.

**Resto de vías.** `vias_secundarias` (huellas y senderos) usa otra familia, marrón/ocre, con la misma lógica: Huella/Rodera `#8d5a1e` (1x), Senda `#b07b33` (0.8x), Picada `#d3a86a` (0.6x, discontinua), y la misma adaptación por escala (piso desde 1:2.000.000). `red_ferroviaria` usa el símbolo convencional (gris oscuro con trazos blancos); puentes, señalizaciones, marcas y salvado de obstáculo usan símbolos puntuales.

**Por qué esa gama.**
- El **Manual de signos cartográficos del IGN** (en `servidor/capas/`) define los signos 41–48 (autopista, camino pavimentado, consolidado, tierra, huella, senda, picada) y un sistema de color de reproducción **CMYK** para imprenta. No fija una paleta RGB para web.
- No existe una norma ISO que obligue a colores de rutas: los estándares son nacionales (IGN, USGS, Ordnance Survey) o de facto. El más documentado y abierto es **OSM Carto**, que usa exactamente una rampa cálida con casing: motorway `#e892a2`, trunk `#f9b29c`, primary `#fcd6a4`, secondary `#f7fabf`, residential `#ffffff` (casing `#bbb`).
- El criterio sigue las variables visuales de Bertin/Imhof: el **tono** identifica "esto es una vía" (cualitativo) y la **luminosidad** codifica la importancia (ordinal), de oscuro a claro. Los tonos cálidos contrastan con el fondo claro y con los accidentes fríos (agua, vegetación); el nivel más claro se mantiene legible por el casing gris.
- Referencias: `openstreetmap-carto/style/road-colors-generated.mss`; Manual IGN, signos 41–48.

**Nota de datos.** `vias_secundarias` casi no tiene features en Chaco (se concentran en Patagonia), así que es esperable no verlas en la vista provincial. La capa no trae atributo urbano/rural: "Vecinal" se usa para calles y caminos locales.

### Localidades por cantidad de población

La capa `localidades` usa el SLD `localidades_poblacion.sld`: un símbolo graduado en 10 tramos sobre el atributo `canthab` (habitantes). El tamaño base 1x es 6 px (el mismo del estilo `point` por defecto de GeoServer) y cada tramo lo multiplica:

| Tramo | Habitantes | Factor | Tamaño | Features |
|---|---|---|---|---|
| 1 | menos de 1.000 | 1x | 6,0 px | 9.215 |
| 2 | 1.000 – 9.999 | 1,1x | 6,6 px | 1.128 |
| 3 | 10.000 – 29.999 | 1,2x | 7,2 px | 251 |
| 4 | 30.000 – 44.999 | 1,3x | 7,8 px | 62 |
| 5 | 45.000 – 69.999 | 1,5x | 9,0 px | 53 |
| 6 | 70.000 – 99.999 | 1,8x | 10,8 px | 39 |
| 7 | 100.000 – 149.999 | 2,2x | 13,2 px | 24 |
| 8 | 150.000 – 299.999 | 2,7x | 16,2 px | 24 |
| 9 | 300.000 – 499.999 | 3x | 18,0 px | 4 |
| 10 | 500.000 o más | 3,5x | 21,0 px | 4 |

Los límites se interpretan como intervalos `[inferior, superior)`: un valor exacto de 1.000 cae en el tramo 2. El tramo 1 incluye además los `canthab` nulos, para que ninguna feature quede sin dibujar. Partición verificada: 9.215 + 1.128 + 251 + 62 + 53 + 39 + 24 + 24 + 4 + 4 = 10.804 features, sin solapamiento.

**Adaptación por escala.** El tamaño no es fijo en todos los zooms. Como el símbolo se define en píxeles, si no se ajustara parecería crecer respecto del mapa al alejar el zoom. Igual que en la red vial, el SLD repite los 10 tramos de población en 5 tramos de escala:

| Escala de visualización | Factor | Tamaño (tramo 1 → 10) | Tipos |
|---|---|---|---|
| ≤ 1:250.000 | 100% | 6,0 → 21,0 px | todos |
| 1:250.000 – 1:500.000 | 80% | 4,8 → 16,8 px | todos |
| 1:500.000 – 1:1.000.000 | 65% | 3,9 → 13,7 px | todos |
| 1:1.000.000 – 1:2.000.000 | 50% (piso) | 3,0 → 10,5 px | todos |
| ≥ 1:2.000.000 | 50% | 3,0 → 10,5 px | solo urbanos |

La capa **nunca se oculta**: al alejar, el símbolo se achica hasta el piso del 50% y se mantiene legible.

**Filtro urbano desde 1:2.000.000.** A partir de esa escala se pinta solo `tipo IN ('Ciudad', 'Cabecera de Partido o Departamento', 'Capital de Provincia', 'Capital de Nación')` (982 features). El resto (Lugar o Paraje, Localidad, Caserío, Pueblo, Colonia, Barrio, Villa: 9.822) se elimina para evitar el "bulto" de miles de puntos a escala país.

**Nota de datos sobre `tipo`.** La clasificación no coincide con el tamaño real: `Cabecera de Partido o Departamento` incluye a Rosario (908.163) y Mar del Plata (512.129), y `Ciudad` incluye 311 lugares de menos de 10.000 habitantes. Por eso el filtro conserva los cuatro tipos urbanos juntos. Si se quisiera "ciudad" por tamaño y no por tipo, el corte natural es `canthab >= 10.000` (461 features).

**Leyenda.** Se pide con `SCALE=200000`, dentro del primer tramo (100%): en los bordes exactos entre tramos GeoServer considera activos los dos y la leyenda mostraría las clases duplicadas.

**Nota de datos.** `canthab` viene en 0 cuando no hay dato (7.448 de 10.804 filas), por lo que la mayoría de las localidades se dibuja a 1x: son lugares y parajes, no ciudades. Solo 4 features superan los 500.000 habitantes (Córdoba, Rosario, San Miguel de Tucumán y Mar del Plata).

**Símbolo.** Círculo relleno azul petróleo `#1f4e79` con halo blanco de 0,6 px. El círculo es el estándar cartográfico para símbolos graduados de población (el tamaño codifica la cantidad) y el halo lo separa del mapa base OSM sin depender de un color de fondo. El tono no choca con los resaltados de la app (verde/ámbar).

## 8. Probar que todo funciona

**Servicios OGC** (abrir en el navegador):

- WMS: <http://localhost:8081/geoserver/sig/wms?service=WMS&request=GetCapabilities>
- WFS: <http://localhost:8081/geoserver/sig/wfs?service=WFS&request=GetCapabilities>

**Vista previa:** en GeoServer, *Data → Layer Preview*, botón **OpenLayers** junto a `sig:red_vial` o `sig:provincias`.

**QGIS, conexión a la base:**
*Capa → Administrador de fuentes de datos → PostgreSQL → Nueva*

| Campo | Valor |
|---|---|
| Host | `localhost` |
| Puerto | `5433` |
| Base de datos | `tpi` |
| Usuario / contraseña | `postgres` / `postgres` |

**QGIS, conexión a los servicios:**
*Administrador de fuentes de datos → WMS/WMTS (o WFS) → Nueva*, URL `http://localhost:8081/geoserver/sig/wms` (o `/wfs`).

**pgAdmin de escritorio:** host `localhost`, puerto `5433`, base `tpi`, usuario y contraseña `postgres`.
**pgAdmin web (contenedor):** <http://localhost:5050> (`admin@sig.com` / `admin`), y al registrar el servidor usar host `postgis` y puerto `5432`.

---

## 9. Levantar la aplicación web (frontend)

La app está en `frontend/` (React + OpenLayers) y consume las capas del GeoServer. No tiene backend propio.
Requisitos: Node.js 18+ (probado con 22) y los contenedores del paso 5 levantados.

```bash
cd frontend
npm ci
npm run dev
```

Abrí <http://127.0.0.1:5173>.

Funcionalidades (consigna a.3):

- Navegación del mapa (paneo, zoom, control de zoom y barra de escala).
- Activar/desactivar capas desde el panel izquierdo (catálogo agrupado con buscador).
- Subfiltro por componente de las redes viales: rutas nacionales/provinciales, caminos locales, huellas/senderos. Se aplica al mapa **y** a las consultas.
- Leyenda por capa (`GetLegendGraphic`) y escala de visualización viva (1:N).
- Consulta gráfica por **punto** y por **rectángulo** sobre las capas marcadas mediante checkboxes. La selección se conserva al recargar. Los resultados se agrupan por capa, con colores de resaltado y un límite de 200 entidades por capa. Cada capa informa sus errores de forma independiente.
- Medición de distancias (geodésica, en metros/kilómetros).
- Alta de nuevas observaciones por WFS-T en `ign250.observaciones` (se dibuja un punto y se completan los atributos).

**Interfaz (Meridiano Glass).** Mapa a pantalla completa con paneles flotantes de vidrio esmerilado, acento aguamarina `#14B8A6` y tipografía Inter + JetBrains Mono. Incluye tema claro/oscuro (botón en el header, o `?theme=dark` para probar), paneles colapsables, árbol de capas en acordeones con buscador, contador y opacidad por capa, herramientas en grilla 2×2 y estados vacíos con iconos. `localidades` inicia apagada para no saturar la vista provincial (son 10.804 puntos); ya tiene su estilo graduado por población, con tamaño adaptado a la escala y solo ciudades desde 1:2.000.000. Se activa desde Capas.

Configuración opcional (variables de entorno al ejecutar `npm run dev`):

| Variable | Default | Uso |
|---|---|---|
| `VITE_GEOSERVER_URL` | `/geoserver` (mismo origen que el visor) | URL base de GeoServer en el navegador |
| `GEOSERVER_URL` | `http://[::1]:8081` | Destino del proxy de Vite, sin `/geoserver` |
| `VITE_GEOSERVER_USER` | `admin` | Usuario para WFS-T (solo desarrollo) |
| `VITE_GEOSERVER_PASSWORD` | `geoserver` | Contraseña para WFS-T (solo desarrollo) |

Podés definir estas variables en `frontend/.env.local` y reiniciar Vite. El proxy usa IPv6 para acceder al contenedor en esta máquina, donde otro proceso Java ocupa `127.0.0.1:8081`. Si GeoServer escucha por IPv4 en tu equipo, usá `GEOSERVER_URL=http://127.0.0.1:8081`.

`npm run preview` permite probar la compilación con el mismo proxy. Para servir `frontend/dist` desde otro servidor web, configurá `/geoserver` hacia tu instancia de GeoServer o compilá con `VITE_GEOSERVER_URL` apuntando a su URL pública.

> El alta por WFS-T exige autenticación porque GeoServer no permite escritura anónima. Son las credenciales de desarrollo del compose; no usarlas en un entorno real.

> CORS: el `docker-compose.yml` ya habilita `Authorization` en `CORS_ALLOWED_HEADERS` (necesario para el WFS-T desde el navegador). Si venías de un contenedor anterior, recreá GeoServer una vez: `docker compose up -d --force-recreate geoserver` (no borra datos).

Pruebas y build:

```bash
npm test        # tests de los helpers (Vitest)
npm run build   # build de producción en frontend/dist
```

> El mapa y las leyendas de GeoServer usan el color del selector de consultas. Las capas puntuales se dibujan con círculos. Los estilos de vías de comunicación y `localidades` conservan las reglas por categoría y escala. La vista del mapa trabaja en EPSG:3857 y los datos se consultan y escriben en EPSG:4326.

> El subfiltro de componentes viaja como `CQL_FILTER` al WMS (render) y al WFS (consultas). En WFS 1.1.0 el área se expresa como `BBOX` dentro del mismo CQL (GeoServer no acepta `bbox` y `cql_filter` juntos) y, para EPSG:4326, usa orden de ejes **lat,lon**.

---

## Referencia rápida de conexiones

El host y el puerto dependen de **desde dónde** te conectás:

| Qué | Desde | Host | Puerto |
|---|---|---|---|
| Postgres | Tu máquina (QGIS, pgAdmin escritorio, psql, ogr2ogr) | `localhost` | `5433` |
| Postgres | Otro contenedor (GeoServer, pgAdmin web) | `postgis` | `5432` |
| GeoServer | Navegador, QGIS, app web | `localhost` | `8081` |

## Comandos del día a día

Siempre desde `servidor/`:

```bash
docker compose start             # retomar el trabajo
docker compose stop              # pausar sin perder datos
docker compose ps                # ver estado
docker compose logs -f geoserver # ver logs
```

> ⚠️ **Nunca usen `docker compose down -v`.** La opción `-v` borra los volúmenes: se pierde la base y la configuración de GeoServer. Si lo hacen sin querer, repitan los pasos 5 a 7.

## Generar un nuevo respaldo de la base

Cuando alguien agregue tablas o datos importantes (por ejemplo `observaciones` o resultados del análisis), generar un dump nuevo y compartirlo por Drive:

```bash
docker exec sig_postgis pg_dump -U postgres -Fc -n ign250 tpi > servidor/tpi.dump
```

Si cambian los scripts SQL, guardarlos en `servidor/sql/` y subirlos a Git.

## Problemas frecuentes

**GeoServer da 404 en `localhost:8081/geoserver`.**
Todavía está arrancando. Esperá y revisá `docker compose logs geoserver`. Verificá en `docker compose ps` que el puerto figure como `0.0.0.0:8081->8080/tcp`.

**Los scripts devuelven `HTTP 404` en todas las líneas.**
Otro programa ocupa el puerto o la URL está mal. Probá `curl -u admin:geoserver http://localhost:8081/geoserver/rest/about/version.json`.

**pgAdmin de escritorio no conecta.**
Usá host `localhost` y puerto `5433` (no `postgis`). Si aparece un error raro como `'ServerManager' has no attribute user_info`, cerrá pgAdmin por completo (también desde la bandeja del sistema) y volvelo a abrir.

**`password authentication failed` o la base no es la esperada.**
Puede haber un PostgreSQL instalado en Windows usando el puerto. Cambiá el mapeo del compose a otro puerto libre.

**`pg_restore` falla con "extension postgis does not exist".**
Ejecutá primero el `CREATE EXTENSION IF NOT EXISTS postgis;` del paso 6.

**Las tablas ya existen al restaurar.**
Si la base ya tiene datos, restaurá con limpieza previa:

```bash
docker exec -i sig_postgis pg_restore -U postgres -d tpi --no-owner --clean --if-exists < tpi.dump
```

**El store de GeoServer no lista tablas.**
Revisá en *Data → Stores → ign250* que `schema` sea `ign250`, `database` sea `tpi`, `host` sea `postgis` y `port` sea `5432`.

## Credenciales de desarrollo

Estas credenciales son solo para el entorno local del TP. No usarlas en un entorno real.

| Servicio | Usuario | Contraseña |
|---|---|---|
| PostgreSQL | `postgres` | `postgres` |
| GeoServer | `admin` | `geoserver` |
| pgAdmin web | `admin@sig.com` | `admin` |

## Estado del trabajo y pendientes

### Hecho

- [x] Entorno Docker (PostGIS, GeoServer, pgAdmin)
- [x] Carga de las capas del IGN en PostGIS (esquema `ign250`)
- [x] Publicación de las capas en GeoServer (WMS / WFS)
- [x] Capa editable `observaciones` publicada con WFS-T
- [x] Estilos SLD de vías de comunicación en `servidor/estilos/`: jerarquía por clase, gama de color y ancho adaptado a la escala (piso desde 1:2.000.000)
- [x] Estilo SLD de `localidades`: símbolo graduado en 10 tramos según `canthab` (habitantes), tamaño adaptado a la escala y filtro de tipos urbanos desde 1:2.000.000
- [x] Aplicación web en `frontend/` (consigna a.3): navegación, activar/desactivar capas, leyenda, consultas por punto/área, medición y alta WFS-T
- [x] Subfiltro por componente de las redes viales (rutas, caminos, calles, huellas/senderos)
- [x] Rediseño de UI "Meridiano Glass": glassmorphism, paneles flotantes, tema claro/oscuro, paneles colapsables, opacidad por capa

### Pendiente

- [ ] Estilos específicos para hidrografía, suelos y vegetación, que hoy usan la paleta general del visor
- [ ] Análisis de la RN11 (longitud, buffers de 10 y 20 km, población, puentes) — consigna b
- [ ] Informe de la consigna b
- [ ] Mapa A4 en PDF (consigna c)
