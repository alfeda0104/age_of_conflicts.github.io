# Age of Conflicts

Jeu de **grande stratégie géopolitique multijoueur en temps réel**, **100% gratuit**, hébergé sur **GitHub Pages** avec **Supabase Free Tier** (aucun bot IA, 100% joueurs humains).

## Fonctionnalités

- **Carte du monde SVG interactive** : 27 pays répartis sur 5 régions, zoom/pan fluide, liaisons terrestres et maritimes, 3 filtres tactiques (*Politique*, *Ressources*, *Diplomatie*).
- **Gestion économique en temps réel** : ⚡ Énergie, 🌾 Nourriture, 🧱 Matériaux, 💰 Or, entretien militaire et 5 infrastructures améliorables (Centrale, Ferme, Usine, Forteresse, Caserne).
- **Guerres & Diplomatie (100% humains)** : Déclarations de guerre, assauts tactiques résolus côté PostgreSQL, déplacements de troupes, alliances, traités de paix, commerce de ressources et chronique mondiale.
- **Chat temps réel** : Salon **Général**, salon **Alliance**, et **Messages Privés (DM)** entre joueurs humains.
- **Interface Grand Strategy Tactique Sombre** : HUD permanent, carte plein écran, tiroirs latéraux escamotables et responsive mobile.

## Mise en place 100% gratuite (2 minutes)

1. Créez un compte gratuit sur [supabase.com](https://supabase.com) et créez un nouveau projet (**Free Tier**).
2. Ouvrez **SQL Editor** dans votre projet Supabase, collez l'intégralité du fichier [`supabase/schema.sql`](supabase/schema.sql) et cliquez sur **Run**.
3. Allez dans **Project Settings → API** et copiez :
   - **Project URL** (`https://xxxx.supabase.co`)
   - **anon public key**
4. Renseignez ces deux valeurs dans [`js/config.js`](js/config.js) (`DEFAULT_SUPABASE_URL` et `DEFAULT_SUPABASE_ANON_KEY`), puis pushez sur GitHub Pages.
   > Vous pouvez aussi les saisir directement depuis le bouton **⚙️** dans l'interface pour tester immédiatement en local.
