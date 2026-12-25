// Menu mobile
const menu = document.getElementById('menu');
const nav = document.getElementById('nav');
menu.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menu.setAttribute('aria-expanded', open);
});
nav.addEventListener('click', e => {
  if (e.target.closest('a')) { nav.classList.remove('open'); menu.setAttribute('aria-expanded', false); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('open')) { menu.click(); menu.focus(); }
});

// Arrivée depuis une autre page (index.html#rdv) : on se recale une fois polices et images en place
addEventListener('load', () => document.fonts.ready.then(() => {
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
}));

// Apparition au défilement
const io = new IntersectionObserver(entries => entries.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

// Bandeau : toutes ses photos se chargent dès qu'on s'en approche, sinon elles défilent vides
const bandeau = document.querySelector('.bandeau');
if (bandeau) new IntersectionObserver((entries, obs) => {
  if (!entries.some(e => e.isIntersecting)) return;
  bandeau.querySelectorAll('img').forEach(img => { img.loading = 'eager'; });
  obs.disconnect();
}, { rootMargin: '1500px 0px' }).observe(bandeau);

// Langue AR / FR / EN (la langue enregistrée est appliquée dans le <head>)
const html = document.documentElement;
const tr = (fr, ar, en) => ({ fr, ar, en })[html.lang];
document.querySelectorAll('.lang-btn').forEach(b => b.addEventListener('click', () => {
  const l = b.dataset.lang;
  html.lang = l;
  html.dir = l === 'ar' ? 'rtl' : 'ltr';
  remplirListes();
  majStatut();
  majLiens();
  document.querySelector(`.lang-btn:not([data-lang="${l}"])`).focus({ preventScroll: true }); // le bouton cliqué vient de disparaître
  try { localStorage.setItem('lang', l); } catch (e) {} // bloqué si le visiteur refuse le stockage
}));

// Couleurs : sombre par défaut, claires au clic (le choix enregistré est appliqué dans le <head>)
const couleurs = document.getElementById('couleurs');
couleurs.addEventListener('click', () => {
  const clair = html.classList.toggle('clair');
  document.querySelector('meta[name="theme-color"]').content = clair ? '#FBF9F4' : '#0B0B0B';
  majLiens();
  try { localStorage.setItem('couleurs', clair ? 'clair' : 'sombre'); } catch (e) {}
});

// Musique : seulement au clic (les navigateurs bloquent le son automatique), en pause quand l'onglet est masqué
const musique = document.getElementById('musique'), lecteur = document.getElementById('lecteur');
musique.addEventListener('click', () => { if (lecteur.paused) lecteur.play().catch(() => {}); else lecteur.pause(); });
['play', 'pause', 'error'].forEach(n => lecteur.addEventListener(n, () => musique.setAttribute('aria-pressed', n === 'play')));
document.addEventListener('visibilitychange', () => { if (document.hidden) lecteur.pause(); });

// Libellés et message WhatsApp dans la langue affichée
function majLiens() {
  const texte = tr('Bonjour Maître, je souhaite contacter votre cabinet.', 'السلام عليكم أستاذ، أرغب في التواصل مع مكتبكم.', 'Hello Maître, I would like to contact your law office.');
  document.querySelectorAll('.js-wa').forEach(a => { a.href = 'https://wa.me/21698521002?text=' + encodeURIComponent(texte); });
  couleurs.setAttribute('aria-label', tr('Couleurs claires', 'الألوان الفاتحة', 'Light colours'));
  couleurs.setAttribute('aria-pressed', html.classList.contains('clair'));
  musique.setAttribute('aria-label', tr('Musique douce', 'موسيقى هادئة', 'Soft music'));
  const haut = fleche.classList.contains('haut');
  fleche.setAttribute('aria-label', haut ? tr('Haut de page', 'إلى أعلى الصفحة', 'Back to top') : tr('Bas de page', 'إلى أسفل الصفحة', 'Go to bottom'));
}

// Flèche : vers le bas quand on descend, vers le haut quand on monte ou en fin de page
const fleche = document.getElementById('fleche');
let dernierY = scrollY;
addEventListener('scroll', () => {
  const y = Math.max(scrollY, 0), fin = y + innerHeight >= html.scrollHeight - 80;
  fleche.style.setProperty('--p', Math.min(100, y / (html.scrollHeight - innerHeight) * 100));
  if (Math.abs(y - dernierY) < 6 && !fin && y > 120) return; // ignore les micro-mouvements du doigt
  fleche.classList.toggle('haut', fin || y < dernierY);
  fleche.hidden = y <= 120;
  dernierY = y;
  majLiens();
}, { passive: true });
fleche.addEventListener('click', () => scrollTo({ top: fleche.classList.contains('haut') ? 0 : html.scrollHeight }));

document.getElementById('year').textContent = new Date().getFullYear();

// Galerie, prix et certificats : la photo s'ouvre en grand sur place (sans JS, le lien ouvre l'image)
const photos = [...document.querySelectorAll(':is(.galerie, .awards, .photos, .certificats) a')];
if (photos.length) {
  const boite = document.createElement('dialog');
  boite.className = 'visionneuse';
  boite.innerHTML = '<img alt=""><p></p><button type="button" class="fermer">✕</button><button type="button" class="gauche">‹</button><button type="button" class="droite">›</button>';
  document.body.append(boite);
  const bouton = c => boite.querySelector('.' + c);
  let i = 0;
  const montrer = n => {
    i = (n + photos.length) % photos.length;
    const img = boite.querySelector('img');
    img.src = photos[i].href;
    img.alt = photos[i].firstElementChild.alt;
    boite.querySelector('p').innerHTML = photos[i].parentElement.querySelector(':scope > figcaption h3, :scope > figcaption:not(:has(h3))')?.innerHTML ?? '';
  };
  const sens = () => html.dir === 'rtl' ? -1 : 1; // en arabe, la photo suivante est à gauche
  photos.forEach((a, n) => a.addEventListener('click', e => {
    e.preventDefault();
    boite.setAttribute('aria-label', tr('Photo agrandie', 'صورة مكبّرة', 'Enlarged photo'));
    bouton('fermer').setAttribute('aria-label', tr('Fermer', 'إغلاق', 'Close'));
    bouton(sens() > 0 ? 'droite' : 'gauche').setAttribute('aria-label', tr('Photo suivante', 'الصورة التالية', 'Next photo'));
    bouton(sens() > 0 ? 'gauche' : 'droite').setAttribute('aria-label', tr('Photo précédente', 'الصورة السابقة', 'Previous photo'));
    montrer(n);
    boite.showModal();
  }));
  bouton('gauche').addEventListener('click', () => montrer(i - sens()));
  bouton('droite').addEventListener('click', () => montrer(i + sens()));
  boite.addEventListener('click', e => { if (e.target === boite || e.target.closest('.fermer')) boite.close(); });
  boite.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') montrer(i - sens());
    if (e.key === 'ArrowRight') montrer(i + sens());
  });
}

