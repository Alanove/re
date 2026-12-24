(function () {
  var CHUNK_MAX_BYTES = 20 * 1024 * 1024;
  var ZIP_MAX_BYTES = 20 * 1024 * 1024;

  var form = document.getElementById('batchUploadForm');
  if (!form) {
    return;
  }

  var filesInput = document.getElementById('files');
  var categoryInput = document.getElementById('category_id');
  var submitBtn = document.getElementById('batchUploadSubmit');
  var progressWrap = document.getElementById('batchUploadProgressWrap');
  var progressBar = document.getElementById('batchUploadProgressBar');
  var progressText = document.getElementById('batchUploadProgressText');
  var successAlert = document.getElementById('batchUploadAlertSuccess');
  var successText = document.getElementById('batchUploadAlertSuccessText');
  var errorAlert = document.getElementById('batchUploadAlertError');
  var errorText = document.getElementById('batchUploadAlertErrorText');
  var resultsWrap = document.getElementById('batchUploadResultsWrap');
  var resultsBody = document.getElementById('batchUploadResultsBody');

  function text(name, fallback) {
    return form.getAttribute(name) || fallback;
  }

  function csrfToken() {
    var meta = document.querySelector('meta[name="csrf-token"]');
    var hidden = form.querySelector('input[name="_csrf"]');
    return (meta && meta.getAttribute('content')) || (hidden && hidden.value) || '';
  }

  function setCsrfToken(token) {
    if (!token) {
      return;
    }
    var meta = document.querySelector('meta[name="csrf-token"]');
    var hidden = form.querySelector('input[name="_csrf"]');
    if (meta) {
      meta.setAttribute('content', token);
    }
    if (hidden) {
      hidden.value = token;
    }
  }

  function showError(message) {
    if (successAlert) {
      successAlert.classList.add('d-none');
    }
    if (errorAlert && errorText) {
      errorText.textContent = message;
      errorAlert.classList.remove('d-none');
    }
  }

  function showSuccess(message) {
    if (errorAlert) {
      errorAlert.classList.add('d-none');
    }
    if (successAlert && successText) {
      successText.textContent = message;
      successAlert.classList.remove('d-none');
    }
  }

  function isZipFile(file) {
    var name = String(file.name || '').toLowerCase();
    return name.endsWith('.zip') || file.type === 'application/zip' || file.type === 'application/x-zip-compressed';
  }

  function chunkFiles(fileList) {
    var chunks = [];
    var current = [];
    var currentSize = 0;

    Array.prototype.forEach.call(fileList, function (file) {
      if (isZipFile(file)) {
        if (current.length) {
          chunks.push(current);
          current = [];
          currentSize = 0;
        }
        chunks.push([file]);
        return;
      }

      if (current.length && (currentSize + file.size > CHUNK_MAX_BYTES || file.size > CHUNK_MAX_BYTES)) {
        chunks.push(current);
        current = [];
        currentSize = 0;
      }

      current.push(file);
      currentSize += file.size;

      if (file.size > CHUNK_MAX_BYTES) {
        chunks.push(current);
        current = [];
        currentSize = 0;
      }
    });

    if (current.length) {
      chunks.push(current);
    }

    return chunks;
  }

  function statusBadge(status) {
    if (status === 'attached' || status === 'created') {
      return '<span class="badge bg-success">' + status + '</span>';
    }
    if (status === 'unmatched') {
      return '<span class="badge bg-warning text-dark">' + status + '</span>';
    }
    return '<span class="badge bg-secondary">' + status + '</span>';
  }

  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderResults(files) {
    if (!resultsBody || !resultsWrap) {
      return;
    }
    resultsBody.innerHTML = files.map(function (file) {
      var productCell = file.productId
        ? '<a href="/admin/products/' + encodeURIComponent(file.productId) + '/edit">' +
          escapeHtml(file.productName) + ' (' + escapeHtml(file.productSlug) + ')</a>'
        : '<span class="text-muted">-</span>';
      return '<tr>' +
        '<td>' + escapeHtml(file.originalName) + '</td>' +
        '<td>' + statusBadge(file.status) + '</td>' +
        '<td>' + productCell + '</td>' +
        '<td>' + escapeHtml(file.message) + '</td>' +
        '</tr>';
    }).join('');
    resultsWrap.classList.remove('d-none');
  }

  function setProgress(done, total) {
    if (!progressWrap || !progressBar || !progressText) {
      return;
    }
    var percent = total > 0 ? Math.round((done / total) * 100) : 0;
    progressWrap.classList.remove('d-none');
    progressBar.style.width = percent + '%';
    progressText.textContent = text('data-progress', 'Uploading batch') + ' ' + done + ' / ' + total;
  }

  async function uploadChunk(chunk, categoryId) {
    var data = new FormData();
    data.append('_csrf', csrfToken());
    data.append('category_id', categoryId);
    chunk.forEach(function (file) {
      data.append('files', file, file.name);
    });

    var response = await fetch('/admin/products/batch-upload', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        'X-CSRF-Token': csrfToken()
      },
      body: data,
      credentials: 'same-origin'
    });

    var payload = null;
    try {
      payload = await response.json();
    } catch (err) {
      throw new Error(text('data-failed', 'Failed to process batch upload.'));
    }

    if (payload && payload.csrfToken) {
      setCsrfToken(payload.csrfToken);
    }

    if (!response.ok || !payload || payload.success === false) {
      throw new Error((payload && payload.error) || text('data-failed', 'Failed to process batch upload.'));
    }

    return payload;
  }

  form.addEventListener('submit', async function (event) {
    event.preventDefault();

    var categoryId = categoryInput && categoryInput.value;
    var selected = filesInput && filesInput.files ? filesInput.files : [];

    if (!categoryId) {
      showError(text('data-need-collection', 'Please choose a collection before uploading.'));
      return;
    }
    if (!selected.length) {
      showError(text('data-need-files', 'Please choose at least one image or a ZIP file.'));
      return;
    }

    for (var i = 0; i < selected.length; i++) {
      if (isZipFile(selected[i]) && selected[i].size > ZIP_MAX_BYTES) {
        showError(text('data-zip-too-large', 'This ZIP is too large to upload in one request. Please upload the images directly instead.'));
        return;
      }
    }

    var chunks = chunkFiles(selected);
    var allFiles = [];
    var created = 0;
    var attached = 0;
    var unmatched = 0;
    var ambiguous = 0;
    var skipped = 0;

    if (submitBtn) {
      submitBtn.disabled = true;
    }

    try {
      setProgress(0, chunks.length);
      for (var index = 0; index < chunks.length; index++) {
        var payload = await uploadChunk(chunks[index], categoryId);
        var result = payload.result || {};
        var files = result.files || [];
        allFiles = allFiles.concat(files);
        created += Number(result.created || 0);
        attached += Number(result.attached || 0);
        unmatched += Number(result.unmatched || 0);
        ambiguous += Number(result.ambiguous || 0);
        skipped += Number(result.skipped || 0);
        setProgress(index + 1, chunks.length);
        renderResults(allFiles);
      }

      showSuccess(
        'Created ' + created + ' product(s) and attached ' + attached +
        ' image(s). ' + unmatched + ' unmatched, ' + ambiguous +
        ' ambiguous, ' + skipped + ' skipped.'
      );
    } catch (err) {
      showError(err && err.message ? err.message : text('data-failed', 'Failed to process batch upload.'));
      if (allFiles.length) {
        renderResults(allFiles);
      }
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
      }
    }
  });
})();
