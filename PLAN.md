# Build plan

Use Vite, React 18, TypeScript, React Three Fiber 8, Drei, GSAP ScrollTrigger, Lenis and Zustand. Keep scenes in src/scene, editable beats in src/story, and accessible overlays in src/ui.

Build the hero first, then the crowd and phone, the live queue and front desk, and finally the doctor, trust and finale. Finish with portrait framing, reduced motion, and fallback posters. Check the scroll stops at desktop and phone sizes.

Use one Catmull–Rom camera path with chapter-specific targets and a single scrubbed clock. Reuse primitive geometry, instance the crowd, cap pixel density, skip real-time shadows and load the world after the hero paints.
