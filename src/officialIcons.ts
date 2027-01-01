// Standardized icon libraries, bundled per-domain so all icons of a given domain
// share one consistent visual style (unlike community libraries.excalidraw.com items,
// which mix authors/styles and have no coverage for domains like Kubernetes).
//
// Four sources, tried local-first (fast, offline, bundled) then network fallback:
// - Local SVG files under icons/<domain>/** (bundled: kubernetes/. User-populated:
//   aws/azure/gcp/network — official vendor packages require manual download +
//   license acceptance, so we don't auto-fetch or redistribute them here).
// - simple-icons (CC0, npm dependency): thousands of brand/technology logos
//   (AWS, Azure, GCP, Docker, databases, ML frameworks, ...) in one consistent
//   monochrome style. Good for "this is an X" logos, not vendor architecture icons.
// - @tabler/icons (MIT, npm dependency): ~5000 generic line icons in one consistent
//   style — covers concepts with no brand/vendor, e.g. wifi, router, firewall, user,
//   desktop, server, cloud, shield.
// - Iconify (api.iconify.design, per-icon-set licenses shown in search results):
//   ~200k icons across hundreds of sets. Fetched on demand (not bundled — the full
//   collection is 400MB+) and cached to disk under icons/_cache/iconify/ so repeat
//   lookups are instant and work offline after the first fetch. Last-resort fallback
//   when nothing standardized/bundled matches.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as simpleIcons from 'simple-icons';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ICONS_ROOT = path.join(__dirname, '../icons');
const TABLER_ROOT = path.join(__dirname, '../node_modules/@tabler/icons/icons/outline');
const ICONIFY_CACHE_ROOT = path.join(ICONS_ROOT, '_cache/iconify');

export interface OfficialIconResult {
  ref: string; // "local:<relative path>" or "simple-icons:<slug>"
  name: string;
  domain: string;
  source: string;
}

function titleCaseFromFilename(file: string): string {
  return path
    .basename(file, path.extname(file))
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

// The bundled Kubernetes pack names files by kubectl short name (svc.svg,
// deploy.svg, cm.svg). Index them under the full resource name so natural
// queries ("kubernetes service", "deployment") match.
const K8S_NAME_EXPANSIONS: Record<string, string> = {
  'svc': 'Service',
  'deploy': 'Deployment',
  'cm': 'ConfigMap',
  'sts': 'StatefulSet',
  'ds': 'DaemonSet',
  'ing': 'Ingress',
  'ns': 'Namespace',
  'sa': 'Service Account',
  'pv': 'Persistent Volume',
  'pvc': 'Persistent Volume Claim',
  'hpa': 'Horizontal Pod Autoscaler',
  'crd': 'Custom Resource Definition',
  'rs': 'ReplicaSet',
  'rb': 'Role Binding',
  'crb': 'Cluster Role Binding',
  'c-role': 'Cluster Role',
  'sc': 'Storage Class',
  'ep': 'Endpoint',
  'netpol': 'Network Policy',
  'psp': 'Pod Security Policy',
  'limits': 'Limit Range',
  'quota': 'Resource Quota',
  'vol': 'Volume',
  'api': 'API Server',
  'c-m': 'Controller Manager',
  'c-c-m': 'Cloud Controller Manager',
  'k-proxy': 'Kube Proxy',
  'sched': 'Scheduler',
};

// Index entries carry their normalized forms, computed once at index build.
type IndexedIcon = OfficialIconResult & { nameNorm: Norm; coreNorm: Norm; domainNameNorm: Norm; domainWord: string; tier: number };

// Vendor prefixes are how packs name files, not how agents ask: "lambda" should
// match "AWS Lambda" as exactly as "Lambda" would, or a generic λ glyph wins.
// Not "oracle": in Azure's "Oracle Database" it names the product.
const VENDOR_WORDS = new Set(['amazon', 'aws', 'azure', 'google']);

function stripVendor(n: Norm): Norm {
  const words = n.words.filter(w => !VENDOR_WORDS.has(w));
  return words.length ? { words, joined: words.join(' ') } : n;
}

// AWS ships service (Arch_), resource (Res_) and group (_32) icons under one
// name; a bare service name means the service. Cached Iconify downloads stay
// findable offline but never outrank a bundled icon.
function iconTier(rel: string): number {
  if (rel.startsWith('_cache' + path.sep)) return -30;
  const base = path.basename(rel);
  if (base.endsWith('_32.svg')) return -2;
  if (base.startsWith('Res_')) return -1;
  return 0;
}

function walkSvgs(dir: string, domain: string, out: IndexedIcon[]): void {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    // `entry.name` vem do readdir, ou seja, do proprio sistema de arquivos —
    // nao ha entrada de agente nesta juncao. A raiz varrida e ICONS_ROOT, que
    // e constante do pacote.
    // nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkSvgs(full, domain, out);
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.svg')) {
      const rel = path.relative(ICONS_ROOT, full);
      const base = path.basename(entry.name, '.svg');
      const expanded = domain === 'kubernetes' ? K8S_NAME_EXPANSIONS[base] : undefined;
      const name = expanded ?? titleCaseFromFilename(entry.name);
      const nameNorm = normName(name);
      out.push({
        ref: `local:${rel}`,
        name,
        domain,
        source: `bundled icons/${domain}`,
        nameNorm,
        coreNorm: stripVendor(nameNorm),
        domainNameNorm: normName(domain + ' ' + name),
        domainWord: normWords(domain)[0] ?? '',
        tier: iconTier(rel),
      });
    }
  }
}

