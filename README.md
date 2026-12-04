# 🏅 Olympiades de l'AG des 30ans : site de scoring

- `index.html` : écran projeté (classement équipes à gauche, joueurs à droite)
- `admin.html` : page admin pour ton téléphone (mot de passe : `schrou`)

Un joueur affiche : **ses points perso + le score de son équipe**.
Le score d'une équipe ne contient que les points donnés à l'équipe.

## 1. Tester en local (mode démo)

```bash
cd scoring-site
python3 -m http.server 8000
```
Ouvre http://localhost:8000 et http://localhost:8000/admin.html dans deux onglets : ils se synchronisent.
(Sans Firebase, la synchro ne marche qu'entre onglets du même navigateur.)

## 2. Brancher Firebase (synchro téléphone → écran), environ 5 min

1. Va sur https://console.firebase.google.com (compte Google) → **Ajouter un projet** (désactive Google Analytics).
2. Menu **Build → Realtime Database → Créer une base de données**. Choisis l'Europe (Belgique), démarre en **mode test**.
3. Onglet **Règles**, remplace par ceci puis **Publier** :
   ```json
   { "rules": { ".read": true, ".write": true } }
   ```
4. **Paramètres du projet** (⚙️) → **Vos applications** → icône **</>** (Web) → enregistre l'app → copie l'objet `firebaseConfig`.
5. Colle ses valeurs dans `firebase-config.js`. Vérifie que `databaseURL` est bien présent (sinon crée d'abord la base à l'étape 2, puis réenregistre l'app).

Le site passe alors en « ● EN DIRECT » en haut à droite de l'écran.

## 3. Héberger gratuitement sur GitHub Pages

1. Crée un dépôt public sur GitHub et envoie-y le contenu du dossier `scoring-site`.
2. **Settings → Pages → Branch: main / (root) → Save**.
3. Après ~1 min : `https://TON-PSEUDO.github.io/NOM-DU-DEPOT/` (écran) et `.../admin.html` (admin).

Mets l'admin en favori sur ton téléphone ou ajoute-le à l'écran d'accueil.

## Astuces jour J
- Le mot de passe est dans `app.js` (`ADMIN_PASSWORD`), le titre dans `index.html`.
- Les noms des joueurs et les équipes se changent dans `app.js` (`ROSTER`). Les équipes se renomment depuis l'admin.
- Une erreur de clic ? Le bouton **↩ Annuler** en bas de l'admin annule la dernière action.
- Fais un test complet la veille, puis « Zone danger → Remettre à zéro » avant le début.
- Écran projeté : mets le navigateur en plein écran (F11) et branche l'ordi sur le courant.

## 🎯 Défis & planning
- `challenges.js` : la liste des défis (points, nombre de validations possibles) et le planning de l'après-midi. Tout s'y modifie.
- Admin → onglet **🎯 Défis** : « Valider pour... », choisir le joueur, les points sont ajoutés et le défi coché. Un nom coché (✕) annule une validation.
- `defis.html` : page pour les téléphones des invités (défis cochés + planning). L'écran projeté alterne tout seul entre le classement (25 s) et les défis/planning (15 s). Ajoute `?fixe` à l'adresse pour désactiver l'alternance, ou appuie sur Espace pour changer de vue.

## ♻️ Cache du navigateur
GitHub Pages fait garder les fichiers ~10 min aux navigateurs. Les fichiers sont donc chargés avec un numéro de version (`?v=7`).
Après une modification du code, incrémente ce numéro dans tous les `.js` et `.html` pour forcer le rechargement, par exemple de 7 à 8 :
```bash
sed -i '' 's/?v=7/?v=8/g' *.js *.html
```
