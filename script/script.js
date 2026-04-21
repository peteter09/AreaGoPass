// FADE-IN ON SCROLL
const reveals = document.querySelectorAll(".reveal");

const observer = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      e.target.classList.add("show");
    }
  });
}, { threshold: 0.2 });

reveals.forEach(el => observer.observe(el));


// PARALLAX VIDEO
const video = document.querySelector(".hero video");

window.addEventListener("scroll", () => {
  if (video) {
    video.style.transform = `translateY(${window.scrollY * 0.3}px)`;
  }
});


// APPLE STYLE STORY SCROLL
const steps = document.querySelectorAll(".story-step");
const story = document.querySelector(".story");

window.addEventListener("scroll", () => {
  if (!story) return;

  const rect = story.getBoundingClientRect();
  const progress = Math.min(Math.max(-rect.top / rect.height, 0), 1);

  const index = Math.floor(progress * steps.length * 1.5);

  steps.forEach((step, i) => {
    step.classList.toggle("active", i === index);
  });
});

document.getElementById("learnBtn").addEventListener("click", (e) => {
  e.preventDefault();

  window.scrollBy({
    top: window.innerHeight * 0.8,
    behavior: "smooth"
  });
});