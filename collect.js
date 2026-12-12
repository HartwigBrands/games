/* HB collector: plays, feedback and Game Builder requests go to our own free Google Sheet
   (Apps Script kept outside the repo), so we never hit Jotform's ~100 submissions a month cap.
   URL is the Apps Script /exec address. While it's empty, everything still goes to Jotform.
   ON says which sources use the sheet; flip builder on once the Game Builder runs read the sheet. */
(function(){
  var URL='https://script.google.com/macros/s/AKfycbxsiTSM1IgCLcqzo4pVlKYNQQCeCy4KhI3GWFUHaASggJOnXzRgQmq61OKS0-H4ctNq/exec';
  var ON={play:true,feedback:true,builder:false,hub:true,live:true};
  var JF={play:'263440850989065',feedback:'263439363302051',builder:'263445001970048'};
  function beacon(url,body){var ok=false;try{ok=navigator.sendBeacon(url,body)}catch(e){}
    if(!ok){try{fetch(url,{method:'POST',body:body,mode:'no-cors',keepalive:true})}catch(e){}}}
  window.HBcollect={
    url:URL,
    usesSheet:function(src){return !!(URL&&ON[src])},
    /* fields use Jotform-style names (q3_game, q2_textbox0...). Only the q number matters to the sheet. */
    send:function(src,fields){
      if(URL&&ON[src]){var p=new URLSearchParams();p.append('src',src);
        Object.keys(fields).forEach(function(k){p.append(k,fields[k]==null?'':String(fields[k]))});
        beacon(URL,p);return 'sheet'}
      var id=JF[src];if(!id)return 'skipped'; // no Jotform fallback (e.g. hub votes)
      var f=new FormData();f.append('formID',id);f.append('simple_spc',id+'-'+id);
      Object.keys(fields).forEach(function(k){f.append(k,fields[k]==null?'':String(fields[k]))});
      beacon('https://submit.jotform.com/submit/'+id,f);return 'jotform'}
  };
})();
