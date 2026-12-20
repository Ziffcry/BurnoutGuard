
    const carousel = document.getElementById('wellbeingCarousel');
    const track = document.getElementById('sliderTrack');
    const slides = [...track.children];
    const dots = [...carousel.querySelectorAll('.dot')];
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let current = 0, paused = motionPreference.matches, timer, hovering = false;
    function showSlide(index, announce = false) {
        current = (index + slides.length) % slides.length;
        track.style.transform = `translateX(-${current * 100}%)`;
        slides.forEach((slide, i) => {
            slide.setAttribute('aria-hidden', String(i !== current));
            slide.inert = i !== current;
            dots[i].classList.toggle('active', i === current);
            if (i === current) dots[i].setAttribute('aria-current', 'true');
            else dots[i].removeAttribute('aria-current');
        });
        if (announce) document.getElementById('slideStatus').textContent = `Slide ${current + 1} of ${slides.length}`;
    }
    function syncPlayback() {
        clearInterval(timer);
        if (!paused && !hovering && !document.hidden && !carousel.contains(document.activeElement)) timer = setInterval(() => showSlide(current + 1), 7000);
    }
    function navigate(index) { showSlide(index, true); syncPlayback(); }
    carousel.querySelector('.prev').addEventListener('click', () => navigate(current - 1));
    carousel.querySelector('.next').addEventListener('click', () => navigate(current + 1));
    dots.forEach((dot, i) => dot.addEventListener('click', () => navigate(i)));
    carousel.addEventListener('mouseenter', () => { hovering = true; syncPlayback(); });
    carousel.addEventListener('mouseleave', () => { hovering = false; syncPlayback(); });
    carousel.addEventListener('focusin', syncPlayback);
    carousel.addEventListener('focusout', () => setTimeout(syncPlayback, 0));
    document.addEventListener('visibilitychange', syncPlayback);
    motionPreference.addEventListener('change', e => { paused = e.matches; syncPlayback(); });
    carousel.addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); navigate(current + (e.key === 'ArrowRight' ? 1 : -1)); }
    });
    showSlide(0); syncPlayback();
