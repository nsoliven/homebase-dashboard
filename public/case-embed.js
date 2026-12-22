// ?embed hides the page header so the overview panel can frame the case view. Runs before first paint.
if (new URLSearchParams(location.search).has('embed')) document.documentElement.classList.add('embed');
