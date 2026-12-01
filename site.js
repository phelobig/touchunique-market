(function () {
  'use strict';

  var DATA = window.TU_MARKET_DATA || {};
  var PCFG = window.TU_PAYMENT_CONFIG || {};
  var WHATSAPP = (PCFG.whatsapp) || 'https://wa.me/22655041530';
  var PHONE = (PCFG.phone) || '+226 55 04 15 30';

  var prefersReduced = false;
  try { prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { prefersReduced = false; }

  // ---------- Helpers ----------
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') node.className = attrs[k];
      else if (k === 'html') node.innerHTML = attrs[k];
      else if (k === 'text') node.textContent = attrs[k];
      else if (k === 'on') { /* noop */ }
      else node.setAttribute(k, attrs[k]);
    });
    if (children) children.forEach(function (c) { if (c) node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return node;
  }
  function waLink(text) { return WHATSAPP + '?text=' + encodeURIComponent(text || 'Bonjour Touch Unique.'); }
  function productByKey(key) {
    return (DATA.products || []).filter(function (p) { return p.key === key; })[0];
  }
  function packByKey(key) {
    return (DATA.packs || []).filter(function (p) { return p.key === key; })[0];
  }
  function formationByKey(key) {
    return (DATA.formations || []).filter(function (f) { return f.key === key; })[0];
  }
  function money(n) { return (n || 0).toLocaleString('fr-FR').replace(/\u202f/g, ' ') + ' FCFA'; }

  function genCode() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var out = 'TU-';
    if (window.crypto && window.crypto.getRandomValues) {
      var buf = new Uint8Array(6);
      window.crypto.getRandomValues(buf);
      for (var i = 0; i < 6; i++) out += chars[buf[i] % chars.length];
    } else {
      for (var j = 0; j < 6; j++) out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  }

  // ---------- Scroll progress ----------
  var progressBar = $('#scroll-progress');
  function updateProgress() {
    if (!progressBar) return;
    var h = document.documentElement;
    var scrolled = (h.scrollTop || document.body.scrollTop);
    var total = (h.scrollHeight - h.clientHeight) || 1;
    progressBar.style.width = (scrolled / total * 100) + '%';
  }
  window.addEventListener('scroll', updateProgress, { passive: true });
  updateProgress();

  // ---------- Reveal on scroll ----------
  if (!prefersReduced && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); } });
    }, { threshold: 0.08 });
    $$('.section').forEach(function (s) { io.observe(s); });
  } else {
    $$('.section').forEach(function (s) { s.classList.add('visible'); });
  }

  // ---------- Header scroll style ----------
  var header = $('.glass-nav');
  if (header) {
    window.addEventListener('scroll', function () {
      if (window.scrollY > 50) {
        header.style.background = 'rgba(255,255,255,.96)';
        header.style.padding = '12px 0';
        header.style.boxShadow = '0 10px 30px rgba(0,0,0,.05)';
      } else {
        header.style.background = 'rgba(255,255,255,.85)';
        header.style.padding = '18px 0';
        header.style.boxShadow = 'none';
      }
    }, { passive: true });
  }

  // ---------- Mobile menu ----------
  var menuBtn = $('#menu-btn');
  var mainNav = $('#main-nav');
  if (menuBtn && mainNav) {
    menuBtn.addEventListener('click', function () {
      var open = mainNav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.classList.toggle('no-scroll', open);
    });
    $$('#main-nav a').forEach(function (a) {
      a.addEventListener('click', function () {
        mainNav.classList.remove('open');
        menuBtn.setAttribute('aria-expanded', 'false');
        document.body.classList.remove('no-scroll');
      });
    });
  }

  // ---------- Smooth anchors ----------
  $$('a[href^="#"]').forEach(function (anchor) {
    anchor.addEventListener('click', function (e) {
      var targetId = this.getAttribute('href');
      if (!targetId || targetId === '#') return;
      var target = document.querySelector(targetId);
      if (target) {
        e.preventDefault();
        var pd = $('#productDetailModal');
        var fd = $('#formationDetailModal');
        if (pd && pd.classList.contains('active')) pd.classList.remove('active');
        if (fd && fd.classList.contains('active')) fd.classList.remove('active');
        document.body.classList.remove('modal-open');
        document.body.style.overflow = '';
        window.scrollTo({ top: target.offsetTop - 85, behavior: prefersReduced ? 'auto' : 'smooth' });
      }
    });
  });

  // ---------- Category tabs ----------
  var catTabs = $$('.cat-tab-btn');
  var productCards = $$('.product-card');
  catTabs.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var cat = btn.getAttribute('data-category');
      catTabs.forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      productCards.forEach(function (card) {
        var key = card.getAttribute('data-product-key');
        var p = productByKey(key);
        var show = (cat === 'all') || (cat === 'photoshop' && p && p.swClass === 'ps-tag') || (cat === 'premiere' && p && p.swClass === 'pr-tag');
        card.style.display = show ? '' : 'none';
      });
    });
  });

  // ---------- Product detail modal ----------
  var pdModal = $('#productDetailModal');
  var pdTitle = $('#pdTitle');
  var pdSoftware = $('#pdSoftware');
  var pdPrice = $('#pdPrice');
  var pdDesc = $('#pdDesc');
  var pdBullets = $('#pdBullets');
  var pdExtLink = $('#pdExtLink');
  var pdBuyBtn = $('#pdBuyBtn');
  var pdIframe = $('#pdIframe');
  var pdLoader = $('#pdLoader');
  var closePdBtn = $('#closeProductDetailModal');
  var currentOpenCard = null;

  function openProductDetailModal(card) {
    if (!pdModal || !card) return;
    var key = card.getAttribute('data-product-key');
    var data = productByKey(key);
    if (!data) return;
    currentOpenCard = card;
    if (pdTitle) pdTitle.textContent = data.name;
    if (pdSoftware) {
      pdSoftware.textContent = data.software;
      pdSoftware.className = 'pack-col-tag ' + data.swClass;
    }
    if (pdPrice) pdPrice.textContent = data.priceText;
    if (pdDesc) pdDesc.textContent = data.desc;
    if (pdBullets) {
      pdBullets.innerHTML = '';
      (data.bullets || []).forEach(function (b) {
        var li = document.createElement('li');
        li.textContent = b;
        pdBullets.appendChild(li);
      });
    }
    if (pdExtLink) pdExtLink.href = data.zip || '#';
    if (pdBuyBtn) pdBuyBtn.textContent = '⚡ Commander';
    if (pdLoader) pdLoader.classList.remove('hidden');
    if (pdIframe) pdIframe.src = 'about:blank';
    pdModal.classList.add('active');
    pdModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    document.body.style.overflow = 'hidden';
  }
  function closeProductDetailModal() {
    if (!pdModal) return;
    pdModal.classList.remove('active');
    pdModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    document.body.style.overflow = '';
    if (pdIframe) pdIframe.src = 'about:blank';
    if (pdLoader) pdLoader.classList.add('hidden');
  }
  $$('.open-product-detail').forEach(function (el) {
    el.addEventListener('click', function (e) {
      e.preventDefault();
      var card = this.closest('.product-card');
      openProductDetailModal(card);
    });
  });
  if (closePdBtn) closePdBtn.addEventListener('click', closeProductDetailModal);
  if (pdModal) {
    pdModal.addEventListener('click', function (e) { if (e.target === pdModal) closeProductDetailModal(); });
  }
  if (pdBuyBtn) {
    pdBuyBtn.addEventListener('click', function () {
      var cardToBuy = currentOpenCard;
      closeProductDetailModal();
      if (cardToBuy) {
        var buyBtn = cardToBuy.querySelector('.show-chariow');
        if (buyBtn) buyBtn.click();
      }
    });
  }

  // ---------- Chariow wiring ----------
  function chariowUrl(kind, key) {
    var cfg = PCFG || {};
    var store = (cfg.storeDomain || '').trim();
    var obj = null;
    if (kind === 'product') obj = cfg.products && cfg.products[key];
    else if (kind === 'pack') obj = cfg.packs && cfg.packs[key];
    else if (kind === 'formation') obj = cfg.formations && cfg.formations[key];
    if (obj && obj.url) return obj.url;
    if (obj && obj.productId && store) return 'https://' + store + '/widget/' + obj.productId + '/checkout';
    return '';
  }
  function wireChariowButtons() {
    // product buy buttons
    $$('.show-chariow').forEach(function (btn) {
      var card = btn.closest('.product-card');
      var key = card ? card.getAttribute('data-product-key') : null;
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        var url = chariowUrl('product', key);
        if (!url) { alert('Paiement Chariow à configurer : renseignez le domaine boutique et l’ID produit dans assets/payment-config.js (voir PAYMENT-SETUP.md).'); return; }
        window.open(url, '_blank', 'noopener');
      });
    });
    // packs
    [
      { sel: '.show-bundle-chariow', key: 'pack-design', kind: 'pack' },
      { sel: '.show-bundle-video-chariow', key: 'pack-video', kind: 'pack' },
      { sel: '.show-mega-bundle-chariow', key: 'mega-bundle', kind: 'pack' }
    ].forEach(function (m) {
      $$(m.sel).forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.preventDefault();
          var url = chariowUrl(m.kind, m.key);
          if (!url) { alert('Paiement Chariow à configurer : renseignez le domaine boutique et l’ID produit dans assets/payment-config.js (voir PAYMENT-SETUP.md).'); return; }
          window.open(url, '_blank', 'noopener');
        });
      });
    });
    // formation
    $$('.show-formation-chariow').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        // default masterclass
        var key = btn.getAttribute('data-formation-key') || 'masterclass-ia';
        var url = chariowUrl('formation', key);
        if (!url) { alert('Paiement Chariow à configurer : renseignez le domaine boutique et l’ID produit dans assets/payment-config.js (voir PAYMENT-SETUP.md).'); return; }
        window.open(url, '_blank', 'noopener');
      });
    });
    // disable chariow buttons visually if not configured
    function disableIfEmpty(btn, url) {
      if (!url) {
        btn.classList.add('disabled-chariow');
        btn.setAttribute('aria-disabled', 'true');
        btn.title = 'Lien Chariow à configurer';
      }
    }
    $$('.show-chariow').forEach(function (btn) {
      var card = btn.closest('.product-card');
      var key = card ? card.getAttribute('data-product-key') : null;
      if (!chariowUrl('product', key)) disableIfEmpty(btn, '');
    });
  }
  wireChariowButtons();

  // ---------- Promo popup ----------
  var popup = $('#promoPopup');
  var popupClose = $('#promoPopupClose');
  var popupPrev = $('#promoPopupPrev');
  var popupNext = $('#promoPopupNext');
  var popupSlides = $$('.promo-slide');
  var popupIndex = 0;
  function showPopupSlide(i) {
    popupIndex = (i + popupSlides.length) % popupSlides.length;
    popupSlides.forEach(function (s, idx) { s.classList.toggle('active', idx === popupIndex); });
  }
  function openPopup() {
    if (!popup) return;
    if (localStorage.getItem('tu_market_popup_closed_v1') === '1') return;
    popup.classList.add('active');
    document.body.classList.add('modal-open');
    document.body.style.overflow = 'hidden';
  }
  function closePopup() {
    if (!popup) return;
    popup.classList.remove('active');
    document.body.classList.remove('modal-open');
    document.body.style.overflow = '';
    localStorage.setItem('tu_market_popup_closed_v1', '1');
  }
  if (popupClose) popupClose.addEventListener('click', closePopup);
  if (popupPrev) popupPrev.addEventListener('click', function () { showPopupSlide(popupIndex - 1); });
  if (popupNext) popupNext.addEventListener('click', function () { showPopupSlide(popupIndex + 1); });
  if (popup) {
    popup.addEventListener('click', function (e) { if (e.target === popup) closePopup(); });
  }
  if (!prefersReduced) {
    setTimeout(openPopup, 8000);
  }

  // ---------- Formation modal (iframe masterclass) ----------
  var formationModal = $('#formationDetailModal');
  var closeFormationBtn = $('#closeFormationDetailModal');
  var formationIframe = $('#formationModalIframe');
  var formationLoader = $('#formationModalLoader');
  var FORMATION_URL = 'https://master-class---ia-montage-voideo.pages.dev/';
  function openFormationDetailModal() {
    if (!formationModal) return;
    if (formationLoader) formationLoader.classList.remove('hidden');
    if (formationIframe && (!formationIframe.src || formationIframe.src === 'about:blank' || !formationIframe.src.includes('master-class'))) {
      formationIframe.src = FORMATION_URL;
    }
    formationModal.classList.add('active');
    formationModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    document.body.style.overflow = 'hidden';
  }
  function closeFormationDetailModal() {
    if (!formationModal) return;
    formationModal.classList.remove('active');
    formationModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    document.body.style.overflow = '';
    if (formationIframe) formationIframe.src = 'about:blank';
  }
  $$('.open-formation-modal').forEach(function (el) {
    el.addEventListener('click', function (e) { e.preventDefault(); openFormationDetailModal(); });
  });
  if (closeFormationBtn) closeFormationBtn.addEventListener('click', closeFormationDetailModal);
  if (formationModal) {
    formationModal.addEventListener('click', function (e) { if (e.target === formationModal) closeFormationDetailModal(); });
  }
  if (formationIframe && formationLoader) {
    formationIframe.addEventListener('load', function () {
      if (formationIframe.src && formationIframe.src !== 'about:blank') formationLoader.classList.add('hidden');
    });
  }

  // ---------- FAQ accordion ----------
  $$('.faq-item').forEach(function (item) {
    var q = item.querySelector('.faq-q');
    var a = item.querySelector('.faq-a');
    if (!q || !a) return;
    a.style.display = 'none';
    q.addEventListener('click', function () {
      var open = item.classList.toggle('open');
      a.style.display = open ? 'block' : 'none';
      q.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    q.setAttribute('aria-expanded', 'false');
  });

  // ---------- Payment form ----------
  var payForm = $('#paymentForm');
  var payResult = $('#paymentResult');
  var payCodeEl = $('#paymentCode');
  var payCopyBtn = $('#paymentCopyBtn');
  var payWaBtn = $('#paymentWaBtn');
  var payProduct = $('#payProduct');
  var payAmount = $('#payAmount');

  function fillProductsSelect() {
    if (!payProduct) return;
    var html = '<option value="">— Choisir un produit / une formation —</option>';
    (DATA.products || []).forEach(function (p) {
      html += '<option value="product:' + p.key + '" data-price="' + p.price + '">' + p.name + ' — ' + p.priceText + '</option>';
    });
    (DATA.packs || []).forEach(function (pk) {
      html += '<option value="pack:' + pk.key + '" data-price="' + pk.price + '">' + pk.name + ' — ' + pk.priceText + '</option>';
    });
    (DATA.formations || []).forEach(function (f) {
      if (f.price === 0) return;
      html += '<option value="formation:' + f.key + '" data-price="' + f.price + '">' + f.name + ' — ' + f.priceText + '</option>';
    });
    payProduct.innerHTML = html;
  }
  fillProductsSelect();

  if (payProduct && payAmount) {
    payProduct.addEventListener('change', function () {
      var opt = payProduct.options[payProduct.selectedIndex];
      var price = opt ? opt.getAttribute('data-price') : '';
      if (price) payAmount.value = price;
    });
  }

  // formation "Ajouter à ma commande"
  $$('.formation-order-btn').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      var key = btn.getAttribute('data-formation-key');
      var f = formationByKey(key);
      if (!f) return;
      if (payProduct) {
        // try to match by value
        var val = 'formation:' + key;
        for (var i = 0; i < payProduct.options.length; i++) {
          if (payProduct.options[i].value === val) { payProduct.selectedIndex = i; break; }
        }
      }
      if (payAmount && f.price) payAmount.value = f.price;
      var section = $('#commande');
      if (section) window.scrollTo({ top: section.offsetTop - 85, behavior: prefersReduced ? 'auto' : 'smooth' });
    });
  });

  if (payForm) {
    payForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = ($('#payName') || {}).value || '';
      var phone = ($('#payPhone') || {}).value || '';
      var email = ($('#payEmail') || {}).value || '';
      var productVal = payProduct ? payProduct.value : '';
      var method = ($('#payMethod') || {}).value || '';
      var amount = payAmount ? payAmount.value : '';
      var tx = ($('#payTx') || {}).value || '';
      if (!name || !phone || !productVal || !method) {
        alert('Merci de remplir au minimum votre nom, votre WhatsApp, le produit et le moyen de paiement.');
        return;
      }
      var parts = productVal.split(':');
      var kind = parts[0];
      var key = parts.slice(1).join(':');
      var item = null;
      if (kind === 'product') item = productByKey(key);
      else if (kind === 'pack') item = packByKey(key);
      else if (kind === 'formation') item = formationByKey(key);
      var itemName = item ? item.name : key;
      var code = genCode();
      if (payCodeEl) payCodeEl.textContent = code;
      if (payResult) payResult.classList.remove('hidden');

      var msg = 'Bonjour Touch Unique, je commande : ' + itemName +
        ' — Montant : ' + (amount || '') + ' FCFA' +
        ' — Moyen de paiement : ' + method +
        (tx ? ' — ID transaction : ' + tx : '') +
        ' — Code de commande : ' + code +
        ' — Nom : ' + name +
        ' — WhatsApp : ' + phone +
        (email ? ' — E-mail : ' + email : '') +
        '. J’ai effectué le dépôt, voici la capture.';
      var url = WHATSAPP + '?text=' + encodeURIComponent(msg);
      if (payWaBtn) {
        payWaBtn.href = url;
        payWaBtn.textContent = 'Envoyer la capture sur WhatsApp';
      }
      // open WhatsApp in new tab to attach screenshot
      try { window.open(url, '_blank', 'noopener'); } catch (err) { /* ignore */ }
    });
  }
  if (payCopyBtn && payCodeEl) {
    payCopyBtn.addEventListener('click', function () {
      var txt = payCodeEl.textContent || '';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () {
          payCopyBtn.textContent = 'Copié ✓';
          setTimeout(function () { payCopyBtn.textContent = 'Copier le code'; }, 1800);
        });
      } else {
        var ta = document.createElement('textarea');
        ta.value = txt; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch (e) { }
        document.body.removeChild(ta);
        payCopyBtn.textContent = 'Copié ✓';
        setTimeout(function () { payCopyBtn.textContent = 'Copier le code'; }, 1800);
      }
    });
  }

  // ---------- ESC close modals ----------
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closeProductDetailModal();
      closeFormationDetailModal();
      if (popup && popup.classList.contains('active')) closePopup();
    }
  });
})();