/* Net & Net – estimateur de prix indicatif (calcul 100 % dans le navigateur, aucune donnée envoyée) */
(function () {
  'use strict';

  /* ==========================================================================
     TARIFS — grille unique de Net & Net, lue sur app.net-et-net.fr/api/public/tarifs
     (le responsable la modifie dans l'appli). Les valeurs ci-dessous servent de secours.
     Débarras : volume (m³) = surface × m³ par m² ; prix = volume × prix du m³ (selon l'encombrement), puis majorations.
     Nettoyage : surface × tarif au m² ; « très sale » = + % sur le nettoyage ; vitres à l'unité ; murs au m².
     ========================================================================== */
  let T = {
    debarras_m3: { leger: 35, moyen: 40, charge: 45, tres_charge: 50 },
    volume_m3_par_m2: { leger: 0.25, moyen: 0.5, charge: 1.0, tres_charge: 1.5 },
    etage_sans_ascenseur: 0.10, etage_avec_ascenseur: 0.05,
    stationnement_seuil_m: 50, stationnement: 0.10,
    insalubre: 1.00,
    nettoyage_m2: { apres_debarras: 5, finbail: 8, travaux: 13 },   // « regulier » = sur devis
    nettoyage_tres_sale: 0.50,
    vitres_fenetre: 10, vitres_baie: 15, murs_m2: 6,
    fourchette_site: [0.85, 1.25],
    minimum_intervention: 300,         // € TTC : minimum d'un débarras (nettoyage compris)
    minimum_nettoyage: 150,            // € TTC : minimum d'un nettoyage seul
    nuisibles: { punaises_t1: 390, punaises_t3: 590, punaises_t5: 790, cafards_t2: 350, cafards_t5: 500,
                 rats_appart: 350, rats_maison: 790, puces_appart: 350, puces_maison: 690, guepes: 150 }
  };

  // Nuisibles : forfaits fixes TTC (2 passages, guêpes 1 passage) ; null = sur devis
  const NUI = {
    punaises: { nom: 'Punaises de lit', passages: 2, choix: [['t1', 'Studio / T1', 'punaises_t1'], ['t3', 'T2 / T3', 'punaises_t3'], ['t5', 'T4 / T5', 'punaises_t5'], ['maison', 'Maison', null]] },
    cafards: { nom: 'Cafards / blattes', passages: 2, choix: [['t2', 'Studio à T2', 'cafards_t2'], ['t5', 'T3 à T5', 'cafards_t5'], ['maison', 'Maison', null]] },
    rats: { nom: 'Rats / souris', passages: 2, choix: [['appart', 'Appartement', 'rats_appart'], ['maison', 'Maison', 'rats_maison']] },
    puces: { nom: 'Puces', passages: 2, choix: [['appart', 'Appartement', 'puces_appart'], ['maison', 'Maison', 'puces_maison']] },
    guepes: { nom: 'Guêpes / frelons', passages: 1, choix: [] }
  };

  const LABELS = {
    type: { appartement: 'Appartement', maison: 'Maison', cave: 'Cave / grenier', garage: 'Garage / box', local: 'Local professionnel' },
    niveau: { leger: 'peu encombré', moyen: 'moyennement encombré', charge: 'chargé', tres_charge: 'très chargé' },
    net: { apres_debarras: 'nettoyage après débarras', finbail: 'nettoyage de fin de bail', travaux: 'nettoyage après travaux', regulier: 'nettoyage régulier' }
  };
  const TYPE_FORM = {
    appartement: 'Débarras appartement', maison: 'Débarras maison', cave: 'Débarras cave / grenier',
    garage: 'Débarras garage', local: 'Débarras locaux professionnels'
  };

  const $ = id => document.getElementById(id);
  const form = $('est-form');
  if (!form) return;

  const fmt = n => Math.round(n / 10) * 10;
  const euros = n => fmt(n).toLocaleString('fr-FR') + ' €';
  const nombre = n => (Math.round(n * 10) / 10).toLocaleString('fr-FR');
  const radio = name => { const r = form.querySelector('input[name="' + name + '"]:checked'); return r ? r.value : ''; };
  const check = (name, value) => { const r = form.querySelector('input[name="' + name + '"][value="' + value + '"]'); if (r) r.checked = true; };

  // Date minimale = aujourd'hui
  (function () {
    const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    $('e-date').min = d.toISOString().slice(0, 10);
  })();

  // Affiche / masque les blocs selon la prestation choisie
  function syncVisibility() {
    const service = radio('service');
    const nui = service === 'nui';
    $('grp-nuisibles').hidden = !nui;
    $('grp-type').hidden = nui;
    $('grp-surface').hidden = nui;
    if (nui) {
      $('grp-debarras').hidden = true; $('grp-nettoyage').hidden = true;
      const n = NUI[radio('nuisible')];
      const box = $('opts-logement');
      const cle = n ? radio('nuisible') : '';
      if (box.dataset.pour !== cle) {
        box.dataset.pour = cle; box.textContent = '';
        (n ? n.choix : []).forEach(c => {
          const l = document.createElement('label'); l.className = 'est-opt';
          const i = document.createElement('input'); i.type = 'radio'; i.name = 'logement'; i.value = c[0];
          const sp = document.createElement('span'); sp.textContent = c[1];
          l.appendChild(i); l.appendChild(sp); box.appendChild(l);
        });
      }
      $('grp-logement').hidden = !(n && n.choix.length);
      return { service, withDebarras: false, withNet: false };
    }
    const withDebarras = service === 'debarras' || service === 'deb_net';
    const withNet = service === 'deb_net' || service === 'net';
    $('grp-debarras').hidden = !withDebarras;
    $('grp-nettoyage').hidden = !withNet;
    // « après débarras » n'a de sens qu'avec un débarras
    $('opt-apres-debarras').hidden = service !== 'deb_net';
    if (withNet) {
      if (service === 'net' && radio('nettoyage') === 'apres_debarras') check('nettoyage', 'finbail');
      if (!radio('nettoyage')) check('nettoyage', service === 'deb_net' ? 'apres_debarras' : 'finbail');
      $('grp-proprete').hidden = radio('nettoyage') === 'regulier';
    }
    return { service, withDebarras, withNet };
  }

  function computeNui() {
    const k = radio('nuisible'), n = NUI[k];
    if (!n) return null;
    const r = { service: 'nui', nuisible: k, ville: $('e-ville').value.trim().slice(0, 80), date: $('e-date').value, flex: $('e-flex').checked };
    if (!n.choix.length) { r.logement = ''; r.prix = +T.nuisibles.guepes || null; }
    else {
      const c = n.choix.find(x => x[0] === radio('logement'));
      if (!c) return null;
      r.logement = c[1]; r.prix = c[2] ? (+T.nuisibles[c[2]] || null) : null;
    }
    r.nom = n.nom; r.passages = n.passages;
    return r;
  }

  function compute() {
    const { service, withDebarras, withNet } = syncVisibility();
    if (service === 'nui') return computeNui();
    const type = radio('type');
    const niveau = radio('niveau');
    const surface = parseFloat(String($('e-surface').value).replace(',', '.'));
    if (!(service && type && isFinite(surface) && surface >= 1 && surface <= 2000)) return null;
    if (withDebarras && !niveau) return null;

    const r = { service, type, niveau, surface, lignes: [], total: 0, surDevis: false,
                ville: $('e-ville').value.trim().slice(0, 80), date: $('e-date').value, flex: $('e-flex').checked };

    if (withDebarras) {
      r.etage = parseInt($('e-etage').value, 10) || 0;
      r.ascenseur = radio('ascenseur') === 'oui';
      r.loin = radio('stationnement') === 'difficile';
      r.insalubre = radio('insalubre') === 'oui';
      r.volume = surface * T.volume_m3_par_m2[niveau];
      const prixM3 = T.debarras_m3[niveau];
      const base = r.volume * prixM3;
      r.lignes.push(['Débarras : ≈ ' + nombre(r.volume) + ' m³ × ' + prixM3 + ' €', base]);
      let pct = 0;
      if (r.etage > 0) {
        const p = r.etage * (r.ascenseur ? T.etage_avec_ascenseur : T.etage_sans_ascenseur); pct += p;
        r.lignes.push([(r.ascenseur ? 'Avec' : 'Sans') + ' ascenseur : ' + r.etage + ' étage' + (r.etage > 1 ? 's' : '') + ' (+' + Math.round(p * 100) + ' %)', base * p]);
      }
      if (r.loin) { pct += T.stationnement; r.lignes.push(['Camion à plus de ' + T.stationnement_seuil_m + ' m (+' + Math.round(T.stationnement * 100) + ' %)', base * T.stationnement]); }
      if (r.insalubre) { pct += T.insalubre; r.lignes.push(['Lieu insalubre (+' + Math.round(T.insalubre * 100) + ' %)', base * T.insalubre]); }
      r.total += base * (1 + pct);
    }

    if (withNet) {
      r.net = radio('nettoyage');
      r.tresSale = radio('proprete') === 'tres_sale';
      if (r.net === 'regulier') {
        r.surDevis = true;
      } else {
        const tarif = T.nettoyage_m2[r.net];
        const base = surface * tarif;
        r.lignes.push([nombre(surface) + ' m² × ' + tarif + ' € (' + LABELS.net[r.net] + ')', base]);
        let t = base;
        if (r.tresSale) { const s = base * T.nettoyage_tres_sale; t += s; r.lignes.push(['Très sale (+' + Math.round(T.nettoyage_tres_sale * 100) + ' %)', s]); }
        r.total += t;
      }
      const ent = id => Math.max(0, Math.min(2000, parseFloat(String($(id).value).replace(',', '.')) || 0));
      r.fenetres = Math.round(ent('e-fenetres')); r.baies = Math.round(ent('e-baies')); r.murs = ent('e-murs');
      if (r.fenetres || r.baies) {
        const v = r.fenetres * T.vitres_fenetre + r.baies * T.vitres_baie;
        r.lignes.push(['Lavage vitres : ' + r.fenetres + ' fenêtre' + (r.fenetres > 1 ? 's' : '') + ' + ' + r.baies + ' baie' + (r.baies > 1 ? 's' : ''), v]);
        r.total += v;
      }
      if (r.murs) { r.lignes.push(['Lessivage des murs : ' + nombre(r.murs) + ' m² × ' + T.murs_m2 + ' €', r.murs * T.murs_m2]); r.total += r.murs * T.murs_m2; }
    }

    // Nettoyage régulier seul : aucun prix à afficher
    if (r.surDevis && !withDebarras && !r.total) return r;

    let total = r.total;
    r.min = fmt(total * T.fourchette_site[0]);
    r.max = Math.max(r.min, fmt(total * T.fourchette_site[1]));
    const mini = +(withDebarras ? T.minimum_intervention : T.minimum_nettoyage) || 0;
    r.mini = mini;
    if (mini && r.min < mini) { r.minimum = true; r.min = mini; r.max = Math.max(r.max, mini); }
    return r;
  }

  function summaryText(r) {
    if (r.service === 'nui') return 'Estimation en ligne : traitement ' + r.nom.toLowerCase() + (r.logement ? ', ' + r.logement : '') + ' : ' + (r.prix ? r.prix.toLocaleString('fr-FR') + ' € TTC (forfait ' + r.passages + ' passage' + (r.passages > 1 ? 's' : '') + ')' : 'sur devis') + '.';
    const parts = [LABELS.type[r.type] + ', ' + r.surface + ' m²'];
    if (r.service !== 'net') {
      parts.push(LABELS.niveau[r.niveau] + ' (≈ ' + nombre(r.volume) + ' m³)');
      parts.push(r.etage > 0 ? ('étage ' + r.etage + (r.ascenseur ? ' avec ascenseur' : ' sans ascenseur')) : 'rez-de-chaussée');
      parts.push(r.loin ? 'stationnement éloigné' : 'stationnement facile');
      if (r.insalubre) parts.push('lieu insalubre');
    }
    if (r.service !== 'debarras') {
      parts.push(LABELS.net[r.net] + (r.net !== 'regulier' && r.tresSale ? ' (très sale)' : ''));
      if (r.fenetres || r.baies) parts.push('vitres : ' + r.fenetres + ' fenêtre(s), ' + r.baies + ' baie(s)');
      if (r.murs) parts.push('lessivage murs ' + nombre(r.murs) + ' m²');
    }
    const prix = r.surDevis && r.service === 'net' && !r.total ? 'prix sur devis' : (r.min === r.max ? euros(r.min) + ' (minimum d’intervention)' : euros(r.min) + ' à ' + euros(r.max));
    return 'Estimation en ligne (indicative) : ' + prix + '. ' + parts.join(' ; ') + '.';
  }

  function render() {
    const r = compute();
    const box = $('est-result'), empty = $('est-empty'), surdevis = $('est-surdevis'), cta = $('est-cta');
    const nuiBox = $('est-nui');
    box.hidden = true; surdevis.hidden = true; empty.hidden = true; nuiBox.hidden = true;
    const jump = $('est-jump');
    const service = radio('service');
    const anchor = service === 'nui' ? $('grp-nuisibles') :
      (service === 'net' ? $('grp-surface').parentElement : $('grp-debarras').firstElementChild);
    if (anchor.nextElementSibling !== jump) anchor.after(jump);
    jump.hidden = !r;
    if (r) {
      const price = service === 'nui' ? r.prix : r.min;
      const label = !price ? 'Sur devis' : service === 'nui' ? price.toLocaleString('fr-FR') + ' €' :
        (r.min === r.max ? euros(r.min) : euros(r.min) + ' à ' + euros(r.max));
      jump.textContent = label + (price ? ' TTC' : '') + ' · Voir le détail';
    }
    empty.textContent = service === 'nui' ? 'Choisissez le nuisible puis le logement si nécessaire.' :
      !radio('type') ? 'Sélectionnez le type de lieu.' :
      !($('e-surface').valueAsNumber >= 1 && $('e-surface').valueAsNumber <= 2000) ?
        'Indiquez une surface comprise entre 1 et 2 000 m².' : 'Sélectionnez le niveau d’encombrement.';
    cta.textContent = r ? 'Continuer vers mon devis gratuit' : 'Demander un devis sans estimation';
    cta.removeAttribute('aria-disabled');
    if (r && r.service === 'nui') {
      nuiBox.hidden = false;
      $('est-nui-prix').textContent = r.prix ? r.prix.toLocaleString('fr-FR') + ' €' : 'Sur devis';
      const ul = $('est-nui-lines'); ul.textContent = '';
      [[r.nom, r.logement || 'Forfait'], ['Passages compris', String(r.passages)]].forEach(l => {
        const li = document.createElement('li'); const a = document.createElement('span'); a.textContent = l[0];
        const b = document.createElement('span'); b.textContent = l[1]; li.appendChild(a); li.appendChild(b); ul.appendChild(li);
      });
      const q = new URLSearchParams(); q.set('type', 'Traitement nuisibles');
      if (r.ville) q.set('ville', r.ville); if (r.date) q.set('date', r.date); if (r.flex) q.set('flex', '1');
      q.set('note', summaryText(r));
      cta.setAttribute('href', '/devis/#estimation=' + q.toString()); cta.removeAttribute('aria-disabled');
      return;
    }
    if (!r) { empty.hidden = false; cta.setAttribute('href', '/devis/'); return; }

    if (r.surDevis && r.service === 'net' && !r.total) {
      surdevis.hidden = false;
    } else {
      box.hidden = false;
      $('est-range').textContent = r.min === r.max ? euros(r.min) : 'Entre ' + euros(r.min) + ' et ' + euros(r.max);
      $('est-mini').hidden = !r.minimum;
      if ($('est-minv')) $('est-minv').textContent = euros(r.mini || 0);
      const ul = $('est-lines'); ul.textContent = '';
      r.lignes.forEach(l => {
        const li = document.createElement('li');
        const a = document.createElement('span'); a.textContent = l[0];
        const b = document.createElement('span'); b.textContent = '≈ ' + euros(l[1]);
        li.appendChild(a); li.appendChild(b); ul.appendChild(li);
      });
      $('est-clean').hidden = !r.surDevis;
    }

    const q = new URLSearchParams();
    q.set('type', r.service === 'debarras' ? TYPE_FORM[r.type] : (r.service === 'deb_net' ? 'Débarras + Nettoyage' : (r.net === 'finbail' ? 'Nettoyage fin de bail' : r.net === 'travaux' ? 'Nettoyage après travaux' : r.type === 'local' ? 'Nettoyage professionnel' : 'Nettoyage particulier')));
    q.set('surface', String(r.surface));
    if (r.ville) q.set('ville', r.ville);
    if (r.date) q.set('date', r.date);
    if (r.flex) q.set('flex', '1');
    q.set('note', summaryText(r));
    cta.setAttribute('href', '/devis/#estimation=' + q.toString());
    cta.removeAttribute('aria-disabled');
  }

  // affiche les tarifs dans le formulaire, puis lit la grille à jour
  function afficherTarifs() {
    const val = { seuil: T.stationnement_seuil_m, net_apres_debarras: T.nettoyage_m2.apres_debarras, net_finbail: T.nettoyage_m2.finbail,
                  net_travaux: T.nettoyage_m2.travaux, vitres_fenetre: T.vitres_fenetre, vitres_baie: T.vitres_baie, murs_m2: T.murs_m2 };
    document.querySelectorAll('[data-t]').forEach(el => { if (val[el.dataset.t] != null) el.textContent = String(val[el.dataset.t]).replace('.', ','); });
  }
  afficherTarifs();
  if (window.fetch) {
    fetch('https://app.net-et-net.fr/api/public/tarifs', { credentials: 'omit' })
      .then(r => r.ok ? r.json() : null)
      .then(t => {
        if (!t || !t.debarras_m3 || !t.nettoyage_m2 || !Array.isArray(t.fourchette_site)) return;
        Object.keys(T).forEach(k => { if (t[k] != null) T[k] = t[k]; });
        afficherTarifs(); render();
      })
      .catch(() => {});
  }

  form.addEventListener('input', render);
  form.addEventListener('change', render);
  form.addEventListener('submit', e => e.preventDefault());
  render();
})();
