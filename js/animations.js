(() => {
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  const media = gsap.matchMedia();
  const scene = document.querySelector('.scene');
  media.add('(prefers-reduced-motion: no-preference)', () => {
    const pulse = gsap.timeline({repeat:-1, repeatDelay:1.6});
    pulse.to('.signal', {y:-5,stagger:.73,duration:.85,ease:'sine.inOut',yoyo:true,repeat:1},0)
      .to('.signal .icon:last-child',{scale:1.16,stagger:.73,duration:.4,yoyo:true,repeat:1},0);
    ScrollTrigger.create({trigger:scene, onToggle: self => self.isActive ? pulse.play() : pulse.pause()});
    gsap.utils.toArray('.steps li').forEach(row => {
      gsap.fromTo(row, {'--progress':0}, {'--progress':1,scrollTrigger:{
        trigger:row,start:'top 92%',end:'top 55%',scrub:.45
      }});
    });
    gsap.from('.services .object',{y:18,stagger:.09,duration:.85,ease:'power2.out',
      scrollTrigger:{trigger:'.services',start:'top 85%',once:true}});
  });
  media.add('(min-width:880px) and (hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)', () => {
    const area = document.querySelector('.stage');
    const move = ['x','y'].map(key => gsap.quickTo('.crystal',key,{duration:.8,ease:'power2.out'}));
    function pointer(event) {
      const box = area.getBoundingClientRect();
      move[0](((event.clientX-box.left)/box.width-.5)*24);
      move[1](((event.clientY-box.top)/box.height-.5)*18);
    }
    function reset() { move.forEach(fn => fn(0)); }
    area.addEventListener('pointermove',pointer);
    area.addEventListener('pointerleave',reset);
    return () => {
      area.removeEventListener('pointermove',pointer);
      area.removeEventListener('pointerleave',reset);
    };
  });
})();
