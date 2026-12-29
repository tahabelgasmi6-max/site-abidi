// Connexion GitHub du tableau de bord (/admin). Cloudflare sert d'abord les fichiers du site ; seules les autres adresses arrivent ici.
// Secrets à définir dans Cloudflare : GITHUB_CLIENT_ID et GITHUB_CLIENT_SECRET (application OAuth GitHub, retour vers /callback).
const SITES = ['https://site-abidi.maitreadnenabidi.workers.dev', 'https://www.maitreadnenabidi.com', 'https://maitreadnenabidi.com']; // seuls sites qui reçoivent le jeton
const COOKIE = '__Host-etat';

const texte = (message, status) => new Response(message, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method !== 'GET' || !['/auth', '/callback'].includes(url.pathname)) return texte('404 – Page introuvable', 404);
    if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return texte('Secrets GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET manquants dans Cloudflare', 500);

    if (url.pathname === '/auth') {
      const etat = crypto.randomUUID();
      const github = new URL('https://github.com/login/oauth/authorize');
      github.search = new URLSearchParams({
        client_id: env.GITHUB_CLIENT_ID, redirect_uri: `${url.origin}/callback`, state: etat,
        scope: 'public_repo', // suffit car le dépôt est public ; mettre « repo » s'il devient privé
      });
      return new Response(null, { status: 302, headers: { Location: github.href, 'Set-Cookie': `${COOKIE}=${etat}; Path=/; Max-Age=600; HttpOnly; Secure; SameSite=Lax` } });
    }

    const etat = url.searchParams.get('state');
    const attendu = new RegExp(`(?:^|; )${COOKIE}=([^;]+)`).exec(request.headers.get('Cookie') || '')?.[1];
    if (!etat || etat !== attendu) return texte('Connexion expirée : fermez cette fenêtre et recommencez.', 403);

    let jeton;
    try {
      const reponse = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'site-admin' },
        body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code: url.searchParams.get('code') }),
      });
      jeton = (await reponse.json()).access_token;
    } catch { /* traité comme un refus */ }
    const resultat = jeton ? `success:${JSON.stringify({ token: jeton, provider: 'github' })}` : `error:${JSON.stringify({ message: 'GitHub a refusé la connexion' })}`;
    const js = v => JSON.stringify(v).replace(/</g, '\\u003c');

    // Échange attendu par Decap CMS : la fenêtre s'annonce, le tableau de bord répond, puis le jeton lui est envoyé.
    return new Response(`<!DOCTYPE html><meta charset="utf-8"><title>Connexion</title><p>${jeton ? 'Connexion réussie…' : 'GitHub a refusé la connexion.'}</p>
<script>
// Sur téléphone, le lien avec la page d'origine peut être perdu : sans réponse, on enregistre la session comme le fait Decap et on ouvre le tableau de bord ici.
const secours = ${jeton ? `setTimeout(() => {
  localStorage.setItem('decap-cms-user', ${js(JSON.stringify({ token: jeton, backendName: 'github' }))});
  location.replace('/admin/');
}, 2000)` : 0};
addEventListener('message', e => {
  if (!opener || e.source !== opener || !${js(SITES)}.includes(e.origin)) return;
  clearTimeout(secours);
  opener.postMessage(${js(`authorization:github:${resultat}`)}, e.origin);
});
opener?.postMessage('authorizing:github', '*');
</script>`, {
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` },
    });
  },
};
