/**
 * Skill filter, scroll spy, reveal, stat counters, nav; AJAX footer.
 */
(function ($) {
  "use strict";

  var NAV_OFFSET = 88;
  var SECTION_SELECTOR = "main section[id]";

  function getSections() {
    return $(SECTION_SELECTOR)
      .map(function () {
        return this.id;
      })
      .get()
      .filter(Boolean);
  }

  function scrollToHash(hash) {
    if (!hash || hash === "#") return;
    var $target = $(hash);
    if (!$target.length) return;
    var top = $target.offset().top - NAV_OFFSET;
    $("html, body").animate({ scrollTop: top }, 450);
  }

  function updateActiveNav() {
    var scrollTop = $(window).scrollTop() + NAV_OFFSET + 12;
    var sections = getSections();
    var current = sections[0] || "portfolio-qa";

    for (var i = 0; i < sections.length; i++) {
      var id = sections[i];
      var $sec = $("#" + id);
      if (!$sec.length) continue;
      if ($sec.offset().top <= scrollTop) {
        current = id;
      }
    }

    $(".nav-list a").removeClass("is-active");
    $('.nav-list a[data-section="' + current + '"]').addClass("is-active");
  }

  function wireThemeToggle() {
    var $btn = $("#themeToggle");
    if (!$btn.length) return;
    var root = document.documentElement;

    function apply(dark) {
      if (dark) root.setAttribute("data-theme", "dark");
      else root.removeAttribute("data-theme");
      $btn.attr("aria-checked", dark ? "true" : "false");
    }

    apply(root.getAttribute("data-theme") === "dark");

    $btn.on("click", function () {
      var dark = root.getAttribute("data-theme") !== "dark";
      apply(dark);
      try {
        localStorage.setItem("theme", dark ? "dark" : "light");
      } catch (e) {}
    });
  }

  function wireSkillFilter() {
    var $filter = $("#skillFilter");
    var $cards = $("#toolGrid .tool-card");
    if (!$filter.length || !$cards.length) return;

    // Monta os chips a partir das tags dos cards (ordem de primeira ocorrência)
    var seen = {};
    var skills = [];
    $cards.find(".skill-tag").each(function () {
      var key = this.getAttribute("data-skill");
      if (!key) return; // tags sem data-skill (ex.: "Outras ferramentas") não viram filtro
      if (!seen[key]) {
        seen[key] = true;
        skills.push({ key: key, label: $(this).text() });
      }
    });

    function chip(key, label) {
      var $b = $('<button type="button" class="skill-chip" aria-pressed="false"></button>').text(label);
      $b.attr("data-filter", key);
      if (key !== "all") $b.attr("data-skill", key);
      return $b;
    }

    $filter.append(chip("all", "Todas").attr("aria-pressed", "true"));
    skills.forEach(function (s) {
      $filter.append(chip(s.key, s.label));
    });

    $filter.on("click", ".skill-chip", function () {
      var key = this.getAttribute("data-filter");
      $filter.find(".skill-chip").attr("aria-pressed", "false");
      $(this).attr("aria-pressed", "true");
      var visible = 0;
      $cards.each(function () {
        var list = (this.getAttribute("data-skills") || "").split(" ");
        var show = key === "all" || list.indexOf(key) !== -1;
        this.hidden = !show;
        if (show) {
          visible++;
          this.classList.add("is-revealed");
        }
      });
      $("#toolEmpty").prop("hidden", visible > 0);
    });
  }

  function wireRevealOnScroll() {
    var nodes = document.querySelectorAll(".reveal-on-scroll");
    if (!nodes.length) return;

    if (!("IntersectionObserver" in window)) {
      $(nodes).addClass("is-revealed");
      return;
    }

    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -24px 0px" }
    );

    Array.prototype.forEach.call(nodes, function (el) {
      io.observe(el);
    });
  }

  // function wireStatCounters() {
  //   $(".hero-stat__plus[data-count]").each(function () {
  //     var $el = $(this);
  //     var t = $el.attr("data-count");
  //     if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  //       $el.text(t + "+");
  //     } else {
  //       $el.text("0+");
  //     }
  //   });

  //   if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  //   var el = document.querySelector(".hero-stats");
  //   if (!el) return;

  //   var fired = false;

  //   function run() {
  //     if (fired) return;
  //     fired = true;
  //     $(".hero-stat__plus[data-count]").each(function () {
  //       var $el = $(this);
  //       var target = parseInt($el.attr("data-count"), 10);
  //       if (isNaN(target)) return;

  //       var start = 0;
  //       var dur = 950;
  //       var t0 = null;

  //       function step(ts) {
  //         if (t0 === null) t0 = ts;
  //         var p = Math.min((ts - t0) / dur, 1);
  //         var ease = 1 - Math.pow(1 - p, 3);
  //         var val = Math.round(start + (target - start) * ease);
  //         $el.text(val + "+");
  //         if (p < 1) requestAnimationFrame(step);
  //       }

  //       requestAnimationFrame(step);
  //     });
  //   }

  //   if ("IntersectionObserver" in window) {
  //     var io = new IntersectionObserver(
  //       function (entries) {
  //         entries.forEach(function (e) {
  //           if (e.isIntersecting) {
  //             run();
  //             io.disconnect();
  //           }
  //         });
  //       },
  //       { threshold: 0.25 }
  //     );
  //     io.observe(el);
  //   } else {
  //     run();
  //   }
  // }

  function loadAjaxMeta() {
    var $box = $("#ajaxMeta");
    if (!$box.length) return;

    $box.removeAttr("hidden").text("Carregando...");

    $.ajax({
      url: "JS/data.json",
      dataType: "json",
      cache: false,
    })
      .done(function (data) {
        var pills = "";
        if (data.stackDestaque && data.stackDestaque.length) {
          pills =
            '<div class="stack-pills">' +
            data.stackDestaque
              .map(function (s) {
                return "<span>" + $("<span>").text(s).html() + "</span>";
              })
              .join("") +
            "</div>";
        }
        $box.removeClass("is-error").html(
          "<strong>Metadados (AJAX)</strong><br />" +
            $("<span>").text(data.resumoAjax || "").html() +
            "<br /><strong>Ultima atualizacao declarada:</strong> " +
            $("<span>").text(data.ultimaAtualizacao || "-").html() +
            pills
        );
      })
      .fail(function () {
        $box
          .addClass("is-error")
          .html(
            "<strong>Arquivo JS/data.json</strong><br />No GitHub Pages o AJAX funciona. Localmente use um servidor HTTP (ex.: npx serve)."
          );
      });
  }

  function wireNavClicks() {
    $(".nav-list a[href^='#']").on("click", function (e) {
      var hash = this.getAttribute("href");
      if (hash && hash.length > 1 && $(hash).length) {
        e.preventDefault();
        scrollToHash(hash);
        $("#navList").removeClass("is-open");
        $("#navToggle").attr("aria-expanded", "false");
      }
    });
  }

  function wireMobileNav() {
    $("#navToggle").on("click", function () {
      var $list = $("#navList");
      var open = $list.hasClass("is-open");
      $list.toggleClass("is-open", !open);
      $(this).attr("aria-expanded", !open);
    });
  }

  function wireLogoSmoothScroll() {
    $('.logo[href^="#"]').on("click", function (e) {
      var hash = this.getAttribute("href");
      if (hash === "#portfolio-qa" && $("#portfolio-qa").length) {
        e.preventDefault();
        scrollToHash(hash);
      }
    });
  }

  var DESC_MAX = 120;

  function wireCardDescriptions() {
    var $modal = $(
      '<dialog class="desc-modal" aria-labelledby="descModalTitle">' +
        '<h3 id="descModalTitle"></h3>' +
        '<p class="desc-modal__text"></p>' +
        '<button type="button" class="btn btn-primary desc-modal__close">Fechar</button>' +
      "</dialog>"
    ).appendTo("body");
    var modal = $modal[0];

    $modal.on("click", ".desc-modal__close", function () {
      modal.close();
    });
    // Fecha ao clicar fora do conteúdo
    $modal.on("click", function (e) {
      if (e.target === modal) modal.close();
    });

    $(".project-card p").each(function () {
      var $p = $(this);
      var full = $.trim($p.text());
      if (full.length <= DESC_MAX) return;

      var cut = full.slice(0, DESC_MAX);
      var lastSpace = cut.lastIndexOf(" ");
      if (lastSpace > 0) cut = cut.slice(0, lastSpace);
      cut = cut.replace(/[\s.,;:!?-]+$/, "");

      var title = $.trim($p.closest(".project-card").find("h3").first().text());
      var $more = $('<button type="button" class="desc-more">ver mais</button>').on("click", function () {
        $modal.find("h3").text(title);
        $modal.find(".desc-modal__text").text(full);
        modal.showModal();
      });
      $p.text(cut + "... ").append($more);
    });
  }

  $(function () {
    $("#year").text(new Date().getFullYear());

    wireThemeToggle();
    wireSkillFilter();
    wireRevealOnScroll();
    wireCardDescriptions();

    wireNavClicks();
    wireMobileNav();
    wireLogoSmoothScroll();

    $(window).on("scroll", updateActiveNav);
    updateActiveNav();

    loadAjaxMeta();
  });
})(jQuery);
