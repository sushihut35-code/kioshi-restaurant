// Header Background on Scroll
const header = document.querySelector('.header');

if (header) {
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            header.classList.add('scrolled');
        } else {
            header.classList.remove('scrolled');
        }
    });
}

// Hamburger Menu Toggle
const hamburger = document.getElementById('hamburger');
const nav = document.getElementById('nav');

if (hamburger && nav) {
    hamburger.addEventListener('click', () => {
        hamburger.classList.toggle('active');
        nav.classList.toggle('active');
    });

    // Close menu when clicking a nav link
    nav.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', () => {
            hamburger.classList.remove('active');
            nav.classList.remove('active');
        });
    });
}

// Close menu when clicking outside
document.addEventListener('click', (e) => {
    if (hamburger && nav && !nav.contains(e.target) && !hamburger.contains(e.target)) {
        hamburger.classList.remove('active');
        nav.classList.remove('active');
    }
});

// Smooth Scrolling - Only for anchor links within the same page
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const targetId = this.getAttribute('href');
        const targetElement = document.querySelector(targetId);

        if (targetElement) {
            const headerHeight = document.querySelector('.header').offsetHeight;
            const targetPosition = targetElement.offsetTop - headerHeight;

            window.scrollTo({
                top: targetPosition,
                behavior: 'smooth'
            });
        }
    });
});

// Ensure external page links work normally
document.querySelectorAll('a[href^="menu-"]').forEach(link => {
    link.addEventListener('click', function (e) {
        // Let the default behavior work for external page links
    });
});

// Fade-in Animation on Scroll
const observerOptions = {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
};

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('visible');
        }
    });
}, observerOptions);

// Observe all sections
document.querySelectorAll('section').forEach(section => {
    section.classList.add('fade-in');
    observer.observe(section);
});

// Dynamic Year Calculation and Update
const currentYear = new Date().getFullYear();
const foundedYear = 1980;
const sushiYear = 1996;
const movedYear = 2017;

// Calculate years since each milestone
const yearsSinceFounded = currentYear - foundedYear;
const yearsSinceSushi = currentYear - sushiYear;
const yearsSinceMoved = currentYear - movedYear;

// Convert to Arabic numbers (just return the number as is)
const arabicNumber = (num) => {
    return num;
};

// Arabic numbers for years
const yearsSinceFoundedText = arabicNumber(yearsSinceFounded);
const yearsSinceSushiText = arabicNumber(yearsSinceSushi);
const yearsSinceMovedText = arabicNumber(yearsSinceMoved);

// Update hero section
const yearsSinceFoundedElement = document.getElementById('years-since-founded');
if (yearsSinceFoundedElement) {
    yearsSinceFoundedElement.textContent = yearsSinceFoundedText;
}

// Update year numbers written in body text (js-years class)
document.querySelectorAll('.js-years').forEach(el => {
    el.textContent = yearsSinceFoundedText;
});

// Update timeline section
const yearsSinceFounded2Element = document.getElementById('years-since-founded-2');
const yearsSinceMovedElement = document.getElementById('years-since-moved');
if (yearsSinceFounded2Element) {
    yearsSinceFounded2Element.textContent = yearsSinceFoundedText;
}
if (yearsSinceMovedElement) {
    yearsSinceMovedElement.textContent = yearsSinceMovedText;
}

// Update footer
const yearsSinceFoundedFooterElement = document.getElementById('years-since-founded-footer');
if (yearsSinceFoundedFooterElement) {
    // Remove existing year element if any
    const existingYearElement = document.querySelector('.year-info');
    if (existingYearElement) {
        existingYearElement.remove();
    }

    // Add current year info below shop name
    const footerName = document.querySelector('.footer-name');
    if (footerName) {
        const yearElement = document.createElement('p');
        yearElement.className = 'year-info';
        yearElement.style.fontSize = '0.9rem';
        yearElement.style.color = 'var(--text-secondary)';
        yearElement.style.marginTop = '10px';
        yearElement.textContent = `創業${yearsSinceFoundedText}年（食事処から）`;
        footerName.parentNode.insertBefore(yearElement, footerName.nextSibling);
    }

    // Update the tagline year
    yearsSinceFoundedFooterElement.textContent = yearsSinceFoundedText;
}

// （開発用のconsole.logは本番用に削除済み）
