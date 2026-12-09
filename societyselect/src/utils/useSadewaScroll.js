import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

/**
 * Initializes Sadewa-style Lenis inertial smooth scrolling,
 * scroll-triggered element reveals, and scroll-linked parallax/drift
 * scoped strictly to the LandingPage lifecycle.
 */
export function useSadewaScroll(containerRef) {
  useEffect(() => {
    const root = containerRef?.current;
    if (!root) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const revealNodes = Array.from(
      root.querySelectorAll("[data-sadewa-reveal]")
    );
    const parallaxNodes = Array.from(
      root.querySelectorAll("[data-sadewa-parallax]")
    );

    if (prefersReducedMotion) {
      revealNodes.forEach((el) => {
        el.classList.add("is-sadewa-visible", "is-sadewa-settled");
      });
      return;
    }

    // Initialize Lenis inertial smooth scroll
    const lenis = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.1,
      anchors: {
        offset: -16,
      },
    });

    // Compute scroll-linked transforms (matching Sadewa's onScrollTarget y/x drift)
    const updateParallax = () => {
      const vh = window.innerHeight || 900;

      for (const el of parallaxNodes) {
        const rect = el.getBoundingClientRect();
        if (rect.bottom < -180 || rect.top > vh + 180) continue;

        const mode = el.dataset.sadewaParallax || "y";

        if (mode === "hero-circle") {
          const scrollRatio = Math.max(0, Math.min(1, (window.scrollY || 0) / (vh * 0.9)));
          el.style.setProperty("--sadewa-y", `${(scrollRatio * 46).toFixed(2)}px`);
          el.style.setProperty("--sadewa-scale", `${(1 + scrollRatio * 0.05).toFixed(4)}`);
          continue;
        }

        if (mode === "hero-content") {
          const scrollRatio = Math.max(0, Math.min(1, (window.scrollY || 0) / (vh * 0.75)));
          el.style.setProperty("--sadewa-y", `${(scrollRatio * -34).toFixed(2)}px`);
          el.style.setProperty(
            "--sadewa-opacity",
            `${Math.max(0.25, 1 - scrollRatio * 0.65).toFixed(3)}`
          );
          continue;
        }

        const speed = Number.parseFloat(el.dataset.sadewaSpeed || "40");
        const center = rect.top + rect.height * 0.5;

        if (mode === "x-left" || mode === "x-right") {
          // Glides horizontally into dead-center (0px) as the section reaches viewport center
          const dir = mode === "x-left" ? -1 : 1;
          const dist = Math.max(0, Math.min(1, (center - vh * 0.54) / (vh * 0.55)));
          const offset = dist * speed * dir;
          el.style.setProperty("--sadewa-x", `${offset.toFixed(2)}px`);
        } else {
          // Vertical scroll-linked depth drift
          const progress = Math.max(0, Math.min(1, (vh - rect.top) / (vh + rect.height)));
          const offset = (0.5 - progress) * speed;
          el.style.setProperty("--sadewa-y", `${offset.toFixed(2)}px`);
        }
      }
    };

    // Intercept hash anchor clicks inside landing page for smooth Lenis scrolling
    const handleAnchorClick = (event) => {
      const anchor = event.target?.closest?.('a[href^="#"]');
      if (!anchor) return;
      const hash = anchor.getAttribute("href");
      if (!hash || hash === "#") return;
      const target = root.querySelector(hash) || document.querySelector(hash);
      if (!target) return;

      event.preventDefault();
      lenis.scrollTo(target, {
        offset: -16,
        duration: 1.15,
      });
    };

    root.addEventListener("click", handleAnchorClick);
    lenis.on("scroll", updateParallax);

    // Trigger initial mount reveals (hero elements) cleanly on next frame
    let mountRaf = 0;
    let settleTimer = 0;
    const mountNodes = [];
    const scrollNodes = [];

    for (const el of revealNodes) {
      if (el.dataset.sadewaMount === "true") {
        mountNodes.push(el);
      } else {
        scrollNodes.push(el);
      }
    }

    mountRaf = requestAnimationFrame(() => {
      mountNodes.forEach((el) => el.classList.add("is-sadewa-visible"));
      updateParallax();
      settleTimer = window.setTimeout(() => {
        mountNodes.forEach((el) => el.classList.add("is-sadewa-settled"));
      }, 1100);
    });

    // Observe scroll-triggered elements (matching Sadewa's onInView once: true)
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-sadewa-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      {
        threshold: 0.14,
        rootMargin: "0px 0px -6% 0px",
      }
    );

    scrollNodes.forEach((el) => observer.observe(el));

    // Lenis RAF loop
    let rafId = 0;
    const raf = (time) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    const handleResize = () => {
      lenis.resize();
      updateParallax();
    };
    window.addEventListener("resize", handleResize, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(mountRaf);
      window.clearTimeout(settleTimer);
      observer.disconnect();
      root.removeEventListener("click", handleAnchorClick);
      window.removeEventListener("resize", handleResize);
      lenis.destroy();
    };
  }, [containerRef]);
}
