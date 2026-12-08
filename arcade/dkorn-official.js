(function(){
  var ADDR='A1gRAicaLnYRmKQwRbQCaEEp6iYfu5q5X5gTFAPBeVk';
  function fallback(text){
    var t=document.createElement('textarea');t.value=text;t.setAttribute('readonly','');
    t.style.position='fixed';t.style.left='-9999px';document.body.appendChild(t);t.select();
    var ok=false;try{ok=document.execCommand('copy');}catch(e){}
    document.body.removeChild(t);return ok;
  }
  document.querySelectorAll('[data-dkorn-copy]').forEach(function(btn){
    btn.addEventListener('click',function(){
      var box=btn.closest('.dkorn-official');
      var status=box?box.querySelector('.dk-status'):null;
      function done(ok){ if(status){status.textContent=ok?'Copied. Check it starts A1gR and ends BeVk.':'Copy failed. Select the address and copy it by hand.';} }
      if(navigator.clipboard&&navigator.clipboard.writeText){
        navigator.clipboard.writeText(ADDR).then(function(){done(true);},function(){done(fallback(ADDR));});
      }else{done(fallback(ADDR));}
    });
  });
})();