let localIndexCache: IndexedIcon[] | null = null;

function localIndex(): IndexedIcon[] {
  if (localIndexCache) return localIndexCache;
  const out: IndexedIcon[] = [];
  if (fs.existsSync(ICONS_ROOT)) {
    for (const domain of fs.readdirSync(ICONS_ROOT)) {
      const domainDir = path.join(ICONS_ROOT, domain);
      if (fs.statSync(domainDir).isDirectory()) {
        walkSvgs(domainDir, domain, out);
      }
    }
  }
  localIndexCache = out;
  return out;
}

interface TablerEntry {
  file: string;
  name: string;
  nameNorm: Norm;
}

let tablerIndexCache: TablerEntry[] | null = null;

function tablerIndex(): TablerEntry[] {
  if (tablerIndexCache) return tablerIndexCache;
  tablerIndexCache = fs.existsSync(TABLER_ROOT)
    ? fs.readdirSync(TABLER_ROOT)
        .filter(f => f.endsWith('.svg'))
        .map(file => {
          const name = titleCaseFromFilename(file);
          return { file, name, nameNorm: normName(name) };
        })
    : [];
  return tablerIndexCache;
}

// Lowercase, split, and singularize each word (naive trailing-s strip) so
// "app service" matches "App Services" and "azure functions" matches
// "Function Apps". Applied to both sides, so over-stripping stays consistent.
function normWords(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[-_]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(w => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
}

// Vendor-pack filename furniture, not meaning: "Arch_Amazon-EC2_48" ranks the
// same as "Amazon EC2".
const NOISE_WORDS = new Set(['arch', 'res', '16', '32', '48', '64']);

// Normalization is the hot path of a search (it runs against every indexed
// name), so it is computed once per index entry and once per query — never
// per (query, name) pair.
interface Norm {
  words: string[];
  joined: string;
}

function normName(s: string): Norm {
  const words = normWords(s).filter(w => !NOISE_WORDS.has(w));
  return { words, joined: words.join(' ') };
}

function normQuery(s: string): Norm {
  const words = normWords(s);
  return { words, joined: words.join(' ') };
}

function scoreNorm(q: Norm, n: Norm): number {
  if (!q.joined || !n.joined) return 0;

  let rung = 0;
  if (n.joined === q.joined) rung = 100;
  else if (n.joined.startsWith(q.joined)) rung = 80;
  else if (n.joined.includes(q.joined)) rung = 60;
  else if (q.words.every(w => n.joined.includes(w))) rung = 40;
  if (rung === 0) return 0;

  // Precision bonus (0..10): among equally-matching names, the one with fewer
  // leftover words wins — "Amazon Simple Storage Service" beats
  // "Amazon Simple Storage Service Glacier" for "s3".
  const matched = n.words.filter(w => q.words.some(qw => w.includes(qw) || qw.includes(w))).length;
  return rung + 10 * (matched / Math.max(n.words.length, 1));
}

// How agents phrase things ↔ how vendor packs name their files. Expanding the
// query (not the index) keeps the dictionary small and applies to every source.
const QUERY_ALIASES: Record<string, string> = {
  // AWS acronyms → official file wording
  s3: 'simple storage service',
  sqs: 'simple queue service',
  sns: 'simple notification service',
  eks: 'elastic kubernetes service',
  ecs: 'elastic container service',
  ecr: 'elastic container registry',
  ebs: 'elastic block store',
  efs: 'elastic file system',
  alb: 'application load balancer',
  elb: 'elastic load balancing',
  // Other clouds
  gke: 'google kubernetes engine',
  aks: 'kubernetes services',
  vm: 'virtual machine',
  k8s: 'kubernetes',
  oci: 'oracle',
  // Kubernetes resources → kubectl short names used by the bundled pack files
  deployment: 'deploy',
  configmap: 'cm',
  statefulset: 'sts',
  daemonset: 'ds',
  ingress: 'ing',
  namespace: 'ns',
  serviceaccount: 'sa',
  persistentvolume: 'pv',
  persistentvolumeclaim: 'pvc',
  replicaset: 'rs',
};

// Whole-phrase rewrites for names that share no words with how people ask.
const PHRASE_ALIASES: Record<string, string[]> = {
  'blob storage': ['storage accounts', 'blob'],
  'azure blob storage': ['azure storage accounts', 'azure blob'],
  'azure kubernetes': ['azure kubernetes services'],
};

// The original query plus a variant with each word replaced by its alias,
// each pre-normalized once.
function queryVariants(query: string): Norm[] {
  const q = query.toLowerCase().replace(/[-_]/g, ' ').trim();
  const variants = new Set([q]);
  const aliased = q
    .split(/\s+/)
    .map(w => QUERY_ALIASES[w] ?? w)
    .join(' ');
  variants.add(aliased);
  for (const extra of PHRASE_ALIASES[q] ?? []) variants.add(extra);
  return [...variants].map(normQuery);
}

interface SimpleIconEntry {
  slug: string;
  title: string;
  titleNorm: Norm;
  slugNorm: Norm;
}

let simpleIconsIndexCache: SimpleIconEntry[] | null = null;

function simpleIconsIndex(): SimpleIconEntry[] {
  if (simpleIconsIndexCache) return simpleIconsIndexCache;
  const out: SimpleIconEntry[] = [];
  for (const [key, icon] of Object.entries(simpleIcons)) {
    if (!key.startsWith('si')) continue;
    const title = (icon as any).title as string;
    const slug = (icon as any).slug as string;
    out.push({ slug, title, titleNorm: normName(title), slugNorm: normName(slug) });
  }
  simpleIconsIndexCache = out;
  return out;
}

function localResults(query: string, prefer: string[] = []): Array<OfficialIconResult & { _score: number }> {
  const results: Array<OfficialIconResult & { _score: number }> = [];
  const variants = queryVariants(query);
  const scoreAll = (n: Norm): number => {
    let best = 0;
    for (const v of variants) {
      const s = scoreNorm(v, n);
      if (s > best) best = s;
    }
    return best;
  };

  for (const item of localIndex()) {
    // name is a substring of domain+name, so a zero here rules the entry out
    // without scoring the name — misses (the bulk of the index) scan once.
    const d = scoreAll(item.domainNameNorm);
    if (d === 0) continue;
    const s = Math.max(scoreAll(item.nameNorm), scoreAll(item.coreNorm)) || d;
    const { nameNorm, coreNorm, domainNameNorm, domainWord, tier, ...pub } = item;
    // Naming the pack ("kubernetes service", "azure vm"), in the query or as
    // the diagram's context, picks it over a same-named icon from another pack.
    const named = prefer.includes(domainWord) || variants.some(v => v.words.includes(domainWord)) ? 1 : 0;
    results.push({ ...pub, _score: s + tier + named });
  }

  for (const entry of simpleIconsIndex()) {
    const s = Math.max(scoreAll(entry.titleNorm), scoreAll(entry.slugNorm));
    if (s > 0) {
      results.push({
        ref: `simple-icons:${entry.slug}`,
        name: entry.title,
        domain: 'logo',
        source: 'simple-icons (CC0)',
        _score: s - 5, // local/bundled architecture icons rank slightly above generic logos
      });
    }
  }

  for (const entry of tablerIndex()) {
    const s = scoreAll(entry.nameNorm);
    if (s > 0) {
      results.push({
        ref: `tabler:${entry.file}`,
        name: entry.name,
        domain: 'generic',
        source: '@tabler/icons (MIT)',
        _score: s - 2, // rank between bundled-official (0) and simple-icons (-5)
      });
    }
  }

  return results;
}

interface IconifySearchResponse {
  icons: string[]; // "prefix:name"
  collections?: Record<string, { name?: string; license?: { title?: string } }>;
}

async function iconifySearch(query: string, limit: number): Promise<Array<OfficialIconResult & { _score: number }>> {
  try {
    const res = await fetch(`https://api.iconify.design/search?query=${encodeURIComponent(query)}&limit=${limit}`);
    if (!res.ok) return [];
    const data = (await res.json()) as IconifySearchResponse;
    return (data.icons || []).map((full, i) => {
      const [prefix, name] = full.split(':');
      const license = prefix ? data.collections?.[prefix]?.license?.title : undefined;
      return {
        ref: `iconify:${full}`,
        name: titleCaseFromFilename(name || full),
        domain: 'iconify',
        source: `Iconify/${prefix}${license ? ` (${license})` : ''}`,
        _score: 30 - i * 0.1, // below local/tabler, above nothing; API already ranks by relevance
      };
    });
  } catch {
    return []; // network unavailable — local sources are still usable
  }
}

export async function searchOfficialIcons(query: string, limit = 10, context = ''): Promise<OfficialIconResult[]> {
  const results = localResults(query, normWords(context));

  // Iconify is the documented last resort: only hit the network when no
  // bundled/standardized source matched at all. Topping results up to `limit`
  // put a 100-300ms network round-trip on the common path.
  if (results.length === 0) {
    results.push(...await iconifySearch(query, limit));
  }

  results.sort((a, b) => b._score - a._score);
  return results.slice(0, limit).map(({ _score, ...r }) => r);
}

// Vendor packs a diagram context can name; a hit from another one is suspect.
const CLOUD_PACKS = new Set(['aws', 'azure', 'gcp', 'oracle', 'kubernetes']);

// Top icon per item: one call per diagram, not one search per node. `verify`
// flags Iconify fallbacks and hits from a pack other than the context. Runs
// sequentially so misses never fan out into parallel Iconify requests.
export async function resolveIcons(
  items: string[],
  context = '',
): Promise<Array<{ item: string; icon: OfficialIconResult | null; verify: boolean }>> {
  const pack = context.toLowerCase().trim();
  const out = [];
  for (const item of items) {
    const [icon] = await searchOfficialIcons(item, 1, context);
    const otherPack = CLOUD_PACKS.has(pack) && CLOUD_PACKS.has(icon?.domain ?? '') && icon?.domain !== pack;
    out.push({ item, icon: icon ?? null, verify: icon?.domain === 'iconify' || otherPack });
  }
  return out;
}

async function resolveIconify(ref: string): Promise<{ data: Buffer; mimeType: string }> {
  const full = ref.slice('iconify:'.length);
  if (!/^[a-z0-9-]+:[a-z0-9-]+$/i.test(full)) {
    throw new Error(`Invalid iconify ref: "${ref}"`);
  }
  const cachePath = path.join(ICONIFY_CACHE_ROOT, `${full.replace(':', '__')}.svg`);
  const resolvedCache = path.resolve(cachePath);
  if (!resolvedCache.startsWith(path.resolve(ICONIFY_CACHE_ROOT) + path.sep)) {
    throw new Error(`Invalid iconify ref: "${ref}"`);
  }

  try {
    return { data: fs.readFileSync(resolvedCache), mimeType: 'image/svg+xml' };
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
  }

  const [prefix, name] = full.split(':');
  const res = await fetch(`https://api.iconify.design/${prefix}/${name}.svg`);
  if (!res.ok) throw new Error(`Iconify fetch failed for "${ref}": ${res.status}`);
  const svg = await res.text();
  fs.mkdirSync(ICONIFY_CACHE_ROOT, { recursive: true });
  // Escrita atomica: arquivo temporario exclusivo ('wx') + rename.
  const tmp = `${resolvedCache}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, svg, { encoding: 'utf-8', flag: 'wx' });
  fs.renameSync(tmp, resolvedCache);
  return { data: Buffer.from(svg, 'utf-8'), mimeType: 'image/svg+xml' };
}

// Recolors a single-color icon SVG: swaps currentColor (tabler-style, stroke-based)
// and injects an inherited fill on the root <svg> (simple-icons/iconify-style, no
// per-path fill so they default to black). Multi-color bundled icons (e.g. Kubernetes'
// Inkscape-authored SVGs with explicit per-path colors) are left alone unless the
// caller passes a color anyway, in which case this may flatten them — that's expected,
// recoloring is opt-in per add_image call.
const SAFE_COLOR = /^#[0-9a-fA-F]{3,8}$|^(rgb|hsl)a?\([0-9.,%\s]+\)$|^[a-zA-Z]+$/;

export function recolorSvg(svg: string, color: string): string {
  if (!SAFE_COLOR.test(color)) {
    throw new Error(`Invalid color: "${color}" (expected hex, rgb()/hsl(), or a CSS color name)`);
  }
  let out = svg.replace(/currentColor/g, color);
  // Only inject a fill on the root <svg> if it doesn't already declare one — outline
  // sets (tabler) deliberately set fill="none" and rely on stroke (handled above via
  // currentColor); adding a second fill= there would produce invalid duplicate-attribute
  // XML that browsers/canvas decoders reject outright.
  const openTagEnd = out.indexOf('>');
  const openTag = openTagEnd === -1 ? '' : out.slice(0, openTagEnd);
  if (/^\s*<svg\b/.test(out) && !/\bfill\s*=/.test(openTag)) {
    out = out.replace(/^(\s*<svg\b)/, `$1 fill="${color}"`);
  }
  return out;
}

export async function resolveIconRef(ref: string): Promise<{ data: Buffer; mimeType: string }> {
  if (ref.startsWith('local:')) {
    const rel = ref.slice('local:'.length);
    // Juntar e resolver sao os dois passos que a checagem logo abaixo precisa
    // para existir: e o resultado resolvido que e comparado com ICONS_ROOT, e
    // um ref com `..` sai da comparacao e cai no throw.
    // nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal
    const full = path.join(ICONS_ROOT, rel);
    // nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal
    const resolved = path.resolve(full);
    if (!resolved.startsWith(path.resolve(ICONS_ROOT) + path.sep)) {
      throw new Error(`Invalid icon ref: "${ref}" resolves outside the icons directory`);
    }
    return { data: fs.readFileSync(resolved), mimeType: 'image/svg+xml' };
  }
  if (ref.startsWith('simple-icons:')) {
    const slug = ref.slice('simple-icons:'.length);
    const key = 'si' + slug.charAt(0).toUpperCase() + slug.slice(1);
    const icon = (simpleIcons as any)[key];
    if (!icon) throw new Error(`Unknown simple-icons ref: "${ref}"`);
    return { data: Buffer.from(icon.svg as string, 'utf-8'), mimeType: 'image/svg+xml' };
  }
  if (ref.startsWith('tabler:')) {
    const file = ref.slice('tabler:'.length);
    // Mesmo padrao do ramo `local:` acima: o resolve alimenta a checagem da
    // linha seguinte, que rejeita qualquer ref que saia de TABLER_ROOT.
    // nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal
    const resolved = path.resolve(path.join(TABLER_ROOT, file));
    if (!resolved.startsWith(path.resolve(TABLER_ROOT) + path.sep)) {
      throw new Error(`Invalid icon ref: "${ref}"`);
    }
    return { data: fs.readFileSync(resolved), mimeType: 'image/svg+xml' };
  }
  if (ref.startsWith('iconify:')) {
    return resolveIconify(ref);
  }
  throw new Error(`Unrecognized icon ref format: "${ref}" (expected "local:...", "simple-icons:...", "tabler:...", or "iconify:...")`);
}
