# Sahîh Mouslim

Application web de lecture et de mémorisation : 55 thèmes, 961 chapitres, 1 705 hadiths, repris du PDF « Sahîh Mouslim » (354 pages) dans l'ordre de sa table des matières.

## La mettre en ligne sur GitHub

1. Décompresse le zip. Tous les fichiers sont au même niveau, il n'y a aucun dossier à recréer.
2. Sur GitHub, crée un dépôt public, par exemple `sahih-mouslim`.
3. « Add file », puis « Upload files » : sélectionne tous les fichiers, puis « Commit changes ».
4. « Settings », « Pages » : choisis « Deploy from a branch », la branche `main`, le dossier `/ (root)`, puis « Save ».
5. Une ou deux minutes plus tard, l'application est sur `https://twal89.github.io/sahih-mouslim/`.
6.

### Avec une adresse à toi (facultatif)

Exemple avec `mouslim.le-rendez-vous.org`, comme pour ta Muḥāsaba :

1. Chez OVH, dans la zone DNS de `le-rendez-vous.org`, ajoute une entrée CNAME : sous-domaine `mouslim`, cible `twal89.github.io.` (avec le point à la fin).
2. Sur GitHub, « Settings », « Pages », « Custom domain » : écris `mouslim.le-rendez-vous.org`, puis « Save ». Coche « Enforce HTTPS » dès que la case est disponible.

Choisis l'adresse avant de commencer à cocher des hadiths : les hadiths appris et les favoris sont rattachés à l'adresse et à l'appareil. Pour en changer plus tard, passe par « Mes hadiths », « Sauvegarde ».

### Sur le téléphone

Ouvre l'adresse dans Safari, puis « Partager », « Sur l'écran d'accueil ». Passe ensuite toujours par l'icône : sur iPhone, Safari et l'icône ne partagent pas les hadiths appris. Après une première ouverture avec du réseau, tout fonctionne hors connexion.

## Corriger un texte

1. Ouvre `hadiths.js` et cherche le numéro du hadith, par exemple `@ 1536 |`. Le texte est juste en dessous, un paragraphe par ligne.
2. Corrige le mot et enregistre.
3. Dans `sw.js`, passe `mouslim-v1` à `mouslim-v2`, puis `v3` la fois suivante. C'est ce numéro qui envoie la mise à jour aux téléphones : un bandeau « Nouvelle version prête » apparaît.
4. S'il s'agissait d'un des hadiths incomplets listés plus bas, retire son numéro de `MOTS_PERDUS`, au début de `app.js`. La mention « Ce texte est déjà incomplet dans le PDF » disparaît alors.

## Les fichiers

| Fichier | Contenu |
|---|---|
| `hadiths.js` | tout le texte |
| `index.html` | la page et l'illustration d'accueil |
| `styles.css` | les couleurs, la typographie, la mise en page |
| `app.js` | le fonctionnement, commenté section par section |
| `icones.js` | les 55 dessins des thèmes |
| `sw.js` | le mode hors connexion |
| `manifest.webmanifest`, `icone-*.png` | l'installation sur le téléphone |
| `*.woff2` | les polices |

## Ce qui a été vérifié

- Le texte extrait a été comparé caractère par caractère à une seconde extraction du PDF, faite avec un autre logiciel : 859 394 caractères, aucune différence.
- Le texte réellement affiché dans l'application a ensuite été comparé au PDF, thème par thème. Seules différences : les interventions listées ci-dessous.
- Le verso des 1 705 cartes est identique à la page de lecture.
- Les 55 thèmes et les titres de chapitres ont été rapprochés de la table des matières. Les numéros de page indiqués sous les hadiths ont été contrôlés un par un.

Ce qui n'a pas été vérifié : la traduction elle-même. L'application est fidèle au PDF, y compris à ses erreurs.

## Les seules interventions sur le texte

- Quatre lettres illisibles dans le PDF (« � ») remplacées par « œ » : hadiths 609, 659, 812 et 1055.
- « ﷺ » remis à trois endroits où le PDF contient une image : un titre de chapitre page 58, et deux fois dans l'avant-propos.
- Un titre de chapitre présent dans la table des matières mais oublié dans le corps du PDF, « On a inscrit au fils d'Adam sa part de l'adultère et d'autres péchés », placé avant le hadith 4801.
- Page 45, le gras du verset déborde dans le PDF sur la fin du hadith 552 et sur les hadiths 554 et 556 : il est limité au verset.

Le reste est de la mise en forme : nom du transmetteur en doré, paroles plus claires, versets en italique, une ligne par réplique dans les dialogues.

## Les défauts du PDF, laissés tels quels

- **Des mots ont disparu**, presque toujours des noms, dans au moins 48 hadiths : 1358, 1377, 1471, 1498, 1536, 1543, 1578, 1634, 1759, 1894, 1895, 2017, 2024, 2127, 2131, 2140, 2142, 2143, 2145, 2146, 2193, 2239, 2262, 2282, 2292, 2309, 2320, 2429, 2433, 2485, 2636, 2704, 2741, 2961, 3085, 3157, 3162, 3188, 3301, 3335, 3338, 3363, 3399, 3424, 3693, 3851, 3862, 4520. Exemple, hadith 1536 : « D'après (que Dieu l'agrée), le Prophète… ». Il peut en rester d'autres, plus discrets.
- Deux hadiths n'ont pas de numéro, pages 60 et 91.
- Quelques titres diffèrent légèrement entre la table des matières et le corps du texte (pages 182 et 234). C'est la version du corps qui est affichée.
- Le PDF est un abrégé : son avant-propos annonce 3 033 hadiths sans répétition pour le recueil complet.
- Les numéros sont ceux du PDF. Ils ne correspondent pas à ceux de sunnah.com : le dernier hadith porte ici le numéro 5362, et là-bas le numéro 3033.
