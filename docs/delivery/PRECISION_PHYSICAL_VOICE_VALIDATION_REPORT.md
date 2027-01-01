# Precision — Physical Priya Voice Validation Report

**Date:** 2027-01-01
**Honest Overall Physical Status:** **`PARTIALLY VERIFIED` / Acoustic Loop `NOT TESTED` (human speech required)**

---

## 1. Hardware Discovered on Development Host

Inspected via Windows PnP (`Get-PnpDevice -Class AudioEndpoint / MEDIA`, `Win32_SoundDevice`):
- **Active Audio Endpoints (`Status = OK`):**
  - Playback: `Speakers (2- High Definition Audio Device)`
  - Recording: `Microphone (2- High Definition Audio Device)`
- **Audio Controllers (`Status = OK`):** `Intel(R) Display Audio`, `High Definition Audio Device`
- **Paired Bluetooth Audio Profiles Detected (`MEDIA`):** `Rockerz 512 ANC` (Stereo / Hands-Free AG), `TWS` (Stereo / Hands-Free AG), `Noise Air Clips 2` (Stereo / Hands-Free AG)

---

## 2. Automated vs Physical Test Boundary

| Scenario | Verified By | Result | Limitation |
|---|---|---|---|
| Hardware mic & speaker presence | Windows PnP enumeration | `PASS` | Confirms physical endpoints exist |
| Browser permission denied (`NotAllowedError`) | Vitest unit (`PriyaLiveVoiceSession`) | `PASS` | Synthetic rejection |
| Mid-session mic disconnect / permission revoke (`track.onended`) | Vitest unit | `PASS` | Synthetic track `ended` event |
| Mid-session consent revocation | Code audit + state teardown | `PASS` | Stops stream & aborts requests immediately |
| Unchecked consent blocks capture in Chrome | Real Chrome (`Stage 10`) | `PASS` | Assertive `role="alert"`, `Voice needs attention` |
| Live Sarvam `saaras:v4` EN / TE / TE-EN STT roundtrip | Live Sarvam API (`bulbul:v4-flash` → `saaras:v4`) | `PASS` | Digital audio roundtrip, not room acoustics |
| Live Chrome TTS playback cancellation (`Stop`) | Real Chrome (`Stage 10`) | `PASS` | Aborted `POST .../assistant/voice/synthesize` (`net::ERR_ABORTED`) |
| Human speech capture (normal / low / loud / accents / distance) | **Requires human speaker** | `NOT TESTED` | Automated session has no human voice |
| Speaker echo / Bluetooth HFP switching / false barge-in / acoustic loops | **Requires human + room acoustics** | `NOT TESTED` | Cannot be proven by mocked or digital audio |
| Live human mid-sentence barge-in latency & echo cancellation | **Requires human + room acoustics** | `NOT TESTED` | Measure qualitatively with speakers & headphones |

---

## 3. Minimal 2-Minute Human Verification Procedure

1. Open http://localhost:3000/workspace/projects/532a1b3d-999d-4713-98e0-da76424c1243/blueprint in Chrome (already authenticated).
2. Open **Priya**, check **Consent to temporary mic capture**, and click the round **Microphone** button once (grant Chrome microphone permission when prompted).
3. Say naturally: *"Summarize the CampusConnect requirements."* Verify `Hearing you…` → `Transcribing speech…` → `Voice transcript` pill → `Priya is speaking…` with live audio.
4. **Test interruption:** While Priya is speaking, say clearly: *"Wait, focus on what is still missing."* Confirm:
   - Priya's audio halts immediately (no overlapping voice).
   - Your interruption appears as a new `Voice transcript` user message.
   - Priya responds focusing on the missing CampusConnect details (tech stack, budget, timeline, hosting, notifications, APIs).
5. Repeat step 4 once with **headphones** and once with **laptop speakers** to evaluate echo bleed / false triggers.
6. Test **revoking consent** mid-session (uncheck consent box) and confirm listening stops immediately.
7. Optionally test one **Telugu** sentence and one **Telugu-English code-mix** sentence with `Auto / Code-mix (TE+EN)`.
