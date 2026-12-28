/* =====================================================================
   VISYBLE ONE — SCRIPTS
   ---------------------------------------------------------------------
   Aufbau (Reihenfolge = Reihenfolge der Sections auf der Seite):

     00  GLOBAL    Basis, gemeinsame Helfer
     01  GLOBAL    Lenis Smooth Scroll
     02  GLOBAL    Fade-Ins
     10  NAVBAR    Glas-Refraktion
     11  NAVBAR    MOBILES PANEL (UNTER 992px)
     20  HERO      Frame Full Bleed
     30  SERVICE   Bento-Video (Lazy Load)
     31  SERVICE   Licht vom Video
     32  SERVICE   Regler (fuenf Stufen, Dose auf Canvas)
     40  WORKFLOW  Gemeinsame Basis
     41  WORKFLOW  Horizontaler Track (ab Desktop)
     42  WORKFLOW  Scroll Stack (ab Tablet)
     43  WORKFLOW  Wave-Galerie (WebGL, CSS sticky)
     50  ABOUT     Titel-Stack + Wort-Reveal
     55  REFERENZEN Clip, Glas, Showcase (ohne Pin, CSS sticky)
     60  PRICING   Electric Border
     70  FAQ       Hover-Logik
     80  CONTACT   Fill-State
     81  CONTACT   Marbles Parallax
     82  CONTACT   Funnel (eine Frage pro Schritt)

   Zwei Bloecke sind an ihre Position gebunden:
     01 muss frueh laufen   — konfiguriert ScrollTrigger, bevor Trigger entstehen
     99 muss zuletzt laufen — ein einziger Refresh, wenn alles registriert ist

   Erwartet vor sich: gsap, ScrollTrigger, lenis.
   Jeder Block beginnt mit seinen Stellschrauben.
   ---------------------------------------------------------------------
   STAND 31.08. — ZUSAMMENFUEHRUNG ZWEIER DIVERGIERTER FASSUNGEN

   Das Repo (Cloudflare, ?v=3) und die Arbeitsdatei waren auseinander-
   gelaufen: jede Seite hatte Aenderungen, die der anderen fehlten.
   Kein Konflikt — die Aenderungen lagen in getrennten Bloecken.

   Aus dem Repo uebernommen (war live, fehlte in der Arbeitsdatei):
     50  pinType: 'transform'  — der iOS-Momentum-Fix
     50  letzter Titel bleibt bis zum Loesen des Pins stehen

   Aus der Arbeitsdatei uebernommen (war NICHT live):
     02  Fade-Ins im Apple-Stil (10px/expo.out) + will-change-Freigabe
     20  resize per requestAnimationFrame gedrosselt
     60  EIN gemeinsamer IntersectionObserver statt einem pro Karte
         -> auf Touch konnten zwei Canvas-rAF-Loops parallel laufen

   OFFEN, bewusst NICHT geaendert:
     50  invalidateOnRefresh steht weiterhin auf beiden Triggern.
         Siehe Notiz dort — Entfernen aendert Verhalten und braucht
         eine Messung am Geraet, keinen Blindschuss.
   ===================================================================== */
(function () {
  'use strict';

  /* ===================================================================
     00  GLOBAL — BASIS
     Diese Zeilen standen vorher ueber mehrere Bloecke verteilt.
     registerPlugin lief fuenfmal, ScrollTrigger.config zweimal — und
     der zweite Aufruf lag hinter fonts.ready, also nach dem Registrieren
     der ersten Trigger.
     =================================================================== */

  var REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var GS = !!(window.gsap && window.ScrollTrigger);

  if (GS) {
    gsap.registerPlugin(ScrollTrigger);
    /* Touch: das Ein- und Ausfahren der URL-Leiste aendert die
       window-Hoehe. Ohne das wuerde jede Aenderung die Pin-Laenge mitten
       im Scrollen neu berechnen -> Sprung.
       MUSS laufen, bevor der erste Trigger registriert wird. */
    ScrollTrigger.config({ ignoreMobileResize: true });
  }

  /* ---------- 00.1  Kurzschreibweisen ---------- */

  function mm(q) { return window.matchMedia(q); }
  function qs(s, c) { return (c || document).querySelector(s); }
  function qsa(s, c) {
    return Array.prototype.slice.call((c || document).querySelectorAll(s));
  }
  function on(el, events, fn) {
    events.split(' ').forEach(function (e) { el.addEventListener(e, fn); });
  }

  /* ---------- 00.2  Warten auf die Schriften ----------
     Alles, was Geometrie misst, muss darauf warten — sonst wird auf
     falschen Breiten und Hoehen gerechnet. Dafuer gab es vorher fuenf
     verschiedene Varianten im Code. */

  var fontsReady = (document.fonts && document.fonts.ready)
    ? document.fonts.ready
    : new Promise(function (res) {
        if (document.readyState === 'complete') res();
        else window.addEventListener('load', res);
      });

  function onFonts(fn) { fontsReady.then(fn); }

  /* ---------- 00.3  Breakpoint-Schalter ----------
     Fuehrt fn bei jedem Wechsel erneut aus. Ersetzt das doppelte
     addEventListener/addListener-Muster in den Workflow-Bloecken. */

  function onBreakpoint(query, fn) {
    var q = mm(query);
    if (q.addEventListener) q.addEventListener('change', fn);
    else q.addListener(fn);
    return q;
  }

   /* ===================================================================
     01  GLOBAL — LENIS SMOOTH SCROLL
     =================================================================== */
  (function () {
    if (REDUCE || !window.Lenis || !GS) return;

    /* Stellschraube: lerp = Anteil der Reststrecke pro Frame.
         0.10  spuerbares Nachziehen
         0.18  Kante des Radklicks weg, Bewegung endet mit dem Rad  <- aktuell
         0.24  direkter
         ~0.30 das Stufige kehrt zurueck */
    var lenis = new Lenis({
      lerp: 0.18,
      wheelMultiplier: 1,
      syncTouch: false,        // Touch bleibt nativ, iOS hat eigenes Momentum
      orientation: 'vertical'
    });

    // Ein Renderloop statt zwei = keine Konkurrenz um den Frame
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);

    // Anker-Links durch Lenis statt nativ, sonst springt es hart
    qsa('a[href^="#"]').forEach(function (link) {
      link.addEventListener('click', function (e) {
        var target = link.getAttribute('href');
        if (!target || target === '#') return;
        e.preventDefault();
         lenis.scrollTo(target, { offset: 0, duration: 0.9 });

        /* Skip-Link (data-skip-lenis im Designer gesetzt): preventDefault
           oben verhindert, dass der Browser den Fokus auf das Sprungziel
           setzt — bei einem normalen Anker-Link ist das egal, beim
           Skip-Link aber sein einziger Zweck. Ohne das hier wuerde die
           Seite zwar scrollen, der naechste Tab wuerde aber wieder in
           der Navbar landen statt im Inhalt.
           Das Ziel (Hero-Section) traegt tabindex="-1": fokussierbar per
           JS, aber nicht Teil der normalen Tab-Reihenfolge. */
        if (link.hasAttribute('data-skip-lenis')) {
          var target_el = document.querySelector(target);
          if (target_el) target_el.focus({ preventScroll: true });
        }
      });
    });

    window.lenis = lenis;
  })();

        /* ===================================================================
     02  GLOBAL — FADE-INS
     Der Startzustand (opacity 0) haengt an html.fade-ready, das ein
     Inline-Script im Head sofort setzt. Faellt JS aus, wird die Klasse
     nie gesetzt und nichts ist unsichtbar — kein Blackout-Risiko.

     Apple-Stil statt "Hochfahren". Kurzer Weg (10px), expo.out — die
     Bewegung endet fast unmerklich statt sichtbar auszurollen. Trigger
     frueh (top 92%), damit nichts aufploppt, was laengst im Bild ist.
     will-change wird nach der Animation zurueckgenommen: sonst bleiben
     Hero und alle Section-Header dauerhaft eigene Compositing-Ebenen.

     GEAENDERT 18.09. — HERO LAEUFT NICHT MEHR IN onFonts:
     Hero und CTAs warteten auf document.fonts.ready. Dieser Block misst
     aber keine Geometrie — er wartete ohne Gegenleistung. Die H1 ist das
     groesste Textelement above the fold und damit LCP-Kandidat; sie stand
     bis zum Schriftenladen auf opacity:0, zusaetzlich zu den vier
     Scripts, die davor durchlaufen. Jede Millisekunde hier zaehlt 1:1
     auf LCP.
     Die Section-Header BLEIBEN in onFonts: deren ScrollTrigger rechnen
     auf Positionen, die sich mit der Schrift noch verschieben.

     GEAENDERT 15.09. — HERO-CTA, ZWEITER DURCHGANG:
     Der scale-Pop mit back.out ist RAUS. Begruendung, nicht Geschmack:
     Apple setzt Springs auf REAKTIONEN — Tap, Toggle, Popover — also
     dort, wo der Nutzer etwas ausgeloest hat und die Oberflaeche
     antwortet. Ein Element, das beim Laden von selbst heranzoomt und
     nachfedert, ist die Keynote-Geste, nicht die iOS-Geste. Das laesst
     sich ueber den Overshoot-Wert nicht retten: 3 % oder 10 % aendern
     die Staerke, nicht die Lesart.
     Dazu kommt ein technisches Argument: der Button skaliert samt Text.
     Der wird einmal gerastert und dann hochgezogen — auf Mobile, wo die
     CTAs breit sind, ist genau das die sichtbare Unschaerfe.

     Fuer AUFTRITTE verwendet Apple opacity plus einen sehr kurzen
     Positionsversatz, ohne Overshoot. Genau das, was Hero und Header
     hier schon tun — die CTAs laufen jetzt in derselben Familie, nur
     leicht versetzt, statt eine eigene Show zu machen.

     Die scale-Geste ist damit FREI fuer das, wofuer sie gedacht ist:
     Tap-Feedback auf :active. Separater Schritt, noch nicht gebaut.

     VORAUSSETZUNG unveraendert: .button-primary und .pricing-card-btn
     duerfen KEIN transition-property:all tragen (im Designer am 15.09.
     auf die Hover-Properties eingegrenzt). Mit "all" interpoliert der
     Browser jeden GSAP-Frame ein zweites Mal ueber 800ms bzw. 220ms.
     =================================================================== */
  (function () {
    if (!GS) {
      document.documentElement.classList.remove('fade-ready');
      return;
    }
    if (REDUCE) return;

    /* ---------- Stellschrauben: Hero-CTA ---------- */
    var CTA_DELAY   = 0.40,   // nachdem die Hero-Zeilen stehen
        CTA_STAGGER = 0.06,
        CTA_FADE    = 0.5,    // opacity — kuerzer als die Bewegung
        CTA_MOVE    = 0.9,    // y, laeuft weich aus
        CTA_Y       = 8;      // Weg in px. Mehr liest sich als "faehrt ein"

    function releaseWillChange() {
      this.targets().forEach(function (el) {
        el.style.willChange = 'auto';
      });
    }

    /* ---------- Hero: startet mit dem DOM, nicht mit den Fonts ---------- */
    function heroIn() {
      // Hero: kein ScrollTrigger, liegt above the fold
      var hero = qsa('[data-fade="hero"]');
      if (hero.length) {
        gsap.fromTo(hero,
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 1.4, ease: 'expo.out',
            stagger: 0.07, delay: 0.15, onComplete: releaseWillChange });
      }

      /* Hero-CTAs. Zwei Tweens, weil opacity kuerzer laufen muss als die
         Bewegung — der Button steht sichtbar, waehrend er die letzten
         Pixel noch zurueckleg. Ein einzelner Tween muesste beiden
         dieselbe Dauer aufzwingen. */
      var cta = qsa('[data-fade="cta"]');
      if (cta.length) {
        gsap.fromTo(cta,
          { opacity: 0 },
          { opacity: 1, duration: CTA_FADE, ease: 'power2.out',
            stagger: CTA_STAGGER, delay: CTA_DELAY });

        gsap.fromTo(cta,
          { y: CTA_Y },
          { y: 0, duration: CTA_MOVE, ease: 'expo.out',
            stagger: CTA_STAGGER, delay: CTA_DELAY,
            onComplete: releaseWillChange });
      }
    }

    /* readyState-Abfrage statt reinem Listener: das Script laeuft im
       Footer, DOMContentLoaded kann je nach Cache bereits durch sein —
       ein Listener wuerde dann nie feuern und der Hero bliebe unsichtbar. */
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', heroIn);
    } else {
      heroIn();
    }

    /* ---------- Section-Header: brauchen die Schriftmasse ---------- */
    onFonts(function () {
      // Section-Header: direkte Kinder staffeln (Label -> Titel)
      qsa('[data-fade="header"]').forEach(function (header) {
        gsap.fromTo(header.children,
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out', stagger: 0.06,
            onComplete: releaseWillChange,
            scrollTrigger: { trigger: header, start: 'top 92%', once: true } });
      });
    });
  })();
   

