// The visitor's local calendar determines which celebration is shown.
(() => {
  const birthdayPage = location.pathname.split('/').pop().toLowerCase() === 'cumpleanos.html';
  const preview = new URLSearchParams(location.search).get('preview') === '1';

  function isBirthday(date = new Date()) {
    return date.getMonth() === 0 && date.getDate() === 4;
  }

  function route() {
    const today = isBirthday();
    if (today && !birthdayPage) {
      location.replace(new URL('cumpleanos.html', location.href).href);
      return;
    }
    if (!today && birthdayPage && !preview) {
      location.replace(new URL('./', location.href).href);
    }
  }

  function checkAtMidnight() {
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    setTimeout(() => {
      route();
      checkAtMidnight();
    }, Math.max(1000, nextMidnight.getTime() - now.getTime() + 150));
  }

  route();
  checkAtMidnight();
  addEventListener('focus', route);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) route();
  });
})();
