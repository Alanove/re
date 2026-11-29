/**
 * Shared address form logic: dynamically loads DB-backed Lebanon areas & fees
 * from /api/shipping/lebanon-areas (no hardcoded prices).
 */
(function () {
  'use strict';

  var FALLBACK_AREAS = [
    { code: 'K1', label: 'Keserwan - elevation<100m (2$)' },
    { code: 'MTN1', label: 'Matn - elevation<100m (2$)' },
    { code: 'ACH', label: 'Beirut - Achrafiye (3$)' },
    { code: 'BD1', label: 'Baabda - elevation<600m (3$)' },
    { code: 'MTN2', label: 'Matn - 100m<elevation<600m (3$)' },
    { code: 'K2', label: 'Keserwan - 100m<elevation<600m (3$)' },
    { code: 'JB1', label: 'Jbeil - elevation<100m (3$)' },
    { code: 'BAT1', label: 'Batroun - elevation<100m (3$)' },
    { code: 'AK', label: 'Akkar (5$)' },
    { code: 'BH', label: 'Baalbek-Hermel (5$)' },
    { code: 'BEY', label: 'Beirut (5$)' },
    { code: 'BQ', label: 'Beqaa (5$)' },
    { code: 'JB2', label: 'Jbeil - elevation>100m (5$)' },
    { code: 'K3', label: 'Keserwan - elevation>600m (5$)' },
    { code: 'ML', label: 'Mount Lebanon (5$)' },
    { code: 'MTN3', label: 'Matn - elevation>600m (5$)' },
    { code: 'BD2', label: 'Baabda - elevation>600m (5$)' },
    { code: 'NB', label: 'Nabatieh (5$)' },
    { code: 'NR', label: 'North (5$)' },
    { code: 'BAT2', label: 'Batroun - elevation>100m (5$)' },
    { code: 'STH', label: 'South (5$)' }
  ];

  function getEl(id) { return id ? document.getElementById(id) : null; }

  function populateLebanonAreas(stateSelect, stateHidden, onDone) {
    function render(areas) {
      stateSelect.innerHTML = '<option value="">Select Area *</option>';
      areas.forEach(function (a) {
        var opt = document.createElement('option');
        opt.value = a.code;
        opt.textContent = a.label;
        stateSelect.appendChild(opt);
      });
      var current = stateHidden && stateHidden.value ? stateHidden.value.trim() : '';
      if (current) stateSelect.value = current;
      if (typeof onDone === 'function') onDone();
    }

    fetch('/api/shipping/lebanon-areas', { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && Array.isArray(data.areas) && data.areas.length) render(data.areas);
        else render(FALLBACK_AREAS);
      })
      .catch(function () { render(FALLBACK_AREAS); });
  }

  function loadStates(ids, onDone) {
    var country = getEl(ids.country);
    var stateWrap = getEl(ids.stateWrap);
    var stateSelect = getEl(ids.stateSelect);
    var stateInput = getEl(ids.stateInput);
    var stateHidden = getEl(ids.stateHidden);
    if (!country || !stateSelect || !stateInput) return;

    var code = (country.value || 'LB').trim().toUpperCase();
    if (code === 'LB' || code === 'LEBANON' || code === '') {
      if (stateWrap) stateWrap.classList.remove('d-none');
      stateInput.classList.add('d-none');
      stateSelect.classList.remove('d-none');
      stateSelect.required = true;
      var cityWrap = getEl('shipping-city-wrap') || (ids.cityInput && getEl(ids.cityInput) && getEl(ids.cityInput).closest('.d4l-field, .form-group'));
      if (cityWrap) cityWrap.classList.add('d-none');
      var cityHidden = getEl(ids.cityHidden);
      var cityInput = getEl(ids.cityInput);
      if (cityHidden && !cityHidden.value) cityHidden.value = 'Lebanon';
      if (cityInput && !cityInput.value) cityInput.value = 'Lebanon';
      populateLebanonAreas(stateSelect, stateHidden, onDone);
    } else {
      if (stateWrap) stateWrap.classList.remove('d-none');
      stateSelect.classList.add('d-none');
      stateInput.classList.remove('d-none');
      stateSelect.required = false;
      if (stateHidden) stateHidden.value = stateInput.value;
      if (typeof onDone === 'function') onDone();
    }
  }

  function init(options) {
    var ids = options.ids || {};
    var onChange = typeof options.onChange === 'function' ? options.onChange : function () {};
    var onCountryChange = typeof options.onCountryChange === 'function' ? options.onCountryChange : function () {};

    var countryEl = getEl(ids.country);
    var stateSelectEl = getEl(ids.stateSelect);
    var stateInputEl = getEl(ids.stateInput);
    var stateHiddenEl = getEl(ids.stateHidden);

    function syncState() {
      if (!stateHiddenEl) return;
      if (stateSelectEl && !stateSelectEl.classList.contains('d-none')) {
        stateHiddenEl.value = stateSelectEl.value || '';
      } else if (stateInputEl) {
        stateHiddenEl.value = stateInputEl.value || '';
      }
      onChange();
    }

    if (countryEl) {
      countryEl.addEventListener('change', function () {
        loadStates(ids, function () { onCountryChange(); });
      });
    }
    if (stateSelectEl) stateSelectEl.addEventListener('change', syncState);
    if (stateInputEl) stateInputEl.addEventListener('input', syncState);

    loadStates(ids, function () {
      if (stateHiddenEl && stateHiddenEl.value) onChange();
    });

    return { loadStates: function () { loadStates(ids, onChange); } };
  }

  window.AddressForm = { init: init };
})();
