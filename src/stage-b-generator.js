import { shuffle } from './random.js';
import { sentenceContexts, verbalNames, relationGroups } from './stage-b-verbal.js';
import { describeFrame, diagramDescription, normalizeAngle } from './stage-b-visual.js';
import { stageBDomainIds as domains } from './training-phases.js';
export function generateStageBPractice(random, count, { domain = 'all' } = {}) {
  if (!Number.isInteger(count) || count < 1 || count > 100) throw new RangeError('Choose 1–100 questions');
  if (domain !== 'all' && !domains.includes(domain)) throw new RangeError('Unknown reasoning area');
  const int = (min, max) => min + Math.floor(random() * (max - min + 1));
  const pick = items => items[int(0, items.length - 1)];
  const seen = new Set(), questions = [];
  for (let tries = 0; questions.length < count && tries < 20000; tries++) {
    const category = domain === 'all' ? domains[questions.length % 3] : domain;
    let prompt, explanation, templateId, parameters = {}, options, visual;
    if (category === 'verbal') {
      if (random() < .6) {
        const [id, text, answers, reason] = pick(sentenceContexts);
        const name = pick(verbalNames);
        templateId = `sentence-${id}`; parameters = { name };
        prompt = text.replaceAll('{{name}}', name); explanation = reason;
        options = answers.map((text, i) => ({ text, correct: i === 0 }));
      } else {
        const group = pick(relationGroups), pairs = shuffle(group.pairs, random);
        const distractors = shuffle(relationGroups.filter(g => g !== group), random).slice(0, 3).map(g => pick(g.pairs));
        templateId = `relationship-${group.id}`; parameters = { source: pairs[0], target: pairs[1] };
        prompt = `הַקֶּשֶׁר בֵּין ${pairs[0][0]} לְ${pairs[0][1]} דּוֹמֶה לַקֶּשֶׁר בֵּין _____ לְ_____.`;
        options = [pairs[1], ...distractors].map((p, i) => ({ text: p.join('; '), correct: i === 0 }));
        explanation = `${group.rule}. גם בזוג ${pairs[1].join(' — ')} מתקיים אותו קשר ובאותו כיוון.`;
      }
    } else if (category === 'quantitative') {
      const a = int(2, 9), b = int(2, 8), c = int(2, 7), type = int(0, 5);
      let answer;
      parameters = { a, b, c }; templateId = `quantity-${type}`;
      if (type === 0) {
        prompt = `בְּכִתָּה ${a * b} יְלָדִים. חִלְּקוּ אוֹתָם לְ־${a} קְבוּצוֹת שָׁווֹת. כַּמָּה יְלָדִים בְּכָל קְבוּצָה?`;
        answer = b; explanation = `מחלקים את מספר הילדים במספר הקבוצות: ${a * b} ÷ ${a} = ${b}.`;
      } else if (type === 1) {
        if (a*b*c > 160) continue;
        prompt = `${a} יְלָדִים קָנוּ ${b} עֶפְרוֹנוֹת כָּל אֶחָד. מְחִיר כָּל עִפָּרוֹן ${c} שְׁקָלִים. כַּמָּה שִׁלְּמוּ כֻּלָּם יַחַד?`;
        answer = a * b * c; explanation = `תחילה מוצאים כמה עפרונות נקנו: ${a} × ${b} = ${a*b}. אחר כך מכפילים במחיר: ${a*b} × ${c} = ${answer} שקלים.`;
      } else if (type === 2) {
        prompt = `בַּמַּדָּף הָיוּ ${a*b} סְפָרִים. הוֹרִידוּ ${a} סְפָרִים וְהוֹסִיפוּ ${c} סְפָרִים. כַּמָּה סְפָרִים יֵשׁ עַכְשָׁו?`;
        answer = a*b-a+c; explanation = `מורידים את הספרים שנלקחו ומוסיפים את החדשים: ${a*b} − ${a} + ${c} = ${answer}.`;
      } else if (type === 3) {
        prompt = `נוֹעַם קוֹפֵץ ${a} קְפִיצוֹת בְּכָל ${b} שְׁנִיּוֹת, בְּקֶצֶב קָבוּעַ. כַּמָּה קְפִיצוֹת יִקְפֹּץ בְּ־${b*c} שְׁנִיּוֹת?`;
        answer = a*c; explanation = `משך הזמן גדול פי ${c}, ולכן גם מספר הקפיצות גדול פי ${c}: ${a} × ${c} = ${answer}.`;
      } else if (type === 4) {
        prompt = `בְּכָל קֻפְסָה ${a} עוּגִיּוֹת. קָנוּ ${b} קֻפְסָאוֹת וְאָכְלוּ ${c} עוּגִיּוֹת. כַּמָּה עוּגִיּוֹת נִשְׁאֲרוּ?`;
        if (a*b < c) continue;
        answer = a*b-c; explanation = `מספר העוגיות בהתחלה הוא ${a} × ${b} = ${a*b}. מפחיתים את אלה שנאכלו: ${a*b} − ${c} = ${answer}.`;
      } else {
        prompt = `הַשְׁלִימוּ אֶת הַמִּסְפָּר הַבָּא בַּסִּדְרָה (מִשְּׂמֹאל לְיָמִין):`;
        visual = { frames: [0,1,2,3].map(i => ({kind:'number', value:a+i*b})), missing:true };
        answer = a+4*b; explanation = `בכל צעד מוסיפים ${b}. לכן המספר הבא הוא ${a+3*b} + ${b} = ${answer}.`;
      }
      const values = new Set([answer]);
      for (const n of shuffle([answer+1,answer-1,answer+b,answer+a,Math.abs(answer-b),answer+c+2],random)) if(n>=0 && values.size<4) values.add(n);
      options = [...values].map((n,i)=>({text:String(n),correct:i===0}));
    } else {
      const type = int(0,3); let frames, correct, wrong;
      templateId = `figure-${type}`;
      prompt = 'אֵיזוֹ צוּרָה מַמְשִׁיכָה אֶת הַסִּדְרָה?';
      if(type===0) {
        const start = int(0,7)*45, step = pick([-90,-45,45,90,180]), filled = random()<.5;
        parameters={start,step,filled};
        const frame = i=>({kind:'arrow',angle:normalizeAngle(start+i*step),filled});
        frames=[0,1,2,3].map(frame);correct=frame(4);
        wrong=[45,90,180].map(offset=>({...correct,angle:normalizeAngle(correct.angle+offset)}));
        explanation=`בכל צעד החץ מסתובב ${Math.abs(step)} מעלות ${step>0?'עם':'נגד'} כיוון השעון. ממשיכים בסיבוב נוסף באותו כיוון.`;
      } else if(type===1) {
        const start=int(1,3), shapes=shuffle(['triangle','square','circle','diamond'],random), flip=random()<.5;
        parameters={start,first:shapes[0],second:shapes[1],flip};
        const frame=count=>({kind:'growth',count,first:shapes[0],second:shapes[1],rising:Boolean(count%2)!==flip});
        frames=[0,1,2,3].map(i=>frame(start+i));correct=frame(start+4);
        wrong=[frame(start+3),frame(start+5),{...correct,rising:!correct.rising}];
        explanation='בכל צעד מצטרפת צורה אחת. שני סוגי הצורות מתחלפים לסירוגין, וגם כיוון האלכסון מתחלף. בודקים גם את מספר הצורות וגם את כיוון האלכסון.';
      } else if(type===2) {
        const start=int(0,7),step=pick([-2,-1,1,2]);parameters={start,step};
        const frame=i=>({kind:'position',position:((start+i*step)%8+8)%8});
        frames=[0,1,2,3].map(frame);correct=frame(4);
        wrong=[1,2,4].map(offset=>({...correct,position:(correct.position+offset)%8}));
        explanation=`הנקודה עוברת ${Math.abs(step)===1?'מקום אחד':'שני מקומות'} ${step>0?'עם':'נגד'} כיוון השעון בכל צעד, בין הפינות ואמצעי הצלעות. ממשיכים באותו מספר מקומות.`;
      } else {
        const capacity=int(4,6),start=int(0,capacity-4),reverse=random()<.5;
        parameters={capacity,start,reverse};
        const frame=moved=>({kind:'transfer',capacity,moved,reverse});
        frames=[0,1,2,3].map(i=>frame(start+i));correct=frame(start+4);
        wrong=shuffle(Array.from({length:capacity+1},(_,i)=>i).filter(i=>i!==correct.moved),random).slice(0,3).map(frame);
        explanation=`בכל צעד חלק מושחר אחד עובר מן החצי ${reverse?'התחתון לעליון':'העליון לתחתון'}. סך החלקים המושחרים נשאר ${capacity}.`;
      }
      visual={frames,missing:true};
      options=[correct,...wrong].map((frame,i)=>({text:describeFrame(frame),frame,correct:i===0}));
    }
    const signature=JSON.stringify([prompt,visual?.frames]);
    if(seen.has(signature)) continue;
    seen.add(signature);
    options=shuffle(options,random);
    if(visual) visual.description=diagramDescription(visual.frames);
    questions.push({id:`stage-b-${category}-${questions.length}-${Math.floor(random()*2**32).toString(36)}`,phase:'b',category,origin:'generated',difficulty:'stage-b-grade-2',templateId,parameters,instruction:category==='verbal'?'בַּחֲרוּ אֶת הַהַשְׁלָמָה הַמַּתְאִימָה.':'בַּחֲרוּ תְּשׁוּבָה אַחַת.',prompt,choices:options.map(o=>o.text),correct:options.findIndex(o=>o.correct),explanation,...(visual?{visual}:{}),...(category==='figural'?{visualChoices:options.map(o=>o.frame)}:{})});
  }
  if(questions.length!==count) throw new Error('Question pool exhausted');
  return domain==='all'?shuffle(questions,random):questions;
}
