(function () {
    // Mobile menu
    const toggle = document.querySelector('.menu-toggle');
    const nav = document.getElementById('nav');
    if (toggle && nav) {
        toggle.addEventListener('click', () => {
            const open = nav.classList.toggle('open');
            toggle.setAttribute('aria-expanded', open);
        });
        nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
            nav.classList.remove('open');
            toggle.setAttribute('aria-expanded', 'false');
        }));
    }


    // Header: visible while scrolling, hides once scrolling stops (stays at page top)
    const header = document.querySelector('.site-header');
    if (header) {
        let t, hovering = false;
        const keep = () => hovering || window.scrollY < 10 ||
            (nav && nav.classList.contains('open')) || header.contains(document.activeElement);
        const hideLater = () => { clearTimeout(t); t = setTimeout(() => { if (!keep()) header.classList.add('hide'); }, 1200); };
        window.addEventListener('scroll', () => { header.classList.remove('hide'); hideLater(); }, { passive: true });
        header.addEventListener('mouseenter', () => { hovering = true; header.classList.remove('hide'); });
        header.addEventListener('mouseleave', () => { hovering = false; hideLater(); });
        header.addEventListener('focusin', () => header.classList.remove('hide'));
    }

    // Footer year
    const year = document.getElementById('year');
    if (year) year.textContent = new Date().getFullYear();

    // Enquiry form (set data-endpoint on the form in contact.html to receive enquiries)
    const form = document.getElementById('enquiry');
    if (form) {
        const status = form.querySelector('.form-status');
        form.addEventListener('submit', async e => {
            e.preventDefault();
            if (!form.checkValidity()) { form.reportValidity(); return; }
            const url = form.dataset.endpoint;
            if (!url) { status.textContent = 'This form is not connected yet. Add your form endpoint to data-endpoint in contact.html.'; return; }
            const btn = form.querySelector('button');
            btn.disabled = true; status.textContent = 'Sending...';
            try {
                const r = await fetch(url, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
                if (!r.ok) throw new Error('bad response');
                form.reset(); status.textContent = 'Thank you. Your enquiry has been sent and our team will be in touch.';
            } catch (err) { status.textContent = 'Something went wrong. Please try again.'; }
            btn.disabled = false;
        });
    }

    // Scroll-reveal statement (About page): letters rise into place from below as you scroll
    const st = document.querySelector('.scroll-text');
    if (st) {
        const chars = [];
        st.querySelectorAll('p').forEach(p => {
            const toks = [];
            const walk = (n, hl) => n.childNodes.forEach(k => {
                if (k.nodeType === 3) [...k.textContent].forEach(c => toks.push({ c, hl }));
                else if (k.nodeType === 1) walk(k, hl || k.tagName === 'MARK');
            });
            walk(p, false);
            p.textContent = '';
            let w = null, gap = true;
            toks.forEach(t => {
                if (/\s/.test(t.c)) { w = null; if (!gap) { p.appendChild(document.createTextNode(' ')); gap = true; } return; }
                if (!w) { w = document.createElement('span'); w.className = 'w'; p.appendChild(w); }
                const s = document.createElement('span');
                s.className = t.hl ? 'ch hl' : 'ch';
                s.textContent = t.c;
                w.appendChild(s);
                chars.push({ el: s, t: -1 });
                gap = false;
            });
        });
        st.classList.add('ready');
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const N = chars.length, WAVE = 28;
        const update = () => {
            const r = st.getBoundingClientRect();
            const P = Math.min(1, Math.max(0, (window.innerHeight * 0.75 - r.top) / r.height));
            const c = P * (N + WAVE);
            chars.forEach((o, i) => {
                let t = still ? 1 : Math.min(1, Math.max(0, (c - i) / WAVE));
                t = Math.round(t * t * (3 - 2 * t) * 50) / 50;
                if (t !== o.t) { o.t = t; o.el.style.setProperty('--t', t); }
            });
        };
        let queued = false;
        const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; update(); }); } };
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll);
        update();
    }

    // Core Values vertical carousel (About page)
    const valuesCarousel = document.querySelector('.values-carousel');
    if (valuesCarousel) {
        const track = valuesCarousel.querySelector('.values-track');
        const slides = [...track.querySelectorAll('.value-card')];
        const prevBtn = valuesCarousel.querySelector('[data-direction="previous"]');
        const nextBtn = valuesCarousel.querySelector('[data-direction="next"]');
        const markersNav = valuesCarousel.querySelector('.values-markers');
        const statusEl = valuesCarousel.querySelector('[role="status"]');
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        if (track && slides.length) {
            const markers = markersNav ? slides.map((slide, index) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.setAttribute('aria-label', slide.dataset.markerName || `Go to slide ${index + 1}`);
                btn.addEventListener('click', () => scrollToSlide(index));
                markersNav.appendChild(btn);
                return btn;
            }) : [];

            let activeIndex = 0;
            let settledIndex = 0;
            let pendingTarget = null;
            let scrollRaf = null;
            let settleTimer = null;
            let userInteracted = false;

            const getNearestIndex = () => {
                const center = track.scrollTop + track.clientHeight / 2;
                let nearest = 0;
                let minDist = Infinity;
                slides.forEach((slide, i) => {
                    const slideCenter = slide.offsetTop + slide.offsetHeight / 2;
                    const dist = Math.abs(slideCenter - center);
                    if (dist < minDist) {
                        minDist = dist;
                        nearest = i;
                    }
                });
                return nearest;
            };

            const setActiveMarker = (index) => {
                if (index === activeIndex && markers[index]?.getAttribute('aria-current') === 'true') return;
                activeIndex = index;
                markers.forEach((m, i) => {
                    if (i === index) m.setAttribute('aria-current', 'true');
                    else m.removeAttribute('aria-current');
                });
            };

            const updateButtons = (index) => {
                if (!prevBtn || !nextBtn) return;
                const wasPrevFocused = document.activeElement === prevBtn;
                const wasNextFocused = document.activeElement === nextBtn;
                prevBtn.disabled = index <= 0;
                nextBtn.disabled = index >= slides.length - 1;
                if (prevBtn.disabled && wasPrevFocused && !nextBtn.disabled) nextBtn.focus();
                else if (nextBtn.disabled && wasNextFocused && !prevBtn.disabled) prevBtn.focus();
            };

            const scrollToSlide = (index) => {
                const target = Math.max(0, Math.min(slides.length - 1, index));
                const slide = slides[target];
                const targetTop = slide.offsetTop - (track.clientHeight - slide.offsetHeight) / 2;
                userInteracted = true;
                pendingTarget = target;
                setActiveMarker(target);
                track.scrollTo({
                    top: Math.max(0, targetTop),
                    behavior: reducedMotion ? 'auto' : 'smooth'
                });
            };

            const onSettle = () => {
                const current = pendingTarget !== null ? pendingTarget : getNearestIndex();
                pendingTarget = null;
                setActiveMarker(current);
                updateButtons(current);
                if (userInteracted && current !== settledIndex && statusEl) {
                    statusEl.textContent = `Slide ${current + 1} of ${slides.length}`;
                }
                settledIndex = current;
            };

            if (prevBtn) {
                prevBtn.addEventListener('click', () => {
                    const base = pendingTarget !== null ? pendingTarget : getNearestIndex();
                    scrollToSlide(base - 1);
                });
            }

            if (nextBtn) {
                nextBtn.addEventListener('click', () => {
                    const base = pendingTarget !== null ? pendingTarget : getNearestIndex();
                    scrollToSlide(base + 1);
                });
            }

            track.addEventListener('scroll', () => {
                userInteracted = true;
                if (pendingTarget === null && !scrollRaf) {
                    scrollRaf = requestAnimationFrame(() => {
                        scrollRaf = null;
                        setActiveMarker(getNearestIndex());
                    });
                }
                if (!('onscrollend' in window)) {
                    clearTimeout(settleTimer);
                    settleTimer = setTimeout(onSettle, 120);
                }
            }, { passive: true });

            if ('onscrollend' in window) {
                track.addEventListener('scrollend', onSettle);
            }

            setActiveMarker(0);
            updateButtons(0);
        }
    }

    // Services page: scroll reveal, active sticky rail, and cursor spotlight
    const svcCards = [...document.querySelectorAll('.svc-card')];
    if (svcCards.length) {
        const railLinks = [...document.querySelectorAll('.svc-rail__link')];
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        if (!reduced && 'IntersectionObserver' in window) {
            svcCards.forEach(card => card.classList.add('reveal-pending'));
            const revealObs = new IntersectionObserver((entries, obs) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('is-visible');
                        obs.unobserve(entry.target);
                    }
                });
            }, { threshold: 0.14, rootMargin: '0px 0px -40px 0px' });
            svcCards.forEach(card => revealObs.observe(card));
        }

        if (railLinks.length && 'IntersectionObserver' in window) {
            const setActiveRail = (id) => {
                railLinks.forEach(link => {
                    link.classList.toggle('is-active', link.dataset.target === id);
                });
            };
            const navObs = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) setActiveRail(entry.target.id);
                });
            }, { rootMargin: '-32% 0px -52% 0px' });
            svcCards.forEach(card => navObs.observe(card));
        }

        if (!reduced) {
            svcCards.forEach(card => {
                let raf = null;
                card.addEventListener('pointermove', (e) => {
                    if (raf) return;
                    const { clientX, clientY } = e;
                    raf = requestAnimationFrame(() => {
                        raf = null;
                        const rect = card.getBoundingClientRect();
                        card.style.setProperty('--mx', `${clientX - rect.left}px`);
                        card.style.setProperty('--my', `${clientY - rect.top}px`);
                    });
                }, { passive: true });
            });
        }
    }

    // Hero carousel (crossfade, autoplay, dots, pauses on hover)
    const hero = document.querySelector('.hero-visual');
    if (!hero) return;
    const slides = [...hero.querySelectorAll('.slide')];
    const dotsBox = hero.querySelector('.dots');
    const delay = 3000;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let current = 0, timer;

    const dots = slides.map((s, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', 'Show slide ' + (i + 1));
        b.addEventListener('click', () => { show(i); restart(); });
        dotsBox.appendChild(b);
        return b;
    });

    function show(i) {
        current = (i + slides.length) % slides.length;
        slides.forEach((s, n) => s.classList.toggle('active', n === current));
        dots.forEach((d, n) => d.classList.toggle('on', n === current));
    }
    function start() { if (!reduced) timer = setInterval(() => show(current + 1), delay); }
    function restart() { clearInterval(timer); start(); }

    hero.addEventListener('mouseenter', () => clearInterval(timer));
    hero.addEventListener('mouseleave', restart);
    show(0);
    start();
})();