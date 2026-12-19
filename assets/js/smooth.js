// Défilement natif du navigateur (le lissage Lenis a été retiré : il provoquait des à-coups sur le site en ligne).
window.tlScrollTo = (y) => scrollTo({ top: y, behavior: 'smooth' });
