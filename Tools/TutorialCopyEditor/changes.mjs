// Shared verbatim by the offline page and the command-line validator.
export function checkTokens(field, text) {
  // MultiApi.UnityBridge.Live validates .NET string length and Char.IsControl.
  if (field.objective && (!text.length || text.length>120 || /[\x00-\x1f\x7f-\x9f]/.test(text)))
    return 'Walk instructions need 1–120 characters without line breaks, tabs or other control characters.';
  let offset = 0;
  for (const {label} of field.tokens) {
    const index = text.indexOf(label, offset);
    if (index < 0) return 'Keep ' + label + ' in its original order.';
    offset = index + label.length;
  }
  for (const {label} of field.tokens) {
    if (text.split(label).length !== field.original.split(label).length) return 'Check the number of ' + label + ' values.';
  }
  return '';
}

export function encode(field, text) {
  const problem = checkTokens(field, text);
  if (problem) throw Error(problem);
  const {quote, interpolated} = field;
  function escape(part) {
    let value = JSON.stringify(part).slice(1,-1).replace(/[\u0085\u2028\u2029]/g, c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
    if (quote === "'") value = value.replaceAll("'", "\\'");
    if (interpolated) value = value.replace(/[{}]/g, '$&$&');
    return value;
  }
  let source = (interpolated ? '$' : '') + quote;
  for (const {label,raw} of field.tokens) {
    const index = text.indexOf(label);
    source += escape(text.slice(0,index)) + raw;
    text = text.slice(index+label.length);
  }
  return source + escape(text) + quote;
}

export function bundle(data, edits) {
  const changes = [];
  for (const [key,field] of Object.entries(data.fields)) {
    const {cardId,fieldId,surface,sourceCommit,path,locator,original} = field;
    if (!Object.hasOwn(edits,key) || edits[key] === original) continue;
    const newText = edits[key];
    changes.push({cardId,fieldId,surface,sourceCommit,path,locator,original,newText,replacement:encode(field,newText)});
  }
  return {format:'ccf-tutorial-copy-v1',changes};
}
