/* Comportements propres à la page par défaut index.html : carrousel de marques (doublé pour une boucle sans couture)
   et formulaire de brief (choix uniques par groupe, vérification, puis envoi réel ou e-mail prérempli).
   Envoi, sans aucune fausse confirmation :
   - <form data-envoi="https://…"> : envoi réel (POST, FormData ; JSON avec data-format="json"), états « Envoi… »,
     succès (accusé .brief__ok) ou erreur (message clair, bouton réactivé) ;
   - sans data-envoi : la messagerie de l'internaute s'ouvre avec un e-mail prérempli vers data-email (objet + champs). */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // Carrousel : la rangée est doublée, l'animation CSS glisse de -50 % en boucle ; les copies sont masquées aux lecteurs d'écran
  $$('[data-marq]').forEach((row) => {
    const copy = row.innerHTML;
    row.insertAdjacentHTML('beforeend', copy);
    [...row.children].slice(row.children.length / 2).forEach((el) => { el.setAttribute('aria-hidden', 'true'); el.alt = ''; });
  });

  // Brief : un seul choix par groupe de pastilles
  const form = $('[data-brief]');
  if (!form) return;
  $$('.chips', form).forEach((g) => {
    const bs = $$('.chip', g);
    bs.forEach((b) => b.addEventListener('click', () => bs.forEach((x) => x.setAttribute('aria-pressed', String(x === b)))));
  });

  const btn = $('button[type=submit]', form), btxt = $('[data-btxt]', form), etat = $('[data-etat]', form);
  const texteBouton = btxt.textContent;
  const adresse = () => form.dataset.email || ($('a[href^="mailto:"]') || { href: 'mailto:' }).href.slice(7).split('?')[0];
  const EN = () => document.documentElement.lang === 'en';
  const dire = (html, sorte) => { etat.innerHTML = html; etat.dataset.sorte = sorte || ''; etat.hidden = !html; };
  const bouton = (occupe) => { btn.disabled = occupe; btn.setAttribute('aria-busy', String(occupe)); btxt.textContent = occupe ? (EN() ? 'Sending…' : 'Envoi…') : btxt.textContent; };
  // les champs envoyés : [libellé, nom, valeur] (choix des pastilles compris)
  const champs = () => {
    const l = $$('fieldset', form).map((fs) => [$('legend', fs).textContent.trim(), $('.chips', fs).dataset.nom || 'choix',
      ($('.chip[aria-pressed="true"]', fs) || { textContent: '' }).textContent.trim()]);
    $$('.fld', form).forEach((f) => { const el = $('input, select, textarea', f); l.push([$('.lab', f).textContent.trim(), el.name, el.value.trim()]); });
    return l;
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (btn.disabled) return;
    const bad = $$('[required]', form).filter((el) => !el.value.trim() || !el.checkValidity());
    $$('[required]', form).forEach((el) => el.removeAttribute('aria-invalid'));
    if (bad.length) {
      bad.forEach((el) => el.setAttribute('aria-invalid', 'true'));
      bad[0].focus();
      if (window.gsap) gsap.fromTo(form, { x: -6 }, { x: 0, duration: .5, ease: 'elastic.out(1,.3)' });
      return;
    }
    const l = champs(), mail = adresse();
    const nom = (l.find((c) => c[1] === 'nom') || [, , ''])[2];
    const objet = `${form.dataset.objet || 'Demande depuis le site'}${nom ? ' — ' + nom : ''}`;
    if (!form.dataset.envoi) {
      // sans adresse d'envoi : e-mail prérempli dans la messagerie de l'internaute
      const corps = l.filter((c) => c[2]).map((c) => `${c[0]}${EN() ? ':' : ' :'} ${c[2]}`).join('\r\n');
      const lien = `mailto:${mail}?subject=${encodeURIComponent(objet)}&body=${encodeURIComponent(corps)}`;
      dire(EN() ? `Your email app is opening with your message… Nothing opened? Write to <a href="${lien}">${mail}</a>.` : `Votre messagerie s'ouvre avec votre demande… Rien ne s'ouvre ? Écrivez à <a href="${lien}">${mail}</a>.`, 'messagerie');
      const a = document.createElement('a'); a.href = lien; a.hidden = true; document.body.appendChild(a); a.click(); a.remove();
      return;
    }
    dire('');
    bouton(true);
    try {
      let body, headers = { Accept: 'application/json' };
      if (form.dataset.format === 'json') { body = JSON.stringify(Object.fromEntries([...l.map((c) => [c[1], c[2]]), ['objet', objet]])); headers['Content-Type'] = 'application/json'; }
      else { body = new FormData(); l.forEach((c) => body.append(c[1], c[2])); body.append('objet', objet); }
      const r = await fetch(form.dataset.envoi, { method: 'POST', body, headers });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      form.hidden = true; const ok = $('.brief__ok'); ok.hidden = false; ok.focus();
    } catch (err) {
      bouton(false);
      dire(EN() ? `Sending failed. Try again in a moment, or write to <a href="mailto:${mail}">${mail}</a>.` : `L'envoi n'a pas abouti. Réessayez dans un instant, ou écrivez à <a href="mailto:${mail}">${mail}</a>.`, 'erreur');
    }
  });
})();
