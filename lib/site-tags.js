// Both the static publisher and the server-rendered guides use this exact
// boundary. Verification lives in HTML and ads.txt, independent of these tags.
export const MEASUREMENT_ID='G-Y5D2V2W7HN';
export const NETWORK_SRC='https://chrisizworski.com/assets/network-ads-v1.js';

export function privatePage(path){
  return /^(alerts|privacy|contact|terms|advertising|404|500)(?:\/|\.|$)/i.test(path);
}
export function noInventory(path){
  return privatePage(path)||/^(about|editorial-policy|connect|for-publishers|map|river)(?:\/|\.|$)/i.test(path);
}

// Keep optional tags out of sensitive URLs even when somebody follows an old
// bookmark. A reader's saved choice also applies on later visits to a guide.
function optionalOff(){
  if(navigator.globalPrivacyControl===true)return true;
  if(/(?:[?&#](?:unsubscribe|email|session_id)=|@|%40|%2540)/i.test(location.href+' '+document.referrer))return true;
  try{return localStorage.getItem('mtr.blockOptional.v1')==='1';}catch{return true;}
}
const guard='if(('+optionalOff.toString()+')())return;';

// Consent mode communicates regional defaults. It does not collect permission
// or replace Google's certified CMP, which must be managed in the account.
export const GA4_TAG=`<script data-report-tag="analytics">
(function(){
  ${guard}
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function(){window.dataLayer.push(arguments);};
  window.gtag('consent','default',{
    ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',
    region:['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO','GB','CH']
  });
  window.gtag('js',new Date());
  window.gtag('config','${MEASUREMENT_ID}');
  const script=document.createElement('script');
  script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}';
  document.head.appendChild(script);
})();
</script>`;

export const NETWORK_TAG=`<script data-report-tag="network">
(function(){
  ${guard}
  function load(){
    const script=document.createElement('script');
    script.src='${NETWORK_SRC}';script.async=true;
    document.head.appendChild(script);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',load,{once:true});
  else load();
})();
</script>`;
