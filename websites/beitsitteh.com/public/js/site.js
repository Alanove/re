(() => {
  document.documentElement.classList.remove('no-js');

  // Sticky header state
  const header = document.querySelector('[data-header]');
  if (header) {
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 28);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // Mobile navigation drawer
  const toggle = document.querySelector('[data-nav-toggle]');
  const menu = document.querySelector('[data-nav-menu]');
  const setMenu = (open) => {
    if (!toggle || !menu) return;
    toggle.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('is-open', open);
    document.body.classList.toggle('nav-open', open);
  };
  if (toggle && menu) {
    toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
    menu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setMenu(false));
    });
    menu.addEventListener('click', (event) => {
      if (event.target === menu) setMenu(false);
    });
  }
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setMenu(false);
  });

  // Atmospheric Hero slideshow with interactive dots
  const slides = [...document.querySelectorAll('[data-slides] .hero__slide')];
  const dots = [...document.querySelectorAll('[data-slide-dot]')];
  if (slides.length > 1) {
    let index = 0;
    let timer = null;
    const goTo = (next) => {
      slides[index].classList.remove('is-active');
      if (dots[index]) {
        dots[index].classList.remove('is-active');
        dots[index].setAttribute('aria-selected', 'false');
      }
      index = (next + slides.length) % slides.length;
      slides[index].classList.add('is-active');
      if (dots[index]) {
        dots[index].classList.add('is-active');
        dots[index].setAttribute('aria-selected', 'true');
      }
    };
    const startAuto = () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (timer) window.clearInterval(timer);
      timer = window.setInterval(() => goTo(index + 1), 6500);
    };
    dots.forEach((dot, i) => {
      dot.addEventListener('click', () => {
        goTo(i);
        startAuto();
      });
    });
    startAuto();
  }

  // Home page "Menu Book" 4-moment tabs
  document.querySelectorAll('[data-menu-tabs]').forEach((root) => {
    const tabs = [...root.querySelectorAll('[data-moment-tab]')];
    const panels = [...root.querySelectorAll('[data-moment-panel]')];
    const activate = (id) => {
      tabs.forEach((tab) => {
        const active = tab.getAttribute('data-moment-tab') === id;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', String(active));
      });
      panels.forEach((panel) => {
        const active = panel.getAttribute('data-moment-panel') === id;
        panel.classList.toggle('is-active', active);
        panel.hidden = !active;
      });
    };
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => activate(tab.getAttribute('data-moment-tab')));
    });
  });

  // Full Menu page: bilingual instant search + dining-moment filter + active rail highlight
  const menuPage = document.querySelector('[data-menu-page]');
  if (menuPage) {
    const searchInput = menuPage.querySelector('[data-menu-search]');
    const clearBtn = menuPage.querySelector('[data-menu-clear]');
    const resetBtn = menuPage.querySelector('[data-menu-reset]');
    const statusEl = menuPage.querySelector('[data-menu-status]');
    const emptyEl = menuPage.querySelector('[data-menu-empty]');
    const filterButtons = [...menuPage.querySelectorAll('[data-moment-filter]')];
    const jumpChips = [...menuPage.querySelectorAll('[data-jump-chip]')];
    const groupSections = [...menuPage.querySelectorAll('[data-group-section]')];
    const categoryBlocks = [...menuPage.querySelectorAll('[data-category-block]')];
    const dishItems = [...menuPage.querySelectorAll('[data-dish-item]')];

    let activeGroup = 'all';

    const formatItemCount = (count) => {
      const n = Math.max(0, Math.floor(count));
      if (n === 1) return '1 صنف';
      if (n === 2) return 'صنفين';
      if (n >= 3 && n <= 10) return n + ' أصناف';
      return n + ' صنف';
    };

    const normalize = (value) =>
      String(value || '')
        .toLowerCase()
        .replace(/[\u064B-\u065F\u0670]/g, '')
        .replace(/[أإآ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .trim();

    const applyMenuFilters = () => {
      const rawQuery = searchInput ? searchInput.value.trim() : '';
      const query = normalize(rawQuery);
      if (clearBtn) clearBtn.hidden = rawQuery.length === 0;

      let visibleDishes = 0;

      dishItems.forEach((item) => {
        const block = item.closest('[data-category-block]');
        const itemGroup = block ? block.getAttribute('data-group') : '';
        const groupMatch = activeGroup === 'all' || itemGroup === activeGroup;
        const textMatch = !query || normalize(item.getAttribute('data-search')).includes(query);
        const show = groupMatch && textMatch;
        item.hidden = !show;
        if (show) visibleDishes += 1;
      });

      categoryBlocks.forEach((block) => {
        const hasVisible = [...block.querySelectorAll('[data-dish-item]')].some((item) => !item.hidden);
        block.hidden = !hasVisible;
      });

      groupSections.forEach((section) => {
        const hasVisible = [...section.querySelectorAll('[data-category-block]')].some((block) => !block.hidden);
        section.hidden = !hasVisible;
      });

      jumpChips.forEach((chip) => {
        const key = chip.getAttribute('data-jump-chip');
        const target = menuPage.querySelector('[data-category-block="' + key + '"]');
        chip.hidden = !target || target.hidden;
      });

      if (emptyEl) emptyEl.hidden = visibleDishes > 0;
      if (statusEl) {
        if (query || activeGroup !== 'all') {
          statusEl.hidden = false;
          statusEl.textContent = 'عرض ' + formatItemCount(visibleDishes);
        } else {
          statusEl.hidden = true;
        }
      }
    };

    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        activeGroup = btn.getAttribute('data-moment-filter') || 'all';
        filterButtons.forEach((b) => {
          const isCurrent = b === btn;
          b.classList.toggle('is-active', isCurrent);
          b.setAttribute('aria-selected', String(isCurrent));
        });
        applyMenuFilters();
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', applyMenuFilters);
    }
    if (clearBtn && searchInput) {
      clearBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchInput.focus();
        applyMenuFilters();
      });
    }
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (searchInput) searchInput.value = '';
        activeGroup = 'all';
        filterButtons.forEach((b) => {
          const isAll = b.getAttribute('data-moment-filter') === 'all';
          b.classList.toggle('is-active', isAll);
          b.setAttribute('aria-selected', String(isAll));
        });
        applyMenuFilters();
      });
    }

    // Highlight active category chip on scroll
    if ('IntersectionObserver' in window && categoryBlocks.length) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const key = entry.target.getAttribute('data-category-block');
            jumpChips.forEach((chip) => {
              chip.classList.toggle('is-active', chip.getAttribute('data-jump-chip') === key);
            });
          });
        },
        { rootMargin: '-28% 0px -60% 0px' }
      );
      categoryBlocks.forEach((block) => observer.observe(block));
    }
  }

  // Contact form progressive-enhancement AJAX submission
  const setFieldError = (form, name, message) => {
    const field = form.querySelector('[name="' + name + '"]');
    const holder = form.querySelector('[data-error-for="' + name + '"]');
    if (!field || !holder) return;
    const wrapper = field.closest('.form-field');
    holder.textContent = message || '';
    if (wrapper) wrapper.classList.toggle('is-invalid', Boolean(message));
    if (message) {
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', holder.id);
    } else {
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
    }
  };

  document.querySelectorAll('[data-contact-form]').forEach((form) => {
    if (!window.fetch) return;
    const status = form.querySelector('[data-form-status]');
    const submit = form.querySelector('[type="submit"]');
    const names = [...form.querySelectorAll('[data-error-for]')].map((holder) => holder.getAttribute('data-error-for'));
    const showStatus = (kind, message) => {
      status.hidden = false;
      status.className = 'form-status is-' + kind;
      status.textContent = message;
    };
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      names.forEach((name) => setFieldError(form, name, ''));
      submit.disabled = true;
      submit.setAttribute('aria-busy', 'true');
      submit.textContent = 'جارٍ الإرسال…';
      fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(form)).toString(),
        credentials: 'same-origin'
      })
        .then((response) => response.json().then((data) => ({ ok: response.ok, data })))
        .then((result) => {
          if (result.ok && result.data.success) {
            form.reset();
            showStatus('success', result.data.message);
            return;
          }
          const fields = result.data.fields || {};
          Object.keys(fields).forEach((name) => setFieldError(form, name, fields[name]));
          showStatus('error', result.data.message || 'تعذّر إرسال الرسالة. حاولوا مرة أخرى.');
          const firstInvalid = form.querySelector('[aria-invalid="true"]');
          if (firstInvalid) firstInvalid.focus();
        })
        .catch(() => {
          showStatus('error', 'تعذّر إرسال الرسالة. تحققوا من الاتصال وحاولوا مرة أخرى.');
        })
        .finally(() => {
          submit.disabled = false;
          submit.removeAttribute('aria-busy');
          submit.innerHTML = submit.getAttribute('data-submit-label') + ' <span lang="en" dir="ltr">Send</span>';
        });
    });
  });

  // Global Lightbox for House Spaces, Poster, Exterior Facade & CMS Galleries
  const dialog = document.querySelector('[data-lightbox]');
  const items = [...document.querySelectorAll('[data-gallery-item]')];
  if (dialog && items.length && typeof dialog.showModal === 'function') {
    const image = dialog.querySelector('[data-lightbox-image]');
    const caption = dialog.querySelector('[data-lightbox-caption]');
    const prev = dialog.querySelector('[data-lightbox-prev]');
    const next = dialog.querySelector('[data-lightbox-next]');
    let index = 0;
    const show = (position) => {
      index = (position + items.length) % items.length;
      const item = items[index];
      const thumb = item.querySelector('img');
      image.src = item.getAttribute('href');
      image.alt = thumb ? thumb.alt : '';
      caption.textContent = item.getAttribute('data-caption') || '';
    };
    prev.hidden = items.length < 2;
    next.hidden = items.length < 2;
    items.forEach((item, position) => {
      item.addEventListener('click', (event) => {
        event.preventDefault();
        show(position);
        dialog.showModal();
      });
    });
    dialog.querySelector('[data-lightbox-close]').addEventListener('click', () => dialog.close());
    prev.addEventListener('click', () => show(index - 1));
    next.addEventListener('click', () => show(index + 1));
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') show(index + 1);
      else if (event.key === 'ArrowRight') show(index - 1);
    });
  }
})();
