const fs = require('fs');
const path = require('path');

const SITE_URL = 'https://glassatlas.eu';
const R2_PUBLIC_BASE = 'https://pub-3ed96407615d4f848f9fb236d5cbfc6c.r2.dev';
const DATA_PATH = './data.json';
const OUTPUT_DIR = './sklo';

function toSlug(text) {
  return (text || '')
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function escapeHtml(str) {
  return (str || '')
    .toString()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveAssetUrl(src) {
  if (!src) return '';
  const clean = String(src).trim();
  if (!clean) return '';
  if (/^(https?:\/\/|data:|blob:)/i.test(clean)) return clean;
  if (/^r2:/i.test(clean)) {
    return `${R2_PUBLIC_BASE}/${clean.replace(/^r2:\/*/i, '')}`;
  }
  if (/^\.?\/?fotky\//i.test(clean)) {
    return `${SITE_URL}/${clean.replace(/^\.\//, '')}`;
  }
  return `${R2_PUBLIC_BASE}/${clean.replace(/^\/+/, '')}`;
}

function getNoteText(note) {
  if (!note) return '';
  if (typeof note === 'string') return note;
  return note.sk || note.en || note.cs || '';
}

function main() {
  if (!fs.existsSync(DATA_PATH)) {
    console.error(`Chýba súbor ${DATA_PATH}`);
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  const items = Array.isArray(raw.items) ? raw.items : [];

  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  const sitemapUrls = [
    { loc: `${SITE_URL}/`, priority: '1.0', changefreq: 'weekly' }
  ];

  let generatedCount = 0;

  for (const item of items) {
    const id = item.id || toSlug(`${item.author}-${item.pattern}`);
    if (!id) continue;

    const slug = toSlug(id);
    const itemDir = path.join(OUTPUT_DIR, slug);
    fs.mkdirSync(itemDir, { recursive: true });

    const author = item.author || 'Neznámy autor';
    const pattern = item.pattern || '';
    const glassworks = item.glassworks || '';
    const year = item.year || '';
    const note = getNoteText(item.note || item.description);
    const imageSrc = resolveAssetUrl(
      item.image || (Array.isArray(item.variants) && item.variants[0]?.image) || ''
    );

    const title = [author, pattern ? `vzor ${pattern}` : '', glassworks].filter(Boolean).join(' – ') + ' | Glass Atlas';
    const description = note
      ? note.slice(0, 155) + (note.length > 155 ? '…' : '')
      : `${author}${glassworks ? `, skláreň ${glassworks}` : ''}${pattern ? `, vzor ${pattern}` : ''}${year ? ` (${year})` : ''} – československé hutné sklo v archíve Glass Atlas.`;

    const canonicalUrl = `${SITE_URL}/sklo/${slug}/`;
    const redirectHashUrl = `${SITE_URL}/#${encodeURIComponent(id)}`;

    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'VisualArtwork',
      name: `${author} – ${pattern || glassworks}`,
      creator: {
        '@type': 'Person',
        name: author
      },
      artform: 'Československé hutné sklo',
      description: description,
      url: canonicalUrl
    };
    if (year) jsonLd.dateCreated = String(year);
    if (imageSrc) jsonLd.image = imageSrc;
    if (glassworks) {
      jsonLd.provider = {
        '@type': 'Organization',
        name: glassworks
      };
    }

    const html = `<!DOCTYPE html>
<html lang="sk">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}">
    <link rel="canonical" href="${escapeHtml(canonicalUrl)}">

    <!-- Open Graph / Facebook / WhatsApp -->
    <meta property="og:type" content="article">
    <meta property="og:site_name" content="Glass Atlas">
    <meta property="og:locale" content="sk_SK">
    <meta property="og:title" content="${escapeHtml(title)}">
    <meta property="og:description" content="${escapeHtml(description)}">
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
    ${imageSrc ? `<meta property="og:image" content="${escapeHtml(imageSrc)}">` : ''}

    <!-- Twitter / X -->
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${escapeHtml(title)}">
    <meta name="twitter:description" content="${escapeHtml(description)}">
    ${imageSrc ? `<meta name="twitter:image" content="${escapeHtml(imageSrc)}">` : ''}

    <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
    <script>
      // Presmeruje bežného návštevníka do interaktívneho katalógu na konkrétny kus
      window.location.replace(${JSON.stringify(redirectHashUrl)});
    </script>
    <style>
      body { font-family: system-ui, sans-serif; background: #0f241c; color: #f4f1ea; max-width: 720px; margin: 40px auto; padding: 0 20px; line-height: 1.6; }
      a { color: #d4a34b; }
      img { max-width: 100%; height: auto; border-radius: 12px; }
    </style>
</head>
<body>
    <h1>${escapeHtml(author)}${pattern ? ` – vzor ${escapeHtml(pattern)}` : ''}</h1>
    <p><strong>Skláreň:</strong> ${escapeHtml(glassworks || '—')}${year ? ` • <strong>Rok:</strong> ${escapeHtml(year)}` : ''}</p>
    ${item.dimensions ? `<p><strong>Rozmery:</strong> ${escapeHtml(item.dimensions)}</p>` : ''}
    ${note ? `<p>${escapeHtml(note)}</p>` : ''}
    ${imageSrc ? `<p><img src="${escapeHtml(imageSrc)}" alt="${escapeHtml(title)}"></p>` : ''}
    <p><a href="${escapeHtml(redirectHashUrl)}">Otvoriť interaktívny detail v Glass Atlas &rarr;</a></p>
</body>
</html>
`;

    fs.writeFileSync(path.join(itemDir, 'index.html'), html, 'utf8');
    sitemapUrls.push({ loc: canonicalUrl, priority: '0.8', changefreq: 'monthly' });
    generatedCount++;
  }

  const today = new Date().toISOString().split('T')[0];
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls
  .map(
    (u) => `  <url>
    <loc>${escapeHtml(u.loc)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;

  fs.writeFileSync('./sitemap.xml', sitemapXml, 'utf8');

  const robotsTxt = `User-agent: *
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
`;
  fs.writeFileSync('./robots.txt', robotsTxt, 'utf8');

  console.log(`Hotovo! Vygenerovaných ${generatedCount} statických stránok v ${OUTPUT_DIR}/, sitemap.xml a robots.txt.`);
}

main();
