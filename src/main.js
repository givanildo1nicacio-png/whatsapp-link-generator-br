import { Actor } from 'apify';
import { collectContacts, processContacts } from './whatsapp.js';
await Actor.init();
const input = await Actor.getInput() ?? {};
const contacts = collectContacts(input).slice(0,10000);
const results = processContacts(contacts,{message:input.message??'',defaultDdd:input.defaultDdd??'',removeDuplicates:input.removeDuplicates!==false});
if(results.length) await Actor.pushData(results);
console.log(`Processed ${results.length} contacts`);
await Actor.exit();
