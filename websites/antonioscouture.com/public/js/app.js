/**
 * Modern JavaScript for Russian Orthodox Church Website
 * No Mootools dependencies - using vanilla JavaScript and jQuery
 */

(function() {
  'use strict';

  // Wait for DOM to be ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  function init() {
    initSmoothScrolling();
    initScrollAnimations();
    initMobileMenu();
    initBackToTop();
    initNeedHelpChat();
    initLazyViewportVideos();
    initFancybox();
    initCustomHeaderMenu(); // Added for custom header logic
  }

  /**
   * Smooth Scrolling for anchor links
   */
  function initSmoothScrolling() {
    // Smooth scroll for anchor links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
      anchor.addEventListener('click', function(e) {
        const href = this.getAttribute('href');

        // Action links (cart, wishlist, etc.) use href="#"; let app.js / page scripts handle them.
        if (this.classList.contains('add-to-cart-btn') || this.classList.contains('add-to-wishlist-btn')) {
          return;
        }
        if (this.getAttribute('data-no-smooth-scroll') === 'true') {
          return;
        }
        
        // Skip if it's just "#"
        if (href === '#' || href === '#!') {
          e.preventDefault();
          return;
        }

        const target = document.querySelector(href);
        if (target) {
          e.preventDefault();
          const offsetTop = target.offsetTop - 80; // Account for fixed header
          
          window.scrollTo({
            top: offsetTop,
            behavior: 'smooth'
          });
        }
      });
    });

    // Add smooth scroll behavior to CSS
    if (!document.querySelector('style[data-smooth-scroll]')) {
      const style = document.createElement('style');
      style.setAttribute('data-smooth-scroll', 'true');
      style.textContent = `
        html {
          scroll-behavior: smooth;
        }
      `;
      document.head.appendChild(style);
    }
  }

  /**
   * Scroll Animations - Fade in elements on scroll
   */
  function initScrollAnimations() {
    // Only run if IntersectionObserver is supported
    if (typeof IntersectionObserver === 'undefined') {
      return;
    }

    const observerOptions = {
      threshold: 0.1,
      rootMargin: '0px 0px -50px 0px'
    };

    const observer = new IntersectionObserver(function(entries) {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('fade-in');
          observer.unobserve(entry.target);
        }
      });
    }, observerOptions);

    // Observe elements with animation class or specific sections
    const animateElements = document.querySelectorAll(
      '.module, .booking_btn, .photos, .content-section > .container > .row > div'
    );

    animateElements.forEach(el => {
      observer.observe(el);
    });
  }

  /**
   * Page Loader - Hide loader when page is ready
   */
  function initPageLoader() {
    const loader = document.getElementById('pageLoader');
    if (!loader) return;

    // Hide loader when page is fully loaded
    if (document.readyState === 'complete') {
      hideLoader();
    } else {
      window.addEventListener('load', hideLoader);
    }

    function hideLoader() {
      setTimeout(() => {
        if (loader) {
          loader.classList.add('loaded');
          // Remove from DOM after animation
          setTimeout(() => {
            if (loader.parentNode) {
              loader.parentNode.removeChild(loader);
            }
          }, 500);
        }
      }, 300);
    }
  }

  /**
   * Mobile Menu Enhancements - Offcanvas slide-in menu
   */
  function initMobileMenu() {
    const navbarToggler = document.querySelector('.navbar-toggler');
    const mobileMenu = document.getElementById('mobileMenu');

    if (!navbarToggler || !mobileMenu) return;

    // Close mobile menu when clicking a link
    const mobileMenuLinks = mobileMenu.querySelectorAll('.nav-link:not(.dropdown-toggle), .dropdown-item');
    mobileMenuLinks.forEach(link => {
      link.addEventListener('click', function() {
        if (window.innerWidth < 992) { // Bootstrap lg breakpoint
          const bsOffcanvas = bootstrap.Offcanvas.getInstance(mobileMenu);
          if (bsOffcanvas) {
            bsOffcanvas.hide();
          }
        }
      });
    });

    // Handle backdrop click to close menu
    mobileMenu.addEventListener('hidden.bs.offcanvas', function() {
      // Menu is now closed
    });
  }

  /**
   * Footer back to top only (#footerTopButton); layout uses Need Help chat instead of .back-to-top.
   */
  function initBackToTop() {
    const backToTopButton = document.getElementById('footerTopButton');
    if (backToTopButton) {
      function toggleFooterBackToTop() {
        if (window.pageYOffset > 300) {
          backToTopButton.style.display = 'inline-flex';
          backToTopButton.style.opacity = '1';
        } else {
          backToTopButton.style.opacity = '0';
          setTimeout(() => {
            if (window.pageYOffset <= 300) {
              backToTopButton.style.display = 'none';
            }
          }, 300);
        }
      }

      backToTopButton.style.display = 'none';
      backToTopButton.style.opacity = '0';
      backToTopButton.style.transition = 'opacity 0.3s ease';

      window.addEventListener('scroll', debounce(toggleFooterBackToTop, 100));

      backToTopButton.addEventListener('click', function(e) {
        e.preventDefault();
        window.scrollTo({
          top: 0,
          behavior: 'smooth'
        });
      });

      toggleFooterBackToTop();
    }
  }

  function getOrCreateChatPublicKey() {
    try {
      var STORAGE = 'chat_public_key_v1';
      var existing = window.localStorage.getItem(STORAGE);
      if (existing && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(existing)) {
        return existing;
      }
      var uuid = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
            var r = Math.random() * 16 | 0;
            var v = c === 'x' ? r : (r & 0x3) | 0x8;
            return v.toString(16);
          });
      window.localStorage.setItem(STORAGE, uuid);
      return uuid;
    } catch (e) {
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        var r = Math.random() * 16 | 0;
        var v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      });
    }
  }

  /**
   * Viewport-aware lazy loader & auto-pause for background/feature videos
   * (split-section videos, category heroes, PDP videos).
   * Prevents hidden breakpoint videos and offscreen loops from burning CPU/GPU.
   */
  function initLazyViewportVideos() {
    var videos = Array.prototype.slice.call(
      document.querySelectorAll('video[data-lazy-video-src], video[data-viewport-video]')
    );
    if (!videos.length) return;

    function isVideoVisible(v) {
      if (!v || !v.isConnected) return false;
      var st = window.getComputedStyle(v);
      if (st.display === 'none' || st.visibility === 'hidden') return false;
      var rect = v.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    }

    function guessMime(src) {
      if (!src) return 'video/mp4';
      var p = String(src).split('?')[0].toLowerCase();
      if (p.endsWith('.webm')) return 'video/webm';
      if (p.endsWith('.ogg') || p.endsWith('.ogv')) return 'video/ogg';
      return 'video/mp4';
    }

    function prepareMutedAutoplay(v) {
      v.muted = true;
      v.defaultMuted = true;
      v.playsInline = true;
      v.setAttribute('muted', '');
      v.setAttribute('playsinline', '');
    }

    function safePlay(v) {
      if (!v || document.hidden || !isVideoVisible(v)) return;
      prepareMutedAutoplay(v);
      var p = v.play();
      if (p && typeof p.catch === 'function') p.catch(function() {});
    }

    function hydrateVideo(v) {
      if (!v || v.dataset.lazyLoaded === '1') return;
      var src = v.getAttribute('data-lazy-video-src');
      if (!src) {
        v.dataset.lazyLoaded = '1';
        return;
      }
      if (!isVideoVisible(v)) return;
      prepareMutedAutoplay(v);
      var source = document.createElement('source');
      var hasPoster = !!(v.getAttribute('poster') || '').trim();
      source.src = (!hasPoster && src.indexOf('#') === -1) ? (src + '#t=0.001') : src;
      source.type = guessMime(src);
      v.appendChild(source);
      v.preload = 'auto';
      v.dataset.lazyLoaded = '1';
      v.addEventListener('canplay', function onCanPlay() {
        if (v.dataset.inViewport === '1' && !document.hidden && v.paused) {
          safePlay(v);
        }
      }, { once: true });
      v.load();
    }

    if (typeof IntersectionObserver === 'undefined') {
      videos.forEach(function(v) {
        hydrateVideo(v);
        safePlay(v);
      });
      return;
    }

    var loadObserver = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          var v = entry.target;
          hydrateVideo(v);
          if (v.dataset.lazyLoaded === '1') {
            loadObserver.unobserve(v);
          }
        }
      });
    }, { rootMargin: '250px 0px' });

    var playObserver = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        var v = entry.target;
        if (entry.isIntersecting && isVideoVisible(v)) {
          hydrateVideo(v);
          v.dataset.inViewport = '1';
          safePlay(v);
        } else {
          v.dataset.inViewport = '0';
          if (!v.paused) v.pause();
        }
      });
    }, { threshold: 0.08 });

    videos.forEach(function(v) {
      loadObserver.observe(v);
      playObserver.observe(v);
    });

    document.addEventListener('visibilitychange', function() {
      videos.forEach(function(v) {
        if (document.hidden) {
          if (!v.paused) v.pause();
        } else if (v.dataset.inViewport === '1') {
          safePlay(v);
        }
      });
    });
  }

  function initNeedHelpChat() {
    var root = document.getElementById('needHelpChatRoot');
    if (!root) return;

    var toggle = document.getElementById('needHelpChatToggle');
    var panel = document.getElementById('needHelpChatPanel');
    var closeBtn = document.getElementById('needHelpChatClose');
    var messagesEl = document.getElementById('needHelpChatMessages');
    var input = document.getElementById('needHelpChatInput');
    var sendBtn = document.getElementById('needHelpChatSend');
    var statusEl = document.getElementById('needHelpChatStatus');
    var fnEl = document.getElementById('needHelpChatFirstName');
    var emEl = document.getElementById('needHelpChatEmail');
    var phEl = document.getElementById('needHelpChatPhone');

    if (!toggle || !panel) return;

    var LABELS = {
      visitor: 'You',
      team: 'Support'
    };
    if (root) {
      LABELS.visitor = root.getAttribute('data-chat-label-visitor') || LABELS.visitor;
      LABELS.team = root.getAttribute('data-chat-label-team') || LABELS.team;
    }

    var publicKey = getOrCreateChatPublicKey();
    var socket = null;
    var opened = false;
    var CONTACT_INTRO_LS = 'chat_contact_intro_done_v1';
    var contactSection = document.getElementById('needHelpChatContactSection');
    var contactFields = document.getElementById('needHelpChatContactFields');
    var captchaForm = document.getElementById('needHelpChatCaptchaForm');
    var captchaErrorEl = document.getElementById('needHelpChatCaptchaError');
    var MSG_CAPTCHA = root.getAttribute('data-chat-captcha-required') || 'Please complete the security verification.';
    var MSG_ERROR_SEND = root.getAttribute('data-chat-error-send') || 'Could not send. Please try again.';

    function contactIntroMarkedDone() {
      try {
        return window.localStorage.getItem(CONTACT_INTRO_LS) === '1';
      } catch (e) {
        return false;
      }
    }

    function syncCompactLayout() {
      if (!root) return;
      var hasMessages = messagesEl && messagesEl.children.length > 0;
      root.classList.toggle('need-help-chat--compact', hasMessages);
    }

    function markContactIntroDone() {
      try {
        window.localStorage.setItem(CONTACT_INTRO_LS, '1');
      } catch (e) {}
      var hasMessages = messagesEl && messagesEl.children.length > 0;
      if (hasMessages && contactSection) {
        contactSection.classList.add('d-none');
      } else if (contactFields) {
        contactFields.classList.add('d-none');
      }
      syncCompactLayout();
    }

    function applyContactIntroVisibility() {
      if (!contactIntroMarkedDone()) {
        syncCompactLayout();
        return;
      }
      var hasMessages = messagesEl && messagesEl.children.length > 0;
      if (hasMessages && contactSection) {
        contactSection.classList.add('d-none');
      } else if (contactFields) {
        contactFields.classList.add('d-none');
      }
      syncCompactLayout();
    }

    applyContactIntroVisibility();

    function setStatus(msg) {
      if (statusEl) statusEl.textContent = msg || '\u00a0';
    }

    function showCaptchaError() {
      if (captchaErrorEl) captchaErrorEl.classList.remove('d-none');
    }

    function hideCaptchaError() {
      if (captchaErrorEl) captchaErrorEl.classList.add('d-none');
    }

    function needsCaptchaForSend() {
      if (!messagesEl) return true;
      return messagesEl.children.length === 0;
    }

    function resetChatCaptcha() {
      if (captchaForm && window.SiteCaptcha && typeof window.SiteCaptcha.reset === 'function') {
        try {
          window.SiteCaptcha.reset(captchaForm);
        } catch (e) {}
      }
    }

    function appendLine(payload, scrollBottom) {
      if (!messagesEl) return;
      var wrap = document.createElement('div');
      wrap.className = 'need-help-chat__line need-help-chat__line--' + (payload.sender === 'staff' ? 'staff' : 'visitor');
      var who = document.createElement('div');
      who.className = 'need-help-chat__who small text-muted';
      who.textContent = payload.sender === 'staff' ? LABELS.team : LABELS.visitor;
      var body = document.createElement('div');
      body.className = 'need-help-chat__body';
      body.textContent = payload.body;
      wrap.appendChild(who);
      wrap.appendChild(body);
      messagesEl.appendChild(wrap);
      if (scrollBottom !== false) {
        messagesEl.scrollTop = messagesEl.scrollHeight;
      }
    }

    var socketLoading = false;
    var socketReadyCallbacks = [];

    function loadSocketIoScript(cb) {
      if (typeof window.io === 'function') {
        cb();
        return;
      }
      socketReadyCallbacks.push(cb);
      if (socketLoading) return;
      socketLoading = true;
      var script = document.createElement('script');
      script.src = (document.body && document.body.getAttribute('data-socket-src')) || '/js/socket.io.js';
      script.async = true;
      script.onload = function() {
        socketLoading = false;
        var cbs = socketReadyCallbacks.slice();
        socketReadyCallbacks = [];
        cbs.forEach(function(fn) { try { fn(); } catch (e) {} });
      };
      script.onerror = function() {
        socketLoading = false;
        socketReadyCallbacks = [];
        setStatus(MSG_ERROR_SEND);
      };
      document.head.appendChild(script);
    }

    function ensureSocket(onReady) {
      if (socket) {
        if (typeof onReady === 'function') onReady();
        return;
      }
      if (typeof window.io !== 'function') {
        setStatus('Connecting…');
        loadSocketIoScript(function() {
          ensureSocket(onReady);
        });
        return;
      }
      socket = window.io({
        path: '/socket.io',
        withCredentials: true,
        transports: ['websocket', 'polling'],
        auth: { publicKey: publicKey }
      });

      socket.on('connect', function() {
        setStatus('');
      });
      socket.on('disconnect', function() {
        setStatus('');
      });
      socket.on('chat:history', function(data) {
        if (!messagesEl || !data || !data.messages) return;
        if (data.messages.length > 0) {
          markContactIntroDone();
        }
        messagesEl.innerHTML = '';
        data.messages.forEach(function(m) {
          appendLine({ sender: m.sender, body: m.body }, false);
        });
        messagesEl.scrollTop = messagesEl.scrollHeight;
        syncCompactLayout();
      });
      socket.on('chat:message', function(msg) {
        if (!msg || msg.publicKey !== publicKey) return;
        appendLine(msg);
        if (msg.sender === 'visitor') {
          setStatus('');
          markContactIntroDone();
        }
      });
      socket.on('connect_error', function() {
        setStatus(MSG_ERROR_SEND);
      });
      socket.on('chat:error', function(err) {
        var code = err && err.code;
        if (code === 'captcha_failed' || code === 'turnstile_required' || code === 'turnstile_failed') {
          setStatus(MSG_CAPTCHA);
          resetChatCaptcha();
          showCaptchaError();
          if (contactSection) contactSection.classList.remove('d-none');
          root.classList.remove('need-help-chat--compact');
          return;
        }
        if (code === 'invalid_body') {
          setStatus(MSG_ERROR_SEND);
          return;
        }
        setStatus(MSG_ERROR_SEND);
      });

      if (socket.connected) {
        pushContactToServer();
      } else {
        socket.once('connect', pushContactToServer);
      }
      if (typeof onReady === 'function') onReady();
    }

    function pushContactToServer() {
      if (!socket || !socket.connected) return;
      socket.emit('chat:start', {
        firstName: fnEl && fnEl.value ? fnEl.value.trim() : '',
        email: emEl && emEl.value ? emEl.value.trim() : '',
        phone: phEl && phEl.value ? phEl.value.trim() : ''
      });
    }

    function openPanel() {
      panel.classList.remove('d-none');
      toggle.setAttribute('aria-expanded', 'true');
      opened = true;
      ensureSocket();
    }

    function closePanel() {
      panel.classList.add('d-none');
      toggle.setAttribute('aria-expanded', 'false');
      opened = false;
    }

    toggle.addEventListener('click', function(e) {
      e.preventDefault();
      if (panel.classList.contains('d-none')) openPanel();
      else closePanel();
    });
    if (closeBtn) closeBtn.addEventListener('click', closePanel);

    [fnEl, emEl, phEl].forEach(function(el) {
      if (!el) return;
      el.addEventListener('change', pushContactToServer);
      el.addEventListener('blur', pushContactToServer);
    });

    function emitChatMessage(payload) {
      ensureSocket(function() {
        if (!socket) return;
        if (!socket.connected) {
          setStatus('Connecting…');
          socket.once('connect', function() {
            pushContactToServer();
            socket.emit('chat:message', payload);
            if (input) input.value = '';
          });
          return;
        }
        pushContactToServer();
        socket.emit('chat:message', payload);
        if (input) input.value = '';
      });
    }

    function send() {
      if (!input) return;
      var text = input.value.trim();
      if (!text) return;
      var payload = { body: text };
      if (!needsCaptchaForSend()) {
        emitChatMessage(payload);
        return;
      }
      if (!captchaForm || !window.SiteCaptcha || typeof window.SiteCaptcha.getToken !== 'function') {
        setStatus(MSG_CAPTCHA);
        showCaptchaError();
        return;
      }
      setStatus('');
      hideCaptchaError();
      window.SiteCaptcha.getToken(captchaForm)
        .then(function(captcha) {
          payload.captcha = captcha;
          emitChatMessage(payload);
        })
        .catch(function() {
          setStatus(MSG_CAPTCHA);
          showCaptchaError();
        });
    }
    if (sendBtn) sendBtn.addEventListener('click', send);
    if (input) {
      input.addEventListener('keydown', function(ev) {
        if (ev.key === 'Enter' && !ev.shiftKey) {
          ev.preventDefault();
          send();
        }
      });
    }
  }

  /**
   * Utility: Debounce function
   */
  function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  /**
   * Initialize Fancybox for gallery images
   */
  function initFancybox() {
    // Wait for jQuery and Fancybox to be available
    if (typeof jQuery !== 'undefined' && typeof jQuery.fn.fancybox !== 'undefined') {
      jQuery(document).ready(function($) {
        // Initialize Fancybox on gallery links
        $('[data-fancybox="gallery"]').fancybox({
          buttons: [
            'slideShow',
            'thumbs',
            'zoom',
            'fullScreen',
            'close'
          ],
          loop: true,
          protect: true,
          transitionEffect: 'slide',
          transitionDuration: 300
        });

        // PDP main image gallery: delegated so variant-added slides work; grouped next/prev in lightbox.
        var $pdpGalleryRoot = $('#product-gallery-root');
        if ($pdpGalleryRoot.length) {
          $pdpGalleryRoot.fancybox({
            selector: '[data-fancybox="product-detail-gallery"]',
            loop: true,
            protect: true,
            infobar: true,
            buttons: ['slideShow', 'zoom', 'fullScreen', 'close'],
            transitionEffect: 'slide',
            transitionDuration: 300
          });
        }
      });
    }
  }

  /**
   * Handle window resize for responsive adjustments
   */
  window.addEventListener('resize', debounce(function() {
    // Add any responsive adjustments here if needed
  }, 250));

  /**
   * Custom Header Mobile Menu logic (Slide from left)
   */
  function initCustomHeaderMenu() {
    const toggler = document.querySelector('.navbar-toggler');
    const collapse = document.querySelector('#navbarCollapse');
    const backdrop = document.querySelector('.mobile-menu-backdrop');
    const closeBtn = document.querySelector('.close-mobile-menu');

    function toggleMenu() {
        if (!collapse || !backdrop) return;
        
        if (collapse.classList.contains('show')) {
            collapse.classList.remove('show');
            backdrop.classList.remove('show');
            document.body.style.overflow = '';
        } else {
            collapse.classList.add('show');
            backdrop.classList.add('show');
            document.body.style.overflow = 'hidden';
        }
    }

    if(toggler) {
        toggler.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            toggleMenu();
        });
    }

    if(backdrop) {
        backdrop.addEventListener('click', toggleMenu);
    }

    if(closeBtn) {
        closeBtn.addEventListener('click', function(e) {
            e.preventDefault();
            toggleMenu();
        });
    }
    
    // Mobile dropdown animations - handle clicks on dropdown toggles
    const dropdownToggles = document.querySelectorAll('.mobile-menu-slide .dropdown-toggle');
    
    dropdownToggles.forEach(toggle => {
        toggle.addEventListener('click', function(e) {
            // Only handle on mobile
            if (window.innerWidth >= 992) return;
            
            e.preventDefault();
            e.stopPropagation();
            
            const parent = this.closest('.dropdown');
            if (!parent) return;
            
            // For mega menu items, target mobile-simple-dropdown; otherwise target regular dropdown-menu (but not mega-menu-dropdown)
            let dropdownMenu;
            if (parent.classList.contains('mega-menu-item')) {
                dropdownMenu = parent.querySelector('.mobile-simple-dropdown');
            } else {
                dropdownMenu = parent.querySelector('.dropdown-menu:not(.mega-menu-dropdown)');
            }
            
            const arrow = this.querySelector('.fa-angle-down');
            
            if (!dropdownMenu) return;
            
            // Toggle dropdown
            const isOpen = dropdownMenu.classList.contains('show');
            
            // Close all dropdowns first
            document.querySelectorAll('.mobile-menu-slide .dropdown-menu.show, .mobile-menu-slide .mobile-simple-dropdown.show').forEach(menu => {
                menu.classList.remove('show');
            });
            document.querySelectorAll('.mobile-menu-slide .fa-angle-down').forEach(arr => {
                arr.style.transform = 'rotate(0deg)';
            });
            
            // If it wasn't open, open it
            if (!isOpen) {
                dropdownMenu.classList.add('show');
                if (arrow) arrow.style.transform = 'rotate(180deg)';
            }
        });
    });
  }

})();





