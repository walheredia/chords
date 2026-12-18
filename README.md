# VxV Chords

Cancionero en grados con transposición automática. Web app instalable (PWA) para iPhone.

App publicada: https://walheredia.github.io/chords/

## Uso diario

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor local en http://localhost:5173/chords/ |
| `npm run dev -- --host` | Igual, accesible desde el iPhone en la misma Wi-Fi |
| `npm test` | Corre todas las pruebas (motor, lector y canciones) |
| `npm run songs` | Valida solo las canciones |
| `npm run new-song "Título"` | Crea `songs/titulo.cho` con la plantilla |
| `npm run build` | Arma la app en `dist/` |

Publicar: `git add . && git commit -m "mensaje" && git push`. GitHub Actions prueba, arma y publica en 1 a 2 minutos.

## Cómo escribir una canción

Cada canción es un archivo `.cho` en `songs/`. El grado va entre corchetes justo antes de la sílaba donde cae.

```
{title: La bondad de Dios}
{original: Goodness of God}
{artist: Bethel}
{tempo: 57}
{time: 4/4}
{keys: C G}

{start_of_verse: Verso}
Te [1]amo Dios
Tu a[4]mor nunca me [1]falla
{end_of_verse}
```

- **Grados:** `1` a `7` de la escala mayor. Menor: `6m`. Alteraciones: `b7`, `#4`.
- **Calidades:** `7`, `m7`, `maj7`, `sus2`, `sus4`, `add9`, `dim`, `aug`.
- **Bajo:** se cuenta desde el acorde. `5/3` = acorde 5 con su tercera en el bajo (en C: G/B).
- **Secciones:** `{start_of_verse: Verso}`, `{start_of_chorus: Coro}`, `{start_of_bridge: Puente}`, `{start_of_part: Intro}` y su `{end_of_...}`.
- **Línea solo de acordes:** `[1] [4] [6m] [5]`.
- **Indicaciones:** `{comment: x2}`.
- **Canciones en menor:** con grados de la relativa mayor (la tónica es `6m`).

Si una canción tiene un grado inválido, `npm test` lo indica con el número de línea y no se publica.

## Plantillas y "Pegar letra"

Una canción puede cargarse como plantilla de grados, sin letra: cada renglón lleva los grados y la palabra donde cae cada uno.

```
[1]@Cristo [1/3]@manso     → [1]Cristo, [1/3]manso y humilde
[6m]@Hosanna:2             → delante de la 2.ª aparición de "Hosanna"
[4]@                       → al principio del renglón
~                          → renglón de letra sin acordes
```

En el iPhone: Editar → **Pegar letra**, pegar la letra completa (cada sección una sola vez) → revisar la vista previa → Guardar.

## Repertorios

Desde la app (pestaña Repertorios): fecha, director y canciones con la tonalidad de ese día. Al agregar una canción, la app propone la última tonalidad que usó ese director. En modo En vivo se pueden agregar canciones (entran después de la actual) y quitar (con Deshacer).

Con el token de GitHub cargado en Ajustes, todo lo que se guarda en el iPhone (repertorios, directores y canciones editadas o nuevas) se sube solo a este repositorio: `data/setlists/`, `data/directors.json` y `songs/`. Antes de editar en la compu, hacé `git pull`.

Si una canción cambia en la compu mientras se edita en el iPhone, Ajustes muestra el conflicto para elegir qué versión queda.

## Extras

- **Capo:** en la canción y en el modo En vivo. Muestra las formas a tocar (suena en G con capo 2 → formas de F). En un repertorio, el capo queda guardado por canción.
- **PDF:** botón PDF en la canción, o Imprimir / PDF en el repertorio (una página con la lista y una por canción). En el iPhone: Imprimir → Compartir → Guardar en Archivos.
- **Compartir:** el repertorio como texto para WhatsApp (fecha, director, canciones con tonalidad, capo y notas).

## Estructura

```
songs/              canciones .cho
src/lib/            transpose.ts (motor), chordpro.ts (lector), songs.ts (carga),
                    setlist.ts (repertorios e historial), db.ts (IndexedDB), library.ts
data/               directores y repertorios guardados en el repositorio
src/components/     SongBody, KeyPicker, TabBar, UpdateBanner
src/screens/        Canciones, Canción, Repertorios, Repertorio, En vivo, Directores, Ajustes
src/store/          preferencias (cifrado, tamaño, tema)
tests/              pruebas con Vitest
public/icons/       íconos generados desde logo_vxv.png
```
