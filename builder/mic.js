// Game Builder: "Say it" mic buttons. Uses the browser's free built-in speech-to-text.
// No audio is stored by us; the words just fill the text box so the player can check and send.
(function(){
  var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  // iPhone/iPad: Safari's speech-to-text often fails silently (and in home-screen apps it is usually off).
  // There we listen one phrase at a time, watch for silence, and switch to the keyboard mic tip if it fails.
  var IOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  var KEYTIP='On iPhone, tap the box, then tap the 🎤 at the bottom of your keyboard and talk.';
  function micBad(){try{return localStorage.getItem('gb-mic-bad')==='1'}catch(e){return false}}
  function setBad(){try{localStorage.setItem('gb-mic-bad','1')}catch(e){}}
  var st=document.createElement('style');
  st.textContent='.mic{flex:none;border:0;border-radius:12px;background:#ff6b81;color:#fff;font:800 16px system-ui,sans-serif;height:48px;min-width:52px;padding:0 12px;cursor:pointer}'+
    '.mic.on{background:#ff2d55;animation:micp 1s ease-in-out infinite}@keyframes micp{50%{box-shadow:0 0 0 8px #ff2d5533}}'+
    '.mictip{color:#ffd166;font:600 13px system-ui,sans-serif;margin:6px 0 0}';
  document.head.appendChild(st);
  function tipEl(field){var p=field.parentNode,n=p.nextElementSibling;return n&&n.className==='mictip'?n:null}
  function tip(field,msg){var p=field.parentNode,t=tipEl(field);if(!t){t=document.createElement('p');t.className='mictip';p.parentNode.insertBefore(t,p.nextSibling)}
    t.textContent=msg;clearTimeout(t._h);t._h=setTimeout(function(){t.remove()},7000)}
  window.addMic=function(field,opts){
    opts=opts||{};var label=opts.label?'🎤 Say it':'🎤';
    var b=document.createElement('button');b.type='button';b.className='mic';b.textContent=label;b.setAttribute('aria-label','Say it out loud');
    var rec=null;
    b.onclick=function(){
      if(!SR||(IOS&&micBad())){tip(field,IOS?KEYTIP:'Talk instead of typing: tap the box, then the 🎤 on your keyboard.');field.focus();return}
      if(rec){try{rec.stop()}catch(e){}return}
      var base=field.value.trim()?field.value.trim()+' ':'',max=field.maxLength>0?field.maxLength:2000;
      rec=new SR();rec.lang=navigator.language||'en-US';rec.interimResults=true;rec.continuous=!IOS;
      var heard=false,dog=setTimeout(function(){if(!heard&&rec){try{rec.abort()}catch(x){}fail()}},IOS?6000:12000);
      function fail(){if(IOS)setBad();rec=null;b.classList.remove('on');b.textContent=label;tip(field,IOS?KEYTIP:'The mic didn\'t work here. Tap the box and use the 🎤 on your keyboard.');field.focus()}
      rec.onresult=function(e){heard=true;clearTimeout(dog);var s='';for(var i=0;i<e.results.length;i++)s+=e.results[i][0].transcript;
        field.value=(base+s.trim()).slice(0,max);try{field.dispatchEvent(new Event('input'))}catch(x){}};
      rec.onerror=function(e){clearTimeout(dog);if(/not-allowed|service-not-allowed|audio-capture|network/.test(e.error)){if(IOS)setBad();tip(field,IOS?KEYTIP:'The mic is blocked here. Tap the box and use the 🎤 on your keyboard instead.')}
        else if(e.error==='no-speech')tip(field,'I didn\'t hear anything. Tap 🎤 and talk again.')};
      rec.onend=function(){clearTimeout(dog);if(!rec)return;rec=null;b.classList.remove('on');b.textContent=label;var t=tipEl(field);if(t&&/Listening/.test(t.textContent))t.remove()};
      try{rec.start();b.classList.add('on');b.textContent=opts.label?'■ Done':'■';tip(field,'Listening… talk now, then tap ■ when you\'re done.')}
      catch(e){clearTimeout(dog);if(IOS)setBad();rec=null;tip(field,IOS?KEYTIP:'Tap the box and use the 🎤 on your keyboard to talk.')}
    };
    return b;
  };
})();
