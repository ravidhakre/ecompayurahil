(function () {
  'use strict';

  const AG = window.AG;
  const slug = decodeURIComponent(window.location.pathname.split('/').filter(Boolean).pop() || '');
  const $ = (id) => document.getElementById(id);

  let product = null;
  let gallery = [];
  let galleryIndex = 0;
  let qty = 1;

  const DIGITAL_REVIEWS = [
    {
      name: 'Ananya S.',
      city: 'Agra',
      initials: 'AS',
      text: 'I received the PDF instantly and the download quality is excellent. The 300 DPI line art printed crisp and clear at home on A4 sheets.',
    },
    {
      name: 'Rohit K.',
      city: 'Pune',
      initials: 'RK',
      text: 'Loved how quick the access was. I printed a few pages right away and it’s great to know I can reprint my favourite pages anytime.',
    },
    {
      name: 'Meera P.',
      city: 'Mumbai',
      initials: 'MP',
      text: 'Beautiful designs and very clean printable pages. The instant PDF delivery made it super convenient, and the print quality looks professional.',
    },
  ];

  function isPhysical() {
    return Boolean(product && (product.is_physical || product.product_type === 'physical'));
  }

  function err(message) {
    const container = document.querySelector('main .container');
    if (!container) return;
    container.innerHTML = `
      <div class="empty-state" style="margin:60px 0">
        <div style="font-size:48px;margin-bottom:12px">🎨</div>
        <h2>We lost that page</h2>
        <p>${AG.esc(message)}</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
          <a class="btn btn-ink" href="/shop">Browse the shop</a>
          <a class="btn btn-outline" href="/">Back home</a>
        </div>
      </div>`;
  }

  function pad(num) {
    return String(num).padStart(4, '0');
  }

  function categorySlug(name) {
    return String(name || '')
      .toLowerCase()
      .replace(/&/g, 'and')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function renderGallery() {
    const mainImage = $('mainImage');
    const thumbRow = $('thumbRow');
    const mainImg = mainImage.querySelector('img');
    const physical = isPhysical();

    mainImage.classList.toggle('is-physical', physical);
    mainImg.src = gallery[0].src;
    mainImg.alt = gallery[0].alt;
    mainImg.decoding = 'async';
    mainImg.setAttribute('fetchpriority', 'high');
    mainImg.removeAttribute('style');
    mainImage.querySelector('.img-tag').textContent = gallery[0].label;

    thumbRow.innerHTML = gallery
      .map(
        (item, index) => `
        <button type="button" class="thumb ${physical ? 'is-physical' : ''} ${index === 0 ? 'active' : ''}" data-gallery-index="${index}" aria-label="View ${AG.esc(item.label)}">
          <img src="${AG.esc(item.src)}" alt="${AG.esc(item.alt)}" loading="lazy" decoding="async">
        </button>`
      )
      .join('');

    thumbRow.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-gallery-index]');
      if (!btn) return;
      selectGallery(Number(btn.dataset.galleryIndex));
    });

    mainImage.addEventListener('click', () => openLightbox(galleryIndex));
    mainImage.style.cursor = 'zoom-in';

    const noteSpan = $('galleryNote') && $('galleryNote').querySelector('span');
    if (noteSpan && physical) {
      noteSpan.textContent = 'Click any photo to view it full size. Official product gallery.';
    }
  }

  function selectGallery(index) {
    if (!gallery[index]) return;
    galleryIndex = index;
    const mainImage = $('mainImage');
    mainImage.querySelector('img').src = gallery[index].src;
    mainImage.querySelector('img').alt = gallery[index].alt;
    mainImage.querySelector('.img-tag').textContent = gallery[index].label;
    document.querySelectorAll('.thumb').forEach((thumb, i) => {
      thumb.classList.toggle('active', i === index);
    });
  }

  function openLightbox(index) {
    galleryIndex = Math.max(0, Math.min(gallery.length - 1, Number(index) || 0));
    const box = $('lightbox');
    box.hidden = false;
    document.body.classList.add('no-scroll');
    updateLightbox();
  }

  function openLightboxUrl(src, caption) {
    const existing = gallery.findIndex((item) => item.src === src);
    if (existing >= 0) {
      openLightbox(existing);
      return;
    }
    const box = $('lightbox');
    box.hidden = false;
    document.body.classList.add('no-scroll');
    $('lightboxImg').src = src;
    $('lightboxImg').alt = caption || product.title;
    $('lightboxCaption').textContent = caption || product.title;
  }

  function closeLightbox() {
    $('lightbox').hidden = true;
    document.body.classList.remove('no-scroll');
  }

  function updateLightbox() {
    const item = gallery[galleryIndex];
    if (!item) return;
    $('lightboxImg').src = item.src;
    $('lightboxImg').alt = item.alt;
    $('lightboxCaption').textContent = item.label;
  }

  function shiftLightbox(delta) {
    galleryIndex = (galleryIndex + delta + gallery.length) % gallery.length;
    updateLightbox();
  }

  function renderPhysicalDetails() {
    const d = product.details || {};
    const taxNote = $('taxNote');
    if (taxNote) {
      taxNote.textContent = 'Inclusive of all taxes · Express Delivery · Free Shipping (5–7 Business Days)';
    }

    const highlightsEl = $('detailHighlights');
    if (highlightsEl && Array.isArray(d.highlights) && d.highlights.length) {
      highlightsEl.innerHTML = d.highlights
        .map(
          (h) => `
          <div class="highlight">
            <span class="hi-icon" aria-hidden="true">${AG.esc(h.icon || '✦')}</span>
            <div><span>${AG.esc(h.label)}</span><strong>${AG.esc(h.value)}</strong></div>
          </div>`
        )
        .join('');
    }

    const digitalCallout = $('digitalNoteCallout');
    if (digitalCallout) digitalCallout.hidden = true;

    const pincodeBox = $('physicalPincodeBox');
    if (pincodeBox) pincodeBox.hidden = false;

    const serviceRow = $('serviceRow');
    if (serviceRow) {
      serviceRow.innerHTML = `
        <span class="service-item">🚚 Express Delivery</span>
        <span class="service-item">📦 Free Shipping (5–7 Days)</span>
        <span class="service-item">↩ 7-Day Easy Returns</span>
        <span class="service-item">🔒 100% Secure PayU Checkout</span>`;
    }

    // Build product-specific accordions in the right column
    const acc = $('productAccordion');
    if (acc) {
      const blocks = [];
      if (Array.isArray(d.intro_bullets) && d.intro_bullets.length) {
        blocks.push(`
          <details open>
            <summary>Key highlights</summary>
            <div class="acc-body">
              <ul class="phys-bullet-list">
                ${d.intro_bullets.map((b) => `<li>${AG.esc(b)}</li>`).join('')}
              </ul>
            </div>
          </details>`);
      }

      if (Array.isArray(d.specs) && d.specs.length) {
        blocks.push(`
          <details>
            <summary>Technical specifications</summary>
            <div class="acc-body">
              <dl class="spec-mini-list">
                ${d.specs.map((s) => `<div><dt>${AG.esc(s.label)}</dt><dd>${AG.esc(s.value)}</dd></div>`).join('')}
              </dl>
            </div>
          </details>`);
      }

      blocks.push(`
        <details>
          <summary>Shipping &amp; 7-day returns</summary>
          <div class="acc-body">
            <p><strong>Free Express Shipping across India:</strong> Orders are carefully packed, quality-checked and dispatched promptly with doorstep delivery in <strong>5–7 business days</strong>.</p>
            <p><strong>7-Day Easy Returns:</strong> Covered under our <a href="/refund-cancellation" style="color:var(--accent);text-decoration:underline">Return, Refund &amp; Cancellation Policy</a> for damaged, defective or wrong items received.</p>
            <p><strong>100% Secure Checkout:</strong> Pay safely online via PayU (UPI, Credit/Debit Cards, NetBanking &amp; Wallets).</p>
          </div>
        </details>`);

      if (Array.isArray(d.faqs) && d.faqs.length) {
        blocks.push(`
          <details>
            <summary>Warranty &amp; FAQs</summary>
            <div class="acc-body">
              ${d.faqs
                .map((f) => `<p><strong>${AG.esc(f.q)}</strong><br>${AG.esc(f.a)}</p>`)
                .join('')}
            </div>
          </details>`);
      }

      acc.innerHTML = blocks.join('');
    }

    // Hide digital "Look inside 25 pages" and render rich Physical Product Showcase
    const insideSection = $('insideSection');
    if (insideSection) insideSection.hidden = true;

    const showcase = $('physicalShowcase');
    if (showcase) {
      showcase.hidden = false;
      const parts = [];

      if (d.intro_paragraph) {
        parts.push(`
          <div class="phys-overview-banner">
            <span class="eyebrow">${AG.esc(d.brand || 'Digital Pad')} · Overview</span>
            <h2>${AG.esc(d.subtitle || product.title)}</h2>
            <p>${AG.esc(d.intro_paragraph)}</p>
          </div>`);
      }

      if (d.whats_new && Array.isArray(d.whats_new.items)) {
        parts.push(`
          <div class="phys-block">
            <div class="inside-header" style="margin-bottom:24px">
              <div>
                <span class="eyebrow">${AG.esc(d.whats_new.eyebrow)}</span>
                <h2>${AG.esc(d.whats_new.heading)}</h2>
                <p>${AG.esc(d.whats_new.sub || '')}</p>
              </div>
            </div>
            <div class="phys-whatsnew-grid">
              ${d.whats_new.items
                .map(
                  (item, idx) => `
                  <article class="phys-whatsnew-card">
                    <span class="wn-num">0${idx + 1}</span>
                    <h3>${AG.esc(item.title)}</h3>
                    <p>${AG.esc(item.text)}</p>
                  </article>`
                )
                .join('')}
            </div>
          </div>`);
      }

      if (Array.isArray(d.feature_sections) && d.feature_sections.length) {
        parts.push(`
          <div class="phys-block">
            <div class="inside-header" style="margin-bottom:28px">
              <div>
                <span class="eyebrow">Built to perform</span>
                <h2>Designed down to every detail.</h2>
              </div>
            </div>
            <div class="phys-features">
              ${d.feature_sections
                .map(
                  (sec, idx) => `
                  <article class="phys-feature-row ${idx % 2 === 1 ? 'reverse' : ''}">
                    <div class="phys-feature-media">
                      <img src="${AG.esc(sec.image)}" alt="${AG.esc(sec.title)}" loading="lazy" decoding="async" data-zoom-src="${AG.esc(sec.image)}" data-zoom-label="${AG.esc(sec.title)}">
                    </div>
                    <div class="phys-feature-copy">
                      <span class="eyebrow">Feature 0${idx + 1}</span>
                      <h3>${AG.esc(sec.title)}</h3>
                      <p>${AG.esc(sec.body)}</p>
                      ${
                        Array.isArray(sec.bullets) && sec.bullets.length
                          ? `<ul class="phys-bullet-list">${sec.bullets.map((b) => `<li>${AG.esc(b)}</li>`).join('')}</ul>`
                          : ''
                      }
                    </div>
                  </article>`
                )
                .join('')}
            </div>
          </div>`);
      }

      if (Array.isArray(d.specs) && d.specs.length) {
        parts.push(`
          <div class="phys-block">
            <div class="inside-header" style="margin-bottom:22px">
              <div>
                <span class="eyebrow">Full details</span>
                <h2>Technical specifications.</h2>
              </div>
            </div>
            <div class="phys-specs-table">
              ${d.specs
                .map(
                  (s) => `
                  <div class="phys-spec-row">
                    <span class="phys-spec-label">${AG.esc(s.label)}</span>
                    <span class="phys-spec-val">${AG.esc(s.value)}</span>
                  </div>`
                )
                .join('')}
            </div>
          </div>`);
      }

      if (d.in_the_box && Array.isArray(d.in_the_box.items)) {
        parts.push(`
          <div class="phys-block">
            <div class="phys-box-card">
              <div class="phys-box-copy">
                <span class="eyebrow">Unbox experience</span>
                <h2>What’s in the box?</h2>
                <ul class="phys-bullet-list">
                  ${d.in_the_box.items.map((item) => `<li>${AG.esc(item)}</li>`).join('')}
                </ul>
                ${d.in_the_box.note ? `<p class="muted small" style="margin-top:14px">${AG.esc(d.in_the_box.note)}</p>` : ''}
              </div>
              ${
                d.in_the_box.image
                  ? `<div class="phys-box-media"><img src="${AG.esc(d.in_the_box.image)}" alt="What is in the box" loading="lazy" data-zoom-src="${AG.esc(d.in_the_box.image)}" data-zoom-label="What's in the box"></div>`
                  : ''
              }
            </div>
          </div>`);
      }

      if (Array.isArray(d.faqs) && d.faqs.length) {
        parts.push(`
          <div class="phys-block">
            <div class="inside-header" style="margin-bottom:20px">
              <div>
                <span class="eyebrow">Good to know</span>
                <h2>Warranty &amp; frequently asked questions.</h2>
              </div>
            </div>
            <div class="accordion" style="margin-top:0">
              ${d.faqs
                .map(
                  (f, idx) => `
                  <details ${idx === 0 ? 'open' : ''}>
                    <summary>${AG.esc(f.q)}</summary>
                    <div class="acc-body"><p>${AG.esc(f.a)}</p></div>
                  </details>`
                )
                .join('')}
            </div>
          </div>`);
      }

      showcase.innerHTML = parts.join('');
      showcase.addEventListener('click', (event) => {
        const img = event.target.closest('[data-zoom-src]');
        if (img) openLightboxUrl(img.dataset.zoomSrc, img.dataset.zoomLabel);
      });
    }

    const reviewsHeading = $('reviewsHeading');
    if (reviewsHeading) reviewsHeading.textContent = 'Verified buyer reviews.';

    const relatedLink = $('relatedLink');
    if (relatedLink) {
      relatedLink.href = '/shop?category=digital-pad';
      relatedLink.textContent = 'Explore Digital Pad →';
    }
  }

  function renderProduct() {
    const physical = isPhysical();
    document.title = `${product.title} — Arts Book`;
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', `${product.title}. ${String(product.description || '').slice(0, 150)}`);

    $('productCrumb').textContent = product.title;
    $('productCategory').innerHTML = `<a href="/shop?category=${encodeURIComponent(categorySlug(product.category))}" style="color:inherit">${AG.esc(product.category)}</a>`;
    $('productTitle').textContent = product.title;
    $('productStars').textContent = AG.stars(product.rating);
    $('productRating').textContent = `${Number(product.rating).toFixed(1)} · ${product.reviews || 0} verified reviews`;
    $('productPrice').textContent = AG.money(product.price);
    $('productMrp').textContent = AG.money(product.mrp);
    $('productOff').textContent = product.discount ? `Save ${product.discount}%` : 'Studio price';
    $('productDesc').textContent = product.description;

    if (!physical) {
      if ($('productPages')) $('productPages').textContent = `${product.pages} A4 pages`;
      if ($('productAge')) $('productAge').textContent = product.age_group;
    }

    $('skuText').textContent = `SKU AG-${pad(product.id)}`;

    const stockPill = $('stockPill');
    stockPill.classList.remove('low', 'out');
    if (product.stock <= 0) {
      stockPill.classList.add('out');
      stockPill.textContent = 'Unavailable';
    } else if (physical) {
      stockPill.textContent = product.stock <= 10 ? `Only ${product.stock} left · Ready to ship` : 'In stock · Ready to ship';
      if (product.stock <= 10) stockPill.classList.add('low');
    } else {
      stockPill.textContent = 'Instant digital download';
    }

    const addBtn = $('addToCartBtn');
    const buyBtn = $('buyNowBtn');
    const mbbAdd = $('mbbAdd');
    if (product.stock <= 0) {
      [addBtn, buyBtn, mbbAdd].forEach((btn) => {
        btn.disabled = true;
        btn.textContent = 'Sold out';
      });
    }
    const maxQty = Math.max(1, Math.min(10, product.stock || 1));
    $('qtyInput').max = String(maxQty);

    if ($('insideBookTitle')) $('insideBookTitle').textContent = product.title;
    $('mbbTitle').textContent = product.title;
    $('mbbPrice').textContent = AG.money(product.price);

    const wished = AG.awish(product.slug);
    const wishBtn = $('wishBtn');
    wishBtn.classList.toggle('active', wished);
    wishBtn.setAttribute('aria-pressed', String(wished));
    wishBtn.lastChild.textContent = wished ? ' Saved to wishlist' : ' Save for later';

    const ratingSummary = $('ratingSummary');
    if (ratingSummary) {
      ratingSummary.innerHTML = `<span class="rating-big">${Number(product.rating).toFixed(1)}</span><span class="stars">${AG.stars(product.rating)}</span><span class="muted small">${product.reviews || 0} reviews</span>`;
    }

    const reviewList =
      physical && product.details && Array.isArray(product.details.reviews_list) && product.details.reviews_list.length
        ? product.details.reviews_list
        : DIGITAL_REVIEWS;

    $('productReviews').innerHTML = reviewList
      .map(
        (review, i) => `
      <article class="testimonial-card ${i === 1 ? 'reveal reveal-delay-1' : i === 2 ? 'reveal reveal-delay-2' : 'reveal'} in">
        <div class="testimonial-stars" aria-label="5 out of 5 stars">★★★★★</div>
        <blockquote>“${AG.esc(review.text)}”</blockquote>
        <div class="testimonial-author">
          <span class="author-avatar" aria-hidden="true">${AG.esc(review.initials)}</span>
          <div><strong>${AG.esc(review.name)}</strong><span>${AG.esc(review.city)} · Verified buyer</span></div>
        </div>
      </article>`
      )
      .join('');

    if (physical) {
      renderPhysicalDetails();
    } else {
      renderInside();
    }
    renderRelated();
  }

  function renderInside() {
    const grid = $('insideGrid');
    const pages = Array.from({ length: 25 }, (_, i) => i + 1);
    $('insidePageCount').textContent = `${pages.length} previews`;

    function previewBtn(page, i) {
      return `
        <button type="button" class="inside-preview" data-gallery-index="${i + 1}" aria-label="View inside page ${page}">
          <img src="/art/${product.id}/page/${page}.svg" alt="${AG.esc(product.title)} inside colouring page ${page}" loading="lazy" decoding="async" width="600" height="800">
          <span>Page ${page}</span>
        </button>`;
    }

    const initialCount = 9;
    const initial = pages.slice(0, initialCount).map((page, i) => previewBtn(page, i)).join('');
    const moreCount = pages.length - initialCount;
    const moreBtn = moreCount > 0
      ? `<button type="button" class="inside-preview" data-show-all-pages style="display:flex;align-items:center;justify-content:center;min-height:100%;padding:18px;font:inherit;cursor:pointer">
           <span>+ Show all ${moreCount} more pages</span>
         </button>`
      : '';
    grid.innerHTML = initial + moreBtn;

    grid.addEventListener('click', (event) => {
      const showAll = event.target.closest('[data-show-all-pages]');
      if (showAll) {
        showAll.remove();
        const rest = pages.slice(initialCount).map((page, i) => previewBtn(page, i + initialCount)).join('');
        grid.insertAdjacentHTML('beforeend', rest);
        return;
      }
      const btn = event.target.closest('[data-gallery-index]');
      if (btn) openLightbox(Number(btn.dataset.galleryIndex));
    });
  }

  function renderRelated() {
    const grid = $('relatedGrid');
    const related = (product.related || []).slice(0, 4);
    if (!related.length) {
      $('relatedSection').hidden = true;
      return;
    }
    grid.innerHTML = related.map((item) => AG.productCard(item)).join('');
  }

  function initQty() {
    $('qtyMinus').addEventListener('click', () => {
      qty = Math.max(1, qty - 1);
      $('qtyInput').value = String(qty);
    });
    $('qtyPlus').addEventListener('click', () => {
      const max = Math.max(1, Math.min(10, product ? product.stock : 10));
      qty = Math.min(max, qty + 1);
      $('qtyInput').value = String(qty);
    });
  }

  function add(qtyToAdd) {
    if (!product) return;
    if (product.stock <= 0) {
      AG.toast('This product is currently sold out.', 'error');
      return;
    }
    AG.addToCart(product, qtyToAdd || qty);
  }

  function initActions() {
    $('addToCartBtn').addEventListener('click', () => add(qty));
    $('buyNowBtn').addEventListener('click', () => {
      if (!product) return;
      add(qty);
      window.location.href = '/checkout';
    });
    $('mbbAdd').addEventListener('click', () => add(qty));

    $('wishBtn').addEventListener('click', () => {
      if (!product) return;
      AG.toggleWishlist(product.slug);
      const wished = AG.awish(product.slug);
      $('wishBtn').classList.toggle('active', wished);
      $('wishBtn').setAttribute('aria-pressed', String(wished));
      $('wishBtn').lastChild.textContent = wished ? ' Saved to wishlist' : ' Save for later';
    });
  }

  function initPincode() {
    const form = $('pincodeForm');
    const input = $('pincodeInput');
    const result = $('pincodeResult');
    if (!form || !input || !result) return;

    input.addEventListener('input', () => {
      input.value = input.value.replace(/\D/g, '').slice(0, 6);
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const pin = input.value.trim();
      if (!/^[1-9]\d{5}$/.test(pin)) {
        result.style.color = 'var(--danger)';
        result.textContent = 'Please enter a valid 6-digit Indian PIN code.';
        return;
      }
      result.style.color = 'var(--success)';
      result.textContent = `✓ Express delivery available to ${pin} · Free Shipping (5–7 business days) · Secure PayU Checkout.`;
    });
  }

  function initLightbox() {
    $('lightboxClose').addEventListener('click', closeLightbox);
    $('lightboxPrev').addEventListener('click', () => shiftLightbox(-1));
    $('lightboxNext').addEventListener('click', () => shiftLightbox(1));
    $('lightbox').addEventListener('click', (event) => {
      if (event.target === $('lightbox')) closeLightbox();
    });
    document.addEventListener('keydown', (event) => {
      if ($('lightbox').hidden) return;
      if (event.key === 'Escape') closeLightbox();
      if (event.key === 'ArrowLeft') shiftLightbox(-1);
      if (event.key === 'ArrowRight') shiftLightbox(1);
    });
  }

  function initMobileBar() {
    const bar = $('mobileBuybar');
    window.addEventListener(
      'scroll',
      () => {
        if (!product) return;
        bar.hidden = window.scrollY < 540;
      },
      { passive: true }
    );
  }

  async function boot() {
    try {
      const data = await AG.api(`/api/products/${encodeURIComponent(slug)}`);
      product = data.product;
      product.related = data.related || [];
      if (isPhysical()) {
        const photos = Array.isArray(product.gallery) && product.gallery.length
          ? product.gallery
          : [{ src: product.cover, label: product.title }];
        gallery = photos.map((item, idx) => ({
          src: item.src || item,
          alt: `${product.title} — ${item.label || `View ${idx + 1}`}`,
          label: item.label || `View ${idx + 1}`,
        }));
      } else {
        gallery = [
          {
            src: product.cover,
            alt: `${product.title} colouring book front cover`,
            label: 'Front cover',
          },
          ...Array.from({ length: 25 }, (_, i) => i + 1).map((page) => ({
            src: `/art/${product.id}/page/${page}.svg`,
            alt: `${product.title} inside colouring page ${page}`,
            label: `Inside page ${page}`,
          })),
        ];
      }
      renderGallery();
      renderProduct();
      initQty();
      initActions();
      initPincode();
      initMobileBar();
    } catch (error) {
      err(error.status === 404 ? 'This product may have sold out or moved. Explore the rest of the store instead.' : error.message);
    }
    initLightbox();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
