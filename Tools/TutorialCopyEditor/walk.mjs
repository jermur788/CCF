// RackStand selects Introduction, then FirstGuide or RackFieldVisit.Guide.
// The coordinates refer to the player branches only (see the exclusion inventory).
const recovery={
  'Wrong mark on the guided tree':{Prompt:'G128',Feedback:'H569',Fell:'H564_2',Habitat:'H565_2',Crop:'H566_2',Other:'H567'}
};
const can={
  'Can already equipped':{Instruction:'G125'},
  'Can still needed':{Instruction:'G125_2'}
};
const cropDiagram={'Trunk diagram':{Left:'H426',Right:'H426_2'}};
const habitatDiagram={'Habitat diagram':{Left:'H427',Right:'H427_2'}};
const competition={
  'Competitors · list open':{Label:'H227',Title:'K60',One:'K71',Several:'K71_2',Text:'K72',Close:'H232'},
  'Competitors · awaiting ranks':{Message:'K65'},
  'Competitors · no rivals':{Message:'K68'},
  'Competitors · dead tree':{Message:'K62 K63'},
  'Competitors · paint and close':{Equipped:'H457_3',Unequipped:'H458',Close:'H459'},
  'Competitors · status':{Labels:'K80_4 K81 K82_2 K83_2 K84_2 K85_2 K86 K86_2 K86_3 K86_4'}
};
const marking={
  'Aiming at an unmarkable tree':{Prompt:'H530'},
  'Inspector · no can':{Crop:'H582_2',Habitat:'H582_4',Fell:'H582_6',Choice:'H582_7',Hint:'H585'},
  'Inspector · can equipped':{Colours:'H584_2 H584_4 H584_6',Hint:'H586 H587 H587_2'},
  'Mark accepted or cleared':{Cleared:'S737_2',Saved:'S737_3',Switched:'S738'},
  'Mark blocked':{Outside:'S744',Dead:'S745',Short:'S746',Distance:'S796',Empty:'S805',Duplicate:'S806'},
  'Suggestions missing':{Partial:'S1227',Unavailable:'S1229'},
  'Undo unavailable':{Waiting:'J706',Empty:'J707'},
  'Plan rejects mark':{Feedback:'J407_2 J408_2 J409_3 J410_2 J411_2 J412_3 J413_2 J414_2 J415_2 J417 J418'}
};
const tablet={
  'Tablet · first use':{Help:'H252',Dismiss:'H261',Hint:'H47'},
  'Tablet · controls':{Walk:'H257_2',Lower:'H260_2',Hint:'H254',Cursor:'H330 H330_2',Rotate:'H259',Pin:'H262',Size:'H332 H332_2',Status:'H363'}
};

