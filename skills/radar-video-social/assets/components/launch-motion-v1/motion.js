/* Kaiketsu editorial motion v1. Original local implementation. */
(function (scope) {
  'use strict';
  const finite = (n, name) => { if (!Number.isFinite(n) || n < 0) throw new Error(name + ' must be finite and non-negative'); return n; };
  function windowCheck(start, duration, end) {
    finite(start, 'start'); finite(duration, 'duration'); finite(end, 'end');
    if (duration === 0 || start + duration > end + 1e-6) throw new Error('Motion exceeds scene window');
  }
  function reveal(tl, targets, {start=0, duration=.42, stagger=.055, end, distance=26}={}) {
    const nodes = Array.from(targets);
    if (!nodes.length) throw new Error('Empty reveal target');
    finite(duration, 'duration'); if (duration === 0) throw new Error('Empty reveal duration');
    finite(stagger, 'stagger'); finite(distance, 'distance');
    windowCheck(start, duration + stagger * (nodes.length - 1), end);
    tl.fromTo(nodes, {opacity:0,y:distance}, {opacity:1,y:0,duration,stagger,ease:'power3.out'}, start);
    return tl;
  }
  function focus(tl, selected, others, {start, end, duration=.45}={}) {
    windowCheck(start,duration,end);
    tl.to(others,{opacity:.85,duration,ease:'power2.inOut'},start);
    tl.to(selected,{borderColor:'#ffd500',duration,ease:'power2.inOut'},start);
    return tl;
  }
  function mediaWindow({start, duration, sourceStart=0, sourceDuration, sceneDuration, rate=1}) {
    windowCheck(start,duration,sceneDuration); finite(sourceStart,'sourceStart'); finite(sourceDuration,'sourceDuration');
    if (!Number.isFinite(rate) || rate < .1 || rate > 10) throw new Error('Invalid playback rate');
    if(sourceStart + duration * rate > sourceDuration + 1e-6) throw new Error('Media exceeds source');
    return {'data-start':start,'data-duration':duration,'data-media-start':sourceStart,'data-playback-rate':rate};
  }
  const api={reveal,focus,mediaWindow};
  if(typeof module !== 'undefined') module.exports=api;
  else scope.KaiketsuMotion=api;
})(globalThis);
