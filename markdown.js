// Markdown produit par l'éditeur de /admin -> HTML. Le HTML brut est affiché comme du texte, jamais exécuté.
// shortcut: pas de tableaux (l'éditeur n'en propose pas), passer à la bibliothèque "marked" s'il en faut
const e = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function adresse(u) {
  if (/^(https?:|mailto:|tel:|\/|#)/i.test(u)) return e(u);
  return /^[a-z][a-z\d+.-]*:/i.test(u) ? '#' : 'https://' + e(u); // javascript: refusé, « www.site.tn » complété
}

function enLigne(texte) {
  const garde = [];
  const mettre = h => `\u0000${garde.push(h) - 1}\u0000`; // met de côté ce qui ne doit plus être transformé
  return e(texte.replace(/\u0000/g, '')
    .replace(/\\([!-/:-@[-`{-~])/g, (_, c) => mettre(e(c)))
    .replace(/`([^`]+)`/g, (_, c) => mettre(`<code>${e(c)}</code>`))
    .replace(/!\[([^\]]*)\]\(<?([^)\s>]+)>?(?:\s+"([^"]*)")?\)/g, (_, alt, u) => mettre(`<img src="${adresse(u).replace(/^\//, '')}" alt="${e(alt)}" loading="lazy">`))
    .replace(/<((?:https?:\/\/|mailto:)[^>\s]+)>/g, (_, u) => mettre(`<a href="${e(u)}" target="_blank" rel="noopener">${e(u.replace(/^mailto:/, ''))}</a>`))
    .replace(/\[([^\]]+)\]\(<?([^)\s>]+)>?(?:\s+"[^"]*")?\)/g, (_, t, u) => mettre(`<a href="${adresse(u)}" target="_blank" rel="noopener">`) + t + mettre('</a>')))
    .replace(/&amp;(#x?[\da-f]+|[a-z]+\d*);/gi, '&$1;')
    .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(?=\S)([\s\S]*?\S)\*/g, '<em>$1</em>')
    .replace(/(?<![\p{L}\p{N}])_(?=\S)([\s\S]*?\S)_(?![\p{L}\p{N}])/gu, '<em>$1</em>')
    .replace(/(?: {2,}|\\)\n/g, '<br>')
    .replace(/\u0000(\d+)\u0000/g, (_, i) => garde[i]);
}

const PUCE = /^ {0,3}([*+-]|\d{1,9}[.)])\s+/;
const COUPE = /^ {0,3}(#{1,6}\s|>|```|[*+-]\s)/; // ce qui interrompt un paragraphe

function markdown(source) {
  const l = String(source ?? '').replace(/\r\n?/g, '\n').split('\n'), html = [];
  let i = 0, m;
  while (i < l.length) {
    if (!l[i].trim()) i++;
    else if (/^ {0,3}([-*_])( *\1){2,} *$/.test(l[i])) { html.push('<hr>'); i++; }
    else if ((m = /^ {0,3}(#{1,6})\s+(.*?)\s*#*$/.exec(l[i]))) { const n = Math.max(2, m[1].length); html.push(`<h${n}>${enLigne(m[2])}</h${n}>`); i++; }
    else if (/^ {0,3}```/.test(l[i])) {
      const code = [];
      for (i++; i < l.length && !/^ {0,3}```/.test(l[i]); i++) code.push(l[i]);
      i++; html.push(`<pre>${e(code.join('\n'))}</pre>`);
    } else if (/^ {0,3}>/.test(l[i])) {
      const cite = [];
      for (; i < l.length && /^ {0,3}>/.test(l[i]); i++) cite.push(l[i].replace(/^ {0,3}> ?/, ''));
      html.push(`<blockquote>${markdown(cite.join('\n'))}</blockquote>`);
    } else if ((m = PUCE.exec(l[i]))) {
      const num = /\d/.test(m[1]), debut = parseInt(m[1]), points = [];
      while (i < l.length && (m = PUCE.exec(l[i])) && /\d/.test(m[1]) === num) {
        const retrait = m[0].length, point = [l[i].slice(retrait)];
        for (i++; i < l.length; i++) {
          const marge = l[i].search(/\S/);
          if (marge < 0) { // ligne vide : le point continue si la suite est en retrait
            let j = i; while (j < l.length && !l[j].trim()) j++;
            if (j < l.length && l[j].search(/\S/) >= Math.min(retrait, 2)) { point.push(''); continue; }
            break;
          }
          if (marge < 2 && (PUCE.test(l[i]) || COUPE.test(l[i]))) break;
          point.push(l[i].slice(Math.min(marge, retrait)));
        }
        points.push(markdown(point.join('\n')).replace(/^<p>([\s\S]*?)<\/p>/, '$1'));
        while (i < l.length && !l[i].trim()) i++;
      }
      const b = num ? 'ol' : 'ul';
      html.push(`<${b}${num && debut !== 1 ? ` start="${debut}"` : ''}>${points.map(p => `<li>${p}</li>`).join('')}</${b}>`);
    } else {
      const para = [l[i++]];
      while (i < l.length && l[i].trim() && !COUPE.test(l[i])) para.push(l[i++]);
      html.push(`<p>${enLigne(para.join('\n').trim())}</p>`);
    }
  }
  return html.join('\n');
}
module.exports = markdown;

if (require.main === module) { // vérification : node markdown.js
  const egal = require('assert').strictEqual;
  for (const [entree, sortie] of [
    ['## عنوان\n\nنص **مهم** و _مائل_', '<h2>عنوان</h2>\n<p>نص <strong>مهم</strong> و <em>مائل</em></p>'],
    ['# Titre', '<h2>Titre</h2>'],
    ['* أ\n* ب\n  * ج\n\nفقرة', '<ul><li>أ</li><li>ب\n<ul><li>ج</li></ul></li></ul>\n<p>فقرة</p>'],
    ['1. أ\n\n2. ب', '<ol><li>أ</li><li>ب</li></ol>'],
    ['> قول', '<blockquote><p>قول</p></blockquote>'],
    ['سطر  \nثان\\\nثالث', '<p>سطر<br>ثان<br>ثالث</p>'],
    ['5 \\* 3 et snake_case_ici', '<p>5 * 3 et snake_case_ici</p>'],
    ['<script>alert(1)</script>', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
    ['[x](javascript:alert) [y](www.a.tn)', '<p><a href="#" target="_blank" rel="noopener">x</a> <a href="https://www.a.tn" target="_blank" rel="noopener">y</a></p>'],
    ['![ص](/images/a_b_c.jpg)', '<p><img src="images/a_b_c.jpg" alt="ص" loading="lazy"></p>'],
    ['a & b &nbsp;', '<p>a &amp; b &nbsp;</p>'],
    [undefined, ''],
  ]) egal(markdown(entree), sortie);
  console.log('markdown.js : OK');
}
