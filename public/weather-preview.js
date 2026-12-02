'use strict';
// Shared by the homepage hero and waitlist so both show the same program.
window.NexoWeatherPreview = function (time) {
  const scenes = [['anchorage', 'snow'], ['honolulu', 'sunrise'], ['phoenix', 'sun'], ['nyc', 'night'], ['wichita', 'storm'], ['vegas', 'sunset'], ['anchorage', 'night']];
  const [place, condition] = scenes[Math.floor(time / 6) % scenes.length];
  return { mode: 'weather', place, condition, t: time, sceneT: time % 6 + 3, page: 0, now: new Date() };
};
