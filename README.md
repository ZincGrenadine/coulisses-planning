# Coulisses : page relais du planning sur téléphone

Page publiée telle quelle sur GitHub Pages (dépôt `coulisses-planning`), adresse : https://zincgrenadine.github.io/coulisses-planning/

- Elle ne contient **aucune donnée**. Elle lit le lien `#s=<page Google>&k=<code>` et demande le planning à la page
  Google Apps Script de l'association (sans compte Google), puis l'affiche.
- Elle envoie à cette même page la réponse du bénévole (« Je confirme » / « Je ne peux plus venir ») quand il touche le bouton,
  et fabrique sur le téléphone le fichier .ics de ses créneaux.
- Elle existe parce qu'une page Apps Script ne s'ouvre pas dans un navigateur connecté à plusieurs comptes Google.
- Pour la mettre à jour : copier `index.html`, `relais.js`, `logos.jpg` (les logos en haut du formulaire Google) (et `.nojekyll`) dans le dépôt `coulisses-planning`.
