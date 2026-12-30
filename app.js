/* =====================================================================
   SAHÎH MOUSLIM — le moteur
   Le texte des hadiths est dans hadiths.js, les dessins dans icones.js.
   Ce fichier ne contient aucun hadith : il ne fait que les afficher.
   ===================================================================== */
"use strict";

/* ---------------------------------------------------------------------
   Réglages faciles à changer
   --------------------------------------------------------------------- */
/* Le hadith du jour est choisi selon la date, parmi les hadiths courts de ces thèmes. */
const THEMES_DU_JOUR = [1, 4, 5, 12, 13, 38, 39, 40, 43, 45, 46, 47, 48, 49, 51, 52, 54];
const JOUR_MIN = 90, JOUR_MAX = 430;      /* longueur, en caractères */
const LONG = 1900;                        /* au-delà, le hadith s'ouvre replié avec « Lire la suite » */
/* Hadiths où le PDF a perdu un mot, presque toujours un nom. Le texte est laissé tel quel, une petite
   mention le signale sous le hadith, et la liste apparaît dans « À propos ». Quand tu en corriges un
   dans hadiths.js, retire son numéro d'ici. */
const MOTS_PERDUS = [
  1358, 1377, 1471, 1498, 1536, 1543, 1578, 1634, 1759, 1894, 1895, 2017, 2024, 2127, 2131, 2140, 2142,
  2143, 2145, 2146, 2193, 2239, 2262, 2282, 2292, 2309, 2320, 2429, 2433, 2485, 2636, 2704, 2741, 2961,
  3085, 3157, 3162, 3188, 3301, 3335, 3338, 3363, 3399, 3424, 3693, 3851, 3862, 4520
];

/* dans une page qui en contient une autre (l'aperçu en ligne), ni fichier à enregistrer ni partage */
const APERCU = window.self !== window.top;

const $ = function(id){ return document.getElementById(id); };
const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* =====================================================================
   1. Lecture de hadiths.js
   ===================================================================== */
const THEMES = [], TEXTES = {}, HADITHS = [], PAR_ID = {}, ERREURS = [];

