import { Link } from "react-router-dom";
import { useEffect, useRef } from "react";
import DirectionHover from "./Components/DirectionHover";
import StepCoverflowCarousel from "./Components/StepCoverflowCarousel";
import { useSadewaScroll } from "./utils/useSadewaScroll";
import "./styles/SadewaScroll.css";

const steps = [
  {
    number: "01",
    title: "Discover Opportunities",
    description:
      "Explore college societies, discover recruitment drives, and find communities that match your interests and skills.",
  },
  {
    number: "02",
    title: "Show Your Potential",
    description:
      "Apply, attempt skill-based assessments, showcase your projects, and demonstrate what you can actually build.",
  },
  {
    number: "03",
    title: "Grow & Get Selected",
    description:
      "Complete practical challenges, receive mentor feedback, track your progress, and earn your place.",
  },
];

const features = [
  {
    title: "Skill-Based Recruitment",
    description:
      "Go beyond academic scores with practical assessments that highlight technical knowledge, creativity, and problem-solving.",
  },
  {
    title: "AI-Powered Insights",
    description:
      "Understand your strengths and areas for improvement through AI-assisted analysis backed by real performance evidence.",
  },
  {
    title: "Continuous Growth",
    description:
      "Track projects, deadlines, GitHub contributions, and mentor feedback throughout your recruitment journey.",
  },
  {
    title: "Transparent Selection",
    description:
      "Understand how your performance is evaluated through structured criteria and transparent scoring.",
  },
];

