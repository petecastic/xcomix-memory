/* Older game pages load this file. The shared arcade bar lives in site-nav.js. */
(function(){
  if(window.__xcnav)return;
  if(document.body&&document.body.classList.contains('embed'))return;
  var s=document.currentScript;
  var src=s&&s.src?s.src.replace(/chrome\.js(\?.*)?$/,'site-nav.js'):'';
  if(!src)return;
  document.write('<script src="'+src+'"><\/script>');
})();
