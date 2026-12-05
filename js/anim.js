/* ==========================================================================
   Animações (GSAP + ScrollTrigger) e rolagem suave (Lenis).
   Tudo aqui é "camada extra": se as bibliotecas não carregarem ou a pessoa
   pedir movimento reduzido, o site funciona igual, só sem animação.
   ========================================================================== */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reduce || !window.gsap || !window.ScrollTrigger) {
    root.classList.remove("anim"); // mostra tudo na hora
    return;
  }
  window.__animReady = true; // avisa a trava do <head> que as animações assumiram

  var gsap = window.gsap;
  var ScrollTrigger = window.ScrollTrigger;
  gsap.registerPlugin(ScrollTrigger);

  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ------------------------------------------------------------------
     Rolagem suave (só roda de mouse/trackpad; no toque fica a nativa)
     ------------------------------------------------------------------ */
  var lenis = null;
  if (window.Lenis) {
    lenis = new window.Lenis({
      lerp: 0.1,
      anchors: { offset: -80 },
      // deixa o carrossel de serviços rolar de lado no trackpad (tablet)
      prevent: function (node) {
        return node.id === "services-list" && node.scrollWidth > node.clientWidth + 2;
      }
    });
    window.__lenis = lenis; // a janela de ampliar foto (main.js) pausa a rolagem
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);
  }

  /* ------------------------------------------------------------------
     Header: some ao rolar para baixo e volta ao rolar para cima
     ------------------------------------------------------------------ */
  var header = document.querySelector(".site-header");
  if (header) {
    ScrollTrigger.create({
      start: 0,
      end: "max",
      onUpdate: function (self) {
        var y = self.scroll();
        if (y < 160 || self.direction === -1) header.classList.remove("is-hidden");
        else header.classList.add("is-hidden");
      }
    });
  }

  /* ------------------------------------------------------------------
     Hero: entrada (depois das fontes, para a quebra das linhas ficar certa)
     ------------------------------------------------------------------ */
  function whenFontsReady(cb) {
    var done = false;
    function go() { if (!done) { done = true; cb(); } }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go);
    setTimeout(go, 1200); // não espera fonte lenta para sempre
  }

  /* ------------------------------------------------------------------
     Títulos linha por linha.
     As linhas são lidas do próprio navegador (onde ele quebrou o texto,
     já com o text-wrap: balance), sem mexer no HTML antes de medir. Só
     depois cada linha vira um bloco com máscara para a animação. Assim a
     quebra fica igual à do título sem animação em qualquer navegador
     (o SplitText media de outro jeito e o Safari do iPhone quebrava errado).
     Se a largura mudar, refaz a partir do texto original.
     ------------------------------------------------------------------ */
  var splits = [];

  function measureLines(el, text) {
    el.textContent = text;
    var node = el.firstChild, lines = [], start = 0, lastTop = null;
    if (!node) return [text];
    var range = document.createRange(), re = /[^ \n\t]+/g, m; // espaço comum separa palavras; o &nbsp; não
    while ((m = re.exec(text))) {
      range.setStart(node, m.index);
      range.setEnd(node, m.index + 1);
      var r = range.getClientRects()[0];
      if (!r) continue;
      if (lastTop !== null && r.top - lastTop > r.height / 2) {
        lines.push(text.slice(start, m.index).trim());
        start = m.index;
      }
      if (lastTop === null || r.top - lastTop > r.height / 2) lastTop = r.top;
    }
    lines.push(text.slice(start).trim());
    return lines;
  }

  function buildLines(item) {
    var el = item.el;
    var lines = measureLines(el, item.text);
    el.textContent = "";
    item.lines = lines.map(function (t) {
      var mask = document.createElement("span");
      var line = document.createElement("span");
      mask.className = "line-mask";
      mask.setAttribute("aria-hidden", "true");
      line.className = "line";
      line.textContent = t;
      mask.appendChild(line);
      el.appendChild(mask);
      return line;
    });
    item.width = el.clientWidth;
  }

  // animate(lines) devolve o tween; ele só é refeito enquanto ainda não terminou
  function splitLines(el, animate) {
    var item = { el: el, text: el.textContent, animate: animate, done: false, tween: null };
    el.setAttribute("aria-label", item.text.replace(/\s+/g, " "));
    el.classList.add("is-split");
    buildLines(item);
    item.tween = animate(item.lines).eventCallback("onComplete", function () { item.done = true; });
    splits.push(item);
  }

  function resplit(force) {
    splits.forEach(function (item) {
      if (!force && item.el.clientWidth === item.width) return;
      if (!item.el.isConnected) return;
      var wasDone = item.done || (item.tween && item.tween.progress() === 1);
      if (item.tween) {
        if (item.tween.scrollTrigger) item.tween.scrollTrigger.kill();
        item.tween.kill();
      }
      buildLines(item);
      if (wasDone) { item.done = true; return; }
      item.tween = item.animate(item.lines).eventCallback("onComplete", function () { item.done = true; });
    });
  }

  var resplitTimer = null, lastVw = window.innerWidth;
  window.addEventListener("resize", function () {
    if (window.innerWidth === lastVw) return; // barra do navegador do celular abrindo/fechando
    lastVw = window.innerWidth;
    clearTimeout(resplitTimer);
    resplitTimer = setTimeout(function () { resplit(false); ScrollTrigger.refresh(); }, 200);
  });
  // fonte que chegou depois do limite de espera: mede de novo com a fonte certa
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { if (splits.length) resplit(true); });
  }

  function heroIntro() {
    var title = document.querySelector(".hero__title");
    var tl = gsap.timeline({ defaults: { ease: "expo.out" } });

    tl.fromTo(".hero__frame", { scale: 1.16 }, { scale: 1, duration: 2.4, ease: "power3.out" }, 0)
      .fromTo(".hero__label", { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: .8 }, .15);

    if (title) {
      gsap.set(title, { autoAlpha: 1 });
      splitLines(title, function (lines) {
        return gsap.from(lines, { yPercent: 110, duration: 1.15, stagger: .09, ease: "expo.out", delay: .25 });
      });
    }

    tl.fromTo(".hero__sub", { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 1 }, .65)
      .fromTo(".hero__cta", { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 1 }, .8)
      .fromTo(".hero__facts", { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 1 }, .95)
      .fromTo(".hero__scroll", { autoAlpha: 0 }, { autoAlpha: 1, duration: 1 }, 1.3);
  }
  whenFontsReady(heroIntro);

  // parallax: a foto desce mais devagar que a página e o texto se afasta ao sair
  gsap.to(".hero__slides", {
    yPercent: 9,
    ease: "none",
    scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true }
  });
  gsap.to(".hero__inner", {
    y: -50,
    ease: "none",
    scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true }
  });

  /* ------------------------------------------------------------------
     Números: sobem e contam do zero
     ------------------------------------------------------------------ */
  gsap.from(".stat", {
    y: 30,
    autoAlpha: 0,
    duration: 1,
    stagger: .1,
    ease: "expo.out",
    scrollTrigger: { trigger: ".stats", start: "top 85%", once: true }
  });

  document.querySelectorAll(".count").forEach(function (el) {
    var to = parseInt(el.getAttribute("data-to"), 10);
    if (!to) return;
    var counter = { v: 0 };
    var format = function (v) { return Math.round(v).toLocaleString("pt-BR"); };
    el.textContent = format(0);
    gsap.to(counter, {
      v: to,
      duration: to > 100 ? 2.2 : 1.4,
      ease: "power2.out",
      scrollTrigger: { trigger: el, start: "top 90%", once: true },
      onUpdate: function () { el.textContent = format(counter.v); }
    });
  });

  /* ------------------------------------------------------------------
     Cabeçalhos de seção redesenhados: título entra linha por linha
     ------------------------------------------------------------------ */
  document.querySelectorAll(".section__head--split").forEach(function (head) {
    var h2 = head.querySelector("h2");
    var others = head.querySelectorAll(".label, p:not(.label)");
    gsap.from(others, { autoAlpha: 0, y: 16, duration: 1, stagger: .12, ease: "expo.out",
      scrollTrigger: { trigger: head, start: "top 82%", once: true } });
    if (!h2) return;
    gsap.set(h2, { autoAlpha: 0 }); // até medir com a fonte certa
    whenFontsReady(function () {
      gsap.set(h2, { autoAlpha: 1 });
      splitLines(h2, function (lines) {
        return gsap.from(lines, { yPercent: 110, duration: 1.1, stagger: .08, ease: "expo.out",
          scrollTrigger: { trigger: head, start: "top 82%", once: true } });
      });
    });
  });

  /* ------------------------------------------------------------------
     Serviços
     ------------------------------------------------------------------ */
  var mm = gsap.matchMedia();

  mm.add("(min-width: 960px)", function () {
    gsap.from(".service", {
      y: 34,
      autoAlpha: 0,
      duration: 1,
      stagger: .06,
      ease: "expo.out",
      scrollTrigger: { trigger: ".services__list", start: "top 80%", once: true }
    });
    gsap.fromTo(".services__preview",
      { clipPath: "inset(100% 0% 0% 0%)" },
      {
        clipPath: "inset(0% 0% 0% 0%)",
        duration: 1.4,
        ease: "expo.inOut",
        scrollTrigger: { trigger: ".services", start: "top 78%", once: true }
      });
  });

  mm.add("(max-width: 959px)", function () {
    gsap.from(".service", {
      x: 60,
      autoAlpha: 0,
      duration: 1.1,
      stagger: .08,
      ease: "expo.out",
      scrollTrigger: { trigger: ".services__list", start: "top 85%", once: true }
    });
  });

  /* ------------------------------------------------------------------
     Trabalhos entregues
     - desktop: seção presa, faixa de fotos anda para o lado com a rolagem
     - celular: faixa deslizável com o dedo; só animação de entrada
     ------------------------------------------------------------------ */
  var works = document.querySelector(".works");
  var worksPin = document.querySelector(".works__pin");
  var worksTrack = document.getElementById("works-track");
  var worksViewport = document.getElementById("works-viewport");
  var worksBar = document.getElementById("works-progress");

  if (works && worksPin && worksTrack && worksViewport) {
    mm.add("(min-width: 960px)", function () {
      works.classList.add("is-pinned");
      worksViewport.scrollLeft = 0;

      var distance = function () { return Math.max(0, worksTrack.scrollWidth - worksViewport.clientWidth); };

      var slide = gsap.to(worksTrack, {
        x: function () { return -distance(); },
        ease: "none",
        scrollTrigger: {
          trigger: worksPin,
          start: "top top",
          end: function () { return "+=" + distance(); },
          pin: true,
          scrub: 0.8,
          invalidateOnRefresh: true,
          onUpdate: function (self) {
            if (worksBar) worksBar.style.transform = "scaleX(" + self.progress + ")";
          }
        }
      });

      // cada foto entra recortada e "desliza" dentro da moldura (parallax)
      worksTrack.querySelectorAll(".work").forEach(function (work) {
        var frame = work.querySelector(".work__frame");
        var img = work.querySelector(".work__img");
        if (frame) {
          gsap.fromTo(frame,
            { clipPath: "inset(0% 0% 0% 100%)" },
            {
              clipPath: "inset(0% 0% 0% 0%)",
              ease: "power2.out",
              scrollTrigger: { trigger: work, containerAnimation: slide, start: "left 98%", end: "left 62%", scrub: true }
            });
        }
        if (img) {
          gsap.fromTo(img, { xPercent: 7 }, {
            xPercent: -7,
            ease: "none",
            scrollTrigger: { trigger: work, containerAnimation: slide, start: "left right", end: "right left", scrub: true }
          });
        }
      });

      // (o cabeçalho usa a animação padrão de .section__head--split)
      return function () { works.classList.remove("is-pinned"); };
    });

    mm.add("(max-width: 959px)", function () {
      gsap.from(".work", {
        x: 60, autoAlpha: 0, duration: 1.1, stagger: .08, ease: "expo.out",
        scrollTrigger: { trigger: worksViewport, start: "top 85%", once: true }
      });
    });
  }

  /* ------------------------------------------------------------------
     Seções com vidro: cartões entram em sequência
     ------------------------------------------------------------------ */
  document.querySelectorAll(".glass-sec").forEach(function (sec) {
    var cards = sec.querySelectorAll(".glass-card");
    if (cards.length) {
      gsap.from(cards, {
        y: 40,
        autoAlpha: 0,
        duration: 1.1,
        stagger: .08,
        ease: "expo.out",
        scrollTrigger: { trigger: cards[0], start: "top 85%", once: true }
      });
    }
  });
  // no desktop, as faixas de luz andam devagar com a rolagem (o brilho atrás do vidro muda)
  mm.add("(min-width: 960px)", function () {
    document.querySelectorAll(".glass-sec").forEach(function (sec) {
      var beams = sec.querySelectorAll(".glass-bg__beam");
      if (!beams.length) return;
      gsap.fromTo(beams, { y: 60 }, {
        y: -60,
        ease: "none",
        scrollTrigger: { trigger: sec, start: "top bottom", end: "bottom top", scrub: true }
      });
    });
  });

  /* ------------------------------------------------------------------
     Como funciona: pilha de painéis de vidro em 3D
     Cada passo gruda no alto (CSS sticky). Aqui, a partir da posição de cada
     passo na tela, calculamos:
       - chegada: o painel vem inclinado e assenta ao grudar;
       - profundidade: cada painel que cobre o de trás faz ele inclinar para trás,
         diminuir e escurecer um pouco mais.
     ------------------------------------------------------------------ */
  var stepItems = gsap.utils.toArray(".steps .step");
  if (stepItems.length > 1) {
    mm.add({ desktop: "(min-width: 960px)", mobile: "(max-width: 959px)" }, function (ctx) {
      var desk = ctx.conditions.desktop;
      var cfg = {
        tiltIn: desk ? 16 : 10,    // inclinação de chegada (graus)
        tiltBack: desk ? 9 : 6,    // inclinação de quem foi coberto
        shrink: desk ? .05 : .04,  // quanto diminui a cada painel por cima
        rise: desk ? 70 : 40,      // quanto sobe ao chegar (px)
        shade: .28                 // quanto escurece a cada painel por cima
      };
      var panels = stepItems.map(function (li) { return li.querySelector(".step__panel"); });
      var stickTop = [];
      gsap.set(panels, { transformPerspective: desk ? 1400 : 1000, transformOrigin: "50% 0%" });

      function measure() {
        stickTop = stepItems.map(function (li) { return parseFloat(getComputedStyle(li).top) || 0; });
      }
      function update() {
        var vh = window.innerHeight;
        var prog = stepItems.map(function (li, i) {
          var top = li.getBoundingClientRect().top;
          return gsap.utils.clamp(0, 1, (vh - top) / Math.max(1, vh - stickTop[i]));
        });
        panels.forEach(function (panel, i) {
          var depth = 0;
          for (var k = i + 1; k < prog.length; k++) depth += prog[k];
          var arriving = i === 0 ? 0 : 1 - prog[i];
          gsap.set(panel, {
            rotateX: cfg.tiltIn * arriving - cfg.tiltBack * Math.min(depth, 1),
            y: cfg.rise * arriving,
            scale: 1 - cfg.shrink * depth,
            "--shade": Math.min(.75, cfg.shade * depth)
          });
        });
      }

      measure();
      ScrollTrigger.create({
        trigger: ".steps",
        start: "top bottom",
        end: "bottom top",
        onUpdate: update,
        onRefresh: function () { measure(); update(); }
      });
      update();

      return function () { gsap.set(panels, { clearProps: "transform,--shade" }); };
    });
  }

  /* ------------------------------------------------------------------
     Dor: um risco dourado atravessa cada frase conforme a rolagem
     ------------------------------------------------------------------ */
  gsap.utils.toArray(".pain__q").forEach(function (q) {
    gsap.fromTo(q, { "--strike": "0%" }, {
      "--strike": "100%",
      ease: "none",
      scrollTrigger: {
        trigger: q,
        start: "top 78%",
        end: "top 48%",
        scrub: .6,
        onUpdate: function (self) { q.classList.toggle("is-struck", self.progress > .98); }
      }
    });
  });

  /* ------------------------------------------------------------------
     Instagram: o celular entra girado, fica de frente enquanto a tela
     "rola" o perfil até a grade de fotos, e gira um pouco ao sair.
     Desktop: a seção fica presa durante o movimento. Celular: só
     acompanha a rolagem (prender a tela no toque incomoda).
     ------------------------------------------------------------------ */
  var phone = document.getElementById("ig-phone");
  var feed = document.getElementById("ig-feed");
  if (phone && feed) {
    var screenEl = phone.querySelector(".phone__screen");
    var glare = phone.querySelector(".phone__glare");
    var feedTravel = function () { return -Math.max(0, feed.scrollHeight - screenEl.clientHeight); };
    var phoneTimeline = function (st) {
      var tl = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: st });
      tl.fromTo(phone, { rotationY: -42, rotationX: 16, rotationZ: -5, y: 50 },
                       { rotationY: -6, rotationX: 4, rotationZ: 0, y: 0, duration: .32, ease: "power2.out" }, 0)
        .to(phone, { rotationY: 0, rotationX: 0, duration: .14 }, .32)
        .fromTo(feed, { y: 0 }, { y: feedTravel, duration: .5, ease: "power1.inOut" }, .28)
        .to(phone, { rotationY: 16, rotationX: -5, rotationZ: 2, duration: .22, ease: "power1.in" }, .78)
        .fromTo(glare, { backgroundPosition: "0% 0" }, { backgroundPosition: "100% 0", duration: 1 }, 0);
      return tl;
    };
    mm.add("(min-width: 960px)", function () {
      phoneTimeline({ trigger: ".ig__grid", start: "center center", end: "+=140%", pin: true, scrub: .8, invalidateOnRefresh: true });
    });
    mm.add("(max-width: 959px)", function () {
      phoneTimeline({ trigger: ".ig__stage", start: "top 88%", end: "bottom 12%", scrub: .6, invalidateOnRefresh: true });
    });
  }

  /* ------------------------------------------------------------------
     Mapa da região: as linhas saem de Sorocaba e os pontos acendem
     ------------------------------------------------------------------ */
  var map = document.querySelector(".map");
  if (map) {
    var routes = map.querySelectorAll(".map__route");
    routes.forEach(function (r) {
      var len = parseFloat(getComputedStyle(r).getPropertyValue("--len")) || 200;
      gsap.set(r, { strokeDasharray: len, strokeDashoffset: len });
    });
    gsap.timeline({ scrollTrigger: { trigger: map, start: "top 75%", once: true } })
      .from(".map__ring", { scale: .6, opacity: 0, svgOrigin: "200 290", duration: 1.2, stagger: .12, ease: "power2.out" }, 0)
      .to(routes, { strokeDashoffset: 0, duration: 1.1, stagger: .12, ease: "power2.inOut" }, .2)
      .from(".map__dot, .map__name:not(.map__name--home)", { opacity: 0, duration: .5, stagger: .06 }, .7);
  }

  /* ------------------------------------------------------------------
     Botões com "ímã" (só mouse)
     ------------------------------------------------------------------ */
  if (finePointer) {
    document.querySelectorAll(".btn--gold").forEach(function (btn) {
      var xTo = gsap.quickTo(btn, "x", { duration: .6, ease: "power3.out" });
      var yTo = gsap.quickTo(btn, "y", { duration: .6, ease: "power3.out" });
      btn.addEventListener("mousemove", function (e) {
        var r = btn.getBoundingClientRect();
        xTo((e.clientX - r.left - r.width / 2) * .22);
        yTo((e.clientY - r.top - r.height / 2) * .32);
      });
      btn.addEventListener("mouseleave", function () { xTo(0); yTo(0); });
    });
  }

  // recalcula as posições quando as imagens terminam de carregar
  window.addEventListener("load", function () { ScrollTrigger.refresh(); });
})();
