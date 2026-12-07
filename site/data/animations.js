// Preview animations = the Wonda platform's own clips (Elie, 4 Dec 2026), one set per sex.
// "Default movements" left out (Elie, 4 Dec): it is a platform field, not an animation to preview.
// {sex} becomes F or M for the current avatar; "a+b" plays both clips at once (body + talking mouth).
// Kept out of data/manifest.js on purpose: the live and staging manifests differ (avatar blob URLs).
window.__LAB_ANIMATIONS = [
  { label: "Neutral", url: "clips/wonda/{sex}/Neutral_loop.json" },
  { label: "Neutral, talking", url: "clips/wonda/{sex}/Neutral_loop.json+clips/wonda/{sex}/Mouth_talking_loop.json" },
  { label: "Happy", url: "clips/wonda/{sex}/Happy_loop.json" },
  { label: "Happy, one-shot", url: "clips/wonda/{sex}/Happy_1shot.json" },
  { label: "Angry", url: "clips/wonda/{sex}/Angry_loop.json" },
  { label: "Angry, one-shot", url: "clips/wonda/{sex}/Angry_1shot.json" },
  { label: "Fear", url: "clips/wonda/{sex}/Fear_loop.json" },
  { label: "Fear, one-shot", url: "clips/wonda/{sex}/Fear_1shot.json" },
  { label: "Thinking", url: "clips/wonda/{sex}/Thinking_loop.json" },
  { label: "Thinking, one-shot", url: "clips/wonda/{sex}/Thinking_1shot.json" },
];

// Animation playing when the Lab opens (Elie, 7 Dec): the platform's Neutral idle.
window.__LAB_DEFAULT_ANIM = "Neutral";
