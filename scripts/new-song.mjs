// Crea songs/<slug>.cho con la plantilla de metadatos.
// Uso: npm run new-song "La bondad de Dios"
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const title = process.argv.slice(2).join(' ').trim();
if (!title) {
  console.error('Uso: npm run new-song "Título de la canción"');
  process.exit(1);
}

const slug = title
  .normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');

const file = join(import.meta.dirname, '..', 'songs', `${slug}.cho`);
if (existsSync(file)) {
  console.error(`Ya existe: songs/${slug}.cho`);
  process.exit(1);
}

writeFileSync(
  file,
  `{title: ${title}}
{original: }
{artist: }
{tempo: }
{time: 4/4}
{keys: C}

{start_of_verse: Verso}
Letra con [1]grados entre [4]corchetes
{end_of_verse}

{start_of_chorus: Coro}
{end_of_chorus}
`,
);
console.log(`Creada: songs/${slug}.cho`);
