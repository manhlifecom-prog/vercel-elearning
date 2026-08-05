(function () {
  'use strict';

  if (window.__tvUniversalSiteAdminBridge) return;
  window.__tvUniversalSiteAdminBridge = true;

  var ROUTES = {
    '/': 'thay-vinh-main-website',
    '/index.html': 'thay-vinh-main-website',
    '/lichhoc': 'math-coaching-schedule',
    '/lichhoc.html': 'math-coaching-schedule',
    '/mathcoaching/baogia': 'math-coaching-quote',
    '/mathcoaching/checkout': 'math-coaching-checkout',
    '/mathcoaching/hocthu': 'math-coaching-trial',
    '/mathcoaching-trial.html': 'math-coaching-trial',
    '/mathcoaching/ghidanh': 'math-coaching-enroll',
    '/mathcoaching-enroll.html': 'math-coaching-enroll',
    '/mathcoaching/thanhtoan': 'math-coaching-payment',
    '/mathcoaching-payment.html': 'math-coaching-payment',
    '/mathcoaching-pricing.html': 'math-coaching-quote',
    '/toanvideo': 'toan-video-salepage',
    '/toan-video': 'toan-video-salepage',
    '/toan-video.html': 'toan-video-salepage',
    '/tailieu': 'parent-guide-landing',
    '/bo-tai-lieu-thay-vinh-toan': 'parent-guide-landing',
    '/bo-tai-lieu-thay-vinh-toan.html': 'parent-guide-landing',
    '/confirmation-page-5749-8076-4974-9341': 'parent-guide-thank-you',
    '/confirmation-page-5749-8076-4974-9341.html': 'parent-guide-thank-you'
  };
  var path = window.location.pathname.replace(/\/+$/, '') || '/';
  var slug = ROUTES[path] || (path.indexOf('/mathcoaching/baogia/') === 0 ? 'math-coaching-quote' : path.indexOf('/mathcoaching/ghidanh/') === 0 ? 'math-coaching-enroll' : '');
  if (!slug) return;

  var params = new URLSearchParams(window.location.search);
  var ADMIN_PREVIEW = params.get('siteAdminPreview') === '1';
  var ADMIN_CHANNEL = params.get('siteAdminChannel') || '';
  var ADMIN_ORIGIN = safeOrigin(params.get('siteAdminOrigin'));
  var ENDPOINT = 'https://crm.thayvinhtoan.vn/api/integrations/public/site-content/' + encodeURIComponent(slug);
  var BLOCK_TEMPLATES = ['image_text', 'image_banner', 'gallery', 'video_text', 'testimonial', 'cta'];
  var EXCLUDED_TAGS = {
    SCRIPT: true, STYLE: true, NOSCRIPT: true, SVG: true, PATH: true, USE: true,
    META: true, LINK: true, BR: true, HR: true, SOURCE: true, TRACK: true, CANVAS: true,
    SELECT: true, OPTION: true
  };
  var editableNodes = {};
  var mediaNodes = {};
  var state = { nodes: {}, media: {}, blocks: [] };
  var selectedNode = null;
  var selectedMedia = null;
  var activeTemplate = '';
  var documentTimer = 0;
  var discoveryTimer = 0;
  var observer = null;
  var toolbar = null;
  var blockRoot = null;
  var dropZone = null;

  function isRecord(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  }

  function safeOrigin(value) {
    if (!value) return '';
    try {
      var url = new URL(value);
      return (url.protocol === 'https:' || url.protocol === 'http:') ? url.origin : '';
    } catch (error) {
      return '';
    }
  }

  function safeUrl(value) {
    var raw = String(value || '').trim().slice(0, 500);
    if (!raw) return '';
    if (raw.charAt(0) === '#' && raw.indexOf('##') !== 0) {
      return '#' + raw.slice(1).replace(/[^a-zA-Z0-9_-]+/g, '').slice(0, 64);
    }
    if (raw.charAt(0) === '/' && raw.slice(0, 2) !== '//') return raw;
    if (/^mailto:[^@\s/?#]+@[^@\s/?#]+(?:\?[^#\s]*)?$/i.test(raw)) return raw;
    if (/^tel:\+?[0-9(). -]{6,30}$/i.test(raw)) return raw;
    try {
      var url = new URL(raw, window.location.href);
      if ((url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password) return url.href;
    } catch (error) {}
    return '';
  }

  function mediaUrl(slot) {
    if (!isRecord(slot)) return '';
    var value = String(slot.previewUrl || slot.preview_url || slot.url || '').trim();
    if (!value) return '';
    try {
      var url = new URL(value, ENDPOINT);
      return (url.protocol === 'https:' || url.protocol === 'http:') ? url.href : '';
    } catch (error) {
      return '';
    }
  }

  function post(message) {
    if (!ADMIN_PREVIEW || !ADMIN_CHANNEL || !ADMIN_ORIGIN || window.parent === window) return;
    window.parent.postMessage(Object.assign({ channel: ADMIN_CHANNEL }, message), ADMIN_ORIGIN);
  }

  function hash(value) {
    var current = 2166136261;
    for (var index = 0; index < value.length; index += 1) {
      current ^= value.charCodeAt(index);
      current = Math.imul(current, 16777619);
    }
    return (current >>> 0).toString(36);
  }

  function elementPath(node) {
    var parts = [];
    var current = node;
    while (current && current.nodeType === 1 && current !== document.body) {
      var tag = current.tagName.toLowerCase();
      if (current.id && !/^tvUniversal/.test(current.id)) {
        parts.unshift(tag + '#' + current.id.replace(/[^a-zA-Z0-9_-]+/g, '').slice(0, 80));
        break;
      }
      var position = 1;
      var sibling = current.previousElementSibling;
      while (sibling) {
        if (sibling.tagName === current.tagName && !isBridgeUi(sibling)) position += 1;
        sibling = sibling.previousElementSibling;
      }
      parts.unshift(tag + ':' + position);
      current = current.parentElement;
    }
    return parts.join('>');
  }

  function stableToken(node, role) {
    return hash(slug + '|' + role + '|' + elementPath(node)).slice(0, 16).padEnd(4, '0');
  }

  function isBridgeUi(node) {
    return Boolean(node && node.closest && node.closest('[data-tv-universal-ui], [data-tv-universal-blocks]'));
  }

  function isVisible(node) {
    if (!node || !node.getBoundingClientRect) return false;
    var style = window.getComputedStyle(node);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    var rect = node.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function directText(node) {
    var values = [];
    Array.prototype.forEach.call(node.childNodes, function (child) {
      if (child.nodeType === 3) values.push(child.nodeValue || '');
    });
    if (values.join('').trim()) return values.join('').replace(/\s+/g, ' ').trim();
    if (!node.children.length) return String(node.textContent || '').replace(/\s+/g, ' ').trim();
    return '';
  }

  function writeDirectText(node, value) {
    var textNodes = Array.prototype.filter.call(node.childNodes, function (child) {
      return child.nodeType === 3;
    });
    if (!node.children.length) {
      node.textContent = value;
      return;
    }
    if (textNodes.length) {
      textNodes[0].nodeValue = value;
      textNodes.slice(1).forEach(function (child) { child.nodeValue = ''; });
      return;
    }
    node.appendChild(document.createTextNode(value));
  }

  function eligibleTextNode(node) {
    if (!node || EXCLUDED_TAGS[node.tagName] || isBridgeUi(node)) return false;
    if (node.hasAttribute('data-tv-node-key') || node.hasAttribute('data-tv-media-key')) return false;
    if (node.closest('[contenteditable="true"], [contenteditable="plaintext-only"]')) return false;
    if (!isVisible(node)) return false;
    var tag = node.tagName;
    if (tag === 'IMG' || tag === 'VIDEO' || tag === 'IFRAME' || tag === 'PICTURE') return false;
    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      var type = String(node.getAttribute('type') || '').toLowerCase();
      return tag === 'TEXTAREA' || type === 'button' || type === 'submit' || type === 'reset' || Boolean(node.placeholder);
    }
    var value = directText(node);
    if (!value || value.length > 5000) return false;
    var meaningfulChild = Array.prototype.some.call(node.children, function (child) {
      if (EXCLUDED_TAGS[child.tagName] || child.getAttribute('aria-hidden') === 'true') return false;
      if (/^(I|SVG|IMG|USE|PATH)$/.test(child.tagName)) return false;
      return String(child.textContent || '').trim().length > 0;
    });
    return !meaningfulChild;
  }

  function inputOverride(node) {
    var type = String(node.getAttribute('type') || '').toLowerCase();
    if (node.tagName === 'TEXTAREA' || (!['button', 'submit', 'reset'].includes(type) && node.placeholder)) {
      return { property: 'placeholder', value: String(node.placeholder || '') };
    }
    return { property: 'text', value: String(node.value || '') };
  }

  function editableValue(node) {
    if (node.tagName === 'INPUT' || node.tagName === 'TEXTAREA') return inputOverride(node).value;
    return directText(node);
  }

  function associatedLink(node) {
    if (!node || !node.closest) return null;
    return node.closest('a[href], a[data-href]');
  }

  function applyNodeOverride(node, value) {
    if (!node || !isRecord(value)) return;
    if (typeof value.text === 'string') {
      if (node.tagName === 'INPUT' || node.tagName === 'TEXTAREA') {
        var input = inputOverride(node);
        if (input.property === 'placeholder') node.placeholder = value.text;
        else node.value = value.text;
      } else {
        writeDirectText(node, value.text);
      }
    }
    if (typeof value.placeholder === 'string' && (node.tagName === 'INPUT' || node.tagName === 'TEXTAREA')) {
      node.placeholder = value.placeholder;
    }
    var link = associatedLink(node);
    if (link && typeof value.href === 'string') {
      var nextHref = safeUrl(value.href);
      if (nextHref) link.setAttribute('href', nextHref);
      else link.removeAttribute('href');
    }
    if (typeof value.alt === 'string') node.setAttribute('aria-label', value.alt);
  }

  function discoverTextNodes() {
    var candidates = document.body.querySelectorAll('h1,h2,h3,h4,h5,h6,p,span,strong,small,em,b,label,legend,li,dt,dd,a,button,input,textarea,figcaption,blockquote,td,th,div');
    Array.prototype.forEach.call(candidates, function (node) {
      if (!eligibleTextNode(node)) return;
      var key = 'n_' + stableToken(node, 'text');
      node.setAttribute('data-tv-node-key', key);
      editableNodes[key] = node;
      var actionButton = Boolean(node.closest('button'));
      if (ADMIN_PREVIEW && node.tagName !== 'INPUT' && node.tagName !== 'TEXTAREA' && !actionButton) {
        node.setAttribute('contenteditable', 'plaintext-only');
        if (!node.isContentEditable) node.setAttribute('contenteditable', 'true');
        node.setAttribute('spellcheck', 'true');
      }
      if (state.nodes[key]) applyNodeOverride(node, state.nodes[key]);
    });
  }

  function videoLike(node) {
    if (node.tagName === 'VIDEO') return true;
    if (node.tagName !== 'IFRAME') return false;
    var source = String(node.getAttribute('src') || '').toLowerCase();
    return /youtube|youtu\.be|vimeo|videodelivery|cloudflarestream|\.mp4|video/.test(source);
  }

  function discoverMediaNodes() {
    var candidates = Array.prototype.slice.call(document.body.querySelectorAll('img,video,iframe'));
    if (candidates.length < 500) {
      Array.prototype.forEach.call(document.body.querySelectorAll('[style*="background"],section,header,main>div'), function (node) {
        if (candidates.indexOf(node) >= 0 || isBridgeUi(node) || !isVisible(node)) return;
        var rect = node.getBoundingClientRect();
        if (rect.width < 160 || rect.height < 100 || node.querySelector('img,video,iframe')) return;
        var background = window.getComputedStyle(node).backgroundImage;
        if (background && background !== 'none' && /url\(/i.test(background)) candidates.push(node);
      });
    }
    candidates.forEach(function (node) {
      if (!node || isBridgeUi(node) || !isVisible(node) || node.hasAttribute('data-tv-media-key')) return;
      var role = videoLike(node) ? 'videos' : 'images';
      var token = stableToken(node, 'media');
      var key = 'page.' + role + '.' + token;
      node.setAttribute('data-tv-media-key', key);
      node.setAttribute('data-tv-media-token', token);
      mediaNodes[key] = node;
      if (state.media[key]) applyMediaNode(node, key, state.media[key]);
      if (role === 'videos') {
        var posterKey = 'page.posters.' + token;
        if (state.media[posterKey]) applyPoster(node, state.media[posterKey]);
      }
    });
  }

  function applyPoster(node, slot) {
    var url = mediaUrl(slot);
    if (!url) return;
    if (node.tagName === 'VIDEO') node.setAttribute('poster', url);
    else {
      node.style.setProperty('background-image', 'url(' + JSON.stringify(url) + ')', 'important');
      node.style.setProperty('background-size', 'cover', 'important');
      node.style.setProperty('background-position', framingPosition(slot), 'important');
    }
  }

  function framingPosition(slot) {
    var x = Number(slot.positionX != null ? slot.positionX : slot.position_x);
    var y = Number(slot.positionY != null ? slot.positionY : slot.position_y);
    if (!Number.isFinite(x)) x = 50;
    if (!Number.isFinite(y)) y = 50;
    return x + '% ' + y + '%';
  }

  function applyMediaNode(node, key, slot) {
    var url = mediaUrl(slot);
    if (!url || !node) return;
    if (node.tagName === 'IMG') {
      node.src = url;
      node.removeAttribute('srcset');
      if (slot.alt) node.alt = String(slot.alt).slice(0, 500);
      node.style.setProperty('object-position', framingPosition(slot), 'important');
      return;
    }
    if (node.tagName === 'VIDEO') {
      node.src = url;
      Array.prototype.forEach.call(node.querySelectorAll('source'), function (source) { source.remove(); });
      try { node.load(); } catch (error) {}
      return;
    }
    if (node.tagName === 'IFRAME') {
      node.src = url;
      return;
    }
    node.style.setProperty('background-image', 'url(' + JSON.stringify(url) + ')', 'important');
    node.style.setProperty('background-position', framingPosition(slot), 'important');
    node.style.setProperty('background-size', slot.fit === 'contain' ? 'contain' : 'cover', 'important');
  }

  function applyAllOverrides() {
    Object.keys(state.nodes).forEach(function (key) {
      if (editableNodes[key]) applyNodeOverride(editableNodes[key], state.nodes[key]);
    });
    Object.keys(state.media).forEach(function (key) {
      if (mediaNodes[key]) applyMediaNode(mediaNodes[key], key, state.media[key]);
      if (key.indexOf('page.posters.') === 0) {
        var token = key.slice('page.posters.'.length);
        var videoNode = mediaNodes['page.videos.' + token];
        if (videoNode) applyPoster(videoNode, state.media[key]);
      }
    });
    if (slug === 'parent-guide-landing' && typeof window.tvParentGuideApplyMediaOverrides === 'function') {
      window.tvParentGuideApplyMediaOverrides(state.media);
    }
  }

  function normalizePayload(payload) {
    var source = isRecord(payload) ? payload : {};
    var content = isRecord(source.content) ? source.content
      : isRecord(source.publishedContent) ? source.publishedContent
        : isRecord(source.published_content) ? source.published_content : {};
    var media = isRecord(source.media) ? source.media
      : isRecord(source.publishedMedia) ? source.publishedMedia
        : isRecord(source.published_media) ? source.published_media : {};
    var page = isRecord(content.page) ? content.page : {};
    var overrides = isRecord(page.overrides) ? page.overrides : {};
    return {
      nodes: isRecord(overrides.nodes) ? overrides.nodes : {},
      media: media,
      blocks: Array.isArray(page.blocks) ? page.blocks : []
    };
  }

  function applyPayload(payload) {
    state = normalizePayload(payload);
    discover();
    applyAllOverrides();
    renderBlocks();
    document.documentElement.setAttribute('data-tv-universal-content-ready', 'true');
  }

  function discover() {
    discoverTextNodes();
    discoverMediaNodes();
  }

  function scheduleDiscovery() {
    if (discoveryTimer) window.clearTimeout(discoveryTimer);
    discoveryTimer = window.setTimeout(function () {
      discoveryTimer = 0;
      discover();
      applyAllOverrides();
    }, 180);
  }

  function queueDocumentUpdate() {
    if (!ADMIN_PREVIEW) return;
    if (documentTimer) window.clearTimeout(documentTimer);
    documentTimer = window.setTimeout(function () {
      documentTimer = 0;
      post({
        type: 'tv-site-admin-update-document',
        key: 'page.overrides',
        value: { version: 1, nodes: state.nodes }
      });
    }, 120);
  }

  function updateNodeState(node, patch) {
    var key = node && node.getAttribute('data-tv-node-key');
    if (!key) return;
    state.nodes[key] = Object.assign({}, isRecord(state.nodes[key]) ? state.nodes[key] : {}, patch);
    queueDocumentUpdate();
  }

  function ensureToolbar() {
    if (!ADMIN_PREVIEW || toolbar) return;
    toolbar = document.createElement('div');
    toolbar.id = 'tvUniversalTextToolbar';
    toolbar.setAttribute('data-tv-universal-ui', 'true');
    toolbar.innerHTML = [
      '<div class="tv-u-toolbar-title"><strong>Chỉnh sửa nhanh</strong><span>Thay đổi được tự lưu vào bản nháp</span></div>',
      '<label data-tv-u-value-wrap><span>Nội dung nút/ô</span><input data-tv-u-value maxlength="5000"></label>',
      '<label data-tv-u-link-wrap><span>Đường dẫn nút</span><input data-tv-u-link maxlength="500" placeholder="https://... hoặc #muc"></label>',
      '<button type="button" data-tv-u-close aria-label="Đóng">×</button>'
    ].join('');
    document.body.appendChild(toolbar);
    toolbar.querySelector('[data-tv-u-close]').addEventListener('click', function () {
      selectedNode = null;
      toolbar.classList.remove('is-open');
    });
    toolbar.querySelector('[data-tv-u-value]').addEventListener('input', function (event) {
      if (!selectedNode) return;
      var value = String(event.target.value || '').replace(/\u0000/g, '').slice(0, 5000);
      if (selectedNode.tagName === 'INPUT' || selectedNode.tagName === 'TEXTAREA') {
        var input = inputOverride(selectedNode);
        if (input.property === 'placeholder') {
          selectedNode.placeholder = value;
          updateNodeState(selectedNode, { placeholder: value });
        } else {
          selectedNode.value = value;
          updateNodeState(selectedNode, { text: value });
        }
      } else {
        writeDirectText(selectedNode, value);
        updateNodeState(selectedNode, { text: value });
      }
    });
    toolbar.querySelector('[data-tv-u-link]').addEventListener('input', function (event) {
      if (!selectedNode) return;
      var value = String(event.target.value || '').slice(0, 500);
      var link = associatedLink(selectedNode);
      var safe = safeUrl(value);
      if (link) {
        if (safe) link.setAttribute('href', safe);
        else link.removeAttribute('href');
      }
      updateNodeState(selectedNode, { href: value });
    });
  }

  function openToolbar(node) {
    ensureToolbar();
    if (!toolbar || !node) return;
    selectedNode = node;
    var valueInput = toolbar.querySelector('[data-tv-u-value]');
    var valueWrap = toolbar.querySelector('[data-tv-u-value-wrap]');
    var linkInput = toolbar.querySelector('[data-tv-u-link]');
    var linkWrap = toolbar.querySelector('[data-tv-u-link-wrap]');
    var isFormInput = node.tagName === 'INPUT' || node.tagName === 'TEXTAREA';
    var isActionButton = Boolean(node.closest('button'));
    valueWrap.hidden = !isFormInput && !isActionButton;
    valueInput.value = isFormInput || isActionButton ? editableValue(node) : '';
    var link = associatedLink(node);
    linkWrap.hidden = !link;
    linkInput.value = link ? String(link.getAttribute('href') || '') : '';
    toolbar.classList.toggle('has-fields', !valueWrap.hidden || !linkWrap.hidden);
    toolbar.classList.add('is-open');
  }

  function selectMedia(node) {
    if (!ADMIN_PREVIEW || !node) return;
    var key = node.getAttribute('data-tv-media-key') || node.getAttribute('data-tv-block-media-key') || '';
    if (!key) return;
    if (selectedMedia) selectedMedia.removeAttribute('data-tv-media-selected');
    selectedMedia = node;
    selectedMedia.setAttribute('data-tv-media-selected', 'true');
    post({ type: 'tv-site-admin-select-media', key: key });
  }

  function blockField(blockNode, field, value, tagName) {
    var node = document.createElement(tagName || 'div');
    node.setAttribute('data-tv-block-field', field);
    node.textContent = String(value || '');
    if (ADMIN_PREVIEW) {
      node.setAttribute('contenteditable', 'plaintext-only');
      if (!node.isContentEditable) node.setAttribute('contenteditable', 'true');
      node.setAttribute('spellcheck', 'true');
    }
    blockNode.appendChild(node);
    return node;
  }

  function blockMedia(block, kind, key, className) {
    var node = document.createElement(kind === 'video' ? 'video' : 'div');
    node.className = className;
    node.setAttribute('data-tv-block-media-key', key);
    if (kind === 'video') {
      node.controls = !ADMIN_PREVIEW;
      node.playsInline = true;
      var videoSlot = state.media[key];
      var videoUrl = mediaUrl(videoSlot);
      if (videoUrl) node.src = videoUrl;
      var posterKey = 'block.' + block.id + '.poster';
      var posterUrl = mediaUrl(state.media[posterKey]);
      if (posterUrl) node.poster = posterUrl;
    } else {
      var imageUrl = mediaUrl(state.media[key]);
      if (imageUrl) node.style.backgroundImage = 'url(' + JSON.stringify(imageUrl) + ')';
    }
    return node;
  }

  function renderBlock(block, index, total) {
    if (!isRecord(block) || !/^[a-z0-9][a-z0-9_-]{1,47}$/.test(String(block.id || ''))) return null;
    var template = String(block.templateKey || block.template_key || '');
    if (BLOCK_TEMPLATES.indexOf(template) < 0) return null;
    var article = document.createElement('article');
    article.className = 'tv-u-block tv-u-block-' + template;
    article.setAttribute('data-tv-block-id', block.id);

    if (ADMIN_PREVIEW) {
      var actions = document.createElement('div');
      actions.className = 'tv-u-block-actions';
      actions.setAttribute('data-tv-universal-ui', 'true');
      actions.innerHTML = [
        '<button type="button" data-action="up" ' + (index === 0 ? 'disabled' : '') + ' aria-label="Lên">↑</button>',
        '<button type="button" data-action="down" ' + (index === total - 1 ? 'disabled' : '') + ' aria-label="Xuống">↓</button>',
        '<button type="button" data-action="delete" aria-label="Xóa">×</button>'
      ].join('');
      article.appendChild(actions);
    }

    var copy = document.createElement('div');
    copy.className = 'tv-u-block-copy';
    blockField(copy, 'eyebrow', block.eyebrow, 'span');
    blockField(copy, 'title', block.title, 'h2');
    blockField(copy, 'body', block.body, 'p');

    if (template === 'testimonial') copy.classList.add('is-quote');
    if (template !== 'cta' && template !== 'testimonial') {
      var mediaKind = template === 'video_text' ? 'video' : 'image';
      var mediaKey = 'block.' + block.id + (mediaKind === 'video' ? '.video' : '.image');
      var media = blockMedia(block, mediaKind, mediaKey, 'tv-u-block-media');
      article.appendChild(media);
      if (template === 'gallery') {
        article.appendChild(blockMedia(block, 'image', 'block.' + block.id + '.image2', 'tv-u-block-media tv-u-block-media-secondary'));
      }
    }
    article.appendChild(copy);
    if (block.buttonLabel) {
      var button = document.createElement('a');
      button.className = 'tv-u-block-button';
      button.href = safeUrl(block.buttonUrl) || '#';
      button.setAttribute('data-tv-block-field', 'buttonLabel');
      button.textContent = String(block.buttonLabel);
      if (ADMIN_PREVIEW) {
        button.setAttribute('contenteditable', 'plaintext-only');
        if (!button.isContentEditable) button.setAttribute('contenteditable', 'true');
      }
      copy.appendChild(button);
    }
    return article;
  }

  function ensureBlockRoot() {
    if (blockRoot) return blockRoot;
    blockRoot = document.createElement('section');
    blockRoot.id = 'tvUniversalBlocks';
    blockRoot.setAttribute('data-tv-universal-blocks', 'true');
    blockRoot.setAttribute('aria-label', 'Nội dung bổ sung');
    var footer = document.body.querySelector('footer');
    if (footer && footer.parentNode) footer.parentNode.insertBefore(blockRoot, footer);
    else document.body.appendChild(blockRoot);
    return blockRoot;
  }

  function renderBlocks() {
    var root = ensureBlockRoot();
    root.replaceChildren();
    state.blocks.slice(0, 24).forEach(function (block, index) {
      var rendered = renderBlock(block, index, state.blocks.length);
      if (rendered) root.appendChild(rendered);
    });
    root.hidden = !root.children.length && !ADMIN_PREVIEW;
    ensureDropZone();
  }

  function ensureDropZone() {
    if (!ADMIN_PREVIEW) return;
    if (!dropZone) {
      dropZone = document.createElement('div');
      dropZone.id = 'tvUniversalDropZone';
      dropZone.setAttribute('data-tv-universal-ui', 'true');
      dropZone.tabIndex = 0;
      dropZone.textContent = 'Kéo mẫu nội dung vào đây';
      dropZone.addEventListener('dragover', function (event) {
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
        dropZone.classList.add('is-active');
      });
      dropZone.addEventListener('dragleave', function () { dropZone.classList.remove('is-active'); });
      dropZone.addEventListener('drop', function (event) {
        event.preventDefault();
        dropZone.classList.remove('is-active');
        var value = activeTemplate || (event.dataTransfer ? event.dataTransfer.getData('text/plain') : '');
        if (BLOCK_TEMPLATES.indexOf(value) >= 0) post({ type: 'tv-site-admin-add-block', templateKey: value, anchor: 'page-end' });
      });
      ensureBlockRoot().appendChild(dropZone);
    } else if (dropZone.parentNode !== blockRoot) {
      blockRoot.appendChild(dropZone);
    }
    dropZone.hidden = !activeTemplate;
  }

  function handleBlockInput(event) {
    var node = event.target.closest && event.target.closest('[data-tv-block-field]');
    if (!ADMIN_PREVIEW || !node) return;
    var block = node.closest('[data-tv-block-id]');
    if (!block) return;
    var field = node.getAttribute('data-tv-block-field') || '';
    var value = String(node.innerText || node.textContent || '').replace(/\u0000/g, '');
    var limits = { eyebrow: 100, title: 180, body: 1200, buttonLabel: 80 };
    post({
      type: 'tv-site-admin-update-block',
      id: block.getAttribute('data-tv-block-id') || '',
      field: field,
      value: value.slice(0, limits[field] || 180)
    });
  }

  function handleClick(event) {
    if (!ADMIN_PREVIEW || !event.target || !event.target.closest) return;
    var action = event.target.closest('[data-action]');
    if (action) {
      event.preventDefault();
      event.stopPropagation();
      var actionBlock = action.closest('[data-tv-block-id]');
      var id = actionBlock ? actionBlock.getAttribute('data-tv-block-id') : '';
      var name = action.getAttribute('data-action');
      if (name === 'delete') post({ type: 'tv-site-admin-remove-block', id: id });
      else post({ type: 'tv-site-admin-move-block', id: id, direction: name === 'up' ? 'up' : 'down' });
      return;
    }
    var blockMediaNode = event.target.closest('[data-tv-block-media-key]');
    if (blockMediaNode) {
      event.preventDefault();
      event.stopPropagation();
      selectMedia(blockMediaNode);
      return;
    }
    var media = event.target.closest('[data-tv-media-key]');
    if (media) {
      event.preventDefault();
      event.stopPropagation();
      selectMedia(media);
      return;
    }
    var editor = event.target.closest('[data-tv-node-key]');
    if (editor) {
      var link = associatedLink(editor);
      var button = editor.closest('button');
      if (link || button || editor.tagName === 'INPUT' || editor.tagName === 'TEXTAREA') {
        event.preventDefault();
      }
      openToolbar(editor);
      post({ type: 'tv-site-admin-select-field', key: 'page.overrides' });
      if (button || editor.tagName === 'INPUT' || editor.tagName === 'TEXTAREA') {
        event.stopPropagation();
      }
      return;
    }
    if (event.target.closest('a[href],button')) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  function handleInput(event) {
    if (!ADMIN_PREVIEW || !event.target || !event.target.closest) return;
    var blockFieldNode = event.target.closest('[data-tv-block-field]');
    if (blockFieldNode) {
      handleBlockInput(event);
      return;
    }
    var node = event.target.closest('[data-tv-node-key]');
    if (!node || node.tagName === 'INPUT' || node.tagName === 'TEXTAREA') return;
    updateNodeState(node, { text: editableValue(node).slice(0, 5000) });
  }

  function handleKeydown(event) {
    if (!ADMIN_PREVIEW || !event.target || !event.target.closest) return;
    if (event.key === 'Enter' && event.target.closest('a[contenteditable],button[contenteditable],[data-tv-block-field="buttonLabel"]')) {
      event.preventDefault();
      event.target.blur();
    }
  }

  function handlePaste(event) {
    var editor = ADMIN_PREVIEW && event.target && event.target.closest
      ? event.target.closest('[contenteditable][data-tv-node-key], [contenteditable][data-tv-block-field]')
      : null;
    if (!editor) return;
    event.preventDefault();
    var text = (event.clipboardData || window.clipboardData).getData('text/plain');
    document.execCommand('insertText', false, text);
  }

  function installStyles() {
    if (document.getElementById('tvUniversalSiteAdminStyles')) return;
    var style = document.createElement('style');
    style.id = 'tvUniversalSiteAdminStyles';
    style.textContent = [
      '#tvUniversalBlocks{box-sizing:border-box;width:100%;background:#f7f4eb;padding:40px clamp(18px,5vw,72px);color:#123f34;font-family:inherit}',
      '#tvUniversalBlocks[hidden]{display:none!important}.tv-u-block{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(24px,5vw,72px);align-items:center;max-width:1180px;margin:0 auto 28px;border-radius:28px;background:#fff;padding:clamp(24px,5vw,62px);box-shadow:0 16px 50px rgba(10,62,49,.09);overflow:visible}',
      '.tv-u-block-image_banner{display:block}.tv-u-block-image_banner .tv-u-block-media{min-height:360px}.tv-u-block-gallery{grid-template-columns:1fr 1fr}.tv-u-block-gallery .tv-u-block-copy{grid-column:1/-1;grid-row:1}.tv-u-block-gallery .tv-u-block-media{grid-row:2}.tv-u-block-cta,.tv-u-block-testimonial{display:block;text-align:center;background:#0b614e;color:#fff}.tv-u-block-testimonial{background:#fff8df;color:#143f35}',
      '.tv-u-block-media{min-height:300px;border-radius:22px;background:#e6efe9 center/cover no-repeat}.tv-u-block video.tv-u-block-media{display:block;width:100%;object-fit:cover}.tv-u-block-copy>[data-tv-block-field="eyebrow"]{display:block;margin-bottom:12px;font-weight:800;letter-spacing:.12em;color:#b47a10}.tv-u-block-copy h2{margin:0 0 16px;font-size:clamp(30px,4vw,54px);line-height:1.08}.tv-u-block-copy p{font-size:clamp(17px,2vw,21px);line-height:1.7;white-space:pre-line}.tv-u-block-button{display:inline-flex;margin-top:18px;border-radius:999px;background:#e9ad31;padding:14px 24px;color:#153d33!important;font-weight:800;text-decoration:none}',
      '.tv-u-block-actions{position:absolute;z-index:20;top:12px;right:12px;display:flex;gap:5px;border-radius:999px;background:#064b3c;padding:5px}.tv-u-block-actions button{width:34px;height:34px;border:0;border-radius:50%;background:rgba(255,255,255,.12);color:#fff;font-size:18px;cursor:pointer}.tv-u-block-actions button:disabled{opacity:.35}',
      '#tvUniversalDropZone{display:grid;min-height:88px;max-width:1180px;margin:12px auto;border:2px dashed #d6a22e;border-radius:18px;place-items:center;background:#fff8d9;color:#735515;font-weight:800;cursor:copy}#tvUniversalDropZone[hidden]{display:none!important}#tvUniversalDropZone.is-active{border-color:#08705a;background:#dcf6eb;color:#075443}',
      'html[data-tv-universal-admin="true"] [data-tv-node-key]{outline:2px solid transparent!important;outline-offset:3px;cursor:text!important;transition:outline-color .14s,background .14s}html[data-tv-universal-admin="true"] [data-tv-node-key]:hover{outline-color:#e6ac2e!important;background:rgba(255,245,205,.28)!important}html[data-tv-universal-admin="true"] [data-tv-node-key]:focus{outline-color:#08705a!important;background:rgba(220,246,235,.32)!important;caret-color:#075443!important}',
      'html[data-tv-universal-admin="true"] [data-tv-media-key],html[data-tv-universal-admin="true"] [data-tv-block-media-key]{outline:2px dashed rgba(230,172,46,.9)!important;outline-offset:4px;cursor:pointer!important}html[data-tv-universal-admin="true"] [data-tv-media-key]:hover,html[data-tv-universal-admin="true"] [data-tv-block-media-key]:hover,html[data-tv-universal-admin="true"] [data-tv-media-selected]{outline:4px solid #08705a!important;filter:brightness(.96)}',
      '#tvUniversalTextToolbar{position:fixed;z-index:2147483646;left:50%;bottom:14px;display:none;grid-template-columns:auto auto;gap:8px;align-items:end;width:auto;max-width:calc(100vw - 24px);transform:translateX(-50%);border:1px solid #dce5e1;border-radius:14px;background:rgba(255,255,255,.97);padding:9px;color:#183f35;box-shadow:0 16px 44px rgba(15,42,34,.2);font:600 12px/1.3 system-ui,sans-serif;backdrop-filter:blur(14px)}#tvUniversalTextToolbar.is-open{display:grid}#tvUniversalTextToolbar.has-fields{grid-template-columns:auto minmax(190px,1fr) minmax(220px,1fr) auto;width:min(760px,calc(100vw - 24px))}#tvUniversalTextToolbar [hidden]{display:none!important}.tv-u-toolbar-title{align-self:center;min-width:145px;padding:0 5px}.tv-u-toolbar-title strong,.tv-u-toolbar-title span{display:block}.tv-u-toolbar-title strong{font-size:12px}.tv-u-toolbar-title span{margin-top:2px;color:#71837c;font-size:9px;font-weight:600}.tv-u-toolbar-title+button{margin-left:4px}#tvUniversalTextToolbar label span{display:block;margin:0 0 4px;color:#71837c;font-size:9px;font-weight:700}#tvUniversalTextToolbar input{box-sizing:border-box;width:100%;height:36px;border:1px solid #d8e2dd;border-radius:9px;outline:0;background:#f9fbfa;padding:0 10px;color:#163e34;font:600 11px system-ui,sans-serif}#tvUniversalTextToolbar input:focus{border-color:#3e9a7e;box-shadow:0 0 0 3px rgba(62,154,126,.12);background:#fff}#tvUniversalTextToolbar button{width:36px;height:36px;border:1px solid #dce5e1;border-radius:9px;background:#f3f6f4;color:#456159;font-size:21px;line-height:1;cursor:pointer}',
      '@media(max-width:760px){.tv-u-block,.tv-u-block-gallery{grid-template-columns:1fr;padding:24px;border-radius:20px}.tv-u-block-gallery .tv-u-block-copy,.tv-u-block-gallery .tv-u-block-media{grid-column:auto;grid-row:auto}.tv-u-block-media{min-height:220px}#tvUniversalTextToolbar{bottom:8px;max-width:calc(100vw - 16px);max-height:42vh;overflow:auto;border-radius:12px}#tvUniversalTextToolbar.has-fields{grid-template-columns:minmax(0,1fr) auto;width:calc(100vw - 16px)}.tv-u-toolbar-title{min-width:0}#tvUniversalTextToolbar label{grid-column:1/-1}#tvUniversalTextToolbar>button{grid-column:2;grid-row:1}#tvUniversalTextToolbar input{height:34px}}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function handleMessage(event) {
    if (!ADMIN_PREVIEW || event.origin !== ADMIN_ORIGIN || event.source !== window.parent) return;
    var message = event.data;
    if (!isRecord(message) || message.channel !== ADMIN_CHANNEL) return;
    if (message.type === 'tv-site-admin-preview' && isRecord(message.payload)) {
      applyPayload(message.payload);
      post({ type: 'tv-site-admin-preview-updated' });
      return;
    }
    if (message.type === 'tv-site-admin-template-drag') {
      activeTemplate = BLOCK_TEMPLATES.indexOf(String(message.templateKey || '')) >= 0 ? String(message.templateKey) : '';
      ensureDropZone();
      return;
    }
    if (message.type === 'tv-site-admin-ack' && message.ok === false) {
      window.alert(message.message || 'Vùng nội dung này chưa thể chỉnh sửa.');
    }
  }

  function loadPublishedContent() {
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timeout = controller ? window.setTimeout(function () { controller.abort(); }, 6500) : 0;
    fetch(ENDPOINT, {
      headers: { Accept: 'application/json' },
      credentials: 'omit',
      cache: 'no-cache',
      signal: controller ? controller.signal : undefined
    }).then(function (response) {
      if (!response.ok) throw new Error('site_content_unavailable');
      return response.json();
    }).then(function (payload) {
      applyPayload(payload);
    }).catch(function () {
      discover();
      renderBlocks();
    }).finally(function () {
      if (timeout) window.clearTimeout(timeout);
    });
  }

  function start() {
    installStyles();
    if (ADMIN_PREVIEW) {
      document.documentElement.setAttribute('data-tv-universal-admin', 'true');
      ensureToolbar();
      ensureMediaToolbar();
      document.addEventListener('click', handleClick, true);
      document.addEventListener('submit', function (event) { event.preventDefault(); }, true);
      document.addEventListener('input', handleInput, true);
      document.addEventListener('keydown', handleKeydown, true);
      document.addEventListener('paste', handlePaste, true);
      window.addEventListener('message', handleMessage);
    }
    discover();
    renderBlocks();
    if (typeof MutationObserver === 'function') {
      observer = new MutationObserver(function (mutations) {
        var relevant = mutations.some(function (mutation) {
          return !isBridgeUi(mutation.target);
        });
        if (relevant) scheduleDiscovery();
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
    post({ type: 'tv-site-admin-ready' });
    loadPublishedContent();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
