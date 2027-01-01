/* Net & Net – comportement du site (menu, animations, galerie, formulaire de devis) */

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Pas d'effet de profondeur sur mobile (économise la batterie et évite les saccades)
    const isSmallScreen = window.matchMedia('(max-width: 767px)');

    // 0. Image de secours (intégrée) si une photo ne charge pas
    const FALLBACK_IMG = 'data:image/svg+xml;utf8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0D192E"/><stop offset="1" stop-color="#130D24"/></linearGradient>' +
      '<radialGradient id="r" cx="0.3" cy="0.25" r="0.7"><stop offset="0" stop-color="#00F5D4" stop-opacity="0.28"/><stop offset="1" stop-color="#00F5D4" stop-opacity="0"/></radialGradient></defs>' +
      '<rect width="800" height="600" fill="url(#g)"/><rect width="800" height="600" fill="url(#r)"/>' +
      '<g fill="none" stroke="#00F5D4" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" opacity="0.85">' +
      '<path d="M300 270 L400 180 L500 270"/><path d="M325 250 V325 H475 V250"/></g>' +
      '<text x="400" y="390" text-anchor="middle" font-family="Arial, sans-serif" font-size="34" font-weight="700" fill="#E2E8F0">Net &amp; Net</text>' +
      '<text x="400" y="428" text-anchor="middle" font-family="Arial, sans-serif" font-size="20" letter-spacing="5" fill="#00F5D4">DÉBARRAS &amp; NETTOYAGE</text></svg>');

    function applyImageFallback(img) {
      if (img && !img.dataset.fallback) {
        img.dataset.fallback = '1';
        img.removeAttribute('srcset');
        img.src = FALLBACK_IMG;
      }
    }
    document.addEventListener('error', e => {
      if (e.target && e.target.tagName === 'IMG') applyImageFallback(e.target);
    }, true);
    // Les images qui ont déjà échoué avant l'exécution du script
    function checkBrokenImages() {
      document.querySelectorAll('img').forEach(img => {
        if (img.complete && img.naturalWidth === 0 && img.src && !img.src.startsWith('data:')) applyImageFallback(img);
      });
    }

    // 3. Menu Mobile
    let mobileMenuOpen = false;
    function toggleMobileMenu() {
      mobileMenuOpen = !mobileMenuOpen;
      const menu = document.getElementById('mobile-menu');
      const l1 = document.getElementById('b-line-1');
      const l2 = document.getElementById('b-line-2');
      const l3 = document.getElementById('b-line-3');

      if (mobileMenuOpen) {
        menu.classList.remove('opacity-0', 'pointer-events-none');
        l1.style.transform = 'translateY(8px) rotate(45deg)';
        l2.style.opacity = '0';
        l3.style.transform = 'translateY(-8px) rotate(-45deg)';
      } else {
        menu.classList.add('opacity-0', 'pointer-events-none');
        l1.style.transform = '';
        l2.style.opacity = '1';
        l3.style.transform = '';
      }
    }

    // 4. Barre de progression, header, bouton « haut de page », parallaxe (une mise à jour par image affichée)
    let scrollTicking = false;
    function onScrollFrame() {
      scrollTicking = false;
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
      document.getElementById('scroll-progress').style.width = progress + '%';

      const headerContainer = document.getElementById('header-container');
      if (scrollTop > 40) {
        headerContainer.classList.add('glass-panel', 'shadow-[0_10px_40px_rgba(0,0,0,0.6)]', 'border', 'border-white/10');
      } else {
        headerContainer.classList.remove('glass-panel', 'shadow-[0_10px_40px_rgba(0,0,0,0.6)]', 'border', 'border-white/10');
      }

      const topBtn = document.getElementById('scroll-top-btn');
      if (scrollTop > 400) {
        topBtn.classList.remove('opacity-0', 'pointer-events-none', 'translate-y-3');
      } else {
        topBtn.classList.add('opacity-0', 'pointer-events-none', 'translate-y-3');
      }

      const heroVis = document.getElementById('hero-parallax');
      if (heroVis && !prefersReducedMotion && !isSmallScreen.matches && scrollTop < 900) {
        heroVis.style.transform = `translateY(${scrollTop * 0.08}px)`;
      }
    }
    window.addEventListener('scroll', () => {
      if (!scrollTicking) {
        scrollTicking = true;
        requestAnimationFrame(onScrollFrame);
      }
    }, { passive: true });

    // 5. Boîtes Interactives : Spotlight dynamique + Effet Tilt 3D au survol
    document.querySelectorAll('.spotlight-card').forEach(card => {
      card.addEventListener('mousemove', e => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        card.style.setProperty('--mouse-x', `${x}px`);
        card.style.setProperty('--mouse-y', `${y}px`);

        // Tilt 3D léger sur les cartes équipées de .tilt-card
        if (!prefersReducedMotion && card.classList.contains('tilt-card')) {
          const centerX = rect.width / 2;
          const centerY = rect.height / 2;
          const rotateX = ((y - centerY) / centerY) * -4.5;
          const rotateY = ((x - centerX) / centerX) * 4.5;
          card.style.transform = `perspective(900px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px)`;
        }
      });

      card.addEventListener('mouseleave', () => {
        if (card.classList.contains('tilt-card')) {
          card.style.transform = '';
        }
      });
    });

    // 6. Apparition & disparition au scroll (IntersectionObserver)
    let scrollObserver;
    function initScrollAnimations() {
      const nodes = document.querySelectorAll('.scroll-node');

      // Navigateur trop ancien : on affiche simplement tout
      if (!('IntersectionObserver' in window)) {
        nodes.forEach(n => n.classList.add('in-view'));
        return;
      }

      scrollObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          const el = entry.target;
          if (entry.isIntersecting) {
            el.classList.add('in-view');
            el.classList.remove('out-top');
            if (el.id === 'counters-section') animateCounters();
          } else {
            el.classList.remove('in-view');
            if (entry.boundingClientRect.top < 0) {
              el.classList.add('out-top');
            } else {
              el.classList.remove('out-top');
            }
          }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

      nodes.forEach(node => scrollObserver.observe(node));
    }

    // 7. Compteurs animés
    let countersAnimated = false;
    function animateCounters() {
      if (countersAnimated) return;
      countersAnimated = true;

      document.querySelectorAll('.counter-val').forEach(counter => {
        const target = parseInt(counter.dataset.target, 10);
        const prefix = counter.dataset.prefix || '';
        const suffix = counter.dataset.suffix || '';

        if (prefersReducedMotion) {
          counter.textContent = prefix + target + suffix;
          return;
        }

        let current = 0;
        const duration = 1500;
        const stepTime = 24;
        const steps = Math.ceil(duration / stepTime);
        const increment = target / steps;

        const timer = setInterval(() => {
          current += increment;
          if (current >= target) {
            current = target;
            clearInterval(timer);
          }
          counter.textContent = prefix + Math.round(current) + suffix;
        }, stepTime);
      });
    }

    // 8. Carrousel de témoignages interactif
    let currentSlide = 0;
    const track = document.getElementById('testimonial-track');
    const totalSlides = track ? track.children.length : 0;
    const dotsContainer = document.getElementById('testimonial-dots');

    if (dotsContainer && totalSlides > 0) {
      for (let i = 0; i < totalSlides; i++) {
        const dot = document.createElement('button');
        dot.setAttribute('aria-label', `Avis ${i + 1}`);
        dot.className = `h-2.5 rounded-full transition-all duration-300 ${i === 0 ? 'w-8 bg-cyber-cyan' : 'w-2.5 bg-white/20 hover:bg-white/40'}`;
        dot.onclick = () => goToSlide(i);
        dotsContainer.appendChild(dot);
      }
    }

    function updateCarousel() {
      if (!track) return;
      track.style.transform = `translateX(-${currentSlide * 100}%)`;
      if (!dotsContainer) return;
      Array.from(dotsContainer.children).forEach((dot, index) => {
        if (index === currentSlide) {
          dot.className = 'h-2.5 w-8 rounded-full bg-cyber-cyan transition-all duration-300 shadow-[0_0_10px_rgba(0,245,212,0.6)]';
        } else {
          dot.className = 'h-2.5 w-2.5 rounded-full bg-white/20 hover:bg-white/40 transition-all duration-300';
        }
      });
    }

    function goToSlide(idx) {
      currentSlide = idx;
      updateCarousel();
    }

    function nextTestimonial() {
      currentSlide = (currentSlide + 1) % totalSlides;
      updateCarousel();
    }

    function prevTestimonial() {
      currentSlide = (currentSlide - 1 + totalSlides) % totalSlides;
      updateCarousel();
    }

    // Défilement automatique (désactivé si l'utilisateur préfère réduire les animations)
    // Pause quand la souris ou le clavier est sur un avis, pour laisser le temps de le lire
    let carouselPaused = false;
    if (track) {
      const zone = track.closest('.relative') || track;
      zone.addEventListener('mouseenter', () => { carouselPaused = true; });
      zone.addEventListener('mouseleave', () => { carouselPaused = false; });
      zone.addEventListener('focusin', () => { carouselPaused = true; });
      zone.addEventListener('focusout', () => { carouselPaused = false; });
    }
    if (!prefersReducedMotion && totalSlides > 1) {
      setInterval(() => { if (!carouselPaused && !document.hidden) nextTestimonial(); }, 6500);
    }

    // 9. Lightbox Galerie
    function openLightbox(cardEl) {
      const img = cardEl.querySelector('img');
      const title = cardEl.querySelector('span');
      const lb = document.getElementById('lightbox');
      const lbImg = document.getElementById('lightbox-img');
      lbImg.removeAttribute('data-fallback');
      lbImg.src = img.currentSrc || img.src;
      lbImg.alt = img.alt || 'Agrandissement';
      document.getElementById('lightbox-caption').textContent = title ? title.textContent : '';
      lb.classList.remove('hidden');
      lb.classList.add('flex');
    }

    function closeLightbox() {
      const lb = document.getElementById('lightbox');
      lb.classList.add('hidden');
      lb.classList.remove('flex');
    }

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeLightbox();
    });

    // Galerie accessible au clavier (Entrée / Espace)
    document.querySelectorAll('.spotlight-card[onclick^="openLightbox"]').forEach(card => {
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openLightbox(card);
        }
      });
    });

    const quoteForm = document.getElementById('quote-form');
    function showFieldsError(message) {
      document.getElementById('err-fields-text').textContent = message;
      document.getElementById('err-fields').classList.remove('hidden');
    }
    function hideFieldsError() {
      document.getElementById('err-fields').classList.add('hidden');
    }

    if (quoteForm) {
      // Champ « Société » affiché seulement pour les professionnels
      document.querySelectorAll('input[name="profil"]').forEach(r => r.addEventListener('change', () => {
        const pro = document.querySelector('input[name="profil"]:checked');
        const w = document.getElementById('f-societe-wrap');
        if (w) w.classList.toggle('hidden', !(pro && pro.value === 'Professionnel'));
      }));
      const requiredIds = ['f-nom', 'f-tel', 'f-email', 'f-ville', 'f-type'];

      // L'erreur disparaît dès que l'utilisateur corrige un champ
      requiredIds.concat('f-date').forEach(id => {
        const el = document.getElementById(id);
        const clear = () => {
          el.classList.remove('input-error');
          el.removeAttribute('aria-invalid');
          el.removeAttribute('aria-describedby');
          document.getElementById(id + '-error')?.remove();
          if (!quoteForm.querySelector('.input-error')) hideFieldsError();
        };
        el.addEventListener('input', clear);
        el.addEventListener('change', clear);
      });

      const draft = document.getElementById('draft');
      const panel = document.getElementById('mail-panel');
      quoteForm.addEventListener('input', () => panel.hidden = true);
      document.getElementById('copy-mail').onclick = async function () {
        draft.focus();
        draft.select();
        try {
          await navigator.clipboard.writeText(draft.value);
          this.textContent = 'Texte copié';
        } catch {
          this.textContent = 'Copiez le texte sélectionné';
        }
      };
      quoteForm.addEventListener('submit', function (e) {
        e.preventDefault();
        // --- Validation ---
        let isValid = true;
        let fieldsMessage = "Veuillez remplir tous les champs obligatoires marqués d'un astérisque (*).";

        requiredIds.forEach(id => {
          const input = document.getElementById(id);
          if (!input.value.trim()) {
            isValid = false;
            input.classList.add('input-error');
          } else {
            input.classList.remove('input-error');
          }
        });

        if (isValid) {
          const emailInput = document.getElementById('f-email');
          const telInput = document.getElementById('f-tel');
          const telDigits = telInput.value.replace(/\D/g, '');
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailInput.value.trim())) {
            isValid = false;
            emailInput.classList.add('input-error');
            fieldsMessage = 'Veuillez saisir une adresse email valide.';
          } else if (telDigits.length < 9 || telDigits.length > 15) {
            isValid = false;
            telInput.classList.add('input-error');
            fieldsMessage = 'Veuillez saisir un numéro de téléphone valide.';
          }
        }

        if (isValid) {
          const df = document.getElementById('f-date');
          if (df && df.value && df.min && df.value < df.min) {
            isValid = false;
            df.classList.add('input-error');
            fieldsMessage = 'La date souhaitée ne peut pas être dans le passé.';
          }
        }

        if (isValid) {
          hideFieldsError();
        } else {
          showFieldsError(fieldsMessage);
          const invalid = quoteForm.querySelectorAll('.input-error');
          invalid.forEach(field => {
            const id = field.id + '-error';
            let hint = document.getElementById(id);
            if (!hint) {
              hint = document.createElement('p');
              hint.className = 'text-sm text-cyber-coral mt-2';
              hint.id = id;
              field.after(hint);
            }
            hint.textContent = field.value.trim() ? fieldsMessage : 'Ce champ est obligatoire.';
            field.setAttribute('aria-invalid', 'true');
            field.setAttribute('aria-describedby', id);
          });
          invalid[0].focus({preventScroll: true});
          invalid[0].scrollIntoView({block: 'center'});
        }

        if (!isValid) return;
        const field = id => document.getElementById('f-' + id).value.trim();
        const profile = quoteForm.elements.profil.value;
        const date = field('date').split('-').reverse().join('/');
        const lines = [
          'Bonjour,', '', 'Je souhaite un devis pour la prestation suivante.',
          'Prestation : ' + field('type'), 'Ville : ' + field('ville'),
          field('surf') && 'Surface : ' + field('surf') + ' m²',
          date && 'Date souhaitée : ' + date,
          document.getElementById('f-flex').checked && 'Date flexible',
          field('msg') && '\n' + field('msg'), '\n' + profile,
          profile === 'Professionnel' && field('societe'),
          field('nom'), field('tel'), field('email')
        ];
        draft.value = lines.filter(Boolean).join('\n');
        document.getElementById('copy-mail').textContent = 'Copier le texte';
        panel.hidden = false;
        panel.scrollIntoView({block: 'nearest'});
        const link = 'mailto:contact@net-et-net.fr?subject=Demande%20de%20devis&body=' +
          encodeURIComponent(draft.value.replace(/\n/g, '\r\n'));
        const help = document.getElementById('mail-help');
        if (link.length > 1900) {
          help.textContent = 'Votre message est long. Copiez le texte complet et envoyez-le à';
          return;
        }
        help.textContent = 'Confirmez l’envoi dans votre messagerie. Si elle ne s’ouvre pas, copiez le texte et envoyez-le à';
        window.location.href = link;
      });
    }

    // Pré-remplissage de la ville depuis les pages locales (ex. /devis/?ville=Créteil)
    function prefillFromUrl() {
      try {
        const estimate = typeof nnEstimate === 'string' ? nnEstimate : '';
        const q = new URLSearchParams(estimate || location.search);
        if (estimate) nnEstimate = '';
        const ville = (q.get('ville') || '').slice(0, 80);
        const field = document.getElementById('f-ville');
        if (ville && field && !field.value) field.value = ville;

        // Données venant de l'estimateur (/estimation/) : type, surface et résumé
        const type = (q.get('type') || '').slice(0, 80);
        const sel = document.getElementById('f-type');
        if (type && sel && !sel.value) {
          Array.from(sel.options).forEach(o => { if (o.text === type) sel.value = o.value || o.text; });
        }
        const surf = (q.get('surface') || '').replace(/[^0-9.,]/g, '').slice(0, 6);
        const surfField = document.getElementById('f-surf');
        if (surf && surfField && !surfField.value) surfField.value = surf;
        const dateParam = (q.get('date') || '').slice(0, 10);
        const dateField = document.getElementById('f-date');
        if (dateField) {
          const t = new Date(); t.setMinutes(t.getMinutes() - t.getTimezoneOffset());
          dateField.min = t.toISOString().slice(0, 10);
          if (/^\d{4}-\d{2}-\d{2}$/.test(dateParam) && dateParam >= dateField.min && !dateField.value) dateField.value = dateParam;
        }
        const flexField = document.getElementById('f-flex');
        if (flexField && q.get('flex') === '1') flexField.checked = true;
        const note = (q.get('note') || '').slice(0, 400);
        const msg = document.getElementById('f-msg');
        if (note && msg && !msg.value) {
          msg.value = note;
          if (estimate) {
            const intro = document.getElementById('quote-intro');
            intro.textContent = 'Estimation reprise. Vérifiez les informations et complétez vos coordonnées.';
          }
        }
      } catch (e) { /* sans importance */ }
    }

    // ===== Démarrage : dès que la page est construite, sans attendre les photos =====
    if ('IntersectionObserver' in window && !prefersReducedMotion) {
      document.querySelectorAll('.counter-val').forEach(c => { c.textContent = '0'; });
    }
    initScrollAnimations();
    onScrollFrame();
    prefillFromUrl();
    window.addEventListener('load', checkBrokenImages);
    setTimeout(checkBrokenImages, 4000);

