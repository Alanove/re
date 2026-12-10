(() => {
  document.documentElement.classList.remove('no-js');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const API_BASE = '/proposals/oceanair/api';

  const header = document.querySelector('[data-header]');
  if (header) {
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  const toggle = document.querySelector('[data-nav-toggle]');
  const menu = document.querySelector('[data-nav-menu]');
  const subs = [...document.querySelectorAll('[data-sub]')];
  const setSub = (sub, open) => {
    sub.classList.toggle('is-open', open);
    const btn = sub.querySelector('[data-sub-toggle]');
    if (btn) btn.setAttribute('aria-expanded', String(open));
  };
  const setMenu = (open) => {
    if (!toggle || !menu) return;
    toggle.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('is-open', open);
    if (!open) subs.forEach((s) => setSub(s, false));
  };
  if (toggle && menu) {
    toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  }

  subs.forEach((sub) => {
    const btn = sub.querySelector('[data-sub-toggle]');
    if (!btn) return;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      setSub(sub, !sub.classList.contains('is-open'));
    });
  });
  const desktop = window.matchMedia('(min-width: 961px)');
  subs.forEach((sub) => {
    sub.addEventListener('focusout', (e) => {
      if (desktop.matches && !sub.contains(e.relatedTarget)) setSub(sub, false);
    });
  });
  document.addEventListener('click', (e) => {
    if (desktop.matches) subs.forEach((s) => { if (!s.contains(e.target)) setSub(s, false); });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const openSub = subs.find((s) => s.classList.contains('is-open'));
    if (openSub) {
      setSub(openSub, false);
      openSub.querySelector('[data-sub-toggle]')?.focus();
      return;
    }
    setMenu(false);
  });

  const slides = [...document.querySelectorAll('[data-slides] .slide')];
  const dotsWrap = document.querySelector('[data-dots]');
  if (slides.length > 1 && dotsWrap) {
    let index = 0;
    let timer;
    const dots = slides.map((_, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', `Photo ${i + 1}`);
      b.addEventListener('click', () => { show(i); restart(); });
      dotsWrap.append(b);
      return b;
    });
    const show = (i) => {
      index = i;
      slides.forEach((s, n) => s.classList.toggle('is-active', n === i));
      dots.forEach((d, n) => d.setAttribute('aria-current', String(n === i)));
    };
    const restart = () => {
      window.clearInterval(timer);
      if (!reduced) timer = window.setInterval(() => show((index + 1) % slides.length), 6500);
    };
    show(0);
    restart();
    document.addEventListener('visibilitychange', () => (document.hidden ? window.clearInterval(timer) : restart()));
  }

  const video = document.getElementById('video');
  if (video) {
    const frame = video.querySelector('iframe');
    const openVideo = () => {
      setMenu(false);
      if (frame && frame.dataset.src) frame.src = frame.dataset.src;
      video.showModal();
    };
    const stopVideo = () => { if (frame) frame.removeAttribute('src'); };
    document.querySelectorAll('[data-open-video]').forEach((btn) => btn.addEventListener('click', openVideo));
    video.addEventListener('close', stopVideo);
    video.addEventListener('click', (e) => { if (e.target === video) video.close(); });
  }

  const countUp = (el) => {
    const target = Number(el.dataset.count);
    const suffix = el.dataset.suffix || '';
    const start = performance.now();
    const step = (now) => {
      const p = Math.min((now - start) / 1400, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))).toLocaleString('en-US') + suffix;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const reveal = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      if (!reduced) entry.target.querySelectorAll('[data-count]').forEach(countUp);
      else entry.target.querySelectorAll('[data-count]').forEach((el) => {
        el.textContent = Number(el.dataset.count).toLocaleString('en-US') + (el.dataset.suffix || '');
      });
      reveal.unobserve(entry.target);
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach((el) => reveal.observe(el));

  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });

  const esc = (value) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const CP1252 = {
    0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85,
    0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A,
    0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92,
    0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
    0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C,
    0x017E: 0x9E, 0x0178: 0x9F,
  };
  const fixMojibake = (str) => {
    const s = String(str ?? '');
    if (!/[ÃÂ]/.test(s)) return s;
    try {
      const bytes = Uint8Array.from([...s].map((ch) => {
        const cp = ch.charCodeAt(0);
        return cp <= 0xff ? cp : (CP1252[cp] ?? (cp & 0xff));
      }));
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      return s;
    }
  };

  const isoDate = (d) => d.toISOString().slice(0, 10);
  const addDays = (d, n) => {
    const x = new Date(d);
    x.setDate(x.getDate() + n);
    return x;
  };

  async function api(path, options = {}) {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  function wireDialogClose(dialog) {
    if (!dialog) return;
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close();
    });
    dialog.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => dialog.close());
    });
  }

  /* ===== Searchable Country-Grouped CFS Picker ===== */
  const openPickers = [];
  function createCfsPicker(root, { placeholder = 'Select port', onChange = () => {} } = {}) {
    const input = root.querySelector('input[type="hidden"]');
    const trigger = root.querySelector('[data-cfs-trigger]');
    const triggerText = root.querySelector('[data-cfs-label]');
    const dropdown = root.querySelector('[data-cfs-dropdown]');
    const countrySelect = root.querySelector('[data-cfs-country]');
    const searchInput = root.querySelector('[data-cfs-search]');
    const listEl = root.querySelector('[data-cfs-list]');

    let items = [];
    let selected = null;

    const close = () => {
      dropdown.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
    };
    const open = () => {
      openPickers.forEach((p) => { if (p !== close) p(); });
      dropdown.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      searchInput.value = '';
      renderList();
      window.setTimeout(() => searchInput.focus(), 10);
    };
    openPickers.push(close);

    const setSelected = (item, fire = false) => {
      selected = item || null;
      input.value = selected ? selected.code : '';
      if (selected) {
        triggerText.textContent = selected.label;
        triggerText.classList.remove('is-placeholder');
      } else {
        triggerText.textContent = placeholder;
        triggerText.classList.add('is-placeholder');
      }
      if (fire) onChange(selected);
    };

    const renderList = () => {
      const countryFilter = countrySelect.value;
      const q = searchInput.value.trim().toLowerCase();
      const filtered = items.filter((item) => {
        if (countryFilter && item.country !== countryFilter) return false;
        if (!q) return true;
        return item.city.toLowerCase().includes(q)
          || item.country.toLowerCase().includes(q)
          || item.label.toLowerCase().includes(q)
          || item.code.toLowerCase().includes(q);
      });
      if (!filtered.length) {
        listEl.innerHTML = '<div class="cfs-empty">No matching locations</div>';
        return;
      }
      const groups = new Map();
      filtered.forEach((item) => {
        const key = item.country || 'Other';
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(item);
      });
      let html = '';
      for (const [country, list] of groups.entries()) {
        html += `<div class="cfs-group-label">${esc(country)}</div>`;
        list.forEach((item) => {
          const isSel = selected && selected.code === item.code;
          html += `<button type="button" class="cfs-option" role="option" aria-selected="${isSel}" data-code="${esc(item.code)}">
            <span>${esc(item.city)}</span><small>${esc(item.code)}</small>
          </button>`;
        });
      }
      listEl.innerHTML = html;
    };

    trigger.addEventListener('click', () => (dropdown.hidden ? open() : close()));
    countrySelect.addEventListener('change', renderList);
    searchInput.addEventListener('input', renderList);
    listEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-code]');
      if (!btn) return;
      const code = btn.getAttribute('data-code');
      const found = items.find((i) => i.code === code);
      if (found) {
        setSelected(found, true);
        close();
      }
    });
    document.addEventListener('click', (e) => {
      if (!root.contains(e.target)) close();
    });
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !dropdown.hidden) {
        e.stopPropagation();
        close();
        trigger.focus();
      }
    });

    return {
      setItems(rawItems, preferredCode) {
        items = (rawItems || []).map((item) => {
          const code = String(item.code || item.Code || '').toUpperCase();
          const label = String(item.label || item.name || code);
          const parts = label.split(',');
          const city = String(item.city || parts[0] || label).trim();
          const country = String(item.country || parts.slice(1).join(',') || 'Other').trim();
          return { code, city, country, label };
        }).filter((x) => x.code);
        items.sort((a, b) => a.country.localeCompare(b.country) || a.city.localeCompare(b.city));

        const countries = [...new Set(items.map((x) => x.country))].sort((a, b) => a.localeCompare(b));
        countrySelect.innerHTML = '<option value="">All countries</option>'
          + countries.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');

        const match = (preferredCode && items.find((x) => x.code === preferredCode.toUpperCase()))
          || (selected && items.find((x) => x.code === selected.code))
          || items[0]
          || null;
        setSelected(match, false);
        renderList();
      },
      setValue(code, fire = false) {
        const match = items.find((x) => x.code === String(code || '').toUpperCase());
        if (match) setSelected(match, fire);
      },
      getValue() { return selected ? selected.code : ''; },
      getLabel() { return selected ? selected.label : ''; },
      setLoading(label) {
        triggerText.textContent = label;
        triggerText.classList.add('is-placeholder');
      },
    };
  }

  /* ===== WWA Sailing Schedule ===== */
  const FALLBACK_ORIGINS = [
    { code: 'DEHAM', city: 'Hamburg', country: 'Germany', label: 'Hamburg, Germany' },
    { code: 'BEANR', city: 'Antwerp', country: 'Belgium', label: 'Antwerp, Belgium' },
    { code: 'GBFXT', city: 'Felixstowe', country: 'United Kingdom', label: 'Felixstowe, United Kingdom' },
    { code: 'ITGOA', city: 'Genoa', country: 'Italy', label: 'Genoa, Italy' },
    { code: 'ESBCN', city: 'Barcelona', country: 'Spain', label: 'Barcelona, Spain' },
    { code: 'USNYC', city: 'New York', country: 'United States', label: 'New York, United States' },
    { code: 'CNSHA', city: 'Shanghai', country: 'China', label: 'Shanghai, China' },
    { code: 'HKHKG', city: 'Hong Kong', country: 'Hong Kong', label: 'Hong Kong' },
  ];
  const FALLBACK_DESTS = [
    { code: 'LBBEY', city: 'Beirut', country: 'Lebanon', label: 'Beirut, Lebanon' },
    { code: 'BEANR', city: 'Antwerp', country: 'Belgium', label: 'Antwerp, Belgium' },
    { code: 'USNYC', city: 'New York', country: 'United States', label: 'New York, United States' },
  ];

  let scheduleRows = [];
  let scheduleWarehouses = { origin: null, destination: null };
  let scheduleMeta = { origin: '', destination: '', originLabel: '', destinationLabel: '', from: '', to: '' };
  let logoPngDataUrl = null;

  function loadLogoDataUrl() {
    if (logoPngDataUrl) return Promise.resolve(logoPngDataUrl);
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || 567;
          canvas.height = img.naturalHeight || 186;
          canvas.getContext('2d').drawImage(img, 0, 0);
          logoPngDataUrl = canvas.toDataURL('image/png');
          resolve(logoPngDataUrl);
        } catch {
          resolve('');
        }
      };
      img.onerror = () => resolve('');
      img.src = 'assets/logo.png';
    });
  }

  function formatCutoff(row) {
    const mod = row.ModifiedCutoffdate || '';
    const raw = row.CutOffDateTime || row.cutOffDateTime || '';
    const timeMatch = String(raw).match(/\b(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[A-Z]{2,5})?)\s*$/);
    if (mod && timeMatch) return `${mod} / ${timeMatch[1]}`;
    return mod || raw || '—';
  }

  function normalizeSchedule(payload) {
    const root = payload?.ScheduleResponse || payload?.data?.ScheduleResponse || payload || {};
    const details = root.ScheduleResponseDetails || {};
    const list = details.scheduleDetail || details.ScheduleDetail || payload?.rows || [];
    const warehouses = {
      origin: root.originWareHouse || null,
      destination: root.destinationWareHouse || null,
    };
    if (typeof list === 'string') return { rows: [], warehouses };
    const rows = (Array.isArray(list) ? list : [list]).filter(Boolean).map((row) => {
      const vessel = String(row.VesselName || row.vesselName || '').trim();
      const voyage = String(row.Voyage || row.voyage || '').trim();
      const carrier = String(row.CarrierSCAC || row.carrierSCAC || '').trim();
      const vesselVoyage = [vessel, voyage, carrier].filter(Boolean).join('-');
      const isTrans = String(row.cTransshipment || row.CTransshipment || row.Transshipment || '').toLowerCase() === 'yes';
      const routing = isTrans ? 'Transshipment' : 'Direct';
      return {
        routing,
        vessel,
        voyage,
        carrier,
        vesselVoyage: vesselVoyage || '—',
        cutoff: formatCutoff(row),
        etd: row.ModifiedETD || row.ETD || row.etd || '—',
        eta: row.ModifiedETA || row.ETA || row.eta || '—',
        portOfLoading: row.originPortname || row.OriginPortname || row.OriginCityname || row.Origin || '—',
        originCode: row.Origin || '',
        destinationCode: row.Destination || '',
        originCity: row.OriginCityname || '',
        destinationCity: row.DestinationCityname || '',
        originPortname: row.originPortname || '',
        destinationPortname: row.destinationPortname || '',
        // Verified against live WWA & API Sailing Schedule.xlsx:
        // Col 7 (Cut-off Origin CFS -> POD) = TransitTimeCFSToCFS
        // Col 8 (POL -> POD)                = TransitTimePortToPort
        // Col 9 (POL -> CFS Dest)           = TransitTimePortCFS
        // Col 10 (Cut-off Origin -> CFS)    = TransitTimeCutoffCFS
        ttCutoffPod: row.TransitTimeCFSToCFS ?? row.transitTimeCFSToCFS ?? '—',
        ttPolPod: row.TransitTimePortToPort ?? row.transitTimePortToPort ?? '—',
        ttPolCfs: row.TransitTimePortCFS ?? row.transitTimePortCFS ?? '—',
        ttCutoffCfs: row.TransitTimeCutoffCFS ?? row.transitTimeCutoffCFS ?? '—',
        routes: Array.isArray(row.RouteInformation) ? row.RouteInformation : [],
      };
    });
    return { rows, warehouses };
  }

  function renderLegsHtml(row) {
    const allLegs = (row.routes || []).filter((l) => l && l.RouteType !== 'A');
    const oceanLegs = allLegs.filter((l) => l.RouteType === 'S');
    const preLeg = allLegs.find((l) => l.RouteType === 'C');
    const postLeg = allLegs.find((l) => l.RouteType === 'P');

    const trs = [];
    allLegs.forEach((leg, idx) => {
      const t = leg.RouteType;
      const tt = leg.RouteTransittime ?? '';
      let origLabel = leg.RouteOriginCityname || leg.RouteOrigin || '';
      let destLabel = leg.RouteDestinationCityname || leg.RouteDestination || '';
      let cutoff = '';
      let etd = '';
      let eta = leg.RouteETA || '';
      let mode = leg.RouteTransport || '-';
      let detail = leg.RouteOriginTransportName || leg.RouteTransport || '-';
      let c1 = ''; let c2 = ''; let c3 = ''; let c4 = '';

      if (t === 'C') {
        origLabel = `${origLabel} (Origin CFS)`;
        destLabel = '';
        cutoff = leg.RouteCutoffdateFormatted || leg.RouteETD || '';
        mode = leg.RouteTransport && leg.RouteTransport !== '-' ? leg.RouteTransport : '-';
        detail = leg.RouteOriginTransportName || 'NV PRECARRIAGE';
        c1 = tt; c4 = tt;
      } else if (t === 'S') {
        const isFirstOcean = oceanLegs[0] === leg;
        const isLastOcean = oceanLegs[oceanLegs.length - 1] === leg;
        origLabel = isFirstOcean ? `${origLabel} (Sailing Port)` : `${origLabel} (Transshipment)`;
        destLabel = isLastOcean ? `${destLabel} (Arrival Port)` : `${destLabel} (Transshipment)`;
        etd = leg.RouteETD || '';
        mode = 'Vessel / Voyage';
        detail = [leg.RouteOriginTransportName || row.vessel, leg.RouteVoyage || row.voyage].filter(Boolean).join(' - ');
        c1 = tt; c2 = tt; c3 = tt; c4 = tt;
      } else if (t === 'P') {
        destLabel = `${destLabel || row.destinationCity || leg.RouteDestination} (Destination CFS)`;
        mode = leg.RouteTransport && leg.RouteTransport !== '-' ? leg.RouteTransport : '-';
        detail = leg.RouteOriginTransportName || 'NV ONCARRIAGE';
        c3 = tt; c4 = tt;
      }

      if (idx > 0 && Number(leg.RouteLayOver) > 0) {
        const lo = Number(leg.RouteLayOver);
        trs.push(`<tr class="layover-row">
          <td colspan="7">Lay Over : ${lo} day${lo === 1 ? '' : 's'} at ${esc(leg.RouteOriginCityname || leg.RouteOrigin || 'hub')}</td>
          <td>${lo}</td><td>${lo}</td><td>${lo}</td><td>${lo}</td>
        </tr>`);
      }

      trs.push(`<tr>
        <td class="col-left">${esc(origLabel)}</td>
        <td class="col-left">${esc(destLabel)}</td>
        <td>${esc(cutoff)}</td>
        <td>${esc(etd)}</td>
        <td>${esc(eta)}</td>
        <td>${esc(mode)}</td>
        <td class="col-left">${esc(detail)}</td>
        <td>${esc(c1)}</td>
        <td>${esc(c2)}</td>
        <td>${esc(c3)}</td>
        <td>${esc(c4)}</td>
      </tr>`);
    });

    if (!trs.length) {
      trs.push(`<tr>
        <td class="col-left">${esc(row.originCity || row.originCode)} (Sailing Port)</td>
        <td class="col-left">${esc(row.destinationCity || row.destinationCode)} (Arrival Port)</td>
        <td>${esc(row.cutoff)}</td>
        <td>${esc(row.etd)}</td>
        <td>${esc(row.eta)}</td>
        <td>Vessel / Voyage</td>
        <td class="col-left">${esc(row.vesselVoyage)}</td>
        <td>${esc(row.ttCutoffPod)}</td>
        <td>${esc(row.ttPolPod)}</td>
        <td>${esc(row.ttPolCfs)}</td>
        <td>${esc(row.ttCutoffCfs)}</td>
      </tr>`);
    }

    // Visual Journey Timeline
    const nodes = [];
    const origCode = preLeg?.RouteOrigin || row.originCode || 'ORIG';
    const polCode = oceanLegs[0]?.RouteOrigin || preLeg?.RouteDestination || row.originCode || 'POL';
    const podCode = oceanLegs[oceanLegs.length - 1]?.RouteDestination || postLeg?.RouteOrigin || row.destinationCode || 'POD';
    const destCode = postLeg?.RouteDestination || row.destinationCode || 'DEST';

    const preDays = preLeg ? Number(preLeg.RouteTransittime || 0) : 0;
    const postDays = postLeg ? Number(postLeg.RouteTransittime || 0) : 0;
    const fmtDays = (d) => (Number(d) > 0 ? `${d} day${Number(d) === 1 ? '' : 's'}` : 'Same Day');

    nodes.push(`<div class="tl-node">
      <span class="tl-icon"><svg><use href="#i-box"/></svg></span>
      <span class="tl-dot"></span>
      <span class="tl-code">${esc(origCode)}</span>
      <span class="tl-label">Origin CFS Cut-off</span>
    </div>`);
    nodes.push(`<div class="tl-seg">
      <span class="tl-days">${esc(fmtDays(preDays))}</span>
      <span class="tl-line"></span>
      <span class="tl-meta">Precarriage</span>
    </div>`);
    nodes.push(`<div class="tl-node">
      <span class="tl-icon"><svg><use href="#i-pin"/></svg></span>
      <span class="tl-dot"></span>
      <span class="tl-code">${esc(polCode)}</span>
      <span class="tl-label">Port of Loading</span>
    </div>`);

    if (oceanLegs.length) {
      oceanLegs.forEach((leg, i) => {
        const legVessel = leg.RouteOriginTransportName || row.vessel || '';
        const legVoyage = leg.RouteVoyage || row.voyage || '';
        nodes.push(`<div class="tl-seg">
          <span class="tl-days">${esc(fmtDays(leg.RouteTransittime))}</span>
          <span class="tl-line"></span>
          <span class="tl-meta"><strong>Vessel:</strong> ${esc(legVessel)}<br><strong>Voyage:</strong> ${esc(legVoyage)}</span>
        </div>`);
        const isLast = i === oceanLegs.length - 1;
        nodes.push(`<div class="tl-node">
          <span class="tl-icon"><svg><use href="#${isLast ? 'i-pin' : 'i-ship'}"/></svg></span>
          <span class="tl-dot"></span>
          <span class="tl-code">${esc(leg.RouteDestination || podCode)}</span>
          <span class="tl-label">${isLast ? 'Port of Discharge' : `Transshipment${Number(oceanLegs[i + 1]?.RouteLayOver) ? ` (${oceanLegs[i + 1].RouteLayOver}d)` : ''}`}</span>
        </div>`);
      });
    } else {
      nodes.push(`<div class="tl-seg">
        <span class="tl-days">${esc(fmtDays(row.ttPolPod))}</span>
        <span class="tl-line"></span>
        <span class="tl-meta"><strong>Vessel:</strong> ${esc(row.vessel)}<br><strong>Voyage:</strong> ${esc(row.voyage)}</span>
      </div>`);
      nodes.push(`<div class="tl-node">
        <span class="tl-icon"><svg><use href="#i-pin"/></svg></span>
        <span class="tl-dot"></span>
        <span class="tl-code">${esc(podCode)}</span>
        <span class="tl-label">Port of Discharge</span>
      </div>`);
    }

    nodes.push(`<div class="tl-seg">
      <span class="tl-days">${esc(fmtDays(postDays))}</span>
      <span class="tl-line"></span>
      <span class="tl-meta">Oncarriage</span>
    </div>`);
    nodes.push(`<div class="tl-node">
      <span class="tl-icon"><svg><use href="#i-home"/></svg></span>
      <span class="tl-dot"></span>
      <span class="tl-code">${esc(destCode)}</span>
      <span class="tl-label">Destination CFS</span>
    </div>`);

    return `<table class="wwa-legs-table">
      <thead><tr>
        <th>Origin</th><th>Destination</th><th>Cut-off Date</th><th>ETD</th><th>ETA</th>
        <th>Transport Mode</th><th>Transport Details</th>
        <th title="Transit Time Cut-Off Origin CFS to Port Of Discharge">CFS→POD</th>
        <th title="Transit Time Port of Loading to Port of Discharge">POL→POD</th>
        <th title="Transit Time Port of Loading to CFS Destination">POL→CFS</th>
        <th title="Transit Time Cut-Off Origin CFS to CFS Destination">CFS→CFS</th>
      </tr></thead>
      <tbody>${trs.join('')}</tbody>
      <tfoot><tr>
        <td colspan="7">Total Transit time</td>
        <td>${esc(row.ttCutoffPod)} days</td>
        <td>${esc(row.ttPolPod)} days</td>
        <td>${esc(row.ttPolCfs)} days</td>
        <td>${esc(row.ttCutoffCfs)} days</td>
      </tr></tfoot>
    </table>
    <div class="wwa-timeline">${nodes.join('')}</div>`;
  }

  function renderSchedule(rows) {
    const tbody = document.querySelector('[data-schedule-table] tbody');
    const resultsCard = document.querySelector('[data-schedule-card]');
    const caption = document.querySelector('[data-schedule-caption]');
    const origBtn = document.querySelector('[data-open-warehouse="origin"]');
    const destBtn = document.querySelector('[data-open-warehouse="destination"]');
    if (!tbody || !resultsCard) return;

    scheduleRows = rows;
    if (!rows.length) {
      tbody.innerHTML = '';
      resultsCard.hidden = true;
      return;
    }

    const originText = rows[0].originPortname || scheduleMeta.originLabel || scheduleMeta.origin;
    const destText = rows[0].destinationPortname || scheduleMeta.destinationLabel || scheduleMeta.destination;
    scheduleMeta.originLabel = originText;
    scheduleMeta.destinationLabel = destText;

    if (origBtn) origBtn.textContent = originText;
    if (destBtn) destBtn.textContent = destText;
    if (caption) {
      caption.textContent = `Displaying ${rows.length} vessel${rows.length === 1 ? '' : 's'} based on searching cutoff dates between ${scheduleMeta.from} and ${scheduleMeta.to}.`;
    }

    tbody.innerHTML = rows.map((r, i) => `<tr class="wwa-row">
      <td>${esc(r.routing)}</td>
      <td class="col-vessel">${esc(r.vesselVoyage)}</td>
      <td>${esc(r.cutoff)}</td>
      <td>${esc(r.etd)}</td>
      <td>${esc(r.eta)}</td>
      <td class="col-left">${esc(r.portOfLoading)}</td>
      <td>${esc(r.ttCutoffPod)}</td>
      <td>${esc(r.ttPolPod)}</td>
      <td>${esc(r.ttPolCfs)}</td>
      <td>${esc(r.ttCutoffCfs)}</td>
      <td>
        <button type="button" class="wwa-details-btn" aria-expanded="false" aria-controls="wwa-leg-${i}" data-toggle-leg="${i}" title="View routing legs and timeline">
          <svg class="ico"><use href="#i-chevron"/></svg>
        </button>
      </td>
    </tr>
    <tr class="wwa-detail-row" id="wwa-leg-${i}" hidden>
      <td colspan="11">${renderLegsHtml(r)}</td>
    </tr>`).join('');

    resultsCard.hidden = false;
    resultsCard.open = true;
  }

  function openWarehouseModal(kind) {
    const dialog = document.getElementById('warehouse-dialog');
    if (!dialog) return;
    const wh = scheduleWarehouses[kind];
    const nameEl = dialog.querySelector('[data-wh-name]');
    const bodyEl = dialog.querySelector('[data-wh-body]');
    const titleEl = dialog.querySelector('[data-wh-title]');
    if (titleEl) titleEl.textContent = kind === 'origin' ? 'Origin CFS Warehouse' : 'Destination CFS Warehouse';

    const cleanVal = (v) => {
      const s = fixMojibake(v).trim();
      return s && s !== '-' ? s : '—';
    };

    if (!wh || (!wh.Warehousename || wh.Warehousename === '-')) {
      if (nameEl) nameEl.textContent = kind === 'origin' ? scheduleMeta.originLabel : scheduleMeta.destinationLabel;
      if (bodyEl) bodyEl.innerHTML = '<p>Warehouse details are not listed for this CFS location. Please contact <a href="mailto:info@oceanair-leb.com">info@oceanair-leb.com</a> for receiving details.</p>';
    } else {
      if (nameEl) nameEl.textContent = cleanVal(wh.Warehousename);
      const addrLines = [
        cleanVal(wh.Address),
        [cleanVal(wh.City), cleanVal(wh.State), cleanVal(wh.Postalcode)].filter((x) => x !== '—').join(', '),
        cleanVal(wh.Country),
      ].filter((x) => x && x !== '—');
      const hours = wh.OpenTime && wh.CloseTime && !(wh.OpenTime === '00:00' && wh.CloseTime === '00:00')
        ? `${wh.OpenTime} – ${wh.CloseTime}`
        : 'Standard port working hours';
      const email = cleanVal(wh.Email);
      const emailHtml = email !== '—' ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : '—';
      const tel = cleanVal(wh.Tel);
      const telHtml = tel !== '—' ? `<a href="tel:${esc(tel.replace(/[^+\d]/g, ''))}">${esc(tel)}</a>` : '—';

      if (bodyEl) {
        bodyEl.innerHTML = `<table class="detail-table"><tbody>
          <tr><th>Contact</th><td>${esc(cleanVal(wh.Contactperson))}</td></tr>
          <tr><th>Address</th><td>${addrLines.map(esc).join('<br>') || '—'}</td></tr>
          <tr><th>Opening Hours</th><td>${esc(hours)}</td></tr>
          <tr><th>Tel</th><td>${telHtml}</td></tr>
          <tr><th>E-mail</th><td>${emailHtml}</td></tr>
        </tbody></table>`;
      }
    }
    dialog.showModal();
  }

  async function exportXls() {
    if (!scheduleRows.length) return;
    const payload = {
      origin: scheduleMeta.origin,
      destination: scheduleMeta.destination,
      originLabel: scheduleMeta.originLabel,
      destinationLabel: scheduleMeta.destinationLabel,
      fromDate: scheduleMeta.from,
      toDate: scheduleMeta.to,
      rows: scheduleRows.map((r) => ({
        routing: r.routing,
        vesselVoyage: r.vesselVoyage,
        cutoff: r.cutoff,
        etd: r.etd,
        eta: r.eta,
        portOfLoading: r.portOfLoading,
        ttCutoffPod: r.ttCutoffPod,
        ttPolPod: r.ttPolPod,
        ttPolCfs: r.ttPolCfs,
        ttCutoffCfs: r.ttCutoffCfs,
      })),
    };
    try {
      const res = await fetch(`${API_BASE}/schedule/export-xlsx`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('XLSX endpoint failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Oceanair_Sailing_Schedule_${scheduleMeta.origin || 'export'}_${scheduleMeta.destination || 'lane'}.xlsx`;
      document.body.append(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return;
    } catch {
      // Static fallback when opened without Node backend
      const headers = [
        'Direct / Transshipment', 'Vessel/Voyage', 'Cut-off Date/Time', 'ETD', 'ETA CFS', 'Port of Loading',
        'Transit Time Cut-Off Origin CFS to Port Of Discharge',
        'Transit Time Port of Loading to Port of Discharge',
        'Transit Time Port of Loading to CFS Destination',
        'Transit Time Cut-Off Origin CFS to CFS Destination',
      ];
      const csv = [
        `Sailing Schedule`,
        `Origin: ${scheduleMeta.originLabel}`,
        `Destination: ${scheduleMeta.destinationLabel}`,
        `Displaying ${scheduleRows.length} vessels based on searching cutoff dates between ${scheduleMeta.from} and ${scheduleMeta.to}.`,
        '',
        headers.join('\t'),
        ...scheduleRows.map((r) => [
          r.routing, r.vesselVoyage, r.cutoff, r.etd, r.eta, r.portOfLoading,
          r.ttCutoffPod, r.ttPolPod, r.ttPolCfs, r.ttCutoffCfs,
        ].join('\t')),
      ].join('\n');
      const blob = new Blob([csv], { type: 'application/vnd.ms-excel' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `Oceanair_Sailing_Schedule_${scheduleMeta.origin || 'export'}_${scheduleMeta.destination || 'lane'}.xls`;
      a.click();
      URL.revokeObjectURL(a.href);
    }
  }

  async function exportPdf() {
    if (!scheduleRows.length) return;
    const logoData = await loadLogoDataUrl();
    const captionText = `Displaying ${scheduleRows.length} vessel${scheduleRows.length === 1 ? '' : 's'} based on searching cutoff dates between ${scheduleMeta.from} and ${scheduleMeta.to}.`;
    const head = [[
      'Direct /\nTransshipment',
      'Vessel/Voyage',
      'Cut-off\nDate/Time',
      'ETD',
      'ETA\nCFS',
      'Port of\nLoading',
      'Transit Time\nCut-Off Origin\nCFS to Port Of\nDischarge',
      'Transit Time Port\nof Loading to\nPort of\nDischarge',
      'Transit Time\nPort of Loading\nto CFS\nDestination',
      'Transit Time\nCut-Off Origin\nCFS to CFS\nDestination',
    ]];
    const body = scheduleRows.map((r) => [
      r.routing, r.vesselVoyage, r.cutoff, r.etd, r.eta, r.portOfLoading,
      String(r.ttCutoffPod), String(r.ttPolPod), String(r.ttPolCfs), String(r.ttCutoffCfs),
    ]);

    if (window.jspdf && window.jspdf.jsPDF && typeof window.jspdf.jsPDF.API.autoTable === 'function') {
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 28;

      // Top branded header with Oceanair logo (replacing WWA crane photo)
      doc.setFillColor(242, 247, 251);
      doc.rect(0, 0, pageWidth, 88, 'F');
      if (logoData) {
        doc.addImage(logoData, 'PNG', margin, 16, 170, 56);
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(6, 42, 70);
      doc.text('OCEANAIR CONSOLIDATORS s.a.r.l.', pageWidth - margin, 36, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(82, 100, 118);
      doc.text('Beirut Port Logistics Free Zone, lot L2 · +961 1 58 66 00', pageWidth - margin, 51, { align: 'right' });
      const contactLine = 'info@oceanair-leb.com · www.oceanair-leb.com';
      doc.text(contactLine, pageWidth - margin, 64, { align: 'right' });
      // Blue rule from logo left edge to the right edge of "www.oceanair-leb.com"
      doc.setFillColor(14, 115, 185);
      doc.rect(margin, 84, pageWidth - margin * 2, 4, 'F');

      // Metadata block matching WWA PDF
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(18, 38, 58);
      doc.text('Sailing Schedule', margin, 112);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text(`Origin: ${scheduleMeta.originLabel}`, margin, 127);
      doc.text(`Destination: ${scheduleMeta.destinationLabel}`, margin, 141);
      doc.text(captionText, margin, 160);

      doc.autoTable({
        startY: 174,
        margin: { left: margin, right: margin, bottom: 38 },
        head,
        body,
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 7.4,
          cellPadding: 4.5,
          textColor: [18, 38, 58],
          lineColor: [207, 220, 231],
          lineWidth: 0.6,
          valign: 'top',
          overflow: 'linebreak',
        },
        headStyles: {
          fillColor: [6, 42, 70],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 7.2,
          valign: 'top',
        },
        alternateRowStyles: {
          fillColor: [248, 251, 254],
        },
        columnStyles: {
          0: { cellWidth: 55 },
          1: { cellWidth: 92, fontStyle: 'bold' },
          2: { cellWidth: 64 },
          3: { cellWidth: 46 },
          4: { cellWidth: 46 },
          5: { cellWidth: 52 },
          6: { cellWidth: 46, halign: 'center' },
          7: { cellWidth: 46, halign: 'center' },
          8: { cellWidth: 46, halign: 'center' },
          9: { cellWidth: 46, halign: 'center' },
        },
      });

      const totalPages = doc.internal.getNumberOfPages();
      for (let i = 1; i <= totalPages; i += 1) {
        doc.setPage(i);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(82, 100, 118);
        doc.text(`Page ${i} of ${totalPages}`, margin, pageHeight - 18);
      }

      doc.save(`Oceanair_Sailing_Schedule_${scheduleMeta.origin || 'export'}_${scheduleMeta.destination || 'lane'}.pdf`);
      return;
    }

    // Fallback print window with embedded data-URI logo so it never breaks on about:blank
    const rowsHtml = scheduleRows.map((r) => `<tr>
      <td>${esc(r.routing)}</td><td><strong>${esc(r.vesselVoyage)}</strong></td><td>${esc(r.cutoff)}</td>
      <td>${esc(r.etd)}</td><td>${esc(r.eta)}</td><td>${esc(r.portOfLoading)}</td>
      <td style="text-align:center">${esc(r.ttCutoffPod)}</td><td style="text-align:center">${esc(r.ttPolPod)}</td>
      <td style="text-align:center">${esc(r.ttPolCfs)}</td><td style="text-align:center">${esc(r.ttCutoffCfs)}</td>
    </tr>`).join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Sailing Schedule - OCEANAIR CONSOLIDATORS</title>
      <style>
        body{font:11px/1.4 Inter,Arial,sans-serif;color:#12263a;padding:24px}
        .brand{display:flex;align-items:center;justify-content:space-between;gap:16px;padding-bottom:14px;border-bottom:3px solid #0E73B9;margin:0 0 16px;box-sizing:border-box}
        .brand img{width:190px;height:auto}
        .brand-info{text-align:right;font-size:10px;color:#526476}
        .brand-info strong{display:block;font-size:13px;color:#062a46}
        .meta p{margin:0 0 4px;font-size:11px}
        table{width:100%;border-collapse:collapse;margin-top:14px}
        th,td{border:1px solid #cfdce7;padding:6px;text-align:left;vertical-align:top;font-size:10px}
        th{background:#062a46;color:#fff;font-weight:700}
        tr:nth-child(even) td{background:#f8fbfe}
      </style></head><body>
      <div class="brand">
        ${logoData ? `<img src="${logoData}" alt="OCEANAIR CONSOLIDATORS">` : '<strong>OCEANAIR CONSOLIDATORS</strong>'}
        <div class="brand-info"><strong>OCEANAIR CONSOLIDATORS s.a.r.l.</strong>Beirut Port Logistics Free Zone, lot L2 · +961 1 58 66 00<br>info@oceanair-leb.com · www.oceanair-leb.com</div>
      </div>
      <div class="meta">
        <p><strong>Sailing Schedule</strong></p>
        <p>Origin: ${esc(scheduleMeta.originLabel)}</p>
        <p>Destination: ${esc(scheduleMeta.destinationLabel)}</p>
        <p style="margin-top:8px">${esc(captionText)}</p>
      </div>
      <table><thead><tr>
        <th>Direct / Transshipment</th><th>Vessel/Voyage</th><th>Cut-off Date/Time</th><th>ETD</th><th>ETA CFS</th><th>Port of Loading</th>
        <th>Transit Time Cut-Off Origin CFS to Port Of Discharge</th>
        <th>Transit Time Port of Loading to Port of Discharge</th>
        <th>Transit Time Port of Loading to CFS Destination</th>
        <th>Transit Time Cut-Off Origin CFS to CFS Destination</th>
      </tr></thead><tbody>${rowsHtml}</tbody></table>
      <script>window.onload=()=>{window.print();}</script>
      </body></html>`;
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(html);
    win.document.close();
  }

  const scheduleForm = document.querySelector('[data-schedule-form]');
  if (scheduleForm) {
    const fromInput = scheduleForm.querySelector('[data-date-from]');
    const toInput = scheduleForm.querySelector('[data-date-to]');
    const msg = scheduleForm.querySelector('[data-schedule-msg]');
    const resetBtn = scheduleForm.querySelector('[data-schedule-reset]');
    const origPickerEl = scheduleForm.querySelector('[data-cfs-picker="origin"]');
    const destPickerEl = scheduleForm.querySelector('[data-cfs-picker="destination"]');

    const whDialog = document.getElementById('warehouse-dialog');
    wireDialogClose(whDialog);

    const qs = new URLSearchParams(window.location.search);
    const today = new Date();
    const defaultFrom = isoDate(today);
    const defaultTo = isoDate(addDays(today, 56));
    const initFrom = qs.get('FromDate') || defaultFrom;
    const initTo = qs.get('ToDate') || defaultTo;
    const initOrigin = (qs.get('Origin') || 'DEHAM').toUpperCase();
    const initDest = (qs.get('Destination') || 'LBBEY').toUpperCase();

    if (fromInput) fromInput.value = initFrom;
    if (toInput) toInput.value = initTo;

    let destPicker;
    const loadDestinations = async (originCode, preferredDest) => {
      if (!destPicker) return;
      destPicker.setLoading('Loading destinations…');
      try {
        const params = new URLSearchParams({
          from: fromInput.value || defaultFrom,
          to: toInput.value || defaultTo,
          origin: originCode || 'DEHAM',
        });
        const data = await api(`/schedule/destinations?${params}`);
        destPicker.setItems(data.destinations || FALLBACK_DESTS, preferredDest || 'LBBEY');
      } catch {
        destPicker.setItems(FALLBACK_DESTS, preferredDest || 'LBBEY');
      }
    };

    const origPicker = createCfsPicker(origPickerEl, {
      placeholder: 'Type or Select Origin',
      onChange: (item) => {
        if (item) loadDestinations(item.code, destPicker.getValue() || 'LBBEY');
      },
    });
    destPicker = createCfsPicker(destPickerEl, {
      placeholder: 'Type or Select Destination',
    });

    const runSearch = async () => {
      const origin = origPicker.getValue();
      const destination = destPicker.getValue();
      const from = fromInput.value;
      const to = toInput.value;
      if (!origin || !destination || !from || !to) {
        if (msg) msg.textContent = 'Please select cut-off dates, origin, and destination.';
        return;
      }
      if (msg) msg.textContent = 'Searching live sailings…';
      scheduleMeta = {
        origin,
        destination,
        originLabel: origPicker.getLabel() || origin,
        destinationLabel: destPicker.getLabel() || destination,
        from,
        to,
      };
      try {
        const data = await api('/schedule/search', {
          method: 'POST',
          body: JSON.stringify({
            cfsOrigin: origin,
            cfsDestination: destination,
            cutOffDateFrom: from,
            cutOffDateTo: to,
          }),
        });
        const { rows, warehouses } = normalizeSchedule(data);
        scheduleWarehouses = warehouses;
        renderSchedule(rows);
        if (msg) {
          msg.textContent = rows.length
            ? `Found ${rows.length} sailing${rows.length === 1 ? '' : 's'}.`
            : 'No data found for this lane and cut-off date range.';
        }
      } catch (err) {
        scheduleWarehouses = { origin: null, destination: null };
        renderSchedule([]);
        if (msg) msg.textContent = err.message || 'Schedule search failed.';
      }
    };

    const loadInitialPorts = async (origCode, destCode, autoRun) => {
      origPicker.setLoading('Loading origins…');
      destPicker.setLoading('Loading destinations…');
      try {
        const params = new URLSearchParams({
          from: fromInput.value || defaultFrom,
          to: toInput.value || defaultTo,
          origin: origCode,
        });
        const data = await api(`/schedule/ports?${params}`);
        origPicker.setItems(data.origins || FALLBACK_ORIGINS, origCode);
        destPicker.setItems(data.destinations || FALLBACK_DESTS, destCode);
      } catch {
        origPicker.setItems(FALLBACK_ORIGINS, origCode);
        destPicker.setItems(FALLBACK_DESTS, destCode);
      }
      if (autoRun) runSearch();
    };

    loadInitialPorts(initOrigin, initDest, true);

    scheduleForm.addEventListener('submit', (e) => {
      e.preventDefault();
      runSearch();
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (fromInput) fromInput.value = defaultFrom;
        if (toInput) toInput.value = defaultTo;
        if (msg) msg.textContent = '';
        renderSchedule([]);
        loadInitialPorts('DEHAM', 'LBBEY', false);
      });
    }

    document.addEventListener('click', (e) => {
      const legBtn = e.target.closest('[data-toggle-leg]');
      if (legBtn) {
        const idx = legBtn.getAttribute('data-toggle-leg');
        const detailRow = document.getElementById(`wwa-leg-${idx}`);
        if (detailRow) {
          const opening = detailRow.hidden;
          detailRow.hidden = !opening;
          legBtn.setAttribute('aria-expanded', String(opening));
        }
      }
      const whBtn = e.target.closest('[data-open-warehouse]');
      if (whBtn) {
        openWarehouseModal(whBtn.getAttribute('data-open-warehouse'));
      }
    });

    document.querySelector('[data-export-pdf]')?.addEventListener('click', exportPdf);
    document.querySelector('[data-export-xls]')?.addEventListener('click', exportXls);
  }

  /* ===== Refined Legacy Track & Trace ===== */
  function legacyShipmentRows(list) {
    return list.map((s) => {
      const booking = s.BookingNumber || s.bookingNumber || '';
      const wwa = s.WWAReference || s.wwaReference || '';
      const shipmentId = s.ShipmentID || s.shipmentID || '';
      const routing = s.RoutingDetails || s.routingDetails || {};
      const statusText = [s.StatusTextFromCode || '', s.StatusLocationName ? `(${s.StatusLocationName})` : ''].filter(Boolean).join(' ');
      return `<article class="legacy-shipment">
        <div class="legacy-shipment-head">
          <h3>WWA Reference Number: ${esc(wwa || '—')}</h3>
          <div class="legacy-shipment-links">
            <button type="button" data-shipment-details data-search-by="${esc(s._searchBy || 'BookingNumber')}" data-booking="${esc(booking)}">Shipment Details</button>
            <button type="button" data-shipment-events data-shipment-id="${esc(shipmentId)}" data-booking="${esc(booking)}">Shipment Events</button>
          </div>
        </div>
        <div class="legacy-shipment-table-wrap">
          <table class="legacy-shipment-table">
            <tbody>
              <tr>
                <td><span>Booking</span><b>${esc(booking || '—')}</b></td>
                <td><span>Lot</span><b>${esc(s.LotNumber || '—')}</b></td>
                <td><span>Bill of Lading</span><b>${esc(s.HouseBillOfLadingNumber || '—')}</b></td>
                <td><span>Arrival Notice</span><b>${esc(s.ArrivalNoticeNumber || '—')}</b></td>
                <td><span>Container</span><b>${esc(s.ContainerNumber || '—')}</b></td>
                <td><span>Place of Receipt</span><b>${esc(routing.PlaceOfReceipt || '—')}</b></td>
                <td><span>Port of Discharge</span><b>${esc(routing.PortOfDischarge || '—')}</b></td>
                <td><span>Place of Delivery</span><b>${esc(routing.PlaceOfDelivery || '—')}</b></td>
              </tr>
              <tr>
                <td><span>Vessel / Voyage</span><b>${esc(s.OceanVessel || '—')}</b></td>
                <td><span>ETD</span><b>${esc(routing.ETSPlaceOfReceipt || '—')}</b></td>
                <td><span>ETA</span><b>${esc(routing.ETAPlaceOfDeliver || routing.ETAPlaceOfDelivery || '—')}</b></td>
                <td colspan="5"><span>Status</span><b>${esc(statusText || '—')}</b></td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>`;
    }).join('');
  }

  function horizTable(headers, rows) {
    return `<div style="overflow-x:auto"><table class="detail-table">
      <thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${rows.length
        ? rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c ?? '—')}</td>`).join('')}</tr>`).join('')
        : `<tr><td colspan="${headers.length}">No records available</td></tr>`}</tbody>
    </table></div>`;
  }

  const trackForm = document.querySelector('[data-track-form]');
  if (trackForm) {
    const msg = trackForm.querySelector('.track-msg');
    const shipmentsEl = document.querySelector('[data-shipments]');
    const trackDialog = document.getElementById('track-dialog');
    const dialogTitle = trackDialog?.querySelector('[data-track-dialog-title]');
    const dialogBody = trackDialog?.querySelector('[data-track-dialog-body]');
    wireDialogClose(trackDialog);

    let lastSearchBy = 'BookingNumber';

    const openTrackModal = (title, html) => {
      if (!trackDialog || !dialogBody) return;
      if (dialogTitle) dialogTitle.textContent = title;
      dialogBody.innerHTML = html;
      if (!trackDialog.open) trackDialog.showModal();
    };

    trackForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const searchBy = trackForm.elements.SearchBy.value;
      const reference = trackForm.elements.ref.value.trim();
      lastSearchBy = searchBy;
      if (!searchBy) {
        if (msg) msg.textContent = 'Please select a search method.';
        return;
      }
      if (!reference) {
        if (msg) msg.textContent = 'Please enter your reference number.';
        return;
      }
      if (msg) msg.textContent = `Searching for "${reference}"…`;
      if (shipmentsEl) shipmentsEl.innerHTML = '';
      try {
        const data = await api('/tracking/search', {
          method: 'POST',
          body: JSON.stringify({ SearchBy: searchBy, Reference: reference }),
        });
        const details = data?.ShipmentResponse?.ShipmentResponseDetails
          || data?.data?.ShipmentResponse?.ShipmentResponseDetails
          || data?.shipments
          || [];
        const list = (Array.isArray(details) ? details : [details])
          .filter((x) => x && typeof x === 'object')
          .map((s) => ({ ...s, _searchBy: searchBy }));
        if (!list.length) {
          if (msg) msg.textContent = 'Incorrect search criteria or no shipments found. Please refine your search and try again.';
          return;
        }
        if (msg) msg.textContent = `Found ${list.length} shipment${list.length === 1 ? '' : 's'}.`;
        if (shipmentsEl) {
          shipmentsEl.innerHTML = `<h2 class="shipments-banner">Available Shipments</h2>${legacyShipmentRows(list)}`;
        }
      } catch (err) {
        if (msg) msg.textContent = err.message || 'Tracking search failed.';
      }
    });

    document.addEventListener('click', async (e) => {
      const detailsBtn = e.target.closest('[data-shipment-details]');
      const eventsBtn = e.target.closest('[data-shipment-events]');
      if (detailsBtn) {
        const booking = detailsBtn.getAttribute('data-booking') || '';
        const searchBy = booking ? 'BookingNumber' : (detailsBtn.getAttribute('data-search-by') || lastSearchBy);
        openTrackModal('Shipment Details', '<p class="form-msg">Loading shipment details…</p>');
        try {
          const data = await api('/tracking/details', {
            method: 'POST',
            body: JSON.stringify({ SearchBy: searchBy, Reference: booking }),
          });
          const shipment = data?.ShipmentDataResponse?.ShipmentDataResponseDetails?.ShipmentDetails?.[0]
            || data?.shipment
            || {};
          const routing = shipment.RoutingDetails || {};
          const statuses = data?.ShipmentDataResponse?.ShipmentDataResponseDetails?.ShipmentStatusDetails?.ShipmentStatus || [];
          const future = data?.ShipmentDataResponse?.ShipmentDataResponseDetails?.ShipmentStatusDetails?.FutureEvents || [];

          openTrackModal('Shipment Details', `<div class="track-detail-block">
            ${horizTable(
              ['Shipment ID', 'Shipper Reference', 'Forwarder Reference', 'Booking Number', 'Ocean Vessel', 'Status Location'],
              [[shipment.ShipmentID, shipment.ShipperReference, shipment.ForwarderReference, shipment.BookingNumber, shipment.OceanVessel, shipment.StatusLocationName]]
            )}
          </div>
          <div class="track-detail-block"><h4>Routing Details</h4>
            ${horizTable(
              ['Receiving Warehouse', 'Place of Receipt', 'ETS Place of Receipt', 'Port of Loading', 'ETS Port of Loading', 'Port of Discharge', 'ETA Port of Discharge', 'Place of Delivery', 'ETA Place of Delivery'],
              [[routing.ReceivingWarehouse, routing.PlaceOfReceipt, routing.ETSPlaceOfReceipt, routing.PortOfLoading, routing.ETSPortOfLoading, routing.PortOfDischarge, routing.ETAPortOfDischarge, routing.PlaceOfDelivery, routing.ETAPlaceOfDeliver || routing.ETAPlaceOfDelivery]]
            )}
          </div>
          <div class="track-detail-block"><h4>Shipment Status</h4>
            ${horizTable(
              ['Status Code', 'Status Name', 'Location', 'Date & Time'],
              (Array.isArray(statuses) ? statuses : []).map((s) => [s.Statuscode || s.StatusCode, s.StatusName, s.LocationName, s.DateTime])
            )}
          </div>
          <div class="track-detail-block"><h4>Future Events</h4>
            ${horizTable(
              ['Status Code', 'Event Name'],
              (Array.isArray(future) ? future : []).map((s) => [s.Statuscode || s.StatusCode, s.Statusname || s.StatusName])
            )}
          </div>`);
        } catch (err) {
          openTrackModal('Shipment Details', `<p class="form-msg">${esc(err.message || 'Could not load shipment details.')}</p>`);
        }
      }
      if (eventsBtn) {
        const booking = eventsBtn.getAttribute('data-booking') || '';
        const shipmentId = eventsBtn.getAttribute('data-shipment-id') || '';
        openTrackModal('Shipment Events', '<p class="form-msg">Loading shipment events…</p>');
        try {
          const data = await api('/tracking/events', {
            method: 'POST',
            body: JSON.stringify({ ShipmentId: shipmentId, BookingNumber: booking }),
          });
          const events = data?.ShipmentWatchResponse?.ShipmentWatchResponseDetails?.ShipmentStatus
            || data?.events
            || [];
          const list = Array.isArray(events) ? events.slice().reverse() : [];
          openTrackModal('Shipment Events', `<div class="track-detail-block">
            ${horizTable(
              ['Events', 'Description', 'Location', 'Date/Time'],
              list.map((d, i) => [
                i === 0 ? 'Current Event' : i === 1 ? 'Previous Events' : '',
                d.StatusName,
                [d.LocationName, d.CountryName].filter(Boolean).join(', '),
                d.DateTime,
              ])
            )}
          </div>`);
        } catch (err) {
          openTrackModal('Shipment Events', `<p class="form-msg">${esc(err.message || 'Could not load shipment events.')}</p>`);
        }
      }
    });

    const ref = new URLSearchParams(window.location.search).get('ref');
    if (ref) {
      trackForm.elements.ref.value = ref;
      trackForm.requestSubmit();
    }
  }
})();