function lireContenu(brut){
  let theme = null, chap = null, hadith = null, texte = null;
  String(brut || "").split("\n").forEach(function(ligne, k){
    const l = ligne.trim();
    let m = l.match(/^\[\[\s*(.+?)\s*\|\s*(.+?)\s*\|\s*(\d+)\s*\]\]$/);
    if (m){
      theme = chap = hadith = texte = null;
      if (/^\d+$/.test(m[1])){
        theme = { n: +m[1], titre: m[2], page: +m[3], chapitres: [], hadiths: [] };
        THEMES.push(theme);
      } else {
        texte = TEXTES[m[1]] = { cle: m[1], titre: m[2], page: +m[3], lignes: [] };
      }
      return;
    }
    if (texte){ texte.lignes.push(l); return; }
    if (!l) return;
    if (!theme){ ERREURS.push("ligne " + (k + 1) + " : texte hors d'un thème"); return; }

    m = l.match(/^##\s+(.+)$/);
    if (m){ chap = { titre: m[1], hadiths: [] }; theme.chapitres.push(chap); hadith = null; return; }

    m = l.match(/^@\s*(\d+|-)\s*\|\s*(\d+)$/);
    if (m){
      if (!chap){ chap = { titre: "", hadiths: [] }; theme.chapitres.push(chap); }
      const num = m[1] === "-" ? null : +m[1];
      hadith = { id: num ? String(num) : "p" + m[2], num: num, page: +m[2], paras: [],
                 theme: theme, chap: chap, rang: HADITHS.length };
      if (PAR_ID[hadith.id]) ERREURS.push("ligne " + (k + 1) + " : numéro " + hadith.id + " déjà utilisé");
      chap.hadiths.push(hadith); theme.hadiths.push(hadith);
      HADITHS.push(hadith); PAR_ID[hadith.id] = hadith;
      return;
    }
    if (hadith) hadith.paras.push(l);
    else ERREURS.push("ligne " + (k + 1) + " : texte sans numéro de hadith");
  });
}
lireContenu(window.MOUSLIM);

/* =====================================================================
   2. Ce que l'appareil retient
   ===================================================================== */
const CLE_REGL = "mouslim:reglages", CLE_CARNET = "mouslim:carnet";
let reglages = {
  clair: false, echelle: 1, lecture: null,
  cartes: { theme: "1", filtre: "tous", ordre: "livre", graine: 1, id: null }
};
let carnet = { su: {}, fav: {} };         /* identifiant du hadith -> date */

function lire(cle){ try { return JSON.parse(localStorage.getItem(cle) || "null"); } catch(e){ return null; } }
function ecrire(cle, v){ try { localStorage.setItem(cle, JSON.stringify(v)); } catch(e){} }
(function(){
  const r = lire(CLE_REGL), c = lire(CLE_CARNET);
  if (r){ const cartes = Object.assign({}, reglages.cartes, r.cartes); Object.assign(reglages, r); reglages.cartes = cartes; }
  if (c){ carnet.su = c.su || {}; carnet.fav = c.fav || {}; }
})();
const sauverReglages = function(){ ecrire(CLE_REGL, reglages); };
const sauverCarnet = function(){ ecrire(CLE_CARNET, carnet); };

const nbSus = function(liste){ return liste.reduce(function(n, h){ return n + (carnet.su[h.id] ? 1 : 0); }, 0); };

/* =====================================================================
   3. Petits outils
   ===================================================================== */
const echapper = function(t){ return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
/* espaces insécables devant : ; ? ! » — le texte ne change pas, seul le retour à la ligne est évité */
const insecables = function(t){ return t.replace(/ (?=[:;?!»])/g, "\u00a0").replace(/« /g, "«\u00a0"); };
const maj = function(t){ return t.charAt(0).toUpperCase() + t.slice(1); };
const nombre = function(n){ return String(n).replace(/\B(?=(\d{3})+$)/g, "\u00a0"); };
const pluriel = function(n, mot, mots){ return nombre(n) + "\u00a0" + (n > 1 ? (mots || mot + "s") : mot); };

const texteBrut = function(h){ return h.brut || (h.brut = h.paras.join("\n").replace(/\*\*/g, "")); };

const TRAITS = {
  rond: '<circle cx="12" cy="12" r="8.5"/>',
  coche: '<circle cx="12" cy="12" r="8.5"/><path d="m8 12.300 2.800 2.800 5.400-6"/>',
  coeur: '<path d="M12 20C6 15.500 3.500 12.500 3.500 9A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2c0 3.500-2.500 6.500-8.500 11Z"/>',
  partage: '<path d="M12 14.500V3.500M8 7l4-3.500L16 7M7.500 10.500H6a1.500 1.500 0 0 0-1.500 1.500v7A1.500 1.500 0 0 0 6 20.500h12a1.500 1.500 0 0 0 1.500-1.500v-7a1.500 1.500 0 0 0-1.500-1.500h-1.500"/>',
  soleil: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2.200M12 18.800V21M3 12h2.200M18.800 12H21M5.600 5.600l1.600 1.600M16.800 16.800l1.600 1.600M5.600 18.400l1.600-1.600M16.800 7.200l1.600-1.600"/>',
  lune: '<path d="M14.500 4a8.500 8.500 0 1 0 6 11.500A7.300 7.300 0 0 1 14.500 4Z"/>',
  melange: '<path d="M3.500 7h3.200c4.600 0 6 10 10.600 10h3.200M3.500 17h3.200c1.700 0 2.900-1.400 4-3.200M13.300 10.200c1.100-1.800 2.300-3.200 4-3.200h3.200M18 4.500 20.500 7 18 9.500M18 14.500l2.500 2.500-2.500 2.500"/>',
  croix: '<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>',
  cartes: '<rect x="4" y="7.500" width="11.500" height="13" rx="2"/><path d="M8.500 4.800 18 3.500a2 2 0 0 1 2.200 1.700l1.300 9.500a2 2 0 0 1-1.700 2.200l-1.300.2"/>',
  liste: '<path d="M9 6.500h11M9 12h11M9 17.500h11M4.600 6.500h.01M4.600 12h.01M4.600 17.500h.01"/>',
  chevron: '<path d="M9.500 5l7 7-7 7"/>', chevronG: '<path d="M14.500 5 7.500 12l7 7"/>'
};
const trait = function(nom, classe){ return '<svg' + (classe ? ' class="' + classe + '"' : '') + ' viewBox="0 0 24 24" aria-hidden="true">' + TRAITS[nom] + '</svg>'; };
const picto = function(n){ return '<svg class="picto" viewBox="0 0 48 48" aria-hidden="true">' + (window.ICONES[n] || "") + '</svg>'; };
const QUATRE = 'M8 1 C9.5 4 12 6.5 15 8 C12 9.5 9.5 12 8 15 C6.5 12 4 9.5 1 8 C4 6.5 6.5 4 8 1 Z';
const FILET = '<div class="filet" aria-hidden="true"><i></i><b></b><i></i></div>';

function etoile(label){
  return '<span class="etoile"><svg class="cadre" viewBox="0 0 44 44" aria-hidden="true"><rect x="10.5" y="10.5" width="23" height="23"/>' +
    '<rect x="10.5" y="10.5" width="23" height="23" transform="rotate(45 22 22)"/></svg>' +
    (label ? '<em>' + label + '</em>' : '<svg class="coeur" viewBox="0 0 16 16" aria-hidden="true"><path d="' + QUATRE + '"/></svg>') + '</span>';
}
function sceau(h){
  const n = h.num;
  const taille = n > 999 ? 29 : 34;
  return '<svg class="sceau" viewBox="0 0 100 72" role="img" aria-label="' + (n ? "Hadith " + n : "Hadith sans numéro dans le PDF") + '">' +
    '<path class="plat" d="M20 6H80L94 36 80 66H20L6 36Z"/><path class="bord" d="M20 6H80L94 36 80 66H20L6 36Z"/>' +
    '<path class="bord fin" d="M24.500 12.500H75.500L86.500 36 75.500 59.500H24.500L13.500 36Z"/>' +
    '<rect class="agrafe" x="39" y="3.500" width="22" height="5" rx="2.500"/><rect class="agrafe" x="39" y="63.500" width="22" height="5" rx="2.500"/>' +
    (n ? '<text x="50" y="' + (36 + taille * .33) + '" font-size="' + taille + '">' + n + '</text>'
       : '<path class="agrafe" transform="translate(38 24) scale(1.5)" d="' + QUATRE + '"/>') + '</svg>';
}

let minuterieToast = 0;
function dire(message){
  const t = $("toast");
  t.textContent = message; t.classList.add("vu");
  clearTimeout(minuterieToast);
  minuterieToast = setTimeout(function(){ t.classList.remove("vu"); }, 2400);
}

/* =====================================================================
   4. Mise en forme d'un hadith
   Tout se fait à l'affichage : le texte reste exactement celui du fichier.
   ===================================================================== */

/* Un guillemet droit ouvre-t-il ou ferme-t-il une parole ? "?" = on ne sait pas. */
function sensGuillemet(s, i){
  const a = i > 0 ? s[i - 1] : " ", b = i + 1 < s.length ? s[i + 1] : " ";
  const avant = /[\s(:\-–'‘]/.test(a), apres = /[\s.,;:!?)\-–"…]/.test(b);
  if (avant && !apres) return "(";
  if (apres && !avant) return ")";
  return avant && /\s/.test(a) && !/\s/.test(b) ? "(" : "?";
}
/* Les paroles ne sont éclairées que si tous les guillemets du hadith vont par paires. */
function guillemetsFiables(s){
  let n = 0;
  for (let i = 0; i < s.length; i++){
    if (s[i] !== '"') continue;
    const g = sensGuillemet(s, i);
    if (g === "?") return false;
    n += g === "(" ? 1 : -1;
    if (n < 0) return false;
  }
  return n === 0;
}

/* Le transmetteur : le nom qui précède « (que Dieu l'agrée) », « a dit »… */
const AVANT_NOM = "(?:(?:D'après|Selon|(?:Le )?[Rr]écit(?: de)?|(?:Tradition|Hadith) relevée? par|(?:[Hh]adith )?(?:rapporté|relevé) d'après)\\s+){0,2}";
const NOM_1 = new RegExp("^" + AVANT_NOM + "([^\"(:]{2,80}?),?\\s*\\((?:[Qq]ue Dieu|raa|que la paix)");
const NOM_2 = new RegExp("^D'après\\s+([^,\"(:]{2,50}),");
const NOM_3 = /^([^,"(:]{2,48}?)\s+(?:a dit|dit|rapporte|transmet|a demandé|a interrogé)(?=[\s:,])/;
function transmetteur(h){
  if (h.nom !== undefined) return h.nom;
  const p = h.paras[0] ? h.paras[0].replace(/\*\*/g, "") : "";
  let m = p.match(NOM_1);
  if (m && /\b(?:dit|rapport\S*|demand\S*|interrog\S*|avait|Quand|Comme|Une?)\b/.test(m[1])) m = null;
  if (!m) m = p.match(NOM_2);
  if (!m) m = p.match(NOM_3);
  if (!m || /^(?:D'après|Selon|que|qu'|a|dit|Quand|Comme)$/.test(m[1])) return (h.nom = null);
  const a = p.indexOf(m[1], m[0].length - m[0].replace(new RegExp("^" + AVANT_NOM), "").length);
  return (h.nom = a < 0 ? null : { texte: m[1], a: a, b: a + m[1].length });
}

function htmlHadith(h){
  if (h.html) return h.html;
  const fiables = guillemetsFiables(texteBrut(h)), nom = transmetteur(h);
  let prof = 0, html = "";
  h.paras.forEach(function(para, k){
    /* gras du PDF : 2 pour un verset entre accolades, 1 pour le reste */
    let s = ""; const gras = [];
    para.split("**").forEach(function(bout, i){
      const g = i % 2 ? (/^\s*\{/.test(bout) ? 2 : 1) : 0;
      for (let c = 0; c < bout.length; c++) gras.push(g);
      s += bout;
    });
    /* chaque réplique d'un dialogue passe à la ligne */
    const coupes = [0], re = /[.?!:"»)…}]\s+(?=[-–]\s*")/g; let m;
    while ((m = re.exec(s)) !== null) coupes.push(m.index + m[0].length);
    coupes.push(s.length);

    for (let c = 0; c < coupes.length - 1; c++){
      let out = "", classe = null, tampon = "";
      const vider = function(){
        if (!tampon) return;
        const t = echapper(insecables(tampon));
        out += classe ? '<span class="' + classe + '">' + t + '</span>' : t;
        tampon = "";
      };
      const fin = s.slice(coupes[c], coupes[c + 1]).trimEnd().length + coupes[c];
      for (let i = coupes[c]; i < fin; i++){
        const avant = prof;
        if (fiables && s[i] === '"') prof += sensGuillemet(s, i) === "(" ? 1 : -1;
        const cl = gras[i] === 2 ? "verset" : gras[i] === 1 ? "appui"
                 : k === 0 && nom && i >= nom.a && i < nom.b ? "nomme"
                 : (prof > 0 || avant > 0) ? "parole" : "";
        if (cl !== classe){ vider(); classe = cl; }
        tampon += s[i];
      }
      vider();
      html += (/^\s*[-–]/.test(s.slice(coupes[c], fin)) ? '<p class="replique">' : "<p>") + out + "</p>";
    }
  });
  /* si les guillemets ne sont pas fiables, tout le texte est au même niveau */
  if (!fiables || html.indexOf('"parole"') < 0) html = '<div class="parole">' + html + "</div>";
  return (h.html = html);
}

function boutonAppris(h){
  const su = !!carnet.su[h.id];
  return '<button class="geste appris" type="button" data-act="su" data-id="' + h.id + '" aria-pressed="' + su + '">' + trait(su ? "coche" : "rond") + "Appris</button>";
}
function boutonFavori(h){
  return '<button class="geste favori" type="button" data-act="fav" data-id="' + h.id + '" aria-pressed="' + !!carnet.fav[h.id] + '" aria-label="Favori">' + trait("coeur") + "</button>";
}
function lacune(h){ return MOTS_PERDUS.indexOf(h.num) >= 0; }
function articleHadith(h){
  const long = texteBrut(h).length > LONG;
  return '<article class="face hadith' + (carnet.su[h.id] ? " su" : "") + (long ? " long" : "") + '" id="h-' + h.id + '" data-id="' + h.id + '" tabindex="-1">' +
    sceau(h) + '<div class="texte">' + htmlHadith(h) + "</div>" +
    (long ? '<button class="bouton suite" type="button" data-act="suite">Lire la suite</button>' : "") +
    (lacune(h) ? '<p class="lacune">Ce texte est déjà incomplet dans le PDF.</p>' : "") +
    '<div class="gestes">' + boutonAppris(h) + boutonFavori(h) +
      '<button class="geste" type="button" data-act="partager" data-id="' + h.id + '" aria-label="Partager ou copier">' + trait("partage") + "</button>" +
      '<span class="page">PDF p.\u00a0' + h.page + "</span></div></article>";
}

/* =====================================================================
   5. Appris, favoris, partage
   ===================================================================== */
function basculer(sorte, id){
  const h = PAR_ID[id];
  if (!h) return;
  const liste = carnet[sorte];
  if (liste[id]) delete liste[id]; else liste[id] = Date.now();
  sauverCarnet();
  const actif = !!liste[id];
  document.querySelectorAll('[data-act="' + sorte + '"][data-id="' + id + '"]').forEach(function(b){
    b.setAttribute("aria-pressed", String(actif));
    if (sorte === "su") b.querySelector("svg").outerHTML = trait(actif ? "coche" : "rond");
  });
  if (sorte === "su"){
    document.querySelectorAll('.hadith[data-id="' + id + '"]').forEach(function(a){ a.classList.toggle("su", actif); });
    majAvancees(h.theme);
    const n = Object.keys(carnet.su).length;
    dire(actif ? "Appris. " + pluriel(n, "hadith") + " sur " + nombre(HADITHS.length) + "." : "Retiré des appris.");
  } else dire(actif ? "Ajouté aux favoris." : "Retiré des favoris.");
  if (vue === "carnet") rendreCarnet();
}

function copier(texte, message){
  const secours = function(){
    const z = document.createElement("textarea");
    z.value = texte; z.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(z); z.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch(e){}
    z.remove(); dire(ok ? message : "La copie n'est pas permise ici.");
  };
  if (navigator.clipboard && navigator.clipboard.writeText)
    navigator.clipboard.writeText(texte).then(function(){ dire(message); }, secours);
  else secours();
}
function partager(h){
  const texte = (h.chap.titre ? h.chap.titre + "\n\n" : "") + texteBrut(h) +
    "\n\nSahîh Mouslim (abrégé français), " + maj(h.theme.titre) + (h.num ? ", n° " + h.num : "");
  if (navigator.share && !APERCU) navigator.share({ text: texte }).catch(function(e){ if (e.name !== "AbortError") copier(texte, "Hadith copié."); });
  else copier(texte, "Hadith copié.");
}

/* =====================================================================
   6. Accueil
   ===================================================================== */
let decalageJour = 0;
const vivierJour = HADITHS.filter(function(h){
  const n = texteBrut(h).length;
  return THEMES_DU_JOUR.indexOf(h.theme.n) >= 0 && n >= JOUR_MIN && n <= JOUR_MAX && !lacune(h);
});
function hadithDuJour(){
  if (!vivierJour.length) return HADITHS[0];
  const d = new Date();
  const jour = Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) + decalageJour;
  /* 7919 est premier : le vivier entier défile avant qu'un hadith ne revienne */
  return vivierJour[((jour * 7919) % vivierJour.length + vivierJour.length) % vivierJour.length];
}
function rendreJour(){
  const h = hadithDuJour();
  $("jour").innerHTML =
    '<article class="face hadith' + (carnet.su[h.id] ? " su" : "") + '" data-id="' + h.id + '">' +
      '<div class="entete">' + picto(h.theme.n) + '<div><span class="cap">' + (decalageJour ? "Un autre hadith" : "Hadith du jour") + '</span>' +
        '<span class="ou">' + echapper(insecables(h.chap.titre || maj(h.theme.titre))) + "</span></div></div>" +
      '<div class="texte">' + htmlHadith(h) + "</div>" +
      '<div class="gestes">' + boutonAppris(h) + boutonFavori(h) +
        '<button class="geste" type="button" data-act="autre" aria-label="Un autre hadith">' + trait("melange") + "</button>" +
        '<a class="page" style="text-decoration:none;color:var(--or-clair);font-size:16px" href="#hadith-' + h.id + '">Voir dans le thème</a></div></article>';
}
function rendreCompte(){
  const n = Object.keys(carnet.su).length;
  $("compte").innerHTML = "<b>" + nombre(n) + "</b><span>" + (n > 1 ? "hadiths appris" : "hadith appris") + " sur " + nombre(HADITHS.length) +
    '<span class="jauge"><i style="width:' + (100 * n / HADITHS.length).toFixed(2) + '%"></i></span></span>';
  const lu = reglages.lecture && PAR_ID[reglages.lecture];
  $("reprendre").innerHTML =
    (lu ? '<a class="ligne relief reprendre" href="#hadith-' + lu.id + '">' + picto(lu.theme.n) + '<span class="nom"><b>Reprendre la lecture</b><small>' +
            echapper(maj(lu.theme.titre)) + (lu.num ? ", hadith " + lu.num : "") + "</small></span>" + trait("chevron", "chev") + "</a>" : "") +
    '<button class="ligne reprendre" type="button" data-act="courts">' + picto(38) + '<span class="nom"><b>Commencer par les plus courts</b><small>En cartes, du plus court au plus long</small></span>' + trait("chevron", "chev") + "</button>";
}
function sousTitreTheme(t){
  const nc = t.chapitres.filter(function(c){ return c.titre; }).length, n = nbSus(t.hadiths);
  return (nc ? pluriel(nc, "chapitre") + ", " : "") + pluriel(t.hadiths.length, "hadith") + (n ? ' <em>' + pluriel(n, "appris", "appris") + "</em>" : "");
}
function rendreThemes(){
  const annexe = function(cle){
    const x = TEXTES[cle];
    return x ? '<a class="ligne" href="#' + cle + '">' + etoile("") + '<span class="nom"><b>' + echapper(x.titre) + "</b><small>" +
      (cle === "annexe" ? "Annexe du PDF" : "Présentation du recueil") + "</small></span>" + trait("chevron", "chev") + "</a>" : "";
  };
  $("liste-themes").innerHTML = annexe("avant-propos") + THEMES.map(function(t){
    return '<a class="ligne" href="#theme-' + t.n + '" data-theme-n="' + t.n + '">' + etoile(t.n) +
      '<span class="nom"><b>' + echapper(t.titre) + "</b><small>" + sousTitreTheme(t) + "</small></span>" + picto(t.n) +
      '<i class="avance" style="width:' + (100 * nbSus(t.hadiths) / t.hadiths.length) + '%"></i></a>';
  }).join("") + annexe("annexe");
}
/* met à jour les compteurs déjà affichés, sans tout redessiner */
function majAvancees(t){
  const l = document.querySelector('[data-theme-n="' + t.n + '"]');
  if (l){
    l.querySelector("small").innerHTML = sousTitreTheme(t);
    l.querySelector(".avance").style.width = (100 * nbSus(t.hadiths) / t.hadiths.length) + "%";
  }
  rendreCompte();
  if (themeCourant === t && $("stats-theme")){ $("stats-theme").innerHTML = statsTheme(t); $("plan-fixe").innerHTML = htmlPlan(t); marquerPlan(); }
}

/* =====================================================================
   7. La page d'un thème
   ===================================================================== */
let themeCourant = null, chapitreCourant = -1;

function statsTheme(t){
  const n = nbSus(t.hadiths);
  return sousTitreTheme(t).replace(/ <em>.*$/, "") +
    '<span class="jauge" style="width:min(260px,70%);margin:12px auto 0"><i style="width:' + (100 * n / t.hadiths.length) + '%"></i></span>' +
    '<span style="display:block;margin-top:7px;font-size:15.500px">' + (n ? pluriel(n, "hadith appris", "hadiths appris") : "Aucun hadith appris pour l'instant") + "</span>";
}
function htmlPlan(t){
  return t.chapitres.map(function(c, k){
    const fini = nbSus(c.hadiths) === c.hadiths.length;
    return '<button type="button" data-act="chapitre" data-k="' + k + '"><span>' + echapper(insecables(c.titre || "Début du thème")) + '</span><small' +
      (fini ? ' class="fini" aria-label="appris">✓' : ">" + c.hadiths.length) + "</small></button>";
  }).join("");
}
function rendreTheme(t){
  themeCourant = t; chapitreCourant = -1;
  const plan = t.chapitres.length > 1;
  $("repere-theme").textContent = t.titre;
  $("btn-plan").hidden = !plan;
  document.querySelector(".plan-fixe").style.visibility = plan ? "" : "hidden";
  $("theme-tete").innerHTML = picto(t.n) + "<h1>" + echapper(t.titre) + "</h1>" + FILET +
    '<p class="stats" id="stats-theme">' + statsTheme(t) + "</p>" +
    '<div class="actions"><button class="bouton" type="button" data-act="cartes-theme">' + trait("cartes") + "Apprendre en cartes</button>" +
    (plan ? '<button class="bouton btn-plan" type="button" data-act="plan">' + trait("liste") + "Chapitres</button>" : "") + "</div>";
  $("corps-theme").innerHTML = t.chapitres.map(function(c, k){
    return '<section class="chapitre" data-k="' + k + '">' +
      (c.titre ? '<h2 id="c-' + k + '"' + (c.titre.length > 95 ? ' class="long-titre"' : "") + '>' + echapper(insecables(c.titre)) + '</h2><span class="trait"></span>' : "") +
      c.hadiths.map(articleHadith).join("") + "</section>";
  }).join("") + voisins(t);
  $("plan-fixe").innerHTML = htmlPlan(t);
}
function voisins(t){
  const i = THEMES.indexOf(t), a = THEMES[i - 1], b = THEMES[i + 1];
  return '<nav class="pied-theme" aria-label="Thèmes voisins">' +
    (a ? '<a class="ligne" href="#theme-' + a.n + '">' + trait("chevronG", "chev") + '<span class="nom"><small>Thème précédent</small><b>' + echapper(a.titre) + "</b></span></a>" : "") +
    (b ? '<a class="ligne vers" href="#theme-' + b.n + '"><span class="nom"><small>Thème suivant</small><b>' + echapper(b.titre) + "</b></span>" + trait("chevron", "chev") + "</a>" : "") + "</nav>";
}
function marquerPlan(){
  document.querySelectorAll(".plan button").forEach(function(b){
    const ici = +b.dataset.k === chapitreCourant;
    if (ici) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
  });
  const p = $("plan-fixe").querySelector('[aria-current="true"]'), cadre = p && p.closest(".plan-fixe");
  if (p && cadre.clientHeight) cadre.scrollTop = p.offsetTop - cadre.offsetTop - cadre.clientHeight / 2 + 30;
}
function versElement(el, doux){
  if (!el) return;
  const y = el.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(el).scrollMarginTop) || 84);
  window.scrollTo({ top: Math.max(0, y), behavior: doux && !reduit ? "smooth" : "auto" });
}
function versHadith(id){
  const a = $("h-" + id);
  if (!a) return;
  a.classList.remove("long");
  versElement(a, false);
  /* les polices peuvent encore déplacer le texte : on recale une fois */
  requestAnimationFrame(function(){ versElement(a, false); });
  a.classList.remove("vise"); void a.offsetWidth; a.classList.add("vise");
}

/* repères pendant la lecture */
let attente = false, dernierY = 0, minuterieLecture = 0;
function surDefilement(){
  attente = false;
  const y = window.scrollY, delta = y - dernierY;
  const nav = $("onglets");
  if (vue === "lecture" || vue === "texte"){
    if (delta > 6 && y > 240) nav.classList.add("cache");
    else if (delta < -6 || y < 120) nav.classList.remove("cache");
  }
  dernierY = y;
  if (vue !== "lecture" || !themeCourant) return;

  let k = -1;
  document.querySelectorAll("#corps-theme .chapitre").forEach(function(s){ if (s.getBoundingClientRect().top < 130) k = +s.dataset.k; });
  if (k !== chapitreCourant){
    chapitreCourant = k;
    const c = themeCourant.chapitres[k];
    $("repere-chapitre").textContent = c && c.titre ? c.titre : pluriel(themeCourant.hadiths.length, "hadith");
    marquerPlan();
  }
  const corps = $("corps-theme").getBoundingClientRect();
  const r = Math.min(1, Math.max(0, (window.innerHeight * .5 - corps.top) / Math.max(1, corps.height)));
  $("fil").style.width = (r * 100) + "%";

  clearTimeout(minuterieLecture);
  if (y > 200) minuterieLecture = setTimeout(function(){
    if (vue !== "lecture") return;
    let vu = null;
    document.querySelectorAll("#corps-theme .hadith").forEach(function(a){ if (a.getBoundingClientRect().top < window.innerHeight * .45) vu = a.dataset.id; });
    if (vu && vu !== reglages.lecture){ reglages.lecture = vu; sauverReglages(); }
  }, 350);
}
window.addEventListener("scroll", function(){ if (!attente){ attente = true; requestAnimationFrame(surDefilement); } }, { passive: true });

/* =====================================================================
   8. Avant-propos et annexe
   ===================================================================== */
function htmlTexte(lignes){
  let out = "", puces = [];
  const riche = function(t){
    return echapper(insecables(t)).replace(/&lt;(\/?)u&gt;/g, "<$1u>").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/_([^_]+)_/g, "<em>$1</em>");
  };
  const vider = function(){ if (puces.length){ out += "<ul>" + puces.join("") + "</ul>"; puces = []; } };
  lignes.forEach(function(l){
    if (!l) return;
    if (/^- /.test(l)){ puces.push("<li>" + riche(l.slice(2)) + "</li>"); return; }
    vider();
    out += /^### /.test(l) ? "<h2>" + riche(l.slice(4)) + "</h2>" : "<p>" + riche(l) + "</p>";
  });
  vider();
  return out;
}

/* =====================================================================
   9. Les cartes
   ===================================================================== */
const jeu = { liste: [], i: 0, dos: false, glisse: 0 };
const FILTRES = { tous: "Tous", non: "À apprendre", su: "Appris", fav: "Favoris" };
const ORDRES = { livre: "Ordre du livre", court: "Courts d'abord", hasard: "Au hasard" };

function hasard(graine){ let x = graine >>> 0 || 1; return function(){ x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
function composer(c){
  let l = c.theme === "*" ? HADITHS.slice() : (THEMES.find(function(t){ return String(t.n) === c.theme; }) || THEMES[0]).hadiths.slice();
  if (c.filtre === "non") l = l.filter(function(h){ return !carnet.su[h.id]; });
  else if (c.filtre === "su" || c.filtre === "fav") l = l.filter(function(h){ return carnet[c.filtre][h.id]; });
  if (c.ordre === "court") l.sort(function(a, b){ return texteBrut(a).length - texteBrut(b).length || a.rang - b.rang; });
  else if (c.ordre === "hasard"){
    const al = hasard(c.graine * 2654435761);
    for (let i = l.length - 1; i > 0; i--){ const j = Math.floor(al() * (i + 1)); const x = l[i]; l[i] = l[j]; l[j] = x; }
  }
  return l;
}
function preparerJeu(garder){
  const c = reglages.cartes;
  jeu.liste = composer(c);
  let k = 0;
  if (garder && c.id && jeu.liste.length){
    /* si la carte où l'on était est sortie du jeu (apprise entre-temps), on reprend à la suivante */
    const place = new Map(jeu.liste.map(function(h, i){ return [h.id, i]; }));
    const toutes = composer(Object.assign({}, c, { filtre: "tous" }));
    let i = toutes.findIndex(function(h){ return h.id === c.id; });
    while (i >= 0 && i < toutes.length && !place.has(toutes[i].id)) i++;
    if (i >= 0 && i < toutes.length) k = place.get(toutes[i].id);
  }
  jeu.i = k; jeu.dos = false; jeu.glisse = 0;
  rendreCarte();
}
function rendreCarte(){
  const c = reglages.cartes, t = THEMES.find(function(x){ return String(x.n) === c.theme; });
  $("btn-jeu").innerHTML = picto(t ? t.n : 44) + "<span><b>" + echapper(t ? t.titre : "Tous les thèmes") + "</b><small>" +
    (c.filtre === "tous" ? "Tous les hadiths" : FILTRES[c.filtre]) + ", " + ORDRES[c.ordre].toLowerCase() + "</small></span><u>Changer</u>";
  const vide = !jeu.liste.length;
  $("zone-carte").hidden = vide; $("jeu-vide").hidden = !vide;
  if (vide){
    const msg = { non: "Tous les hadiths de cette sélection sont appris.", su: "Aucun hadith appris dans cette sélection. Touche « Appris » sous un hadith pour le retrouver ici.",
                  fav: "Aucun favori dans cette sélection. Touche le cœur sous un hadith pour le retrouver ici." };
    $("jeu-vide").innerHTML = picto(47) + "<p>" + insecables(msg[c.filtre] || "Aucun hadith ici.") + '</p><button class="bouton" type="button" data-act="regler-jeu">Changer la sélection</button>';
    return;
  }
  const h = jeu.liste[jeu.i], freres = h.chap.hadiths, titre = h.chap.titre || maj(h.theme.titre), nom = transmetteur(h);
  $("r-gauche").textContent = $("v-gauche").textContent = h.theme.titre;
  $("r-droite").textContent = freres.length > 1 ? (freres.indexOf(h) + 1) + " sur " + freres.length : "";
  $("v-droite").textContent = "PDF p.\u00a0" + h.page;
  $("r-question").textContent = insecables(titre);
  $("r-question").classList.toggle("long-titre", titre.length > 95);
  $("r-qui").textContent = nom ? nom.texte : "";
  $("v-corps").innerHTML = htmlHadith(h);
  $("v-lacune").hidden = !lacune(h);
  $("r-sceau").innerHTML = $("v-sceau").innerHTML = sceau(h);
  $("c-appris").outerHTML = boutonAppris(h).replace('class="geste appris"', 'class="geste appris" id="c-appris"');
  $("c-favori").outerHTML = boutonFavori(h).replace('class="geste favori"', 'class="geste favori" id="c-favori"');
  $("prec").disabled = jeu.i === 0; $("suiv").disabled = jeu.i === jeu.liste.length - 1;
  const cur = $("curseur");
  cur.max = jeu.liste.length - 1; cur.value = jeu.i; cur.disabled = jeu.liste.length < 2;
  cur.style.setProperty("--p", (jeu.liste.length > 1 ? 100 * jeu.i / (jeu.liste.length - 1) : 100) + "%");
  $("position").textContent = nombre(jeu.i + 1) + " sur " + nombre(jeu.liste.length);
  document.querySelectorAll("#carte .corps").forEach(function(b){ b.scrollTop = 0; });
  if (c.id !== h.id){ c.id = h.id; sauverReglages(); }
  tourner(); ajusterCarte();
}
function tourner(){
  $("carte").style.transform = "rotateY(" + ((jeu.dos ? 180 : 0) + jeu.glisse) + "deg)";
  $("recto").setAttribute("aria-hidden", String(jeu.dos)); $("verso").setAttribute("aria-hidden", String(!jeu.dos));
  /* la face cachée ne doit pas capter le doigt */
  $("recto").style.pointerEvents = jeu.dos ? "none" : ""; $("verso").style.pointerEvents = jeu.dos ? "" : "none";
}
function ajusterCarte(){
  document.querySelectorAll("#carte .corps").forEach(function(b){ b.classList.toggle("defile", b.scrollHeight > b.clientHeight + 3); });
}
function retourner(){ if (!jeu.liste.length) return; $("carte").classList.add("anime"); jeu.dos = !jeu.dos; jeu.glisse = 0; tourner(); }
function changerCarte(d){
  const n = Math.min(Math.max(jeu.i + d, 0), jeu.liste.length - 1);
  if (n !== jeu.i) poserCarte(n);
}
function poserCarte(n){
  /* on repasse côté question sans animation, pour ne pas dévoiler le hadith suivant */
  $("carte").classList.remove("anime");
  jeu.i = n; jeu.dos = false; jeu.glisse = 0; rendreCarte();
  const s = $("scene"); s.classList.remove("arrive"); void s.offsetWidth; s.classList.add("arrive");
}
$("prec").onclick = function(){ changerCarte(-1); };
$("suiv").onclick = function(){ changerCarte(1); };
$("curseur").addEventListener("input", function(){ const n = +this.value; if (n !== jeu.i) poserCarte(n); });

/* mêmes gestes que Le Rendez-vous : à l'horizontale (ou une touche) on retourne,
   à la verticale on change de carte ; un texte long défile d'abord dans la carte */
(function(){
  const scene = $("scene"), carte = $("carte");
  let g = null;
  const boite = function(){ return $(jeu.dos ? "verso" : "recto").querySelector(".corps"); };
  scene.addEventListener("pointerdown", function(e){
    if (e.button) return;
    const b = boite();
    g = { x: e.clientX, y: e.clientY, axe: null, defile: b.classList.contains("defile"),
          haut: b.scrollTop <= 2, bas: b.scrollTop + b.clientHeight >= b.scrollHeight - 3, tactile: e.pointerType !== "mouse" };
  });
  scene.addEventListener("pointermove", function(e){
    if (!g) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.axe && Math.hypot(dx, dy) > 10){
      g.axe = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (g.axe === "x"){ carte.classList.remove("anime"); try { scene.setPointerCapture(e.pointerId); } catch(err){} }
    }
    if (g.axe === "x"){ jeu.glisse = Math.max(-175, Math.min(175, dx * .55)); tourner(); }
  });
  scene.addEventListener("pointerup", function(e){
    if (!g) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y, axe = g.axe, d = g.defile;
    g = null; jeu.glisse = 0; carte.classList.add("anime");
    if (axe === "x"){ if (Math.abs(dx) > 55) jeu.dos = !jeu.dos; tourner(); }
    else if (axe === "y"){ if (!d && Math.abs(dy) > 60) changerCarte(dy < 0 ? 1 : -1); }
    else retourner();
  });
  /* le navigateur a pris la main pour faire défiler le texte long */
  scene.addEventListener("pointercancel", function(){ if (g){ jeu.glisse = 0; carte.classList.add("anime"); tourner(); g = null; } });
  let t0 = null;
  scene.addEventListener("touchstart", function(e){
    const b = boite();
    t0 = b.classList.contains("defile") ? { x: e.touches[0].clientX, y: e.touches[0].clientY, haut: b.scrollTop <= 2, bas: b.scrollTop + b.clientHeight >= b.scrollHeight - 3 } : null;
  }, { passive: true });
  scene.addEventListener("touchend", function(e){
    if (!t0) return;
    const dy = e.changedTouches[0].clientY - t0.y, dx = e.changedTouches[0].clientX - t0.x, a = t0; t0 = null;
    if (Math.abs(dy) < 80 || Math.abs(dy) < Math.abs(dx) * 1.6) return;
    if (dy < 0 && a.bas) changerCarte(1); else if (dy > 0 && a.haut) changerCarte(-1);
  }, { passive: true });
})();

function feuilleJeu(){
  const c = Object.assign({}, reglages.cartes);
  const seg = function(nom, choix){
    return '<div class="segments" role="group">' + Object.keys(choix).map(function(k){
      return '<button type="button" data-seg="' + nom + '" data-v="' + k + '" aria-pressed="' + (c[nom] === k) + '">' + choix[k] + "</button>"; }).join("") + "</div>";
  };
  ouvrirFeuille("Choisir les cartes",
    '<div class="champ"><label for="jeu-theme">Thème</label><select id="jeu-theme"><option value="*">Tous les thèmes</option>' +
      THEMES.map(function(t){ return '<option value="' + t.n + '"' + (String(t.n) === c.theme ? " selected" : "") + ">" + t.n + ". " + echapper(maj(t.titre)) + "</option>"; }).join("") + "</select></div>" +
    '<div class="champ"><span>Hadiths</span>' + seg("filtre", FILTRES) + "</div>" +
    '<div class="champ"><span>Ordre</span>' + seg("ordre", { livre: "Du livre", court: "Courts d'abord", hasard: "Au hasard" }) + "</div>" +
    '<button class="bouton plein" type="button" id="jeu-ok" style="width:100%"></button>',
    function(f){
      const compte = function(){
        const n = composer(c).length;
        $("jeu-ok").textContent = n ? "Voir " + pluriel(n, "carte") : "Aucune carte";
        $("jeu-ok").disabled = !n;
      };
      compte();
      $("jeu-theme").onchange = function(){ c.theme = this.value; compte(); };
      f.querySelectorAll("[data-seg]").forEach(function(b){
        b.onclick = function(){
          c[b.dataset.seg] = b.dataset.v;
          f.querySelectorAll('[data-seg="' + b.dataset.seg + '"]').forEach(function(x){ x.setAttribute("aria-pressed", String(x === b)); });
          compte();
        };
      });
      $("jeu-ok").onclick = function(){ c.graine = (Date.now() % 1e6) + 1; c.id = null; reglages.cartes = c; sauverReglages(); fermerFeuille(); preparerJeu(false); };
    });
}
$("btn-jeu").onclick = feuilleJeu;
function ouvrirCartes(modif){
  Object.assign(reglages.cartes, modif, { id: null }); sauverReglages();
  if (vue === "cartes") preparerJeu(false); else { aRecomposer = true; location.hash = "cartes"; }
}
let aRecomposer = false;

/* =====================================================================
   10. Recherche — sans accents, tolérante sur l'écriture des noms arabes
   ===================================================================== */
function normaliser(t){
  return " " + t.toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/\b(l|d|qu|s|n|j|m|t|c|lorsqu|puisqu|jusqu|quelqu|aujourd)['’](?=[a-z'‘])/g, "$1 ")
    .replace(/['’‘`]/g, "").replace(/[^a-z0-9]+/g, " ").replace(/ou/g, "u").replace(/([a-z])\1+/g, "$1").trim() + " ";
}
const VOISINS_ECRITURE = [["omar", "umar"], ["othman", "uthman"], ["abdulah", "abdalah"], ["muhamad", "mohamed", "mahomet"], ["aicha", "aisha"],
  ["coran", "quran", "koran"], ["zaka", "zakat"], ["sala", "salat"], ["haj", "hadj"], ["ramadan", "ramadhan"], ["um", "om"], ["mina", "muna"], ["usama", "osama"]];
function jetons(q){
  return normaliser(q).trim().split(" ").filter(function(m){ return m.length > 1 || /\d/.test(m); }).map(function(m){
    const g = VOISINS_ECRITURE.find(function(v){ return v.indexOf(m) >= 0; });
    return g || [m];
  });
}
const contient = function(foin, jeton){ return jeton.some(function(m){ return foin.indexOf(" " + m) >= 0; }); };
let indexe = false;
function indexer(){
  if (indexe) return; indexe = true;
  HADITHS.forEach(function(h){ h.nTitre = normaliser(h.chap.titre + " " + h.theme.titre); h.nTexte = normaliser(texteBrut(h)); });
}
const MOT = /[\p{L}\p{N}]+(?:['’‘`][\p{L}\p{N}]+)*/gu;
function surligner(t, js){
  let out = "", dernier = 0, m; MOT.lastIndex = 0;
  while ((m = MOT.exec(t)) !== null){
    const n = normaliser(m[0]);
    if (!js.some(function(j){ return contient(n, j); })) continue;
    out += echapper(insecables(t.slice(dernier, m.index))) + "<mark>" + echapper(m[0]) + "</mark>"; dernier = m.index + m[0].length;
  }
  return out + echapper(insecables(t.slice(dernier)));
}
function extrait(h, js){
  const t = texteBrut(h).replace(/\n/g, " ");
  /* le passage montré est celui qui réunit le plus de mots cherchés */
  const vus = []; let m; MOT.lastIndex = 0;
  while ((m = MOT.exec(t)) !== null){ const n = normaliser(m[0]), k = js.findIndex(function(j){ return contient(n, j); }); if (k >= 0) vus.push({ i: m.index, k: k }); }
  let pos = 0, mieux = 0;
  vus.forEach(function(v, a){
    const sorte = {}; let n = 0;
    for (let b = a; b < vus.length && vus[b].i < v.i + 170; b++) if (!sorte[vus[b].k]){ sorte[vus[b].k] = 1; n++; }
    if (n > mieux){ mieux = n; pos = v.i; }
  });
  let a = Math.max(0, pos - 70);
  if (a > 0){ const e = t.indexOf(" ", a); a = e > 0 && e < pos ? e + 1 : a; }
  let b = Math.min(t.length, a + 260);
  if (b < t.length){ const e = t.lastIndexOf(" ", b); b = e > a ? e : b; }
  return (a > 0 ? "… " : "") + surligner(t.slice(a, b), js) + (b < t.length ? " …" : "");
}
let trouves = [], montres = 0, jsCourants = [];
function chercher(q){
  q = q.trim();
  $("effacer").hidden = !q;
  if (!q){
    $("bilan-recherche").textContent = "";
    $("resultats").innerHTML = '<div class="vide">' + picto(47) + "<p>Cherche dans les " + nombre(HADITHS.length) + " hadiths et les titres de chapitres.</p>" +
      '<div class="essais">' + ["patience", "intention", "Abou Hourayra", "voisin", "Paradis", "sincère"].map(function(m){ return '<button type="button" data-act="essai">' + m + "</button>"; }).join("") + "</div></div>";
    return;
  }
  indexer();
  const js = jsCourants = jetons(q), phrase = normaliser(q);
  trouves = [];
  if (js.length) HADITHS.forEach(function(h){
    const num = /^\d+$/.test(q) && h.num === +q;
    if (!num && !js.every(function(j){ return contient(h.nTexte, j) || contient(h.nTitre, j); })) return;
    trouves.push({ h: h, note: (num ? 100 : 0) + (js.every(function(j){ return contient(h.nTitre, j); }) ? 4 : 0) + (js.length > 1 && h.nTexte.indexOf(phrase.trimEnd()) >= 0 ? 2 : 0) });
  });
  trouves.sort(function(a, b){ return b.note - a.note || a.h.rang - b.h.rang; });
  $("bilan-recherche").textContent = trouves.length ? pluriel(trouves.length, "hadith trouvé", "hadiths trouvés") : "Aucun hadith ne contient « " + q + " ». Essaie un seul mot, ou une autre écriture du nom.";
  $("resultats").innerHTML = ""; montres = 0; montrerPlus();
}
function montrerPlus(){
  const b = $("plus"); if (b) b.remove();
  const lot = trouves.slice(montres, montres + 40); montres += lot.length;
  $("resultats").insertAdjacentHTML("beforeend", lot.map(function(r){ return ligneHadith(r.h, extrait(r.h, jsCourants), surligner(r.h.chap.titre || maj(r.h.theme.titre), jsCourants)); }).join("") +
    (montres < trouves.length ? '<div class="bas"><button class="bouton" id="plus" type="button" data-act="plus">Afficher la suite</button></div>' : ""));
}
function ligneHadith(h, corps, titre, sansTheme){
  return '<a class="ligne resultat" href="#hadith-' + h.id + '">' + sceau(h) + '<span class="nom"><b>' + titre + "</b><span>" + corps + "</span>" +
    (sansTheme ? "" : "<small>" + echapper(maj(h.theme.titre)) + "</small>") + "</span></a>";
}
let minuterieQ = 0;
$("champ").addEventListener("input", function(){ const v = this.value; clearTimeout(minuterieQ); minuterieQ = setTimeout(function(){ chercher(v); }, 140); });
$("champ").addEventListener("keydown", function(e){ if (e.key === "Enter") this.blur(); });
$("effacer").onclick = function(){ $("champ").value = ""; chercher(""); $("champ").focus(); };

/* =====================================================================
   11. Mes hadiths
   ===================================================================== */
let ongletCarnet = "su";
function rendreCarnet(){
  const n = Object.keys(carnet.su).length, an = new Date().getFullYear();
  const cetteAnnee = Object.keys(carnet.su).filter(function(id){ return new Date(carnet.su[id]).getFullYear() === an; }).length;
  $("total").innerHTML = "<b>" + nombre(n) + "</b><span>" + (n > 1 ? "hadiths appris" : "hadith appris") + " sur " + nombre(HADITHS.length) +
    (n ? '<br><small class="discret">dont ' + nombre(cetteAnnee) + " en " + an + "</small>" : "") + '<span class="jauge"><i style="width:' + (100 * n / HADITHS.length).toFixed(2) + '%"></i></span></span>';
  $("seg-su").textContent = "Appris (" + nombre(n) + ")";
  $("seg-fav").textContent = "Favoris (" + nombre(Object.keys(carnet.fav).length) + ")";
  $("seg-su").setAttribute("aria-pressed", String(ongletCarnet === "su"));
  $("seg-fav").setAttribute("aria-pressed", String(ongletCarnet === "fav"));
  const l = HADITHS.filter(function(h){ return carnet[ongletCarnet][h.id]; });
  if (!l.length){
    $("liste-carnet").innerHTML = '<div class="vide">' + picto(ongletCarnet === "su" ? 38 : 45) + "<p>" + insecables(ongletCarnet === "su"
      ? "Quand tu connais un hadith, touche « Appris » dessous. Il apparaîtra ici, et tu pourras le réviser en cartes."
      : "Touche le cœur sous un hadith pour le garder ici.") + '</p><a class="bouton" style="text-decoration:none" href="#themes">Choisir un thème</a></div>';
    return;
  }
  let html = '<div class="bas" style="margin-top:16px"><button class="bouton plein" type="button" data-act="reviser">' + trait("cartes") + (ongletCarnet === "su" ? "Réviser en cartes" : "Voir en cartes") + "</button></div>", t = null;
  l.forEach(function(h){
    if (h.theme !== t){ t = h.theme; html += '<h2 class="groupe">' + echapper(t.titre) + "</h2>"; }
    const b = texteBrut(h).replace(/\n/g, " ");
    html += ligneHadith(h, echapper(insecables(b.length > 170 ? b.slice(0, b.lastIndexOf(" ", 170)) + " …" : b)), echapper(insecables(h.chap.titre || maj(h.theme.titre))), true);
  });
  $("liste-carnet").innerHTML = html;
}
$("seg-su").onclick = function(){ ongletCarnet = "su"; rendreCarnet(); };
$("seg-fav").onclick = function(){ ongletCarnet = "fav"; rendreCarnet(); };

/* sauvegarde : un petit fichier, ou un texte à copier */
function donnees(){ return JSON.stringify({ appli: "sahih-mouslim", version: 1, date: new Date().toISOString(), carnet: carnet }); }
function restaurer(texte){
  let d = null; try { d = JSON.parse(texte); } catch(e){}
  if (!d || !d.carnet || typeof d.carnet !== "object"){ dire("Ce n'est pas une sauvegarde de cette application."); return false; }
  let n = 0;
  ["su", "fav"].forEach(function(s){
    const venu = d.carnet[s] || {};
    Object.keys(venu).forEach(function(id){ if (PAR_ID[id] && !carnet[s][id]){ carnet[s][id] = +venu[id] || Date.now(); n++; } });
  });
  sauverCarnet(); rendreThemes(); rendreCompte(); rendreCarnet();
  dire(n ? pluriel(n, "élément retrouvé", "éléments retrouvés") + "." : "Tout était déjà là.");
  return true;
}
function feuilleSauvegarde(){
  ouvrirFeuille("Sauvegarde",
    "<p>Tes hadiths appris et tes favoris sont gardés uniquement sur cet appareil. Une sauvegarde permet de les retrouver sur un autre téléphone, ou si tu effaces les données du navigateur.</p>" +
    '<div class="actions">' + (APERCU ? "" : '<button class="bouton plein" type="button" id="s-fichier">Enregistrer un fichier</button>') +
      '<button class="bouton' + (APERCU ? " plein" : "") + '" type="button" id="s-copier">Copier la sauvegarde</button></div>' +
    "<h3>Restaurer</h3><p>Les hadiths de la sauvegarde s'ajoutent à ceux déjà présents, rien n'est effacé.</p>" +
    '<div class="actions"><button class="bouton" type="button" id="s-choisir">Choisir un fichier</button><input type="file" id="s-entree" accept=".json,application/json,text/plain" hidden></div>' +
    '<div class="champ"><label for="s-texte">Ou colle ici une sauvegarde copiée</label><textarea id="s-texte" spellcheck="false"></textarea></div>' +
    '<button class="bouton" type="button" id="s-restaurer" style="width:100%">Restaurer ce texte</button>',
    function(){
      $("s-copier").onclick = function(){ copier(donnees(), "Sauvegarde copiée."); };
      if (!APERCU) $("s-fichier").onclick = function(){
        const d = new Date(), nom = "sahih-mouslim-" + d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") + ".json";
        const blob = new Blob([donnees()], { type: "application/json" });
        const telecharger = function(){ const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nom; a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); }, 4000); };
        let f = null; try { f = new File([blob], nom, { type: "application/json" }); } catch(e){}
        if (f && navigator.canShare && navigator.canShare({ files: [f] }) && /iP(hone|ad)|Android/.test(navigator.userAgent))
          navigator.share({ files: [f] }).catch(function(e){ if (e.name !== "AbortError") telecharger(); });
        else telecharger();
      };
      $("s-choisir").onclick = function(){ $("s-entree").click(); };
      $("s-entree").onchange = function(){ const f = this.files[0]; if (f) f.text().then(function(t){ if (restaurer(t)) fermerFeuille(); }); };
      $("s-restaurer").onclick = function(){ if (restaurer($("s-texte").value)) fermerFeuille(); };
    });
}
$("btn-sauvegarde").onclick = feuilleSauvegarde;
$("compte").onclick = function(){ location.hash = "carnet"; };

/* =====================================================================
   12. Feuilles (plan, choix des cartes, sauvegarde, à propos)
   ===================================================================== */
let retourFocus = null;
function ouvrirFeuille(titre, html, apres){
  fermerFeuille();
  retourFocus = document.activeElement;
  const v = document.createElement("div");
  v.id = "voile";
  v.innerHTML = '<section class="feuille" role="dialog" aria-modal="true" aria-labelledby="f-titre"><header><h2 id="f-titre" tabindex="-1">' + echapper(titre) + '</h2>' +
    '<button class="rond" type="button" data-act="fermer" aria-label="Fermer">' + trait("croix") + '</button></header><div class="contenu">' + html + "</div></section>";
  v.addEventListener("click", function(e){ if (e.target === v) fermerFeuille(); });
  document.body.appendChild(v);
  document.documentElement.style.overflow = "hidden";
  $("f-titre").focus({ preventScroll: true });
  if (apres) apres(v);
}
function fermerFeuille(){
  const v = $("voile"); if (!v) return;
  v.remove(); document.documentElement.style.overflow = "";
  if (retourFocus && retourFocus.isConnected) retourFocus.focus({ preventScroll: true });
}
function feuillePlan(){
  ouvrirFeuille(themeCourant.titre, '<div class="plan">' + htmlPlan(themeCourant) + "</div>", function(f){
    marquerPlan();
    const b = f.querySelector('[aria-current="true"]'); if (b) b.scrollIntoView({ block: "center" });
  });
}
$("btn-plan").onclick = feuillePlan;
function feuilleAPropos(){
  const nc = THEMES.reduce(function(n, t){ return n + t.chapitres.filter(function(c){ return c.titre; }).length; }, 0);
  const jours = THEMES.filter(function(t){ return THEMES_DU_JOUR.indexOf(t.n) >= 0; }).map(function(t){ return maj(t.titre); }).join(", ");
  ouvrirFeuille("À propos", insecables(
    "<p>Cette application reprend le PDF « Sahîh Mouslim » (354 pages) publié par bibliotheque-islamique-coran-sunna.over-blog.com : " + THEMES.length + " thèmes, " + nc + " chapitres et " + nombre(HADITHS.length) + " hadiths, dans l'ordre de sa table des matières. Le texte est celui du PDF, mot pour mot. Seule la mise en forme a été ajoutée.</p>" +
    "<h3>Un abrégé</h3><p>Le PDF se présente lui-même comme un résumé du recueil, qui compte 3\u00a0033 hadiths sans répétition selon son avant-propos.</p>" +
    "<h3>Les numéros</h3><p>Ce sont ceux du PDF. Ils diffèrent de ceux de sunnah.com : le dernier hadith porte ici le numéro 5362, et là-bas le numéro 3033.</p>" +
    "<h3>Ce qui a été rétabli</h3><p>Quatre lettres « œ » illisibles dans le PDF (hadiths 609, 659, 812 et 1055), et un titre de chapitre présent dans la table des matières mais oublié dans le corps du texte (avant le hadith 4801). Deux hadiths n'ont pas de numéro dans le PDF, pages 60 et 91.</p>" +
    (MOTS_PERDUS.length ? "<h3>Des noms manquent dans le PDF</h3><p>Dans ces " + MOTS_PERDUS.length + " hadiths au moins, le PDF a perdu un mot, presque toujours un nom (par exemple « D'après (que Dieu l'agrée), le Prophète… »). Le texte est laissé tel quel, rien n'a été deviné. Une mention le rappelle sous chacun.</p><div class=\"numeros\">" +
      MOTS_PERDUS.map(function(n){ return '<a href="#hadith-' + n + '">' + n + "</a>"; }).join("") + "</div>" : "") +
    "<h3>Le hadith du jour</h3><p>Il est choisi selon la date, parmi les hadiths courts de ces thèmes : " + echapper(jours) + ".</p>" +
    "<h3>Tes données</h3><p>Rien n'est envoyé. Les hadiths appris et les favoris restent sur cet appareil ; tu peux les sauvegarder depuis « Mes hadiths ».</p>"));
}
$("btn-apropos").onclick = feuilleAPropos;

/* =====================================================================
   13. Taille du texte et fond
   ===================================================================== */
function majFond(){
  document.body.dataset.theme = reglages.clair ? "clair" : "nuit";
  const c = reglages.clair ? "#F1E7D0" : "#1B2B40";
  document.querySelector('meta[name="theme-color"]').setAttribute("content", c);
  document.documentElement.style.background = c;
  document.documentElement.style.colorScheme = reglages.clair ? "light" : "dark";
  document.querySelectorAll(".btn-theme").forEach(function(b){ b.innerHTML = trait(reglages.clair ? "lune" : "soleil"); b.setAttribute("aria-label", reglages.clair ? "Passer au fond nuit" : "Passer au fond clair"); });
}
function changerFond(){ reglages.clair = !reglages.clair; sauverReglages(); majFond(); }
function majTaille(){
  document.documentElement.style.setProperty("--echelle", reglages.echelle);
  const o = $("taille"); if (o) o.textContent = Math.round(reglages.echelle * 100) + " %";
  ajusterCarte();
}
function changerTaille(d){
  /* le hadith qu'on lisait reste à sa place quand la taille change */
  let repere = null, y = 0;
  if (vue === "lecture") document.querySelectorAll("#corps-theme .hadith").forEach(function(a){ const r = a.getBoundingClientRect(); if (r.top < 200 && r.bottom > 0){ repere = a; y = r.top; } });
  reglages.echelle = Math.min(1.5, Math.max(.7, Math.round((reglages.echelle + d) * 10) / 10));
  sauverReglages(); majTaille();
  if (repere) window.scrollBy(0, repere.getBoundingClientRect().top - y);
}
function panneauTaille(bouton){
  const la = $("reglage");
  if (la){ const meme = la.parentNode === bouton.parentNode; la.remove(); document.querySelectorAll(".btn-aa").forEach(function(b){ b.setAttribute("aria-expanded", "false"); }); if (meme) return; }
  const p = document.createElement("div"); p.id = "reglage"; p.className = "reglage";
  p.innerHTML = '<button class="rond" type="button" data-act="moins" aria-label="Texte plus petit">−</button><output id="taille"></output><button class="rond" type="button" data-act="plus-grand" aria-label="Texte plus grand">+</button><button class="rond btn-theme" type="button"></button>';
  bouton.parentNode.appendChild(p); bouton.setAttribute("aria-expanded", "true");
  majTaille(); majFond();
}

/* =====================================================================
   14. Navigation
   ===================================================================== */
let vue = null, adresse = null, parLien = false;
const positions = {};
function montrer(nom){
  vue = nom;
  document.querySelectorAll(".vue").forEach(function(s){ s.hidden = s.id !== "v-" + nom; });
  const onglet = nom === "lecture" || nom === "texte" ? "themes" : nom;
  document.querySelectorAll(".onglets a").forEach(function(a){ if (a.dataset.vue === onglet) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  $("onglets").classList.remove("cache");
  const r = $("reglage"); if (r){ r.remove(); document.querySelectorAll(".btn-aa").forEach(function(b){ b.setAttribute("aria-expanded", "false"); }); }
}
function router(){
  const h = decodeURIComponent(location.hash.slice(1)) || "themes";
  if (adresse) positions[adresse] = window.scrollY;
  const lien = parLien; parLien = false;
  fermerFeuille();
  let m, cible = null, y = 0;
  if ((m = h.match(/^theme-(\d+)$/)) || ((m = h.match(/^hadith-(\w+)$/)) && PAR_ID[m[1]])){
    const id = h.indexOf("hadith-") === 0 ? m[1] : null;
    const t = id ? PAR_ID[id].theme : THEMES.find(function(x){ return x.n === +m[1]; });
    if (!t){ location.replace("#themes"); return; }
    if (themeCourant !== t) rendreTheme(t);
    montrer("lecture");
    if (id) cible = id; else y = lien ? 0 : positions[h] || 0;
  } else if (TEXTES[h]){
    $("texte-titre").textContent = TEXTES[h].titre;
    $("texte-corps").innerHTML = htmlTexte(TEXTES[h].lignes);
    montrer("texte"); y = lien ? 0 : positions[h] || 0;
  } else if (h === "cartes"){
    montrer("cartes"); preparerJeu(!aRecomposer); aRecomposer = false;
  } else if (h === "recherche"){
    montrer("recherche"); if (!$("resultats").innerHTML) chercher($("champ").value); y = positions[h] || 0;
  } else if (h === "carnet"){
    montrer("carnet"); rendreCarnet(); y = lien ? 0 : positions[h] || 0;
  } else {
    montrer("themes"); rendreJour(); rendreCompte(); y = positions.themes || 0;
  }
  adresse = h;
  chapitreCourant = -2; dernierY = y;
  if (cible) versHadith(cible); else window.scrollTo(0, y);
  surDefilement();
}
window.addEventListener("hashchange", router);

document.addEventListener("click", function(e){
  const lien = e.target.closest('a[href^="#"]');
  if (lien){
    const but = lien.getAttribute("href").slice(1);
    parLien = true;
    /* on touche l'onglet déjà ouvert : retour en haut */
    if (but === (location.hash.slice(1) || "themes")){ e.preventDefault(); parLien = false; if (but.indexOf("hadith-") === 0) versHadith(but.slice(7)); else window.scrollTo({ top: 0, behavior: reduit ? "auto" : "smooth" }); }
    /* le clavier du téléphone ne s'ouvre que si le champ est touché dans le même geste */
    if (but === "recherche" && !$("champ").value && vue !== "recherche"){
      positions[adresse] = window.scrollY; adresse = null;
      montrer("recherche"); if (!$("resultats").innerHTML) chercher("");
      $("champ").focus({ preventScroll: true });
    }
    return;
  }
  const theme = e.target.closest(".btn-theme"); if (theme){ changerFond(); return; }
  const aa = e.target.closest(".btn-aa"); if (aa){ panneauTaille(aa); return; }
  const b = e.target.closest("[data-act]"); if (!b) return;
  const act = b.dataset.act, id = b.dataset.id;
  if (act === "su" || act === "fav") basculer(act, id);
  else if (act === "partager") partager(PAR_ID[id]);
  else if (act === "suite") b.closest(".hadith").classList.remove("long");
  else if (act === "autre"){ decalageJour++; rendreJour(); }
  else if (act === "courts") ouvrirCartes({ theme: "*", filtre: "non", ordre: "court" });
  else if (act === "cartes-theme") ouvrirCartes({ theme: String(themeCourant.n), filtre: "tous", ordre: "livre" });
  else if (act === "reviser") ouvrirCartes({ theme: "*", filtre: ongletCarnet, ordre: ongletCarnet === "su" ? "hasard" : "livre", graine: (Date.now() % 1e6) + 1 });
  else if (act === "regler-jeu") feuilleJeu();
  else if (act === "plan") feuillePlan();
  else if (act === "chapitre"){ const k = b.dataset.k; fermerFeuille(); versElement(document.querySelector('#corps-theme .chapitre[data-k="' + k + '"] > :first-child'), false); }
  else if (act === "fermer") fermerFeuille();
  else if (act === "moins") changerTaille(-.1);
  else if (act === "plus-grand") changerTaille(.1);
  else if (act === "plus") montrerPlus();
  else if (act === "essai"){ $("champ").value = b.textContent; chercher(b.textContent); }
});

document.addEventListener("keydown", function(e){
  if ($("voile")){ if (e.key === "Escape") fermerFeuille(); return; }
  const saisie = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  if (e.key === "/" && !saisie){ e.preventDefault(); location.hash = "recherche"; setTimeout(function(){ $("champ").focus(); }, 60); return; }
  if (vue !== "cartes" || saisie || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === "ArrowRight" || e.key === "ArrowDown"){ e.preventDefault(); changerCarte(1); }
  else if (e.key === "ArrowLeft" || e.key === "ArrowUp"){ e.preventDefault(); changerCarte(-1); }
  else if ((e.key === " " || e.key === "Enter") && !/^(BUTTON|A)$/.test(document.activeElement.tagName)){ e.preventDefault(); retourner(); }
});
window.addEventListener("resize", ajusterCarte);

/* =====================================================================
   15. Démarrage
   ===================================================================== */
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
if (ERREURS.length){
  const a = $("alerte"); a.hidden = false;
  a.textContent = pluriel(ERREURS.length, "anomalie") + " dans hadiths.js : " + ERREURS.slice(0, 5).join(" ; ");
}
majFond(); majTaille();
if (HADITHS.length){
  rendreThemes(); router();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function(){
    ajusterCarte();
    if (location.hash.indexOf("#hadith-") === 0 && vue === "lecture") versElement($("h-" + location.hash.slice(8)), false);
  });
} else {
  $("alerte").hidden = false; $("alerte").textContent = "Le fichier hadiths.js est vide ou illisible.";
}

/* mode hors connexion, et proposition de recharger quand une nouvelle version arrive */
if (!APERCU && "serviceWorker" in navigator && /^https?:$/.test(location.protocol)){
  window.addEventListener("load", function(){
    navigator.serviceWorker.register("sw.js").then(function(reg){
      const proposer = function(sw){ $("maj").hidden = false; $("maj-ok").onclick = function(){ this.textContent = "…"; sw.postMessage("activer"); }; };
      if (reg.waiting && navigator.serviceWorker.controller) proposer(reg.waiting);
      reg.addEventListener("updatefound", function(){
        const sw = reg.installing; if (!sw) return;
        sw.addEventListener("statechange", function(){ if (sw.state === "installed" && navigator.serviceWorker.controller) proposer(sw); });
      });
      document.addEventListener("visibilitychange", function(){ if (!document.hidden) reg.update().catch(function(){}); });
    }).catch(function(){ /* premier chargement hors ligne : sans conséquence */ });
    let recharge = false;
    const pilote = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", function(){ if (recharge || !pilote) return; recharge = true; location.reload(); });
  });
}