/* ===== Mode jour / nuit (soleil / lune) — choix gardé dans le navigateur ===== */
(function () {
  function appliquer(jour) {
    document.documentElement.classList.toggle('jour', jour);
    document.querySelectorAll('.nn-theme-btn').forEach(function (b) {
      b.setAttribute('aria-label', jour ? 'Passer en mode nuit' : 'Passer en mode jour');
      b.setAttribute('aria-pressed', jour ? 'true' : 'false');
    });
  }
  function init() {
    appliquer(document.documentElement.classList.contains('jour'));
    document.querySelectorAll('.nn-theme-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        var jour = !document.documentElement.classList.contains('jour');
        try { localStorage.setItem('nnTheme', jour ? 'jour' : 'nuit'); } catch (e) { /* navigation privée */ }
        appliquer(jour);
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

/* Badges WhatsApp / e-mail : au doigt, 1er appui = le badge sort, 2e appui = ouvre */
(function () {
  function init() {
    document.querySelectorAll('.nn-dock').forEach(function (b) {
      var t;
      b.addEventListener('touchstart', function (e) {
        if (!b.classList.contains('nn-sorti')) {
          e.preventDefault();
          document.querySelectorAll('.nn-dock.nn-sorti').forEach(function (x) { x.classList.remove('nn-sorti'); });
          b.classList.add('nn-sorti');
          clearTimeout(t); t = setTimeout(function () { b.classList.remove('nn-sorti'); }, 4000);
        }
      }, { passive: false });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
