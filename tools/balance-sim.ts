/**
 *   npm run balance            idle-only bot
 *   npm run balance -- active  also resolves Hoyle windows and catches exotics
 *   npm run balance -- lock    pp-chain only (no tiers), to see the base income curve
 */
import { simulate } from './bot';

const active = process.argv.includes('active');
const lock = process.argv.includes('lock');
const r = simulate({ active, lock });
console.log(`=== ${active ? 'ACTIVE' : 'IDLE'} bot ===`);
console.log(r.log.join('\n'));
