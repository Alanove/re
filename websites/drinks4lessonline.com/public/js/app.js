/**
 * Drinks4Less Storefront JavaScript
 * Handles cart drawer, add-to-cart, wishlist toggles, quick view modal,
 * account login/logout, newsletter AJAX, and Fancybox gallery.
 */
(function () {
  'use strict';

  function getCsrfToken() {
    var meta = document.querySelector('meta[name="csrf-token"]');
    if (meta && meta.getAttribute('content')) return meta.getAttribute('content');
    var input = document.querySelector('input[name="_csrf"]');
    return input ? input.value : '';
  }

  function escapeHtml(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatMoney(val) {
    var n = Number(val);
    if (!Number.isFinite(n)) n = 0;
    return n.toFixed(2) + '$';
  }

  var toastTimer = null;
  window.d4lToast = function (message, isError) {
    var el = document.getElementById('d4l-toast');
    if (!el) return;
    el.textContent = message;
    el.classList.toggle('is-error', !!isError);
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.hidden = true;
    }, 3000);
  };

  window.updateCartBadge = function (count) {
    var n = Math.max(0, parseInt(count, 10) || 0);
    document.querySelectorAll('.d4l-cart-count, .cart-badge, #cartBadge').forEach(function (badge) {
      badge.textContent = String(n);
      badge.classList.remove('d-none');
    });
  };

  window.updateWishlistBadge = function (count) {
    var n = Math.max(0, parseInt(count, 10) || 0);
    document.querySelectorAll('.d4l-wishlist-count, .wishlist-badge').forEach(function (badge) {
      badge.textContent = String(n);
      badge.classList.toggle('d-none', n <= 0);
    });
  };

  /* —— Mini-Cart Side Drawer —— */
  window.d4lRefreshMiniCart = function () {
    var body = document.getElementById('d4l-minicart-body');
    var foot = document.getElementById('d4l-minicart-foot');
    var subVal = document.getElementById('d4l-minicart-subtotal-val');
    if (!body) return;
    body.innerHTML = '<p class="d4l-minicart-loading">Loading cart...</p>';

    fetch('/api/cart', { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (!data || !data.success) throw new Error('Cart fetch failed');
        window.updateCartBadge(data.count || 0);
        var items = Array.isArray(data.items) ? data.items : [];
        if (!items.length) {
          body.innerHTML =
            '<div class="d4l-minicart-empty">' +
            '<i class="fas fa-shopping-bag"></i>' +
            '<p>No products in the cart.</p>' +
            '<a class="d4l-btn-yellow" href="/our-categories">RETURN TO SHOP</a>' +
            '</div>';
          if (foot) foot.hidden = true;
          return;
        }
        body.innerHTML = items.map(function (item) {
          return (
            '<div class="d4l-minicart-item" data-item-id="' + item.id + '">' +
            '<img src="' + escapeHtml(item.image || '/images/logo.png') + '" alt="' + escapeHtml(item.name) + '">' +
            '<div class="d4l-minicart-info">' +
            '<a class="d4l-minicart-name" href="/shop/product/' + encodeURIComponent(item.slug) + '">' + escapeHtml(item.name) + '</a>' +
            '<div class="d4l-minicart-meta">' + item.quantity + ' &times; ' + formatMoney(item.price) +
            (item.discount_percent > 0 ? ' <small style="color:#7ae582">(-' + item.discount_percent + '%)</small>' : '') +
            '</div>' +
            '</div>' +
            '<button type="button" class="d4l-minicart-remove" data-minicart-remove="' + item.id + '" aria-label="Remove item">&times;</button>' +
            '</div>'
          );
        }).join('');
        if (subVal) subVal.textContent = formatMoney(data.subtotal || 0);
        if (foot) foot.hidden = false;
      })
      .catch(function () {
        body.innerHTML = '<div class="d4l-minicart-empty"><p>Unable to load cart.</p></div>';
      });
  };

  /* —— Quick View Modal —— */
  window.d4lOpenQuickView = function (productId) {
    var overlay = document.getElementById('d4l-qv-overlay');
    var content = document.getElementById('d4l-qv-content');
    if (!overlay || !content || !productId) return;
    overlay.hidden = false;
    document.body.classList.add('d4l-drawer-open');
    content.innerHTML = '<div class="d4l-qv-loading">Loading product...</div>';

    fetch('/api/product/' + encodeURIComponent(productId), { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (!data || !data.success || !data.product) throw new Error('Product not found');
        var p = data.product;
        var tiers = Array.isArray(data.volumeTierRows) ? data.volumeTierRows : [];
        var img = (p.images && p.images[0] && (p.images[0].image_url || p.images[0].thumb_url)) || '/images/logo.png';
        var canBuy = Number(p.track_inventory) !== 1 || Number(p.stock_quantity) > 0;
        var maxQty = Number(p.track_inventory) === 1 ? Math.max(1, Number(p.stock_quantity || 1)) : 99;
        var cats = (p.categories && p.categories.length) ? p.categories : (p.category ? [p.category] : []);
        var catHtml = cats.map(function (c) {
          return '<a href="/shop/category/' + encodeURIComponent(c.slug) + '">' + escapeHtml(c.name) + '</a>';
        }).join(', ');

        var tierHtml = '';
        if (tiers.length > 0) {
          tierHtml =
            '<div class="d4l-bmpl-box">' +
            '<div class="d4l-bmpl-head"><img src="/images/d4l/crown.webp" alt=""> Buy More, Pay Less</div>' +
            '<table class="d4l-bmpl-table"><thead><tr><th>Quantity</th><th>Price</th><th>Discount</th></tr></thead><tbody>' +
            tiers.map(function (t) {
              return '<tr class="d4l-bmpl-row" data-qv-tier-qty="' + t.from + '" data-product-id="' + p.id + '">' +
                '<td>' + escapeHtml(t.rangeLabel) + '</td>' +
                '<td><strong>' + formatMoney(t.unitPrice) + '</strong></td>' +
                '<td><span class="d4l-bmpl-badge">' + t.discountPercent + '%</span></td></tr>';
            }).join('') +
            '</tbody></table></div>';
        }

        var actionHtml = canBuy
          ? '<div class="d4l-qv-actions">' +
          '<div class="d4l-qty-stepper">' +
          '<button type="button" data-qv-qty-minus>-</button>' +
          '<input type="number" id="d4l-qv-qty" value="1" min="1" max="' + maxQty + '">' +
          '<button type="button" data-qv-qty-plus>+</button>' +
          '</div>' +
          '<button type="button" class="d4l-btn-yellow" id="d4l-qv-add" data-product-id="' + p.id + '">ADD TO CART</button>' +
          '</div>'
          : '<div class="d4l-alert d4l-alert-warn">Currently out of stock.</div>';

        content.innerHTML =
          '<div class="d4l-qv-grid">' +
          '<div class="d4l-qv-media">' +
          (tiers.length ? '<img class="crown" src="/images/d4l/crown.webp" alt="">' : '') +
          '<img class="d4l-qv-img" src="' + escapeHtml(img) + '" alt="' + escapeHtml(p.name) + '">' +
          '</div>' +
          '<div class="d4l-qv-info">' +
          '<h2 id="d4l-qv-title"><a href="/shop/product/' + encodeURIComponent(p.slug) + '">' + escapeHtml(p.name) + '</a></h2>' +
          '<div class="d4l-qv-price">' + formatMoney(p.price) + '</div>' +
          (p.short_description ? '<p class="d4l-qv-desc">' + escapeHtml(p.short_description) + '</p>' : '') +
          tierHtml +
          actionHtml +
          '<div class="d4l-qv-meta">' +
          (p.sku ? '<div><strong>SKU:</strong> ' + escapeHtml(p.sku) + '</div>' : '') +
          (catHtml ? '<div><strong>Categories:</strong> ' + catHtml + '</div>' : '') +
          (p.brand && p.brand.name ? '<div><strong>Brand:</strong> ' + escapeHtml(p.brand.name) + '</div>' : '') +
          (p.country_of_origin ? '<div><strong>Country:</strong> ' + escapeHtml(p.country_of_origin) + '</div>' : '') +
          (p.fabrication_type ? '<div><strong>Fabrication:</strong> ' + escapeHtml(p.fabrication_type) + '</div>' : '') +
          '<div style="margin-top:8px"><a class="d4l-continue" href="/shop/product/' + encodeURIComponent(p.slug) + '">VIEW FULL DETAILS</a></div>' +
          '</div>' +
          '</div>' +
          '</div>';
      })
      .catch(function () {
        content.innerHTML = '<div class="d4l-qv-loading">Could not load product details.</div>';
      });
  };

  function closeQuickView() {
    var overlay = document.getElementById('d4l-qv-overlay');
    if (overlay && !overlay.hidden) {
      overlay.hidden = true;
      document.body.classList.remove('d4l-drawer-open');
    }
  }

  function postAddToCart(productId, quantity, variantId, triggerBtn) {
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.classList.add('disabled');
    }
    return fetch('/api/cart/add', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'CSRF-Token': getCsrfToken()
      },
      body: JSON.stringify({
        product_id: parseInt(productId, 10),
        quantity: Math.max(1, parseInt(quantity, 10) || 1),
        variant_id: variantId ? parseInt(variantId, 10) : undefined
      })
    })
      .then(function (r) {
        return r.json().then(function (data) {
          if (!r.ok || !data.success) throw new Error(data.error || data.message || 'Could not add to cart');
          return data;
        });
      })
      .then(function (data) {
        if (data.meta && typeof window.MetaPixel !== 'undefined') {
          window.MetaPixel.trackAddToCart(data.meta);
        }
        if (data.cartCount !== undefined) window.updateCartBadge(data.cartCount);
        closeQuickView();
        if (typeof window.d4lOpenCartDrawer === 'function') {
          window.d4lOpenCartDrawer();
        } else {
          window.d4lToast('Added to cart');
        }
        return data;
      })
      .catch(function (err) {
        window.d4lToast(err.message || 'Could not add to cart', true);
      })
      .finally(function () {
        if (triggerBtn) {
          triggerBtn.disabled = false;
          triggerBtn.classList.remove('disabled');
        }
      });
  }
  window.d4lAddToCart = postAddToCart;

  document.addEventListener('DOMContentLoaded', function () {
    // Quick View close
    var qvClose = document.getElementById('d4l-qv-close');
    var qvOverlay = document.getElementById('d4l-qv-overlay');
    if (qvClose) qvClose.addEventListener('click', closeQuickView);
    if (qvOverlay) {
      qvOverlay.addEventListener('click', function (e) {
        if (e.target === qvOverlay) closeQuickView();
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeQuickView();
    });

    // Global delegated clicks
    document.addEventListener('click', function (e) {
      var target = e.target;
      if (!(target instanceof Element)) return;

      // Mini-cart remove item
      var mcRemove = target.closest('[data-minicart-remove]');
      if (mcRemove) {
        e.preventDefault();
        var itemId = mcRemove.getAttribute('data-minicart-remove');
        fetch('/api/cart/remove', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'CSRF-Token': getCsrfToken() },
          body: JSON.stringify({ item_id: parseInt(itemId, 10) })
        })
          .then(function () { window.d4lRefreshMiniCart(); })
          .catch(function () { window.d4lToast('Failed to remove item', true); });
        return;
      }

      // Quick View trigger
      var qvBtn = target.closest('[data-quickview-id]');
      if (qvBtn) {
        e.preventDefault();
        window.d4lOpenQuickView(qvBtn.getAttribute('data-quickview-id'));
        return;
      }

      // Quick View qty stepper & Add to Cart & tier row click
      if (target.closest('[data-qv-qty-minus]')) {
        var inp = document.getElementById('d4l-qv-qty');
        if (inp) inp.value = String(Math.max(1, (parseInt(inp.value, 10) || 1) - 1));
        return;
      }
      if (target.closest('[data-qv-qty-plus]')) {
        var inp2 = document.getElementById('d4l-qv-qty');
        if (inp2) {
          var max = parseInt(inp2.getAttribute('max') || '99', 10);
          inp2.value = String(Math.min(max, (parseInt(inp2.value, 10) || 1) + 1));
        }
        return;
      }
      var qvAdd = target.closest('#d4l-qv-add');
      if (qvAdd) {
        var qtyInput = document.getElementById('d4l-qv-qty');
        postAddToCart(qvAdd.getAttribute('data-product-id'), qtyInput ? qtyInput.value : 1, null, qvAdd);
        return;
      }
      var qvTier = target.closest('[data-qv-tier-qty]');
      if (qvTier) {
        postAddToCart(qvTier.getAttribute('data-product-id'), qvTier.getAttribute('data-qv-tier-qty'), null, null);
        return;
      }

      // Product Card inline qty stepper
      var cardMinus = target.closest('[data-card-qty-minus]');
      if (cardMinus) {
        e.preventDefault();
        var wrap = cardMinus.closest('.d4l-card-qty');
        var qInp = wrap && wrap.querySelector('input');
        if (qInp) qInp.value = String(Math.max(1, (parseInt(qInp.value, 10) || 1) - 1));
        return;
      }
      var cardPlus = target.closest('[data-card-qty-plus]');
      if (cardPlus) {
        e.preventDefault();
        var wrap2 = cardPlus.closest('.d4l-card-qty');
        var qInp2 = wrap2 && wrap2.querySelector('input');
        if (qInp2) {
          var maxVal = parseInt(qInp2.getAttribute('max') || '99', 10);
          qInp2.value = String(Math.min(maxVal, (parseInt(qInp2.value, 10) || 1) + 1));
        }
        return;
      }

      // Product Card Add to Cart
      var atcBtn = target.closest('.add-to-cart-btn');
      if (atcBtn) {
        e.preventDefault();
        var pid = atcBtn.getAttribute('data-product-id');
        var hasVariants = atcBtn.getAttribute('data-has-variants') === 'true';
        var slug = atcBtn.getAttribute('data-slug');
        if (!pid) return;
        if (hasVariants && slug) {
          window.location.href = '/shop/product/' + encodeURIComponent(slug);
          return;
        }
        var card = atcBtn.closest('.d4l-product-card');
        var cardQtyInput = card && card.querySelector('.d4l-card-qty input');
        var qty = cardQtyInput ? parseInt(cardQtyInput.value, 10) || 1 : 1;
        postAddToCart(pid, qty, null, atcBtn);
        return;
      }

      // Seamless Wishlist Heart Toggle (outline <-> filled yellow, no disruptive modal)
      var wishBtn = target.closest('.add-to-wishlist-btn');
      if (wishBtn) {
        e.preventDefault();
        var wpId = wishBtn.getAttribute('data-product-id');
        if (!wpId) return;
        var isCurrentlySaved = wishBtn.classList.contains('is-active');
        var endpoint = isCurrentlySaved ? '/api/customer/wishlist/remove' : '/api/customer/wishlist/add';

        fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'CSRF-Token': getCsrfToken() },
          body: JSON.stringify({ product_id: parseInt(wpId, 10) })
        })
          .then(function (r) { return r.json(); })
          .then(function (data) {
            if (!data || !data.success) throw new Error((data && data.error) || 'Could not update favorites');
            var nowSaved = !isCurrentlySaved;
            document.querySelectorAll('.add-to-wishlist-btn[data-product-id="' + wpId + '"]').forEach(function (el) {
              el.classList.toggle('is-active', nowSaved);
              el.setAttribute('aria-pressed', nowSaved ? 'true' : 'false');
              var icon = el.querySelector('i');
              if (icon) {
                icon.classList.toggle('fas', nowSaved);
                icon.classList.toggle('far', !nowSaved);
              }
              var lbl = el.querySelector('.d4l-fav-text');
              if (lbl) lbl.textContent = nowSaved ? 'Saved in favorites' : 'Add to favorites';
            });
            if (typeof data.wishlistCount === 'number') {
              window.updateWishlistBadge(data.wishlistCount);
            }
            window.d4lToast(nowSaved ? 'Added to favorites' : 'Removed from favorites');
          })
          .catch(function (err) {
            window.d4lToast(err.message || 'Could not update favorites', true);
          });
      }
    });

    // Account Drawer Login Form (fixes #headerLoginError hidden bug)
    window.headerLoginTurnstileToken = '';
    window.onHeaderLoginTurnstileSuccess = function (token) {
      window.headerLoginTurnstileToken = token || '';
      var btn = document.getElementById('headerLoginSubmit');
      if (btn) btn.disabled = false;
      var err = document.getElementById('header-login-turnstile-error');
      if (err) err.style.display = 'none';
    };
    window.onHeaderLoginTurnstileError = function () {
      window.headerLoginTurnstileToken = '';
      var btn = document.getElementById('headerLoginSubmit');
      if (btn) btn.disabled = true;
      var err = document.getElementById('header-login-turnstile-error');
      if (err) err.style.display = 'block';
    };
    window.onHeaderLoginTurnstileExpired = window.onHeaderLoginTurnstileError;

    var loginForm = document.getElementById('headerLoginForm');
    if (loginForm) {
      loginForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var fd = new FormData(loginForm);
        var errorDiv = document.getElementById('headerLoginError');
        var submitBtn = loginForm.querySelector('button[type="submit"]');
        var turnstileWidget = loginForm.querySelector('.cf-turnstile');

        if (errorDiv) { errorDiv.hidden = true; errorDiv.textContent = ''; }
        if (turnstileWidget && !window.headerLoginTurnstileToken) {
          var te = document.getElementById('header-login-turnstile-error');
          if (te) te.style.display = 'block';
          return;
        }
        if (submitBtn) submitBtn.disabled = true;

        fetch('/api/customer/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'CSRF-Token': fd.get('_csrf') || getCsrfToken() },
          body: JSON.stringify({
            email: fd.get('email'),
            password: fd.get('password'),
            _csrf: fd.get('_csrf') || getCsrfToken(),
            cf_turnstile_response: window.headerLoginTurnstileToken || ''
          })
        })
          .then(function (r) { return r.json(); })
          .then(function (data) {
            if (data.success) {
              window.location.href = '/customer/account';
            } else {
              if (errorDiv) {
                errorDiv.textContent = data.error || 'Invalid credentials';
                errorDiv.hidden = false;
              }
              if (submitBtn) submitBtn.disabled = false;
              if (window.turnstile && turnstileWidget) {
                window.turnstile.reset(turnstileWidget);
                window.headerLoginTurnstileToken = '';
                if (submitBtn) submitBtn.disabled = true;
              }
            }
          })
          .catch(function () {
            if (errorDiv) {
              errorDiv.textContent = 'An error occurred. Please try again.';
              errorDiv.hidden = false;
            }
            if (submitBtn) submitBtn.disabled = false;
          });
      });
    }

    // Logout button
    var logoutBtn = document.getElementById('headerLogoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', function () {
        fetch('/api/customer/logout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'CSRF-Token': getCsrfToken() }
        })
          .then(function () { window.location.href = '/'; })
          .catch(function () { window.location.href = '/logout'; });
      });
    }

    // Footer Newsletter AJAX
    var nlForm = document.getElementById('newsletter-form');
    if (nlForm) {
      nlForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var fd = new FormData(nlForm);
        var fb = document.getElementById('newsletter-feedback');
        var btn = document.getElementById('newsletter-submit');
        if (btn) btn.disabled = true;
        fetch('/newsletter', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'CSRF-Token': fd.get('_csrf') || getCsrfToken()
          },
          body: JSON.stringify({ email: fd.get('email'), _csrf: fd.get('_csrf') || getCsrfToken() })
        })
          .then(function (r) { return r.json(); })
          .then(function (data) {
            if (fb) {
              fb.innerHTML = '<span class="' + (data.success ? 'is-ok' : 'is-err') + '">' + escapeHtml(data.message || '') + '</span>';
            }
            if (data.success) nlForm.reset();
          })
          .catch(function () {
            if (fb) fb.innerHTML = '<span class="is-err">Something went wrong. Please try again.</span>';
          })
          .finally(function () {
            if (btn) btn.disabled = false;
          });
      });
    }

    // Fancybox init for product detail fullscreen zoom
    if (typeof jQuery !== 'undefined' && typeof jQuery.fn.fancybox !== 'undefined') {
      jQuery('[data-fancybox="product-gallery"]').fancybox({
        buttons: ['zoom', 'fullScreen', 'thumbs', 'close'],
        loop: true
      });
    }
  });
})();
