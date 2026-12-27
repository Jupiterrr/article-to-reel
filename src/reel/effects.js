// Runs inside the player page. Every effect has a fixed start time, so jumping to any moment works.
const timeline = gsap.timeline({ paused: true })
const all = (selector) => [...document.querySelectorAll(selector)]
const wipe = { hidden: 'inset(-10% 100% -10% -2%)', shown: 'inset(-10% -4% -10% -2%)' }

const effects = {
  show(selector, at) {
    timeline.fromTo(selector, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.001 }, at)
  },
  hide(selector, at) {
    timeline.to(selector, { autoAlpha: 0, duration: 0.001 }, at)
  },
  fade(selector, at, duration = 0.3) {
    timeline.fromTo(selector, { autoAlpha: 0 }, { autoAlpha: 1, duration, ease: 'none' }, at)
  },
  wordBuild(selector, at, gap) {
    all(selector).forEach((word, i) => effects.show(word, at + i * gap))
  },
  wipeIn(selector, at, duration = 0.45) {
    timeline.fromTo(
      selector,
      { clipPath: wipe.hidden },
      { clipPath: wipe.shown, duration, ease: 'power2.out' },
      at,
    )
  },
  wipeOut(selector, at) {
    timeline.to(
      selector,
      { clipPath: 'inset(-20% -20% -20% 120%)', duration: 0.35, ease: 'power2.in' },
      at,
    )
  },
  // Wide words close up, one after another.
  spread(selector, at) {
    timeline.fromTo(
      selector,
      { autoAlpha: 0, scaleX: 1.35 },
      { autoAlpha: 1, scaleX: 1, duration: 0.4, stagger: 0.07, ease: 'power2.out' },
      at,
    )
  },
  pop(selector, at, gap) {
    timeline.fromTo(
      selector,
      { autoAlpha: 0, scale: 0.3 },
      { autoAlpha: 1, scale: 1, duration: 0.3, stagger: gap, ease: 'back.out(1.6)' },
      at,
    )
  },
  // Each word has its own box. Together they look like lines that are being typed.
  typeWords(selector, at, duration = 0.7) {
    const words = all(selector)
    const letters = words.reduce((sum, word) => sum + word.textContent.length, 0)
    let typed = 0
    for (const word of words) {
      const share = word.textContent.length / letters
      timeline.fromTo(
        word,
        { clipPath: 'inset(0% 100% 0% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: share * duration, ease: 'none' },
        at + (typed / letters) * duration,
      )
      typed += word.textContent.length
    }
  },
  rise(selector, at) {
    timeline.fromTo(
      selector,
      { autoAlpha: 0, y: 50 },
      { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' },
      at,
    )
  },
  lineAndBox(line, box, text, at) {
    timeline.fromTo(line, { scaleX: 0 }, { scaleX: 1, duration: 0.2, ease: 'power2.out' }, at)
    timeline.fromTo(
      box,
      { clipPath: 'inset(100% 0% 0% 0%)' },
      { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.15, ease: 'power2.out' },
      at + 0.2,
    )
    effects.fade(text, at + 0.35, 0.25)
  },
  drawLine(selector, at, duration = 0.48) {
    effects.show(selector, at)
    timeline.fromTo(
      selector,
      { strokeDashoffset: 100 },
      { strokeDashoffset: 0, duration, ease: 'power1.inOut' },
      at,
    )
  },
  marker(selector, at, color) {
    timeline.fromTo(
      selector,
      { backgroundSize: '0% 100%' },
      { backgroundSize: '100% 100%', duration: 0.8, ease: 'power2.out' },
      at,
    )
    timeline.to(selector, { color, duration: 0.2, ease: 'none' }, at + 0.1)
  },
  settle(photo, image, at) {
    effects.fade(photo, at)
    timeline.fromTo(image, { scale: 1.3 }, { scale: 1, duration: 0.4, ease: 'power2.out' }, at)
  },
  slowZoom(image, at, duration) {
    timeline.fromTo(image, { scale: 1 }, { scale: 1.08, duration, ease: 'none' }, at)
  },
  punchIn(image, at) {
    timeline.fromTo(image, { scale: 1 }, { scale: 1.25, duration: 0.001 }, at)
  },
  // A photo that looks filmed on a phone: it follows the camera path of a real phone video.
  // Each scene continues where the last one stopped. At the end, the path runs backwards.
  handheld(image, at, duration) {
    const last = handheldPath.x.length - 1
    const pathAt = (values, time) => {
      const step = (time * 25) % (2 * last)
      const position = step > last ? 2 * last - step : step
      const i = Math.min(Math.floor(position), last - 1)
      const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(
        (k) => values[Math.min(Math.max(k, 0), last)],
      )
      // A curve through the measured points, so that 60 frames per second stay smooth.
      const t = position - i
      const curve =
        b + (t / 2) * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
      return curve / 100
    }
    const follow = (property, movement) =>
      timeline.fromTo(
        image,
        { [property]: 0 },
        { [property]: 1, duration, ease: (progress) => movement(at + progress * duration) },
        at,
      )
    follow('xPercent', (time) => pathAt(handheldPath.x, time))
    follow('yPercent', (time) => pathAt(handheldPath.y, time))
    follow('rotation', (time) => pathAt(handheldPath.roll, time))
    // Larger than its frame, so no edge shows.
    follow('scale', (time) => 1.35 * (1 + pathAt(handheldPath.zoom, time) / 100))
  },
  // The placeholder moves while the script runs, so that the scene can be judged.
  talk(person, at, duration) {
    const move = (selector, property, movement, svgOrigin) =>
      timeline.fromTo(
        `${person} ${selector}`,
        { [property]: 0, svgOrigin },
        { [property]: 1, svgOrigin, duration, ease: (progress) => movement(progress * duration) },
        at,
      )
    const neck = '300 400'
    move(
      '.head',
      'rotation',
      (time) => 2.2 * Math.sin(1.9 * time) + 1.3 * Math.sin(4.7 * time),
      neck,
    )
    move('.head', 'y', (time) => 4 * Math.sin(3.1 * time) + 2 * Math.sin(7.3 * time), neck)
    move('.body', 'rotation', (time) => 0.8 * Math.sin(1.3 * time), '300 760')
    timeline.fromTo(
      `${person} .mouth`,
      { attr: { ry: 4 } },
      {
        attr: { ry: 24 },
        duration,
        ease: (progress) =>
          Math.abs(Math.sin(11 * progress * duration) * Math.sin(2.6 * progress * duration)),
      },
      at,
    )
  },
  slideIn(selector, at) {
    timeline.fromTo(
      selector,
      { xPercent: -120 },
      { xPercent: 0, duration: 0.25, ease: 'power3.out' },
      at,
    )
  },
  greyOut(image, at) {
    timeline.fromTo(
      image,
      { filter: 'grayscale(0)', scale: 1 },
      { filter: 'grayscale(1)', scale: 1.1, duration: 0.001 },
      at,
    )
  },
  growBars(selector, at) {
    timeline.fromTo(
      selector,
      { scaleX: 0 },
      { scaleX: 1, duration: 0.33, stagger: 0.5, ease: 'power2.out' },
      at,
    )
  },
  staggerShow(selector, at, gap) {
    all(selector).forEach((element, i) => effects.show(element, at + i * gap))
  },

  // Transitions. "cut" is the moment between two scenes.
  colourWipe(panel, cut) {
    timeline.fromTo(
      panel,
      { xPercent: -101 },
      { xPercent: 0, duration: 0.22, ease: 'power2.in' },
      cut - 0.22,
    )
    timeline.to(panel, { xPercent: 101, duration: 0.23, ease: 'power2.out' }, cut)
  },
  blurFade(from, to, cut) {
    timeline.fromTo(
      from,
      { filter: 'blur(0px)' },
      { filter: 'blur(24px)', duration: 0.12, ease: 'none' },
      cut - 0.12,
    )
    effects.fade(to, cut, 0.12)
  },
  whip(from, to, cut) {
    timeline.fromTo(
      from,
      { xPercent: 0, filter: 'blur(0px)' },
      { xPercent: -30, filter: 'blur(40px)', duration: 0.15, ease: 'power2.in' },
      cut - 0.15,
    )
    timeline.fromTo(
      to,
      { xPercent: 30, filter: 'blur(40px)' },
      { xPercent: 0, filter: 'blur(0px)', duration: 0.18, ease: 'power2.out' },
      cut,
    )
  },
}