/**
 * Site-wide Custom JavaScript
 */
(function ($) {
    "use strict";

    /**
     * Home hero carousel: deferred <source> + play. Bootstrap 4 emits slid.bs.carousel on jQuery only,
     * so this must run after jQuery/Bootstrap (not inline in the view before those scripts).
     */
    function guessVideoMimeFromSrc(src) {
        if (!src) return "video/mp4";
        var path = String(src).split("?")[0].toLowerCase();
        if (path.endsWith(".webm")) return "video/webm";
        if (path.endsWith(".ogg") || path.endsWith(".ogv")) return "video/ogg";
        return "video/mp4";
    }

    function initHeroCarouselVideo($) {
        var $carousel = $("#header-carousel");
        if (!$carousel.length) return;

        var carousel = $carousel[0];
        var HERO_VIDEO_DELAY_MS = 120;
        var videosReady = false;
        var heroInViewport = true;

        function prepareHeroMuted(videoEl) {
            videoEl.muted = true;
            videoEl.defaultMuted = true;
            videoEl.playsInline = true;
            videoEl.setAttribute("muted", "");
            videoEl.setAttribute("playsinline", "");
        }

        function playHeroSafe(videoEl) {
            if (!videoEl || !heroInViewport || document.hidden) return;
            prepareHeroMuted(videoEl);
            var p = videoEl.play();
            if (p && typeof p.catch === "function") p.catch(function () {});
        }

        function loadHeroVideo(videoEl) {
            if (!videoEl || !heroInViewport || document.hidden) return;
            prepareHeroMuted(videoEl);
            if (videoEl.dataset.loaded === "1") {
                playHeroSafe(videoEl);
                return;
            }
            if (videoEl.querySelector("source")) {
                videoEl.preload = "auto";
                videoEl.dataset.loaded = "1";
                videoEl.addEventListener("canplay", function () {
                    if (videoEl.paused) playHeroSafe(videoEl);
                }, { once: true });
                videoEl.load();
                playHeroSafe(videoEl);
                return;
            }
            var src = videoEl.getAttribute("data-video-src");
            if (!src) return;
            var source = document.createElement("source");
            source.src = src;
            source.type = guessVideoMimeFromSrc(src);
            videoEl.appendChild(source);
            videoEl.preload = "auto";
            videoEl.dataset.loaded = "1";
            videoEl.addEventListener("canplay", function () {
                if (videoEl.paused) playHeroSafe(videoEl);
            }, { once: true });
            videoEl.load();
            playHeroSafe(videoEl);
        }

        function pauseAllHeroVideos() {
            carousel.querySelectorAll(".hero-carousel-video").forEach(function (v) {
                if (!v.paused) v.pause();
            });
        }

        function pickVisibleHeroVideo(activeItem) {
            if (!activeItem) return null;
            var list = activeItem.querySelectorAll(".hero-carousel-video");
            if (!list.length) return null;
            if (list.length === 1) return list[0];
            for (var i = 0; i < list.length; i++) {
                var v = list[i];
                var st = window.getComputedStyle(v);
                if (st.display !== "none" && st.visibility !== "hidden") return v;
            }
            return list[0];
        }

        function syncActiveSlideVideo() {
            pauseAllHeroVideos();
            if (!videosReady || !heroInViewport || document.hidden) return;
            var activeItem = carousel.querySelector(".carousel-item.active");
            var active = pickVisibleHeroVideo(activeItem);
            if (active) loadHeroVideo(active);
        }

        function scheduleFirstSlideVideo() {
            if (!heroInViewport || document.hidden) return;
            var activeItem = carousel.querySelector(".carousel-item.active");
            var first = pickVisibleHeroVideo(activeItem);
            if (!first) return;
            window.setTimeout(function () {
                loadHeroVideo(first);
            }, 0);
        }

        if (typeof IntersectionObserver !== "undefined") {
            var heroObserver = new IntersectionObserver(function (entries) {
                entries.forEach(function (entry) {
                    heroInViewport = entry.isIntersecting;
                    if (heroInViewport) {
                        syncActiveSlideVideo();
                    } else {
                        pauseAllHeroVideos();
                    }
                });
            }, { threshold: 0.05 });
            heroObserver.observe(carousel);
        }

        document.addEventListener("visibilitychange", function () {
            if (document.hidden) pauseAllHeroVideos();
            else syncActiveSlideVideo();
        });

        $carousel.on("slid.bs.carousel", function () {
            syncActiveSlideVideo();
        });

        var resizeTimer = null;
        window.addEventListener("resize", function () {
            if (!videosReady) return;
            if (resizeTimer) clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(function () {
                resizeTimer = null;
                syncActiveSlideVideo();
            }, 150);
        });

        window.setTimeout(function () {
            videosReady = true;
            scheduleFirstSlideVideo();
        }, HERO_VIDEO_DELAY_MS);
    }

    /**
     * Per-slide display time (data-slide-duration-sec on each .carousel-item). Bootstrap 4 uses one global
     * interval, so we disable the built-in cycle (data-interval="false") and advance with a timer.
     */
    function initHeroCarouselSlideIntervals($) {
        var $carousel = $("#header-carousel");
        if (!$carousel.length) return;

        var carousel = $carousel[0];
        var $items = $carousel.find(".carousel-item");
        if (!$items.length) return;

        var cycleTimer = null;
        var paused = false;

        function clearCycle() {
            if (cycleTimer !== null) {
                clearTimeout(cycleTimer);
                cycleTimer = null;
            }
        }

        function scheduleNext() {
            clearCycle();
            if (paused) return;

            var count = $items.length;
            if (count === 0) return;

            var activeEl = carousel.querySelector(".carousel-item.active");
            if (!activeEl) return;

            var sec = parseInt(activeEl.getAttribute("data-slide-duration-sec"), 10);
            if (isNaN(sec) || sec < 1) sec = 5;
            sec = Math.min(600, sec);

            cycleTimer = window.setTimeout(function () {
                cycleTimer = null;
                if (count > 1) {
                    $carousel.carousel("next");
                } else {
                    scheduleNext();
                }
            }, sec * 1000);
        }

        $carousel.on("slid.bs.carousel", function () {
            scheduleNext();
        });

        $carousel.on("mouseenter", function () {
            paused = true;
            clearCycle();
        });
        $carousel.on("mouseleave", function () {
            paused = false;
            scheduleNext();
        });

        scheduleNext();
    }

    $(document).ready(function () {
        initHeroCarouselVideo($);
        initHeroCarouselSlideIntervals($);

        // Category Menu Hover
        const categoryMenu = $('.category-menu-wrapper');
        const navbarVertical = $('#navbar-vertical');

        if (categoryMenu.length && navbarVertical.length) {
            categoryMenu.on('mouseenter', function () {
                if ($(window).width() >= 992) {
                    navbarVertical.collapse('show');
                }
            });
            categoryMenu.on('mouseleave', function () {
                if ($(window).width() >= 992) {
                    navbarVertical.collapse('hide');
                }
            });
        }

        // Navbar Dropdown Hover
        const navbarDropdowns = $('.navbar-nav .nav-item.dropdown');
        if (navbarDropdowns.length) {
            navbarDropdowns.on('mouseenter', function () {
                if ($(window).width() >= 992) {
                    $(this).addClass('show');
                    $(this).find('.dropdown-menu').addClass('show');
                    $('.dropdown-toggle', this).attr('aria-expanded', 'true');
                }
            });
            navbarDropdowns.on('mouseleave', function () {
                if ($(window).width() >= 992) {
                    $(this).removeClass('show');
                    $(this).find('.dropdown-menu').removeClass('show');
                    $('.dropdown-toggle', this).attr('aria-expanded', 'false');
                }
            });
        }
        // Logout Handler
        const logoutBtn = document.getElementById('headerLogoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', function () {
                console.log('Header logout clicked');
                // Get CSRF token from the login form input if available, or use EJS if possible
                const csrfInput = document.querySelector('input[name="_csrf"]');
                // If the user provided script relied on EJS interpolation ('<%= ... %>'), it won't work in a .js file directly.
                // We need a fallback or a way to get the token.
                // The provided script had: const csrfToken = csrfInput ? csrfInput.value : '<%= typeof csrfToken !== "undefined" ? csrfToken : "" %>';
                // Since this is a .js file, we can't use EJS. We should rely on a meta tag or input on the page.
                // Assuming there might be a meta tag or we can only use the input. 
                // Best practice is to have a meta tag for csrf.
                // For now, I'll rely on the input if it exists, or check a global variable if one was set.
                // I will modify the logic to be safe for a JS file.

                let csrfToken = '';
                if (csrfInput) {
                    csrfToken = csrfInput.value;
                } else {
                    // Try to find it in meta tag
                    const metaCsrf = document.querySelector('meta[name="csrf-token"]');
                    if (metaCsrf) {
                        csrfToken = metaCsrf.getAttribute('content');
                    }
                }

                fetch('/api/customer/logout', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'CSRF-Token': csrfToken
                    }
                })
                    .then(response => {
                        console.log('Logout response:', response);
                        return response.json();
                    })
                    .then(data => {
                        console.log('Logout data:', data);
                        if (data.success) {
                            window.location.href = '/';
                        } else {
                            console.error('Logout failed:', data.error);
                        }
                    })
                    .catch(error => console.error('Logout error:', error));
            });
        }


        // --- Add to Cart / Add to Wishlist (work on home, shop, and any page with these buttons) ---
        function getCsrfToken() {
            var csrfInput = document.querySelector('input[name="_csrf"]');
            if (csrfInput) return csrfInput.value;
            var metaCsrf = document.querySelector('meta[name="csrf-token"]');
            if (metaCsrf) return metaCsrf.getAttribute('content') || '';
            return '';
        }

        function imageUrlKey(url) {
            try {
                var abs = new URL(url, window.location.href);
                var p = abs.pathname;
                var seg = p.split('/').filter(Boolean).pop() || '';
                return { path: (abs.pathname + abs.search).toLowerCase(), file: seg.toLowerCase() };
            } catch (err) {
                var s = (url || '').split('?')[0];
                var seg2 = s.split('/').filter(Boolean).pop() || '';
                return { path: s.toLowerCase(), file: seg2.toLowerCase() };
            }
        }

        function imageUrlsLikelySame(a, b) {
            if (!a || !b) return false;
            var A = imageUrlKey(a);
            var B = imageUrlKey(b);
            if (A.path && A.path === B.path) return true;
            if (A.file && B.file && A.file === B.file && A.file.length > 3) return true;
            return false;
        }

        function readPresetFromSwatchEl($sw) {
            var presetValue =
                $sw.attr('data-option-value') || $sw.attr('title') || $sw.attr('aria-label') || '';
            if (presetValue) presetValue = String(presetValue).trim();
            var vid = $sw.attr('data-attribute-value-id');
            var vs = vid != null && String(vid).trim() !== '' ? String(vid).trim() : '';
            // 0 was used as placeholder and breaks modal matching (every swatch looked like id 0)
            var presetValueId = vs && vs !== '0' ? vs : null;
            return { presetValue: presetValue || null, presetValueId: presetValueId };
        }

        function getPresetFromListingCard($card) {
            if (!$card || !$card.length) {
                return { presetValue: null, presetValueId: null };
            }
            
            // Prioritize explicitly selected swatch first
            var $sel = $card.find('.product-color-swatch.selected').first();
            if ($sel.length) {
                var fromSel = readPresetFromSwatchEl($sel);
                if (fromSel.presetValue || fromSel.presetValueId) return fromSel;
            }

            // Fallback to visible image matching
            var $img = $card.find('.product-img .product-card-img').first();
            var visibleSrc = $img.length ? ($img.attr('src') || '') : '';
            if (visibleSrc) {
                var matched = null;
                $card.find('.product-color-swatch').each(function () {
                    var $sw = $(this);
                    var swUrl = $sw.attr('data-image-url') || '';
                    var $inner = $sw.find('.product-color-swatch-img');
                    if (!swUrl && $inner.length) swUrl = $inner.attr('src') || '';
                    if (!swUrl) return;
                    if (imageUrlsLikelySame(visibleSrc, swUrl)) {
                        matched = readPresetFromSwatchEl($sw);
                        return false;
                    }
                });
                if (matched && (matched.presetValue || matched.presetValueId)) return matched;
            }

            return { presetValue: null, presetValueId: null };
        }

        $(document).on('click', '.add-to-cart-btn', function (e) {
            if (e.isDefaultPrevented()) return;
            e.preventDefault();
            var $btn = $(this);
            var productId = $btn.attr('data-product-id');
            var hasVariants = $btn.attr('data-has-variants') === 'true';
            var slug = $btn.attr('data-slug');

            if (!productId) return;

            if (hasVariants && typeof window.openVariantModal === 'function') {
                var $card = $btn.closest('.product-item, .product-item-home');
                var presetOpts = null;
                if ($card.length) {
                    var pr = getPresetFromListingCard($card);
                    if (pr.presetValue || pr.presetValueId) {
                        presetOpts = { presetValue: pr.presetValue, presetValueId: pr.presetValueId };
                    }
                }
                window.openVariantModal(parseInt(productId, 10), presetOpts || undefined);
                return;
            }

            if (hasVariants && slug) {
                window.location.href = '/shop/product/' + slug;
                return;
            }

            $btn.prop('disabled', true).addClass('disabled');

            fetch('/api/cart/add', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'CSRF-Token': getCsrfToken()
                },
                body: JSON.stringify({ product_id: parseInt(productId, 10), quantity: 1 })
            })
                .then(function (response) {
                    if (!response.ok) {
                        return response.json().then(function (data) {
                            throw new Error(data.error || 'Failed to add product to cart');
                        });
                    }
                    return response.json();
                })
                .then(function (data) {
                    if (data.success) {
                        if (typeof window.updateCartBadge === 'function' && data.cartCount !== undefined) {
                            window.updateCartBadge(data.cartCount);
                        }
                        if (typeof showConfirmationModal === 'function') {
                            showConfirmationModal('Product added to cart!', function () {
                                window.location.href = '/cart';
                            }, {
                                title: 'Success',
                                confirmText: 'View Cart',
                                showCancel: true,
                                cancelText: 'Continue Shopping',
                                confirmClass: 'btn-primary'
                            });
                        } else {
                            alert('Product added to cart!');
                        }
                    } else {
                        if (typeof showAlert === 'function') {
                            showAlert('Error: ' + (data.error || data.message || 'Failed to add product to cart'), 'Error');
                        } else {
                            alert('Error: ' + (data.error || data.message || 'Failed to add product to cart'));
                        }
                    }
                })
                .catch(function (err) {
                    console.error('Add to cart error:', err);
                    if (typeof showAlert === 'function') {
                        showAlert('Error: ' + err.message, 'Error');
                    } else {
                        alert('Error: ' + err.message);
                    }
                })
                .finally(function () {
                    $btn.prop('disabled', false).removeClass('disabled');
                });
        });

        $(document).on('click', '.add-to-wishlist-btn', function (e) {
            e.preventDefault();
            var $btn = $(this);
            var productId = $btn.attr('data-product-id');
            if (!productId) return;

            $btn.prop('disabled', true).addClass('disabled');

            fetch('/api/customer/wishlist/add', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'CSRF-Token': getCsrfToken()
                },
                body: JSON.stringify({ product_id: parseInt(productId, 10) })
            })
                .then(function (response) {
                    if (!response.ok) {
                        return response.json().then(function (data) {
                            throw new Error(data.error || 'Failed to add product to wishlist');
                        });
                    }
                    return response.json();
                })
                .then(function (data) {
                    if (data.success) {
                        if (typeof showConfirmationModal === 'function') {
                            showConfirmationModal('Product added to wishlist!', function () {
                                window.location.href = '/wishlist';
                            }, {
                                title: 'Success',
                                confirmText: 'Go to Wishlist',
                                showCancel: true,
                                cancelText: 'Continue Shopping',
                                confirmClass: 'btn-success'
                            });
                        } else {
                            alert('Product added to wishlist!');
                        }
                    } else {
                        if (typeof showAlert === 'function') {
                            showAlert('Error: ' + (data.error || data.message || 'Failed to add product to wishlist'), 'Error');
                        } else {
                            alert('Error: ' + (data.error || data.message || 'Failed to add product to wishlist'));
                        }
                    }
                })
                .catch(function (err) {
                    console.error('Add to wishlist error:', err);
                    if (typeof showAlert === 'function') {
                        showAlert('Error: ' + err.message, 'Error');
                    } else {
                        alert('Error: ' + err.message);
                    }
                })
                .finally(function () {
                    $btn.prop('disabled', false).removeClass('disabled');
                });
        });

        // Shop by Category: switch tab and show corresponding product list
        $(".shop-by-category-section .category-tab").on("click", function (e) {
            e.preventDefault();
            var index = $(this).data("category-index");
            $(".shop-by-category-section .category-tab").removeClass("active");
            $(this).addClass("active");
            $(".shop-by-category-section .category-carousel-wrap").addClass("d-none");
            $(".shop-by-category-section .category-carousel-wrap[data-category-index=\"" + index + "\"]").removeClass("d-none");
        });

        // Home: Shop The Look – arrow / thumbnail selection updates big image + link
        document.querySelectorAll('.home-shop-look-row[data-shop-look]').forEach(function (row) {
            var tiles = Array.prototype.slice.call(row.querySelectorAll('[data-shop-look-tile]'));
            var imageLink = row.querySelector('[data-shop-look-image]');
            var imageEl = imageLink ? imageLink.querySelector('img') : null;
            var counterEl = row.querySelector('.home-shop-look-current');
            var totalEl = row.querySelector('.home-shop-look-total');
            var prevBtn = row.querySelector('.home-shop-look-prev');
            var nextBtn = row.querySelector('.home-shop-look-next');

            if (!tiles.length || !imageLink || !imageEl) return;

            var total = tiles.length;
            var current = 0;
            var swapTimer = null;

            function pad(n) { return n < 10 ? '0' + n : String(n); }

            if (totalEl) totalEl.textContent = pad(total);

            function selectIndex(index) {
                if (index < 0) index = total - 1;
                if (index >= total) index = 0;
                if (index === current) return;
                current = index;

                tiles.forEach(function (t, i) {
                    if (i === current) t.classList.add('is-active');
                    else t.classList.remove('is-active');
                });

                var tile = tiles[current];
                var newImage = tile.getAttribute('data-image');
                var newHref = tile.getAttribute('data-href');
                var newAlt = tile.getAttribute('data-alt') || '';

                if (counterEl) counterEl.textContent = pad(current + 1);
                if (newHref) imageLink.setAttribute('href', newHref);
                if (newAlt) imageLink.setAttribute('aria-label', newAlt);

                if (newImage && imageEl.getAttribute('src') !== newImage) {
                    imageLink.classList.add('is-swapping');
                    if (swapTimer) clearTimeout(swapTimer);
                    swapTimer = setTimeout(function () {
                        imageEl.setAttribute('src', newImage);
                        if (newAlt) imageEl.setAttribute('alt', newAlt);
                        imageLink.classList.remove('is-swapping');
                    }, 200);
                }
            }

            tiles.forEach(function (tile, i) {
                tile.addEventListener('click', function (e) {
                    e.preventDefault();
                    selectIndex(i);
                });
            });

            if (prevBtn) {
                prevBtn.addEventListener('click', function (e) {
                    e.preventDefault();
                    selectIndex(current - 1);
                });
            }
            if (nextBtn) {
                nextBtn.addEventListener('click', function (e) {
                    e.preventDefault();
                    selectIndex(current + 1);
                });
            }
        });

        // Home: Couture rail — 4 visible (2 mobile); one item; continuous; swipeable
        document.querySelectorAll('[data-couture-rail]').forEach(function (viewport) {
            var track = viewport.querySelector('.home-couture-rail-track');
            var prevBtn = viewport.querySelector('[data-couture-prev]');
            var nextBtn = viewport.querySelector('[data-couture-next]');
            if (!track) return;

            var originals = Array.prototype.slice.call(track.querySelectorAll('[data-couture-slide]'));
            if (originals.length < 2) return;

            var total = originals.length;
            // Only clone the minimal edge buffer needed for seamless wrap (instead of 4x full track)
            var bufferCount = Math.min(total, 4);
            var animating = false;
            var index = bufferCount;
            var doneTimer = null;
            var drag = null;
            var suppressClick = false;
            var cachedStep = 0;

            function makeClone(slide) {
                var clone = slide.cloneNode(true);
                clone.removeAttribute('data-couture-slide');
                clone.setAttribute('aria-hidden', 'true');
                clone.tabIndex = -1;
                return clone;
            }

            track.innerHTML = '';
            // Prepend last `bufferCount` clones
            for (var p = total - bufferCount; p < total; p++) {
                track.appendChild(makeClone(originals[p]));
            }
            // Append real slides
            originals.forEach(function (slide) { track.appendChild(slide); });
            // Append first `bufferCount + 1` clones (covers 4 visible + 1 step ahead)
            var tailCount = Math.min(total, bufferCount + 1);
            for (var t = 0; t < tailCount; t++) {
                track.appendChild(makeClone(originals[t]));
            }

            function measureSlideStep() {
                var first = track.querySelector('.home-couture-rail-slide');
                if (!first) return viewport.clientWidth / 4;
                var w = first.getBoundingClientRect().width;
                var gap = parseFloat(getComputedStyle(track).gap) || 0;
                return w + gap;
            }

            function slideStep() {
                if (!cachedStep) cachedStep = measureSlideStep();
                return cachedStep;
            }

            function setOffset(i, animate, extraPx, forceReflow) {
                var w = slideStep();
                var x = (-i * w) + (extraPx || 0);
                track.style.transition = animate
                    ? 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)'
                    : 'none';
                track.style.transform = 'translate3d(' + x + 'px, 0, 0)';
                if (forceReflow) {
                    void track.offsetWidth;
                }
            }

            index = bufferCount;
            setOffset(index, false, 0, false);

            function normalize() {
                if (index >= bufferCount + total) {
                    index -= total;
                    setOffset(index, false, 0, true);
                } else if (index < bufferCount) {
                    index += total;
                    setOffset(index, false, 0, true);
                }
            }

            function step(dir) {
                if (animating) return;
                animating = true;
                track.style.willChange = 'transform';
                index += dir;
                setOffset(index, true, 0, false);

                function finish() {
                    if (!animating) return;
                    animating = false;
                    if (doneTimer) {
                        clearTimeout(doneTimer);
                        doneTimer = null;
                    }
                    track.removeEventListener('transitionend', onEnd);
                    normalize();
                    track.style.willChange = 'auto';
                }

                function onEnd(e) {
                    if (e.target !== track) return;
                    finish();
                }

                track.addEventListener('transitionend', onEnd);
                doneTimer = setTimeout(finish, 520);
            }

            if (prevBtn) {
                prevBtn.addEventListener('click', function (e) {
                    e.preventDefault();
                    step(-1);
                });
            }
            if (nextBtn) {
                nextBtn.addEventListener('click', function (e) {
                    e.preventDefault();
                    step(1);
                });
            }

            // Touch / pointer swipe — one item per gesture
            function pointerPos(e) {
                if (e.touches && e.touches.length) {
                    return { x: e.touches[0].clientX, y: e.touches[0].clientY };
                }
                if (e.changedTouches && e.changedTouches.length) {
                    return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
                }
                return { x: e.clientX, y: e.clientY };
            }

            function onPointerDown(e) {
                if (animating) return;
                if (e.button != null && e.button !== 0) return;
                var p = pointerPos(e);
                drag = {
                    startX: p.x,
                    startY: p.y,
                    lastX: p.x,
                    axis: null,
                    active: true
                };
            }

            function onPointerMove(e) {
                if (!drag || !drag.active) return;
                var p = pointerPos(e);
                var dx = p.x - drag.startX;
                var dy = p.y - drag.startY;

                if (!drag.axis) {
                    if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
                    drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
                    if (drag.axis === 'y') {
                        drag.active = false;
                        drag = null;
                        return;
                    }
                }

                if (drag.axis !== 'x') return;
                e.preventDefault();
                drag.lastX = p.x;
                setOffset(index, false, dx);
            }

            function onPointerUp(e) {
                if (!drag) return;
                var wasActive = drag.active && drag.axis === 'x';
                var dx = wasActive ? (pointerPos(e).x - drag.startX) : 0;
                drag = null;
                if (!wasActive) return;

                var threshold = Math.max(40, slideStep() * 0.18);
                if (Math.abs(dx) >= threshold) {
                    suppressClick = true;
                    step(dx < 0 ? 1 : -1);
                } else {
                    setOffset(index, true);
                }
            }

            viewport.addEventListener('touchstart', onPointerDown, { passive: true });
            viewport.addEventListener('touchmove', onPointerMove, { passive: false });
            viewport.addEventListener('touchend', onPointerUp, { passive: true });
            viewport.addEventListener('touchcancel', onPointerUp, { passive: true });

            // Desktop drag as well (optional nicety)
            viewport.addEventListener('pointerdown', function (e) {
                if (e.pointerType === 'touch') return;
                onPointerDown(e);
            });
            window.addEventListener('pointermove', function (e) {
                if (e.pointerType === 'touch') return;
                onPointerMove(e);
            });
            window.addEventListener('pointerup', function (e) {
                if (e.pointerType === 'touch') return;
                onPointerUp(e);
            });

            track.addEventListener('click', function (e) {
                if (!suppressClick) return;
                e.preventDefault();
                e.stopPropagation();
                suppressClick = false;
            }, true);

            var resizeTimer = null;
            window.addEventListener('resize', function () {
                clearTimeout(resizeTimer);
                resizeTimer = setTimeout(function () {
                    cachedStep = measureSlideStep();
                    setOffset(index, false, 0, false);
                }, 120);
            });
        });

    });

    // Utility functions for updating header badges
    window.updateCartBadge = function (count) {
        const badges = document.querySelectorAll('.cart-badge');
        badges.forEach(badge => {
            badge.textContent = count;
            if (count > 0) {
                badge.classList.remove('d-none');
            } else {
                badge.classList.add('d-none');
            }
        });
    };

    window.updateWishlistBadge = function (count) {
        const badges = document.querySelectorAll('.wishlist-badge');
        badges.forEach(badge => {
            badge.textContent = count;
            if (count > 0) {
                badge.classList.remove('d-none');
            } else {
                badge.classList.add('d-none');
            }
        });
    };

    /**
     * Price Slider Logic (Bootstrap Slider)
     */
    function formatMoneyAmount(value) {
        var num = parseFloat(value);
        if (!isFinite(num)) return '0';
        var s = num.toFixed(2);
        if (s.slice(-3) === '.00') return s.slice(0, -3);
        return s;
    }

    $(document).ready(function() {
        if (typeof $.fn.slider !== 'function') {
            return;
        }
        // Initialize Desktop Slider
        if ($('#price-slider-desktop').length) {
            const sliderDesktop = $('#price-slider-desktop').slider({
                tooltip: 'hide', // Hide default tooltip, we use custom display
                selection: 'before' // or 'after' or 'none', but usually 'before' for single, 'none' for range? bootstrap-slider auto handles range styling
            });

            // Update display on slide
            sliderDesktop.on('slide', function(slideEvt) {
                $('#price-min-display-desktop').text('$' + formatMoneyAmount(slideEvt.value[0]));
                $('#price-max-display-desktop').text('$' + formatMoneyAmount(slideEvt.value[1]));
            });

            // Submit on slideStop
            sliderDesktop.on('slideStop', function(slideEvt) {
                $('#min_price_desktop').val(slideEvt.value[0]);
                $('#max_price_desktop').val(slideEvt.value[1]);
                // Submit the form
                $('#price-slider-desktop').closest('form').submit();
            });
        }

        // Initialize Mobile Slider
        if ($('#price-slider-mobile').length) {
            const sliderMobile = $('#price-slider-mobile').slider({
                tooltip: 'hide'
            });

            sliderMobile.on('slide', function(slideEvt) {
                $('#price-min-display-mobile').text('$' + formatMoneyAmount(slideEvt.value[0]));
                $('#price-max-display-mobile').text('$' + formatMoneyAmount(slideEvt.value[1]));
            });

            sliderMobile.on('slideStop', function(slideEvt) {
                $('#min_price_mobile').val(slideEvt.value[0]);
                $('#max_price_mobile').val(slideEvt.value[1]);
                $('#price-slider-mobile').closest('form').submit();
            });
        }
        
    });

})(jQuery);