export function walkCards(visit,add) {
  function card(id,context,Heading,Body,Prompt,Why,variants={},optional=false) {
    const stage={pocket:1,replicate:1,'follow-up':2,gap:3,closing:4}[visit];
    const act=stage===1?(visit==='pocket'?1:3):null;
    const mark=stage<=2;
    const shared={...tablet,
      'Inspector · rival list':{Waiting:'H711',Empty:'H711_2',Close:'H686'},
      'Shortcuts · looking at a tree':{Rivals:'H356',Keys:'H360',Aim:'S1215',Lens:'D22 D22_2 D22_3'}};
    if(id!=='welcome' && stage!==2) shared['Crossed into the other rack']={
      Heading:'S1192',Body:'S1193',Prompt:mark?'S1195':'S1196',Why:null,...(mark?{Inspector:'S1232'}:{})};
    if(mark && id!=='welcome') Object.assign(shared,marking,{
      'Shortcuts · marking':{Tools:'H355',Spray:'H357',Undo:'H357_3',Help:'H391'},
      'Canopy preview':{Status:'H362',Toggle:'D304 D304_2'},
      'Work plan totals':{Status:'H367',Incomplete:'H366'}});
    if(Why) shared['Why section']={Key:'H538',Label:'H52',Open:'H538_2',Closed:'H538_3'};
    const label=stage===1?(act===1?'H502_2':'H502'):['','','H499','H500','H501'][stage];
    shared['Guide heading and hints']={Rack:'H497',Stage:label,Cursor:'H547',Hint:stage===2?'H545_3':
      act===3?'H549':id==='return'?'H548':mark?'H550':'H550_2'};
    if(!mark) shared['Looking only']={Status:'H406 J481'};
    else if(act===1 && !['welcome','raise','lower','return','own','another'].includes(id)) shared['Marking objective']={Status:'H420_2'};
    add('walk-'+id,stage,act,context,{Heading,Body,Prompt,Why},{...variants,...shared},optional);
  }
  switch(visit) {
    case 'pocket': {
      card('welcome','A fresh walk opens without draft marks. Enter begins the search for the first tree.',
        'G113','G114','G116 G116_3 G117','G118',{
          'No suggested tree':{Prompt:'G116 G116_2 G117'},'Opening objective':{Status:'H407'}});
      const crop={
        'Different example':{Body:'G136_2 G137'},
        'No suggestion':{Heading:'G183',Body:'G183_2',Prompt:'G184',Why:'G110'},
        'Inspector · recorded features':{Title:'G198_3',Straight:'G194_2',Quality:'G195_2',Dominant:'G196_2',Codominant:'G197_2'},
        'Inspector · no features':{Note:'G198_2'},...can,...cropDiagram,...recovery
      };
      card('inspect','After Enter, find the highlighted tree. Inspect it or mark it directly.',
        'G135','G137','G138 G139','G140',crop);
      card('paint','After inspecting, mark the first Crop Tree. A direct mark skips this prompt.',
        'G135','G137','G138_2 G139','G140',crop);
      card('rival','A Crop Tree is marked. Choose a ranked rival to demonstrate a release.',
        'G149','G150','G151','G152',{
          'Rankings still loading':{Heading:'G147',Body:'G147_2',Prompt:'G148',Why:'G148_2'},
          'No available rival':{Heading:'G143',Body:'G144',Prompt:'G145',Why:'G146'},
          'Ring key':{Strong:'G56',Weak:'G56_2'},'Inspector on Crop Tree':{Prompt:'H579_3'},...can,...competition});
      const habitat={
        'Different example':{Body:'G156_2 G158'},'No coarse branches':{Body:'G158'},
        'No suggestion':{Heading:'G180',Body:'G180_2',Prompt:'G181',Why:'G181_2'},
        'Inspector · coarse branches':{Note:'G201_2 G203'},'Inspector · other tree form':{Note:'G202 G203'},
        ...can,...habitatDiagram,...recovery
      };
      card('habitat','The first tree has a rival. Inspect the suggested Habitat Tree or choose another.',
        'G155','G157','G159 G160','G161',habitat);
      card('protect','After inspection, paint a Habitat Tree before choosing more timber trees.',
        'G155','G157','G160','G161',habitat);
      const own={'Choice objective':{Status:'H419'},...can,...cropDiagram};
      card('own','Habitat is protected. Choose a second Crop Tree. Further removals are optional.',
        'G163','G164 G110','G165','G166',own);
      card('another','Two Crop Trees are marked. Choose a third to unlock tablet review.',
        'G163_2','G164 G110','G165','G166',own);
      card('raise','The required marks are in the draft. Raise the tablet. A change to the marks repeats this check.',
        'G168','G168_2','G169','G170',{'Tablet objective':{Status:'H410'}});
      card('lower','The tablet is up. Check spacing, then lower it to finish the walk.',
        'G172','G172_2','G173','G173_2');
      card('return','After lowering the tablet, return to the map. Completed marking steps advance automatically.',
        'G175','G176','G54','G178',{'Return button and objective':{Button:'G53',Status:'H409'}});
      break;
    }
    case 'replicate':
      card('half','After confirming the first half, open the second walk. This checklist updates until you return to confirm on the map.',
        'V112','V113 V115 V116 V118 V109','V121 G54','V122 G110',{
          'At least one Crop Tree':{Body:'V113 V115 V117 V118 V109'},
          'Habitat suggestions only in first half':{Body:'V113 V115 V116 V118 V110'},
          'No habitat suggestions':{Body:'V113 V115 V116 V118 V111'},
          'Earlier Habitat Tree selected':{Warning:'J720'},
          'Outside tablet outline':{Hint:'S995'},'Second half objective':{Status:'H420',Button:'G53'},...competition});
      break;
    case 'follow-up':
      card('crowns','After starting the Year 4 visit, approach the stump, then look up at a retained tree. Return to compare readings.',
        'V143','V127_2 V130','V141 V140','V144',{
          'At the stump':{Body:'V130'},'Crown checked':{Body:'V129'},'No stump':{Body:'V127 V130'},
          'No retained tree':{Body:'V128'},'No gap candidate':{Prompt:'V141 V140_2'},
          'New tree kept':{Prompt:'V141 V139',Inspector:'J67 H578_2',Rival:'J68'},
          'Earlier tree inspected':{Hint:'H579_2'},'Earlier mark protected':{Warning:'J723'},
          'Extra tree refused':{Limit:'J727',Waiting:'J728',Unsuitable:'J730'},
          'Rival refused':{Missing:'J736',Limit:'J738'},
          'Crossed east into Rack 2':{Heading:'V133',Body:'V133_2',Prompt:'V134',Why:null},
          'Looking only across the boundary':{Heading:'V133',Body:'V133_2',Prompt:'V134_2',Why:null},
          'Looking only in Rack 1':{Prompt:'V131',Status:'H406 J481'},
          'Year 4 without a registered objective':{Prompt:'V136'},
          'Year 4 started in Rack 2':{Heading:'V84',Body:'V83',Prompt:'V87',Why:null},
          'Crossed west from Rack 2':{Heading:'V84',Body:'V85',Prompt:'V87',Why:null},
          'Tablet expanded':{Title:'H327'},'Markers and objective':{Stump:'V48',Tree:'V49',Status:'H408'},...competition});
      break;
    case 'gap': {
      const reading={'Patch facts':{Young:'V71',Bramble:'V72',Bracken:'V73'},'Return button':{Button:'G53'}};
      card('light','Enter a thinned rack. Approach the marker and look down to reveal a darker comparison if one exists.',
        'V152_2','V154 V68','V155 G54','V156',{
          'Light unavailable':{Body:'V154 V66'},'Marker with shade nearby':{Marker:'V52_2'},
          'No shaded comparison':{Marker:'V52'},...reading});
      card('shade','Looking down close to the bright marker switches the reading to the shaded patch. Return to inspect cells.',
        'V152','V153 V68','V155 G54','V156',{'Shade marker':{Marker:'V149'},...reading},true);
      break;
    }
    case 'closing':
      card('layers','After the final History check, revisit a rack without marking. Return to finish the scenario.',
        'V158','V159','V160 G54','V161',{
          'Young growth marker':{Marker:'V57'},'No young growth':{Marker:'V57_2'},'Return button':{Button:'G53'}});
      break;
    default: throw Error('Review new visit '+visit);
  }
}
