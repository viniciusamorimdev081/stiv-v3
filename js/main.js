(function () {
  "use strict";

  var WA_NUMBER = "5515991509050";
  var WA_BASE = "https://wa.me/" + WA_NUMBER;

  /* ------------------------------------------------------------------
     Versões do hero por serviço (?servico=...). Textos da copy, seção 3.
     ------------------------------------------------------------------ */
  var HERO_VARIANTS = {
    sacada: {
      eyebrow: "Fechamento de sacada em Sorocaba e região",
      title: "Feche sua sacada com vidro e ganhe um ambiente a mais no seu apartamento",
      sub: "Cortina de vidro sob medida que protege da chuva, do vento e da poeira e deixa a varanda pronta para usar o ano inteiro. Instalada por quem já fechou mais de 300 sacadas.",
      cta: "Quero orçamento da minha sacada",
      message: "Olá, Stiv! Vim pelo site e quero um orçamento para fechar minha sacada.",
      alt: "Sala de apartamento com sacada fechada por cortina de vidro, vista para a cidade"
    },
    janelas: {
      eyebrow: "Janelas de vidro em Sorocaba e região",
      title: "Janelas de vidro temperado sob medida, instaladas em menos de 1 hora",
      sub: "Mais luz e ventilação, com vidro temperado e ferragens que não enferrujam. Você aprova o orçamento, a gente agenda e instala no dia combinado.",
      cta: "Quero orçamento de janela",
      message: "Olá, Stiv! Vim pelo site e quero um orçamento de janela de vidro.",
      alt: "Janela de vidro com perfil preto e vista para a cidade"
    },
    espelhos: {
      eyebrow: "Espelhos sob medida em Sorocaba e região",
      title: "Espelho sob medida para deixar o ambiente maior, mais claro e mais bonito",
      sub: "Para banheiro, sala, quarto, academia ou loja. Cortado na medida exata da sua parede, com acabamento bisotado se você quiser.",
      cta: "Quero orçamento de espelho",
      message: "Olá, Stiv! Vim pelo site e quero um orçamento de espelho sob medida.",
      alt: "Espelho sob medida com iluminação em banheiro"
    },
    box: {
      eyebrow: "Box de vidro em Sorocaba e região",
      title: "Box de vidro sob medida, instalado em cerca de 1 hora e com garantia contra vazamento",
      sub: "De correr, de abrir, de canto ou até o teto. Vidro temperado como manda a norma e ferragens que não enferrujam.",
      cta: "Quero orçamento de box",
      message: "Olá, Stiv! Vim pelo site e quero um orçamento de box de vidro.",
      alt: "Box de canto com perfil preto em banheiro"
    },
    manutencao: {
      eyebrow: "Manutenção e troca de vidro em Sorocaba e região",
      title: "Box emperrado, vazando ou vidro quebrado? A gente resolve",
      sub: "Troca de roldanas, borrachas e puxadores, regulagem de portas e janelas e troca de vidro. Com material a pronta entrega, resolvemos no mesmo dia.",
      cta: "Quero resolver meu problema",
      message: "Olá, Stiv! Vim pelo site e preciso de uma manutenção/troca de vidro.",
      alt: "Box de vidro com perfil preto recém-instalado"
    }
  };

  var params = new URLSearchParams(window.location.search);
  var servico = (params.get("servico") || "").toLowerCase();
  var variant = HERO_VARIANTS[servico] || null;

  function waUrl(message) {
    return WA_BASE + "?text=" + encodeURIComponent(message);
  }

  function setText(id, value) {
    var el = document.getElementById(id);
    if (el && value) el.textContent = value;
  }

  function applyHeroVariant() {
    if (!variant) return;
    setText("hero-eyebrow", variant.eyebrow);
    setText("hero-title", variant.title);
    setText("hero-sub", variant.sub);
    setText("hero-cta-label", variant.cta);

    var cta = document.getElementById("hero-cta");
    if (cta) cta.setAttribute("data-wa-message", variant.message);
    // a foto (src/srcset) já é trocada pelo script inline logo depois do <img> no index.html
    var img = document.getElementById("hero-img");
    if (img) img.setAttribute("alt", variant.alt);

    // o card do serviço anunciado sobe para o primeiro lugar
    var list = document.getElementById("services-list");
    var card = list && list.querySelector('[data-servico="' + servico + '"]');
    if (card) list.insertBefore(card, list.firstElementChild);
  }

  /* ------------------------------------------------------------------
     Links do WhatsApp + evento de conversão
     ------------------------------------------------------------------ */
  function getUtms() {
    var utms = {};
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach(function (key) {
      var value = params.get(key);
      if (value) utms[key] = value;
    });
    return utms;
  }

  function trackClick(section) {
    var data = { event: "whatsapp_click", section: section, servico: servico || "geral" };
    var utms = getUtms();
    Object.keys(utms).forEach(function (k) { data[k] = utms[k]; });

    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(data);
    if (typeof window.fbq === "function") {
      window.fbq("track", "Contact", { content_name: section, content_category: data.servico });
    }
  }

  function setupWhatsAppLinks() {
    document.querySelectorAll("[data-wa-message]").forEach(function (link) {
      link.setAttribute("href", waUrl(link.getAttribute("data-wa-message")));
      link.addEventListener("click", function () {
        // relê a mensagem: a versão do hero pode ter trocado depois do carregamento
        link.setAttribute("href", waUrl(link.getAttribute("data-wa-message")));
        trackClick(link.getAttribute("data-wa-section") || "sem-secao");
      });
    });
  }

  /* ------------------------------------------------------------------
     Header e botão fixo do WhatsApp
     ------------------------------------------------------------------ */
  function setupHeader() {
    var header = document.querySelector(".site-header");
    if (!header) return;
    var update = function () { header.classList.toggle("is-scrolled", window.scrollY > 8); };
    update();
    window.addEventListener("scroll", update, { passive: true });
  }

  /* ------------------------------------------------------------------
     Serviços
     - celular/tablet: cards deslizáveis com contador "01 / 10"
     - desktop: moldura fixa ao lado da lista, com a foto do serviço ativo
       (ativo = item sob o mouse, ou o item no meio da tela ao rolar)
     ------------------------------------------------------------------ */
  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function setupServices() {
    var list = document.getElementById("services-list");
    if (!list) return;
    var items = Array.prototype.slice.call(list.querySelectorAll(".service"));
    if (!items.length) return;

    // numeração segue a ordem final (a versão do hero pode ter subido um card)
    items.forEach(function (item, i) {
      var n = item.querySelector(".service__n");
      if (n) n.textContent = pad(i + 1);
    });

    var progress = document.querySelector("#services-progress span");
    if (progress) {
      list.addEventListener("scroll", function () {
        var step = items[0].getBoundingClientRect().width + 12;
        var i = Math.min(items.length - 1, Math.round(list.scrollLeft / step));
        progress.textContent = pad(i + 1);
      }, { passive: true });
    }

    var preview = document.getElementById("services-preview");
    if (!preview) return;
    var photos = items.map(function (item) {
      var source = item.querySelector(".service__img");
      var img = document.createElement("img");
      img.src = source.getAttribute("src");
      img.alt = "";
      img.decoding = "async";
      img.loading = "lazy";
      img.style.objectPosition = source.style.objectPosition;
      preview.appendChild(img);
      return img;
    });

    var current = -1;
    var hovering = false;
    function activate(i) {
      if (i === current || i < 0) return;
      current = i;
      items.forEach(function (item, k) { item.classList.toggle("is-active", k === i); });
      photos.forEach(function (img, k) { img.classList.toggle("is-active", k === i); });
      preview.classList.remove("is-shine");
      void preview.offsetWidth; // reinicia a animação do reflexo
      preview.classList.add("is-shine");
    }
    activate(0);

    items.forEach(function (item, i) {
      item.addEventListener("mouseenter", function () { activate(i); });
      var link = item.querySelector("a");
      if (link) link.addEventListener("focus", function () { activate(i); });
    });
    list.addEventListener("mouseenter", function () { hovering = true; });
    list.addEventListener("mouseleave", function () { hovering = false; });

    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        if (hovering) return;
        entries.forEach(function (entry) {
          if (entry.isIntersecting) activate(items.indexOf(entry.target));
        });
      }, { rootMargin: "-45% 0px -45% 0px" });
      items.forEach(function (item) { io.observe(item); });
    }
  }

  /* ------------------------------------------------------------------
     Animação de entrada ao rolar
     ------------------------------------------------------------------ */
  function setupReveal() {
    var items = document.querySelectorAll(".reveal");
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("is-visible"); });
      return;
    }
    var fired = false;
    var observer = new IntersectionObserver(function (entries) {
      fired = true;
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach(function (el) { observer.observe(el); });

    // rede de segurança: se o observer não responder (navegador embutido estranho),
    // mostra tudo em vez de deixar conteúdo invisível
    setTimeout(function () {
      if (!fired) items.forEach(function (el) { el.classList.add("is-visible"); });
    }, 2500);
  }

  /* ------------------------------------------------------------------
     Trabalhos entregues: barra de progresso (rolagem lateral no celular)
     e janela para ampliar a foto
     ------------------------------------------------------------------ */
  function setupWorks() {
    var viewport = document.getElementById("works-viewport");
    var bar = document.getElementById("works-progress");
    if (viewport && bar) {
      var update = function () {
        var max = viewport.scrollWidth - viewport.clientWidth;
        bar.style.transform = "scaleX(" + (max > 0 ? viewport.scrollLeft / max : 0) + ")";
      };
      viewport.addEventListener("scroll", update, { passive: true });
      update();
    }

    // visualizador de fotos: galeria de trabalhos, fotos do caso e prints dos depoimentos.
    // Cada grupo (data-gallery) navega só entre as próprias fotos.
    var dialog = document.getElementById("lightbox");
    var all = Array.prototype.slice.call(document.querySelectorAll(".work__open, .zoom[data-full]"));
    if (!dialog || !all.length || typeof dialog.showModal !== "function") return;
    var buttons = [];

    var img = document.getElementById("lightbox-img");
    var title = document.getElementById("lightbox-title");
    var count = document.getElementById("lightbox-count");
    var current = 0;
    var opener = null;

    function show(i) {
      current = (i + buttons.length) % buttons.length;
      var b = buttons[current];
      var thumb = b.querySelector("img");
      img.src = b.getAttribute("data-full");
      img.alt = (thumb && thumb.alt) || b.getAttribute("data-title") || "";
      title.textContent = b.getAttribute("data-title") || "";
      count.textContent = pad(current + 1) + " / " + pad(buttons.length);
      // reinicia a animação de entrada da foto
      img.style.animation = "none";
      void img.offsetWidth;
      img.style.animation = "";
    }
    function close() { dialog.close(); }

    function groupOf(b) { return b.getAttribute("data-gallery") || "trabalhos"; }
    all.forEach(function (b) {
      b.addEventListener("click", function () {
        opener = b;
        buttons = all.filter(function (o) { return groupOf(o) === groupOf(b); });
        dialog.classList.toggle("is-single", buttons.length < 2);
        show(buttons.indexOf(b));
        dialog.showModal();
        if (window.__lenis) window.__lenis.stop();
      });
    });
    dialog.addEventListener("close", function () {
      if (window.__lenis) window.__lenis.start();
      if (opener) opener.focus();
    });
    dialog.addEventListener("click", function (e) {
      var action = e.target.closest("[data-lightbox]");
      if (action) {
        var a = action.getAttribute("data-lightbox");
        if (a === "close") close();
        else show(current + (a === "next" ? 1 : -1));
        return;
      }
      if (e.target === dialog) close(); // clique fora da foto
    });
    dialog.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") show(current + 1);
      else if (e.key === "ArrowLeft") show(current - 1);
    });

    // deslizar o dedo para trocar de foto
    var startX = null;
    dialog.addEventListener("touchstart", function (e) { startX = e.touches[0].clientX; }, { passive: true });
    dialog.addEventListener("touchend", function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
      startX = null;
    }, { passive: true });
  }

  /* ------------------------------------------------------------------
     Dúvidas: abre e fecha com animação de altura (o <details> continua
     nativo; sem JavaScript ou com movimento reduzido, abre na hora)
     ------------------------------------------------------------------ */
  function setupFaq() {
    if (!("animate" in Element.prototype)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var ease = "cubic-bezier(.2, .7, .2, 1)";
    document.querySelectorAll(".faq details").forEach(function (d) {
      var summary = d.querySelector("summary");
      var body = d.querySelector(".faq__a");
      if (!summary || !body) return;
      var running = null, closing = false;
      summary.addEventListener("click", function (e) {
        e.preventDefault();
        if (running) running.cancel();
        if (d.open && !closing) {
          var h = body.offsetHeight;
          closing = true;
          d.classList.add("is-closing");
          running = body.animate([{ height: h + "px", opacity: 1 }, { height: "0px", opacity: 0 }], { duration: 320, easing: ease });
          running.onfinish = function () { d.open = false; closing = false; d.classList.remove("is-closing"); running = null; };
        } else {
          // abrir (ou reabrir no meio do fechamento)
          closing = false;
          d.classList.remove("is-closing");
          d.open = true;
          var h2 = body.offsetHeight;
          running = body.animate([{ height: "0px", opacity: 0 }, { height: h2 + "px", opacity: 1 }], { duration: 420, easing: ease });
          running.onfinish = function () { running = null; };
        }
      });
    });
  }

  /* ------------------------------------------------------------------
     Hero em slide: fotos de trabalhos trocando suavemente a cada 6 s.
     A 1ª foto é a do HTML (carrega primeiro); as outras só carregam depois
     da página aberta. Pausa fora da tela e com a aba escondida.
     ------------------------------------------------------------------ */
  function setupHeroSlides() {
    var hero = document.querySelector(".hero");
    var slides = Array.prototype.slice.call(document.querySelectorAll(".hero__slide"));
    var ui = document.getElementById("hero-ui");
    if (!hero || slides.length < 2 || !ui) return;
    if (document.documentElement.hasAttribute("data-servico")) return; // anúncio: foto do serviço, fixa
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    var DURATION = 6000, FADE = 1600;
    var label = document.getElementById("hero-ui-label");
    var bars = Array.prototype.slice.call(ui.querySelectorAll("button"));
    var current = 0, timer = null, startedAt = 0, remaining = DURATION;
    var visible = true, started = false;
    hero.style.setProperty("--slide-ms", DURATION + "ms");

    function load(slide) {
      var img = slide.querySelector("img");
      if (img && img.dataset.srcset) {
        img.srcset = img.dataset.srcset;
        img.removeAttribute("data-srcset");
      }
      return img && img.decode ? img.decode().catch(function () {}) : Promise.resolve();
    }

    function restartBar(i) {
      bars.forEach(function (b, k) {
        b.classList.toggle("is-done", k < i);
        b.classList.remove("is-active");
      });
      void bars[i].offsetWidth; // reinicia a animação do tracinho
      bars[i].classList.add("is-active");
    }

    function show(next) {
      if (next === current) return;
      var prev = slides[current];
      slides.forEach(function (s) { s.classList.remove("is-leaving"); });
      prev.classList.remove("is-active");
      prev.classList.add("is-leaving");
      // reinicia o zoom da foto que entra
      var img = slides[next].querySelector("img");
      img.style.animation = "none"; void img.offsetWidth; img.style.animation = "";
      slides[next].classList.add("is-active");
      setTimeout(function () { prev.classList.remove("is-leaving"); }, FADE + 50);
      current = next;
      label.classList.add("is-swapping");
      setTimeout(function () {
        label.textContent = slides[next].getAttribute("data-label") || "";
        label.classList.remove("is-swapping");
      }, 400);
      restartBar(next);
      load(slides[(next + 1) % slides.length]); // já deixa a próxima pronta
      schedule(DURATION);
    }

    function schedule(ms) {
      clearTimeout(timer);
      remaining = ms;
      startedAt = Date.now();
      if (!visible || document.hidden) return;
      timer = setTimeout(function () { show((current + 1) % slides.length); }, ms);
    }

    function pause() {
      if (hero.classList.contains("is-paused")) return;
      clearTimeout(timer);
      remaining = Math.max(400, remaining - (Date.now() - startedAt));
      hero.classList.add("is-paused");
    }

    function resume() {
      if (!hero.classList.contains("is-paused")) return;
      hero.classList.remove("is-paused");
      schedule(remaining);
    }

    bars.forEach(function (b, i) {
      b.addEventListener("click", function () {
        if (!started) return;
        load(slides[i]).then(function () { show(i); }); // nunca mostra foto pela metade
      });
    });

    function start() {
      load(slides[1]).then(function () {
        started = true;
        hero.classList.add("is-sliding");
        restartBar(0);
        schedule(DURATION);
      });
      // as outras carregam aos poucos, sem disputar com o resto da página
      setTimeout(function () { slides.slice(2).forEach(load); }, 2500);
    }

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (!started) return;
        if (visible && !document.hidden) resume(); else pause();
      }, { threshold: .15 }).observe(hero);
    }
    document.addEventListener("visibilitychange", function () {
      if (!started) return;
      if (document.hidden) pause(); else if (visible) resume();
    });

    if (document.readyState === "complete") setTimeout(start, 600);
    else window.addEventListener("load", function () { setTimeout(start, 600); });
  }

  /* ------------------------------------------------------------------
     Vídeo do caso: só baixa quando chega perto da tela; toca sem som
     enquanto está visível. Com movimento reduzido ou economia de dados,
     não toca sozinho: aparece a capa com os controles do vídeo.
     ------------------------------------------------------------------ */
  function setupCaseVideo() {
    var v = document.getElementById("case-video");
    if (!v) return;
    var src = v.getAttribute("data-src");
    var conn = navigator.connection || {};
    var manual = window.matchMedia("(prefers-reduced-motion: reduce)").matches || conn.saveData;
    if (manual || !("IntersectionObserver" in window)) {
      v.src = src;              // preload="none": só baixa se a pessoa der play
      v.controls = true;
      v.loop = true;
      return;
    }
    new IntersectionObserver(function (entries, io) {
      if (entries[0].isIntersecting) {
        v.src = src;
        io.disconnect();
        new IntersectionObserver(function (es) {
          if (es[0].isIntersecting) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
          else v.pause();
        }, { threshold: .3 }).observe(v);
      }
    }, { rootMargin: "400px 0px" }).observe(v);
  }

  /* cliques para o Instagram (evento separado do WhatsApp, para medir) */
  function setupInstagramLinks() {
    document.querySelectorAll("[data-ig-section]").forEach(function (link) {
      link.addEventListener("click", function () {
        var data = { event: "instagram_click", section: link.getAttribute("data-ig-section"), servico: servico || "geral" };
        var utms = getUtms();
        Object.keys(utms).forEach(function (k) { data[k] = utms[k]; });
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push(data);
      });
    });
  }

  function setupYear() {
    var el = document.getElementById("year");
    if (el) el.textContent = String(new Date().getFullYear());
  }

  applyHeroVariant();
  setupHeroSlides();
  setupCaseVideo();
  setupInstagramLinks();
  setupWhatsAppLinks();
  setupHeader();
  setupServices();
  setupWorks();
  setupReveal();
  setupFaq();
  setupYear();
})();
