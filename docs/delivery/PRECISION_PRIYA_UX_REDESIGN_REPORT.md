# Precision — Priya Assistant UX Redesign Report

**Product:** Precision (*From Complexity to Clarity.*)
**Date:** 2027-01-01
**Branch:** `sanjeeth/frontend`
**Visual Direction:** Preserved Deep Aubergine, Warm Porcelain, Antique Champagne, Newsreader + Plus Jakarta Sans typography, light/dark themes, and canonical portrait [`/images/priya-portrait.jpg`](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/web/public/images/priya-portrait.jpg).

---

## 1. Problems Identified in Previous Panel & Initial Live Screenshot

1. **Cramped right rail:** Previous desktop rail width (`368px`) squeezed long grounded replies and structured lists.
2. **Push-to-talk UX mismatch:** User explicitly required removing push-to-talk in favor of a natural, hands-free, interruptible live conversation partner.
3. **Excessive vertical voice chrome on laptop screens:** Reviewing the first live Chrome screenshot (`1280×600–720` viewport height) showed the voice studio + header + composer occupied ~407 px, leaving only ~190 px for the conversation scroll region.
4. **Placeholder vertical clipping:** `"Message Priya… (Enter to send, Shift+Enter newline)"` wrapped/clipped inside the `rows={1}` auto-growing textarea.
5. **Accessibility form-field issue:** DevTools flagged missing `id`/`name` attributes on the conversation selector, speech language selector, and consent checkbox.

---

## 2. Implemented Redesign

### Panel Architecture & Responsiveness ([`workspace-shell.tsx`](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/web/src/features/workspace/workspace-shell.tsx))
- Widened desktop docked rail from `368px` → **`420px`**.
- Added **`Expand`** / **`Dock`** toggle (`xl:` viewports) expanding Priya to **`min(680px, 52vw)`** without obscuring the left navigation sidebar (`Overview`, `Projects`, etc. remain accessible).
- Adaptive tablet/mobile drawer uses `max-w-[460px]` and `h-dvh` with `pb-[env(safe-area-inset-bottom)]` to prevent horizontal overflow and respect mobile safe areas.

### Compact Editorial Layout ([`priya-panel.tsx`](file:///C:/Users/Cheku/Projects/Precision-worktrees/sanjeeth-frontend/apps/web/src/features/workspace/priya-panel.tsx))
1. **Header (`py-2`):** Canonical Priya portrait (`h-10 w-9`), Newsreader display name, `HANDS-FREE` pill, live provider status badge (`sarvam LLM & voice live`), `Expand`/`Dock`, and `Minimize` buttons.
2. **Saved Conversation Selector:** `id` + `name` added; switch conversations, start new conversation, or delete current persisted thread.
3. **Generous Conversation Thread:** Flex-1 independently scrolling region (`aria-live="polite"`, `tabIndex={0}`), structured markdown renderer (`FormattedPriyaMessage` — paragraphs, bullet/ordered lists, `**bold**`, `` `code` ``, zero `dangerouslySetInnerHTML`), per-message timestamps, per-message `Speak`/`Stop` button, and `Voice transcript` pill on voice-captured user turns.
4. **Compact Hands-Free Voice Studio:**
   - Single prominent round microphone/phone-off button (`data-testid="priya-live-voice-btn"`) — **zero push-to-talk copy anywhere in rendered UI**.
   - Integrated `data-testid="priya-voice-state"` badge reflecting all 8 canonical states with restrained pulse animations respecting `motion-reduce:animate-none`.
   - Live 12-bar RMS audio waveform (respects reduced motion) + duration timer or `Tone: <EMOTION>` chip.
   - Inline language selector (`Auto / Code-mix (TE+EN)`, `English (India)`, `Telugu (te-IN)`, `Hindi (hi-IN)`), contextual `Mute`/`Muted` toggle when live, and `Stop` button.
   - Honest consent checkbox disclosing `"REST transcript after pause"`.
   - Assertive `role="alert"` error banner with inline `Resume` recovery when session is active.
5. **Compact Multiline Composer:** Single-row auto-growing textarea (`min-h-[40px]`, `max-h-[110px]`), concise `"Message Priya…"` placeholder (zero clipping), `Enter` to send (IME-safe), `Shift+Enter` for newline.

---

## 3. ESLint / React 19 Fix

- Replaced synchronous `setConvLoading(true)` inside `useEffect` (`react-hooks/set-state-in-effect`) with derived state `convLoading = isLiveUuidProject && Boolean(activeProject) && loadedConvKey !== activeProject?.id`, updated cleanly in `.finally()`.

---

## 4. Visual Verification Evidence (Real Chrome)

- Initial `/workspace` (before vertical compaction): [steps/35/media_0.png](file:///C:/Users/Cheku/.gemini/antigravity/brain/ae55c16f-1f63-44d1-9139-3a25bb4736c7/.system_generated/steps/35/media_0.png)
- Expanded Priya workspace with grounded CampusConnect replies & crisp single-line composer: [steps/501/media_0.png](file:///C:/Users/Cheku/.gemini/antigravity/brain/ae55c16f-1f63-44d1-9139-3a25bb4736c7/.system_generated/steps/501/media_0.png)
- Docked Priya workspace with assertive consent error state (`Voice needs attention`): [steps/515/media_0.png](file:///C:/Users/Cheku/.gemini/antigravity/brain/ae55c16f-1f63-44d1-9139-3a25bb4736c7/.system_generated/steps/515/media_0.png)
- Desktop Light theme `Link Edge` card fit check (`1280×800`, full-width button cleanly inside card): [steps/553/media_0.png](file:///C:/Users/Cheku/.gemini/antigravity/brain/ae55c16f-1f63-44d1-9139-3a25bb4736c7/.system_generated/steps/553/media_0.png)
- Desktop Dark theme (`1280×800`, Deep Aubergine & Antique Champagne): [steps/560/media_0.png](file:///C:/Users/Cheku/.gemini/antigravity/brain/ae55c16f-1f63-44d1-9139-3a25bb4736c7/.system_generated/steps/560/media_0.png)
- Tablet drawer (`768×1024`, no visible horizontal overflow; all voice/composer controls reachable): [steps/572/media_0.png](file:///C:/Users/Cheku/.gemini/antigravity/brain/ae55c16f-1f63-44d1-9139-3a25bb4736c7/.system_generated/steps/572/media_0.png)
- Mobile drawer (`390×844`, full-width, zero visible clipping/overflow; all 5 persisted CampusConnect messages loaded): [steps/595/media_0.png](file:///C:/Users/Cheku/.gemini/antigravity/brain/ae55c16f-1f63-44d1-9139-3a25bb4736c7/.system_generated/steps/595/media_0.png)
- Restored final blueprint (`1280×800`, Light theme): [steps/616/media_0.png](file:///C:/Users/Cheku/.gemini/antigravity/brain/ae55c16f-1f63-44d1-9139-3a25bb4736c7/.system_generated/steps/616/media_0.png)
- **Console:** `0` errors, `0` warnings; `0` HTTP `4xx`/`5xx` failures across `66` requests. *(Note: `chrome_devtools/evaluate_script` was denied by a user permission rule, so responsive overflow and `Link Edge` card fit were verified visually at exact emulated viewports rather than via JS `getBoundingClientRect()` integers.)*
