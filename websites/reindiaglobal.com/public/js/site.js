(function () {
  'use strict';

  var desktopQuery = window.matchMedia('(min-width: 1024px)');
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function initHeader() {
    var header = document.querySelector('[data-site-header]');
    if (header) {
      var update = function () {
        header.classList.toggle('is-scrolled', window.scrollY > 8);
      };
      update();
      window.addEventListener('scroll', update, { passive: true });
    }

    var toggle = document.querySelector('[data-nav-toggle]');
    var nav = document.querySelector('[data-site-nav]');
    if (!toggle || !nav) {
      return;
    }
    var icon = toggle.querySelector('[data-nav-icon]');

    function setOpen(open) {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      document.body.classList.toggle('nav-open', open);
      if (icon) {
        icon.textContent = open ? 'close' : 'menu';
      }
    }

    toggle.addEventListener('click', function () {
      setOpen(!nav.classList.contains('is-open'));
    });
    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) {
        setOpen(false);
      }
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) {
        setOpen(false);
        toggle.focus();
      }
    });
    desktopQuery.addEventListener('change', function (event) {
      if (event.matches) {
        setOpen(false);
      }
    });
  }

  function setFieldError(form, name, message) {
    var field = form.querySelector('[name="' + name + '"]');
    var holder = form.querySelector('[data-error-for="' + name + '"]');
    if (holder) {
      holder.textContent = message || '';
    }
    if (!field) {
      return;
    }
    var wrapper = field.closest('.form-field');
    if (wrapper) {
      wrapper.classList.toggle('is-invalid', Boolean(message));
    }
    if (message && holder) {
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', holder.id);
    } else {
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
    }
  }

  function initForm(form) {
    var status = form.querySelector('[data-form-status]');
    var submit = form.querySelector('[type="submit"]');
    var names = Array.prototype.map.call(form.querySelectorAll('[data-error-for]'), function (holder) {
      return holder.getAttribute('data-error-for');
    });

    function showStatus(kind, message) {
      status.hidden = false;
      status.className = 'form-status is-' + kind;
      status.textContent = message;
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      names.forEach(function (name) {
        setFieldError(form, name, '');
      });
      submit.disabled = true;
      submit.setAttribute('aria-busy', 'true');
      submit.textContent = 'Sending…';

      fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(form)).toString(),
        credentials: 'same-origin'
      })
        .then(function (response) {
          return response.json().then(function (data) {
            return { ok: response.ok, data: data };
          });
        })
        .then(function (result) {
          if (result.ok && result.data.success) {
            form.reset();
            showStatus('success', result.data.message);
            status.scrollIntoView({ block: 'center', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
            return;
          }
          var fields = result.data.fields || {};
          Object.keys(fields).forEach(function (name) {
            setFieldError(form, name, fields[name]);
          });
          showStatus('error', result.data.message || 'Your request could not be sent. Please try again.');
          var firstInvalid = form.querySelector('[aria-invalid="true"]');
          if (firstInvalid) {
            firstInvalid.focus();
          }
        })
        .catch(function () {
          showStatus('error', 'Your request could not be sent. Check your connection and try again.');
        })
        .finally(function () {
          submit.disabled = false;
          submit.removeAttribute('aria-busy');
          submit.textContent = submit.getAttribute('data-submit-label') || 'Submit';
        });
    });
  }

  function initForms() {
    if (!window.fetch) {
      return;
    }
    document.querySelectorAll('[data-contact-form]').forEach(initForm);
  }

  function initHeroSlider() {
    var root = document.querySelector('[data-hero-slider]');
    if (!root) {
      return;
    }
    var slides = Array.prototype.slice.call(root.querySelectorAll('[data-slide]'));
    var dots = Array.prototype.slice.call(root.querySelectorAll('[data-slide-dot]'));
    var index = 0;
    var timer = null;

    function show(target) {
      index = (target + slides.length) % slides.length;
      slides.forEach(function (slide, position) {
        var active = position === index;
        slide.classList.toggle('is-active', active);
        slide.inert = !active;
        slide.setAttribute('aria-hidden', String(!active));
      });
      dots.forEach(function (dot, position) {
        dot.classList.toggle('is-active', position === index);
        if (position === index) {
          dot.setAttribute('aria-current', 'true');
        } else {
          dot.removeAttribute('aria-current');
        }
      });
    }

    function schedule() {
      window.clearInterval(timer);
      timer = null;
      if (slides.length > 1 && !reducedMotion.matches && !document.hidden) {
        timer = window.setInterval(function () {
          show(index + 1);
        }, 7000);
      }
    }

    dots.forEach(function (dot, position) {
      dot.addEventListener('click', function () {
        show(position);
        schedule();
      });
    });
    root.addEventListener('focusin', function () {
      window.clearInterval(timer);
    });
    document.addEventListener('visibilitychange', schedule);
    reducedMotion.addEventListener('change', schedule);
    show(0);
    schedule();
  }

  function initLightbox() {
    var dialog = document.querySelector('[data-lightbox]');
    var items = Array.prototype.slice.call(document.querySelectorAll('[data-gallery-item]'));
    if (!dialog || !items.length || typeof dialog.showModal !== 'function') {
      return;
    }
    var image = dialog.querySelector('[data-lightbox-image]');
    var caption = dialog.querySelector('[data-lightbox-caption]');
    var prev = dialog.querySelector('[data-lightbox-prev]');
    var next = dialog.querySelector('[data-lightbox-next]');
    var index = 0;

    function show(position) {
      index = (position + items.length) % items.length;
      var item = items[index];
      var thumb = item.querySelector('img');
      image.src = item.getAttribute('href');
      image.alt = thumb ? thumb.alt : '';
      caption.textContent = item.getAttribute('data-caption') || '';
    }

    prev.hidden = items.length < 2;
    next.hidden = items.length < 2;

    items.forEach(function (item, position) {
      item.addEventListener('click', function (event) {
        event.preventDefault();
        show(position);
        dialog.showModal();
      });
    });
    dialog.querySelector('[data-lightbox-close]').addEventListener('click', function () {
      dialog.close();
    });
    prev.addEventListener('click', function () {
      show(index - 1);
    });
    next.addEventListener('click', function () {
      show(index + 1);
    });
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) {
        dialog.close();
      }
    });
    dialog.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowLeft') {
        show(index - 1);
      } else if (event.key === 'ArrowRight') {
        show(index + 1);
      }
    });
  }

  function initProductGallery() {
    var root = document.querySelector('[data-product-gallery]');
    if (!root) {
      return;
    }
    var slides = Array.prototype.slice.call(root.querySelectorAll('[data-gallery-slide]'));
    var thumbs = Array.prototype.slice.call(root.querySelectorAll('[data-gallery-thumb]'));
    thumbs.forEach(function (thumb, index) {
      thumb.addEventListener('click', function () {
        slides.forEach(function (slide, position) {
          slide.hidden = position !== index;
        });
        thumbs.forEach(function (other, position) {
          other.setAttribute('aria-pressed', String(position === index));
        });
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initHeader();
    initForms();
    initHeroSlider();
    initLightbox();
    initProductGallery();
  });
})();
