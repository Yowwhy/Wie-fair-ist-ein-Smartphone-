(() => {
  const Audio = window.AudioContext || window.webkitAudioContext;
  const toggle = document.getElementById("assembly-audio");
  const assembly = document.getElementById("assembly-toggle");
  if (!Audio || !toggle || !assembly) return;

  let context;
  let enabled = false;
  function play(closing) {
    if (!context || context.state !== "running") return;
    const start = context.currentTime;
    const notes = closing
      ? [[660, 0, .065], [410, .033, .12]]
      : [[390, 0, .06], [690, .048, .11]];
    for (const [frequency, delay, duration] of notes) {
      const time = start + delay;
      const tone = context.createOscillator();
      const envelope = context.createGain();
      tone.type = "triangle";
      tone.frequency.setValueAtTime(frequency, time);
      tone.frequency.exponentialRampToValueAtTime(frequency * .91, time + duration);
      envelope.gain.setValueAtTime(.0001, time);
      envelope.gain.exponentialRampToValueAtTime(.055, time + .009);
      envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
      tone.connect(envelope).connect(context.destination);
      tone.start(time);
      tone.stop(time + duration);
      tone.onended = () => { tone.disconnect(); envelope.disconnect(); };
    }
  }

  toggle.hidden = false;
  toggle.addEventListener("click", async () => {
    enabled = !enabled;
    toggle.setAttribute("aria-pressed", String(enabled));
    if (!enabled) return;
    try {
      context ??= new Audio();
      await context.resume();
      if (enabled) play(false);
    } catch {
      enabled = false;
      toggle.setAttribute("aria-pressed", "false");
      toggle.textContent = "Ton nicht verfügbar";
    }
  });
  assembly.addEventListener("click", () => {
    if (enabled) play(assembly.getAttribute("aria-pressed") === "false");
  });
})();
