/*
 * Lu avant le jeu. Un moteur trop ancien ne saurait même pas lire le jeu : l'écran resterait vide.
 * Ce fichier s'écrit donc comme en 2010, et mène à une page qui dit quoi mettre à jour (site-pages.ts).
 * Ce qu'on vérifie est ce que le jeu demande de plus récent : aligner les fiches entre elles (Chrome 117, Safari 16, Firefox 71).
 */
if (!(window.CSS && CSS.supports && CSS.supports('grid-template-rows', 'subgrid'))) {
  window.stop();
  location.replace(/^fr/i.test(navigator.language) ? './mise-a-jour.html' : './update.html');
}
