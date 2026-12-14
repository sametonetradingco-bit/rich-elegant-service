// The server renders estate albums and article details in full HTML.
// The public index is case-only; legacy blog and offer categories are not browseable here.
document.addEventListener('DOMContentLoaded', function () {
  const list = document.getElementById('article-list');
  const caseList = document.getElementById('case-list');
  const status = document.getElementById('article-status');
  if (!list || !caseList || !status || list.dataset.articleView !== 'list') return;

  const language = document.documentElement.lang.toLowerCase();
  const estates = Array.from(caseList.querySelectorAll('.case-estate'));
  list.hidden = true;
  caseList.hidden = false;
  status.hidden = false;
  if (language.indexOf('en') === 0) {
    status.textContent = estates.length + (estates.length === 1 ? ' estate' : ' estates');
  } else if (language.indexOf('zh-hans') === 0) {
    status.textContent = '共 ' + estates.length + ' 个屋苑';
  } else {
    status.textContent = '共 ' + estates.length + ' 個屋苑';
  }
});
