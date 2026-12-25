// Recopie content/*.json (modifié depuis /admin) dans index.html, entre les repères <!--cms:nom-->,
// puis crée articles.html (la liste) et articles/<nom>.html (un par article) avec le même en-tête et pied de page.
// Lancé par Netlify à chaque modification. En local : node build.js
const fs = require('fs');
const path = require('path');
const markdown = require('./markdown.js');
const ici = f => path.join(__dirname, f);
const lire = nom => JSON.parse(fs.readFileSync(ici(`content/${nom}.json`), 'utf8'));

const e = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const src = p => e(encodeURI(p.replace(/^\//, '')));
// Champ trilingue : o.titre_fr / _ar / _en. Sans anglais, on affiche le français
const t = (o, champ) => `<span class="fr">${e(o[champ + '_fr'])}</span><span class="ar">${e(o[champ + '_ar'])}</span><span class="en">${e(o[champ + '_en'] || o[champ + '_fr'])}</span>`;
const date = o => o.date_fr === o.date_ar ? `<bdi>${e(o.date_fr)}</bdi>` : t(o, 'date');
// Une ligne du champ = une puce
const puces = (o, champ) => ['fr', 'ar', 'en'].map(l => `<ul class="${l}">${String(o[`${champ}_${l}`] || o[champ + '_fr'] || '').split('\n').filter(x => x.trim()).map(x => `<li>${e(x.trim())}</li>`).join('')}</ul>`).join('');
const lignes = (liste, f) => liste.map(f).join('\n        ');
const lien = (photo, alt) => `<a href="${src(photo)}" target="_blank" rel="noopener"><img src="${src(photo)}" alt="${e(alt)}" loading="lazy"></a>`;

const ICONES = {
  bouclier: '<path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z"/>',
  mallette: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  tribunal: '<path d="M3 21h18M5 21V10M10 21V10M14 21V10M19 21V10M2 10h20L12 3z"/>',
  sante: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  balance: '<path d="M12 3v18M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0zM8 21h8"/>',
  monde: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  livre: '<path d="M12 6C10 4.5 7 4 3 4v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14"/>',
  document: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
};

const { accueil, cabinet, assurance } = lire('textes');
const parcours = lire('parcours');
const distinctions = lire('distinctions');

const icone = nom => `<div class="ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">${ICONES[nom] || ICONES.balance}</svg></div>`;

// Articles : un fichier par article dans content/articles, du plus récent au plus ancien
const LANGUES = ['fr', 'ar', 'en'];
const articles = fs.readdirSync(ici('content/articles')).filter(f => f.endsWith('.json')).sort()
  .map(f => ({ ...lire('articles/' + f.slice(0, -5)), url: `articles/${f.slice(0, -5)}.html` }))
  .filter(x => !x.brouillon).sort((a, b) => b.date.localeCompare(a.date));
const aTexte = x => !!x.corps_ar?.trim();
// Seul l'arabe est obligatoire : une langue absente affiche l'arabe
const ta = (o, champ) => LANGUES.map(l => o[`${champ}_${l}`]?.trim() ? `<span class="${l}">${e(o[`${champ}_${l}`])}</span>` : `<span class="${l}" lang="ar" dir="rtl">${e(o[champ + '_ar'])}</span>`).join('');
const jour = (x, locale) => new Date(x.date).toLocaleDateString(locale, { dateStyle: 'long', timeZone: 'UTC' });
// Publié dans une revue : l'année suffit, la revue précise le numéro. Sinon : date de mise en ligne
const dateArticle = x => x.revue_ar ? `<bdi>${e(x.date.slice(0, 4))}</bdi>` : t({ date_fr: jour(x, 'fr-FR'), date_ar: jour(x, 'ar-TN'), date_en: jour(x, 'en-GB') }, 'date');
const extrait = (x, l) => { const mots = markdown(x['corps_' + l]).replace(/<\/(?:p|h\d|li|pre)>|<br>/g, ' ').replace(/<[^>]+>/g, '').trim().split(/\s+/); return mots.slice(0, 28).join(' ') + (mots.length > 28 ? '…' : ''); };
const extraits = x => LANGUES.map(l => x['corps_' + l]?.trim() ? `<span class="${l}">${extrait(x, l)}</span>` : `<span class="${l}" lang="ar" dir="rtl">${extrait(x, 'ar')}</span>`).join('');
const titreArticle = x => aTexte(x) ? `<a href="${src(x.url)}">${ta(x, 'titre')}</a>` : ta(x, 'titre');

const prix = x => `<figure class="award reveal">${lien(x.photo, x.titre_ar)}<figcaption><span class="date"><bdi>${e(x.date)}</bdi></span><h3>${t(x, 'titre')}</h3><p>${t(x, 'texte')}</p></figcaption></figure>`;

// Dimensions d'un JPEG : la place est réservée avant le chargement, le bandeau ne saute pas
const taille = p => {
  const f = ici(p.replace(/^\//, ''));
  const b = fs.existsSync(f) ? fs.readFileSync(f) : Buffer.alloc(0);
  if (b.length < 4 || b.readUInt16BE(0) !== 0xFFD8) return '';
  for (let i = 2; i < b.length - 9; i += 2 + b.readUInt16BE(i + 2)) if (b[i + 1] >= 0xC0 && b[i + 1] <= 0xC2) return ` width="${b.readUInt16BE(i + 7)}" height="${b.readUInt16BE(i + 5)}"`;
  return '';
};
// Les 8 premières photos de la galerie, en double : la boucle est sans couture
const serie = copie => `<div class="serie"${copie ? ' aria-hidden="true"' : ''}>${lire('galerie').photos.slice(0, 8).map(x => `<a href="galerie.html"${copie ? ' tabindex="-1"' : ''}><img src="${src(x.photo)}" alt="${copie ? '' : e(x.titre_ar)}"${taille(x.photo)} loading="lazy"></a>`).join('')}</div>`;

const blocs = {
  'accueil-photo': `<img src="${src(accueil.photo)}" alt="الأستاذ عدنان العبيدي برداء المحاماة" fetchpriority="high">`,
  'accueil-accroche': t(accueil, 'accroche'),
  'accueil-texte': t(accueil, 'texte'),
  'cabinet-titre': t(cabinet, 'titre'),
  'cabinet-texte': t(cabinet, 'texte'),
  'assurance-photo': `<img src="${src(assurance.photo)}" alt="الأستاذ عدنان العبيدي بالرداء واقفًا خلف مكتب" loading="lazy">`,
  'assurance-titre': t(assurance, 'titre'),
  'assurance-texte': t(assurance, 'texte'),
  'profil-intro': t(parcours, 'intro'),
  profil: lignes(parcours.profil, x => `<article class="card reveal">${icone(x.icone)}<h3>${t(x, 'titre')}</h3><p>${t(x, 'texte')}</p>${puces(x, 'points')}</article>`),
  'parcours-photo': `<img class="reveal" src="${src(parcours.photo)}" alt="الأستاذ عدنان العبيدي برداء المحاماة" loading="lazy">`,
  etapes: lignes(parcours.etapes, x => `<li class="reveal"><span class="date">${date(x)}</span><h3>${t(x, 'titre')}</h3><p>${t(x, 'texte')}</p></li>`),
  missions: lignes(parcours.missions, x => `<li><b>${t(x, 'titre')}</b><span>${t(x, 'texte')}</span></li>`),
  domaines: lignes(lire('domaines').domaines, x => `<article class="card reveal">${icone(x.icone)}<h3>${t(x, 'titre')}</h3><p>${t(x, 'texte')}</p></article>`),
  bandeau: serie(false) + serie(true),
  prix: lignes(distinctions.prix.slice(0, 4), prix),
  articles: lignes(articles.slice(0, 3), x => `<li><span class="date"><bdi>${e(x.date.slice(0, 4))}</bdi></span><div><h3>${titreArticle(x)}</h3><p>${x.revue_ar ? ta(x, 'revue') : extraits(x)}</p></div></li>`),
};

let html = fs.readFileSync(ici('index.html'), 'utf8');
for (const [nom, contenu] of Object.entries(blocs)) {
  const debut = `<!--cms:${nom}-->`, fin = `<!--/cms:${nom}-->`;
  const a = html.indexOf(debut), b = html.indexOf(fin);
  if (a < 0 || b < a) throw Error(`Repère ${nom} introuvable dans index.html`); // Netlify garde alors la version en ligne
  html = html.slice(0, a + debut.length) + contenu + html.slice(b);
}
// Adresse officielle pour Google et le partage. Netlify fournit URL : elle suit le nom du site ou le domaine.
const site = process.env.URL;
const adresses = [];
function officiel(p, chemin) {
  if (!site) return p;
  adresses.push(`${site}/${chemin}`);
  return p.replace(/ *<link rel="canonical".*\n/, '').replace('</title>\n', () => `</title>\n  <link rel="canonical" href="${site}/${chemin}">\n`)
    .replace(/(property="og:image" content=")(?!https?:)/, (_, a) => `${a}${site}/`); // adresse complète exigée par WhatsApp et Facebook
}
fs.writeFileSync(ici('index.html'), officiel(html, ''));

// Pages des articles : index.html dont on remplace le contenu et les informations pour Google et le partage
const l3 = (fr, ar, en) => `<span class="fr">${fr}</span><span class="ar">${ar}</span><span class="en">${en}</span>`;
function page(fichier, { titre, description, image, donnees, contenu }) {
  const base = fichier.includes('/') ? '../' : '';
  const remplace = (texte, motif, par) => { if (!motif.test(texte)) throw Error(`${motif} introuvable dans index.html`); return texte.replace(motif, par); };
  let p = html;
  p = remplace(p, /<title>.*?<\/title>/, () => `<title>${e(titre)} | الأستاذ عدنان العبيدي</title>`);
  p = remplace(p, /(<meta name="description" content=")[^"]*/, (_, a) => a + description);
  p = remplace(p, /(<meta property="og:title" content=")[^"]*/, (_, a) => a + e(titre));
  p = remplace(p, /(<meta property="og:description" content=")[^"]*/, (_, a) => a + description);
  if (image) p = remplace(p, /(<meta property="og:image" content=")[^"]*/, (_, a) => a + src(image));
  p = remplace(p, /<script type="application\/ld\+json">[\s\S]*?<\/script>/, () => donnees ? `<script type="application/ld+json">${JSON.stringify(donnees).replace(/</g, '\\u003c')}</script>` : '');
  p = remplace(p, /<main>[\s\S]*<\/main>/, () => `<main>\n${contenu}\n</main>`);
  p = p.replace(/href="#(?=[a-z])/g, 'href="index.html#').replace(`<a href="${fichier}"><span`, `<a href="${fichier}" aria-current="page"><span`)
    .replace(/(href|src)="(?!https?:|tel:|mailto:|[/#])/g, `$1="${base}`);
  fs.writeFileSync(ici(fichier), officiel(p, encodeURI(fichier.slice(0, -5)))); // Netlify sert les pages sans « .html »
}

page('articles.html', {
  titre: 'المقالات القانونية',
  description: 'مقالات ودراسات قانونية بقلم الأستاذ عدنان العبيدي (Maître Adnen ABIDI)، محامٍ لدى التعقيب بتونس.',
  contenu: `  <section>
    <div class="container">
      <div class="section-head">
        <span class="eyebrow">${l3('Publications', 'المقالات', 'Publications')}</span>
        <h1>${l3('Articles juridiques', 'المقالات القانونية', 'Legal articles')}</h1>
        <p>${l3('Études et articles de Maître Adnen ABIDI', 'دراسات ومقالات بقلم الأستاذ عدنان العبيدي', 'Studies and articles by Maître Adnen ABIDI')}</p>
      </div>
      <div class="cards three">
        ${lignes(articles, x => `<article class="card article">${x.photo ? `<img src="${src(x.photo)}" alt="" loading="lazy">` : ''}<span class="date">${dateArticle(x)}</span><h2>${titreArticle(x)}</h2>${x.revue_ar ? `<p class="revue">${ta(x, 'revue')}</p>` : ''}${aTexte(x) ? `<p>${extraits(x)}</p><span class="lire" aria-hidden="true">${l3("Lire l'article", 'اقرأ المقال', 'Read the article')}</span>` : ''}</article>`)}
      </div>
    </div>
  </section>`,
});

page('distinctions.html', {
  titre: 'الجوائز والشهادات',
  description: 'جوائز المرافعة وشهادات التقدير والدورات التكوينية للأستاذ عدنان العبيدي (Maître Adnen ABIDI)، محامٍ لدى التعقيب بتونس.',
  contenu: `  <section>
    <div class="container">
      <div class="section-head">
        <span class="eyebrow">${l3('Distinctions', 'الجوائز والتكريمات', 'Awards')}</span>
        <h1>${l3('Prix de plaidoirie et reconnaissances', 'جوائز المرافعة وشهادات التقدير', 'Advocacy awards and recognition')}</h1>
      </div>
      <div class="awards">
        ${lignes(distinctions.prix, prix)}
      </div>
      <div class="photos two">
        ${lignes(distinctions.trophees, x => lien(x, 'دروع وجوائز الأستاذ عدنان العبيدي'))}
      </div>
      <h2 class="strip-title">${l3('Certificats et formations', 'الشهادات والدورات التكوينية', 'Certificates and training')}</h2>
      <div class="certificats">
        ${lignes(distinctions.certificats, x => `<figure>${lien(x.photo, 'شهادة: ' + x.titre_ar)}<figcaption>${t(x, 'titre')}${x.date ? ` <span class="date">${e(x.date)}</span>` : ''}</figcaption></figure>`)}
      </div>
    </div>
  </section>`,
});

page('galerie.html', {
  titre: 'محطّات في صور',
  description: 'صور الأستاذ عدنان العبيدي (Maître Adnen ABIDI)، محامٍ لدى التعقيب بتونس: المرافعات والمسابقات والإعلام.',
  contenu: `  <section>
    <div class="container">
      <div class="section-head">
        <span class="eyebrow">${l3('Galerie', 'الصور', 'Gallery')}</span>
        <h1>${l3('Moments en images', 'محطّات في صور', 'Moments in pictures')}</h1>
        <p>${l3('Plaidoiries, concours et médias', 'مرافعات ومسابقات وحضور إعلامي', 'Pleadings, competitions and media')}</p>
      </div>
      <div class="galerie">
        ${lignes(lire('galerie').photos, x => `<figure>${lien(x.photo, x.titre_ar)}<figcaption>${t(x, 'titre')}</figcaption></figure>`)}
      </div>
    </div>
  </section>`,
});

fs.mkdirSync(ici('articles'), { recursive: true });
for (const f of fs.readdirSync(ici('articles'))) if (f.endsWith('.html')) fs.unlinkSync(ici('articles/' + f)); // article supprimé ou repassé en brouillon
for (const x of articles.filter(aTexte)) {
  const arabe = `<div class="prose" lang="ar" dir="rtl">${markdown(x.corps_ar)}</div>`;
  const note = l => `<p class="note ${l}">${l === 'fr' ? 'Cet article est disponible en arabe.' : 'This article is available in Arabic.'}</p>`;
  const corps = !x.corps_fr?.trim() && !x.corps_en?.trim() ? note('fr') + note('en') + arabe // arabe seul : le texte n'est écrit qu'une fois
    : LANGUES.map(l => `<div class="${l}">${x['corps_' + l]?.trim() ? `<div class="prose">${markdown(x['corps_' + l])}</div>` : note(l) + arabe}</div>`).join('\n      ');
  page(x.url, {
    titre: x.titre_ar, description: extrait(x, 'ar').replace(/"/g, '&quot;'), image: x.photo,
    donnees: { '@context': 'https://schema.org', '@type': 'Article', headline: x.titre_ar, datePublished: x.revue_ar ? x.date.slice(0, 4) : x.date, author: { '@type': 'Person', name: 'عدنان العبيدي', alternateName: 'Adnen ABIDI', jobTitle: 'محامٍ لدى التعقيب' } },
    contenu: `  <article class="container lecture">
      <a class="retour" href="articles.html">${l3('← Tous les articles', '→ كل المقالات', '← All articles')}</a>
      <header>
        <span class="date">${dateArticle(x)}</span>
        <h1>${ta(x, 'titre')}</h1>
        <p>${l3('Par Maître Adnen ABIDI', 'بقلم الأستاذ عدنان العبيدي', 'By Maître Adnen ABIDI')}</p>
        ${x.revue_ar ? `<p class="revue">${ta(x, 'revue')}</p>` : ''}
      </header>
      ${x.photo ? `<img class="couverture" src="${src(x.photo)}" alt="">` : ''}
      ${corps}
      <a class="btn btn-outline" href="articles.html">${l3('Tous les articles', 'كل المقالات', 'All articles')}</a>
  </article>`,
  });
}

if (site) {
  fs.writeFileSync(ici('sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${adresses.map(u => `  <url><loc>${e(u)}</loc></url>`).join('\n')}\n</urlset>\n`);
  fs.writeFileSync(ici('robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`);
}

// Sur Netlify, le dépôt GitHub est connu : on le renseigne pour la page /admin
const depot = /github\.com[/:]([^/]+\/[^/]+?)(?:\.git)?\/?$/.exec(process.env.REPOSITORY_URL || '');
if (depot) {
  const f = ici('admin/config.yml');
  let c = fs.readFileSync(f, 'utf8').replace(/^ {2}repo: .*$/m, () => `  repo: ${depot[1]}`);
  if (process.env.CONTEXT === 'production' && process.env.BRANCH) c = c.replace(/^ {2}branch: .*$/m, () => `  branch: ${process.env.BRANCH}`);
  fs.writeFileSync(f, c);
}
console.log(`index.html à jour, ${articles.length} articles dont ${articles.filter(aTexte).length} avec texte`);
