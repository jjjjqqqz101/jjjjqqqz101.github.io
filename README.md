# Jinquan Zhang · 张锦权

[Academic homepage](https://jjjjqqqz101.github.io/) for research on robot learning and real-world manipulation. The site uses static HTML, CSS and JavaScript with no build step, third-party requests or analytics.

## Preview

Open `index.html` directly in a browser. For a local web preview, serve a clean copy containing just the files tracked by this repository. Avoid serving a working directory that also holds private material.

```sh
preview=$(mktemp -d)
git archive HEAD | tar -x -C "$preview"
python3 -m http.server 8000 --bind 127.0.0.1 --directory "$preview"
```

Open [the local preview](http://127.0.0.1:8000/). On GitHub Pages, the site is served from the root of `main`.

## Editing the site

- Edit the English text in `index.html`. The matching Chinese text is in the same element's `data-zh` attribute. Keep translated nodes text-only. Use `data-label` and `data-alt` for Chinese accessibility labels.
- Each navigation link targets a section ID. Existing links such as `#selected-publications`, `#experiences`, `#achievements` and `#selected-projects` still work. Without JavaScript, all sections appear in order.
- Papers with public records link to the abstract and PDF. The BibTeX buttons reference matching HTML templates. Keep author order and results consistent with the linked version. Space-separated values on each `data-paper` attribute control filter membership, including `first` and `submitted`. Counts are calculated from these entries. Include a submission label only while a paper is under consideration.
- The [VLA study](https://jjjjqqqz101.github.io/#vla) uses [SARF Table III](https://arxiv.org/pdf/2608.03231#page=7). Each chart row stores its four percentages in `data-values` in the order average, pick and place, open drawer and stack. The meter and text show the average by default.
- Demo videos use native playback with `preload="none"`. The WebP previews in `assets/web/` are derived from the original PNGs. Keep full-size paper figures and certificate links available.
- The [Ego2Multi demos](https://jjjjqqqz101.github.io/#ego2multi-demo) and [project preview](https://jjjjqqqz101.github.io/#ego2multi-project) have independent players using the same three clips, already at 4× speed. Within each `.rollouts` player, a clip link points to the MP4 and supplies its `data-poster`.
- FingerEye shows two `.video-pair` rows. Coin balancing comes first, followed by red envelope opening. Each row shows the field clip on the left and the full recording on the right.
- The portrait links jump to research sections. Select either warehouse scene to enlarge it, then drag or use the arrow keys to rotate it. The motion control pauses both scenes, the portrait orbits, the background waves and page transitions. The initial setting respects reduced motion.
- `scene.js` coordinates the background and the portrait. `arms.js` animates the warehouse robot and sorting line using the local Three.js r174 bundle in `assets/warehouse-engine.js` (MIT license in `assets/warehouse-engine.LICENSE.txt`). The first frame in `assets/web/warehouse.webp` remains visible without WebGL 2. `motion.css` and `motion.js` handle the responsive layout and transitions.
- The bilingual heading uses locally hosted WOFF2 subsets of [Ma Shan Zheng](https://fonts.google.com/specimen/Ma+Shan+Zheng) and [EB Garamond Medium Italic](https://fonts.google.com/specimen/EB+Garamond). Only the characters in the name are included. Both font licenses are in `assets/fonts/`.
- `script.js` manages panel selection, language, theme, citations, figure previews and video playback. `styles.css` defines eight palettes and the responsive layout. The first theme button (Graphite) sets the default. Saved theme and language choices take priority.
- Before deploying, check both languages, mobile widths, direct fragment links, video playback, citation copy and the files in the staged diff. Stage only public site files. Update the stylesheet and script version query strings when those files change.

## References

The profile illustration, topical navigation, bilingual controls and publication-first layout draw inspiration from [Xiaoke Jiang's homepage](https://shockjiang.github.io/). The page uses Jinquan Zhang's own materials.

- [SARF preprint](https://arxiv.org/abs/2608.03231)
- [VLAGuard preprint](https://arxiv.org/abs/2608.01028) and [journal listing](https://www.oldcitypublishing.com/journals/ahswn-home/ahswn-issue-contents/ahswn-volume-63-number-3-4-2026/)
- [Ego2Multi project](https://logssim.github.io/Ego2Multi-website/), [preprint](https://arxiv.org/abs/2612.09895) and [original overview, ARX R5 videos and posters](https://github.com/LogSSim/Ego2Multi-website/tree/main/assets)
- [MaskVLA](https://github.com/jjjjqqqz101/MaskVLA)
- [Aloha Pi0.5 LeRobot](https://github.com/jjjjqqqz101/aloha-pi05-lerobot)
