// Guard for one-shot entrance reveals.
//
// SplitText with `autoSplit` re-runs `onSplit` on width changes and font loads,
// and each run used to build a fresh ScrollTrigger: if the element was already
// past its start, the new trigger replayed the entrance. Once an entrance
// completes it is flagged on the element so a re-split leaves the new DOM in
// its resting (visible) state without creating another tween.
//
// Scroll-driven scenes (scrub / pin / reversible finale) must NOT use this.

export const isRevealed = (el) => !!el?.dataset && el.dataset.revealDone === '1';

export const markRevealed = (el) => {
  if (el?.dataset) el.dataset.revealDone = '1';
};

// Call from the entrance's onComplete: flags the element and detaches its
// ScrollTrigger so a later refresh can never rewind/replay the reveal.
export const settleReveal = (el, animation) => {
  if (!el || isRevealed(el)) return;
  markRevealed(el);
  animation?.scrollTrigger?.kill();
};
