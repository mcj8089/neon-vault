/* =========================================================================
   Icon set
   -------------------------------------------------------------------------
   Inline SVG so the UI has no icon-font dependency and inherits currentColor.
   Social marks are simplified originals drawn for this game; they are used
   as links to each platform's own share surface.
   ========================================================================= */

const wrap = (body, viewBox) =>
  '<svg class="icon" viewBox="' + (viewBox || "0 0 24 24") + '" aria-hidden="true" focusable="false">' + body + "</svg>";

export const UI_ICONS = {
  play: wrap('<path d="M8 5.2c0-.8.9-1.3 1.6-.9l9 6.1c.6.4.6 1.3 0 1.7l-9 6.1c-.7.4-1.6-.1-1.6-.9V5.2z" fill="currentColor"/>'),
  cards: wrap('<path d="M7 3h9a2 2 0 0 1 2 2v12.5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M18 7h2a2 2 0 0 1 2 2v10.4a2 2 0 0 1-2.4 2L12 20.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M11.5 7.2c1.7 1.8 3.4 3.6 3.4 5.7 0 1.4-1.1 2.4-2.4 2.4-.4 0-.8-.1-1-.3-.2.2-.6.3-1 .3-1.3 0-2.4-1-2.4-2.4 0-2.1 1.7-3.9 3.4-5.7z" fill="currentColor"/>'),
  eye: wrap('<path d="M2.4 12s3.4-6 9.6-6 9.6 6 9.6 6-3.4 6-9.6 6-9.6-6-9.6-6z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.7" fill="currentColor"/>'),
  pause: wrap('<rect x="6.4" y="5" width="3.6" height="14" rx="1.2" fill="currentColor"/><rect x="14" y="5" width="3.6" height="14" rx="1.2" fill="currentColor"/>'),
  sound: wrap('<path d="M4 9.5h3l4.2-3.3c.6-.5 1.5-.1 1.5.7v10.2c0 .8-.9 1.2-1.5.7L7 14.5H4c-.6 0-1-.4-1-1v-3c0-.6.4-1 1-1z" fill="currentColor"/><path d="M16.2 8.4a5 5 0 0 1 0 7.2M18.7 6a8.4 8.4 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>'),
  mute: wrap('<path d="M4 9.5h3l4.2-3.3c.6-.5 1.5-.1 1.5.7v10.2c0 .8-.9 1.2-1.5.7L7 14.5H4c-.6 0-1-.4-1-1v-3c0-.6.4-1 1-1z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'),
  music: wrap('<path d="M9 18.2a2.7 2.7 0 1 1-2.7-2.7c.5 0 1 .1 1.4.4V6.2l11-2.1v10.6a2.7 2.7 0 1 1-2.7-2.7c.5 0 1 .1 1.4.4V6.6L11.1 8.4v9.8z" fill="currentColor"/>'),
  share: wrap('<circle cx="6" cy="12" r="2.4" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="18" cy="5.8" r="2.4" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="18" cy="18.2" r="2.4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8.2 10.8l7.6-3.8M8.2 13.2l7.6 3.8" fill="none" stroke="currentColor" stroke-width="1.6"/>'),
  gear: wrap('<path d="M12 8.4A3.6 3.6 0 1 0 12 15.6 3.6 3.6 0 0 0 12 8.4z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M19.2 13.4l1.5.9-1.9 3.3-1.6-.7a7.9 7.9 0 0 1-2 1.1l-.3 1.8h-3.8l-.3-1.8a7.9 7.9 0 0 1-2-1.1l-1.6.7-1.9-3.3 1.5-.9a8 8 0 0 1 0-2.8l-1.5-.9 1.9-3.3 1.6.7a7.9 7.9 0 0 1 2-1.1l.3-1.8h3.8l.3 1.8a7.9 7.9 0 0 1 2 1.1l1.6-.7 1.9 3.3-1.5.9a8 8 0 0 1 0 2.8z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>'),
  back: wrap('<path d="M14.5 5.5L8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
  lock: wrap('<rect x="5" y="10" width="14" height="10" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8.4 10V7.6a3.6 3.6 0 0 1 7.2 0V10" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="15" r="1.4" fill="currentColor"/>'),
  star: wrap('<path d="M12 3.3l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 16.7l-5.3 2.8 1.1-5.9-4.3-4.1 5.9-.8L12 3.3z" fill="currentColor"/>'),
  clock: wrap('<circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 7.2V12l3.4 2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'),
  coin: wrap('<circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M14.5 9.2c-.5-.6-1.4-1-2.4-1-1.5 0-2.5.7-2.5 1.7 0 1.1 1 1.5 2.7 1.9 1.7.4 2.6.9 2.6 2 0 1.1-1.1 1.8-2.7 1.8-1.1 0-2-.4-2.6-1.1M12 6.7v10.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>'),
  flame: wrap('<path d="M12.2 3.2c.8 3.1-2.4 4.2-2.4 7 0 1.2.7 2 1.6 2.3-.2-1.5.7-2.8 1.9-3.7 1.5-1.1 2.6-2.2 2.1-4 2.5 2.4 3.8 5 3.8 7.7 0 3.7-3 6.5-7.2 6.5s-7.2-2.7-7.2-6.5c0-4.1 3-6.7 7.4-9.3z" fill="currentColor"/>'),
  trophy: wrap('<path d="M8 4h8v2h3v2.2c0 2.2-1.6 4-3.8 4.3A5.2 5.2 0 0 1 13 14.4V17h3v2H8v-2h3v-2.6a5.2 5.2 0 0 1-2.2-1.9C6.6 12.2 5 10.4 5 8.2V6h3V4zm0 4H7v.2c0 1.3.8 2.4 2 2.8A7 7 0 0 1 8 8zm8 0v2.9c1.2-.4 2-1.5 2-2.8V8h-2z" fill="currentColor"/>'),
  close: wrap('<path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  arrow: wrap('<path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'),
  spark: wrap('<path d="M12 2.8l1.7 5.6 5.5 1.6-5.5 1.7-1.7 5.5-1.7-5.5-5.5-1.7 5.5-1.6L12 2.8zM19 16.2l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z" fill="currentColor"/>'),
  dial: wrap('<circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="12" cy="12" r="5.7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="1 3"/><path d="M12 4.2v15.6M4.2 12h15.6" stroke="currentColor" stroke-width="1.2"/><circle cx="12" cy="12" r="2" fill="currentColor"/>'),
  check: wrap('<path d="M5 12.5l4.2 4.2L19 6.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
  home: wrap('<path d="M4 10.6L12 4l8 6.6V20h-5.6v-5.4H9.6V20H4V10.6z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>'),
  download: wrap('<path d="M12 3.6v10.2M8 10.2l4 4 4-4M4.5 17.2v1.4c0 .9.7 1.6 1.6 1.6h11.8c.9 0 1.6-.7 1.6-1.6v-1.4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'),
  link: wrap('<path d="M9.6 14.4l4.8-4.8M8.2 10.1L6.6 11.7a3.5 3.5 0 0 0 5 5l1.6-1.6M15.8 13.9l1.6-1.6a3.5 3.5 0 0 0-5-5l-1.6 1.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'),
};

export const SOCIAL_ICONS = {
  facebook: wrap('<path d="M13.8 21v-7.4h2.5l.4-2.9h-2.9V8.8c0-.8.2-1.4 1.4-1.4h1.6V4.8c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v1.9H8v2.9h2.6V21h3.2z" fill="currentColor"/>'),
  x: wrap('<path d="M4.2 4h4.4l4 5.5L17.4 4H20l-5.8 6.9L20.4 20h-4.4l-4.3-5.9L6.4 20H3.8l6.1-7.2L4.2 4zm3 1.7l9.4 12.6h1.4L8.6 5.7H7.2z" fill="currentColor"/>'),
  reddit: wrap('<circle cx="12" cy="13.2" r="6.4" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="9.4" cy="12.8" r="1" fill="currentColor"/><circle cx="14.6" cy="12.8" r="1" fill="currentColor"/><path d="M9.2 15.3c.8.7 1.8 1 2.8 1s2-.3 2.8-1M12 6.8l.8-3.1 3 .6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><circle cx="17.4" cy="5.5" r="1.2" fill="currentColor"/><path d="M5.7 12.2c0-1.5 2.8-2.7 6.3-2.7s6.3 1.2 6.3 2.7" fill="none" stroke="currentColor" stroke-width="1.5"/>'),
  whatsapp: wrap('<path d="M12 3.4a8.3 8.3 0 0 0-7 12.7L4 20.6l4.7-1.1A8.3 8.3 0 1 0 12 3.4z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8.9 8.3c.2-.4.4-.4.7-.4h.5c.2 0 .4 0 .6.5l.8 1.8c.1.2.1.4-.1.6l-.5.7c-.2.2-.3.4-.1.7.5.8 1.2 1.5 2.1 2 .4.2.5.2.8-.1l.6-.7c.2-.2.4-.2.6-.1l1.8.9c.3.1.4.3.4.5 0 .5-.2 1.2-.6 1.6-.4.5-1.1.8-2 .8-1.2 0-2.8-.7-4.3-2.2-1.5-1.5-2.3-3.2-2.3-4.4 0-.9.3-1.6.6-2z" fill="currentColor"/>'),
  telegram: wrap('<path d="M20.3 4.6L3.9 11c-.9.4-.9 1 .1 1.3l4.3 1.3 1.6 4.9c.2.6.4.7 1 .3l2.3-1.7 4.6 3.4c.6.4 1.1.2 1.3-.6l2.2-10.3c.2-.9-.3-1.4-1-1.1zM9.4 13.5l8.7-5.5c.4-.2.7-.1.4.2l-7.1 6.4-.3 2.5-1.7-3.6z" fill="currentColor"/>'),
  linkedin: wrap('<rect x="4" y="4" width="16" height="16" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 10.2V17M8 7.4v.1M11.4 17v-3.8c0-1.7 2.9-1.9 2.9 0V17M11.4 10.4V17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'),
  youtube: wrap('<rect x="3" y="6" width="18" height="12" rx="3.4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10.6 9.5l4.6 2.5-4.6 2.5v-5z" fill="currentColor"/>'),
  tiktok: wrap('<path d="M14.2 4.2c.4 1.8 1.5 2.9 3.4 3.1v2.5c-1.4 0-2.5-.4-3.5-1.1v5.1c0 2.9-2.1 5-4.9 5-2.7 0-4.8-2-4.8-4.7 0-2.6 2-4.6 4.6-4.6.3 0 .7 0 1 .1v2.6c-.3-.1-.6-.2-.9-.2-1.2 0-2.1.9-2.1 2.1 0 1.3.9 2.2 2.2 2.2 1.4 0 2.3-1 2.3-2.6V4.2h2.7z" fill="currentColor"/>'),
  instagram: wrap('<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="17.2" cy="6.9" r="1.1" fill="currentColor"/>'),
};

export function uiIcon(name, extraClass) {
  const svg = UI_ICONS[name] || UI_ICONS.spark;
  return extraClass ? svg.replace('class="icon"', 'class="icon ' + extraClass + '"') : svg;
}

export function socialIcon(name, extraClass) {
  const svg = SOCIAL_ICONS[name] || SOCIAL_ICONS.x;
  return extraClass ? svg.replace('class="icon"', 'class="icon ' + extraClass + '"') : svg;
}
