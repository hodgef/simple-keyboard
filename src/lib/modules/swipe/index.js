/**
 * Glide module — swipe across letters to form words.
 * Decodes the swipe path against the keyboard's layoutCandidates
 * and shows suggestions via the SuggestionBar.
 *
 * Enable with: { glide: true } or { glide: { words: [...], keySize: 40 } }
 */
class SimpleKeyboardGlide {
  init = (keyboard) => {
    keyboard.registerModule("glide", (module) => {
      module.init = () => {
        // Glide is not supported when multiple keyboard instances exist
        const instanceCount = Object.keys(keyboard.allKeyboardInstances || {}).length;
        if (instanceCount > 1) return;
        module.keyboard = keyboard;
        module.keyboardDOM = keyboard.keyboardDOM;
        module.options = typeof keyboard.options.glide === "object" ? keyboard.options.glide : {};
        module.words = module.options.words || null;
        module.keySize = module.options.keySize || 40;
        module.minDistance = module.options.minDistance || 12;
        module.maxPoints = module.options.maxPoints || 512;
        module.trace = [];
        module.gesture = null;
        module.eligible = new Set();
        module.buildEligible();
        module.initTrace();
        module.initEvents();
      };

      module.buildEligible = () => {
        module.eligible = new Set();
        const candidates = keyboard.options.layoutCandidates || {};
        const paths = module.words || Object.keys(candidates);
        if (paths.length) {
          paths.forEach((path) => {
            path.split("").forEach((ch) => module.eligible.add(ch.toLowerCase()));
          });
        } else {
          // No layoutCandidates (e.g. romaji mode) — fall back to all visible keys
          module.keyboardDOM.querySelectorAll(".hg-button[data-skbtn]").forEach((btn) => {
            const key = btn.getAttribute("data-skbtn");
            if (key && !key.startsWith("{")) module.eligible.add(key.toLowerCase());
          });
        }
      };

      module.initTrace = () => {
        if (module.traceEl) return;
        module.traceEl = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        module.traceEl.setAttribute("class", "hg-glide-trace");
        module.traceEl.style.cssText = "position:absolute;inset:0;pointer-events:none;width:100%;height:100%;overflow:visible;";
        module.traceEl.innerHTML = '<polyline fill="none" stroke="rgba(0,0,0,0.35)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>';
        // Ensure keyboardDOM is a positioning context so the SVG aligns with it
        if (!module.keyboardDOM.style.position) {
          module.keyboardDOM.style.position = "relative";
        }
        module.keyboardDOM.appendChild(module.traceEl);
        module.polyline = module.traceEl.querySelector("polyline");
      };

      module.updateTrace = () => {
        if (!module.polyline) return;
        const points = module.trace.map((p) => `${p.x},${p.y}`).join(" ");
        module.polyline.setAttribute("points", points);
      };

      module.clearTrace = () => {
        module.trace = [];
        if (module.polyline) module.polyline.setAttribute("points", "");
      };

      module.getPoint = (e) => {
        const rect = module.keyboardDOM.getBoundingClientRect();
        return { x: e.clientX - rect.left, y: e.clientY - rect.top };
      };

      module.getKey = (target) => {
        const btn = target instanceof Element ? target.closest(".hg-button") : null;
        return btn ? btn.getAttribute("data-skbtn") : null;
      };

      module.getCenters = () => {
        const rect = module.keyboardDOM.getBoundingClientRect();
        const centers = {};
        let keySize = module.keySize;
        module.keyboardDOM.querySelectorAll(".hg-button").forEach((btn) => {
          const key = btn.getAttribute("data-skbtn");
          if (!key || !module.eligible.has(key.toLowerCase())) return;
          const box = btn.getBoundingClientRect();
          const k = key.toLowerCase();
          centers[k] = {
            x: box.left - rect.left + box.width / 2,
            y: box.top - rect.top + box.height / 2,
            w: box.width,
            h: box.height,
          };
          keySize = Math.max(keySize, box.width, box.height);
        });
        return { centers, keySize };
      };

      module.decode = (points, centers, keySize) => {
        const candidates = keyboard.options.layoutCandidates || {};

        // Hybrid approach: use direction changes to identify the count of
        // intended keys, then use closest-key assignment to find which keys.
        //
        // 1. Resample the path to 60 points
        // 2. Compute angles between consecutive segments
        // 3. Find peaks (direction changes > 30 degrees)
        // 4. The number of peaks + 2 (start + end) = number of intended keys
        // 5. For each intended key position, find the closest key center
        //    to the swipe path at that position

        const resampled = module.resample(points, 60);
        
        // Compute angles
        const angles = [];
        for (let i = 1; i < resampled.length - 1; i++) {
          const v1 = { x: resampled[i].x - resampled[i - 1].x, y: resampled[i].y - resampled[i - 1].y };
          const v2 = { x: resampled[i + 1].x - resampled[i].x, y: resampled[i + 1].y - resampled[i].y };
          const dot = v1.x * v2.x + v1.y * v2.y;
          const mag1 = Math.hypot(v1.x, v1.y);
          const mag2 = Math.hypot(v2.x, v2.y);
          if (mag1 < 1 || mag2 < 1) { angles.push(0); continue; }
          const cos = Math.max(-1, Math.min(1, dot / (mag1 * mag2)));
          angles.push(Math.acos(cos));
        }

        // Find peaks (direction changes)
        const peaks = [];
        const threshold = Math.PI / 6; // 30 degrees
        for (let i = 0; i < angles.length; i++) {
          if (angles[i] > threshold && 
              (i === 0 || angles[i] >= angles[i - 1]) &&
              (i === angles.length - 1 || angles[i] >= angles[i + 1])) {
            peaks.push(i);
          }
        }

        // Build the list of key positions: start, peaks, end
        const keyPositions = [0, ...peaks, resampled.length - 1];
        
        // For each key position, find the closest key center
        const seq = [];
        for (const pos of keyPositions) {
          // Look at a small window around the position to find the closest point
          // to any key center (the swipe might not pass exactly through the center)
          let bestKey = null, bestDist = Infinity;
          const window = 3; // look at 3 points before and after
          for (let i = Math.max(0, pos - window); i <= Math.min(resampled.length - 1, pos + window); i++) {
            for (const [key, c] of Object.entries(centers)) {
              const d = module.distance(resampled[i], { x: c.x, y: c.y });
              if (d < bestDist) { bestDist = d; bestKey = key; }
            }
          }
          if (bestKey && bestDist < keySize * 0.6 && seq[seq.length - 1] !== bestKey) {
            seq.push(bestKey);
          }
        }

        if (!seq.length) return [];

        const rawText = seq.join("");
        if (candidates[rawText]) {
          return [{ word: rawText, text: candidates[rawText].split(" ")[0], score: 0 }];
        }
        return [{ word: rawText, text: rawText, score: 0 }];
      };

      module.distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

      module.resample = (points, count = 40) => {
        if (!points.length) return [];
        const lengths = [0];
        for (let i = 1; i < points.length; i++) {
          lengths.push(lengths[i - 1] + module.distance(points[i - 1], points[i]));
        }
        const total = lengths[lengths.length - 1];
        if (!total) return Array.from({ length: count }, () => ({ ...points[0] }));
        let segment = 1;
        return Array.from({ length: count }, (_, i) => {
          const offset = (total * i) / (count - 1);
          while (segment < lengths.length - 1 && lengths[segment] < offset) segment++;
          const span = lengths[segment] - lengths[segment - 1];
          const frac = span ? (offset - lengths[segment - 1]) / span : 0;
          return {
            x: points[segment - 1].x + (points[segment].x - points[segment - 1].x) * frac,
            y: points[segment - 1].y + (points[segment].y - points[segment - 1].y) * frac,
          };
        });
      };

      module.onPointerDown = (e) => {
        if (module.gesture) return;
        // Rebuild eligible set to reflect current layout (may have changed via setOptions)
        module.buildEligible();
        const key = module.getKey(e.target);
        if (!key || !module.eligible.has(key.toLowerCase()) || !e.isPrimary || e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        // Clear any existing composition so a new swipe starts fresh
        if (keyboard.composition && keyboard.composition.cancel) {
          keyboard.composition.cancel();
        }
        module.gesture = { id: e.pointerId, key, points: [module.getPoint(e)] };
        module.keyboardDOM.setPointerCapture(e.pointerId);
        module.trace = module.gesture.points.slice();
        module.updateTrace();
      };

      module.onPointerMove = (e) => {
        if (!module.gesture || module.gesture.id !== e.pointerId) return;
        e.preventDefault();
        e.stopPropagation();
        const p = module.getPoint(e);
        const last = module.gesture.points[module.gesture.points.length - 1];
        if (module.distance(p, last) >= 2 && module.gesture.points.length < module.maxPoints) {
          module.gesture.points.push(p);
          module.trace = module.gesture.points.slice();
          module.updateTrace();
        }
      };

      module.onPointerUp = (e) => {
        if (!module.gesture || module.gesture.id !== e.pointerId) return;
        e.preventDefault();
        e.stopPropagation();
        const g = module.gesture;
        module.gesture = null;
        module.clearTrace();
        if (module.keyboardDOM.hasPointerCapture(e.pointerId)) {
          module.keyboardDOM.releasePointerCapture(e.pointerId);
        }

        // Short tap = regular key press
        const length = g.points.reduce((sum, p, i) => (i ? sum + module.distance(p, g.points[i - 1]) : 0), 0);
        if (length < module.minDistance) {
          keyboard.handleButtonClicked(g.key, e);
          return;
        }

        // Decode the swipe
        const { centers, keySize } = module.getCenters();
        const results = module.decode(g.points, centers, keySize);
        if (!results.length) return;

        const text = results[0].text;

        // If composition engine is active, feed each character through it
        // so kanji suggestions appear (same as regular key presses)
        if (keyboard.composition) {
          for (const ch of text) {
            keyboard.composition.handleKey(ch);
          }
        } else if (keyboard.suggestionBar) {
          const candidates = results.map((r) => r.text);
          keyboard.suggestionBar.showExternal(candidates, module.keyboardDOM, (candidate, index) => {
            keyboard.handleButtonClicked(results[index].text);
          });
        }
      };

      module.onPointerCancel = (e) => {
        if (!module.gesture) return;
        module.gesture = null;
        module.clearTrace();
      };

      module.initEvents = () => {
        module.keyboardDOM.addEventListener("pointerdown", module.onPointerDown, true);
        module.keyboardDOM.addEventListener("pointermove", module.onPointerMove, true);
        module.keyboardDOM.addEventListener("pointerup", module.onPointerUp, true);
        module.keyboardDOM.addEventListener("pointercancel", module.onPointerCancel, true);
      };

      module.destroy = () => {
        if (module.keyboardDOM) {
          module.keyboardDOM.removeEventListener("pointerdown", module.onPointerDown, true);
          module.keyboardDOM.removeEventListener("pointermove", module.onPointerMove, true);
          module.keyboardDOM.removeEventListener("pointerup", module.onPointerUp, true);
          module.keyboardDOM.removeEventListener("pointercancel", module.onPointerCancel, true);
        }
        if (module.traceEl && module.traceEl.parentElement) {
          module.traceEl.parentElement.removeChild(module.traceEl);
        }
        if (module.keyboardDOM && module.keyboardDOM.style.position === "relative") {
          module.keyboardDOM.style.position = "";
        }
      };

      module.init();
    });
  };
}

export default SimpleKeyboardGlide;