// Rendez-vous : la demande est rédigée ici puis envoyée par le visiteur sur WhatsApp
const form = document.getElementById('rdv-form')?.elements; // absent des pages d'articles
const LISTES = {
  objet: [['Droit pénal spécial', 'القانون الجزائي الخاص', 'Special criminal law'], ['Droit pénal des affaires', 'القانون الجزائي للأعمال', 'Business criminal law'],
    ['Contentieux civil', 'نزاع مدني', 'Civil litigation'], ['Contentieux administratif', 'نزاع إداري', 'Administrative litigation'],
    ['Responsabilité médicale', 'الأخطاء الطبية', 'Medical liability'], ['Pourvoi en cassation', 'الطعن بالتعقيب', 'Cassation appeal'], ['Autre / conseil', 'موضوع آخر / استشارة', 'Other / legal advice']],
  mode: [['Au cabinet', 'في المكتب', 'At the office'], ['Par téléphone', 'بالهاتف', 'By phone']],
  heure: ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00'].map(h => [h, h, h]),
};
function remplirListes() {
  if (!form) return;
  for (const nom in LISTES) {
    const choix = Math.max(form[nom].selectedIndex, 0);
    form[nom].replaceChildren(...LISTES[nom].map(l => new Option(tr(...l), l[0])));
    form[nom].selectedIndex = choix;
  }
  verifierDate();
}
function verifierDate() {
  const creneau = new Date(form.date.value + 'T' + form.heure.value + ':00+01:00'); // heure de Tunis, même depuis l'étranger
  let erreur = '';
  if (form.date.value && new Date(form.date.value + 'T00:00').getDay() === 0) erreur = tr('Le cabinet est fermé le dimanche.', 'المكتب مغلق يوم الأحد.', 'The office is closed on Sundays.');
  else if (form.date.value && creneau <= new Date()) erreur = tr('Ce créneau est déjà passé.', 'هذا الموعد قد مضى.', 'This time slot has already passed.');
  form.date.setCustomValidity(erreur);
}
if (form) {
form.date.min = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Tunis' }); // AAAA-MM-JJ
form.date.addEventListener('input', verifierDate);
form.heure.addEventListener('change', verifierDate);
// revérifie au clic : l'heure a pu passer depuis la saisie
document.querySelector('#rdv-form button').addEventListener('click', verifierDate);
document.getElementById('rdv-form').addEventListener('submit', e => {
  e.preventDefault();
  const texte = nom => form[nom].selectedOptions[0].text;
  const jour = new Date(form.date.value + 'T00:00').toLocaleDateString(tr('fr-FR', 'ar-TN', 'en-GB'),
    { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const message = tr(
    ['Bonjour, je souhaite un rendez-vous avec Maître Adnen ABIDI.', '', 'Nom : ' + form.nom.value.trim(), 'Objet : ' + texte('objet'),
       'Type : ' + texte('mode'), 'Date : ' + jour, 'Heure : ' + form.heure.value],
    ['السلام عليكم، أرغب في حجز موعد مع الأستاذ عدنان العبيدي.', '', 'الاسم: ' + form.nom.value.trim(), 'الموضوع: ' + texte('objet'),
       'نوع الموعد: ' + texte('mode'), 'التاريخ: ' + jour, 'الساعة: ' + form.heure.value],
    ['Hello, I would like an appointment with Maître Adnen ABIDI.', '', 'Name: ' + form.nom.value.trim(), 'Subject: ' + texte('objet'),
       'Type: ' + texte('mode'), 'Date: ' + jour, 'Time: ' + form.heure.value]).join('\n');
  window.open('https://wa.me/21698521002?text=' + encodeURIComponent(message), '_blank', 'noopener');
});
remplirListes();
}

// Ouvert / fermé, à l'heure de Tunis. shortcut: ignore les jours fériés, à ajouter si le cabinet le demande
function estOuvert(d) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Tunis', weekday: 'short', hour: '2-digit', hourCycle: 'h23' })
    .formatToParts(d).map(x => [x.type, x.value]));
  return p.weekday !== 'Sun' && +p.hour >= 9 && +p.hour < 17;
}
function majStatut() {
  const s = document.getElementById('status'), ouvert = estOuvert(new Date());
  if (!s) return;
  s.hidden = false;
  s.classList.toggle('open', ouvert);
  s.textContent = ouvert ? tr('Ouvert', 'مفتوح الآن', 'Open now') : tr('Fermé actuellement', 'مغلق الآن', 'Closed now');
}
majStatut();
majLiens();
setInterval(majStatut, 60000);