function LandingPage() {
  const landingRef = useRef(null);
  const featureRef = useRef(null);

  useSadewaScroll(landingRef);

  useEffect(() => {
    const section = featureRef.current;

    if (!section) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          section.classList.remove("animate-features");
          void section.offsetWidth;

          section.classList.add("animate-features");
        }
      },
      {
        threshold: 0.25,
      }
    );

    observer.observe(section);

    return () => observer.disconnect();
  }, []);

  return (
    <div className="landing-wrapper" ref={landingRef}>
      <main className="landing-container">
        <header className="landing-navbar">
          <Link to="/" className="brand">
            <img src="/logo.jpeg" alt="Socia Logo" />
          </Link>
          <nav className="nav-links" aria-label="Primary navigation">
            <a href="#home">Home</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#features">Features</a>
            <a href="#about">About</a>
          </nav>
          <Link to="/login" className="nav-cta">
            Get Started
          </Link>
        </header>

        <section className="hero-section" id="home">
          <div
            className="hero-circle-wrapper"
            aria-hidden="true"
            data-sadewa-reveal="hero-dome"
            data-sadewa-mount="true"
            data-sadewa-parallax="hero-circle"
          >
            <div className="hero-circle-dome"></div>
            <div className="hero-circle-rotator">
              <div className="hero-circle-ring ring-main"></div>
              <div className="hero-circle-ring ring-dashed"></div>
              <div className="hero-circle-ring ring-accent"></div>
            </div>
          </div>
          <div className="hero-content" data-sadewa-parallax="hero-content">
            <h1 className="animate-hero-title hero-heading">
              <span
                className="sadewa-line-reveal"
                data-sadewa-reveal="slide-x"
                data-sadewa-mount="true"
                style={{ "--sadewa-delay": "0.1s" }}
              >
                <DirectionHover title="Beyond Marks." />
              </span>
              <br />
              <span
                className="sadewa-line-reveal"
                data-sadewa-reveal="slide-x"
                data-sadewa-mount="true"
                style={{ "--sadewa-delay": "0.22s" }}
              >
                <DirectionHover title="Beyond Interviews." />
              </span>
              <br />
              <span
                className="sadewa-line-reveal"
                data-sadewa-reveal="slide-x"
                data-sadewa-mount="true"
                style={{ "--sadewa-delay": "0.34s" }}
              >
                <DirectionHover title="Discover Real Potential." />
              </span>
            </h1>

            <span
              className="sadewa-inline-reveal"
              data-sadewa-reveal="slide-x"
              data-sadewa-mount="true"
              style={{ "--sadewa-delay": "0.46s" }}
            >
              <Link to="/register" className="primary-button">
                Begin Your Journey
              </Link>
            </span>
          </div>
        </section>

        <section className="intro-section" id="how-it-works">
          <span
            className="eyebrow"
            data-sadewa-reveal="slide-x"
            style={{ "--sadewa-delay": "0s" }}
          >
            YOUR JOURNEY STARTS HERE
          </span>
          <h2 className="hero-heading">
            <span
              className="sadewa-line-reveal"
              data-sadewa-reveal="slide-x"
              style={{ "--sadewa-delay": "0.1s" }}
            >
              <DirectionHover title="Your talent is more than" />
            </span>
            <br />
            <span
              className="sadewa-line-reveal"
              data-sadewa-reveal="slide-x"
              style={{ "--sadewa-delay": "0.2s" }}
            >
              <DirectionHover title="what's written on paper." />
            </span>
          </h2>
          <p
            className="intro-description"
            data-sadewa-reveal="slide-x"
            style={{ "--sadewa-delay": "0.28s" }}
          >
            Socia brings students, mentors, and college
            societies together to make recruitment more meaningful,
            transparent, and focused on real-world abilities.
          </p>

          <div
            className="sadewa-parallax-layer"
            data-sadewa-parallax="y"
            data-sadewa-speed="26"
          >
            <div
              data-sadewa-reveal="scale-in"
              style={{ "--sadewa-delay": "0.18s" }}
            >
              <StepCoverflowCarousel steps={steps} />
            </div>
          </div>
        </section>
        <section
          className="feature-section"
          id="features"
          ref={featureRef}
        >
          <div className="feature-header">
            <span
              className="eyebrow"
              data-sadewa-reveal="slide-x"
              style={{ "--sadewa-delay": "0s" }}
            >
              WHAT MAKES US DIFFERENT
            </span>
            <h2
              data-sadewa-reveal="slide-x"
              style={{ "--sadewa-delay": "0.12s" }}
            >
              A better way to discover potential.
            </h2>
          </div>

          <div
            className="feature-infographic sadewa-parallax-layer"
            data-sadewa-parallax="y"
            data-sadewa-speed="20"
          >
            <svg
              className="feature-path-svg"
              viewBox="0 0 1120 430"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                className="feature-main-path"
                d="M 55 95 H 125 C 185 95, 225 135, 225 195 V 255 C 225 325, 280 375, 345 375 C 410 375, 465 325, 465 255 V 195 C 465 125, 520 75, 585 75 C 650 75, 705 125, 705 195 V 255 C 705 325, 760 375, 825 375 C 890 375, 945 325, 945 255 V 165 C 945 115, 985 80, 1035 80 H 1075"
                stroke="#6b838a"
                strokeWidth="1.6"
                pathLength="100"
              />
              <path
                className="feature-dashed-loop"
                d="M 480 265 C 480 320, 528 360, 585 360 C 642 360, 690 320, 690 265"
                stroke="#6b838a"
                strokeWidth="1.4"
                strokeDasharray="6 6"
              />
              <polygon className="feature-loop-arrow" points="555,357 564,352 563,362" fill="#6ba9bc" />
              <polygon className="feature-loop-arrow" points="622,356 631,351 630,361" fill="#6ba9bc" />
              <polygon className="feature-end-arrow" points="1085,80 1072,73 1072,87" fill="#6b838a" />

              <circle className="feature-node node-1" cx="55" cy="95" r="16" fill="#6ba9bc" />
              <circle className="feature-node node-2" cx="222" cy="182" r="24" fill="#73aabd" />
              <circle className="feature-node node-3" cx="222" cy="252" r="38" fill="#6ba9bc" />
              <circle className="feature-node node-4" cx="465" cy="185" r="32" fill="#73aabd" />
              <circle className="feature-node node-5" cx="705" cy="252" r="34" fill="#6ba9bc" />
              <circle className="feature-node node-6" cx="945" cy="195" r="26" fill="#73aabd" />
            </svg>

            <div className="infographic-item item-1">
              <h3>{features[0].title}</h3>
              <p>{features[0].description}</p>
            </div>

            <div className="infographic-item item-2">
              <h3>{features[1].title}</h3>
              <p>{features[1].description}</p>
            </div>

            <div className="infographic-item item-3">
              <h3>{features[2].title}</h3>
              <p>{features[2].description}</p>
            </div>

            <div className="infographic-item item-4">
              <h3>{features[3].title}</h3>
              <p>{features[3].description}</p>
            </div>

            <div className="infographic-item item-5">
              <h3>Mentor-Backed Selection</h3>
              <p>
                Receive actionable feedback from society leads and seniors so
                every round becomes a real learning milestone.
              </p>
            </div>
          </div>
        </section>

        <section className="quote-section">
          <span
            className="eyebrow"
            data-sadewa-reveal="slide-x"
            style={{ "--sadewa-delay": "0s" }}
          >
            OUR PHILOSOPHY
          </span>
          <h2 data-sadewa-reveal="slide-up" style={{ "--sadewa-delay": "0.1s" }}>
            <span
              className="sadewa-drift-line"
              data-sadewa-parallax="x-left"
              data-sadewa-speed="36"
            >
              Great potential cannot always
            </span>
            <br />
            <span
              className="sadewa-drift-line"
              data-sadewa-parallax="x-right"
              data-sadewa-speed="36"
            >
              be measured by marks alone.
            </span>
          </h2>
        </section>

        <section className="about-section" id="about">
          <div
            className="about-content sadewa-parallax-layer"
            data-sadewa-parallax="y"
            data-sadewa-speed="22"
          >
            <span
              className="eyebrow"
              data-sadewa-reveal="slide-x"
              style={{ "--sadewa-delay": "0s" }}
            >
              ABOUT SOCIETYSELECT
            </span>
            <h2
              data-sadewa-reveal="slide-x"
              style={{ "--sadewa-delay": "0.12s" }}
            >
              Your journey deserves
              <br />
              a more <em>meaningful</em>
              <br />
              beginning.
            </h2>
            <p
              data-sadewa-reveal="slide-x"
              style={{ "--sadewa-delay": "0.24s" }}
            >
              Traditional recruitment often focuses on examination
              scores and interviews. But talent goes beyond that.
              Socia creates a complete ecosystem where
              students can showcase practical skills, work on projects,
              receive mentorship, and demonstrate consistent growth.
            </p>
          </div>
          <div
            className="about-image"
            data-sadewa-reveal="image-reveal"
            data-sadewa-parallax="y"
            data-sadewa-speed="-22"
            style={{ "--sadewa-delay": "0.15s" }}
          >
            <img
              src="https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=900&auto=format&fit=crop&q=85"
              alt="College students learning and collaborating"
              loading="lazy"
            />
          </div>
        </section>

        <section className="final-cta">
          <span
            className="eyebrow light-eyebrow"
            data-sadewa-reveal="slide-x"
            style={{ "--sadewa-delay": "0s" }}
          >
            YOUR NEXT CHAPTER STARTS NOW
          </span>
          <h2
            data-sadewa-reveal="slide-up"
            style={{ "--sadewa-delay": "0.1s" }}
          >
            Don't just apply.
            <br />
            Show what you can do.
          </h2>
          <p
            data-sadewa-reveal="slide-up"
            style={{ "--sadewa-delay": "0.2s" }}
          >
            Find your community. Build your skills. Make your potential count.
          </p>
          <span
            className="sadewa-inline-reveal"
            data-sadewa-reveal="slide-up"
            style={{ "--sadewa-delay": "0.3s" }}
          >
            <Link to="/register" className="cta-light-button">
              Get Started Today
            </Link>
          </span>
        </section>

        <footer className="landing-footer">
          <Link
            to="/"
            className="brand"
            data-sadewa-reveal="slide-up"
            style={{ "--sadewa-delay": "0s" }}
          >
            <img src="/logo.jpeg" alt="Socia" />
          </Link>
          <p
            data-sadewa-reveal="slide-up"
            style={{ "--sadewa-delay": "0.08s" }}
          >
            Beyond Marks. Beyond Interviews. Discover Real Potential.
          </p>
          <div
            className="footer-links"
            data-sadewa-reveal="slide-up"
            style={{ "--sadewa-delay": "0.16s" }}
          >
            <a href="#home">Home</a>
            <a href="#features">Features</a>
            <a href="#about">About</a>
            <Link to="/login">Login</Link>
          </div>
          <span
            className="copyright"
            data-sadewa-reveal="slide-up"
            style={{ "--sadewa-delay": "0.22s" }}
          >
            © 2026 Socia. All rights reserved.
          </span>
        </footer>
      </main>
    </div>
  );
}

export default LandingPage;
