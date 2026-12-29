// The standalone build supplies inline bytes. The web build supplies
// content-hashed relative URLs, resolved against the published index.
export async function binary(source,priority='auto'){
  if(!__WEB__)return source;
  const response=await fetch(source,{priority});
  if(!response.ok)throw Error('Could not load '+source+' ('+response.status+')');
  return new Uint8Array(await response.arrayBuffer());
}