/* ===================================================================
     10  NAVBAR — GLAS-REFRAKTION
     SVG-Filter in backdrop-filter kann NUR Chromium. Safari und Firefox
     behalten das Milchglas aus dem Designer.

     NUR AB DESKTOP (≥992px). Unter 992px klappt die Navbar zum Burger um,
     die Kapsel wird dann zum hohen Panel — der Radius-Sonderfall dabei war
     die einzige Ursache fuer die Rundungs-Klimmzuege hier drin. Auf der
     schmalen mobilen Bar ist die Brechung ohnehin kaum wahrnehmbar, und
     ohne sie sehen Bar und aufgeklapptes Panel garantiert gleich aus.

     Die Displacement-Map wird per Canvas als echte NORMAL-MAP berechnet,
     nicht aus SVG-Verlaeufen. Grund: der Verlaufs-Ansatz aus React Bits
     schreibt ueberhaupt kein Gruen, der Filter liest die vertikale
     Verschiebung aber aus dem Gruen-Kanal. Ergebnis war G=0 am ganzen
     Rand, also oben UND unten dieselbe Richtung — die Flaeche wurde
     verschoben statt gewoelbt und wirkte flach. Hier bekommt jedes Pixel
     die Richtung SENKRECHT zur Kontur, in den Ecken also radial.
     =================================================================== */
  (function () {
    var capsule = qs('.navbar-logo-left-container');
    if (!capsule) return;

    /* ---------- Stellschrauben ---------- */
    var EDGE_PX = 18,    // Breite der Brechungszone in px, vom Rand nach innen
        GAMMA   = 2.0,   // Kruemmung des Randprofils. Regler fuer "rund"
                         // statt "abgeschraegt":
                         //   1.0 = linear, liest sich als Fase
                         //   2.0 = gewoelbt, Brechung sammelt sich am Rand
                         //   3.0 = sehr eng am Rand konzentriert
        SCALE   = -55,   // Staerke der Brechung, negativ = nach innen
        R_OFF   = 0,     // chromatische Aberration je Kanal
        G_OFF   = 3,
        B_OFF   = 6,
        SMOOTH  = 0.8,   // Nachglaettung gegen 8-Bit-Stufen im Verlauf
        EXTRA_BLUR = 4,  // Lesbarkeit der Links
        SAT     = 1.4,
        DEBOUNCE_MS = 120;

    var FID = 'nav-glass-filter';

    /* ---------- Unterstuetzung pruefen ---------- */
    function supported() {
      var ua = navigator.userAgent;
      if ((/Safari/.test(ua) && !/Chrome/.test(ua)) || /Firefox/.test(ua)) return false;
      var probe = document.createElement('div');
      probe.style.backdropFilter = 'url(#probe)';
      return probe.style.backdropFilter !== '';
    }
    if (!supported()) return;

    /* ---------- Filter aufbauen ----------
       Drei feDisplacementMap-Durchlaeufe verschieben R, G und B minimal
       unterschiedlich — daher der Farbsaum an der Kante. */
    function buildFilter() {
      function disp(k) {
        return '<feDisplacementMap id="' + FID + '-' + k + '" in="SourceGraphic" ' +
               'in2="map" xChannelSelector="R" yChannelSelector="G" result="d' + k + '"/>';
      }
      function keep(k, matrix) {
        return '<feColorMatrix in="d' + k + '" type="matrix" result="c' + k +
               '" values="' + matrix + '"/>';
      }

      var holder = document.createElement('div');
      holder.setAttribute('aria-hidden', 'true');
      holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
      holder.innerHTML =
        '<svg xmlns="http://www.w3.org/2000/svg"><defs><filter id="' + FID +
        '" color-interpolation-filters="sRGB" x="0%" y="0%" width="100%" height="100%">' +
        '<feImage id="' + FID + '-map" x="0" y="0" width="100%" height="100%" ' +
        'preserveAspectRatio="none" result="map"/>' +
        disp('R') + keep('R', '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0') +
        disp('G') + keep('G', '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0') +
        disp('B') + keep('B', '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0') +
        '<feBlend in="cR" in2="cG" mode="screen" result="rg"/>' +
        '<feBlend in="rg" in2="cB" mode="screen" result="out"/>' +
        '<feGaussianBlur in="out" stdDeviation="' + SMOOTH + '"/>' +
        '</filter></defs></svg>';
      document.body.appendChild(holder);

      [['R', R_OFF], ['G', G_OFF], ['B', B_OFF]].forEach(function (c) {
        var el = document.getElementById(FID + '-' + c[0]);
        if (el) el.setAttribute('scale', String(SCALE + c[1]));
      });
    }

    /* ---------- Eckenradius ----------
       Nicht als h/2 annehmen: der Designer setzt 999px, wirksam ist aber
       hoechstens die halbe kurze Seite. */
    function cornerRadius(w, h) {
      var raw = parseFloat(getComputedStyle(capsule).borderTopLeftRadius) || 0;
      return Math.max(0, Math.min(raw, w / 2, h / 2));
    }

    /* ---------- Normal-Map bauen ----------
       Kodierung: 128 = keine Verschiebung. Rot traegt die horizontale,
       Gruen die vertikale Komponente der Flaechennormale.
       feDisplacementMap rechnet: Versatz = scale * (Kanalwert - 0.5).
       Am oberen Rand entsteht dadurch ein negativer, am unteren ein
       positiver Y-Wert — gegenlaeufig, also Woelbung statt Verschiebung. */
    var mapCanvas = document.createElement('canvas');
    var mapCtx = mapCanvas.getContext('2d');

    function buildMap(w, h, rad) {
      mapCanvas.width = w;
      mapCanvas.height = h;

      var img = mapCtx.createImageData(w, h);
      var data = img.data;
      var band = Math.min(EDGE_PX, rad) || 1;   // Band nie breiter als der Radius

      /* Das um den Radius eingerueckte Rechteck. Der naechste Punkt darauf
         liefert die Richtung senkrecht zur Kontur: an den geraden Seiten
         steht er direkt gegenueber, in den Ecken faellt er auf den
         Eckmittelpunkt — dadurch werden die Normalen dort radial und die
         Rundung stimmt von selbst. */
      var ix0 = rad, ix1 = w - rad, iy0 = rad, iy1 = h - rad;

      for (var y = 0; y < h; y++) {
        for (var x = 0; x < w; x++) {
          var px = x + 0.5, py = y + 0.5;

          var cx = px < ix0 ? ix0 : (px > ix1 ? ix1 : px);
          var cy = py < iy0 ? iy0 : (py > iy1 ? iy1 : py);
          var vx = px - cx, vy = py - cy;
          var len = Math.sqrt(vx * vx + vy * vy);

          var depth = rad - len;      // Abstand zur Kontur, innen positiv
          var nx = 0, ny = 0, m = 0;

          if (depth > 0) {
            if (len > 0.0001) { nx = vx / len; ny = vy / len; }
            var a = depth / band;     // 0 direkt am Rand, 1 am Bandende
            /* Potenzkurve statt linearer Rampe. Bei GAMMA 2 laeuft der
               Wert am Bandende mit Steigung 0 aus — kein sichtbarer
               Absatz zwischen Zone und ruhiger Mitte. */
            if (a < 1) m = Math.pow(1 - a, GAMMA);
          }

          var i = (y * w + x) * 4;
          data[i]     = 128 + nx * m * 127;
          data[i + 1] = 128 + ny * m * 127;
          data[i + 2] = 128;          // Blau ungenutzt, neutral halten
          data[i + 3] = 255;
        }
      }

      mapCtx.putImageData(img, 0, 0);
      return mapCanvas.toDataURL();
    }

    /* ---------- Anwenden ---------- */
    buildFilter();
    var feMap = document.getElementById(FID + '-map');

    var PLAIN = 'blur(' + EXTRA_BLUR + 'px) saturate(' + SAT + ')';
    var FULL  = 'url(#' + FID + ') ' + PLAIN;

    var lastW = 0, lastH = 0, lastR = -1, timer = null;

    function rebuild() {
      var rect = capsule.getBoundingClientRect();
      var w = Math.round(rect.width), h = Math.round(rect.height);
      if (!w || !h) return;
      var rad = cornerRadius(w, h);

      if (w !== lastW || h !== lastH || rad !== lastR) {
        lastW = w; lastH = h; lastR = rad;
        feMap.setAttribute('href', buildMap(w, h, rad));
      }
      capsule.style.backdropFilter = FULL;
    }

    /* Waehrend einer Groessenaenderung wuerde feImage die alte Map auf die
       neue Flaeche STRECKEN — die Brechung liefe kurz ueber alles. Deshalb
       auf reines Milchglas zuruecknehmen und einmal nachrechnen, sobald
       es steht. Die Map ist eine Canvas-Rechnung ueber w*h Pixel, pro
       Frame waere sie zu teuer. */
    function schedule() {
      if (!DESKTOP.matches) return;
      capsule.style.backdropFilter = PLAIN;
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () { timer = null; rebuild(); }, DEBOUNCE_MS);
    }

    /* ---------- Breakpoint-Schalter ----------
       Unter 992px die Inline-Werte komplett raeumen, damit wieder der
       Designer-Wert der Klasse greift. */
    function apply() {
      if (timer) { clearTimeout(timer); timer = null; }
      if (!DESKTOP.matches) {
        capsule.style.removeProperty('backdrop-filter');
        capsule.classList.remove('is-refracted');
        lastW = lastH = 0; lastR = -1;
        return;
      }
      rebuild();
      /* Die Klasse senkt im CSS die Hintergrunddeckkraft — ein zu
         deckender Hintergrund wuerde die Brechung ueberdecken. */
      capsule.classList.add('is-refracted');
    }

    var DESKTOP = onBreakpoint('(min-width: 992px)', apply);
    apply();

    if (window.ResizeObserver) new ResizeObserver(schedule).observe(capsule);
    else window.addEventListener('resize', schedule);
  })();

   /* ===================================================================
     11  NAVBAR — MOBILES PANEL (UNTER 992px)
     Webflows Dropdown wird hier ersetzt, nicht ueberredet. Zwei Versuche,
     es umzubiegen, sind gescheitert: nimmt man dem Overlay die absolute
     Position, misst Webflows Navbar-JS seine Hoehe gegen eine Box, die
     sich durch das eigene Ergebnis veraendert — die Kapsel blaeht sich auf.
     Laesst man es absolut, sind es zwei getrennte Glasflaechen mit
     sichtbarer Naht. Deshalb: eigenes Panel IN der Kapsel, eigener Toggle.
     Die Liste wird VERSCHOBEN, nicht kopiert — dadurch bleiben die
     Anker-Listener aus Block 01 an denselben Knoten haengen.
     =================================================================== */
  (function () {
    var capsule = qs('.navbar-logo-left-container');
    if (!capsule) return;

    var row    = qs('.navbar-wrapper', capsule);
    var list   = qs('.nav-menu-two', capsule);
    var button = qs('.w-nav-button', capsule);
    if (!row || !list || !button) return;

    /* Webflows eigenen Klick-Handler abhaengen: ein Klon traegt keine
       gebundenen Listener. Ohne das liefen zwei Zustaende parallel —
       Webflows verstecktes Overlay und unser Panel — und der Burger
       waere nach dem ersten Wechsel dauerhaft verdreht. */
    var fresh = button.cloneNode(true);
    button.parentNode.replaceChild(fresh, button);
    button = fresh;
    button.setAttribute('aria-expanded', 'false');

    /* Panel als Geschwister DIREKT NACH der Logo-Zeile, damit es im
       Fluss der Kapsel liegt und ihre Hoehe mitzieht. */
    var panel = document.createElement('div');
    panel.className = 'nav-panel';
    var inner = document.createElement('div');
    inner.className = 'nav-panel-inner';
    panel.appendChild(inner);
    row.parentNode.insertBefore(panel, row.nextSibling);

    var home = list.parentNode;      // Rueckweg fuer Desktop
    var isOpen = false;

    function setOpen(state) {
      isOpen = state;
      capsule.classList.toggle('is-nav-open', state);
      button.classList.toggle('w--open', state);
      button.setAttribute('aria-expanded', state ? 'true' : 'false');
    }

    button.addEventListener('click', function (e) {
      e.preventDefault();
      setOpen(!isOpen);
    });

    // Klick auf einen Link schliesst — sonst bleibt das Panel beim
    // Sprung zum Anker offen ueber dem Ziel stehen
    list.addEventListener('click', function (e) {
      if (e.target.closest('a')) setOpen(false);
    });

    // Klick ausserhalb der Kapsel schliesst
    document.addEventListener('click', function (e) {
      if (isOpen && !capsule.contains(e.target)) setOpen(false);
    });

    // ESC schliesst und gibt den Fokus zurueck
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen) { setOpen(false); button.focus(); }
    });

    /* Beim Breakpoint-Wechsel wandert die Liste zwischen Panel und
       Webflow-Wrapper hin und her. */
    function apply() {
      if (MOBILE.matches) {
        if (list.parentNode !== inner) inner.appendChild(list);
      } else {
        setOpen(false);
        if (list.parentNode !== home) home.appendChild(list);
      }
    }

    var MOBILE = onBreakpoint('(max-width: 991px)', apply);
    apply();
  })();

   
  /* ===================================================================
     20  HERO — FRAME FULL BLEED
     Zieht den Rahmen aus seinem Wrapper auf volle Viewportbreite.
     Per JS statt calc(50% - 50vw), weil das nur bei horizontal
     ZENTRIERTEN Wrappern funktioniert — hero-txt-wrapper ist eine linke
     Spalte, der Rahmen lag dadurch 486px daneben.
     Kein transform verwenden: der Stacking-Context kollidiert mit Pins.

     GEAENDERT: resize gedrosselt. Ungedrosselt rechnete fit() bei jedem
     einzelnen resize-Event neu — mehrere erzwungene Layouts pro Frame,
     besonders auf Mobile beim Ein-/Ausfahren der URL-Leiste.
     =================================================================== */
  (function () {
    var frame = qs('.hero-frame');
    if (!frame) return;

    function fit() {
      /* Erst zuruecksetzen, dann messen: sonst misst man den bereits
         verschobenen Zustand und der Versatz addiert sich bei jedem
         Resize weiter auf. */
      frame.style.marginLeft = '0px';
      frame.style.width = '';

      var left = frame.getBoundingClientRect().left;

      /* clientWidth statt innerWidth: rechnet OHNE Scrollbar.
         innerWidth waere ~15px zu breit = horizontaler Scroll. */
      frame.style.width = document.documentElement.clientWidth + 'px';
      frame.style.marginLeft = -left + 'px';
    }

    /* Nur eine Berechnung pro Frame, egal wie oft resize dazwischen
       feuert. Der eigentliche fit() laeuft erst im naechsten Frame. */
    var pending = false;
    function scheduleFit() {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () {
        pending = false;
        fit();
      });
    }

    fit();
    window.addEventListener('resize', scheduleFit);
    onFonts(fit);   // Fonts aendern die Textbreite und damit die Spalte
  })();

  /* ===================================================================
     30  SERVICE — BENTO-VIDEO (LAZY LOAD)
     Das <video> hat bewusst kein src im Markup, nur data-src-xl und
     data-src-m. Dadurch werden vorher wirklich null Bytes geladen.
     Der Poster laedt IMMER sofort, auch bei preload="none" — deshalb
     muss er leicht bleiben (Zielgroesse 100-250 KB).
     =================================================================== */
  (function () {
    var card = qs('[data-bento-video]');
    if (!card) return;
    var video = qs('.bento-video', card);
    if (!video) return;

    // Reduced Motion: Video bleibt aus, es wird nur der Poster gezeigt
    if (REDUCE) return;

    /* Stellschraube: Vorlauf, damit das Video schon laeuft, wenn die
       Karte ins Bild kommt. */
    var ROOT_MARGIN = '200px 0px';

    /* Quelle EINMALIG waehlen, bewusst ohne resize-Listener: ein Wechsel
       mitten im Abspielen wuerde den Clip neu laden. */
    var src = mm('(max-width: 767px)').matches
      ? video.getAttribute('data-src-m')
      : video.getAttribute('data-src-xl');

    var loaded = false;

    new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          if (!loaded) { video.src = src; loaded = true; }
          var p = video.play();
          if (p) p.catch(function () {});   // Autoplay-Reject still schlucken
        } else if (loaded) {
          video.pause();                    // spart CPU und Akku
        }
      });
    }, { rootMargin: ROOT_MARGIN }).observe(card);
  })();

  /* ===================================================================
     31  SERVICE — LICHT VOM VIDEO
     Das Bento-Video wirkt als Lichtquelle fuer die zwei Cards darueber.
     Dramaturgie: die Cards bleiben waehrend der Fahrt ruhig und kuehl
     und bluehen genau dann warm auf, wenn die Fahrstuhltueren aufgehen.
     Braucht crossorigin="anonymous" am <video>, sonst ist das Canvas
     tainted und getImageData wirft.
     =================================================================== */
  (function () {
    var video = qs('.bento-video');
    var cards = qsa('.service-card');
    if (!video || !cards.length || REDUCE) return;

    /* ---------- Stellschrauben: Licht ---------- */
    var SAMPLE_MS  = 100,    // Auslesen des Videobilds, 10x/Sekunde
        LERP       = 0.08,   // Traegheit der Farbanpassung, kleiner = weicher
        SAT        = 1.25,   // Saettigung des Lichts
        ALPHA_MIN  = 0.04,   // Grundschein bei fast schwarzem Bild
        ALPHA_MAX  = 0.30,   // Deckel gegen Ueberstrahlen
        ALPHA_GAIN = 0.55;   // Helligkeit -> Lichtstaerke

    /* ---------- Stellschrauben: Strahlen ---------- */
    var RAY_SWING   = 5,      // Ausschlag der Drift in Grad
        RAY_PERIOD  = 17000,  // Dauer eines Drift-Zyklus in ms
        RAY_BREATH  = 0.30,   // wie stark die Intensitaet atmet
        RAY_BPERIOD = 11000;  // Dauer eines Atem-Zyklus in ms

    // 8x8 Pixel reichen — wir wollen Durchschnittsfarben, kein Bild
    var canvas = document.createElement('canvas');
    canvas.width = 8;
    canvas.height = 8;
    var ctx = canvas.getContext('2d', { willReadFrequently: true });

    var state = cards.map(function () {
      return { cur: [176, 205, 245, 0.13], target: [176, 205, 245, 0.13] };
    });
    var raf = null, lastSample = 0, dead = false;

    /* ---------- Mittelwert eines Ausschnitts ---------- */
    function averageRegion(data, x0, x1, y0, y1) {
      var r = 0, g = 0, b = 0, n = 0;
      for (var y = y0; y < y1; y++) {
        for (var x = x0; x < x1; x++) {
          var p = (y * 8 + x) * 4;
          r += data[p]; g += data[p + 1]; b += data[p + 2]; n++;
        }
      }
      return [r / n, g / n, b / n];
    }

    /* ---------- Rohfarbe -> anzeigbares Licht ----------
       Der Farbton wird auf volle Helligkeit gezogen, sonst waere das
       Licht bei einem dunklen Frame nur ein grauer Fleck. Die gemessene
       Helligkeit steuert allein die Deckkraft. */
    function toLight(rgb) {
      var r = rgb[0], g = rgb[1], b = rgb[2];
      var lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      var s = 255 / (Math.max(r, g, b) || 1);
      r *= s; g *= s; b *= s;
      var gray = (r + g + b) / 3;
      r = gray + (r - gray) * SAT;
      g = gray + (g - gray) * SAT;
      b = gray + (b - gray) * SAT;
      return [
        Math.max(0, Math.min(255, r)),
        Math.max(0, Math.min(255, g)),
        Math.max(0, Math.min(255, b)),
        Math.min(ALPHA_MAX, Math.max(ALPHA_MIN, lum * ALPHA_GAIN))
      ];
    }

    /* ---------- Videobild auslesen ---------- */
    function sample() {
      if (dead) return;
      try {
        ctx.drawImage(video, 0, 0, 8, 8);
        var data = ctx.getImageData(0, 0, 8, 8).data;
        /* Obere Bildhaelfte, links und rechts getrennt gemessen — jede
           Karte bekommt das Licht, das direkt unter ihr liegt. */
        var halves = [
          averageRegion(data, 0, 4, 0, 4),
          averageRegion(data, 4, 8, 0, 4)
        ];
        state.forEach(function (s, i) {
          s.target = toLight(halves[Math.min(i, 1)]);
        });
      } catch (e) {
        // CORS oder Codec: Effekt abschalten, statisches Licht bleibt
        dead = true;
        stop();
      }
    }

    /* ---------- Frame zeichnen ---------- */
    function tick(now) {
      raf = requestAnimationFrame(tick);

      // Ausgelesen wird 10x/Sekunde, weichgezogen wird jeden Frame
      if (now - lastSample >= SAMPLE_MS) { lastSample = now; sample(); }

      /* Zwei Sinuskurven mit ungleichen Perioden. Weil sie sich nicht
         glatt teilen, wiederholt sich die Kombination praktisch nie —
         das Licht wirkt lebendig statt getaktet. */
      var rot = Math.sin((now / RAY_PERIOD) * Math.PI * 2) * RAY_SWING;
      var breath = 1 + Math.sin((now / RAY_BPERIOD) * Math.PI * 2) * RAY_BREATH;

      state.forEach(function (s, i) {
        for (var c = 0; c < 4; c++) {
          s.cur[c] += (s.target[c] - s.cur[c]) * LERP;
        }
        var el = cards[i];
        el.style.setProperty('--spill-rgb',
          (s.cur[0] | 0) + ',' + (s.cur[1] | 0) + ',' + (s.cur[2] | 0));
        el.style.setProperty('--spill-a', s.cur[3].toFixed(3));
        // Zweite Karte invertiert, sonst atmen beide im Gleichschritt
        el.style.setProperty('--ray-rot', (i ? -rot : rot).toFixed(2) + 'deg');
        el.style.setProperty('--ray-gain', breath.toFixed(3));
      });
    }

    function start() {
      if (dead || raf !== null) return;
      lastSample = 0;
      raf = requestAnimationFrame(tick);
    }
    function stop() {
      if (raf !== null) { cancelAnimationFrame(raf); raf = null; }
    }

    // Laeuft ausschliesslich, waehrend das Video spielt
    video.addEventListener('playing', start);
    on(video, 'pause ended', stop);
  })();

  /* ===================================================================
     32  SERVICE — REGLER (28.12.)
     Fuenf Stufen: Template, Struktur, Texte, Design, Bewegung. Das JS
     setzt nur Klassen an [data-svc]; Aussehen im HtmlEmbed der Section,
     Texte im Designer (svc-text-*). Dose + Saft: Canvas 2D, laeuft nur
     im Bild. Startet beim Reinscrollen einmal von selbst.
     Ohne [data-svc] auf der Seite passiert nichts.
     Bloecke 30/31 gehoeren zur alten Section und koennen raus, sobald
     die neue live ist.
     =================================================================== */
  (function () {
    var root = qs('[data-svc]');
    if (!root) return;
    var stage = qs('.svc-stage', root),
      rail = qs('.svc-rail', root),
      reg = qs('input', rail || root),
      names = qsa('.svc-row span', root),
      texts = qsa('.svc-text-item', root),
      live = qs('.svc-texts', root);
    if (!stage || !rail || !reg) return;
    /* ---------- Stellschrauben ---------- */
    var START = 1300; // ms: so lange steht das haessliche Template
    var HOLD = 2200; // ms pro Stufe im automatischen Durchlauf
    var HINT_WAIT = 3200; // ms nach der letzten Stufe: erst faellt die Dose, dann zupft die Kapsel
    var HINT_EVERY = 3000; // ms von Zupfer zu Zupfer, laeuft bis jemand den Regler benutzt
    var HINT_PX = 13; // Ausschlag in px, unabhaengig von der Reglerbreite
    var KEY = ['', 'is-struktur', 'is-texte', 'is-design', 'is-bewegung'];
    var run = 0,
      last = -1,
      held = false,
      moved = false,
      downX = 0;
    // Feder nach Apples Modell: Dauer und Bounce statt fester Kurve.
    // Sie behaelt ihr Tempo, wenn man sie mitten in der Bewegung umlenkt
    var spring = function spring(dur, bounce) {
      return {
        k: Math.pow((2 * Math.PI) / dur, 2),
        c: (4 * Math.PI * (1 - bounce)) / dur
      };
    };
    var SNAPPY = spring(0.42, 0.15),
      FOLLOW = spring(0.16, 0.14),
      SMOOTH = spring(0.34, 0),
      HINT = spring(0.5, 0.1);
    var knob = (function () {
      var x = 0,
        v = 0,
        goal = 0,
        mode = SNAPPY,
        l = 0,
        lv = 0,
        seg = 0,
        raf = 0,
        t0 = 0;
      var paint = function paint() {
        var f = Math.min(0.09, Math.abs(v) * 0.011),
          st = rail.style;
        st.setProperty('--x', (x * seg).toFixed(2) + 'px');
        st.setProperty('--l', Math.max(0, Math.min(1, l)).toFixed(3));
        st.setProperty('--sx', (1 + f).toFixed(4));
        st.setProperty('--sy', (1 - f * 0.6).toFixed(4));
      };
      var _tick = function tick(n) {
        var dt = Math.min(0.034, (n - t0) / 1000 || 0.016);
        t0 = n;
        var up = held || Math.abs(goal - x) > 0.05 ? 1 : 0;
        for (var i = 0; i < 4; i++) {
          var h = dt / 4;
          v += ((goal - x) * mode.k - v * mode.c) * h;
          x += v * h;
          lv += ((up - l) * SMOOTH.k - lv * SMOOTH.c) * h;
          l += lv * h;
        }
        if (!up && Math.abs(v) < 0.004 && Math.abs(goal - x) < 0.0008 && Math.abs(l) < 0.003) {
          x = goal;
          v = l = lv = 0;
          raf = 0;
          paint();
          return;
        }
        paint();
        raf = requestAnimationFrame(_tick);
      };
      return {
        to: function to(g, follow) {
          goal = g;
          mode = follow ? FOLLOW : SNAPPY;
          if (REDUCE) {
            x = g;
            paint();
            return;
          }
          if (!raf) {
            t0 = performance.now();
            raf = requestAnimationFrame(_tick);
          }
        },
        /* Stoss nach links, die Feder holt die Kapsel zurueck */ nudge: function nudge(f) {
          mode = HINT;
          v -= ((f * HINT_PX) / Math.max(1, seg)) * 30;
          if (!raf) {
            t0 = performance.now();
            raf = requestAnimationFrame(_tick);
          }
        },
        size: function size() {
          seg = (rail.clientWidth - 6) / 5;
          paint();
        }
      };
    })();
    /* Wechsel zwischen zwei Stufen (28.12.): nichts wandert mehr. Vom alten
       Zustand bleibt eine Kopie ("Geist") ueber der Buehne liegen und blendet
       weich aus, darunter steht der neue schon fertig. Text und Balken gehen
       erst weg, dann kommen die neuen (CSS: ART-Klassen im Regler-Embed).
         art-a  Template <-> Rest: alle Teile
         art-b  Struktur <-> Rest: Balken gegen Text, Button bleibt stehen
         art-c  Texte <-> Design: nur die zwei grossen Woerter
       Design <-> Bewegung braucht keine Blende, da bewegt sich nur der Saft. */
    var geist = null,
      geistWeg = 0;
    var blende = function blende(von, nach) {
      if (geist) geist.remove();
      geist = null;
      clearTimeout(geistWeg);
      root.classList.remove('art-a', 'art-b', 'art-c');
      var tief = Math.min(von, nach);
      if (REDUCE || von < 0 || tief > 2) return;
      var art = 'art-' + 'abc'.charAt(tief),
        r = stage.getBoundingClientRect(),
        bild = stage.cloneNode(true),
        leer = qs('canvas', bild),
        echt = qs('canvas', stage);
      geist = document.createElement('div');
      geist.className = root.className + ' svc-geist ' + art;
      geist.setAttribute('aria-hidden', 'true');
      bild.style.width = r.width + 'px';
      bild.style.height = r.height + 'px';
      geist.style.width = r.width + 'px';
      if (von === 4 && echt && echt.width) {
        leer.width = echt.width;
        leer.height = echt.height;
        leer.getContext('2d').drawImage(echt, 0, 0);
      } else if (leer) leer.remove();
      geist.appendChild(bild);
      root.parentNode.insertBefore(geist, root);
      var g = geist.getBoundingClientRect();
      geist.style.left = r.left - g.left + 'px';
      geist.style.top = r.top - g.top + 'px';
      void root.offsetWidth; // Animation auch bei gleicher Art neu starten
      root.classList.add(art);
      geistWeg = setTimeout(function () {
        if (geist) geist.remove();
        geist = null;
        root.classList.remove(art);
      }, 1100);
    };
    // Stufe n setzen: jede Stufe enthaelt alle davor
    var go = function go(n) {
      if (n === last) return;
      blende(last, n);
      last = n;
      if (!held) {
        reg.value = n;
        knob.to(n);
      }
      reg.setAttribute('aria-valuetext', names[n].textContent);
      names.forEach(function (e, i) {
        e.className = i < n ? 'is-vorbei' : i === n ? 'is-jetzt' : '';
      });
      texts.forEach(function (e, i) {
        e.classList.toggle('is-jetzt', i === n);
      });
      KEY.slice(1).forEach(function (k, i) {
        return root.classList.toggle(k, i < n);
      });
      sea.sync();
    };
    // Hinweis "hier laesst sich ziehen": zweimal kurz zupfen, alle HINT_EVERY ms.
    // Entfaellt, sobald jemand den Regler benutzt; wartet, bis er im Bild ist
    var _hint = function hint(me) {
      if (me !== run || held) return;
      var b = rail.getBoundingClientRect();
      if (b.top < 0 || b.bottom > window.innerHeight || document.hidden) {
        setTimeout(function () {
          return _hint(me);
        }, 800);
        return;
      }
      knob.nudge(1);
      setTimeout(function () {
        if (me === run) knob.nudge(0.6);
      }, 480);
      setTimeout(function () {
        return _hint(me);
      }, HINT_EVERY);
    };
    // Automatischer Durchlauf, bricht ab, sobald jemand selbst schiebt
    var play = function play() {
      var me = ++run;
      if (REDUCE) {
        go(4);
        return;
      }
      go(0);
      var _next = function next(n) {
        if (me !== run) return;
        go(n);
        if (n < 4)
          setTimeout(function () {
            return _next(n + 1);
          }, HOLD);
        else
          setTimeout(function () {
            return _hint(me);
          }, HINT_WAIT);
      };
      setTimeout(function () {
        return _next(1);
      }, START);
    };
    // Eigene Bedienung: Durchlauf stoppen, ab jetzt Texte fuer Screenreader ansagen
    var take = function take() {
      run++;
      if (live) live.setAttribute('aria-live', 'polite');
    };
    // Finger haelt die Kapsel: sie folgt ihm, beim Loslassen rastet sie ein
    reg.addEventListener('pointerdown', function (e) {
      take();
      held = true;
      moved = false;
      downX = e.clientX;
    });
    reg.addEventListener('pointermove', function (e) {
      if (held && Math.abs(e.clientX - downX) > 4) moved = true;
    });
    reg.addEventListener('input', function () {
      var v = +reg.value;
      knob.to(moved ? v : Math.round(v), moved);
      go(Math.round(v));
    });
    var drop = function drop() {
      if (!held) return;
      held = moved = false;
      var n = Math.round(+reg.value);
      reg.value = n;
      knob.to(n);
      go(n);
    };
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', drop);
    reg.addEventListener('keydown', function (e) {
      var d = {
        ArrowRight: 1,
        ArrowUp: 1,
        ArrowLeft: -1,
        ArrowDown: -1
      }[e.key];
      if (d) {
        e.preventDefault();
        take();
        go(Math.max(0, Math.min(4, last + d)));
      }
    });
    new ResizeObserver(function () {
      rail.style.setProperty('--tw', rail.clientWidth / 5 + 'px');
      knob.size();
    }).observe(rail);

    /* ---------- Dose, Saft und Spritzer auf Canvas ---------- */
    var sea = (function () {
      var cv = qs('canvas', stage),
        c = cv.getContext('2d'),
        STEP = 8;
      var W = 0,
        H = 0,
        dpr = 1,
        h = [],
        v = [],
        level = 0,
        raf = 0,
        vis = true,
        t0 = 0,
        drops = [],
        bubbles = [],
        fruit = [],
        can = null,
        tex = {},
        t = 0;
      var has = function has(k) {
          return root.classList.contains(k);
        },
        small = function small() {
          return W < 600;
        };
      var mid = function mid() {
        return W * (small() ? 0.5 : 0.45);
      }; // Luecke zwischen den beiden Woertern
      var goal = function goal() {
        return has('is-bewegung') ? H * (small() ? 0.66 : 0.6) : H + 60;
      };
      // Etikett als Streifen, der um die Dose gewickelt wird
      var label = function label(col) {
        var k = document.createElement('canvas');
        k.width = 1200;
        k.height = 800;
        var x = k.getContext('2d');
        x.fillStyle = col ? '#eceef0' : '#e4e4e4';
        x.fillRect(0, 0, 1200, 800);
        x.fillStyle = col ? '#ff6a13' : '#8a8a8a';
        x.beginPath();
        x.moveTo(0, 800);
        for (var i = 0; i <= 1200; i += 10)
          x.lineTo(
            i,
            505 + 26 * Math.sin((i / 1200) * Math.PI * 6) + 12 * Math.sin((i / 1200) * Math.PI * 10)
          );
        x.lineTo(1200, 800);
        x.fill();
        x.textAlign = 'center';
        [300, 900].forEach(function (m) {
          x.fillStyle = col ? '#d9480a' : '#242424';
          x.font = '262px "Anton ONE",Impact,sans-serif';
          x.fillText('ONE', m, 372);
          x.fillStyle = col ? '#fff' : '#eee';
          x.font = '56px "Anton ONE",Impact,sans-serif';
          x.fillText('ECHT ORANGE', m, 655);
          x.font = '600 30px "Inter Var Mit Opsz",Arial,sans-serif';
          x.fillText('330 ml', m, 708);
        });
        return k;
      };
      var size = function size() {
        var r = stage.getBoundingClientRect();
        if (r.width === W && r.height === H) return;
        W = stage.clientWidth;
        H = stage.clientHeight;
        dpr = Math.min(devicePixelRatio || 1, 2);
        cv.width = W * dpr;
        cv.height = H * dpr;
        h = Array(Math.ceil(W / STEP) + 2).fill(0);
        v = h.map(function () {
          return 0;
        });
        level = goal();
        var n = small() ? 3 : 7;
        fruit = Array.apply(null, Array(n)).map(function (_, i) {
          var x = (i + 0.5) / n;
          if (Math.abs(x - 0.45) < 0.12) x += x < 0.45 ? -0.08 : 0.1;
          return {
            x: x * W,
            r: (small() ? 20 : 27) + ((i * 13) % 4) * 5,
            a: i * 1.3,
            ice: i % 2 === 1,
            p: i * 2.1
          };
        });
      };
      var at = function at(x) {
        var i = Math.max(0, Math.min(h.length - 2, x / STEP)),
          k = i | 0;
        return (
          level +
          h[k] +
          (h[k + 1] - h[k]) * (i - k) +
          Math.sin(x * 0.011 + t * 1.5) * 5 +
          Math.sin(x * 0.023 - t * 1.1) * 3
        );
      };
      var hit = function hit(x, power, w) {
        for (var i = 0; i < h.length; i++) {
          var q = (i * STEP - x) / w;
          v[i] += power * (1 - q * q) * Math.exp(-q * q);
        }
      };
      var splash = function splash(x, y, n, p) {
        for (var i = 0; i < n; i++) {
          var a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9,
            s = p * (0.35 + Math.random());
          drops.push({
            x: x + (Math.random() - 0.5) * can.r * 1.7,
            y: y,
            vx: Math.cos(a) * s,
            vy: Math.sin(a) * s,
            r: 2.5 + Math.random() * Math.random() * 13
          });
        }
      };
      var enter = function enter() {
        var hh = H * (small() ? 0.66 : 0.76);
        can = {
          x: mid(),
          y: -hh * 0.8,
          vy: 0,
          hh: hh,
          r: hh * 0.2,
          a: -0.42,
          va: 0,
          rot: -3.6,
          vr: 4.4,
          wet: false
        };
      };
      var waterPath = function waterPath(off) {
        c.beginPath();
        c.moveTo(0, H);
        for (var x = 0; x <= W + STEP; x += STEP) c.lineTo(x, at(x) + off);
        c.lineTo(W, H);
        c.closePath();
      };
      var drawCan = function drawCan() {
        var r = can.r,
          hh = can.hh,
          T = tex[has('is-design') ? 'c' : 'g'],
          top = -hh / 2,
          b0 = top + hh * 0.078,
          bh = hh * 0.86,
          k = r * 0.17;
        c.save();
        c.translate(can.x, can.y);
        c.rotate(can.a);
        var metal = c.createLinearGradient(-r, 0, r, 0);
        [
          [0, '#5d6063'],
          [0.12, '#c9ccce'],
          [0.27, '#fff'],
          [0.42, '#aeb2b5'],
          [0.62, '#e9ebec'],
          [0.84, '#8f9396'],
          [1, '#4b4e51']
        ].forEach(function (s) {
          return metal.addColorStop(s[0], s[1]);
        });
        // Boden und Schulter
        c.fillStyle = metal;
        c.beginPath();
        c.moveTo(-r, b0 + bh);
        c.quadraticCurveTo(-r * 0.96, top + hh * 0.975, -r * 0.8, top + hh * 0.975);
        c.quadraticCurveTo(0, top + hh * 0.975 + k * 1.1, r * 0.8, top + hh * 0.975);
        c.quadraticCurveTo(r * 0.96, top + hh * 0.975, r, b0 + bh);
        c.quadraticCurveTo(0, b0 + bh + k * 2, -r, b0 + bh);
        c.fill();
        c.beginPath();
        c.moveTo(-r * 0.87, top + hh * 0.03);
        c.quadraticCurveTo(-r * 0.9, top + hh * 0.055, -r, b0 + 2);
        c.quadraticCurveTo(0, b0 + k * 2 + 3, r, b0 + 2);
        c.quadraticCurveTo(r * 0.9, top + hh * 0.055, r * 0.87, top + hh * 0.03);
        c.fill();
        // Etikett spaltenweise um den Zylinder legen
        var st = 1.5;
        for (var x = -r; x < r; x += st) {
          var q = Math.asin(Math.max(-1, Math.min(1, (x + st / 2) / r))),
            u = ((((q + can.rot) / (2 * Math.PI)) % 1) + 1) % 1,
            y = Math.cos(q) * k;
          c.drawImage(T, Math.min(1196, u * 1200), 0, 3, 800, x, b0 + y, st + 0.7, bh);
        }
        // Licht auf der Rundung
        var g = c.createLinearGradient(-r, 0, r, 0);
        [
          [0, '#000b'],
          [0.1, '#0005'],
          [0.2, '#fff2'],
          [0.27, '#ffffffc4'],
          [0.35, '#fff2'],
          [0.55, '#0000'],
          [0.8, '#0003'],
          [0.93, '#0006'],
          [0.97, '#fff4'],
          [1, '#0009']
        ].forEach(function (s) {
          return g.addColorStop(s[0], s[1]);
        });
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(-r, b0);
        c.quadraticCurveTo(0, b0 + k * 2, r, b0);
        c.lineTo(r, b0 + bh);
        c.quadraticCurveTo(0, b0 + bh + k * 2, -r, b0 + bh);
        c.fill();
        // Deckel mit Lasche
        var ly = top + hh * 0.03,
          E = function E(rx, ry, y, f) {
            c.fillStyle = f;
            c.beginPath();
            c.ellipse(0, y, rx, ry, 0, 0, 7);
            c.fill();
          };
        E(r * 0.87, k * 0.95, ly, metal);
        var lid = c.createLinearGradient(-r, ly - k, r, ly + k);
        lid.addColorStop(0, '#75797c');
        lid.addColorStop(0.5, '#e6e8e9');
        lid.addColorStop(1, '#85898c');
        E(r * 0.79, k * 0.76, ly + 1, '#4e5154');
        E(r * 0.77, k * 0.7, ly + 2.5, lid);
        E(r * 0.2, k * 0.24, ly + k * 0.1, '#6a6e71');
        E(r * 0.17, k * 0.17, ly + k * 0.04, '#f4f5f5');
        c.restore();
      };
      var drawFruit = function drawFruit(f) {
        var y = at(f.x),
          s = (at(f.x + 14) - at(f.x - 14)) / 28,
          col = has('is-design');
        c.save();
        c.translate(f.x, y + f.r * (f.ice ? 0.05 : 0.1));
        c.rotate(f.a + Math.atan(s));
        if (f.ice) {
          var g = c.createLinearGradient(-f.r, -f.r, f.r, f.r);
          g.addColorStop(0, '#ffffffe0');
          g.addColorStop(0.5, '#ffffff55');
          g.addColorStop(1, '#ffffffa8');
          c.fillStyle = g;
          c.strokeStyle = '#ffffffd0';
          c.lineWidth = 1.5;
          c.beginPath();
          c.roundRect(-f.r * 0.8, -f.r * 0.8, f.r * 1.6, f.r * 1.6, f.r * 0.32);
          c.fill();
          c.stroke();
          c.strokeStyle = '#ffffff80';
          c.beginPath();
          c.roundRect(-f.r * 0.45, -f.r * 0.45, f.r * 0.95, f.r * 0.95, f.r * 0.2);
          c.stroke();
        } else {
          var R = f.r,
            E = function E(q, x) {
              c.fillStyle = x;
              c.beginPath();
              c.arc(0, 0, q, 0, 7);
              c.fill();
            };
          E(R, col ? '#f25a05' : '#555');
          E(R * 0.89, col ? '#ffe6c4' : '#ddd');
          c.fillStyle = col ? '#ff8a1f' : '#999';
          for (var i = 0; i < 9; i++) {
            var a = (i / 9) * 2 * Math.PI;
            c.beginPath();
            c.moveTo(Math.cos(a + 0.35) * R * 0.1, Math.sin(a + 0.35) * R * 0.1);
            c.arc(0, 0, R * 0.79, a + 0.06, a + 0.64);
            c.closePath();
            c.fill();
          }
        }
        c.restore();
      };
      var step = function step(dt) {
        t += dt;
        var G = goal();
        level += (G - level) * Math.min(1, dt * (has('is-bewegung') ? 2.6 : 3.4));
        for (var s = 0; s < 2; s++) {
          for (var i = 0; i < h.length; i++) {
            v[i] +=
              ((-h[i] * 26 +
                ((i ? h[i - 1] : h[i]) + (i < h.length - 1 ? h[i + 1] : h[i]) - 2 * h[i]) * 820) *
                dt) /
              2;
            v[i] *= 1 - (1.5 * dt) / 2;
          }
          for (var _i = 0; _i < h.length; _i++) h[_i] += (v[_i] * dt) / 2;
        }
        // Dose faellt, sobald der Saft steht
        if (has('is-bewegung') && !can && Math.abs(level - G) < H * 0.05) enter();
        if (can) {
          var y = at(can.x),
            bottom = can.y + can.hh / 2,
            deep = Math.max(0, Math.min(1, (bottom - y) / can.hh));
          if (!has('is-bewegung')) can.vy -= H * 5 * dt;
          else {
            can.vy += H * (3.3 - deep * 8) * dt;
            can.vy *= 1 - deep * 3.1 * dt;
            if (!can.wet && bottom > y + 8) {
              can.wet = true;
              hit(can.x, H * 1.5, can.r * 1.5);
              splash(can.x, y, small() ? 56 : 120, H * 1.45);
              for (var _i2 = 0; _i2 < 34; _i2++)
                bubbles.push({
                  x: can.x + (Math.random() - 0.5) * can.r * 2.4,
                  y: y + Math.random() * H * 0.32,
                  r: 1.5 + Math.random() * 5,
                  s: 30 + Math.random() * 60
                });
            }
            if (can.wet) hit(can.x, -can.vy * dt * 0.9, can.r * 1.4);
            can.va +=
              (-(can.a - Math.sin(t * 1.1) * 0.045) * (can.wet ? 22 : 5) -
                can.va * (can.wet ? 3 : 0)) *
              dt;
            can.a += can.va * dt;
            // Dreht aus, bis das Logo vorn steht
            var face = Math.PI / 2;
            can.vr += can.wet ? (-(can.rot - face) * 9 - can.vr * 3.6) * dt : 0;
            can.rot += can.vr * dt;
          }
          can.y += can.vy * dt;
          if (!has('is-bewegung') && can.y < -can.hh) can = null;
        }
        drops = drops.filter(function (d) {
          d.vy += H * 3.1 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          if (d.vy > 0 && d.y > at(d.x)) {
            hit(d.x, d.r * 7, 14);
            return false;
          }
          return d.y < H + 20;
        });
        bubbles = bubbles.filter(function (b) {
          b.y -= b.s * dt;
          b.x += Math.sin(t * 4 + b.r) * 0.4;
          return b.y > at(b.x) + 3;
        });
        if (has('is-bewegung') && Math.random() < dt * 5)
          bubbles.push({
            x: Math.random() * W,
            y: H,
            r: 1 + Math.random() * 3,
            s: 25 + Math.random() * 40
          });
        fruit.forEach(function (f) {
          f.a += Math.sin(t * 0.8 + f.p) * 0.0025 + (at(f.x + 14) - at(f.x - 14)) * 0.0006;
          f.x += Math.sin(t * 0.5 + f.p) * 0.12;
        });
      };
      var draw = function draw() {
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, W, H);
        // Auf die Seitenflaeche beschneiden
        c.save();
        c.beginPath();
        c.roundRect(0, 0, W, H, small() ? 18 : 22);
        c.clip();
        var col = has('is-design'),
          mk = function mk(a, b) {
            var g = c.createLinearGradient(0, level - 20, 0, H);
            g.addColorStop(0, a);
            g.addColorStop(1, b);
            return g;
          };
        if (level < H + 50) {
          waterPath(-9);
          c.fillStyle = col ? '#ffa04d' : '#b5b5b5';
          c.fill();
        }
        if (can) drawCan();
        if (level < H + 50) {
          fruit.forEach(drawFruit);
          waterPath(0);
          c.fillStyle = col ? mk('#ff7a1ad0', '#e84a00f2') : mk('#8f8f8fd0', '#5e5e5ef2');
          c.fill();
          c.beginPath();
          for (var x = 0; x <= W + STEP; x += STEP) c.lineTo(x, at(x));
          c.strokeStyle = col ? '#ffd3a0' : '#e8e8e8';
          c.lineWidth = 2.5;
          c.stroke();
          c.fillStyle = '#ffffff66';
          bubbles.forEach(function (b) {
            c.beginPath();
            c.arc(b.x, b.y, b.r, 0, 7);
            c.fill();
          });
        }
        drops.forEach(function (d) {
          var s = Math.min(1.9, 1 + Math.hypot(d.vx, d.vy) / (H * 2.2));
          c.save();
          c.translate(d.x, d.y);
          c.rotate(Math.atan2(d.vy, d.vx));
          c.fillStyle = col ? '#ff7414' : '#7d7d7d';
          c.beginPath();
          c.ellipse(0, 0, d.r * s, d.r / s, 0, 0, 7);
          c.fill();
          c.fillStyle = '#ffffff90';
          c.beginPath();
          c.arc(d.r * 0.2, (-d.r * 0.3) / s, d.r * 0.22, 0, 7);
          c.fill();
          c.restore();
        });
        c.restore();
      };
      var _loop = function loop(n) {
        var dt = Math.min(0.032, (n - t0) / 1000 || 0.016);
        t0 = n;
        step(dt);
        draw();
        raf =
          vis && (has('is-bewegung') || can || level < H + 45 || drops.length)
            ? requestAnimationFrame(_loop)
            : 0;
        if (!raf) draw();
      };
      var sync = function sync() {
        size();
        if (REDUCE && has('is-bewegung')) {
          level = goal();
          enter();
          can.y = level - can.hh * 0.06;
          can.a = 0;
          can.rot = Math.PI / 2;
          can.wet = true;
          draw();
          return;
        }
        if (!raf && vis) {
          t0 = performance.now();
          raf = requestAnimationFrame(_loop);
        }
      };
      var make = function make() {
        tex = {
          c: label(true),
          g: label(false)
        };
      };
      make();
      new ResizeObserver(function () {
        size();
        if (can) can.x = mid();
        sync();
      }).observe(stage);
      new IntersectionObserver(function (e) {
        vis = e[0].isIntersecting;
        if (vis) sync();
      }).observe(stage);
      // Die Maus macht Wellen
      stage.addEventListener('pointermove', function (e) {
        if (!has('is-bewegung')) return;
        var r = stage.getBoundingClientRect(),
          x = e.clientX - r.left,
          y = e.clientY - r.top;
        if (Math.abs(y - at(x)) < 70)
          hit(x, Math.max(-60, Math.min(60, e.movementY * 7 + Math.abs(e.movementX) * 2)), 30);
      });
      return {
        sync: sync,
        font: function font() {
          if (document.fonts) document.fonts.load('300px "Anton ONE"').then(make, function () {});
        }
      };
    })();
    go(0);
    // Etikett-Schrift erst kurz vor der Section laden
    var near = new IntersectionObserver(
      function (e) {
        if (e[0].isIntersecting) {
          near.disconnect();
          sea.font();
        }
      },
      {
        rootMargin: '600px 0px'
      }
    );
    near.observe(stage);
    var seen = new IntersectionObserver(
      function (e) {
        if (e[0].isIntersecting) {
          seen.disconnect();
          if (!run) play();
        }
      },
      {
        threshold: 0.55
      }
    );
    seen.observe(stage);
  })();

  /* ===================================================================
     40  WORKFLOW — GEMEINSAME BASIS
     Ab Desktop laeuft der horizontale Track (41), ab Tablet der
     Scroll-Stack (42). Beide brauchen dieselben Elemente und dieselbe
     Aside-Anzeige — die lag vorher doppelt im Code, mit zwei
     unabhaengigen Kopien derselben Textlogik.
     =================================================================== */
  var WF = (function () {
    var track = qs('.workflow-track');
    if (!track) return null;

    var cards = qsa('.workflow-card', track);
    if (!cards.length) return null;

    var elCount = qs('.workflow-aside-counter'),
        elName  = qs('.workflow-aside-name'),
        elTime  = qs('.workflow-aside-time');

    function pad(n) { return ('0' + n).slice(-2); }

    /* Setzt die aktive Karte und die Texte im Aside.
       Beide Bloecke rufen ausschliesslich das hier auf. */
    function setActive(i) {
      cards.forEach(function (c, j) { c.classList.toggle('is-active', j === i); });
      var c = cards[i];
      if (!c) return;
      if (elCount) elCount.textContent = pad(i + 1) + ' / ' + pad(cards.length);
      if (elName)  elName.textContent  = c.getAttribute('data-wf-step-name') || '';
      if (elTime)  elTime.textContent  = c.getAttribute('data-wf-step-time') || '';
    }

    return {
      stage: qs('.workflow-stage'),
      track: track,
      cards: cards,
      slot:  qs('.workflow-slot'),
      aside: qs('.workflow-aside'),
      fill:  qs('.workflow-progress-fill'),
      setActive: setActive
    };
  })();

  /* ===================================================================
     41  WORKFLOW — HORIZONTALER TRACK (AB DESKTOP)
     Unter 992px uebernimmt der CSS-Scroll-Stack, dort kein Pin.
     =================================================================== */
  (function () {
    if (!GS || !WF || !WF.stage) return;

    var stage = WF.stage, track = WF.track, cards = WF.cards, fill = WF.fill;
    var st = null, lastActive = -1;

    /* Gemessene Geometrie. Wird NUR beim Refresh gefuellt, nie pro Frame:
       jeder rect-Aufruf im Scroll-Handler erzwingt ein synchrones Layout. */
    var M = { dist: 1, left: 0, mid: 0, centers: [], widths: [] };

    /* Zuletzt geschriebene Werte. Ein setProperty loest eine Style-
       Neuberechnung aus, auch wenn der Wert unveraendert ist. */
    var prev, prevFill;
    function resetPrev() {
      prev = cards.map(function () { return { dim: '', edge: '', ang: -1 }; });
      prevFill = -1;
    }
    resetPrev();

    /* ---------- Messen ---------- */
    function measure() {
      var gutter = WF.slot ? WF.slot.offsetWidth : 0;
      var cw = cards[0].offsetWidth;
      track.style.paddingLeft =
        (gutter + Math.max((stage.clientWidth - gutter - cw) / 2, 0)) + 'px';
      track.style.paddingRight =
        Math.max((stage.clientWidth - cw) / 2, 0) + 'px';

      M.dist = Math.max(track.scrollWidth - stage.clientWidth, 1);
      M.left = track.offsetLeft;
      M.mid = stage.clientWidth / 2;
      M.centers = [];
      M.widths = [];
      cards.forEach(function (c) {
        M.widths.push(c.offsetWidth);
        M.centers.push(c.offsetLeft + c.offsetWidth / 2);
      });
    }

    /* ---------- Zeichnen ----------
       Rein rechnerisch, kein DOM-Lesezugriff. Die Abdunklung laeuft pro
       Karte statt ueber einen Verlauf im Overlay: ein Alphaverlauf auf
       #080808 hat bei 8 Bit zu wenige Zwischenstufen und wird als
       Streifen sichtbar. Eine gleichmaessige Deckkraft nicht. */
    function paint(progress) {
      var x = -M.dist * progress;
      var best = 0, bestD = Infinity, i, d, w;

      // Durchgang 1: aktive Karte bestimmen, ohne zu schreiben
      for (i = 0; i < cards.length; i++) {
        d = Math.abs(M.left + M.centers[i] + x - M.mid);
        if (d < bestD) { bestD = d; best = i; }
      }

      // Durchgang 2: nur schreiben, was sich wirklich geaendert hat
      for (i = 0; i < cards.length; i++) {
        d = Math.abs(M.left + M.centers[i] + x - M.mid);
        w = M.widths[i] || 1;

        // Deckkraft faellt bis 0.28 ab, Nachbarn bleiben als Kontext lesbar
        var dim = (1 - Math.min(d / (w * 2.4), 0.72)).toFixed(2);
        // Chrome-Kante: engerer Abfall, nur die mittlere Karte leuchtet
        var edge = Math.max(0, 1 - d / (w * 1.5)).toFixed(2);

        if (prev[i].dim !== dim) {
          cards[i].style.setProperty('--wf-dim', dim);
          prev[i].dim = dim;
        }
        if (prev[i].edge !== edge) {
          cards[i].style.setProperty('--wf-edge', edge);
          prev[i].edge = edge;
        }

        /* Winkel NUR auf der aktiven Karte und nur in ganzen Grad: ein
           Conic-Gradient wird bei jeder Winkelaenderung komplett auf der
           CPU neu gezeichnet. */
        if (i === best) {
          var ang = Math.round(progress * 540 + i * 62) % 360;
          if (prev[i].ang !== ang) {
            cards[i].style.setProperty('--wf-angle', ang + 'deg');
            prev[i].ang = ang;
          }
        }
      }

      /* Fortschritt ueber transform statt width: width ist eine
         Layout-Eigenschaft und wuerde die Aside-Spalte in jedem Frame
         neu berechnen. scaleX laeuft im Compositor. */
      if (fill) {
        var f = Math.round(progress * 200) / 200;  // 0,5%-Schritte reichen
        if (f !== prevFill) {
          fill.style.transform = 'scaleX(' + f + ')';
          prevFill = f;
        }
      }

      if (best === lastActive) return;
      lastActive = best;
      WF.setActive(best);

      /* Verdeckte Karten aus dem Fokus-Baum nehmen, sonst springt der
         Tab-Fokus auf eine Karte hinter der Maske. */
      cards.forEach(function (c, j) {
        if (j === best) c.removeAttribute('inert');
        else c.setAttribute('inert', '');
      });
    }

    /* ---------- Auf- und Abbauen ---------- */
    function kill() {
      if (st) { st.kill(true); st = null; }
      gsap.set(track, { x: 0, clearProps: 'transform' });
      track.style.paddingLeft = '';
      track.style.paddingRight = '';
      lastActive = -1;
      resetPrev();
      if (fill) fill.style.transform = 'scaleX(0)';
      cards.forEach(function (c) {
        c.removeAttribute('inert');
        c.style.removeProperty('--wf-dim');
        c.style.removeProperty('--wf-edge');
        c.style.removeProperty('--wf-angle');
      });
    }

    function build() {
      measure();
      st = gsap.to(track, {
        x: function () { return -M.dist; },
        ease: 'none',
        scrollTrigger: {
          trigger: stage,
          /* center center statt top top: die Stage ist niedriger als der
             Viewport und wuerde bei top top oben kleben und unten Luft
             lassen. */
          start: 'center center',
          end: function () { return '+=' + M.dist * 1.15; },
          pin: true,
          pinSpacing: true,
          scrub: 0.15,
          /* KEIN fastScrollEnd: es springt bei schnellem Scrollen auf den
             Endzustand, den der scrub danach zurueckzieht. Auf gescrubbten
             Triggern erzeugt es genau das Zucken, das es verhindern soll. */
          invalidateOnRefresh: true,
          refreshPriority: 2,          // liegt ueber About, zuerst vermessen
          onUpdate:  function (s) { paint(s.progress); },
          onRefresh: function (s) {
            measure(); lastActive = -1; resetPrev(); paint(s.progress);
          }
        }
      }).scrollTrigger;

      lastActive = -1;
      resetPrev();
      paint(0);
    }

    function boot() {
      kill();
      // Scroll-Stack-Zustand: Aside zeigt den ersten Schritt statisch
      if (REDUCE || !mq.matches) { WF.setActive(0); return; }
      build();
    }

    var mq = onBreakpoint('(min-width: 992px)', boot);
    onFonts(boot);
  })();

       /* ===================================================================
     42  WORKFLOW — SCROLL STACK (AB TABLET)
     Das Stapeln macht CSS ueber position:sticky. Hier laeuft alles, was
     sticky nicht kann: die GEOMETRIE (Klebepositionen, Haltehoehe des
     Aside, Layoutausgleich), die Skalierung, die aktive Karte und die
     Fortschrittslinie.

     GEAENDERT 15.09. — DIESER BLOCK BESITZT DIE GEOMETRIE ALLEIN.
     Vorher rechneten drei Stellen dieselben Werte: der Designer
     (height 586px / margin-top -399px), das Page-Head-CSS (top 319..367px)
     und ein Uebergangs-Script im Site-Footer. Welche Fassung gerade greift,
     liess sich von aussen nicht feststellen — jeder Fix war eine Wette auf
     den Deploy-Stand. Die CSS- und Designer-Werte bleiben als reiner
     Fallback stehen (JS aus = Stapel sieht noch brauchbar aus); sobald
     dieses Script laeuft, schreibt es INLINE und schlaegt sie.

     WARUM EINE HALTEHOEHE AM ASIDE:
     Aside und Karten kleben in VERSCHIEDENEN Containern (.workflow-stage
     bzw. .workflow-track), die an derselben Stelle enden. Ein sticky
     Element loest bei containerBottom minus (Klebeposition + eigene Hoehe)
     — allein dieser Fussabdruck entscheidet ueber den Zeitpunkt. Das Aside
     ist ~190px hoch, der Stapel ~680px: ohne Ausgleich klebt das Aside
     rund 490px laenger und der Stapel faehrt ueber das noch klebende Aside
     hinweg. Deshalb bekommt die BOX des Aside exakt den Fussabdruck der
     LETZTEN Karte (die liegt am Ende oben im Stapel) plus RELEASE_LEAD.
     Sichtbar bleiben --wf-visual Pixel, weil Flaeche und Schatten im CSS
     auf dem ::before liegen. Die Extrahoehe wuerde den Track nach unten
     druecken, deshalb per margin-top wieder abgezogen — die Sectionhoehe
     bleibt unveraendert.

     WARUM RELEASE_LEAD:
     Stage und Track enden nicht exakt an derselben Y-Position — gemessen
     (14.09.): die letzte Karte loeste sich VOR dem Aside, war kurz
     oberhalb des Aside / hinter der Navbar sichtbar. RELEASE_LEAD
     vergroessert die Haltehoehe des Aside um einen festen Betrag, damit
     es fruehstens gleichzeitig mit der letzten Karte loest. EMPIRISCH,
     auf Staging nachjustieren.

     WARUM GEMESSEN STATT FESTE ZAHLEN:
     Aside- und Kartenhoehen sind inhalts- UND breitenabhaengig, der Text
     bricht auf dem Handy anders um als auf dem Tablet. Feste Zahlen
     stimmen bei genau einer Breite.

     EIN Trigger auf dem TRACK, nicht je einer pro Karte. ScrollTrigger
     vermisst seine Trigger beim refresh() — klebt eine Karte gerade, wird
     sie an der geklebten statt an der Layout-Position gemessen und der
     Effekt springt. Der Track klebt nicht, und offsetTop bleibt bei sticky
     unveraendert.
     =================================================================== */
  (function () {
    if (!GS || !WF || WF.cards.length < 2) return;

    var track = WF.track, cards = WF.cards, fill = WF.fill, aside = WF.aside;

    /* ---------- Stellschrauben ---------- */
    var MIN_SCALE = 0.93,  // Endgroesse einer verdeckten Karte
        STEP = 12,         // sichtbare Kante je Karte
        SLOT_OFFSET = 40,  /* Abstand Aside-Unterkante -> Klebeposition Karte 1.
                              Der Aside-Schatten reicht rund 22px nach unten;
                              klebt der Stapel innerhalb dieser Reichweite,
                              liegt der Schatten DAUERHAFT auf Karte 1 und
                              liest sich nicht als Durchfahrt. Bei 40px faellt
                              er ins Leere. */
        HANDOVER = 0.45,   /* Anteil der Strecke, um den der Wechsel der
                              aktiven Karte vorgezogen wird. 0 = erst wenn die
                              neue Karte klebt — dann ist die alte aber schon
                              groesstenteils verdeckt. */
        NAV_GAP = 16,      // Luft zwischen Navbar-Unterkante und Aside-Text
        VISUAL_FALLBACK = 187,  // falls das Aside nicht messbar ist
        RELEASE_LEAD = 40; // siehe Kommentar oben, auf Staging nachjustieren

    var master = null, marks = [], switchMarks = [], tops = [];
    var active = -1, prevScale = [], prevFill = -1, booted = false;

    /* ---------- Eigene Schreibwerte zuruecknehmen ----------
       MUSS vor jeder Messung laufen: sonst misst der naechste Durchgang die
       Haltehoehe des vorigen mit und der Wert laeuft auf. Raeumt auch beim
       Wechsel auf Desktop auf, sonst bleiben die Mobile-Inline-Werte stehen
       und der horizontale Track aus Block 41 rechnet gegen sie an. */
    function clearGeometry() {
      cards.forEach(function (c) { c.style.removeProperty('top'); });
      track.style.removeProperty('margin-top');
      track.style.removeProperty('--wf-stick');   // Altlast der Vorfassung
      if (aside) {
        aside.style.removeProperty('height');
        aside.style.removeProperty('--wf-visual');
        var sh = qs('.workflow-aside-shield', aside);
        if (sh) sh.style.removeProperty('top');
      }
    }

    /* ---------- GEOMETRIE SCHREIBEN ----------
       Aendert das Layout, laeuft deshalb NIE im onRefresh eines Triggers —
       sonst rechnet ScrollTrigger auf Werten, die waehrend seiner eigenen
       Messung noch wandern. */
    function layout() {
      clearGeometry();

      /* Navbar ist position:fixed und pro Breakpoint unterschiedlich hoch
         (Padding 14/12/10px). Muss VOR der Aside-Messung laufen: --nav-clear
         ist die Klebeposition des Aside im Designer. */
      var navEl = qs('.navbar-logo-left');
      var navClear = Math.round(
        (navEl ? navEl.getBoundingClientRect().height : 56) + NAV_GAP);
      document.documentElement.style.setProperty('--nav-clear', navClear + 'px');

      // Designer-Abstand des Tracks, bevor wir ihn ueberschreiben
      var baseMT = parseFloat(getComputedStyle(track).marginTop) || 0;

      /* Sichtbare Aside-Hoehe. height:auto wird INLINE erzwungen, nicht nur
         zurueckgesetzt: der Designer-Fallback von 586px wuerde sonst als
         "sichtbare Hoehe" durchgehen und die ganze Rechnung sprengen. */
      var visual = VISUAL_FALLBACK;
      if (aside) {
        aside.style.height = 'auto';
        visual = aside.offsetHeight || VISUAL_FALLBACK;
        aside.style.removeProperty('height');
      }

      var base = navClear + visual + SLOT_OFFSET;

      // Erst alle Hoehen lesen, dann alle tops schreiben — sonst erzwingt
      // jedes Schreiben zwischendurch ein eigenes Layout.
      var heights = cards.map(function (c) { return c.offsetHeight; });

      var foot = 0;
      tops = cards.map(function (c, i) {
        var t = base + i * STEP;
        c.style.top = t + 'px';
        /* Massgeblich ist die LETZTE Karte, nicht das Maximum ueber alle.
           Sie liegt am Ende oben im Stapel — loest das Aside frueher als
           sie, schiebt sie sich zwischen Navbar und Aside hervor. */
        foot = t + heights[i];
        return t;
      });

      if (aside) {
        var hold = foot - navClear + RELEASE_LEAD;
        aside.style.setProperty('--wf-visual', visual + 'px');
        aside.style.height = hold + 'px';
        track.style.marginTop = (baseMT - (hold - visual)) + 'px';

        /* Die Blende verlaengert die schwarze Flaeche nach unten (das
           clip-path des Aside laesst davon 60px durch). Sie haengt im
           Designer an top:100% — das war richtig, solange die Box so hoch
           war wie die sichtbare Flaeche. Mit Haltehoehe saesse sie mitten
           im Stapel und wuerde Karten verdecken. Deshalb an --wf-visual
           gekoppelt. */
        var shield = qs('.workflow-aside-shield', aside);
        if (shield) shield.style.top = visual + 'px';
      }
    }

    /* ---------- MESSEN ----------
       Reines Lesen, laeuft im onRefresh. marks kommen aus den TATSAECHLICH
       gesetzten tops, nicht aus einer zweiten Rechnung — genau diese
       Doppelrechnung lag in der Vorfassung um ~300px daneben, sobald die
       Haltehoehe am Aside stand. */
    function measure() {
      var top = track.getBoundingClientRect().top +
                (window.scrollY || window.pageYOffset);

      marks = cards.map(function (c, i) {
        return top + c.offsetTop - tops[i];
      });
      switchMarks = marks.map(function (m, i) {
        return i === 0 ? m : m - HANDOVER * (m - marks[i - 1]);
      });

      prevScale = cards.map(function () { return -1; });
      prevFill = -1;
    }

    /* ---------- Zeichnen ---------- */
    function paint(y) {
      var idx = 0;

      for (var i = 0; i < cards.length; i++) {
        if (y >= switchMarks[i]) idx = i;

        /* Karte i schrumpft genau auf der Strecke, auf der Karte i+1
           heranrueckt und sie zudeckt — sonst faellt sie sichtbar ins Leere,
           bevor etwas drueberliegt. Bewusst an marks, NICHT an switchMarks:
           die Hervorhebung darf vorlaufen, die Geometrie nicht. */
        var s = 1;
        if (i < cards.length - 1) {
          var span = marks[i + 1] - marks[i];
          var p = span > 0 ? (y - marks[i]) / span : 0;
          p = p < 0 ? 0 : p > 1 ? 1 : p;
          s = 1 - p * (1 - MIN_SCALE);
        }
        s = Math.round(s * 1000) / 1000;
        if (prevScale[i] !== s) {
          cards[i].style.transform = 'scale3d(' + s + ',' + s + ',1)';
          prevScale[i] = s;
        }
      }

      // scaleX statt width: width ist eine Layout-Eigenschaft und wuerde die
      // Aside-Spalte in jedem Frame neu berechnen. scaleX laeuft im Compositor.
      if (fill) {
        var total = marks[marks.length - 1] - marks[0];
        var f = total > 0 ? (y - marks[0]) / total : 0;
        f = f < 0 ? 0 : f > 1 ? 1 : f;
        f = Math.round(f * 200) / 200;
        if (f !== prevFill) {
          fill.style.transform = 'scaleX(' + f + ')';
          prevFill = f;
        }
      }

      if (idx !== active) { active = idx; WF.setActive(idx); }
    }

    /* ---------- Auf- und Abbauen ---------- */
    function kill() {
      if (master) { master.kill(); master = null; }
      active = -1;
      marks = []; switchMarks = []; tops = []; prevScale = []; prevFill = -1;
      clearGeometry();
      if (fill) fill.style.transform = 'scaleX(0)';
      cards.forEach(function (c) {
        c.style.transform = '';
        c.classList.remove('is-active');
      });
    }

    function boot() {
      kill();
      if (REDUCE || !mq.matches) return;

      layout();
      measure();

      master = ScrollTrigger.create({
        trigger: track,
        start: 'top bottom',
        end: 'bottom top',
        invalidateOnRefresh: true,
        refreshPriority: 2,
        onRefresh: function (s) { measure(); active = -1; paint(s.scroll()); },
        onUpdate:  function (s) { paint(s.scroll()); }
      });

      active = -1;
      paint(master.scroll());

      /* Beim ERSTEN Lauf kein eigener Refresh: Block 99 macht ihn ohnehin,
         und zwei Refreshes bei laufendem About-Pin sind selbst eine
         Sprungquelle. Jeder spaetere Lauf (Breakpoint, Rotation) braucht
         ihn — layout() hat die Sectionhoehe veraendert. */
      if (booted) ScrollTrigger.refresh();
      booted = true;
    }

    var mq = onBreakpoint('(max-width: 991px)', boot);
    onFonts(boot);   // Schriften aendern Textumbruch und damit jede Hoehe

    /* Nur bei BREITENaenderung neu aufbauen. Auf Touch aendert das Ein- und
       Ausfahren der URL-Leiste staendig die Hoehe — eine Neumessung dort
       waere ein Sprung mitten im Scrollen. */
    var lastW = window.innerWidth;
    window.addEventListener('resize', function () {
      if (window.innerWidth === lastW) return;
      lastW = window.innerWidth;
      boot();
    });
  })();
   
  /* ===================================================================
     43  WORKFLOW — WAVE-GALERIE (28.12.)
     Fuenf Karten laufen beim Scrollen waagerecht durch, an beiden
     Bildschirmraendern gehen sie durch fluessiges Glas (WebGL, zwei
     Durchgaenge). Pin = CSS sticky, kein ScrollTrigger. Texte nativ im
     Designer (wv-step-*), CSS im HtmlEmbed der Section, Bilder im Repo
     unter workflow/. Ohne WebGL, bei reduzierter Bewegung oder in sehr
     niedrigen Fenstern bleibt die schlichte Liste stehen.
     Ohne [data-wv] auf der Seite passiert nichts. Bloecke 40-42 gehoeren
     zur alten Section und koennen raus, sobald die neue live ist.
     =================================================================== */
  (function () {
    /* ---------- Stellschrauben ---------- */
    var STEP=.36,      // Scrollweg pro Schritt, Anteil der Fensterhoehe
        WISCH=.46,     // dasselbe auf Touch: etwas laenger als ein normaler Wisch, sonst ueberspringt er eine Karte
        FLICK=2,       // px/ms: schneller gewischt = kein Halt an jeder Karte, sondern durch
        LEISTE=.65,    // iPhone: so viel vom Platz der eingeklappten Browserleiste wird genutzt (0..1)
        GLAS=.145,     // Breite des Glases je Seite, Anteil der Bildschirmbreite (Referenz: ~14 %)
        AUFZUG=.31,    // so viel hoeher wird die Karte am Bildschirmrand, beide Seiten gleich
        FARBE=.022,    // Farbsaum, nur ein Hauch
        SCHWUNG=.5;    // wie stark das Glas beim Scrollen schwappt
    /* ---------- Inhalt: Texte stehen nativ im Designer (wv-step-*) ---------- */
    var wv=document.querySelector('[data-wv]');if(!wv)return;
    var q=function(s){return wv.querySelector(s)};
    var P=[].slice.call(wv.querySelectorAll('.wv-step')),N=P.length;
    var track=q('.wv-track'),band=q('.wv-band'),cv=q('canvas'),hit=q('.wv-hit');
    if(!N||!track||!band||!cv||!hit)return;
    var S=P.map(function(e){return {n:e.getAttribute('data-name')||'',m:e.getAttribute('data-meta')||'',t:e.querySelector('.wv-step-title').textContent.trim(),cta:!!e.querySelector('.wv-cta')}});
    var FONT=getComputedStyle(q('h2')).fontFamily;
    var TOUCH=matchMedia('(hover:none) and (pointer:coarse)').matches;
    var still=matchMedia('(prefers-reduced-motion:reduce)').matches;
    var gl=still?null:cv.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:true});

    function ss(a,b,x){x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)}
    /* ---------- Motive: sichtbar werden ---------- */
    // Ein Laden am Abend: erst unscharfes Licht, mit jedem Schritt klarer (selbst gerendert)
    var BASIS='https://assets.visybleone.de/workflow/',BILD=[];
    for(var bi=0;bi<N;bi++)BILD.push(new Image());
    function laden(){BILD.forEach(function(m,i){m.crossOrigin='anonymous';m.onload=function(){if(!flach&&cell&&gl)neu(i)};m.src=BASIS+(i+1)+'.webp?v=1'})}
    function neu(i){malen(i);zeichne()}
    function motiv(c,i,w,h){
     var m=BILD[i];c.fillStyle='#1b1a18';c.fillRect(0,0,w,h);if(!m.naturalWidth)return;
     // fuellend zuschneiden, oben anlegen, damit das Schild im Bild bleibt
     var g=Math.max(w/m.naturalWidth,h/m.naturalHeight),mw=m.naturalWidth*g,mh=m.naturalHeight*g;c.imageSmoothingQuality='high';c.drawImage(m,(w-mw)/2,(h-mh)*(S[i].cta?1:.12),mw,mh);
     // unten leicht abdunkeln, damit der Titel ruhig steht
     var v=c.createLinearGradient(0,h*(S[i].cta?.4:.5),0,h*.8);v.addColorStop(0,'rgba(20,16,13,0)');v.addColorStop(.7,'rgba(20,16,13,'+(S[i].cta?.68:.5)+')');v.addColorStop(1,'rgba(20,16,13,'+(S[i].cta?.68:.5)+')');c.fillStyle=v;c.fillRect(0,h*.4,w,h*.6)}

    /* ---------- WebGL in zwei Schritten: 1. Karten flach zeichnen, 2. durch das Glas ansehen ----------
       Aufbau (Szene -> Linse mit Farbsaum) nach dem Flex Carousel von React Bits
       (c) 2026 David Haz, MIT + Commons Clause; Glasform und Code hier eigenstaendig */
    var pK,pG,uK={},uG={},fbo,szene,tex=[];
    var W=0,H=0,dpr=1,cell=0,bh=0,ch=0,cw=0,mitte=0,TOP=46,BOT=38,UEB=46;
    function programm(v,f,namen,u){var p=gl.createProgram();[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]].forEach(function(t){var o=gl.createShader(t[0]);gl.shaderSource(o,t[1]);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));gl.attachShader(p,o)});
     gl.bindAttribLocation(p,0,'a');gl.linkProgram(p);namen.forEach(function(n){u[n]=gl.getUniformLocation(p,n)});return p}
    function start(){
     pK=programm('attribute vec2 a;uniform vec2 res;uniform vec4 box;varying vec2 uv;void main(){uv=a;vec2 p=box.xy+a*box.zw;gl_Position=vec4(p.x/res.x*2.-1.,1.-p.y/res.y*2.,0.,1.);}',
      'precision mediump float;varying vec2 uv;uniform sampler2D tx;uniform float on,cap,ruhe;void main(){vec4 c=texture2D(tx,uv);if(uv.y>cap)c*=on;else c.rgb*=mix(ruhe,1.,on);gl_FragColor=c;}',['res','box','on','cap','ruhe'],uK);
     pG=programm('attribute vec2 a;void main(){gl_Position=vec4(a*2.-1.,0.,1.);}',[
      'precision highp float;uniform sampler2D tx;uniform vec2 res;uniform float dpr,cy,bh,kh,glas,dehn,farbe,schwapp;',
      // Wohin schaut man durch das Glas? p in px, t = Tiefe im Glas (0 innen, 1 Bildschirmrand)
      'vec2 biege(vec2 p,float t,float s,float k){',
      // links und rechts exakt gespiegelt; nur beim Scrollen schwappt das Glas kurz in Laufrichtung
      ' float R=res.x*glas;vec2 d=vec2(p.x-(s>0.?res.x:0.),p.y-cy);',
      ' d.y/=1.+(dehn+s*.16*schwapp)*t*t*k;d.x-=s*R*.20*t*t*(1.-t)*k;',
      ' return vec2(s>0.?res.x:0.,cy)+d;}',
      'vec4 lies(vec2 p){vec2 u=vec2(p.x/res.x,1.-p.y/res.y);if(u.y<0.||u.y>1.)return vec4(0.);return texture2D(tx,vec2(clamp(u.x,.001,.999),u.y));}',
      'void main(){vec2 p=vec2(gl_FragCoord.x/dpr,res.y-gl_FragCoord.y/dpr);float s=p.x>res.x*.5?1.:-1.;',
      ' float t=clamp(1.-(s>0.?res.x-p.x:p.x)/(res.x*glas),0.,1.);',
      ' if(t<=0.){gl_FragColor=lies(p);return;}',
      // Farbsaum: Rot, Gruen und Blau werden verschieden stark gebrochen
      ' vec3 col=vec3(0.),g=vec3(0.);float al=0.;for(int i=0;i<5;i++){float q=(float(i)+.5)/5.;vec4 c=lies(biege(p,t,s,1.+(q-.5)*2.*farbe*(.4+t)));vec3 w=max(1.-abs(vec3(q)-vec3(.1,.5,.9))*2.6,0.);col+=c.rgb*w;g+=w;al+=c.a;}',
      ' gl_FragColor=vec4(col/g,al/5.);}'].join('\n'),['res','dpr','cy','bh','kh','glas','dehn','farbe','schwapp'],uG);
     pT=programm('attribute vec2 a;uniform vec2 res;uniform vec4 box;varying vec2 uv;void main(){uv=a;vec2 p=box.xy+a*box.zw;gl_Position=vec4(p.x/res.x*2.-1.,1.-p.y/res.y*2.,0.,1.);}','precision mediump float;varying vec2 uv;uniform sampler2D tx;uniform float e;void main(){gl_FragColor=texture2D(tx,uv)*e;}',['res','box','e'],uT);
     gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
     gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
     szene=gl.createTexture();fbo=gl.createFramebuffer();
     gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)}
    /* ---------- Titel: im Canvas, hell auf dunklem Bild ---------- */
    var pT,uT={},ttx=[],tt=[],ein=[];
    function titel(i){
     var mob=W<768,g=mob?Math.min(60,W*.118):Math.max(40,Math.min(84,W*.052)),max=mob?cw*.88:W*.8,k=document.createElement('canvas'),c=k.getContext('2d');
     function stil(){c.font='300 '+g+'px '+FONT;if('letterSpacing' in c)c.letterSpacing=(-.04*g)+'px';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#f3f0ec'}
     var a=S[i].t.split(' '),z,w;
     // ausgewogenster Umbruch in genau n Zeilen
     function umbruch(n){var best=null;(function teil(ab,rest,L,br){if(rest===1){L=L.concat(a.slice(ab).join(' '));br=Math.max(br,c.measureText(L[L.length-1]).width);if(!best||br<best[1])best=[L,br];return}
      for(var e=ab+1;e<=a.length-rest+1;e++){var x=a.slice(ab,e).join(' ');teil(e,rest-1,L.concat(x),Math.max(br,c.measureText(x).width))}})(0,n,[],0);return best}
     // je Zeilenzahl die groesste passende Schrift suchen; weniger Zeilen gewinnen, solange die Schrift kaum kleiner wird
     var g0=g,wahl=null;
     for(var n=1;n<=Math.min(mob?3:2,a.length);n++){g=g0;stil();var u=umbruch(n);
      g=Math.min(g0,g0*max/u[1]);if(mob)g=Math.min(g,ch*.5/(n*1.04));
      if(!wahl||(wahl[1]<g0*.86&&g>wahl[1]*1.05))wahl=[u[0],g,u[1]*g/g0]}
     z=wahl[0];g=wahl[1];w=wahl[2];stil();
     var B=Math.ceil(w+g*.6),h=Math.ceil(g*(z.length*1.04+.4));k.width=Math.ceil(B*dpr);k.height=Math.ceil(h*dpr);c.scale(dpr,dpr);stil();
     z.forEach(function(x,n){c.fillText(x,B/2,h/2+(n-(z.length-1)/2)*g*1.04)});
     if(!ttx[i])ttx[i]=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,ttx[i]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,k);weich();tt[i]=[B,h]}
    function titelZeichnen(){
     gl.useProgram(pT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); // alle Bilder sind unten dunkel, daher schlicht hell
     gl.uniform2f(uT.res,W,H);var oben=mitte-bh/2+TOP,y;
     for(var i=0;i<N;i++){var e=ein[i]||0;if(e<.004)continue;gl.bindTexture(gl.TEXTURE_2D,ttx[i]);y=oben+Math.min(ch*.74,ch-tt[i][1]/2-(W<768?8:4));gl.uniform4f(uT.box,Math.round((W-tt[i][0])/2),y-tt[i][1]/2+(i===akt?14*(1-e)*(1-e):0),tt[i][0],tt[i][1]);gl.uniform1f(uT.e,e);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
     gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)}
    function weich(){[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]].forEach(function(p){gl.texParameteri(gl.TEXTURE_2D,p[0],p[1])})}
    // Runde Ecken auch fuer aeltere Safari ohne roundRect
    function rund(c,x,y,w,h,r){if(c.roundRect)return c.roundRect(x,y,w,h,r);c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
    // Eine Zelle: Linie links mit Beschriftung oben, Karte, Unterschrift
    function malen(i){
     var k=document.createElement('canvas');k.width=Math.round((cell+2*UEB)*dpr);k.height=Math.round(bh*dpr);var c=k.getContext('2d');c.scale(dpr,dpr);c.translate(UEB,0);
     c.font='500 13px '+FONT;c.fillStyle='#f3f0ec';c.textBaseline='middle';c.textAlign='center';
     c.fillText(S[i].cta?'Los geht\u2019s':'Schritt '+(i+1),0,12);
     c.fillStyle='#ffffff59';c.fillRect(-.5,28,1,bh-28-10);
     var gx=(cell-cw)/2,m=document.createElement('canvas');m.width=Math.round(cw*dpr);m.height=Math.round(ch*dpr);motiv(m.getContext('2d'),i,m.width,m.height);
     c.save();c.beginPath();rund(c,gx,TOP,cw,ch,20);c.clip();c.drawImage(m,gx,TOP,cw,ch);c.restore();
     c.fillStyle='#a8a39d';c.textAlign='center';c.font='400 13px '+FONT;c.fillText(S[i].n+' \u00b7 '+S[i].m,gx+cw/2,TOP+ch+22);
     if(!tex[i])tex[i]=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex[i]);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,k);
     weich()}
    var pos=0,ziel=0,vel=0,schw=0,schwV=0,akt=-1,raf=0,t0=0,step=220,flach=false,sicht=true,lastW=0;
    function zeichne(){
     // 1. flach in eine Textur
     gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,cv.width,cv.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.useProgram(pK);
     gl.uniform2f(uK.res,W,H);gl.uniform1f(uK.cap,(TOP+ch+6)/bh);
     var z=Math.ceil(W/2/cell)+1,m=Math.round(pos);
     for(var k=m-z;k<=m+z;k++){ // endlos: links von Schritt 1 stehen die letzten Karten
      var i=((k%N)+N)%N;gl.bindTexture(gl.TEXTURE_2D,tex[i]);gl.uniform1f(uK.ruhe,S[i].cta?.55:.6); // helle Karte bleibt dunkel, bis sie dran ist
      gl.uniform4f(uK.box,W/2+(k-pos-.5)*cell-UEB,mitte-bh/2,cell+2*UEB,bh);gl.uniform1f(uK.on,Math.max(0,1-Math.abs(k-pos)*1.6));gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
     // 2. durch das Glas auf den Bildschirm
     gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);gl.disable(gl.BLEND);gl.useProgram(pG);gl.bindTexture(gl.TEXTURE_2D,szene);
     gl.uniform2f(uG.res,W,H);gl.uniform1f(uG.dpr,dpr);gl.uniform1f(uG.cy,mitte-bh/2+TOP+ch/2);gl.uniform1f(uG.kh,ch);gl.uniform1f(uG.glas,W<768?.105:GLAS);gl.uniform1f(uG.dehn,AUFZUG);gl.uniform1f(uG.farbe,FARBE);
     gl.uniform1f(uG.schwapp,schw);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);titelZeichnen()}
    function set(n){if(n===akt)return;akt=n;P.forEach(function(e,i){e.classList.toggle('auf',i===n)})}
    function lauf(now){
     var dt=Math.min(.034,(now-t0)/1000||.016);t0=now;
     var p=pos;pos+=(ziel-pos)*(1-Math.exp(-dt*9));                 // weich hinterher
     var v=Math.max(-1,Math.min(1,(pos-p)/dt*.32*SCHWUNG));vel=v;
     // Glas schwappt nach wie eine schwach gedaempfte Feder
     schwV+=(110*(v-schw)-6.5*schwV)*dt;schw+=schwV*dt;
     set(Math.max(0,Math.min(N-1,Math.round(pos))));
     // Titelwechsel: alter schnell weg, neuer weich nach
     var ruht=true;for(var i=0;i<N;i++){var z=i===akt?1:0,o=ein[i]||0;o+=(z-o)*(1-Math.exp(-dt*(z?6:18)));if(Math.abs(z-o)<.004)o=z;else ruht=false;ein[i]=o}
     zeichne();
     if(sicht&&(!ruht||Math.abs(ziel-pos)>.0006||Math.abs(schw)>.002||Math.abs(schwV)>.02))raf=requestAnimationFrame(lauf);else{raf=0;if(Math.abs(ziel-pos)<=.0006){pos=ziel;schw=schwV=0;zeichne()}}}
    function los(){if(!raf&&!flach){t0=performance.now();raf=requestAnimationFrame(lauf)}}
    // Scroll -> Position; um jeden Schritt ein kurzer Halt, damit man lesen kann
    function lies(){if(flach)return;var x=Math.max(0,Math.min(1,-track.getBoundingClientRect().top/(4*step)))*(N-1),i=Math.floor(x);ziel=i+ss(.22,.78,x-i);los()}
    // Fensterhoehe in vh/svh: auf dem iPhone verschieden, je nachdem ob die Browserleiste mitzaehlt
    function mass(x){var d=document.createElement('div');d.style.cssText='position:fixed;top:0;width:0;visibility:hidden;height:'+x;document.body.appendChild(d);var y=d.offsetHeight;d.remove();return y}
    function messen(){
     wv.classList.add('is-wave');var pin=q('.wv-pin'),m=innerWidth<768,gross=mass('100vh'),klein=mass('100svh')||gross,h=Math.round(klein+(gross-klein)*LEISTE);pin.style.setProperty('--fuss',(gross-h+(m?12:20))+'px');var pc=getComputedStyle(pin);W=document.documentElement.clientWidth;
     var kopf=q('.wv-head').offsetHeight,unten=0;P.forEach(function(e){unten=Math.max(unten,e.offsetHeight)});
     var frei=gross-parseFloat(pc.paddingTop)-parseFloat(pc.paddingBottom)-(m?48:18)-Math.max(20,Math.min(60,h*.055))*(m?0:1)-kopf-unten;
     flach=!gl||frei<250;wv.classList.toggle('is-wave',!flach);document.documentElement.classList.toggle('wv-snap',TOUCH&&!flach);if(flach)return;
     bh=Math.min(m?430:590,frei);ch=bh-TOP-BOT;cw=Math.min(ch*(m?.86:.66),W*(m?.60:W<1100?.27:.18));if(!m){ch=Math.min(ch,cw/.66);bh=ch+TOP+BOT}cell=cw+(m?20:24);
     band.style.setProperty('--band',bh+'px');
     H=pin.clientHeight;mitte=band.offsetTop+bh/2;
     dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(4.5e6/(W*H))); // Pixelbudget, damit das iPhone fluessig bleibt
     cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);
     gl.bindTexture(gl.TEXTURE_2D,szene);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,cv.width,cv.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);weich();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,szene,0);
     step=Math.round(Math.max(150,h*(TOUCH?WISCH:STEP)));track.style.setProperty('--step',step+'px');
     for(var i=0;i<N;i++){malen(i);titel(i)}lies();pos=ziel;set(Math.max(0,Math.min(N-1,Math.round(pos))));for(i=0;i<N;i++)ein[i]=i===akt?1:0;zeichne()}
    // Scrollposition eines Schritts; laeuft ueber Lenis, sonst arbeiten zwei Scroller gegeneinander
    function ort(n){return track.getBoundingClientRect().top+scrollY+4*step*n/(N-1)}
    function geh(n){document.documentElement.classList.add('wv-frei');n=ort(Math.max(0,Math.min(N-1,n)));if(window.lenis)window.lenis.scrollTo(n,{duration:.8});else scrollTo({top:n,behavior:'smooth'})}
    // Ziehen wie im Vorbild: bewegt den Scroll mit, beim Loslassen rastet es ein; Klick links/rechts blaettert
    var zug=null,B=wv.querySelectorAll('.wv-hit button');
    hit.addEventListener('pointerdown',function(e){if(e.button)return;zug={x:e.clientX,p:pos,w:0};});
    addEventListener('pointermove',function(e){if(!zug)return;zug.w=e.clientX-zug.x;if(Math.abs(zug.w)<6)return;hit.classList.add('zieht');document.documentElement.classList.add('wv-frei');
     var n=Math.max(0,Math.min(N-1,zug.p-zug.w/cell*1.1));if(window.lenis)window.lenis.scrollTo(ort(n),{immediate:true});else scrollTo(0,ort(n))});
    function ende(){if(!zug)return;var w=zug.w;zug=null;hit.classList.remove('zieht');if(Math.abs(w)>=6)geh(Math.round(ziel))}
    addEventListener('pointerup',ende);addEventListener('pointercancel',ende);
    var gezogen=0;hit.addEventListener('pointerup',function(){gezogen=zug?Math.abs(zug.w):0},true);
    [-1,1].forEach(function(d,i){B[i].addEventListener('click',function(){if(gezogen<6)geh(akt+d)})});

    /* ---------- Halt an jeder Karte ----------
       Touch: natives CSS scroll-snap auf fuenf Marken im Track. Normales Wischen
       haelt an der naechsten Karte (snap-stop always), ein kraeftiger Wisch
       (> FLICK) schaltet das Einrasten ab und laeuft durch. Rad/Trackpad: Lenis rastet nach, sobald das
       Rad ruht; wer weiter dreht, scrollt einfach weiter. */
    var HTML=document.documentElement;
    if(gl)for(var hi=0;hi<N;hi++){var mk=document.createElement('i');mk.className='wv-halt';mk.style.top='calc('+hi+'*var(--step,0px))';track.appendChild(mk)}
    if(TOUCH){
     var spur=[],schnell=false,finger=false,stand=0;
     new IntersectionObserver(function(e){if(!e[0].isIntersecting)HTML.classList.remove('wv-frei')}).observe(wv);
     addEventListener('touchstart',function(e){finger=true;schnell=false;clearTimeout(stand);spur=[[e.timeStamp,e.touches[0].clientY]]},{passive:true});
     addEventListener('touchmove',function(e){if(!sicht)return;var t=e.timeStamp;spur.push([t,e.touches[0].clientY]);while(spur.length>2&&t-spur[0][0]>70)spur.shift();
      var a=spur[0],d=t-a[0],w=a[1]-e.touches[0].clientY;if(d<=12||!w)return;schnell=Math.abs(w)/d>=FLICK;
      // Wer oben oder unten hinausscrollt, wird nicht zurueckgezogen
      var x=-track.getBoundingClientRect().top/step;HTML.classList.toggle('wv-frei',schnell||(w>0?x>N-1+.02:x<-.02))},{passive:true});
     ['touchend','touchcancel'].forEach(function(n){addEventListener(n,function(e){finger=e.touches.length>0},{passive:true})});
     // Kraeftiger Wisch, der doch mitten in der Section ausrollt: weich zur naechsten Karte
     addEventListener('scroll',function(){if(!schnell)return;clearTimeout(stand);stand=setTimeout(function(){
      if(finger||flach)return;schnell=false;var x=-track.getBoundingClientRect().top/step,n=Math.round(x);
      if(x>-.3&&x<N-1+.02&&Math.abs(n-x)>.01)scrollTo({top:ort(Math.max(0,n)),behavior:'smooth'})},140)},{passive:true});
     // Anker-Links scrollen per Script: dabei darf nichts einrasten
     document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('a[href^="#"]'))HTML.classList.add('wv-frei')},true);
    }else{
     var ruhe=0,richtung=1;
     addEventListener('wheel',function(e){if(!window.lenis||flach||e.ctrlKey)return;richtung=e.deltaY<0?-1:1;clearTimeout(ruhe);ruhe=setTimeout(rasten,150)},{passive:true});
    }
    function rasten(){
     var l=window.lenis,z=l.targetScroll===undefined?scrollY:l.targetScroll,x=(z-ort(0))/step;
     if(x<-.35||x>N-1+.02)return;                 // davor oder schon wieder raus: nicht festhalten
     var n=richtung>0?Math.ceil(x-.12):Math.floor(x+.12);n=Math.max(0,Math.min(N-1,n));
     if(Math.abs(n-x)>.01)l.scrollTo(ort(n),{duration:.7})}
    if(gl)try{start()}catch(e){gl=null;console.error(e)}
    addEventListener('scroll',lies,{passive:true});
    // Mobil aendert die URL-Leiste nur die Hoehe: dann nicht neu messen
    addEventListener('resize',function(){if(innerWidth!==lastW||innerWidth>991){lastW=innerWidth;messen()}});
    new IntersectionObserver(function(e){sicht=e[0].isIntersecting;if(sicht)lies()}).observe(wv);
    // Bilder erst holen, wenn die Section naeher kommt
    var nah=new IntersectionObserver(function(e){if(e[0].isIntersecting){nah.disconnect();laden()}},{rootMargin:'150% 0px'});nah.observe(wv);
    // iOS nimmt Seiten im Hintergrund gern den WebGL-Kontext weg: danach neu aufbauen
    cv.addEventListener('webglcontextlost',function(e){e.preventDefault();flach=true;cancelAnimationFrame(raf);raf=0});
    cv.addEventListener('webglcontextrestored',function(){tex=[];ttx=[];start();messen()});
    lastW=innerWidth;messen();onFonts(messen);
  })();

  /* ===================================================================
     50  ABOUT — TITEL-STACK + WORT-REVEAL
     Drei Titel liegen uebereinander in grid-area 1/1 und kippen
     nacheinander rein.

     GEAENDERT 02.09.: ZWEI WEGE statt einem, per gsap.matchMedia().

       Desktop (>=992px): GSAP-Pin wie bisher. Dort gemessen sauber —
         4400 Frames, Schnitt 16.68ms, nur 2 Frames ueber 32ms.

       Mobile (<992px): CSS position:sticky statt GSAP-Pin.
         Grund: pinType:'transform' fuehrt das Element per JS in JEDEM
         Frame nach. Auf iOS laeuft der Touch-Scroll nativ im Compositor
         (Lenis syncTouch:false), der Main-Thread bekommt die Positionen
         verzoegert — der Stack hinkt dem Finger hinterher und wird beim
         Scrollen sichtbar "hochgezogen". Zusaetzlich verschiebt die
         ein-/ausfahrende Safari-Adressleiste den sichtbaren Ausschnitt
         live, waehrend JS auf der alten Geometrie rechnet.
         position:sticky haelt der Browser selbst im Compositor —
         kein Main-Thread, kein Nachziehen, immun gegen die URL-Leiste.
         Block 42 stapelt die Workflow-Karten auf Mobile schon so.

     Der Spacer ersetzt GSAPs pin-spacer 1:1: gemessen war der 3559px
     bei 1271px Stack-Hoehe = stackHeight * (1 + PIN_FACTOR).
     Der Trigger sitzt auf dem SPACER, der nicht klebt — ein Trigger auf
     dem klebenden Stack wuerde beim refresh() an der geklebten statt an
     der Layout-Position gemessen (gleiche Begruendung wie Block 42).
     =================================================================== */
  (function () {
    if (!GS) {
      document.documentElement.classList.remove('fade-ready');
      return;
    }

    /* ---------- Stellschrauben ---------- */
    var CUT = 0.12,          // Dauer des Schnitts zwischen zwei Titeln, MUSS > 0
        PIN_FACTOR = 1.8,    // Pin-Laenge als Vielfaches der Stack-Hoehe
        WORD_DUR = 0.3,      // Dauer je Wort
        WORD_STAGGER = 0.32, // MUSS groesser sein als WORD_DUR
        BLUR = 5,
        DESKTOP_Q = '(min-width: 992px)',
        MOBILE_Q  = '(max-width: 991px)';

    /* Blur nur ab Desktop UND nur bei genug Leistung: jedes Wort mit
       filter wird zu einer eigenen Compositing-Ebene, bei 30 Woertern
       sind das 30 Ebenen. Radius 5 statt 8 — die Rasterisierungskosten
       steigen quadratisch mit dem Radius. */
    var useBlur = mm(DESKTOP_Q).matches &&
                  (navigator.hardwareConcurrency || 4) >= 4;

    /* ---------- Text in Wort-Spans zerlegen ----------
       Leerzeichen bleiben echte Textnodes, sonst bricht der Zeilenumbruch.
       .reveal-word braucht im CSS display:inline-block, weil transform
       auf reinen inline-Elementen nicht greift. */
    function splitWords(el) {
      if (el.querySelector('.reveal-word')) return qsa('.reveal-word', el);
      var out = [];
      var parts = el.textContent.split(/(\s+)/);
      el.textContent = '';
      parts.forEach(function (part) {
        if (!part.length) return;
        if (/^\s+$/.test(part)) {
          el.appendChild(document.createTextNode(part));
          return;
        }
        var s = document.createElement('span');
        s.className = 'reveal-word';
        s.textContent = part;
        el.appendChild(s);
        out.push(s);
      });
      return out;
    }

    /* ---------- Startzustand der Titel ----------
       Identisch fuer beide Wege, deshalb ausgelagert.
       autoAlpha statt opacity: setzt bei 0 zusaetzlich visibility:hidden.
       Der unsichtbare Titel ist damit aus dem Compositing raus, dadurch
       kein z-Fighting zwischen den drei 3D-Ebenen in grid-area 1/1. */
    function primeTitles(titles) {
      gsap.set(titles, {
        autoAlpha: 0,
        rotationX: 92,               // negativ = von unten, positiv = von oben
        transformOrigin: '50% 50%',
        backfaceVisibility: 'hidden',
        force3D: true
      });
      titles.forEach(function (t, i) { t.style.zIndex = String(i + 1); });
    }

    /* ---------- Titel-Sequenz auf eine Timeline legen ----------
       Erst den VORHERIGEN hart wegschneiden, dann den neuen reinkippen,
       dann Standzeit. Nie sind zwei Titel gleichzeitig sichtbar —
       ueberlappende Schriftzuege werden auf #080808 matschig. */
    function fillTimeline(tl, titles) {
      titles.forEach(function (title, i) {
        if (i > 0) {
          tl.to(titles[i - 1], { autoAlpha: 0, duration: CUT, ease: 'none' });
        }
        tl.to(title, { rotationX: 0, autoAlpha: 1, duration: 1, ease: 'power2.out' });
        tl.to({}, { duration: 0.6 });    // Standzeit
      });
      tl.to({}, { duration: 0.5 });      // Nachlauf vor dem Loesen
    }

    /* ===============================================================
       WEG A — DESKTOP: GSAP-Pin
       =============================================================== */
    function buildPinned(stack, titles) {
      primeTitles(titles);

      var tl = gsap.timeline({
        scrollTrigger: {
          trigger: stack,                  // der Stack, NICHT die Section
          start: 'top top',
          // Scrollweg aus der TATSAECHLICHEN Stack-Hoehe, nicht aus innerHeight
          end: function () { return '+=' + stack.offsetHeight * PIN_FACTOR; },
          pin: true,
          pinSpacing: true,
          /* 0.2 statt true: rotationX laeuft durch 92 Grad auf 0, und nahe
             90 Grad vergroessert eine perspektivische Rotation jedes
             Scroll-Rauschen optisch stark. scrub:true glaettet nichts,
             jeder Tick geht 1:1 in rotationX. */
          scrub: 0.2,
          /* KEIN anticipatePin: es rendert den Pin einen Frame frueher und
             ist bei schnellem Hin- und Herscrollen selbst eine Ruckelquelle. */
          invalidateOnRefresh: true,
          refreshPriority: 1            // MUSS ueber dem Text-Trigger liegen
        }
      });

      fillTimeline(tl, titles);
    }

    /* ===============================================================
       WEG B — MOBILE: CSS-Sticky
       =============================================================== */
    function buildSticky(stack, titles) {
      primeTitles(titles);

      /* Spacer traegt die Scrollstrecke, der Stack klebt darin.
         position:relative, damit er selbst kein containing block fuer
         irgendetwas Unerwartetes wird. */
      var spacer = document.createElement('div');
      spacer.className = 'about-stack-spacer';
      spacer.style.position = 'relative';
      stack.parentNode.insertBefore(spacer, stack);
      spacer.appendChild(stack);

      /* KEIN will-change auf dem Stack: das wuerde einen containing block
         erzeugen und sticky in WebKit aushebeln. */
      stack.style.position = 'sticky';
      stack.style.top = '0px';

      /* Hoehe = Stack + Pin-Strecke, exakt wie GSAPs pin-spacer.
         Muss VOR jeder Messung stehen, deshalb an refreshInit statt an
         onRefresh: refreshInit feuert, bevor ScrollTrigger vermisst. */
      function sizeSpacer() {
        spacer.style.height = (stack.offsetHeight * (1 + PIN_FACTOR)) + 'px';
      }
      sizeSpacer();
      ScrollTrigger.addEventListener('refreshInit', sizeSpacer);

      var tl = gsap.timeline({
        scrollTrigger: {
          trigger: spacer,          // der Spacer klebt NICHT, der Stack schon
          /* Deckt sich exakt mit der Sticky-Strecke: top top ist der
             Moment, in dem der Stack anfaengt zu kleben, bottom bottom
             der, in dem der Spacer ihn wieder freigibt. */
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.2,
          invalidateOnRefresh: true,
          refreshPriority: 1
        }
      });

      fillTimeline(tl, titles);

      /* Aufraeumen beim Breakpoint-Wechsel. matchMedia ruft das selbst
         auf und revertet zusaetzlich alle hier erzeugten Tweens. */
      return function cleanup() {
        ScrollTrigger.removeEventListener('refreshInit', sizeSpacer);
        stack.style.removeProperty('position');
        stack.style.removeProperty('top');
        if (spacer.parentNode) {
          spacer.parentNode.insertBefore(stack, spacer);
          spacer.parentNode.removeChild(spacer);
        }
      };
    }

        /* ---------- Wort-Reveal ---------- */
    function buildWords(para, words) {
      gsap.to(words, {
        opacity: 1,
        y: '0em',
        filter: useBlur ? 'blur(0px)' : 'none',
        ease: 'none',
        duration: WORD_DUR,
        stagger: WORD_STAGGER,
        /* will-change nur waehrend der Animation. Dauerhaft gesetzt
           waeren es 30 permanente Compositing-Ebenen. */
        onStart: function () {
          this.targets().forEach(function (w) {
            w.style.willChange = 'transform, opacity, filter';
          });
        },
        onComplete: function () {
          this.targets().forEach(function (w) {
            w.style.willChange = 'auto';
            if (useBlur) w.style.filter = 'none';   // Ebene endgueltig aufloesen
          });
        },
        scrollTrigger: {
          trigger: para,
          start: 'top 90%',
          end: 'bottom 55%',
          /* scrub, NICHT once: ohne scrub laeuft der Reveal als Autoplay
             durch, sobald er einmal getriggert wurde.
             0.2 statt true: derselbe Wert wie der Titel-Stack darueber.
             Roher Scrub folgt jedem Scroll-Tick ungefiltert — bei 30
             Woertern mit Blur-Filter wird das Rauschen sichtbar. */
          scrub: 0.2,
          invalidateOnRefresh: true,
          refreshPriority: 0
        }
      });
    }

    function init() {
      var stack = qs('[data-title-stack]');
      var para = qs('[data-reveal="text"]');
      var titles = stack ? qsa('[data-reveal="title"]', stack) : [];
      var words = [];

      if (para) {
        words = splitWords(para);
        para.style.opacity = '1';
        gsap.set(words, REDUCE ? { opacity: 1 } : {
          opacity: 0,
          y: '0.25em',
          filter: useBlur ? 'blur(' + BLUR + 'px)' : 'none'
        });
      }

      titles.forEach(function (t) { t.style.opacity = ''; });

      if (REDUCE) { gsap.set(titles, { autoAlpha: 1 }); return; }

      /* Reihenfolge ist kritisch: Der Pin verschiebt alle Positionen
         darunter. Ein Trigger, der vorher erstellt wird, rechnet ohne
         Pin-Versatz und feuert zu frueh. Deshalb Titel VOR Woertern —
         refreshPriority 1 vs 0 sichert die Messreihenfolge zusaetzlich ab. */
      if (stack && titles.length) {
        /* gsap.matchMedia statt onBreakpoint: revertet beim Wechsel
           automatisch alle im Callback erzeugten Tweens und Trigger.
           Von Hand waere das ein kill()/clearProps-Block je Weg. */
        var media = gsap.matchMedia();
        media.add(DESKTOP_Q, function () { buildPinned(stack, titles); });
        media.add(MOBILE_Q,  function () { return buildSticky(stack, titles); });
      }

      if (words.length) buildWords(para, words);
    }

    var started = false;
    function start() { if (!started) { started = true; init(); } }
    onFonts(start);
    setTimeout(start, 3000);     // Sicherheitsnetz, falls fonts.ready haengt
  })();
  /* ===================================================================
     55  REFERENZEN — CLIP, GLAS, SHOWCASE
     NEU 13.12. — Port des Prototyps (Artifact "Referenzen-Section").

     Ablauf beim Scrollen (p = 0..1 ueber die Sticky-Strecke):
       0.00–0.45  Clip als Bildsequenz (Frames 0–48, endet vor dem Sprechen)
       0.45–0.52  Halt auf Blickkontakt
       0.04–0.20  Intro blendet aus
       0.52–0.62  Glas-Blur steigt gleichmaessig
       0.62–0.78  UI hebt sich gestaffelt aus dem Glas ab
       0.78–0.88  erste Demo-Vorschau blendet ein
       0.88–1.00  frei bedienbar, Section laeuft aus

     BEWUSST KEIN GSAP-PIN: .ref-sticky ist CSS position:sticky (im
     Designer). Grund wie Block 50 mobil: der Compositor haelt sticky
     selbst, kein Nachziehen auf iOS, und kein zweiter Pin direkt hinter
     dem About-Pin, der dessen Messung verschieben koennte.
     Deshalb auch kein ScrollTrigger hier — Block 99 muss nichts wissen.
     Die Position wird pro Frame aus getBoundingClientRect gelesen; das
     beruecksichtigt automatisch das Pin-Spacing von Block 50.

     Der Loop laeuft NUR, solange die Section im Bild ist
     (IntersectionObserver) — sonst null Kosten.

     Effekt-CSS liegt im Embed in der Section (Designer), nicht im Head.
     Dateien: assets.visybleone.de/referenzen/frames/{d,m}/000–048.webp
              assets.visybleone.de/referenzen/hero/<slug>-{d,m,t}.webp
     =================================================================== */
  (function () {
    var ref = qs('[data-ref]');
    if (!ref) return;

    /* ---------- Stellschrauben ---------- */
    var BASE     = 'https://assets.visybleone.de/referenzen/';
    var FRAMES   = 49;      // Frames 000–048; Clip endet, bevor Ken den Mund oeffnet
    var CLIP_END = 0.45;    // bis hier laeuft der Clip
    var BLUR_A   = 0.52;    // Ende des Halts / Blur-Start
    var BLUR_B   = 0.62;    // voller Blur
    var BLUR_PX  = 60;      // Endwert Blur
    var TINT     = 0.78;    // Endwert Toenung (= #161618c7 aus dem Embed)
    var LERP     = 0.18;    // Glaettung des Fortschritts, wie Lenis
    var PARALLAX = 0.25;    // Ein-/Ausstieg: Stage laeuft 0.75x -> liegt "unter" den Nachbarn
    var FACE_Y   = 2.6;     // Bildausschnitt: >2 schiebt nach oben, Gesicht bleibt im Bild
    var PRELOAD  = '150% 0px';  // Frames laden ~1.5 Viewports vorher
    var VISIBLE  = 5;       // sichtbare Thumbs; Endlos-Leiste erst bei mehr Projekten
    var CTA_EVERY = 3;      // Endlos-Modus: "Ihr Betrieb?" nach jeder 3. Karte

    /* ---------- Daten ----------
       type: 'demo' | 'client'. Die CTA-Karte wird automatisch angehaengt.
       Spaeter ggf. CMS-Collection "Referenzen" (braucht Plan-Upgrade). */
    var PROJECTS = [
      { type: 'demo', slug: 'kaltwarm', name: 'Kaltwarm',
        branch: 'Sanit\u00e4r & Heizung \u00b7 Winterhude',
        feats: 'Pendel-Hero, Vorher-Nachher-Schieber, Route per PLZ',
        url: 'https://demo.visybleone.de/kaltwarm/' },
      { type: 'demo', slug: 'tannur', name: 'Tannur',
        branch: 'Sauerteigb\u00e4ckerei \u00b7 Hamburg',
        feats: 'Laib \u00f6ffnet sich beim Scrollen, Vorbestellzettel',
        url: 'https://demo.visybleone.de/tannur/' },
      { type: 'demo', slug: 'frist', name: 'Frist',
        branch: 'Arbeitsrecht f\u00fcr Arbeitnehmer \u00b7 Barmbek',
        feats: 'Fristenrechner, Kontakt je nach Lage',
        url: 'https://demo.visybleone.de/frist/' },
      { type: 'demo', slug: 'kor', name: 'Kor',
        branch: 'Ocakba\u015f\u0131 \u00b7 Eimsb\u00fcttel',
        feats: 'Grill-Karte, Tischreservierung, wischbare Spie\u00dfe',
        url: 'https://demo.visybleone.de/kor/' },
      { type: 'demo', slug: 'matcha', name: 'Matcha',
        branch: 'Matcha-Bar \u00b7 Hammerbrook',
        feats: 'Scroll-Hero, Drink zusammenstellen, Vorbestellung',
        url: 'https://demo.visybleone.de/matcha/' }
    ];
    var CTA = { type: 'cta' };

    /* ---------- Elemente (Struktur aus dem Designer) ---------- */
    var sticky  = qs('.ref-sticky', ref);
    var stage   = qs('.ref-stage', ref);
    var cwrap   = qs('.ref-canvas-wrap', ref);
    var bgwrap  = qs('.ref-bgwrap', ref);
    var glass   = qs('.ref-glass', ref);
    var intro   = qs('.ref-intro', ref);
    var ui      = qs('.ref-ui', ref);
    var head    = qs('.ref-head', ref);
    var bar     = qs('.ref-bar', ref);
    var meter   = qs('.ref-meter', ref);
    var count   = qs('.ref-count', ref);
    var fill    = qs('.ref-line-fill', ref);
    var info    = qs('.ref-info', ref);
    if (!sticky || !stage || !cwrap || !bgwrap || !glass || !bar || !info) return;

    /* ---------- 55.1  Hilfen ---------- */
    function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
    function seg(p, a, b) { return clamp01((p - a) / (b - a)); }
    function ease(t) { return 1 - Math.pow(1 - t, 3); }   // cubic out
    function pad(n, l) { n = String(n); while (n.length < l) n = '0' + n; return n; }
    function isDesk() { return mm('(min-width: 992px)').matches; }

    /* Desktop: Vorschau scharf ueber dem Glas (Inans Wahl).
       < 992px schaltet das Embed-CSS sie wieder hinter das Glas. */
    stage.classList.add('is-sharp');

    /* ---------- 55.1b  Legende an PROJECTS anpassen ----------
       Legenden-Eintraege ohne passende Projekte werden ausgeblendet,
       damit beim Hinzufuegen eines Projekts nichts im Designer
       nachgezogen werden muss. Ueberschrift ist bewusst zahl-neutral. */
    (function () {
      // Legende: nur Typen zeigen, die es in PROJECTS auch gibt
      var hasDemo = false, hasClient = false;
      PROJECTS.forEach(function (p) {
        if (p.type === 'demo') hasDemo = true;
        if (p.type === 'client') hasClient = true;
      });
      qsa('.ref-legend-item', ref).forEach(function (it) {
        // Ring-Punkt = Demo, voller Punkt = Kundenprojekt
        var isDemo = !!it.querySelector('.ref-dot-ring');
        it.style.display = (isDemo ? hasDemo : hasClient) ? '' : 'none';
      });
    })();

    /* Wheel ueber der Leiste scrollt die Leiste, nicht die Seite */
    bar.setAttribute('data-lenis-prevent', '');

    /* ---------- 55.2  Eintraege bauen ---------- */
    var INFINITE = PROJECTS.length > VISIBLE;
    var entries = [];
    PROJECTS.forEach(function (p, i) {
      entries.push(p);
      if (INFINITE && (i + 1) % CTA_EVERY === 0) entries.push(CTA);
    });
    if (!INFINITE) entries.push(CTA);              // endlich: CTA am Ende

    var LOOPS = INFINITE ? 3 : 1;                  // Endlos: 3 Kopien, die mittlere ist "echt"
    var items = [];
    for (var k = 0; k < LOOPS; k++) items = items.concat(entries);
    var firstIdx = INFINITE ? entries.length : 0;  // erster aktiver Eintrag

    /* Vorschauen: eine pro Projekt, src erst beim Vorladen (55.6) */
    bgwrap.innerHTML = PROJECTS.map(function (p, i) {
      return '<div class="ref-bg" data-bg="' + i + '"><picture>' +
        '<source media="(max-width: 991px)" data-srcset="' + BASE + 'hero/' + p.slug + '-m.webp">' +
        '<img data-src="' + BASE + 'hero/' + p.slug + '-d.webp" alt="" decoding="async">' +
        '</picture></div>';
    }).join('') + '<div class="ref-scrim"></div>';
    var bgs = qsa('.ref-bg', bgwrap);

    /* Thumbs */
    bar.innerHTML = items.map(function (e, i) {
      if (e.type === 'cta') {
        return '<button type="button" class="ref-thumb is-cta" role="option" data-i="' + i +
          '" aria-label="Ihr Betrieb als N\u00e4chstes">+</button>';
      }
      return '<button type="button" class="ref-thumb" role="option" data-i="' + i +
        '" aria-label="' + e.name + '"><img data-src="' + BASE + 'hero/' + e.slug +
        '-t.webp" alt="" decoding="async"></button>';
    }).join('');
    var thumbs = qsa('.ref-thumb', bar);

    /* ---------- 55.3  Aktiver Eintrag ---------- */
    var active = -1, curBg = -1, swapT = null;

    function lastProjectBefore(i) {
      for (var j = i; j >= 0; j--) {
        if (items[j].type !== 'cta') return PROJECTS.indexOf(items[j]);
      }
      return PROJECTS.length - 1;
    }

    function infoHTML(e) {
      if (e.type === 'cta') {
        return '<span class="ref-chip">N\u00e4chstes Projekt</span>' +
          '<h3 class="ref-info-title">Ihr Betrieb als N\u00e4chstes?</h3>' +
          '<p class="ref-info-txt">Hier steht bald das erste echte Kundenprojekt. Vielleicht Ihres.</p>' +
          '<a class="ref-btn" href="#contact">Projekt anfragen</a>';
      }
      return '<span class="ref-chip">' + (e.type === 'demo' ? 'Demo \u00b7 fiktiver Betrieb' : 'Kundenprojekt') + '</span>' +
        '<h3 class="ref-info-title">' + e.name + '</h3>' +
        '<p class="ref-info-txt">' + e.branch + '<br>' + e.feats + '</p>' +
        '<a class="ref-btn" href="' + e.url + '" target="_blank" rel="noopener">' +
        (e.type === 'demo' ? 'Demo ansehen' : 'Projekt ansehen') + ' <span aria-hidden="true">\u2197</span></a>';
    }

    function setActive(i) {
      if (i === active) return;
      active = i;
      var e = items[i];

      thumbs.forEach(function (t, n) {
        t.classList.toggle('is-active', n === i);
        t.setAttribute('aria-selected', n === i ? 'true' : 'false');
      });

      // Zaehler + Linie zaehlen nur Projekte; die CTA behaelt die letzte Position
      var pi = e.type === 'cta' ? lastProjectBefore(i) : PROJECTS.indexOf(e);
      if (count) count.textContent = pad(pi + 1, 2) + ' / ' + pad(PROJECTS.length, 2);
      if (fill) {
        fill.style.setProperty('--seg', (100 / PROJECTS.length) + '%');
        fill.style.setProperty('--pos', pi);
      }

      // Vorschau: neue blendet oben ein, alte bleibt deckend darunter (kein Loch)
      if (pi !== curBg) {
        bgs.forEach(function (b, n) {
          b.classList.remove('is-prev');
          if (n === curBg) b.classList.add('is-prev');
          b.classList.toggle('is-on', n === pi);
        });
        curBg = pi;
      }

      // Text: kurz ausblenden, ersetzen, einblenden
      info.classList.add('is-swap');
      clearTimeout(swapT);
      swapT = setTimeout(function () {
        info.innerHTML = infoHTML(e);
        info.classList.remove('is-swap');
      }, 180);
    }

    /* ---------- 55.4  Leiste: Thumb in der Mitte = aktiv ---------- */
    function centerIndex() {
      var br = bar.getBoundingClientRect(), desk = isDesk();
      var mid = desk ? br.top + br.height / 2 : br.left + br.width / 2;
      var best = 0, bd = Infinity;
      thumbs.forEach(function (t, i) {
        var r = t.getBoundingClientRect();
        var d = Math.abs((desk ? r.top + r.height / 2 : r.left + r.width / 2) - mid);
        if (d < bd) { bd = d; best = i; }
      });
      return best;
    }

    function scrollToThumb(i, smooth) {
      var t = thumbs[i], desk = isDesk();
      var off = desk
        ? t.offsetTop - (bar.clientHeight - t.offsetHeight) / 2
        : t.offsetLeft - (bar.clientWidth - t.offsetWidth) / 2;
      var opt = { behavior: smooth === false ? 'auto' : 'smooth' };
      opt[desk ? 'top' : 'left'] = off;
      bar.scrollTo(opt);
    }

    bar.addEventListener('scroll', function () { setActive(centerIndex()); }, { passive: true });

    // Endlos: nach dem Auslaufen unsichtbar in die mittlere Kopie springen
    function recenter() {
      if (!INFINITE) return;
      var n = entries.length, i = centerIndex();
      if (i < n || i >= 2 * n) {
        var j = n + (i % n);
        scrollToThumb(j, false);
        active = -1;
        setActive(j);
      }
    }
    if ('onscrollend' in window) bar.addEventListener('scrollend', recenter);
    else {
      var endT;
      bar.addEventListener('scroll', function () {
        clearTimeout(endT); endT = setTimeout(recenter, 140);
      }, { passive: true });
    }

    // Klick + Pfeiltasten
    bar.addEventListener('click', function (e) {
      var t = e.target.closest('.ref-thumb');
      if (t) scrollToThumb(+t.getAttribute('data-i'));
    });
    bar.addEventListener('keydown', function (e) {
      var step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      scrollToThumb(Math.min(thumbs.length - 1, Math.max(0, centerIndex() + step)));
    });

    /* ---------- 55.5  Bildsequenz ----------
       Satz EINMALIG waehlen (wie Block 30): ein Wechsel beim Drehen
       wuerde alle Frames neu laden. Mobil = nativer 9:16-Ausschnitt. */
    var SET = BASE + (mm('(max-width: 767px) and (orientation: portrait)').matches ? 'frames/m/' : 'frames/d/');
    var canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    cwrap.appendChild(canvas);
    var ctx = canvas.getContext('2d');
    var imgs = [], lastFrame = 0;

    function draw(i, force) {
      if (!force && i === lastFrame) return;
      // Noch nicht geladen -> naechstbeste fruehere Frame statt Loch
      var im = imgs[i];
      for (var j = i; j >= 0 && !(im && im.complete && im.naturalWidth); j--) im = imgs[j];
      if (!im || !im.naturalWidth) return;
      lastFrame = i;
      var cw = canvas.width, ch = canvas.height;
      var s = Math.max(cw / im.naturalWidth, ch / im.naturalHeight);
      var w = im.naturalWidth * s, h = im.naturalHeight * s;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(im, (cw - w) / 2, (ch - h) / FACE_Y, w, h);
    }

    function sizeCanvas() {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(sticky.clientWidth * dpr);
      canvas.height = Math.round(sticky.clientHeight * dpr);
      draw(lastFrame, true);
    }

    /* ---------- 55.6  Vorladen (einmalig, kurz vor der Section) ---------- */
    var loaded = false;
    function preload() {
      if (loaded) return;
      loaded = true;
      for (var i = 0; i < FRAMES; i++) {
        var im = new Image();
        im.decoding = 'async';
        if (i === 0) im.onload = function () { draw(0, true); };
        im.src = SET + pad(i, 3) + '.webp';
        imgs.push(im);
      }
      // Vorschauen + Thumbs: data-* -> echte Quelle
      qsa('[data-srcset]', bgwrap).forEach(function (s) { s.srcset = s.getAttribute('data-srcset'); });
      qsa('img[data-src]', ref).forEach(function (im) { im.src = im.getAttribute('data-src'); });
    }

    /* ---------- 55.7  Scroll-Zustand ---------- */
    var smooth = 0;

    function render(p) {
      var r = ref.getBoundingClientRect(), vh = sticky.clientHeight;

      // Parallax nur beim Ein-/Ausstieg (vor bzw. nach der Sticky-Phase)
      var par = r.top > 0 ? -r.top * PARALLAX : (r.bottom < vh ? (vh - r.bottom) * PARALLAX : 0);
      stage.style.setProperty('--ref-par', par.toFixed(1) + 'px');

      draw(Math.round(seg(p, 0, CLIP_END) * (FRAMES - 1)));

      // Glas: Blur + Toenung wachsen linear
      var b = seg(p, BLUR_A, BLUR_B);
      var bf = 'blur(' + (b * BLUR_PX).toFixed(1) + 'px) saturate(' + (1 + b * 0.8).toFixed(3) +
               ') brightness(' + (1 - b * 0.15).toFixed(3) + ')';
      glass.style.webkitBackdropFilter = bf;
      glass.style.backdropFilter = bf;
      glass.style.backgroundColor = 'rgba(22,22,24,' + (b * TINT).toFixed(3) + ')';
      glass.style.visibility = b > 0 ? 'visible' : 'hidden';

      // Erste Vorschau erst, wenn die UI steht
      var v = ease(seg(p, 0.78, 0.88));
      bgwrap.style.opacity = v;
      bgwrap.style.transform = 'scale(' + (1.03 - v * 0.03).toFixed(4) + ')';
      bgwrap.style.visibility = v > 0 ? 'visible' : 'hidden';

      if (intro) {
        var io = 1 - ease(seg(p, 0.04, 0.2));
        intro.style.opacity = io;
        intro.style.transform = 'translateY(' + ((1 - io) * -24).toFixed(1) + 'px)';
      }

      // Rise: gestaffelt aus dem Glas, aktive Thumb zuerst
      var r0 = ease(seg(p, 0.62, 0.70));
      if (head) head.style.setProperty('--rise', r0);
      thumbs.forEach(function (t, n) {
        var d = Math.abs(n - firstIdx) * 0.025;
        t.style.setProperty('--rise', ease(seg(p, 0.64 + d, 0.72 + d)));
      });
      if (meter) meter.style.setProperty('--rise', ease(seg(p, 0.68, 0.76)));
      info.style.setProperty('--rise', ease(seg(p, 0.70, 0.78)));
      if (ui) ui.classList.toggle('is-live', r0 > 0.95);
    }

    function tick() {
      var r = ref.getBoundingClientRect();
      var target = clamp01(-r.top / (r.height - sticky.clientHeight));
      smooth += (target - smooth) * LERP;
      if (Math.abs(target - smooth) < 0.0005) smooth = target;
      render(smooth);
    }

    /* ---------- 55.8  Loop nur im Bild ----------
       gsap.ticker statt eigenem rAF: ein Renderloop fuer alles (Block 01). */
    var running = false, rafId = null;
    function rafLoop() { tick(); rafId = requestAnimationFrame(rafLoop); }
    function startLoop() {
      if (running) return;
      running = true;
      if (GS) gsap.ticker.add(tick); else rafLoop();
    }
    function stopLoop() {
      if (!running) return;
      running = false;
      if (GS) gsap.ticker.remove(tick); else cancelAnimationFrame(rafId);
    }

    // Zwei Beobachter: einer laedt frueh vor, einer schaltet den Loop
    new IntersectionObserver(function (en) {
      if (en[0].isIntersecting) preload();
    }, { rootMargin: PRELOAD }).observe(ref);

    /* GEAENDERT 13.12. — SPEICHER AUF iOS:
       Canvas, Vollbild-Glas (backdrop-filter 60px) und Vorschaubilder
       blieben als Grafik-Ebenen im Speicher, auch weit ausserhalb der
       Section. Folge am iPhone: farbige Artefakt-Linien an anderen Stellen
       der Seite (Hero), weg nach Tippen. Ausserhalb eines halben
       Viewports Abstand setzt .is-off die Stage auf display:none
       (Embed-CSS) — der Canvas-Inhalt bleibt dabei erhalten. */
    ref.classList.add('is-off');
    new IntersectionObserver(function (en) {
      ref.classList.toggle('is-off', !en[0].isIntersecting);
    }, { rootMargin: '50% 0px' }).observe(ref);

    if (!REDUCE) {
      new IntersectionObserver(function (en) {
        if (en[0].isIntersecting) startLoop();
        else { tick(); stopLoop(); }     // letzter Stand, dann Ruhe
      }).observe(ref);
    }

    /* ---------- 55.9  Start + Resize ---------- */
    function layout() {
      sizeCanvas();
      scrollToThumb(active >= 0 ? active : firstIdx, false);
      if (active < 0) setActive(firstIdx);
    }

    onFonts(function () {
      layout();
      if (REDUCE) {
        // Kein Scrub: Endzustand (Sichtbarkeit regelt das Embed-CSS)
        preload();
        imgs[FRAMES - 1].onload = function () { draw(FRAMES - 1, true); };
        bgwrap.style.opacity = 1;
      }
    });

    // Nur Breite zaehlt: die URL-Leiste auf iOS aendert staendig die Hoehe
    var lastW = window.innerWidth, resizeRaf = null;
    window.addEventListener('resize', function () {
      if (window.innerWidth === lastW) return;
      lastW = window.innerWidth;
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(layout);
    });
  })();

  /* ===================================================================
     60  PRICING — ELECTRIC BORDER
     Vanilla-Port der React-Bits-Canvas-Logik. Bewusst KEIN SVG-Filter:
     feTurbulence + feDisplacementMap ergibt Wackeln, keine Blitze.
     Desktop: nur bei Hover aktiv, SPEED runterdrehen bringt nichts fuer
     die Performance, rAF laeuft trotzdem mit 60fps.
     Touch/Mobile (kein Hover-Support): Sichtbarkeit im Viewport ersetzt
     den Hover, per IntersectionObserver.

     GEAENDERT: EIN gemeinsamer Observer statt einem pro Karte. Vorher
     konnten beim Scrollen zwei Karten gleichzeitig ueber der Schwelle
     liegen und liefen dann parallel — zwei Canvas-rAF-Loops gleichzeitig,
     unnoetiger Akkuverbrauch. Jetzt laeuft auf Touch immer nur die
     sichtbarste Karte, der Rest wird aktiv gestoppt.
     =================================================================== */
  (function () {
    if (REDUCE) return;
    var cards = qsa('[data-electric="true"]');
    if (!cards.length) return;

    /* ---------- Stellschrauben ---------- */
    var COLOR = '#DCEBFF',   // kuehles Weiss-Blau; Weiss allein hat zu wenig Glow
        SPEED = 0.5,         // Zeitfortschritt der Noise
        CHAOS = 0.045,       // Amplitude der Verzerrung
        RADIUS = 20,         // MUSS dem Card-Radius entsprechen
        THICKNESS = 1.5,
        OFFSET = 60,         // Puffer gegen abgeschnittene Ausschlaege
        DISPLACE = 60,       // Ausschlag der Blitze in px
        STOP_DELAY = 400,    // Nachlauf, sonst greift schneller Card-Wechsel nicht
        TOUCH_THRESHOLD = 0.35;  // Sichtbarkeitsanteil, ab dem Touch den Effekt startet

    // Einmalig ermittelt, gilt fuer die gesamte Session (kein Resize-Fall
    // von Touch zu Maus mitten im Besuch, den muesste man abdecken).
    var isTouch = mm('(hover: none)').matches;

    /* ---------- Noise ---------- */
    function random(x) { return (Math.sin(x * 12.9898) * 43758.5453) % 1; }

    function noise2D(x, y) {
      var i = Math.floor(x), j = Math.floor(y);
      var fx = x - i, fy = y - j;
      var a = random(i + j * 57),       b = random(i + 1 + j * 57);
      var c = random(i + (j + 1) * 57), d = random(i + 1 + (j + 1) * 57);
      var ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      return a * (1 - ux) * (1 - uy) + b * ux * (1 - uy) +
             c * (1 - ux) * uy + d * ux * uy;
    }

    // Mehrere Oktaven = fraktale Unruhe, erste Oktave bewusst flach
    function octavedNoise(x, time, seed) {
      var y = 0, amplitude = CHAOS, frequency = 10;
      for (var i = 0; i < 10; i++) {
        y += (i === 0 ? 0 : amplitude) *
             noise2D(frequency * x + seed * 100, time * frequency * 0.3);
        frequency *= 1.6;
        amplitude *= 0.7;
      }
      return y;
    }

    /* ---------- Geometrie ---------- */
    function cornerPoint(cx, cy, r, startAngle, arc, p) {
      var a = startAngle + p * arc;
      return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
    }

    // Punkt auf dem Umfang eines Rechtecks mit runden Ecken, t = 0..1
    function rectPoint(t, left, top, w, h, r) {
      var sw = w - 2 * r, sh = h - 2 * r, arc = (Math.PI * r) / 2;
      var d = t * (2 * sw + 2 * sh + 4 * arc), acc = 0;

      if (d <= acc + sw) return { x: left + r + ((d - acc) / sw) * sw, y: top };
      acc += sw;
      if (d <= acc + arc) return cornerPoint(left + w - r, top + r, r, -Math.PI / 2, Math.PI / 2, (d - acc) / arc);
      acc += arc;
      if (d <= acc + sh) return { x: left + w, y: top + r + ((d - acc) / sh) * sh };
      acc += sh;
      if (d <= acc + arc) return cornerPoint(left + w - r, top + h - r, r, 0, Math.PI / 2, (d - acc) / arc);
      acc += arc;
      if (d <= acc + sw) return { x: left + w - r - ((d - acc) / sw) * sw, y: top + h };
      acc += sw;
      if (d <= acc + arc) return cornerPoint(left + r, top + h - r, r, Math.PI / 2, Math.PI / 2, (d - acc) / arc);
      acc += arc;
      if (d <= acc + sh) return { x: left, y: top + h - r - ((d - acc) / sh) * sh };
      acc += sh;
      return cornerPoint(left + r, top + r, r, Math.PI, Math.PI / 2, (d - acc) / arc);
    }

    /* ---------- Eine Karte einrichten ----------
       Gibt start/stop nach aussen, damit die Touch-Orchestrierung
       ausserhalb ueber alle Karten hinweg entscheiden kann, welche
       laeuft — statt dass jede Karte sich selbst verwaltet. */
    function initCard(card) {
      var container = document.createElement('div');
      container.className = 'eb-canvas-container';
      var canvas = document.createElement('canvas');
      container.appendChild(canvas);

      var glow = document.createElement('div');
      glow.className = 'eb-bg-glow';

      card.insertBefore(glow, card.firstChild);
      card.insertBefore(container, card.firstChild);

      var ctx = canvas.getContext('2d');
      var w = 0, h = 0, dpr = 1;
      var time = 0, lastFrame = 0, rafId = null, stopTimer = null;

      function resize() {
        var rect = card.getBoundingClientRect();
        w = rect.width + OFFSET * 2;
        h = rect.height + OFFSET * 2;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        canvas.style.width = w + 'px';
        canvas.style.height = h + 'px';
      }

      function draw(now) {
        if (!lastFrame) lastFrame = now;
        time += ((now - lastFrame) / 1000) * SPEED;
        lastFrame = now;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.scale(dpr, dpr);

        ctx.strokeStyle = COLOR;
        ctx.lineWidth = THICKNESS;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowColor = COLOR;
        ctx.shadowBlur = 6;

        var bw = w - 2 * OFFSET, bh = h - 2 * OFFSET;
        var r = Math.min(RADIUS, Math.min(bw, bh) / 2);
        var samples = Math.floor((2 * (bw + bh) + 2 * Math.PI * r) / 2);

        ctx.beginPath();
        for (var i = 0; i <= samples; i++) {
          var p = i / samples;
          var pt = rectPoint(p, OFFSET, OFFSET, bw, bh, r);
          var x = pt.x + octavedNoise(p * 8, time, 0) * DISPLACE;
          var y = pt.y + octavedNoise(p * 8, time, 1) * DISPLACE;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();

        rafId = requestAnimationFrame(draw);
      }

      function start() {
        // Laufenden Stop-Timer abbrechen, sonst blendet er wieder aus
        if (stopTimer) { clearTimeout(stopTimer); stopTimer = null; }
        container.classList.add('is-active');
        glow.classList.add('is-active');
        if (rafId) return;               // Loop laeuft schon, nur einblenden
        resize();
        lastFrame = 0;
        rafId = requestAnimationFrame(draw);
      }

      function stop() {
        container.classList.remove('is-active');
        glow.classList.remove('is-active');
        if (stopTimer) clearTimeout(stopTimer);
        // Loop erst nach dem Ausblenden anhalten
        stopTimer = setTimeout(function () {
          stopTimer = null;
          if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
          }
        }, STOP_DELAY);
      }

      // Touch bekommt hier keinen eigenen Observer mehr — das uebernimmt
      // die Orchestrierung unten, ueber alle Karten hinweg.
      if (!isTouch) {
        card.addEventListener('mouseenter', start);
        card.addEventListener('mouseleave', stop);
      }

      window.addEventListener('resize', function () { if (rafId) resize(); });

      return { start: start, stop: stop };
    }

    var instances = cards.map(function (card) {
      return { card: card, api: initCard(card) };
    });

    /* ---------- Touch: EIN Observer, EINE aktive Karte ----------
       Mehrere Thresholds statt einem einzelnen Wert: liefert bei jedem
       Ueberschreiten einen aktuellen intersectionRatio, nicht nur ein
       binäres "sichtbar/unsichtbar" an der 35%-Marke. Nur so laesst sich
       zuverlaessig bestimmen, WELCHE von mehreren gleichzeitig sichtbaren
       Karten die sichtbarste ist. */
    if (isTouch) {
      var THRESHOLDS = [0, 0.2, TOUCH_THRESHOLD, 0.5, 0.65, 0.8, 1];

      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          entry.target.__ratio = entry.isIntersecting ? entry.intersectionRatio : 0;
        });

        var best = null, bestRatio = TOUCH_THRESHOLD;
        instances.forEach(function (inst) {
          var r = inst.card.__ratio || 0;
          if (r >= bestRatio) { bestRatio = r; best = inst; }
        });

        instances.forEach(function (inst) {
          if (inst === best) inst.api.start(); else inst.api.stop();
        });
      }, { threshold: THRESHOLDS });

      instances.forEach(function (inst) { observer.observe(inst.card); });
    }
  })();
   

  /* ===================================================================
     70  FAQ — HOVER- UND KLICK-LOGIK
     Horizontales Akkordeon. Auf Zeigergeraeten oeffnet Hover, auf Touch
     der Tap.

     GEAENDERT gegenueber der Vorversion:
     1. Die Geraeteart wird LIVE abgefragt, nicht einmal beim Laden.
        Ein iPad mit Magic Keyboard oder ein Surface wechselt zwischen
        Touch und Maus, waehrend die Seite offen ist.
     2. Der mouseleave-Reset auf dem Wrapper laeuft NUR auf echten
        Zeigergeraeten. Touch-Browser synthetisieren mouseleave: tippte
        man eine Card an und danach daneben, sprang die Auswahl hart auf
        Card 1 zurueck — die eben geoeffnete Card fiel auf 72px zusammen.
        Das war die Ursache fuer das "Karte verkleinert sich" auf Mobile.
     3. Die Cards bekommen role und aria-expanded. Vorher waren es sieben
        fokussierbare Divs ohne Rolle und ohne Zustand — ein Screenreader
        hat nicht angesagt, dass sich beim Fokus etwas oeffnet.
     4. Enter und Leertaste aktivieren. Mit role="button" wird das
        erwartet, ein Div liefert es nicht von selbst.
     =================================================================== */
  (function () {
    var wrapper = qs('.faq-wrapper');
    var cards = qsa('.faq-card');
    if (!wrapper || !cards.length) return;

    /* Live-Abfrage statt Momentaufnahme. matchMedia wertet bei jedem
       .matches neu aus, der Wert ist also immer aktuell. */
    var POINTER = mm('(hover: hover) and (pointer: fine)');
    function hasPointer() { return POINTER.matches; }

    var defaultCard = qs('.faq-card.is-open') || cards[0];

    function openOnly(card) {
      cards.forEach(function (c) {
        var open = (c === card);
        c.classList.toggle('is-open', open);
        c.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }

    cards.forEach(function (card) {
      card.setAttribute('tabindex', '0');
      card.setAttribute('role', 'button');

      /* Hover oeffnet nur, wenn wirklich ein Zeiger da ist. Auf Touch
         feuert mouseenter zwar auch, aber dort uebernimmt der Klick —
         sonst laufen zwei Wege auf dasselbe Ziel. */
      card.addEventListener('mouseenter', function () {
        if (hasPointer()) openOnly(card);
      });

      /* Tastatur: Fokus oeffnet, damit man beim Durchtabben sieht,
         wo man ist. */
      card.addEventListener('focus', function () { openOnly(card); });

      /* Klick immer, nicht nur auf Touch. Auf Trackpads und bei
         Nutzern, die nach dem Hover noch bestaetigen wollen, ist das
         das erwartete Verhalten. */
      card.addEventListener('click', function () { openOnly(card); });

      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
          e.preventDefault();          // Leertaste wuerde sonst scrollen
          openOnly(card);
        }
      });
    });

    /* KEIN Reset mehr beim Verlassen (18.12.): Die zuletzt geoeffnete
       Card bleibt offen, auf allen Breakpoints und Geraeten. Vorher sprang
       die Auswahl mit der Maus beim Verlassen der Section auf Card 1
       zurueck. Card 1 ist nur der Startzustand beim Laden. */

    openOnly(defaultCard);
  })();

  /* ===================================================================
     80  CONTACT — FILL-STATE
     Webflow trimmt den Placeholder im Designer weg, deshalb greift
     :placeholder-shown nicht. Ersatz: Klasse is-filled per JS.
     =================================================================== */
  (function () {
    var inputs = qsa('.contact-input');
    if (!inputs.length) return;

    function sync(el) {
      el.classList.toggle('is-filled', el.value.trim() !== '');
    }

    inputs.forEach(function (el) {
      sync(el);                                      // Autofill beim Laden
      on(el, 'input change blur', function () { sync(el); });
    });

    // Autofill kommt bei manchen Browsern erst nach load
    window.addEventListener('load', function () { inputs.forEach(sync); });
  })();

  /* ===================================================================
     81  CONTACT — MARBLES PARALLAX
     14.12.: Tiefe folgt jetzt der EBENE, nicht dem Vorzeichen von
     data-marble. Vorher waren beide Tiefen-Hinweise verdreht: die Marbles
     HINTER dem Glas liefen gegen den Scroll (schneller als die Seite =
     wirkt nah), die VOR dem Glas mit dem Scroll (hinkt nach = wirkt fern).
     Jetzt wie echte Parallaxe:
       .is-behind  hinkt der Seite nach (y waechst mit dem Scroll), langsam
       .is-top     laeuft der Seite voraus (y sinkt), schnell
     Innerhalb einer Ebene: groesser = naeher = etwas schneller.
     data-marble="0" laesst eine Marble weiterhin stillstehen.
     Groessen/Schatten der vorderen Ebene: Site-Head, Block FIXES 14.12.
     =================================================================== */
  (function () {
    if (!GS || REDUCE) return;

    /* ---------- Stellschrauben ---------- */
    var FAR_SLOW = 0.22,      // hinter dem Glas: kleinste Marble
        FAR_FAST = 0.50,      // hinter dem Glas: groesste Marble
        NEAR_SLOW = 0.90,     // vor dem Glas: kleinste Marble
        NEAR_FAST = 1.35,     // vor dem Glas: groesste Marble
        BASE_WIDE = 260,      // Basisdistanz in px, Desktop
        BASE_NARROW = 130;    // unter 768px

    function init() {
      var marbles = qsa('[data-marble]');
      if (!marbles.length) return;

      /* Trigger ist die Section, nicht der Layer: der Layer hat keine
         eigene Hoehe, seine Kinder sind absolut positioniert. */
      var scope = marbles[0].closest('section');
      if (!scope) return;

      var BASE = mm('(max-width: 767px)').matches ? BASE_NARROW : BASE_WIDE;

      /* Groessenspanne je Ebene getrennt messen (vorn 25-110px, hinten
         25-250px — gemeinsam gerechnet wuerden die vorderen alle gleich
         langsam). */
      function range(list) {
        var s = list.map(function (el) { return el.offsetWidth || 1; });
        return { min: Math.min.apply(null, s), span: Math.max.apply(null, s) - Math.min.apply(null, s) };
      }
      var near = marbles.filter(function (el) { return !!el.closest('.is-top'); });
      var far = marbles.filter(function (el) { return !el.closest('.is-top'); });
      var rNear = near.length ? range(near) : null;
      var rFar = far.length ? range(far) : null;

      /* 20.12.: jede Marble mit EIGENEM ScrollTrigger statt einer gemeinsamen
         Timeline. Vorher scrub 1.2 fuer alle -> mobil (alle vorderen fast
         gleich gross) liefen sie im gleichen Tempo los und stoppten
         gleichzeitig. Jetzt eigene Traegheit je Marble:
           hinten traeger als vorn (weiter weg = traeger),
           innerhalb der Ebene: kleiner = traeger.
         Dazu vorn ein leichter seitlicher Drift, abwechselnd links/rechts. */
      var SCRUB_NEAR = 0.6,    // vorn, groesste Marble
          SCRUB_FAR = 1.3,     // hinten, groesste Marble
          SCRUB_SPREAD = 1.0,  // Zuschlag fuer die kleinste Marble der Ebene
          DRIFT_X = 10;        // px seitlich (nur vorn), 0 = aus

      marbles.forEach(function (el, i) {
        var raw = parseFloat(el.getAttribute('data-marble'));
        if (!raw) return;                    // 0 = steht still

        var isNear = !!el.closest('.is-top');
        var r = isNear ? rNear : rFar;
        var t = r.span > 0 ? ((el.offsetWidth || 1) - r.min) / r.span : 0;
        var speed = isNear
          ? NEAR_SLOW + t * (NEAR_FAST - NEAR_SLOW)
          : FAR_SLOW + t * (FAR_FAST - FAR_SLOW);
        /* vorn: der Seite voraus (negativ), hinten: hinkt nach (positiv) */
        var d = (isNear ? -1 : 1) * speed * BASE;

        /* Symmetrischer Weg -d -> +d: y=0 liegt exakt in der Mitte der
           Section, also genau auf der im Designer eingestellten Position. */
        var lag = (isNear ? SCRUB_NEAR : SCRUB_FAR) + (1 - t) * SCRUB_SPREAD;
        var dx = isNear ? (i % 2 ? 1 : -1) * DRIFT_X * (0.6 + t * 0.4) : 0;
        gsap.fromTo(el, { y: -d, x: -dx }, {
          y: d, x: dx, ease: 'none', force3D: true,
          scrollTrigger: {
            trigger: scope,
            start: 'top bottom',             // Section betritt den Viewport
            end: 'bottom top',
            scrub: lag,                      // Traegheit je Marble
            invalidateOnRefresh: true
          }
        });
      });
    }

    if (document.readyState === 'complete') init();
    else window.addEventListener('load', init);
  })();


  /* ===================================================================
     82  CONTACT — FUNNEL (20.12.)
     Aus dem Kontaktformular wird eine Frage pro "Seite":
     Branche -> Vorhaben -> Paket -> Name/E-Mail (+ optionale Anmerkung).
     Markup + CSS fuer Schritt 1-3, Kopfzeile und Erfolg liegen im
     HtmlEmbed als erstes Kind von #email-form (Klassen funnel-*).
     Schritt 4 baut dieser Block zur Laufzeit aus den bestehenden
     Webflow-Feldern zusammen — Webflow sendet also weiter ein einziges
     Formular "Kontaktanfrage", die Radios landen als Branche/Vorhaben/
     Paket in der Mail.
     Ohne JS: kein .is-funnel -> alles steht untereinander, Formular
     funktioniert wie bisher.
     Erfolg (20.12.): Leuchtpunkt laeuft einmal um den Button, danach
     druckt sich ein Beleg aus einem Schlitz (GSAP), Stempel "Eingegangen".
     Weiterschalten per KLICK, nicht per change: ein bereits gewaehlter
     Chip feuert nach "Zurueck" kein change mehr -> man kam nicht weiter.
     =================================================================== */
  (function () {
    var form = qs('#contact #email-form');
    if (!form) return;
    var stage = qs('.funnel-stage', form);
    var tpl = document.getElementById('funnel-tpl');
    var head4 = qs('.funnel-head4', form);
    var info = qs('.p-info-wrapper', form);
    var msg = qs('.meassage-wrapper', form);
    var consent = qs('.form-consent-row', form);
    var btn = qs('input[type="submit"]', form);
    if (!stage || !tpl || !tpl.content || !head4 || !info || !msg || !consent || !btn) return;

    /* ---------- Stellschrauben ---------- */
    var OUT_MS = REDUCE ? 0 : 300;     // alter Schritt blendet aus
    var NEXT_MS = REDUCE ? 0 : 380;    // Pause nach Auswahl (Sweep sichtbar)
    var HEIGHT_MS = REDUCE ? 0 : 600;  // Hoehenanimation der Buehne
    var ANSWER_H = 24;                 // "Antwort bis" = jetzt + X Stunden
    var LAP_MS = REDUCE ? 0 : 1500;    // Leuchtpunkt-Runde; Erfolg kommt fruehestens danach
    var FEEDS = 9;                     // Vorschuebe beim Beleg-Druck
    var LAP_EASE = 'cubic-bezier(.4,0,.2,1)';  // Tempo der Leuchtpunkt-Runde ('linear' = gleichmaessig)

    var wrap = form.parentNode;                       // .w-form
    var done = qs('.w-form-done', wrap);
    var fail = qs('.w-form-fail', wrap);
    var back = qs('.funnel-back', form);
    var count = qs('.funnel-count', form);
    var bar = qs('.funnel-bar i', form);
    var T = tpl.content;
    function part(sel) { return qs(sel, T).cloneNode(true); }

    /* ---------- 82.1  Schritt 4 aus den Webflow-Feldern bauen ---------- */
    var s4 = document.createElement('div');
    s4.className = 'funnel-step is-last';
    s4.setAttribute('role', 'group');
    s4.setAttribute('aria-labelledby', 'funnel-q4');
    // Frage + Hinweis einzeln einhaengen, damit sie gestaffelt einblenden
    while (head4.firstElementChild) s4.appendChild(head4.firstElementChild);
    head4.parentNode.removeChild(head4);
    s4.appendChild(info);

    // "Noch etwas?" klappt die Anmerkung auf; Textarea ist nicht mehr Pflicht
    var add = part('.funnel-add');
    var note = document.createElement('div');
    note.className = 'funnel-note';
    note.setAttribute('aria-hidden', 'true');
    var noteIn = document.createElement('div');
    note.appendChild(noteIn);
    noteIn.appendChild(msg);
    var ta = qs('textarea', msg);
    var noteLabel = qs('.contact-label', msg);
    if (ta) { ta.removeAttribute('required'); ta.tabIndex = -1; }
    if (noteLabel) noteLabel.textContent = qs('[data-txt="note"]', T).textContent;
    if (ta && !ta.id) ta.id = 'Nachricht';
    add.setAttribute('aria-controls', ta ? ta.id : '');
    s4.appendChild(add);
    s4.appendChild(note);
    s4.appendChild(consent);

    // Absenden in eigenen Wrapper mit Ring (ein <input> kann keine Kinder)
    var send = document.createElement('div');
    send.className = 'funnel-send';
    btn.parentNode.insertBefore(send, btn);
    send.appendChild(btn);
    // Leuchtpunkt, der beim Senden einmal um den Button laeuft
    send.insertAdjacentHTML('beforeend',
      '<svg class="funnel-lap" aria-hidden="true"><path/></svg>');
    s4.appendChild(send);
    stage.appendChild(s4);

    // Fehlertexte unter die Pflichtfelder
    // Ueber die Designer-Klassen suchen: Webflow schreibt name="name"
    // (klein), der Anzeigename steht nur in data-name
    var nameIn = qs('.contact-input.is-name', info);
    var mailIn = qs('.contact-input.is-mail', info) || qs('input[type="email"]', info);
    var okIn = qs('input[type="checkbox"]', consent);
    var rows = {
      name: nameIn && nameIn.closest('.form-field-row'),
      mail: mailIn && mailIn.closest('.form-field-row-email'),
      ok: consent
    };
    Object.keys(rows).forEach(function (k) {
      if (!rows[k]) return;
      var err = part('[data-err="' + k + '"]');
      // Einwilligung ist eine Flex-Zeile (Checkbox + Text) -> Fehler danach
      if (k === 'ok') rows[k].parentNode.insertBefore(err, rows[k].nextSibling);
      else rows[k].appendChild(err);
    });

    var steps = qsa('.funnel-step', stage);
    var LAST = steps.length - 1;
    var cur = 0, moving = false, arrowNav = false;

    form.classList.add('is-funnel');
    form.setAttribute('novalidate', '');      // eigene Fehleranzeige statt Browser-Bubbles
    steps[0].classList.add('is-cur');

    /* ---------- 82.2  Wechsel zwischen Schritten ---------- */
    var refreshT;
    function refreshLater() {
      if (!GS) return;
      clearTimeout(refreshT);
      // Formular wird hoeher/niedriger -> Marbles-Trigger (81) neu vermessen
      refreshT = setTimeout(function () { ScrollTrigger.refresh(); }, 700);
    }

    function ui() {
      back.classList.toggle('is-on', cur > 0);
      count.textContent = (cur + 1) + ' / ' + (LAST + 1);
      bar.style.width = ((cur + 1) / (LAST + 1) * 100) + '%';
    }

    function go(to, dir) {
      if (moving || to === cur || to < 0 || to > LAST) return;
      var from = steps[cur], next = steps[to];
      moving = true;
      stage.style.height = stage.offsetHeight + 'px';
      from.classList.remove('is-cur');
      from.classList.add('is-out');
      from.classList.toggle('is-rev', dir < 0);
      next.classList.toggle('is-rev', dir < 0);

      setTimeout(function () {
        from.classList.remove('is-out', 'is-rev');
        next.classList.add('is-cur');
        stage.style.height = next.offsetHeight + 'px';
        cur = to;
        moving = false;
        ui();
        // Fokus mitnehmen (Tastatur/Screenreader), ohne zu springen
        var f = qs('input:checked', next) || qs('input, button', next);
        if (f) { try { f.focus({ preventScroll: true }); } catch (e) {} }
        // Hoehe danach freigeben, sonst waechst die Buehne beim
        // Aufklappen der Anmerkung oder bei Fehlertexten nicht mit
        setTimeout(function () { stage.style.height = ''; next.classList.remove('is-rev'); }, HEIGHT_MS);
        refreshLater();
      }, OUT_MS);
    }

    /* ---------- 82.3  Auswahl = weiter ----------
       Klick feuert auch beim erneuten Antippen eines schon gewaehlten
       Chips (Bugfix) und bei Leertaste. Pfeiltasten wechseln in einer
       Radio-Gruppe nur die Auswahl — die loesen zwar auch click aus,
       werden aber ueber arrowNav herausgefiltert. */
    form.addEventListener('keydown', function (e) {
      arrowNav = /^Arrow/.test(e.key);
      if (e.key === 'Enter' && e.target.type === 'radio') {
        e.preventDefault();                       // kein Submit aus Schritt 1-3
        if (e.target.checked) go(cur + 1, 1);
      }
    });
    form.addEventListener('click', function (e) {
      var r = e.target;
      if (r.type !== 'radio' || !r.closest('.funnel-step.is-cur')) return;
      if (arrowNav) { arrowNav = false; return; }
      var at = cur;
      setTimeout(function () { if (cur === at) go(at + 1, 1); }, NEXT_MS);
    });
    back.addEventListener('click', function () { go(cur - 1, -1); });

    add.addEventListener('click', function () {
      var open = add.getAttribute('aria-expanded') !== 'true';
      add.setAttribute('aria-expanded', open ? 'true' : 'false');
      note.classList.toggle('is-on', open);
      note.setAttribute('aria-hidden', open ? 'false' : 'true');
      if (ta) {
        ta.tabIndex = open ? 0 : -1;
        if (open) setTimeout(function () { try { ta.focus({ preventScroll: true }); } catch (e) {} }, 350);
      }
      refreshLater();
    });

    // Fehlerzustand weg, sobald korrigiert wird
    form.addEventListener('input', function (e) {
      var row = e.target.closest('.is-bad');
      if (row) row.classList.remove('is-bad');
    });
    form.addEventListener('change', function (e) {
      if (e.target === okIn && okIn.checked) consent.classList.remove('is-bad');
    });

    /* ---------- 82.4  Absenden ----------
       Capture auf document: laeuft VOR Webflows eigenem Submit-Handler.
       Ungueltig -> stoppen, Webflow bekommt den Submit gar nicht.
       Gueltig -> Erfolg vorbereiten, Webflow sendet wie bisher. */
    var sending = false, wrapH = 0;

    function bad(row) {
      if (!row) return;
      row.classList.remove('is-bad');
      void row.offsetWidth;                       // Wackeln neu starten
      row.classList.add('is-bad');
    }

    document.addEventListener('submit', function (e) {
      if (e.target !== form) return;
      if (cur !== LAST || sending) { e.preventDefault(); e.stopImmediatePropagation(); return; }

      var errs = [];
      if (!nameIn || !nameIn.value.trim()) errs.push('name');
      if (!mailIn || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mailIn.value.trim())) errs.push('mail');
      if (okIn && !okIn.checked) errs.push('ok');
      if (errs.length) {
        e.preventDefault();
        e.stopImmediatePropagation();
        errs.forEach(function (k) { bad(rows[k]); });
        var first = { name: nameIn, mail: mailIn, ok: okIn }[errs[0]];
        if (first) { try { first.focus({ preventScroll: true }); } catch (x) {} }
        refreshLater();
        return;
      }

      sending = true;
      fillDone();
      holdHeight();                               // Platz fuer den Beleg schon waehrend der Runde
      var delay = runLap();
      lapEnd = Date.now() + delay + LAP_MS;
      send.classList.add('is-go');
    }, true);

    /* Hoehe beim Senden: Der Beleg ist fast immer hoeher als Schritt 4.
       Frueher wuchs die Buehne erst beim Tausch Formular -> Beleg, dazu
       schrumpfte sie kurz, wenn die Anmerkung offen war. Jetzt wird die
       Beleg-Hoehe vorab gemessen und der Wrapper waechst WAEHREND der
       Leuchtpunkt-Runde nach unten auf max(Formular, Beleg). Der Button
       bleibt dabei stehen (Inhalt ist oben ausgerichtet), beim Tausch
       aendert sich nichts mehr. Kleiner wird es nie. */
    function measureDone() {
      if (!done) return 0;
      var s = done.style, keep = s.cssText;
      s.cssText = keep + ';display:block;visibility:hidden;position:absolute;left:0;top:0;width:' + wrap.clientWidth + 'px';
      var h = done.offsetHeight;
      s.cssText = keep;
      return h;
    }
    function holdHeight() {
      wrapH = wrap.offsetHeight;
      var target = Math.max(wrapH, measureDone());
      wrap.style.height = wrapH + 'px';
      void wrap.offsetHeight;                     // Startwert festschreiben, sonst keine Transition
      wrap.style.transition = 'height ' + HEIGHT_MS + 'ms cubic-bezier(.22,1,.36,1)';
      wrap.style.height = target + 'px';
      wrapH = target;
    }
    function releaseHeight() {
      wrap.style.height = ''; wrap.style.transition = '';
    }
    var lapEnd = 0, swapping = false;

    /* Leuchtpunkt: Pill-Kontur als echter Pfad, Laenge in px gemessen.
       Ein Strich (16 % der Laenge) laeuft mit gleichmaessigem Tempo genau
       eine Runde. Vorher pathLength an <rect>: Safari ignoriert das, dort
       lief der Strich zerstueckelt statt durchgehend. */
    var WAIT_PAD = 22;                  // Innenabstand je Seite fuer den Wartetext
    var GROW_MS = REDUCE ? 0 : 260;     // Button waechst auf Wartetext-Breite, erst dann laeuft der Punkt

    // Breite eines Textes in der Button-Schrift (input hat kein scrollWidth fuer Ueberlauf)
    var meter;
    function textW(txt) {
      meter = meter || document.createElement('canvas').getContext('2d');
      meter.font = getComputedStyle(btn).font;
      return meter.measureText(txt).width;
    }

    // Gibt die Verzoegerung zurueck, bis die Runde startet (Breiten-Animation)
    function runLap() {
      var path = qs('.funnel-lap path', send);
      /* Breite einfrieren: Webflow tauscht gleich danach den Text gegen
         data-wait ("Wird gesendet ...") -> der Button wuerde sich in der
         Breite aendern und die Kontur liefe durch ihn hindurch.
         Passt der Wartetext nicht in die alte Breite (vorher 120px Text in
         124px Button), waechst der Button weich auf Textbreite + Rand. */
      var w0 = btn.offsetWidth, h = btn.offsetHeight, r = (h - 2) / 2;
      var wait = btn.getAttribute('data-wait') || '';
      var w = Math.max(w0, Math.ceil(textW(wait) + WAIT_PAD * 2));
      var delay = w > w0 ? GROW_MS : 0;
      btn.style.width = w0 + 'px';
      if (delay) {
        void btn.offsetWidth;
        // vorhandene Transitions (Farbe/Schatten) behalten, width anhaengen
        var tr = getComputedStyle(btn).transition;
        btn.style.transition = (tr && tr !== 'all 0s ease 0s' ? tr + ', ' : '') +
          'width ' + GROW_MS + 'ms cubic-bezier(.22,1,.36,1)';
        btn.style.width = w + 'px';
      }
      if (!path || !path.animate || REDUCE) return delay;
      path.setAttribute('d', 'M' + (1 + r) + ' 1H' + (w - 1 - r) +
        'A' + r + ' ' + r + ' 0 0 1 ' + (w - 1 - r) + ' ' + (h - 1) +
        'H' + (1 + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (1 + r) + ' 1Z');
      var len = path.getTotalLength(), dash = len * 0.16;
      path.style.strokeDasharray = dash + ' ' + len;
      // Pfad gilt fuer die ZIEL-Breite; die Runde startet erst, wenn der Button dort ist
      /* Tempo nicht gleichfoermig (20.12.): Material-Standardkurve, zieht
         zuegig an und laeuft langsam aus (asymmetrisch wirkt natuerlicher
         als symmetrisches ease-in-out). Das langsame Ende faellt mit dem
         Ausblenden zusammen -> Punkt "kommt zur Ruhe" statt abzubrechen. */
      path.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: -len }],
        { duration: LAP_MS, delay: delay, easing: LAP_EASE, fill: 'both' });
      // weich ein- und ausblenden statt hart auftauchen
      path.animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.88 }, { opacity: 0 }],
        { duration: LAP_MS, delay: delay, fill: 'both' });
      return delay;
    }

    /* ---------- 82.5  Erfolg: Beleg mit den eigenen Angaben ----------
       Webflow tauscht bei Erfolg sofort Formular gegen .w-form-done. Ist der
       Leuchtpunkt noch nicht rum, wird der Tausch kurz zurueckgenommen und
       nach der Runde selbst gemacht -> kein abgehackter Uebergang. */
    function val(n) {
      var r = qs('input[name="' + n + '"]:checked', form);
      return r ? r.value : '\u2013';
    }
    function setF(box, k, txt) {
      var el = qs('[data-f="' + k + '"]', box);
      if (el) el.textContent = txt;
    }
    function fillDone() {
      if (!done) return;
      var box = part('[data-done]');
      var name = nameIn ? nameIn.value.trim() : '';
      var first = name.split(/\s+/)[0];
      var now = new Date(), due = new Date(now.getTime() + ANSWER_H * 36e5);
      var day = function (x) { return x.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }); };
      var time = function (x) { return x.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); };
      var title = qs('[data-f="title"]', box);
      if (first) title.textContent = title.textContent.replace(/\.$/, ', ' + first + '.');
      setF(box, 'no', String(now.getTime()).slice(-6));
      setF(box, 'now', day(now) + ' \u00b7 ' + time(now));
      setF(box, 'stamp', day(now).slice(0, 6));
      setF(box, 'dueDay', due.toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: '2-digit' }));
      setF(box, 'dueTime', time(due) + ' Uhr');
      setF(box, 'name', name);
      setF(box, 'first', first);
      ['Branche', 'Vorhaben', 'Paket'].forEach(function (n) { setF(box, n, val(n)); });
      // Webflows Erfolgstext ersetzen (bleibt im Designer als Fallback ohne JS)
      done.innerHTML = '';
      done.appendChild(box);
      done.setAttribute('role', 'status');
    }

    function shown(el) { return el && el.style.display && el.style.display !== 'none'; }

    // Formular -> Erfolg: Hoehe weich, dann Schlitz auf und Beleg drucken
    function showSuccess() {
      swapping = true;
      form.style.display = 'none';
      done.style.display = 'block';
      swapping = false;
      var box = qs('.funnel-done', done);
      /* Hoehe steht schon seit dem Absenden (holdHeight). Danach fest auf
         max(Formular, Beleg) als min-height, damit nichts nachrutscht. */
      wrap.style.minHeight = wrapH + 'px';
      releaseHeight();
      refreshLater();
      /* Kein automatisches Scrollen mehr (20.12., Inan: Viewport sprang nach
         dem Absenden). Der Beleg waechst an der Stelle, an der der Button
         war -> er ist ohnehin im Bild. Nur als Notfall, wenn der Erfolg
         komplett ausserhalb des Bilds liegt (z. B. Seite anders verrutscht). */
      setTimeout(function () {
        var rc = done.getBoundingClientRect(), top = rc.top;
        if (rc.bottom > 0 && rc.top < window.innerHeight) return;   // sichtbar -> nichts tun
        if (window.lenis) window.lenis.scrollTo(done, { offset: -120, duration: 0.9 });
        else window.scrollTo({ top: window.pageYOffset + top - 120, behavior: REDUCE ? 'auto' : 'smooth' });
      }, HEIGHT_MS + 80);
      if (box) printReceipt(box);
    }

    // Druck: ruckweiser Vorschub wie ein Bondrucker, Nachwippen, Stempel
    function printReceipt(box) {
      var rc = qs('.funnel-receipt', box);
      var stamp = qs('.rc-stamp', box);
      box.classList.add('is-slot');
      if (!GS || REDUCE || !rc) {
        if (rc) rc.style.transform = 'none';
        if (stamp) { stamp.style.opacity = '.9'; stamp.style.transform = 'rotate(-8deg)'; }
        box.classList.add('is-play');
        return;
      }
      gsap.set(rc, { y: 0, yPercent: -101 });          // CSS-Startlage in GSAP uebernehmen
      var tl = gsap.timeline({ delay: 0.45, onComplete: function () { box.classList.add('is-play'); } });
      for (var i = 1; i <= FEEDS; i++) {
        tl.to(rc, { yPercent: -101 + 101 * i / FEEDS, duration: 0.11, ease: 'power2.out' });
        if (i < FEEDS) tl.to({}, { duration: 0.07 });                  // Pause zwischen den Vorschueben
      }
      tl.to(rc, { rotation: -0.8, transformOrigin: '50% 0%', duration: 0.18, ease: 'power2.out' })
        .to(rc, { rotation: 0, duration: 0.9, ease: 'elastic.out(1, .35)' });
      if (stamp) {
        tl.to(stamp, { opacity: 0.9, scale: 1, rotation: -8, duration: 0.16, ease: 'power4.in' }, '-=0.6')
          .to(rc, { y: 3, duration: 0.06, yoyo: true, repeat: 1, ease: 'power1.out' }, '>');
      }
    }

    /* Webflow fokussiert bei Erfolg .w-form-done (tabindex -1) ohne
       preventScroll -> der Browser scrollt die Erfolgsmeldung ins Bild,
       der Viewport springt (+~210px mobil). Fokus bleibt (Screenreader),
       nur das Scrollen faellt weg. jQuery .focus() ruft die Instanz-Methode. */
    if (done) {
      done.focus = function () {
        try { HTMLElement.prototype.focus.call(done, { preventScroll: true }); }
        catch (e) { HTMLElement.prototype.focus.call(done); }
      };
    }

    if (done && window.MutationObserver) {
      new MutationObserver(function () {
        if (swapping || !sending || !shown(done)) return;
        sending = false;
        var wait = lapEnd - Date.now();
        if (wait > 0) {
          // Webflows Tausch zuruecknehmen, bis der Leuchtpunkt rum ist
          swapping = true;
          done.style.display = 'none';
          form.style.display = '';
          swapping = false;
          setTimeout(showSuccess, wait);
        } else {
          showSuccess();
        }
      }).observe(done, { attributes: true, attributeFilter: ['style'] });
    }
    // Fehler beim Senden: Button zurueck, Webflow zeigt seine Fehlermeldung
    if (fail && window.MutationObserver) {
      new MutationObserver(function () {
        if (shown(fail)) {
          sending = false;
          send.classList.remove('is-go');
          btn.style.width = ''; btn.style.transition = '';
          releaseHeight();
        }
      }).observe(fail, { attributes: true, attributeFilter: ['style'] });
    }

    ui();
  })();


        /* ===================================================================
     99  GLOBAL — EIN REFRESH FUER ALLE
     Bei mehreren Pins auf einer Seite vermessen sich einzelne Refreshes
     gegenseitig neu, waehrend ein Scrub schon laeuft — der About-Titel
     startet dann ein zweites Mal. Ein einziger Refresh, nachdem alles
     registriert ist. MUSS der letzte Block bleiben.
     =================================================================== */
  (function () {
    if (!GS) return;
    var done = false;

    function refresh() {
      if (done) return;
      done = true;
      ScrollTrigger.refresh();
    }

    /* Beide Ausloeser, mit Timer gebuendelt: die Marbles initialisieren
       erst bei load und wuerden einen reinen fonts.ready-Refresh
       verpassen. */
    onFonts(function () { setTimeout(refresh, 60); });
    window.addEventListener('load', function () { setTimeout(refresh, 60); });
  })();

})();
