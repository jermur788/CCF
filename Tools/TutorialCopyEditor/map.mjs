// Run only the two pinned, audited data modules. A second pass substitutes source
// coordinates for literals so shared constants survive helper calls and spreads.
async function lessons(sources, tagged) {
  function module(key, dependency) {
    const source=sources[key].split('\n').map((line,i)=>{
      if (dependency && i===0) return line.replace('./01-reading-releasing.js',dependency);
      if (!tagged || line.trim().startsWith('//')) return line;
      let n=0;
      return line.replace(/'(?:\\.|[^'\\])*'/g,()=>"'"+key+(i+1)+(++n===1?'':'_'+n)+" '");
    }).join('\n');
    return 'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
  }
  const first=module('A');
  const a=await import(first), b=await import(module('B',first));
  return [a.LESSON,a.STAGE_2,b.LESSON,b.STAGE_4];
}

const contexts={
  'look-around':'The desktop opens the walk automatically. Use this card if the walk did not start or you are playing overhead.',
  crop:'If no Crop Tree came back, choose one in Rack 1. Its neighbours come next.',
  mark:'The first Crop Tree has no rival marked. Add a rival before choosing habitat.',
  habitat:'After the first release, protect a tree if the walk did not already do so.',
  'solo-one':'Only one Crop Tree is marked. Choose a second.',
  'solo-two':'Two Crop Trees are marked. Choose the third before reviewing from above.',
  'marks-above':'After three Crop Trees, a rival and habitat, find the returned marks before finishing the first half.',
  'rack1-framework':'After the overhead review, mark the unshaded half and confirm to open the next walk.',
  'walk-mark':'The first half is finished. Start the second walk or use the map.',
  'rack-overview':'The second half is confirmed. Compare racks before working in Rack 2.',
  'rack2-habitat':'After comparing racks, protect habitat before extending treatment.',
  'rack2-thinning':'Habitat is protected. Use the first rack as a sample or choose rivals by hand.',
  'thinning-execute':'Both racks have draft work. Execute the plan before advancing time.',
  advance1:'The thinning is complete. Reach Year 4 to unlock the follow-up.',
  'follow-up':'Start Stage 2 at Year 4. Revisit Rack 1 before comparing readings.',
  review:'After the visit, compare an earlier tree with its current reading.',
  wave2:'After comparing crowns, decide whether to extend the work to Rack 2.',
  'stand-scan':'After reviewing Rack 2, check both racks before making a decision.',
  execute:'After the scan, execute the plan or confirm that no work is needed.',
  advance2:'After the decision, reach Year 8 to start regeneration.',
  gap:'At Year 8, choose a thinned rack. Compare the floor before inspecting cells.',
  'inspect-gap':'After the visit, compare patches before choosing a planting point.',
  'choose-planting':'After inspecting light, queue a sheltered tree or revisit an unsuitable site later.',
  'review-plant-plan':'A planting is queued. Execute it before growing on. Deferred sites skip this step.',
  'advance-regen':'After planting or deferring, advance one review period.',
  'inspect-young-trees':'The review is due. Revisit young trees or the deferred patch before Stage 4.',
  'cycle-rhythm':'Begin the independent cycle by opening History.',
  structure:'History has opened. Compare woodland structure before making a plan.',
  independent:'After checking structure, decide whether to carry out any work.',
  'cycle-review':'The decision is made. Advance one review period before reopening History.',
  'final-history':'After time passes, compare reviews before the last walk.',
  closing:'History has opened again. Revisit a familiar rack before finishing.',
  finish:'After the closing visit, finish the lesson to enter free play.'
};
const extras={
  'rack2-thinning':{}, wave2:{'Too many proposed Crop Trees':{Body:'R1983'}},
  'thinning-execute':{
    'No removals in a rack':{Body:'R1417 R1418'},
    'No removals and already approved':{Body:'R1417 R1417_3 R1418'},
    'Pruning is available':{Note:'R1419'},'Approved plan':{Body:'R1420'},
    'Work Plan · waiting':{Message:'C144'},
    'Work Plan · executed':{Message:'C146 C146_2'},
    'Work Plan · not yet executed':{Message:'C146 C146_3'},
    'Basal area readings':{Progress:'C132 C133 C134 C135 C136 C137'},
    'Plan exceeds the guide':{Warning:'C138 C139 C140 C141'},
    'Completed work exceeds the guide':{Warning:'C138 C142 C143'}},
  review:{'No Crop Trees':{Body:'R1423'}},
  'choose-planting':{'Point too close, empty plan allows a revisit':{Body:'R1425',Button:'R1223_5'},
    'An earlier planting is active':{Body:'R1429'}},
  'review-plant-plan':{'Missing planting or shelter order':{Body:'R1431'}},
  'inspect-young-trees':{'Planting deferred':{Heading:'R1427',Body:'R1427_2'}}
};
const readings={
  'Then vs. Now · readings':{Labels:'C202 C208 C209 C210 C211 C212 C213 C214 C215 C216 C217 C218 C219 R765_4'},
  'Then vs. Now · tree status':{Labels:'C222 C223 C224 C225 C226 C207 R726'},
  'Then vs. Now · competition':{Labels:'R753_2 R754 R764'},
  'Then vs. Now · missing data':{Labels:'C205 R749 R750_2 R751 R756_3'}
};
const receipt={
  'Walk returned with draft marks':{Singular:'W67',Plural:'W67_2',Message:'W71 W72',Heading:'W259'},
  'Walk returned without marks':{Message:'W70'},
  'Removed marks':{Singular:'W68_2',Plural:'W68_3',Suffix:'W68_4'}
};
function half(variants) {
  Object.assign(variants,{
    'No trees marked in this half':{Note:'C160_2 A37_2'},
    'Marked trees · live counts':{Progress:'C159 C159_2 C159_3 C160'},
    'One crown without a rival':{Note:'C161',Button:'C164'},
    'Several crowns without rivals':{Note:'C161_2',Button:'C164_2'},
    'Protection lost':{Note:'C162',Button:'C163'}
  });
}
export async function mapCards(sources,add,visit) {
  const values=await lessons(sources,false), tags=await lessons(sources,true);
  for(const [i,lesson] of values.entries()) {
    const stage=lesson.stage, t=tags[i];
    for(const [index,step] of lesson.steps.entries()) {
      const id=step.id, s=t.steps[index];
      const main={Heading:s.prompt,Body:s.how,Why:s.why};
      const variants={...extras[id]};
      if(step.cropRackOnly) variants['Crop Tree outside Rack 1']={Title:'M3551_3',Warning:'M2439'};
      if(id==='rack1-framework') {
        variants['Shaded half · desktop']={Label:'M1087'};
        variants['Shaded half · browser']={Label:'M1087_2'};
      }
      if(step.secondHalfAfterWalk) variants['Shaded half · waiting for walk']={Label:'M1086_2'};
      if(step.kind==='read' && !step.visit) main.Button=s.continueLabel||'C168';
      if(step.exampleTree) {
        main.Button=s.exampleTree.button;
        variants['Example unavailable']={Heading:'R1410',Body:id==='crop'?'R1411_2':'R1411_3',Button:null};
      }
      if(step.visit) {
        variants['Walk button on the map']={Button:step.visit==='follow-up'?'W241':'W241_2'};
        variants['Walk cancelled or expired']={Cancelled:'W82_2',Expired:'W81_2'};
        variants['Walk could not be matched']={Message:'W312_2'};
        if(step.visit==='gap'||step.visit==='closing') {
          variants['Observation opening']={Message:'W339'};
          variants['Still waiting after 20 seconds']={Message:'W340 W340_3'};
          variants['Walk has opened']={Message:'W337'};
          variants['Observation finished']={Message:'W82_3'};
        }
        variants['Overhead · browser only']={Heading:s.overhead.prompt,Note:s.overhead.note,Body:s.overhead.how,Button:'R1195'};
        if(step.secondHalfAfterWalk) {
          variants['Overhead · browser only'].Button='A36';
          variants['Walk unavailable']={Button:s.mapInsteadLabel};
        } else variants['Walk unavailable']={Note:'R1433',Body:s.overhead.how,Button:'R1195'};
      }
      if(step.whenExtend) Object.assign(variants,{
        'Plan locked':{Body:'R1439'},'No sample in Rack 1':{Body:s.whenNoSample.how},
        'Rack 2 left out':{Body:s.whenExtend.rack2Left.how},'Wrong source':{Body:s.whenExtend.otherSource.how},
        'Nothing to extend':{Body:s.whenExtend.nothing.how}
      });
      if(step.historyTip) variants['History open']={Tip:s.historyTip};
      if(step.decision) variants['Empty plan']={Button:'R1238_5'};
      if(step.confirmWhenReady && !step.visit) {
        main.Button='A36'; main.Note='A37'; half(variants);
      }
      if(['look-around','marks-above','review'].includes(id)) Object.assign(variants,receipt);
      if(step.why) variants['Why section']={Label:'C154',Link:'C167'};
      if(step.kind==='action') variants['Waiting for an action']={Status:'C169',Unavailable:'C170'};
      if(stage===2) variants['New Crop Tree refused']={Warning:'R2027'};
      if(!step.time) variants['Time advanced too early']={Warning:'R2036'};
      variants['Pending or approved work blocks time']={Draft:'R1987',Approved:'R1986'};
      variants['Starter woodland missing']={Note:'C171',Button:'C172',Loading:'C114',Title:'C115',Timeout:'C116',Connection:'C117'};
      variants['Lesson controls']={Progress:'C152',Pause:'C175',...(stage===1?{Controls:'C176 C177 C178'}:{})};
      variants['Stage menu']={Title:t.title,Label:t.chapterLabel,Description:t.blurb};
      if(['crop','review'].includes(id)) Object.assign(variants,readings,{'No earlier reading':{Note:stage===1?'C203':'C204'}});
      const optional=['look-around','crop','mark','habitat','solo-one','solo-two'].includes(id);
      const act=stage!==1?null:id==='look-around'?1:index<8?2:index===8?3:4;
      const progress={step:index+1,total:lesson.steps.length};
      add(id,stage,act,contexts[id],main,variants,optional,progress);
      if(step.visit && step.visit!=='pocket') visit(step.visit);
      if(step.secondHalfAfterWalk) {
        const choices={'Lesson controls':variants['Lesson controls'],'Stage menu':variants['Stage menu'],...receipt,'Finished on map':{Message:'W69 W69_3',Heading:'W255'}};
        choices['Crop Tree outside Rack 1']=variants['Crop Tree outside Rack 1'];
        half(choices);
        add('second-half-return',1,4,'The walk ended or you chose the map. Confirm this half before comparing racks.',
          {Heading:s.afterWalk.prompt,Body:s.afterWalk.how,Note:'A37',Button:'A36'},choices,false,progress);
      }
    }
    const c=t.completion;
    add('complete-'+stage,stage,stage===1?4:null,stage===4?'The scenario is complete. Continue managing this woodland.':
      'The last step is complete. Start the next stage or explore independently.',
      {Heading:c.title,Body:c.note,Button:c.nextLabel,Explore:c.pauseLabel},
      stage===4?{}:{'Next review not reached':{Button:stage===3?'R379_2':'R375'}});
  }
}
