// Navigation and reading pages work without script. Dismiss the small menu
// when leaving it or following an anchor, including an in-page destination.
(function(){
  const menu=document.querySelector('.river-press details');
  if(!menu)return;
  document.addEventListener('click',e=>{
    if(!menu.contains(e.target)||e.target.closest('a'))menu.open=false;
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&menu.open){menu.open=false;menu.querySelector('summary').focus();}
  });
  document.addEventListener('focusin',e=>{if(!menu.contains(e.target))menu.open=false;});
})();
