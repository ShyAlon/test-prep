import React from 'react';
import { describeFrame, growthShape, shadedParts } from '../stage-b-visual.js';
function Symbol({ shape, x=50, y=50, size=26 }) {
  if(shape==='circle') return <circle cx={x} cy={y} r={size/2}/>;
  if(shape==='triangle') return <path d={`M${x} ${y-size/2} L${x+size/2} ${y+size/2} L${x-size/2} ${y+size/2} Z`}/>;
  return <rect x={x-size/2} y={y-size/2} width={size} height={size} transform={shape==='diamond'?`rotate(45 ${x} ${y})`:undefined}/>;
}
function wedge(cx,cy,r,a,b) {
  const point=angle=>[cx+r*Math.cos(angle),cy+r*Math.sin(angle)];
  const p=point(a),q=point(b);
  return `M${cx} ${cy} L${p[0]} ${p[1]} A${r} ${r} 0 0 1 ${q[0]} ${q[1]} Z`;
}
export function ReasoningFrame({ frame }) {
  return <svg className="reasoning-frame" viewBox="0 0 100 100" role="img" aria-label={describeFrame(frame)}>
    <g fill="white" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round">
      {frame.kind==='arrow' && <path fill={frame.filled?'currentColor':'white'} transform={`rotate(${frame.angle} 50 50)`} d="M50 13 L76 43 H60 V85 H40 V43 H24 Z"/>}
      {frame.kind==='growth' && Array.from({length:frame.count},(_,i)=>{
        const p=frame.count===1?50:15+70*i/(frame.count-1);
        return <Symbol key={i} x={p} y={frame.rising?100-p:p} size={Math.min(21,74/frame.count)} shape={growthShape(frame, i)}/>;
      })}
      {frame.kind==='position' && <><rect x="15" y="15" width="70" height="70"/>{[[50,15],[85,15],[85,50],[85,85],[50,85],[15,85],[15,50],[15,15]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r={i===frame.position?6:2} fill={i===frame.position?'currentColor':'white'}/>)}</>}
      {frame.kind==='transfer' && shadedParts(frame).map((filled, half)=>{
        return Array.from({length:frame.capacity},(_,i)=><path key={`${half}-${i}`} strokeWidth="1.2" fill={i<filled?'currentColor':'white'} d={wedge(50,half?58:42,36,(half?0:Math.PI)+i*Math.PI/frame.capacity,(half?0:Math.PI)+(i+1)*Math.PI/frame.capacity)}/>);
      })}
    </g>
    {frame.kind==='number' && <text x="50" y="61" textAnchor="middle" fill="currentColor" fontSize="30">{frame.value}</text>}
  </svg>;
}
export function QuestionDiagram({ question }) {
  if(!question.visual) return null;
  return <figure className="reasoning-diagram">
    <figcaption>קוֹרְאִים מִשְּׂמֹאל לְיָמִין <span aria-hidden="true">→</span></figcaption>
    <div className="reasoning-sequence" dir="ltr">
      {question.visual.frames.map((frame,i)=><div className="reasoning-cell" key={i}><ReasoningFrame frame={frame}/></div>)}
      {question.visual.missing && <div className="reasoning-cell reasoning-missing" aria-label="המקום החסר">?</div>}
    </div>
  </figure>;
}
