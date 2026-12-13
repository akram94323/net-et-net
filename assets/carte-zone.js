/* Carte interactive de la zone d'intervention : zoom animé, fiche du département, bulles, apparition au défilement.
   Sans ce script, la carte et les listes restent de simples liens. */
(function () {
  'use strict';
  var reduit = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function esc(t) {
    return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }

  function init(root) {
    var svg = root.querySelector('.nnc-svg');
    var data = root.querySelector('.nnc-donnees');
    if (!svg || !data) return;
    var vues = JSON.parse(svg.getAttribute('data-vues'));
    var deps = JSON.parse(data.textContent);
    var cadre = root.querySelector('.nnc-cadre');
    var fiche = root.querySelector('.nnc-fiche');
    var bulle = root.querySelector('.nnc-bulle');
    var sel = svg.querySelector('.nnc-sel');
    var codes = svg.querySelector('.nnc-codes');
    var km = svg.querySelector('.nnc-km');
    var base = svg.querySelector('.nnc-base');
    var bx = +base.getAttribute('data-x'), by = +base.getAttribute('data-y');
    var plein = vues.zone[2];
    var vb = vues.zone.slice(), anim = null, actif = null, vise = null, tactile = false;

    /* ---------- zoom ---------- */
    function appliquer(v) {
      svg.setAttribute('viewBox', v.map(function (n) { return n.toFixed(2); }).join(' '));
      var s = v[2] / plein;
      codes.setAttribute('font-size', (11 * s).toFixed(3));
      km.setAttribute('font-size', (8.5 * s).toFixed(3));
      base.setAttribute('transform', 'translate(' + bx + ' ' + by + ') scale(' + s.toFixed(4) + ')');
    }
    function zoom(nom) {
      var cible = vues[nom];
      if (!cible) return;
      svg.setAttribute('data-vue', nom);
      cacherBulle();
      root.querySelectorAll('.nnc-vue').forEach(function (b) {
        var on = b.getAttribute('data-vue') === nom;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      if (anim) cancelAnimationFrame(anim);
      if (reduit) { vb = cible.slice(); appliquer(vb); return; }
      var depart = vb.slice(), t0 = null, duree = 750;
      function pas(t) {
        if (t0 === null) t0 = t;
        var k = Math.min(1, (t - t0) / duree);
        var e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        vb = depart.map(function (a, i) { return a + (cible[i] - a) * e; });
        appliquer(vb);
        anim = k < 1 ? requestAnimationFrame(pas) : null;
      }
      anim = requestAnimationFrame(pas);
    }
    root.querySelectorAll('.nnc-vue').forEach(function (b) {
      b.addEventListener('click', function () { zoom(b.getAttribute('data-vue')); });
    });
    appliquer(vb);

    /* ---------- fiche du département ---------- */
    function montrer(code) {
      var d = deps[code];
      if (!d || actif === code) return;
      actif = code;
      root.querySelectorAll('.nnc-dep, .nnc-puce').forEach(function (el) {
        el.classList.toggle('actif', el.getAttribute('data-dep') === code);
      });
      var p = svg.querySelector('#nnc-d' + code);
      if (p && sel) sel.setAttribute('d', p.getAttribute('d'));
      var villes = code === '75' ? [] : d.villes;
      var n = villes.length;
      var texte = code === '75'
        ? 'Les 20 arrondissements de Paris, du studio au grand appartement.'
        : 'Nous intervenons dans toutes les communes du département' + (n ? ', par exemple :' : '.');
      fiche.innerHTML =
        '<div class="nnc-fiche-sur">' + (d.grp === 'idf' ? 'Île-de-France' : 'Département voisin') + ' · ' + code + '</div>' +
        '<div class="nnc-fiche-titre">' + esc(d.nom) + '</div>' +
        '<p class="nnc-fiche-texte">' + texte + '</p>' +
        (n ? '<div class="nnc-fiche-villes">' + villes.slice(0, 8).map(function (v) {
          return '<a href="' + v[1] + '">' + esc(v[0]) + '</a>';
        }).join('') + (n > 8 ? '<span>+ ' + (n - 8) + '</span>' : '') + '</div>' : '') +
        '<a class="nnc-fiche-lien" href="' + d.href + '">Débarras ' + esc(d.nom) + ' <span aria-hidden="true">→</span></a>';
      fiche.classList.remove('change');
      void fiche.offsetWidth;
      fiche.classList.add('change');
    }

    /* ---------- bulle ---------- */
    function placerBulle(html, x, y) {
      var r = cadre.getBoundingClientRect();
      bulle.innerHTML = html;
      bulle.hidden = false;
      var bx2 = Math.max(70, Math.min(r.width - 70, x - r.left));
      bulle.style.left = bx2 + 'px';
      bulle.style.top = Math.max(44, y - r.top) + 'px';
    }
    function cacherBulle() { bulle.hidden = true; if (vise) { vise.classList.remove('vise'); vise = null; } }
    function bulleSur(el, html, ev) {
      if (ev && ev.clientX !== undefined && ev.pointerType !== 'touch' && !tactile) {
        placerBulle(html, ev.clientX, ev.clientY);
      } else {
        var r = el.getBoundingClientRect();
        placerBulle(html, r.left + r.width / 2, r.top + Math.min(r.height / 2, 20));
      }
    }

    svg.addEventListener('pointerdown', function (e) { tactile = e.pointerType === 'touch' || e.pointerType === 'pen'; }, { passive: true });

    svg.querySelectorAll('.nnc-dep').forEach(function (a) {
      var code = a.getAttribute('data-dep');
      var d = deps[code];
      var info = '<b>' + esc(d.nom) + '</b> (' + code + ')<small>' + (d.grp === 'idf' ? 'Île-de-France' : 'Département voisin') + '</small>';
      a.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') { montrer(code); bulleSur(a, info, e); } });
      a.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') cacherBulle(); });
      a.addEventListener('click', function (e) {
        if (tactile && actif !== code) { e.preventDefault(); montrer(code); bulleSur(a, info + '<small>Touchez encore pour ouvrir</small>'); }
      });
    });

    svg.querySelectorAll('.nnc-ville').forEach(function (a) {
      var code = a.getAttribute('data-dep');
      var nom = a.getAttribute('data-nom');
      var info = '<b>' + esc(nom) + '</b><small>' + esc(deps[code].nom) + '</small>';
      a.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse') return;
        montrer(code);
        if (vise) vise.classList.remove('vise');
        vise = a; a.classList.add('vise');
      });
      a.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') bulleSur(a, info, e); });
      a.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') cacherBulle(); });
      a.addEventListener('click', function (e) {
        if (tactile && vise !== a) {
          e.preventDefault();
          montrer(code);
          if (vise) vise.classList.remove('vise');
          vise = a; a.classList.add('vise');
          bulleSur(a, info + '<small>Touchez encore pour ouvrir</small>');
        }
      });
    });
    cadre.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') cacherBulle(); });

    root.querySelectorAll('.nnc-puce').forEach(function (a) {
      var code = a.getAttribute('data-dep');
      a.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') montrer(code); });
      a.addEventListener('focus', function () { montrer(code); });
    });

    /* ---------- apparition : depuis Paris vers l'extérieur ---------- */
    function rang(liste) {
      var t = liste.map(function (el) {
        var b = el.getBBox();
        return { el: el, d: Math.hypot(b.x + b.width / 2 - bx, b.y + b.height / 2 - by) };
      }).sort(function (a, b) { return a.d - b.d; });
      t.forEach(function (o, i) { o.el.style.setProperty('--i', i); });
    }
    try {
      rang([].slice.call(svg.querySelectorAll('.nnc-dep path')));
      rang([].slice.call(svg.querySelectorAll('.nnc-ville path')));
    } catch (e) { /* getBBox indisponible : apparition sans ordre */ }
    root.classList.add('nnc-pret');
    function visible() {
      root.classList.add('vu');
      setTimeout(function () { root.classList.add('fini'); }, 2200);
    }
    if (reduit && svg.pauseAnimations) svg.pauseAnimations();
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entrees) {
        entrees.forEach(function (en) {
          if (en.isIntersecting) visible();
          if (!reduit && svg.pauseAnimations) { if (en.isIntersecting) svg.unpauseAnimations(); else svg.pauseAnimations(); }
        });
      }, { threshold: 0.15 });
      io.observe(root);
    } else {
      visible();
    }
  }

  function demarrer() { document.querySelectorAll('[data-nnc]').forEach(init); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer);
  else demarrer();
})();
