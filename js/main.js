/* ==========================================================================
   Orvit — site behaviour
   Plain JS. No frameworks, no trackers, no cookies. If a script fails, the
   page still reads fine; the free-check form still works as a mailto form.
   ========================================================================== */
(function () {
  'use strict';

  var cfg = window.ORVIT_CONFIG || {};
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Footer year ---------- */
  $$('#year').forEach(function (el) { el.textContent = String(new Date().getFullYear()); });

  /* ---------- Contact details from config.js ---------- */
  var email = String(cfg.email || '').trim();
  var fallbackEmail = 'hey.orvit@gmail.com';
  if (email) {
    $$('[data-email]').forEach(function (el) { el.textContent = email; });
    $$('[data-email-link]').forEach(function (el) { el.setAttribute('href', 'mailto:' + email); });
    var formEl = $('#checkForm');
    if (formEl) formEl.setAttribute('action', 'mailto:' + email);
    $$('script[type="application/ld+json"]').forEach(function (node) {
      try {
        var data = JSON.parse(node.textContent);
        if (data && data.email) { data.email = email; node.textContent = JSON.stringify(data); }
      } catch (e) { /* ignore malformed JSON-LD */ }
    });
  }

  /* WhatsApp buttons stay hidden until a number is added in config.js */
  var wa = String(cfg.whatsapp || '').replace(/\D/g, '');
  if (wa) {
    var waHref = 'https://wa.me/' + wa + (cfg.whatsappMessage ? '?text=' + encodeURIComponent(cfg.whatsappMessage) : '');
    $$('[data-whatsapp]').forEach(function (el) {
      el.setAttribute('href', waHref);
      el.hidden = false;
    });
  }

  /* ---------- Toast ---------- */
  var toastEl = $('#toast');
  var toastTimer = null;
  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toastEl.classList.remove('show'); }, 2800);
  }

  /* ---------- Header shadow on scroll ---------- */
  var header = $('#siteHeader');
  function onScrollHeader() {
    if (header) header.classList.toggle('scrolled', window.scrollY > 8);
  }
  onScrollHeader();
  window.addEventListener('scroll', onScrollHeader, { passive: true });

  /* ---------- Mobile menu ---------- */
  var menuToggle = $('#menuToggle');
  var nav = $('#primaryNav');
  function setMenu(open) {
    if (!header || !menuToggle) return;
    header.classList.toggle('menu-open', open);
    document.body.classList.toggle('menu-open', open);
    menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    updateMobileCta();
  }
  if (header && menuToggle) {
    menuToggle.addEventListener('click', function () {
      setMenu(!header.classList.contains('menu-open'));
    });
    if (nav) {
      $$('a', nav).forEach(function (a) {
        a.addEventListener('click', function () { setMenu(false); });
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && header.classList.contains('menu-open')) {
        setMenu(false);
        menuToggle.focus();
      }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 980 && header.classList.contains('menu-open')) setMenu(false);
    });
  }

  /* ---------- Active nav link ---------- */
  var navLinks = nav ? $$('a[href^="#"]', nav).filter(function (a) { return !a.classList.contains('btn'); }) : [];
  if (navLinks.length && 'IntersectionObserver' in window) {
    var linkById = {};
    navLinks.forEach(function (a) {
      var id = a.getAttribute('href').slice(1);
      if (document.getElementById(id)) linkById[id] = a;
    });
    var sectionObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        navLinks.forEach(function (a) { a.classList.remove('is-active'); });
        var link = linkById[entry.target.id];
        if (link) link.classList.add('is-active');
      });
    }, { rootMargin: '-40% 0px -55% 0px', threshold: 0 });
    Object.keys(linkById).forEach(function (id) { sectionObserver.observe(document.getElementById(id)); });
  }

  /* ---------- Hero: Before / After switch ---------- */
  var baSwitch = $('#beforeAfter');
  var profile = $('#profileCard');
  if (baSwitch && profile) {
    var setMode = function (after) {
      profile.setAttribute('data-mode', after ? 'after' : 'before');
      baSwitch.setAttribute('aria-checked', after ? 'true' : 'false');
    };
    baSwitch.addEventListener('click', function () {
      setMode(baSwitch.getAttribute('aria-checked') !== 'true');
    });
  }

  /* ---------- Pricing detail tabs ---------- */
  var tabs = $$('[role="tab"]');
  if (tabs.length) {
    var activateTab = function (tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.setAttribute('tabindex', on ? '0' : '-1');
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) {
          panel.hidden = !on;
          panel.classList.toggle('is-active', on);
        }
      });
      if (focus) tab.focus();
    };
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { activateTab(tab, false); });
      tab.addEventListener('keydown', function (e) {
        var next = null;
        if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
        else if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (e.key === 'Home') next = tabs[0];
        else if (e.key === 'End') next = tabs[tabs.length - 1];
        if (next) { e.preventDefault(); activateTab(next, true); }
      });
    });
  }

  /* ---------- FAQ: smooth slide-down / slide-up on every browser ---------- */
  var faqItems = $$('.faq-item');
  if (faqItems.length && !reduceMotion && typeof Element !== 'undefined' && Element.prototype.animate) {
    document.documentElement.classList.add('faq-js');

    var faqFinishOpen = function (item, body) {
      item._faqAnim = null;
      item.open = true;
      body.style.overflow = '';
    };
    var faqFinishClose = function (item, body) {
      item._faqAnim = null;
      item.open = false;
      body.style.overflow = '';
    };
    var faqOpen = function (item) {
      var body = $('.faq-body', item);
      if (!body || typeof body.animate !== 'function') { item.open = true; return; }
      var old = item._faqAnim;
      var from = old ? body.getBoundingClientRect().height : 0;
      if (old) {
        try { old.cancel(); } catch (e) {}
        item._faqAnim = null;
      }
      item.open = true;
      var to = body.scrollHeight;
      if (!(to > 0) || from >= to - 0.5) { faqFinishOpen(item, body); return; }
      body.style.overflow = 'hidden';
      var anim = body.animate(
        [
          { height: from + 'px', opacity: from > 0.5 ? 1 : 0 },
          { height: to + 'px', opacity: 1 }
        ],
        { duration: 340, easing: 'cubic-bezier(.2, .8, .2, 1)' }
      );
      item._faqAnim = anim;
      anim.onfinish = function () {
        if (item._faqAnim !== anim) return;
        faqFinishOpen(item, body);
      };
      anim.oncancel = function () {
        if (item._faqAnim === anim) item._faqAnim = null;
      };
    };
    var faqClose = function (item) {
      var body = $('.faq-body', item);
      if (!body || typeof body.animate !== 'function' || !item.open) {
        item.open = false;
        if (body) body.style.overflow = '';
        return;
      }
      var old = item._faqAnim;
      var from = body.getBoundingClientRect().height;
      if (old) {
        try { old.cancel(); } catch (e) {}
        item._faqAnim = null;
      }
      if (!(from > 0.5)) { faqFinishClose(item, body); return; }
      body.style.overflow = 'hidden';
      var anim = body.animate(
        [
          { height: from + 'px', opacity: 1 },
          { height: '0px', opacity: 0 }
        ],
        { duration: 300, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' }
      );
      item._faqAnim = anim;
      anim.onfinish = function () {
        if (item._faqAnim !== anim) return;
        faqFinishClose(item, body);
        try { anim.cancel(); } catch (e) {}
      };
      anim.oncancel = function () {
        if (item._faqAnim === anim) item._faqAnim = null;
      };
    };

    faqItems.forEach(function (item) {
      var summary = $('summary', item);
      var body = $('.faq-body', item);
      if (!summary || !body || typeof body.animate !== 'function') return;
      item.removeAttribute('name');
      item._faqOpen = item.hasAttribute('open');
      summary.addEventListener('click', function (e) {
        e.preventDefault();
        if (item._faqOpen) {
          item._faqOpen = false;
          faqClose(item);
          return;
        }
        item._faqOpen = true;
        faqItems.forEach(function (other) {
          if (other !== item && other._faqOpen) {
            other._faqOpen = false;
            faqClose(other);
          }
        });
        faqOpen(item);
      });
    });
  }

  /* ---------- Sections slide up as they scroll into view ---------- */
  if (!reduceMotion && 'IntersectionObserver' in window) {
    var revealSelectors = ['.sec-head', '.leak', '.why-strip', '.svc', '.who-card', '.step', '.process-note', '.plan', '.details', '.promise-col', '.faq-item', '.contact-copy', '.form-wrap'];
    var revealEls = [];
    revealSelectors.forEach(function (sel) {
      $$(sel).forEach(function (el) {
        if (revealEls.indexOf(el) === -1) revealEls.push(el);
      });
    });
    if (revealEls.length) {
      var revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
      document.documentElement.classList.add('has-reveal');
      revealEls.forEach(function (el) {
        el.classList.add('reveal');
        var parent = el.parentElement;
        var pos = parent ? Array.prototype.indexOf.call(parent.children, el) : -1;
        if (pos > 0) el.style.setProperty('--reveal-delay', ((pos % 4) * 65) + 'ms');
        revealObserver.observe(el);
      });
    }
  }

  /* ---------- Plan buttons: pre-select the plan, go to the form ---------- */
  var needSelect = $('#f-need');
  $$('[data-plan]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (needSelect) {
        var wanted = btn.getAttribute('data-plan');
        for (var i = 0; i < needSelect.options.length; i++) {
          if (needSelect.options[i].value === wanted) {
            needSelect.selectedIndex = i;
            needSelect.classList.remove('invalid');
            break;
          }
        }
      }
      var target = $(btn.getAttribute('data-scroll') || '#contact');
      if (target) target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    });
  });

  /* ---------- Copy email ---------- */
  var copyBtn = $('#copyEmail');
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  if (copyBtn) {
    var copyTimer = null;
    copyBtn.addEventListener('click', function () {
      var text = email || fallbackEmail;
      var label = $('.copy-label', copyBtn);
      var done = function (ok) {
        if (!ok) { toast('Could not copy — select the address and copy it'); return; }
        copyBtn.classList.add('copied');
        if (label) label.textContent = 'Copied';
        toast('Email address copied');
        window.clearTimeout(copyTimer);
        copyTimer = window.setTimeout(function () {
          copyBtn.classList.remove('copied');
          if (label) label.textContent = 'Copy';
        }, 2200);
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallbackCopy(text)); });
      } else {
        done(fallbackCopy(text));
      }
    });
  }

  /* ---------- Free-check form → opens the visitor's email app with a draft ---------- */
  var checkForm = $('#checkForm');
  if (checkForm) {
    var nameInput = $('#f-name');
    var mapsInput = $('#f-link');
    var errorEl = $('#formError');
    var submitBtn = checkForm.querySelector('button[type="submit"]');
    var submitLabel = submitBtn ? submitBtn.querySelector('span') : null;
    var resetTimer = null;

    if (nameInput) {
      nameInput.addEventListener('input', function () {
        if (nameInput.value.trim()) {
          nameInput.classList.remove('invalid');
          if (errorEl) errorEl.hidden = true;
        }
      });
    }
    if (mapsInput) {
      mapsInput.addEventListener('input', function () { mapsInput.classList.remove('invalid'); });
    }

    var handleSubmit = function (e) {
      e.preventDefault();
      if (!checkForm) return;
      var name = nameInput ? nameInput.value.trim() : '';
      if (!name) {
        if (errorEl) {
          errorEl.innerHTML = '<i class="px i-close" aria-hidden="true"></i> Please add your name so we know who we\'re writing to.';
          errorEl.hidden = false;
        }
        if (nameInput) {
          nameInput.classList.add('invalid');
          nameInput.focus();
        }
        return;
      }
      var maps = mapsInput ? mapsInput.value.trim() : '';
      if (maps && !/^https?:\/\/\S+\.\S+/i.test(maps)) {
        if (errorEl) {
          errorEl.innerHTML = '<i class="px i-close" aria-hidden="true"></i> That Maps link doesn\'t look like a full web address. Paste the full https:// link or leave it blank.';
          errorEl.hidden = false;
        }
        if (mapsInput) { mapsInput.classList.add('invalid'); mapsInput.focus(); }
        return;
      }
      if (errorEl) errorEl.hidden = true;

      var get = function (id) { var el = $(id); return el ? el.value.trim() : ''; };
      var business = get('#f-business');
      var contact = get('#f-contact');
      var need = get('#f-need') || 'Free profile check';
      var message = get('#f-msg');
      var to = email || fallbackEmail;

      var subject = need + ' — ' + (business || name);
      var lines = [
        'Hi ' + (cfg.brand || 'Orvit') + ' team,',
        '',
        need === 'Free profile check'
          ? 'I’d like a free profile check for my business.'
          : 'I’d like to go ahead with: ' + need + '.',
        '',
        'Name: ' + name,
        'Business: ' + (business || '—'),
        'Google Maps link: ' + (maps || '—'),
        'Email or phone: ' + (contact || '—'),
        'Interested in: ' + need
      ];
      if (message) lines.push('', 'A little more detail:', message);
      lines.push('', '— Sent from the ' + (cfg.brand || 'Orvit') + ' website');

      var body = lines.join('\r\n');
      var mailto = 'mailto:' + encodeURIComponent(to) + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      window.location.href = mailto;

      if (submitLabel) {
        submitLabel.textContent = 'Opening your email app…';
        window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(function () { submitLabel.textContent = 'Send my request'; }, 3000);
      }
      toast('Email draft ready — press send in your email app');
    };

    checkForm.addEventListener('submit', handleSubmit);
    if (submitBtn) {
      /* preventDefault on click stops the native submit, so the draft is only built once */
      submitBtn.addEventListener('click', function (e) {
        e.preventDefault();
        handleSubmit(e);
      });
    }
  }

  /* ---------- Mobile sticky CTA ---------- */
  var mobileCta = $('#mobileCta');
  var contactVisible = false;
  var footerVisible = false;
  function updateMobileCta() {
    if (!mobileCta) return;
    var menuOpen = header && header.classList.contains('menu-open');
    var show = window.innerWidth <= 720 && window.scrollY > 560 && !contactVisible && !footerVisible && !menuOpen;
    mobileCta.classList.toggle('show', show);
  }
  if (mobileCta && 'IntersectionObserver' in window) {
    var hideObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.target.id === 'contact') contactVisible = entry.isIntersecting;
        if (entry.target.classList && entry.target.classList.contains('site-footer')) footerVisible = entry.isIntersecting;
        updateMobileCta();
      });
    }, { threshold: 0.04 });
    var contactSection = $('#contact');
    var footerEl = $('.site-footer');
    if (contactSection) hideObserver.observe(contactSection);
    if (footerEl) hideObserver.observe(footerEl);
  }
  window.addEventListener('scroll', updateMobileCta, { passive: true });
  window.addEventListener('resize', updateMobileCta);
  updateMobileCta();
})();
