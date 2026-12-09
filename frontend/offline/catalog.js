import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { ministryScholarships, scholarships } from '../../shared/scholarships.mjs'
import { catalogStyles } from './catalogStyles.js'

const refreshScript = "addEventListener('online', () => { const url = new URL(location.href); url.searchParams.delete('offline'); location.replace(url.href); }, { once: true });"
const scriptHash = createHash('sha256').update(refreshScript).digest('base64')
const catalogMarker = '<meta name="scholarsetu-offline-catalog" content="'
const timestampPlaceholder = '<!-- offline-cache-time -->Not saved yet<!-- /offline-cache-time -->'

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, character => entities[character])
}

function renderDetail(scheme) {
  return `<article>
    <p class="level">${escapeHtml(scheme.level)}</p>
    <h2>${escapeHtml(scheme.name)}</h2>
    <p>${escapeHtml(scheme.description)}</p>
    <h3>Intended beneficiaries</h3>
    <p>${escapeHtml(scheme.beneficiaries)}</p>
    <h3>Official sources</h3>
    <ul>${[scheme.source, ministryScholarships].map(source =>
      `<li><a href="${escapeHtml(source.url)}">${escapeHtml(source.label)}</a></li>`).join('')}</ul>
    <p class="note">Official websites require a connection.</p>
  </article>`
}

function renderPage(scheme, version) {
  const route = scheme ? '/scholarships/' + scheme.id : '/scholarships'
  const title = scheme?.name ?? 'Scholarships'
  const links = scholarships.map(item =>
    `<li><a href="/scholarships/${item.id}"${item.id === scheme?.id ? ' aria-current="page"' : ''}>${escapeHtml(item.name)}</a></li>`).join('')
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${catalogMarker}${version}">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-${scriptHash}'; base-uri 'none'; form-action 'none'">
  <title>${escapeHtml(title)} | ScholarSetu</title>
  <style>${catalogStyles}</style>
</head>
<body>
  <header><div><a href="/scholarships">ScholarSetu</a></div></header>
  <main>
    <section class="notice" aria-label="Offline information">
      <strong>Offline copy</strong>
      <p>Saved on ${timestampPlaceholder}</p>
      <p>This information may be out of date. Check official sources for current eligibility, award amounts, and deadlines.</p>
      <a href="${route}">Try online again</a>
    </section>
    <h1>${scheme ? 'Scholarship details' : 'Browse scholarships'}</h1>
    ${scheme ? renderDetail(scheme) : ''}
    <nav aria-label="Public scholarships"><h2>${scheme ? 'All scholarships' : 'Available schemes'}</h2><ul>${links}</ul></nav>
  </main>
  <script>${refreshScript}</script>
</body>
</html>`
}

export function createOfflineBuild(workerSource) {
  const version = createHash('sha256').update(workerSource).update(renderPage(null, ''))
    .update(scholarships.map(scheme => renderPage(scheme, '')).join('')).digest('hex').slice(0, 16)
  const releases = [{ route: '/scholarships', file: 'index' }, ...scholarships.map(scheme => ({
    route: '/scholarships/' + scheme.id, file: scheme.id, scheme,
  }))]
  const routes = Object.fromEntries(releases.map(({ route, file }) => [route, `/offline-catalog/${version}/${file}.html`]))
  const config = { version, routes, catalogMarker: catalogMarker + version + '">', timestampPlaceholder }
  return [
    { fileName: 'scholarship-worker.js', source: 'const offlineCatalog = ' + JSON.stringify(config) + ';\n' + workerSource },
    ...releases.map(({ route, scheme }) => ({ fileName: routes[route].slice(1), source: renderPage(scheme, version) })),
  ]
}

export function offlineCatalogPlugin() {
  return {
    name: 'scholarsetu-offline-catalog',
    apply: 'build',
    async buildStart() {
      const worker = await readFile(new URL('./worker.js', import.meta.url), 'utf8')
      for (const asset of createOfflineBuild(worker)) this.emitFile({ type: 'asset', ...asset })
    },
  }
}
