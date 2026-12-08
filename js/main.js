(() => {
  'use strict';

  /* ========================================================================
     1. Navigation: Mobile Drawer & Dropdown Accessibility
     ======================================================================== */
  const menuToggle = document.querySelector('.menu-toggle');
  const mobileDrawer = document.getElementById('mobile-nav-drawer');

  if (menuToggle && mobileDrawer) {
    menuToggle.addEventListener('click', () => {
      const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
      menuToggle.setAttribute('aria-expanded', String(!isOpen));
      mobileDrawer.hidden = isOpen;
    });

    document.querySelectorAll('.mobile-sub-toggle').forEach((btn) => {
      btn.addEventListener('click', () => {
        const expanded = btn.getAttribute('aria-expanded') === 'true';
        const subList = btn.nextElementSibling;
        btn.setAttribute('aria-expanded', String(!expanded));
        if (subList) {
          subList.hidden = expanded;
        }
      });
    });

    mobileDrawer.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener('click', () => {
        menuToggle.setAttribute('aria-expanded', 'false');
        mobileDrawer.hidden = true;
      });
    });
  }

  document.querySelectorAll('.nav-dropdown-trigger').forEach((trigger) => {
    trigger.addEventListener('click', (event) => {
      event.stopPropagation();
      const parent = trigger.closest('.has-dropdown');
      if (!parent) return;
      const isOpen = parent.classList.toggle('is-open');
      trigger.setAttribute('aria-expanded', String(isOpen));
    });
  });

  document.addEventListener('click', (event) => {
    document.querySelectorAll('.has-dropdown.is-open').forEach((item) => {
      if (!item.contains(event.target)) {
        item.classList.remove('is-open');
        const trigger = item.querySelector('.nav-dropdown-trigger');
        if (trigger) trigger.setAttribute('aria-expanded', 'false');
      }
    });
  });

  /* ========================================================================
     2. News Carousel
     ======================================================================== */
  const viewport = document.getElementById('news-viewport');
  const track = document.getElementById('news-track');
  const prevBtn = document.getElementById('news-prev');
  const nextBtn = document.getElementById('news-next');
  const dotsContainer = document.getElementById('news-dots');
  let refreshNewsCarousel = null;

  if (viewport && track && prevBtn && nextBtn && dotsContainer) {
    let currentIndex = 0;

    function getNewsCards() {
      return Array.from(track.querySelectorAll('.news-card'));
    }

    function getVisibleCount() {
      if (window.innerWidth <= 767) return 1;
      if (window.innerWidth <= 1080) return 2;
      return 3;
    }

    function getMaxIndex() {
      return Math.max(0, getNewsCards().length - getVisibleCount());
    }

    function renderDots() {
      const totalPages = getMaxIndex() + 1;
      dotsContainer.replaceChildren();
      for (let i = 0; i < totalPages; i += 1) {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = i === currentIndex ? 'slider-dot active' : 'slider-dot';
        dot.setAttribute('role', 'tab');
        dot.setAttribute('aria-label', `Go to slide ${i + 1}`);
        dot.setAttribute('aria-selected', String(i === currentIndex));
        dot.addEventListener('click', () => goTo(i));
        dotsContainer.appendChild(dot);
      }
    }

    function updateSlider() {
      const cards = getNewsCards();
      const maxIdx = getMaxIndex();
      if (currentIndex > maxIdx) currentIndex = maxIdx;
      if (currentIndex < 0) currentIndex = 0;

      const cardWidth = cards[0] ? cards[0].getBoundingClientRect().width : 0;
      const gap = 22;
      const offset = currentIndex * (cardWidth + gap);
      track.style.transform = `translate3d(-${offset}px, 0, 0)`;

      prevBtn.disabled = currentIndex === 0;
      nextBtn.disabled = currentIndex >= maxIdx;

      const dots = dotsContainer.querySelectorAll('.slider-dot');
      if (dots.length !== maxIdx + 1) {
        renderDots();
      } else {
        dots.forEach((dot, idx) => {
          const active = idx === currentIndex;
          dot.classList.toggle('active', active);
          dot.setAttribute('aria-selected', String(active));
        });
      }
    }

    function goTo(index) {
      currentIndex = Math.max(0, Math.min(index, getMaxIndex()));
      updateSlider();
    }

    prevBtn.addEventListener('click', () => goTo(currentIndex - 1));
    nextBtn.addEventListener('click', () => goTo(currentIndex + 1));

    viewport.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goTo(currentIndex - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        goTo(currentIndex + 1);
      }
    });

    let touchStartX = null;
    viewport.addEventListener(
      'touchstart',
      (event) => {
        touchStartX = event.touches[0].clientX;
      },
      { passive: true }
    );
    viewport.addEventListener(
      'touchend',
      (event) => {
        if (touchStartX === null) return;
        const delta = event.changedTouches[0].clientX - touchStartX;
        touchStartX = null;
        if (Math.abs(delta) > 45) {
          goTo(delta < 0 ? currentIndex + 1 : currentIndex - 1);
        }
      },
      { passive: true }
    );

    window.addEventListener('resize', updateSlider);
    refreshNewsCarousel = () => {
      renderDots();
      updateSlider();
    };
    refreshNewsCarousel();
  }

  /* ========================================================================
     3. FAQ Accordion
     ======================================================================== */
  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('.faq-trigger');
    if (!trigger) return;
    const expanded = trigger.getAttribute('aria-expanded') === 'true';
    const panelId = trigger.getAttribute('aria-controls');
    const panel = panelId ? document.getElementById(panelId) : null;
    trigger.setAttribute('aria-expanded', String(!expanded));
    if (panel) {
      panel.hidden = expanded;
    }
  });

  /* ========================================================================
     4. Gallery Filter Tabs & Compact 15-Photo Initial View
     ======================================================================== */
  const INITIAL_VISIBLE = 15;
  const filterTabs = Array.from(document.querySelectorAll('.filter-tab'));
  const galleryToggleBtn = document.getElementById('gallery-toggle-btn');

  let currentFilter = 'all';
  let galleryExpanded = false;

  function getGalleryItems() {
    return Array.from(document.querySelectorAll('#photo-gallery .gallery-item'));
  }

  function applyGalleryView() {
    const galleryItemsAll = getGalleryItems();
    let matchingCount = 0;

    galleryItemsAll.forEach((item) => {
      const cat = item.dataset.category || 'all';
      const matches = currentFilter === 'all' || cat === currentFilter;

      item.classList.toggle('is-filtered-out', !matches);
      if (matches) {
        matchingCount += 1;
        const hideForLimit = !galleryExpanded && matchingCount > INITIAL_VISIBLE;
        item.classList.toggle('is-hidden-limit', hideForLimit);
      } else {
        item.classList.remove('is-hidden-limit');
      }
    });

    if (galleryToggleBtn) {
      if (matchingCount <= INITIAL_VISIBLE) {
        galleryToggleBtn.hidden = true;
      } else {
        galleryToggleBtn.hidden = false;
        galleryToggleBtn.textContent = galleryExpanded
          ? 'Show Fewer Photos'
          : `Show All ${matchingCount} Photos`;
      }
    }
  }

  filterTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      currentFilter = tab.dataset.filter || 'all';
      filterTabs.forEach((t) => {
        const isActive = t === tab;
        t.classList.toggle('active', isActive);
        t.setAttribute('aria-selected', String(isActive));
      });
      applyGalleryView();
    });
  });

  if (galleryToggleBtn) {
    galleryToggleBtn.addEventListener('click', () => {
      galleryExpanded = !galleryExpanded;
      applyGalleryView();
    });
  }

  if (getGalleryItems().length) {
    applyGalleryView();
  }

  /* ========================================================================
     5. Unified Modal: Gallery Lightbox, Video Player & Internal Article Reader
     ======================================================================== */
  const modal = document.getElementById('media-modal');
  const modalStage = document.getElementById('modal-stage');
  const modalCaptionBar = document.getElementById('modal-caption-bar');
  const modalTitle = document.getElementById('modal-title');
  const modalCaption = document.getElementById('modal-caption');
  const modalCounter = document.getElementById('modal-counter');
  const modalClose = document.getElementById('modal-close');
  const modalPrev = document.getElementById('modal-prev');
  const modalNext = document.getElementById('modal-next');

  let activeMode = null;
  let activeGalleryList = [];
  let activeGalleryIndex = 0;
  let lastFocusedElement = null;

  function getFilteredGalleryButtons() {
    return getGalleryItems()
      .filter((item) => !item.classList.contains('is-filtered-out'))
      .map((item) => item.querySelector('.gallery-thumb'))
      .filter(Boolean);
  }

  function buildGalleryData(btn) {
    const img = btn.querySelector('img');
    return {
      src: btn.dataset.fullSrc || (img ? img.getAttribute('src') : ''),
      alt: img ? img.getAttribute('alt') || '' : '',
      title: btn.dataset.title || '',
      caption: btn.dataset.caption || '',
    };
  }

  function showGallerySlide(index) {
    if (!activeGalleryList.length) return;
    activeGalleryIndex = (index + activeGalleryList.length) % activeGalleryList.length;
    const item = activeGalleryList[activeGalleryIndex];

    const img = document.createElement('img');
    img.src = item.src;
    img.alt = item.alt;

    modalStage.replaceChildren(img);
    modalCaptionBar.hidden = false;
    modalTitle.textContent = item.title;
    modalCaption.textContent = item.caption;
    modalCounter.textContent = `${activeGalleryIndex + 1} / ${activeGalleryList.length}`;
    modalPrev.hidden = false;
    modalNext.hidden = false;
  }

  function openGallery(clickedBtn) {
    const buttons = getFilteredGalleryButtons();
    activeGalleryList = buttons.map(buildGalleryData);
    const startIdx = Math.max(0, buttons.indexOf(clickedBtn));

    activeMode = 'gallery';
    lastFocusedElement = clickedBtn;
    showGallerySlide(startIdx);
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    modalClose.focus();
  }

  function openVideo(videoId, title, desc, opener) {
    if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return;
    activeMode = 'video';
    lastFocusedElement = opener || null;

    const iframe = document.createElement('iframe');
    iframe.className = 'modal-video-frame';
    iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0`;
    iframe.title = title;
    iframe.setAttribute(
      'allow',
      'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture'
    );
    iframe.setAttribute('allowfullscreen', '');

    modalStage.replaceChildren(iframe);
    modalCaptionBar.hidden = false;
    modalTitle.textContent = title;
    modalCaption.textContent = desc;
    modalCounter.textContent = 'Video Highlight';
    modalPrev.hidden = true;
    modalNext.hidden = true;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    modalClose.focus();
  }

  function openArticle(btn) {
    const title = btn.dataset.articleTitle || 'Race Report';
    const date = btn.dataset.articleDate || '';
    const cat = btn.dataset.articleCat || 'News';
    const imgSrc = btn.dataset.articleImg || '';
    const bodyText = btn.dataset.articleBody || '';
    const internalCta = btn.dataset.articleCta || '';
    const internalLabel = btn.dataset.articleCtaLabel || 'Explore →';

    activeMode = 'article';
    lastFocusedElement = btn;

    const card = document.createElement('article');
    card.className = 'modal-article-card';

    if (imgSrc) {
      const img = document.createElement('img');
      img.src = imgSrc;
      img.alt = title;
      card.appendChild(img);
    }

    const body = document.createElement('div');
    body.className = 'modal-article-body';

    const meta = document.createElement('div');
    meta.className = 'modal-article-meta';
    meta.textContent = date ? `${cat} • ${date}` : cat;
    body.appendChild(meta);

    const h3 = document.createElement('h3');
    h3.textContent = title;
    body.appendChild(h3);

    const p = document.createElement('p');
    p.textContent = bodyText;
    body.appendChild(p);

    const allowedInternalPages = [
      'results.html',
      'series.html',
      'series.html#international',
      'series.html#british',
      'series.html#macau',
      'register.html',
      'register.html?series=macau',
      'register.html?series=british',
      'regulations.html',
    ];
    if (allowedInternalPages.includes(internalCta)) {
      const link = document.createElement('a');
      link.className = 'modal-article-link';
      link.href = internalCta;
      link.textContent = internalLabel;
      body.appendChild(link);
    }

    card.appendChild(body);
    modalStage.replaceChildren(card);
    modalCaptionBar.hidden = true;
    modalCounter.textContent = cat;
    modalPrev.hidden = true;
    modalNext.hidden = true;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    modalClose.focus();
  }

  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    modalStage.replaceChildren();
    document.body.style.overflow = '';
    activeMode = null;
    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
      lastFocusedElement.focus();
    }
  }

  document.addEventListener('click', (event) => {
    const galBtn = event.target.closest('.gallery-thumb');
    if (galBtn) {
      openGallery(galBtn);
      return;
    }
    const vidBtn = event.target.closest('.video-thumb-btn');
    if (vidBtn) {
      const videoId = vidBtn.dataset.videoId || '';
      const title = vidBtn.dataset.videoTitle || 'Race Highlights';
      const desc = vidBtn.dataset.videoDesc || '';
      openVideo(videoId, title, desc, vidBtn);
      return;
    }
    const readBtn = event.target.closest('.read-more-btn');
    if (readBtn) {
      openArticle(readBtn);
    }
  });

  if (modalClose && modalPrev && modalNext && modal) {
    modalClose.addEventListener('click', closeModal);
    modalPrev.addEventListener('click', () => {
      if (activeMode === 'gallery') showGallerySlide(activeGalleryIndex - 1);
    });
    modalNext.addEventListener('click', () => {
      if (activeMode === 'gallery') showGallerySlide(activeGalleryIndex + 1);
    });

    modal.addEventListener('click', (event) => {
      if (event.target === modal) {
        closeModal();
      }
    });

    document.addEventListener('keydown', (event) => {
      if (modal.hidden) return;
      if (event.key === 'Escape') {
        closeModal();
      } else if (activeMode === 'gallery' && event.key === 'ArrowLeft') {
        showGallerySlide(activeGalleryIndex - 1);
      } else if (activeMode === 'gallery' && event.key === 'ArrowRight') {
        showGallerySlide(activeGalleryIndex + 1);
      }
    });
  }

  /* ========================================================================
     6. Results Page Category Tabs
     ======================================================================== */
  const resultsTabs = Array.from(document.querySelectorAll('[data-results-tab]'));
  const resultsRows = Array.from(document.querySelectorAll('#results-tbody tr'));
  if (resultsTabs.length && resultsRows.length) {
    resultsTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const selected = tab.dataset.resultsTab;
        resultsTabs.forEach((t) => {
          const active = t === tab;
          t.classList.toggle('active', active);
          t.setAttribute('aria-selected', String(active));
        });
        resultsRows.forEach((row) => {
          row.hidden = row.dataset.class !== selected;
        });
      });
    });
  }

  /* ========================================================================
     7. Registration & Contact Portals (Validated Client-Side Submissions)
     ======================================================================== */
  const regTabs = Array.from(document.querySelectorAll('[data-reg-tab]'));
  const regPanelDriver = document.getElementById('reg-panel-driver');
  const regPanelMedia = document.getElementById('reg-panel-media');
  const regPanelStatus = document.getElementById('reg-panel-status');
  const regSeriesSelect = document.getElementById('reg-series');
  const medSeriesSelect = document.getElementById('med-series');

  function switchRegTab(tabName) {
    regTabs.forEach((t) => {
      const isActive = t.dataset.regTab === tabName;
      t.classList.toggle('active', isActive);
      t.setAttribute('aria-selected', String(isActive));
    });
    if (regPanelDriver) regPanelDriver.hidden = tabName !== 'driver';
    if (regPanelMedia) regPanelMedia.hidden = tabName !== 'media';
    if (regPanelStatus) regPanelStatus.hidden = tabName !== 'status';
  }

  if (regTabs.length) {
    regTabs.forEach((tab) => {
      tab.addEventListener('click', () => switchRegTab(tab.dataset.regTab));
    });

    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    const seriesParam = params.get('series');

    if (tabParam === 'media') {
      switchRegTab('media');
      if (medSeriesSelect && (seriesParam === 'cotfa' || seriesParam === 'cotfa-uk')) {
        medSeriesSelect.value = seriesParam;
      }
    } else if (tabParam === 'status' || window.location.hash === '#entry-status') {
      switchRegTab('status');
    } else if (regSeriesSelect && ['international', 'british', 'macau', 'dyd'].includes(seriesParam || '')) {
      regSeriesSelect.value = seriesParam;
    }
  }

  function showReceipt(container, headingText, lines) {
    container.replaceChildren();
    const h3 = document.createElement('h3');
    h3.textContent = headingText;
    container.appendChild(h3);
    lines.forEach((line) => {
      const p = document.createElement('p');
      p.textContent = line;
      container.appendChild(p);
    });
    container.hidden = false;
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  async function parseApiResponse(res, fallbackError) {
    const text = await res.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      return { ok: false, data: { error: fallbackError } };
    }
    if (!res.ok) {
      return { ok: false, data: { error: data.error || fallbackError } };
    }
    return { ok: true, data };
  }

  const COUNTRIES = [
    'United Kingdom', 'Switzerland', 'Italy', 'Spain', 'Portugal', 'France',
    'Germany', 'Netherlands', 'Belgium', 'Austria', 'Sweden', 'Norway',
    'Denmark', 'Finland', 'Poland', 'Czech Republic', 'Hungary', 'Greece',
    'United Arab Emirates', 'Qatar', 'Bahrain', 'Saudi Arabia', 'Macau',
    'Hong Kong', 'Singapore', 'Malaysia', 'Thailand', 'Japan', 'China',
    'India', 'Australia', 'New Zealand', 'United States', 'Canada',
    'Brazil', 'Mexico', 'Argentina', 'South Africa', 'Other',
  ];

  const SERIES_CONFIG = {
    international: {
      pageTitle: 'Champions of the Future Academy Program 2027',
      pageSubtitle: 'Pre-registration for the 5 rounds of the 2027 International Series (Mini 60, OK-N Junior, OK-N Senior).',
      noticeTitle: '2027 International Series — Pre-Registration Rules',
      noticeText: 'Limited to 36 drivers per class (waitlist if full). Whole-series registration closes 31 January 2027 at 23:59 CET. Drivers entering all 5 rounds in advance receive a free standard COTFA Freem race suit. Non-refundable 1,000 EUR deposit is deducted from Round 5.',
      scopeText: 'Includes entry into the 5 rounds of the 2027 International Series, complete chassis, practice and race slick tyres, trolley, and awning space. First 3 rounds are invoiced after deposit; final 2 rounds are invoiced together.',
      limitLabel: '36 drivers per class',
      currency: 'EUR',
      deposit: 1000,
      showPlan: true,
      licenseTypes: ['Grade G', 'Grade F', 'Grade E', 'National (Mini only)'],
      fees: {
        'Mini 60': { advance: 19750, round: 20000, label: '5-Round Season Package (Mini 60)' },
        'OK-N Junior': { advance: 24750, round: 25000, label: '5-Round Season Package (OK-N Junior)' },
        'OK-N Senior': { advance: 24750, round: 25000, label: '5-Round Season Package (OK-N Senior)' },
      },
      discountRate: 0,
      capacityWarningClass: '',
    },
    british: {
      pageTitle: 'Champions of the Future Academy Program UK 2027',
      pageSubtitle: 'Pre-registration for the 3 rounds of the 2027 British Championship (COTFA UK • EUR).',
      noticeTitle: '2027 British Series — Pre-Registration Rules',
      noticeText: 'Limited to 36 drivers per class (waitlist if full). Whole-series registration closes 31 January 2027 at 23:59 CET. Drivers entering all 3 UK events in advance receive a free standard COTFA Freem race suit. Non-refundable 1,000 EUR registration payment is deducted from Round 3.',
      scopeText: 'Includes entry into the 3 rounds of the 2027 British Series, complete chassis, practice and race tyres, trolley, and awning space. All fees are billed in EUR (1,000 EUR registration payment due now).',
      limitLabel: '36 drivers per class',
      currency: 'EUR',
      deposit: 1000,
      showPlan: false,
      licenseTypes: [
        'Grade G',
        'Grade F',
        'Grade E',
        'National License - Issued by Motorsport UK',
        'National License - Not issued by Motorsport UK',
      ],
      fees: {
        'Mini 60': { advance: 8700, round: 2900, label: '3-Round UK Season (2,900 EUR / round)' },
        'OK-N Junior': { advance: 10200, round: 3400, label: '3-Round UK Season (3,400 EUR / round)' },
        'OK-N Senior': { advance: 10200, round: 3400, label: '3-Round UK Season (3,400 EUR / round)' },
      },
      discountRate: 0,
      capacityWarningClass: '',
    },
    macau: {
      pageTitle: 'Champions of the Future Academy Program Macau 2027',
      pageSubtitle: '15–17 January 2027 • Macau Coloane Karting Circuit Season Opener.',
      noticeTitle: 'Macau Coloane 2027 — Grid Capacity & Invoice Notice',
      noticeText: '24 places available per class. Registration fee due is 1,000 EUR via Bank Transfer or Crypto. Entries are confirmed upon verification and approval by our race office.',
      scopeText: '1,000 EUR registration fee reserves your Macau Coloane grid slot and full material allocation per sporting regulations.',
      limitLabel: '24 drivers per class',
      currency: 'EUR',
      deposit: 1000,
      showPlan: false,
      licenseTypes: ['Grade G', 'Grade F', 'Grade E', 'National'],
      fees: {
        'Mini 60': { advance: 3500, round: 3500, label: 'Macau Event Entry & Material Package' },
        'OK-N Junior': { advance: 4200, round: 4200, label: 'Macau Event Entry & Material Package' },
        'OK-N Senior': { advance: 4200, round: 4200, label: 'Macau Event Entry & Material Package' },
      },
      discountRate: 0,
      capacityWarningClass: 'Mini 60',
    },
    dyd: {
      pageTitle: 'F1 Academy Discover Your Drive Selection 2027',
      pageSubtitle: 'Selection entry for talented drivers applying to represent F1 Academy Discover Your Drive.',
      noticeTitle: 'Discover Your Drive — 30% Entry Discount Pathway',
      noticeText: '3 selected drivers per category receive a 30% discount on entry fees and official representation support, with senior standouts eligible for an F1 Academy test opportunity.',
      scopeText: 'Includes full Academy race weekend package (chassis, daily engine lottery, tyres, fuel, awning space, trolley, and Formula Medicine workshops) with 30% selection discount applied upon confirmation.',
      limitLabel: '3 selected per class',
      currency: 'EUR',
      deposit: 1000,
      showPlan: true,
      licenseTypes: ['Grade G', 'Grade F', 'Grade E', 'National (Mini only)'],
      fees: {
        'Mini 60': { advance: 19750, round: 20000, label: 'Season Package before 30% DYD Discount' },
        'OK-N Junior': { advance: 24750, round: 25000, label: 'Season Package before 30% DYD Discount' },
        'OK-N Senior': { advance: 24750, round: 25000, label: 'Season Package before 30% DYD Discount' },
      },
      discountRate: 0.3,
      capacityWarningClass: '',
    },
  };

  function populateCountrySelects() {
    document.querySelectorAll('.country-select').forEach((select) => {
      select.replaceChildren();
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = '-- Select country --';
      select.appendChild(placeholder);

      COUNTRIES.forEach((country) => {
        const opt = document.createElement('option');
        opt.value = country;
        opt.textContent = country;
        select.appendChild(opt);
      });
    });
  }

  let liveEntryCounts = {};
  let refreshRegistrationUI = null;

  const driverForm = document.getElementById('driver-register-form');
  if (driverForm && regSeriesSelect) {
    populateCountrySelects();

    // Re-apply URL query selection cleanly after DOM setup
    const urlParams = new URLSearchParams(window.location.search);
    const seriesQuery = urlParams.get('series');
    if (seriesQuery && SERIES_CONFIG[seriesQuery]) {
      regSeriesSelect.value = seriesQuery;
    }

    const categorySelect = document.getElementById('reg-category');
    const planWrap = document.getElementById('reg-plan-wrap');
    const planSelect = document.getElementById('reg-payment-plan');
    const licenseTypeSelect = document.getElementById('reg-license-type');
    const capacityAlert = document.getElementById('class-capacity-alert');

    const pageTitleEl = document.getElementById('reg-page-title');
    const pageSubEl = document.getElementById('reg-page-subtitle');
    const noticeTitleEl = document.getElementById('series-notice-title');
    const noticeTextEl = document.getElementById('series-notice-text');
    const scopeTextEl = document.getElementById('scope-supply-text');

    const feeDepositEl = document.getElementById('fee-deposit-val');
    const feePkgLabelEl = document.getElementById('fee-package-label');
    const feePkgValEl = document.getElementById('fee-package-val');
    const feeDiscountRow = document.getElementById('fee-discount-row');
    const feeDiscountVal = document.getElementById('fee-discount-val');
    const feeTotalEl = document.getElementById('fee-total-val');

    const sideSeriesEl = document.getElementById('side-series');
    const sideClassEl = document.getElementById('side-class');
    const sideDepositEl = document.getElementById('side-deposit');
    const sideLimitEl = document.getElementById('side-limit');

    const step1El = document.getElementById('reg-step-1');
    const step2El = document.getElementById('reg-step-2');
    const reviewGridEl = document.getElementById('review-summary-grid');
    const btnReview = document.getElementById('btn-review-entry');
    const btnEdit = document.getElementById('btn-edit-entry');
    const errBox = document.getElementById('driver-form-error');
    const receiptBox = document.getElementById('driver-form-receipt');

    function formatMoney(num, curr) {
      return `${num.toLocaleString('en-GB')} ${curr}`;
    }

    function updateSeriesUI() {
      const key = regSeriesSelect.value;
      const cfg = SERIES_CONFIG[key] || SERIES_CONFIG.international;
      const selectedClass = categorySelect.value;
      const plan = planSelect ? planSelect.value : 'advance';

      if (pageTitleEl) pageTitleEl.textContent = cfg.pageTitle;
      if (pageSubEl) pageSubEl.textContent = cfg.pageSubtitle;
      if (noticeTitleEl) noticeTitleEl.textContent = cfg.noticeTitle;
      if (noticeTextEl) noticeTextEl.textContent = cfg.noticeText;
      if (scopeTextEl) scopeTextEl.textContent = cfg.scopeText;
      if (planWrap) planWrap.hidden = !cfg.showPlan;

      // Update license options
      const prevLic = licenseTypeSelect.value;
      licenseTypeSelect.replaceChildren();
      const licPlaceholder = document.createElement('option');
      licPlaceholder.value = '';
      licPlaceholder.textContent = '-- Select license type --';
      licenseTypeSelect.appendChild(licPlaceholder);
      cfg.licenseTypes.forEach((lt) => {
        const opt = document.createElement('option');
        opt.value = lt;
        opt.textContent = lt;
        licenseTypeSelect.appendChild(opt);
      });
      if (cfg.licenseTypes.includes(prevLic)) {
        licenseTypeSelect.value = prevLic;
      }

      // Capacity notice from admin setting OR real Supabase slot count
      if (capacityAlert) {
        const countKey = `${key}::${selectedClass}`;
        const gridLim = Number(cfg.gridLimit) || 36;
        const reachedCount = selectedClass && Number(liveEntryCounts[countKey] || 0) >= gridLim;
        const warnedByAdmin = cfg.capacityWarningClass && selectedClass === cfg.capacityWarningClass;
        if (warnedByAdmin || reachedCount) {
          capacityAlert.textContent = `High demand notice: ${selectedClass} places in this championship are currently waitlisted—your submission reserves a priority waitlist spot.`;
          capacityAlert.hidden = false;
        } else {
          capacityAlert.hidden = true;
        }
      }

      const registrationFee = Number(cfg.deposit) > 0 ? Number(cfg.deposit) : 1000;
      if (sideSeriesEl) sideSeriesEl.textContent = regSeriesSelect.options[regSeriesSelect.selectedIndex].text;
      if (sideClassEl) sideClassEl.textContent = selectedClass || 'Not selected yet';
      if (sideDepositEl) sideDepositEl.textContent = formatMoney(registrationFee, 'EUR');
      if (sideLimitEl) sideLimitEl.textContent = cfg.limitLabel;

      feeDepositEl.textContent = formatMoney(registrationFee, 'EUR');
      if (!selectedClass || !cfg.fees[selectedClass]) {
        feePkgLabelEl.textContent = 'Championship / Season Package';
        feePkgValEl.textContent = '-- select a class --';
        feeDiscountRow.hidden = true;
        feeTotalEl.textContent = formatMoney(registrationFee, 'EUR');
        return;
      }

      const feeInfo = cfg.fees[selectedClass];
      const baseAmount = cfg.showPlan && plan === 'round' ? feeInfo.round : feeInfo.advance;
      const discountAmt = Math.round(baseAmount * cfg.discountRate);

      feePkgLabelEl.textContent = feeInfo.label;
      feePkgValEl.textContent = formatMoney(baseAmount, 'EUR');

      if (discountAmt > 0) {
        feeDiscountRow.hidden = false;
        feeDiscountVal.textContent = `- ${formatMoney(discountAmt, 'EUR')}`;
      } else {
        feeDiscountRow.hidden = true;
      }

      feeTotalEl.textContent = formatMoney(registrationFee, 'EUR');
    }

    regSeriesSelect.addEventListener('change', updateSeriesUI);
    categorySelect.addEventListener('change', updateSeriesUI);
    if (planSelect) planSelect.addEventListener('change', updateSeriesUI);
    refreshRegistrationUI = updateSeriesUI;
    updateSeriesUI();

    /* Crypto Payment Wallets, Copy Button & Screenshot Proof Compression */
    const CRYPTO_WALLETS = {
      BTC: {
        label: 'Bitcoin (BTC) Wallet Address',
        network: 'Bitcoin',
        address: 'bc1q7dvkazyee6nxvfprpdzlewy38w7spr80lkdy7r',
      },
      LTC: {
        label: 'Litecoin (LTC) Wallet Address',
        network: 'Litecoin',
        address: 'LamtCK92gLNQhBF7ykW9tvnd42JpAiMqoQ',
      },
      'USDT-ERC20': {
        label: 'USDT Ethereum (ERC-20) Wallet Address',
        network: 'USDT (Ethereum ERC-20)',
        address: '0x52A8B045887a5CaDb603Cf4047AA5f8BbeD0a8e5',
      },
      'USDT-TRC20': {
        label: 'USDT Tron (TRC-20) Wallet Address',
        network: 'USDT (Tron TRC-20)',
        address: 'TAASG6fpin4DhNpAoJZNVad3KmsoqKHW1P',
      },
    };

    const bankPanelEl = document.getElementById('bank-payment-panel');
    const bankWaBtn = document.getElementById('btn-bank-whatsapp');
    const bankWaPreviewEl = document.getElementById('bank-wa-message-preview');
    const proofTxLabelEl = document.getElementById('proof-tx-label');
    const cryptoPanelEl = document.getElementById('crypto-payment-panel');
    const usdtNetWrap = document.getElementById('usdt-network-wrap');
    const walletLabelEl = document.getElementById('crypto-network-label');
    const walletAddrEl = document.getElementById('crypto-wallet-address');
    const copyWalletBtn = document.getElementById('btn-copy-wallet');
    const copyStatusEl = document.getElementById('crypto-copy-status');
    const proofFileInput = document.getElementById('crypto-proof-file');
    const proofStatusEl = document.getElementById('crypto-proof-status');
    const proofPreviewWrap = document.getElementById('crypto-proof-preview-wrap');
    const proofPreviewImg = document.getElementById('crypto-proof-preview');
    const btnClearProof = document.getElementById('btn-clear-proof');

    let uploadedProofData = '';
    let uploadedProofName = '';

    function buildWhatsAppBankInfo() {
      const fName = (document.getElementById('reg-first-name') || {}).value ? document.getElementById('reg-first-name').value.trim() : '';
      const lName = (document.getElementById('reg-last-name') || {}).value ? document.getElementById('reg-last-name').value.trim() : '';
      const email = (document.getElementById('reg-email') || {}).value ? document.getElementById('reg-email').value.trim() : '';
      const seriesLabel = regSeriesSelect.options[regSeriesSelect.selectedIndex]
        ? regSeriesSelect.options[regSeriesSelect.selectedIndex].text
        : '2027 Championship';
      const classLabel = categorySelect.value.trim() || 'Class TBD';
      const driverPart = [fName, lName].filter(Boolean).join(' ') || 'New Driver';
      const emailPart = email ? ` (${email})` : '';
      const msg = `Hello championkartingacademy.com, I would like to pay 1,000 EUR via Bank Transfer for ${driverPart}${emailPart} — ${seriesLabel} (${classLabel}). Please share your bank account details so I can complete the transfer and upload my screenshot.`;
      return {
        message: msg,
        url: `https://wa.me/14387029995?text=${encodeURIComponent(msg)}`,
      };
    }

    function updateBankWhatsAppUI() {
      const wa = buildWhatsAppBankInfo();
      if (bankWaBtn) bankWaBtn.href = wa.url;
      if (bankWaPreviewEl) bankWaPreviewEl.textContent = `Default WhatsApp Message: "${wa.message}"`;
      return wa;
    }

    function getSelectedCryptoNetworkKey() {
      const coin = ((driverForm.querySelector('input[name="cryptoCoin"]:checked') || {}).value || 'BTC').trim();
      if (coin === 'USDT') {
        return ((driverForm.querySelector('input[name="usdtNetwork"]:checked') || {}).value || 'USDT-ERC20').trim();
      }
      return coin === 'LTC' ? 'LTC' : 'BTC';
    }

    function updatePaymentPanelsUI() {
      const method = ((driverForm.querySelector('input[name="paymentMethod"]:checked') || {}).value || 'Bank Transfer').trim();
      if (bankPanelEl) bankPanelEl.hidden = method !== 'Bank Transfer';
      if (cryptoPanelEl) cryptoPanelEl.hidden = method !== 'Crypto';
      if (proofTxLabelEl) {
        proofTxLabelEl.textContent =
          method === 'Crypto'
            ? 'Transaction Hash / TXID (Optional)'
            : 'Bank Transfer Reference / Receipt Number (Optional)';
      }
      const coin = ((driverForm.querySelector('input[name="cryptoCoin"]:checked') || {}).value || 'BTC').trim();
      if (usdtNetWrap) usdtNetWrap.hidden = coin !== 'USDT';
      const key = getSelectedCryptoNetworkKey();
      const wallet = CRYPTO_WALLETS[key] || CRYPTO_WALLETS.BTC;
      if (walletLabelEl) walletLabelEl.textContent = wallet.label;
      if (walletAddrEl) walletAddrEl.textContent = wallet.address;
      updateBankWhatsAppUI();
    }

    driverForm.querySelectorAll('input[name="paymentMethod"], input[name="cryptoCoin"], input[name="usdtNetwork"]').forEach((r) => {
      r.addEventListener('change', updatePaymentPanelsUI);
    });

    const bankOptionCard = document.getElementById('bank-transfer-option');
    let lastWaOpenAt = 0;
    if (bankOptionCard) {
      bankOptionCard.addEventListener('click', () => {
        const now = Date.now();
        if (now - lastWaOpenAt < 400) return;
        lastWaOpenAt = now;
        const wa = updateBankWhatsAppUI();
        window.open(wa.url, '_blank', 'noopener,noreferrer');
      });
    }

    ['reg-series', 'reg-category', 'reg-first-name', 'reg-last-name', 'reg-email'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', updateBankWhatsAppUI);
        el.addEventListener('change', updateBankWhatsAppUI);
      }
    });
    updatePaymentPanelsUI();

    if (copyWalletBtn && walletAddrEl) {
      copyWalletBtn.addEventListener('click', async () => {
        const addr = walletAddrEl.textContent.trim();
        let copied = false;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          try {
            await navigator.clipboard.writeText(addr);
            copied = true;
          } catch {
            copied = false;
          }
        }
        if (!copied) {
          const ta = document.createElement('textarea');
          ta.value = addr;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          copied = document.execCommand('copy');
          document.body.removeChild(ta);
        }
        if (copied) {
          copyWalletBtn.textContent = 'Copied!';
          copyWalletBtn.classList.add('is-copied');
          if (copyStatusEl) copyStatusEl.textContent = `Copied ${addr} to clipboard. Send 1,000 EUR equivalent and upload your screenshot below.`;
          setTimeout(() => {
            copyWalletBtn.textContent = 'Copy Address';
            copyWalletBtn.classList.remove('is-copied');
          }, 2200);
        }
      });
    }

    function compressImageToDataUrl(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error('Invalid image file.'));
          img.onload = () => {
            const maxDim = 1280;
            let w = img.width;
            let h = img.height;
            if (w > maxDim || h > maxDim) {
              const ratio = Math.min(maxDim / w, maxDim / h);
              w = Math.round(w * ratio);
              h = Math.round(h * ratio);
            }
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            let outUrl = canvas.toDataURL('image/jpeg', 0.84);
            if (outUrl.length > 1600000) {
              outUrl = canvas.toDataURL('image/jpeg', 0.68);
            }
            resolve(outUrl);
          };
          img.src = String(reader.result || '');
        };
        reader.readAsDataURL(file);
      });
    }

    if (proofFileInput) {
      proofFileInput.addEventListener('change', async () => {
        const file = proofFileInput.files && proofFileInput.files[0];
        if (!file) return;
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
          errBox.textContent = 'Please select a valid screenshot image (PNG, JPG, or WEBP).';
          errBox.hidden = false;
          proofFileInput.value = '';
          return;
        }
        errBox.hidden = true;
        if (proofStatusEl) proofStatusEl.textContent = 'Processing screenshot...';
        try {
          const compressed = await compressImageToDataUrl(file);
          uploadedProofData = compressed;
          uploadedProofName = file.name.slice(0, 100);
          if (proofStatusEl) proofStatusEl.textContent = `Attached: ${uploadedProofName}`;
          if (proofPreviewImg) proofPreviewImg.src = compressed;
          if (proofPreviewWrap) proofPreviewWrap.hidden = false;
        } catch {
          uploadedProofData = '';
          uploadedProofName = '';
          if (proofStatusEl) proofStatusEl.textContent = 'Could not read image file.';
        }
      });
    }

    if (btnClearProof) {
      btnClearProof.addEventListener('click', () => {
        uploadedProofData = '';
        uploadedProofName = '';
        if (proofFileInput) proofFileInput.value = '';
        if (proofStatusEl) proofStatusEl.textContent = 'No screenshot uploaded yet.';
        if (proofPreviewWrap) proofPreviewWrap.hidden = true;
        if (proofPreviewImg) proofPreviewImg.removeAttribute('src');
      });
    }

    // Helper: Copy Driver -> Competitor
    const copyDriverBtn = document.getElementById('copy-driver-to-competitor');
    if (copyDriverBtn) {
      copyDriverBtn.addEventListener('click', () => {
        const fullName = `${document.getElementById('reg-first-name').value.trim()} ${document.getElementById('reg-last-name').value.trim()}`.trim();
        if (fullName) {
          document.getElementById('comp-name').value = fullName;
          document.getElementById('comp-rep').value = fullName;
        }
        document.getElementById('comp-city').value = document.getElementById('reg-driver-city').value;
        document.getElementById('comp-country').value = document.getElementById('reg-driver-country').value;
        document.getElementById('comp-phone').value = document.getElementById('reg-phone').value;
        document.getElementById('comp-email').value = document.getElementById('reg-email').value;
      });
    }

    // Helper: Copy Competitor -> Billing
    const copyCompBtn = document.getElementById('copy-competitor-to-billing');
    if (copyCompBtn) {
      copyCompBtn.addEventListener('click', () => {
        document.getElementById('bill-name').value =
          document.getElementById('comp-name').value.trim() || document.getElementById('comp-rep').value.trim();
        document.getElementById('bill-phone').value = document.getElementById('comp-phone').value;
        document.getElementById('bill-email').value = document.getElementById('comp-email').value;
        document.getElementById('bill-city').value = document.getElementById('comp-city').value;
        document.getElementById('bill-country').value = document.getElementById('comp-country').value;
      });
    }

    function collectAndValidateEntry() {
      const vals = {
        seriesText: regSeriesSelect.options[regSeriesSelect.selectedIndex].text,
        category: categorySelect.value.trim(),
        driverCode: document.getElementById('reg-driver-code').value.trim(),
        firstName: document.getElementById('reg-first-name').value.trim(),
        lastName: document.getElementById('reg-last-name').value.trim(),
        license: document.getElementById('reg-license').value.trim(),
        licenseType: licenseTypeSelect.value.trim(),
        licenseCountry: document.getElementById('reg-license-country').value.trim(),
        dob: document.getElementById('reg-dob').value.trim(),
        driverCity: document.getElementById('reg-driver-city').value.trim(),
        driverCountry: document.getElementById('reg-driver-country').value.trim(),
        phone: document.getElementById('reg-phone').value.trim(),
        email: document.getElementById('reg-email').value.trim(),
        gender: document.getElementById('reg-gender').value.trim(),
        suitSize: document.getElementById('reg-suit').value.trim(),
        compName: document.getElementById('comp-name').value.trim(),
        compLicense: document.getElementById('comp-license').value.trim(),
        compRep: document.getElementById('comp-rep').value.trim(),
        compCity: document.getElementById('comp-city').value.trim(),
        compCountry: document.getElementById('comp-country').value.trim(),
        compPhone: document.getElementById('comp-phone').value.trim(),
        compEmail: document.getElementById('comp-email').value.trim(),
        billName: document.getElementById('bill-name').value.trim(),
        billPhone: document.getElementById('bill-phone').value.trim(),
        billEmail: document.getElementById('bill-email').value.trim(),
        billAddress: document.getElementById('bill-address').value.trim(),
        billZip: document.getElementById('bill-zip').value.trim(),
        billCity: document.getElementById('bill-city').value.trim(),
        billCountry: document.getElementById('bill-country').value.trim(),
        paymentMethod: (driverForm.querySelector('input[name="paymentMethod"]:checked') || {}).value || 'Bank Transfer',
        cryptoNetworkKey: getSelectedCryptoNetworkKey(),
        cryptoNetworkLabel: (CRYPTO_WALLETS[getSelectedCryptoNetworkKey()] || CRYPTO_WALLETS.BTC).network,
        cryptoWalletAddress: (CRYPTO_WALLETS[getSelectedCryptoNetworkKey()] || CRYPTO_WALLETS.BTC).address,
        cryptoTxHash: (document.getElementById('crypto-tx-hash') || {}).value ? document.getElementById('crypto-tx-hash').value.trim() : '',
        paymentProofData: uploadedProofData,
        paymentProofName: uploadedProofName,
        totalText: feeTotalEl.textContent,
        depositText: feeDepositEl.textContent,
        consentReg: document.getElementById('consent-regulations').checked,
        consentPrivacy: document.getElementById('consent-privacy').checked,
      };

      const requiredText = [
        vals.category, vals.firstName, vals.lastName, vals.licenseType, vals.licenseCountry,
        vals.dob, vals.driverCity, vals.driverCountry, vals.phone, vals.gender,
        vals.compName, vals.compRep, vals.compCity, vals.compCountry, vals.compPhone,
        vals.billName, vals.billPhone, vals.billAddress, vals.billZip, vals.billCity, vals.billCountry,
      ];

      if (requiredText.some((v) => !v)) {
        return { error: 'Please complete all required (*) fields across Championship, Driver, Competitor, and Billing sections.' };
      }
      if (!isValidEmail(vals.email) || !isValidEmail(vals.compEmail) || !isValidEmail(vals.billEmail)) {
        return { error: 'Please enter valid email addresses for Driver, Competitor, and Billing contacts.' };
      }
      if (!vals.paymentProofData) {
        return { error: `Please upload a screenshot of your 1,000 EUR ${vals.paymentMethod} payment before continuing.` };
      }
      if (!vals.consentReg || !vals.consentPrivacy) {
        return { error: 'Please confirm both the Regulations Agreement and Privacy Consent checkboxes before continuing.' };
      }
      return { vals };
    }

    function buildReviewCard(title, rows) {
      const card = document.createElement('div');
      card.className = 'review-card';
      const h3 = document.createElement('h3');
      h3.textContent = title;
      card.appendChild(h3);
      rows.forEach((text) => {
        const p = document.createElement('p');
        p.textContent = text;
        card.appendChild(p);
      });
      return card;
    }

    if (btnReview && step1El && step2El && reviewGridEl) {
      btnReview.addEventListener('click', () => {
        errBox.hidden = true;
        receiptBox.hidden = true;
        const result = collectAndValidateEntry();
        if (result.error) {
          errBox.textContent = result.error;
          errBox.hidden = false;
          return;
        }
        const v = result.vals;
        const paymentSummary =
          v.paymentMethod === 'Crypto'
            ? [
                `Payment Method: Crypto (${v.cryptoNetworkLabel})`,
                `Wallet Address: ${v.cryptoWalletAddress}`,
                `Payment Screenshot: ${v.paymentProofName || 'Attached'}`,
                v.cryptoTxHash ? `TXID: ${v.cryptoTxHash}` : 'TXID: Not specified',
              ]
            : [
                'Payment Method: Bank Transfer (via WhatsApp +1 (438) 702-9995)',
                `Payment Screenshot: ${v.paymentProofName || 'Attached'}`,
                v.cryptoTxHash ? `Transfer Ref: ${v.cryptoTxHash}` : 'Transfer Ref: Not specified',
              ];

        reviewGridEl.replaceChildren(
          buildReviewCard('Championship & Payment (EUR)', [
            `Series: ${v.seriesText}`,
            `Class: ${v.category}`,
            `Registration Price Due: ${v.totalText}`,
            ...paymentSummary,
          ]),
          buildReviewCard('Driver', [
            `Name: ${v.firstName} ${v.lastName} (${v.gender})`,
            `DOB: ${v.dob} • Suit: ${v.suitSize}`,
            `License: ${v.licenseType}${v.license ? ` (#${v.license})` : ''} — ${v.licenseCountry}`,
            `Location: ${v.driverCity}, ${v.driverCountry}`,
            `Contact: ${v.phone} • ${v.email}`,
          ]),
          buildReviewCard('Competitor', [
            `Competitor: ${v.compName}${v.compLicense ? ` (#${v.compLicense})` : ''}`,
            `Representative: ${v.compRep}`,
            `Location: ${v.compCity}, ${v.compCountry}`,
            `Contact: ${v.compPhone} • ${v.compEmail}`,
          ]),
          buildReviewCard('Billing & Invoice', [
            `Bill To: ${v.billName}`,
            `Address: ${v.billAddress}, ${v.billZip} ${v.billCity}, ${v.billCountry}`,
            `Billing Contact: ${v.billPhone} • ${v.billEmail}`,
          ])
        );
        step1El.hidden = true;
        step2El.hidden = false;
        step2El.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    if (btnEdit && step1El && step2El) {
      btnEdit.addEventListener('click', () => {
        step2El.hidden = true;
        step1El.hidden = false;
      });
    }

    driverForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      errBox.hidden = true;
      receiptBox.hidden = true;

      const result = collectAndValidateEntry();
      if (result.error) {
        errBox.textContent = result.error;
        errBox.hidden = false;
        return;
      }

      const v = result.vals;
      try {
        if (!window.location.protocol.startsWith('http')) {
          throw new Error('SERVER_OFFLINE');
        }
        const res = await fetch('/api/public/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            series: regSeriesSelect.value,
            category: v.category,
            driverCode: v.driverCode,
            paymentPlan: planSelect ? planSelect.value : 'advance',
            firstName: v.firstName,
            lastName: v.lastName,
            license: v.license,
            licenseType: v.licenseType,
            licenseCountry: v.licenseCountry,
            dob: v.dob,
            driverCity: v.driverCity,
            driverCountry: v.driverCountry,
            phone: v.phone,
            email: v.email,
            gender: v.gender,
            suitSize: v.suitSize,
            competitorName: v.compName,
            competitorLicense: v.compLicense,
            competitorRep: v.compRep,
            competitorCity: v.compCity,
            competitorCountry: v.compCountry,
            competitorPhone: v.compPhone,
            competitorEmail: v.compEmail,
            billingName: v.billName,
            billingPhone: v.billPhone,
            billingEmail: v.billEmail,
            billingAddress: v.billAddress,
            billingZip: v.billZip,
            billingCity: v.billCity,
            billingCountry: v.billCountry,
            paymentMethod: v.paymentMethod,
            cryptoNetworkKey: v.paymentMethod === 'Crypto' ? v.cryptoNetworkKey : null,
            cryptoTxHash: v.cryptoTxHash || null,
            paymentProofData: v.paymentProofData || null,
            paymentProofName: v.paymentProofName || null,
            consentRegulations: v.consentReg,
            consentPrivacy: v.consentPrivacy,
          }),
        });
        const parsed = await parseApiResponse(res, 'Could not submit registration.');
        if (!parsed.ok) {
          errBox.textContent = parsed.data.error;
          errBox.hidden = false;
          return;
        }
        const data = parsed.data;
        try {
          localStorage.setItem(
            'cotfa_last_entry',
            JSON.stringify({ referenceCode: data.referenceCode, email: v.email })
          );
        } catch {
          // Ignore storage restrictions
        }
        const statusNote =
          data.entryStatus === 'waitlist'
            ? 'Status: Priority Waitlist (Class at Capacity)'
            : 'Status: Received — Pending Admin Review';
        const emailLine = data.emailSent
          ? `Confirmation Email: Sent to ${v.email}`
          : 'On-Site Notification: Recorded under "Entry Status & Notifications"';
        showReceipt(receiptBox, 'Official Entry & Payment Submitted', [
          `Entry Reference: ${data.referenceCode}`,
          statusNote,
          `Driver: ${v.firstName} ${v.lastName} — ${data.className}`,
          `Championship: ${data.seriesTitle}`,
          data.cryptoNetwork
            ? `Payment Method: Crypto (${data.cryptoNetwork}) | Price: ${data.totalAmount} ${data.currency}`
            : `Payment Method: ${data.paymentMethod} | Price: ${data.totalAmount} ${data.currency}`,
          emailLine,
          data.notificationMessage || 'Track approval & email notifications anytime under the "Entry Status & Notifications" tab above.',
        ]);
        if (step2El) step2El.hidden = true;
        if (step1El) step1El.hidden = false;
        uploadedProofData = '';
        uploadedProofName = '';
        if (proofStatusEl) proofStatusEl.textContent = 'No screenshot uploaded yet.';
        if (proofPreviewWrap) proofPreviewWrap.hidden = true;
        driverForm.reset();
        updateSeriesUI();
        updatePaymentPanelsUI();
        checkSavedEntryBanner();
      } catch (err) {
        if (err.message !== 'SERVER_OFFLINE') {
          errBox.textContent = 'Unable to reach the registration server. Please try again.';
          errBox.hidden = false;
          return;
        }
        const refId = `COTFA-2027-${Math.floor(10000 + Math.random() * 90000)}`;
        showReceipt(receiptBox, 'Official Entry Confirmed (Offline Preview)', [
          `Entry Reference: ${refId}`,
          `Driver: ${v.firstName} ${v.lastName} — ${v.category}`,
          `Championship: ${v.seriesText}`,
        ]);
        if (step2El) step2El.hidden = true;
        if (step1El) step1El.hidden = false;
        driverForm.reset();
        updateSeriesUI();
      }
    });
  }

  const mediaForm = document.getElementById('media-register-form');
  if (mediaForm) {
    const errBox = document.getElementById('media-form-error');
    const receiptBox = document.getElementById('media-form-receipt');

    mediaForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      errBox.hidden = true;
      receiptBox.hidden = true;

      const seriesCode = medSeriesSelect.value;
      const seriesText = medSeriesSelect.options[medSeriesSelect.selectedIndex].text;
      const fullName = document.getElementById('med-name').value.trim();
      const outlet = document.getElementById('med-outlet').value.trim();
      const role = document.getElementById('med-role').value.trim();
      const email = document.getElementById('med-email').value.trim();

      if (!fullName || !outlet || !isValidEmail(email)) {
        errBox.textContent = 'Please provide your name, media outlet, and a valid press email.';
        errBox.hidden = false;
        return;
      }

      if (window.location.protocol.startsWith('http')) {
        try {
          const res = await fetch('/api/public/media-accreditation', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mediaSeries: seriesCode, fullName, outlet, role, email }),
          });
          const parsed = await parseApiResponse(res, 'Could not submit accreditation request.');
          if (!parsed.ok) {
            errBox.textContent = parsed.data.error;
            errBox.hidden = false;
            return;
          }
          const data = parsed.data;
          showReceipt(receiptBox, 'Media Accreditation Saved', [
            `Reference: ${data.referenceCode}`,
            `Applicant: ${fullName} — ${outlet} (${role})`,
            `Event: ${seriesText}`,
            'Your application is queued for review in our Admin Dashboard.',
          ]);
          mediaForm.reset();
          return;
        } catch {
          errBox.textContent = 'Unable to reach server. Please try again.';
          errBox.hidden = false;
          return;
        }
      }

      const refId = `PRESS-2027-${Math.floor(1000 + Math.random() * 9000)}`;
      showReceipt(receiptBox, 'Media Accreditation Submitted', [
        `Reference: ${refId}`,
        `Applicant: ${fullName} — ${outlet} (${role})`,
        `Event: ${seriesText}`,
      ]);
      mediaForm.reset();
    });
  }

  const contactForm = document.getElementById('contact-form');
  if (contactForm) {
    const errBox = document.getElementById('contact-form-error');
    const receiptBox = document.getElementById('contact-form-receipt');

    contactForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      errBox.hidden = true;
      receiptBox.hidden = true;

      const name = document.getElementById('contact-name').value.trim();
      const email = document.getElementById('contact-email').value.trim();
      const topic = document.getElementById('contact-topic').value.trim();
      const message = document.getElementById('contact-message').value.trim();

      if (!name || !isValidEmail(email) || message.length < 5) {
        errBox.textContent = 'Please enter your name, a valid email address, and a message.';
        errBox.hidden = false;
        return;
      }

      if (window.location.protocol.startsWith('http')) {
        try {
          const res = await fetch('/api/public/contact', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, topic, message }),
          });
          const parsed = await parseApiResponse(res, 'Could not send message.');
          if (!parsed.ok) {
            errBox.textContent = parsed.data.error;
            errBox.hidden = false;
            return;
          }
          const data = parsed.data;
          showReceipt(receiptBox, 'Message Saved & Delivered', [
            `Thank you, ${name}. Your inquiry regarding "${topic}" has been saved in our paddock desk inbox.`,
            'You can also reach us on WhatsApp or phone at +1 (438) 702-9995.',
          ]);
          contactForm.reset();
          return;
        } catch {
          errBox.textContent = 'Unable to reach server. Please try again.';
          errBox.hidden = false;
          return;
        }
      }

      showReceipt(receiptBox, 'Message Sent to Our Team', [
        `Thank you, ${name}. Your inquiry regarding "${topic}" has been logged.`,
      ]);
      contactForm.reset();
    });
  }

  /* ========================================================================
     8. Live Supabase Hydration (Syncs ALL Admin Changes to Public Pages)
     ======================================================================== */
  function safeMediaSrc(src, fallback) {
    const val = String(src || '').trim();
    if (val.startsWith('assets/')) return val;
    if (/^https:\/\/(i|i1|i3)\.ytimg\.com\/vi\/[A-Za-z0-9_-]{11}\//.test(val)) return val;
    return fallback;
  }

  function makeSvgIcon(className, pathD) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    if (className) svg.setAttribute('class', className);
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', pathD);
    svg.appendChild(path);
    return svg;
  }

  async function hydrateFromDatabase() {
    if (!window.location.protocol.startsWith('http')) return;
    try {
      const res = await fetch('/api/public/bootstrap');
      if (!res.ok) return;
      const data = await res.json();

      // 1. Sync Global Settings across all public pages
      if (data.settings) {
        const utilSpan = document.querySelector('.utility-left span:last-child');
        if (utilSpan && data.settings.utility_banner_text) {
          utilSpan.textContent = data.settings.utility_banner_text;
        }
        const liveHeading = document.querySelector('.live-banner h2');
        if (liveHeading && data.settings.live_timing_status) {
          liveHeading.textContent = `Race Weekend Live Timing — ${data.settings.live_timing_status}`;
        }
        const liveMsg = document.querySelector('.live-banner p');
        if (liveMsg && data.settings.live_timing_message) {
          liveMsg.textContent = data.settings.live_timing_message;
        }
        const broadcastP = document.querySelector('.broadcast-copy p');
        if (broadcastP && data.settings.broadcast_text) {
          broadcastP.textContent = data.settings.broadcast_text;
        }
        if (data.settings.contact_phone) {
          const cleanTel = data.settings.contact_phone.replace(/[^\d+]/g, '');
          document.querySelectorAll('a[href^="tel:"]').forEach((a) => {
            if (cleanTel) a.href = `tel:${cleanTel}`;
            a.textContent = data.settings.contact_phone;
          });
        }
        if (data.settings.contact_email) {
          document.querySelectorAll('a[href^="mailto:"]').forEach((a) => {
            a.href = `mailto:${data.settings.contact_email}`;
            a.textContent = data.settings.contact_email;
          });
        }
      }

      // 2. Sync Championship Series -> Top NOW OPEN! Bars AND Register Form Pricing/Rules
      if (data.entryCounts && typeof data.entryCounts === 'object') {
        liveEntryCounts = data.entryCounts;
      }

      if (Array.isArray(data.series)) {
        for (const s of data.series) {
          const target = SERIES_CONFIG[s.slug];
          if (target) {
            target.pageTitle = s.title || target.pageTitle;
            target.noticeTitle = s.notice_title || target.noticeTitle;
            target.noticeText = s.notice_text || target.noticeText;
            target.scopeText = s.scope_text || target.scopeText;
            target.limitLabel = `${Number(s.grid_limit) || 36} drivers per class`;
            target.gridLimit = Number(s.grid_limit) || 36;
            target.currency = s.currency || target.currency;
            target.deposit = Number(s.deposit_amount ?? target.deposit);
            target.showPlan = Boolean(s.show_payment_plan);
            target.discountRate = Number(s.discount_rate ?? target.discountRate);
            target.capacityWarningClass = s.capacity_warning_class || '';
            if (Array.isArray(s.license_types) && s.license_types.length) {
              target.licenseTypes = s.license_types;
            }
            if (s.fees_json && typeof s.fees_json === 'object') {
              target.fees = s.fees_json;
            }
          }
        }
        if (refreshRegistrationUI) {
          refreshRegistrationUI();
        }

        const promoBarsEl = document.querySelector('.promo-bars');
        if (promoBarsEl) {
          const topSeries = data.series.filter((s) => s.show_in_top_bar && s.is_active);
          promoBarsEl.replaceChildren();
          for (const s of topSeries) {
            const bar = document.createElement('div');
            bar.className = 'promo-bar';

            const badge = document.createElement('div');
            badge.className = 'promo-badge';
            const badgeSpan = document.createElement('span');
            badgeSpan.textContent = s.badge_text || 'NOW OPEN!';
            badge.appendChild(badgeSpan);

            const info = document.createElement('div');
            info.className = 'promo-info';
            const kicker = document.createElement('p');
            kicker.className = 'promo-kicker';
            kicker.textContent = s.kicker_text;
            const h2 = document.createElement('h2');
            if (s.flag_image) {
              h2.className = 'promo-macau';
              const flag = document.createElement('img');
              flag.src = safeMediaSrc(s.flag_image, 'assets/images/Flag_of_Macau.svg-300x200.png');
              flag.alt = s.subtitle_text;
              flag.width = 32;
              flag.height = 21;
              const subSpan = document.createElement('span');
              subSpan.textContent = s.subtitle_text;
              h2.append(flag, subSpan);
            } else {
              h2.textContent = s.subtitle_text;
            }
            info.append(kicker, h2);

            const cta = document.createElement('div');
            cta.className = 'promo-cta';
            const a = document.createElement('a');
            a.href = `register.html?series=${encodeURIComponent(s.slug)}`;
            a.textContent = 'SIGN UP NOW!';
            cta.appendChild(a);

            bar.append(badge, info, cta);
            promoBarsEl.appendChild(bar);
          }
        }
      }

      // 3. Sync News Carousel (#news-track)
      if (track && Array.isArray(data.news) && data.news.length) {
        track.replaceChildren();
        for (const n of data.news) {
          const card = document.createElement('article');
          card.className = 'news-card';

          const media = document.createElement('div');
          media.className = 'news-media';
          const img = document.createElement('img');
          const imgSrc = safeMediaSrc(n.image_path, 'assets/images/COTFA-FRANCIACORTA-05247-768x512.jpg');
          img.src = imgSrc;
          img.alt = n.title;
          img.loading = 'lazy';
          const catSpan = document.createElement('span');
          catSpan.className = 'news-cat';
          catSpan.textContent = n.category || 'News';
          media.append(img, catSpan);

          const body = document.createElement('div');
          body.className = 'news-body';
          const dateDiv = document.createElement('div');
          dateDiv.className = 'news-date';
          dateDiv.textContent = n.published_date || '';
          const h3 = document.createElement('h3');
          h3.className = 'news-title';
          h3.textContent = n.title;
          const p = document.createElement('p');
          p.className = 'news-excerpt';
          p.textContent = n.excerpt || '';

          const acts = document.createElement('div');
          acts.className = 'news-actions';
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'read-more-btn';
          btn.dataset.articleTitle = n.title || '';
          btn.dataset.articleDate = n.published_date || '';
          btn.dataset.articleCat = n.category || 'News';
          btn.dataset.articleImg = imgSrc;
          btn.dataset.articleBody = n.full_body || '';
          btn.dataset.articleCta = n.cta_href || 'series.html';
          btn.dataset.articleCtaLabel = n.cta_label || 'Explore →';
          btn.textContent = 'Read More';
          acts.appendChild(btn);

          body.append(dateDiv, h3, p, acts);
          card.append(media, body);
          track.appendChild(card);
        }
        if (refreshNewsCarousel) refreshNewsCarousel();
      }

      // 4. Sync FAQs (#faq-list)
      const faqListEl = document.getElementById('faq-list');
      if (faqListEl && Array.isArray(data.faqs) && data.faqs.length) {
        faqListEl.replaceChildren();
        data.faqs.forEach((f, idx) => {
          const num = idx + 1;
          const item = document.createElement('div');
          item.className = 'faq-item';

          const h3 = document.createElement('h3');
          h3.className = 'faq-question';
          const trig = document.createElement('button');
          trig.type = 'button';
          trig.className = 'faq-trigger';
          trig.id = `faq-btn-${num}`;
          trig.setAttribute('aria-controls', `faq-panel-${num}`);
          trig.setAttribute('aria-expanded', String(idx === 0));

          const qSpan = document.createElement('span');
          qSpan.textContent = f.question;
          const iconSpan = document.createElement('span');
          iconSpan.className = 'faq-icon';
          iconSpan.setAttribute('aria-hidden', 'true');
          iconSpan.append(
            makeSvgIcon('faq-plus', 'M12 5v14M5 12h14'),
            makeSvgIcon('faq-minus', 'M5 12h14')
          );
          trig.append(qSpan, iconSpan);
          h3.appendChild(trig);

          const panel = document.createElement('div');
          panel.className = 'faq-panel';
          panel.id = `faq-panel-${num}`;
          panel.setAttribute('role', 'region');
          panel.setAttribute('aria-labelledby', `faq-btn-${num}`);
          panel.hidden = idx !== 0;

          if (f.intro_text) {
            const p = document.createElement('p');
            p.textContent = f.intro_text;
            panel.appendChild(p);
          }
          if (Array.isArray(f.bullets) && f.bullets.length) {
            const ul = document.createElement('ul');
            for (const b of f.bullets) {
              const li = document.createElement('li');
              li.textContent = String(b);
              ul.appendChild(li);
            }
            panel.appendChild(ul);
          }
          if (Array.isArray(f.features) && f.features.length) {
            const fGrid = document.createElement('div');
            fGrid.className = 'faq-feature-grid';
            for (const feat of f.features) {
              const box = document.createElement('div');
              box.className = 'faq-feature';
              const fh4 = document.createElement('h4');
              fh4.textContent = feat.title || '';
              const fp = document.createElement('p');
              fp.textContent = feat.text || '';
              box.append(fh4, fp);
              fGrid.appendChild(box);
            }
            panel.appendChild(fGrid);
          }

          item.append(h3, panel);
          faqListEl.appendChild(item);
        });
      }

      // 5. Sync Video Highlights (.video-grid)
      const videoGridEl = document.querySelector('.video-grid');
      if (videoGridEl && Array.isArray(data.videos) && data.videos.length) {
        videoGridEl.replaceChildren();
        for (const v of data.videos) {
          if (!/^[A-Za-z0-9_-]{11}$/.test(String(v.youtube_id || ''))) continue;
          const card = document.createElement('article');
          card.className = 'video-card';

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'video-thumb-btn';
          btn.dataset.videoId = v.youtube_id;
          btn.dataset.videoTitle = `${v.class_tag || ''} | ${v.title || ''}`;
          btn.dataset.videoDesc = v.summary || '';
          btn.setAttribute('aria-label', `Play ${v.title || 'Highlights'}`);

          const img = document.createElement('img');
          img.src = safeMediaSrc(v.thumbnail_path, `https://i3.ytimg.com/vi/${v.youtube_id}/hqdefault.jpg`);
          img.alt = v.title || 'Video thumbnail';
          img.loading = 'lazy';

          const playBadge = document.createElement('span');
          playBadge.className = 'video-play-badge';
          playBadge.setAttribute('aria-hidden', 'true');
          playBadge.appendChild(makeSvgIcon('', 'M8 5v14l11-7z'));

          btn.append(img, playBadge);

          const info = document.createElement('div');
          info.className = 'video-card-info';
          const tag = document.createElement('span');
          tag.className = 'video-class-tag';
          tag.textContent = v.class_tag || 'Highlights';
          const h3 = document.createElement('h3');
          h3.textContent = v.title || '';
          const p = document.createElement('p');
          p.textContent = v.summary || '';
          info.append(tag, h3, p);

          card.append(btn, info);
          videoGridEl.appendChild(card);
        }
      }

      // 6. Sync Photo Gallery (#photo-gallery)
      const photoGalleryEl = document.getElementById('photo-gallery');
      if (photoGalleryEl && Array.isArray(data.gallery) && data.gallery.length) {
        photoGalleryEl.replaceChildren();
        let actionCnt = 0;
        let podiumCnt = 0;

        for (const g of data.gallery) {
          const cat = g.category === 'podium' ? 'podium' : 'action';
          if (cat === 'podium') podiumCnt += 1;
          else actionCnt += 1;

          const fig = document.createElement('figure');
          fig.className = 'gallery-item';
          fig.dataset.category = cat;

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'gallery-thumb';
          btn.dataset.title = g.title || '';
          btn.dataset.caption = g.caption || '';
          if (g.full_path && g.full_path !== g.thumb_path) {
            btn.dataset.fullSrc = safeMediaSrc(g.full_path, 'assets/images/RBAV_241204_COTFA_ALFORSAN_5866-300x200.jpg');
          }

          const img = document.createElement('img');
          img.src = safeMediaSrc(g.thumb_path, 'assets/images/RBAV_241204_COTFA_ALFORSAN_5866-300x200.jpg');
          img.alt = g.title || 'COTFA Gallery Photo';
          img.width = 300;
          img.height = 200;
          img.loading = 'lazy';

          btn.appendChild(img);
          fig.appendChild(btn);
          photoGalleryEl.appendChild(fig);
        }

        filterTabs.forEach((tab) => {
          const f = tab.dataset.filter;
          if (f === 'all') tab.textContent = `All (${data.gallery.length})`;
          else if (f === 'action') tab.textContent = `On-Track Action (${actionCnt})`;
          else if (f === 'podium') tab.textContent = `Podiums & Paddock (${podiumCnt})`;
        });
        applyGalleryView();
      }

      // 7. Sync Results Table on results.html
      const resultsTbody = document.getElementById('results-tbody');
      if (resultsTbody && Array.isArray(data.results) && data.results.length) {
        const activeTabBtn = document.querySelector('[data-results-tab].active');
        const activeClass = activeTabBtn ? activeTabBtn.dataset.resultsTab : 'okn-senior';
        resultsTbody.replaceChildren();
        for (const r of data.results) {
          const tr = document.createElement('tr');
          tr.dataset.class = r.class_slug;
          tr.hidden = r.class_slug !== activeClass;

          const tdPos = document.createElement('td');
          tdPos.textContent = String(r.position);
          const tdDriver = document.createElement('td');
          const strong = document.createElement('strong');
          strong.textContent = r.driver_name;
          tdDriver.appendChild(strong);
          const tdCat = document.createElement('td');
          tdCat.textContent = r.class_label;
          const tdRound = document.createElement('td');
          tdRound.textContent = r.round_event;
          const tdSat = document.createElement('td');
          tdSat.textContent = r.saturday_result;
          const tdSun = document.createElement('td');
          tdSun.textContent = r.sunday_result;

          tr.append(tdPos, tdDriver, tdCat, tdRound, tdSat, tdSun);
          resultsTbody.appendChild(tr);
        }
        document.querySelectorAll('[data-results-tab]').forEach((tab) => {
          tab.onclick = () => {
            const selected = tab.dataset.resultsTab;
            document.querySelectorAll('[data-results-tab]').forEach((t) => {
              const active = t === tab;
              t.classList.toggle('active', active);
              t.setAttribute('aria-selected', String(active));
            });
            resultsTbody.querySelectorAll('tr').forEach((row) => {
              row.hidden = row.dataset.class !== selected;
            });
          };
        });
      }
    } catch {
      // Silent fallback to static HTML content if offline
    }
  }

  /* ========================================================================
     9. Client On-Site Notifications & Entry Status Checker
     ======================================================================== */
  function renderStatusNotifications(container, data) {
    if (!container) return;
    container.replaceChildren();

    const h3 = document.createElement('h3');
    h3.textContent = `${data.referenceCode} — ${data.driverName}`;

    const summary = document.createElement('p');
    summary.textContent = `${data.seriesTitle} • ${data.className} • ${data.totalAmount} ${data.currency} (${data.cryptoNetwork || data.paymentMethod}) • Entry Status: ${data.entryStatus.toUpperCase()} • Verification: ${data.paymentVerificationStatus}`;
    container.append(h3, summary);

    const list = Array.isArray(data.notifications) ? data.notifications : [];
    if (!list.length && data.notificationTitle) {
      list.push({
        notification_type: data.paymentVerificationStatus === 'approved' ? 'approved' : data.paymentVerificationStatus === 'rejected' ? 'rejected' : 'info',
        title: data.notificationTitle,
        message: data.notificationMessage || '',
      });
    }

    for (const n of list) {
      const box = document.createElement('div');
      const t = n.notification_type === 'approved' ? 'is-approved' : n.notification_type === 'rejected' ? 'is-rejected' : '';
      box.className = `status-notif-item ${t}`.trim();
      const st = document.createElement('strong');
      st.textContent = n.title;
      const mp = document.createElement('p');
      mp.textContent = n.message;
      box.append(st, mp);
      container.appendChild(box);
    }

    container.hidden = false;
  }

  function renderTopNotificationBanner(data) {
    let banner = document.getElementById('site-entry-notification');
    if (!banner) {
      const mainEl = document.querySelector('main');
      if (!mainEl) return;
      banner = document.createElement('div');
      banner.id = 'site-entry-notification';
      banner.className = 'site-notif-banner container';
      banner.style.marginTop = '16px';
      mainEl.prepend(banner);
    }

    banner.classList.remove('is-approved', 'is-rejected');
    if (data.paymentVerificationStatus === 'approved') banner.classList.add('is-approved');
    else if (data.paymentVerificationStatus === 'rejected') banner.classList.add('is-rejected');

    const copy = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = data.notificationTitle || `Entry Update (${data.referenceCode})`;
    const msg = document.createElement('p');
    msg.textContent = data.notificationMessage || `Status: ${data.entryStatus} (${data.paymentVerificationStatus})`;
    copy.append(title, msg);

    const actions = document.createElement('div');
    const link = document.createElement('a');
    link.className = 'btn-outline';
    link.href = 'register.html?tab=status';
    link.textContent = 'View Notifications';
    actions.appendChild(link);

    banner.replaceChildren(copy, actions);
    banner.hidden = false;
  }

  async function checkSavedEntryBanner() {
    if (!window.location.protocol.startsWith('http')) return;
    let saved = null;
    try {
      const raw = localStorage.getItem('cotfa_last_entry');
      if (raw) saved = JSON.parse(raw);
    } catch {
      saved = null;
    }
    if (!saved || !saved.referenceCode || !saved.email) return;

    const refInp = document.getElementById('status-ref-code');
    const emailInp = document.getElementById('status-driver-email');
    if (refInp && !refInp.value) refInp.value = saved.referenceCode;
    if (emailInp && !emailInp.value) emailInp.value = saved.email;

    try {
      const res = await fetch('/api/public/entry-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ referenceCode: saved.referenceCode, email: saved.email }),
      });
      if (!res.ok) return;
      const data = await res.json();
      renderTopNotificationBanner(data);
      const statusCard = document.getElementById('status-result-card');
      if (statusCard) renderStatusNotifications(statusCard, data);
    } catch {
      // Silent fallback
    }
  }

  const entryStatusForm = document.getElementById('entry-status-form');
  if (entryStatusForm) {
    const stErr = document.getElementById('status-form-error');
    const stCard = document.getElementById('status-result-card');

    entryStatusForm.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (stErr) stErr.hidden = true;
      if (stCard) stCard.hidden = true;
      const refCode = document.getElementById('status-ref-code').value.trim().toUpperCase();
      const email = document.getElementById('status-driver-email').value.trim().toLowerCase();
      if (!refCode || !isValidEmail(email)) {
        if (stErr) {
          stErr.textContent = 'Please enter a valid Entry Reference Code and Driver Email.';
          stErr.hidden = false;
        }
        return;
      }
      try {
        const res = await fetch('/api/public/entry-status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ referenceCode: refCode, email }),
        });
        const parsed = await parseApiResponse(res, 'Could not retrieve entry status.');
        if (!parsed.ok) {
          if (stErr) {
            stErr.textContent = parsed.data.error;
            stErr.hidden = false;
          }
          return;
        }
        try {
          localStorage.setItem('cotfa_last_entry', JSON.stringify({ referenceCode: refCode, email }));
        } catch {
          // Ignore storage restrictions
        }
        renderStatusNotifications(stCard, parsed.data);
        renderTopNotificationBanner(parsed.data);
      } catch {
        if (stErr) {
          stErr.textContent = 'Unable to reach status server. Please try again.';
          stErr.hidden = false;
        }
      }
    });
  }

  function initTawkLiveChat() {
    if (!window.location.protocol.startsWith('http')) return;
    if (document.getElementById('tawk-embed-script')) return;
    window.Tawk_API = window.Tawk_API || {};
    window.Tawk_LoadStart = new Date();
    const s1 = document.createElement('script');
    const s0 = document.getElementsByTagName('script')[0];
    s1.id = 'tawk-embed-script';
    s1.async = true;
    s1.src = 'https://embed.tawk.to/6b1792832539f841cf4be680/1k9a18lfo';
    s1.charset = 'UTF-8';
    s1.setAttribute('crossorigin', '*');
    if (s0 && s0.parentNode) {
      s0.parentNode.insertBefore(s1, s0);
    } else {
      document.head.appendChild(s1);
    }
  }

  hydrateFromDatabase();
  checkSavedEntryBanner();
  initTawkLiveChat();
})();
