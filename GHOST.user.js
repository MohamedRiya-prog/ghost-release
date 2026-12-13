// ==UserScript==
// @name         Ghost
// @namespace    GhostBack
// @version      0.8.52
// @description  Profile and attack intel with private community learning. Game actions stay manual.
// @match        https://www.torn.com/*
// @grant        GM_notification
// @grant        GM_addValueChangeListener
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @grant        GM_setClipboard
// @grant        GM_registerMenuCommand
// @connect      ffscouter.com
// @connect      api.torn.com
// @connect      jbehlccmqnogtmhehxva.supabase.co
// @run-at       document-idle
// ==/UserScript==

/* Copyright 2019 The Oxanium Project Authors (https://github.com/sevmeyer/oxanium)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
https://scripts.sil.org/OFL


-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
 */
(function () {
"use strict";
const globalThis = Object.create(null);
(function (root) {
  'use strict';
  const text = value => typeof value === 'string' && value.trim() ? value.trim().slice(0, 500) : null;
  const integer = value => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
  function playerId(value) {
    const s = String(value ?? '');
    return /^[1-9]\d{0,9}$/.test(s) && Number.isSafeInteger(Number(s)) ? Number(s) : null;
  }
  function targetFromUrl(value) {
    let url;
    try { url = new URL(value); } catch { return null; }
    if (url.origin !== 'https://www.torn.com' || url.pathname !== '/profiles.php') return null;
    if (url.searchParams.getAll('XID').length > 1 || url.searchParams.getAll('ID').length > 1) return null;
    const raw = url.searchParams.get('XID') ?? url.searchParams.get('ID');
    if (raw === null) return { id: null, cacheKey: 'self' };
    const id = playerId(raw);
    return id ? { id, cacheKey: String(id) } : null;
  }
  function attackTargetFromUrl(value) {
    let url;try { url=new URL(value); } catch { return null; }
    if(url.origin!=='https://www.torn.com'||!['/loader.php','/page.php'].includes(url.pathname)||url.searchParams.getAll('sid').length!==1||url.searchParams.get('sid')!=='attack'||url.searchParams.getAll('user2ID').length!==1)return null;
    const id=playerId(url.searchParams.get('user2ID'));
    return id?{id,cacheKey:String(id),page:'attack'}:null;
  }
  function routeFromUrl(value) { return targetFromUrl(value)||attackTargetFromUrl(value); }
  function normalizeProfile(payload, target, fetchedAt) {
    const p = payload?.profile;
    const id = playerId(p?.id);
    if (!id || !text(p?.name) || (target.id !== null && id !== target.id)) {
      throw new Error('Torn returned an unsupported or mismatched player profile.');
    }
    const spouse = p.spouse === null ? null : p.spouse && playerId(p.spouse.id) ? {
      id: playerId(p.spouse.id), name: text(p.spouse.name), status: text(p.spouse.status), days: integer(p.spouse.days_married)
    } : undefined;
    return {
      id, name: text(p.name), level: integer(p.level), rank: text(p.rank), title: text(p.title),
      age: integer(p.age), factionId: p.faction_id === null ? null : playerId(p.faction_id) ?? undefined,
      property: text(p.property), spouse, gender: text(p.gender), role: text(p.role),
      revivable: typeof p.revivable === 'boolean' ? p.revivable : null,
      reviveSetting: ['Everyone','Friends & faction','No one'].includes(p.revive_setting) ? p.revive_setting : 'Unknown',
      awards: integer(p.awards), signedUp: integer(p.signed_up) !== null && p.signed_up > 0 && p.signed_up <= fetchedAt / 1000 + 5 ? p.signed_up : null,
      life: { current: integer(p.life?.current), maximum: integer(p.life?.maximum) },
      status: { state: text(p.status?.state), description: text(p.status?.description), until: integer(p.status?.until) },
      activity: { state: text(p.last_action?.status), timestamp: integer(p.last_action?.timestamp) },
      fetchedAt
    };
  }
  function normalizeRankFacts(payload,id,fetchedAt) {
    if(!playerId(id)) throw new Error('Invalid estimate target.');
    const p=payload?.personalstats;
    let crimes=null,wealth=null,at=fetchedAt;
    if(Array.isArray(p)) {
      const seen=new Set();
      for(const stat of p) {
        if(!['criminaloffenses','networth'].includes(stat?.name)) continue;
        if(seen.has(stat.name)) throw new Error('Ambiguous public statistics.');
        seen.add(stat.name);
        if(!integer(stat.timestamp)||stat.timestamp>fetchedAt/1000+5||fetchedAt-stat.timestamp*1000>172800000) throw new Error('Public statistics are stale or invalid.');
        at=Math.min(at,stat.timestamp*1000);
        if(stat.name==='criminaloffenses') crimes=integer(stat.value);
        else wealth=typeof stat.value==='number'&&Number.isSafeInteger(stat.value)?stat.value:null;
      }
    } else if(p && typeof p==='object') {
      crimes=integer(p.crimes?.offenses?.total ?? p.crimes?.total);
      wealth=typeof p.networth?.total==='number'&&Number.isSafeInteger(p.networth.total)?p.networth.total:null;
    }
    if(crimes===null||wealth===null) throw new Error('Crime count or net worth unavailable. No estimate can be made.');
    return {playerId:id,crimes,wealth,at:Math.floor(at/1000),fetchedAt};
  }
  function reviveBadge(profile) {
    // revivable is viewer-relative and must never substitute for the preference.
    switch(profile?.reviveSetting) {
      case 'No one': return {label:'Revives off',availability:'false',detail:'Revive preference: No one. This is an API snapshot, not a live guarantee.'};
      case 'Everyone': return {label:'Revives on',availability:'true',detail:'Revive preference: Everyone. This is a preference, not current revive eligibility.'};
      case 'Friends & faction': return {label:'Friends / faction',availability:'restricted',detail:'Revive preference: Friends & faction only. This does not allow everyone to revive this player.'};
      default: return {label:'Revive unknown',availability:'unknown',detail:'Exact revive preference unavailable to this key. The viewer-relative can-revive flag does not reveal the exact setting.'};
    }
  }
  function duration(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return 'Unavailable';
    const n = Math.floor(seconds), h = Math.floor(n / 3600), m = Math.floor(n % 3600 / 60), s = n % 60;
    return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(s).padStart(2, '0')}s`;
  }
  function elapsed(timestamp, now = Date.now()) {
    if (!timestamp || timestamp > now / 1000 + 5) return 'Unavailable';
    const seconds = Math.max(0, Math.floor(now / 1000 - timestamp));
    if (seconds < 60) return `${seconds}s ago`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return `${Math.floor(seconds / 86400).toLocaleString('en-US')}d ago`;
  }
  function statusTimer(profile, now = Date.now()) {
    const { state, until } = profile.status;
    if (!['Hospital', 'Jail', 'Traveling'].includes(state)) return null;
    if (!until) return 'End time unavailable';
    return until * 1000 > now ? `${duration(until - now / 1000)} remaining · snapshot` : 'End time reached — refresh to verify';
  }
  function profileLinks(id) {
    if (!playerId(id)) throw new Error('Invalid player ID.');
    return {
      mail: `https://www.torn.com/messages.php#/p=compose&XID=${id}`,
      trade: `https://www.torn.com/trade.php#step=start&userID=${id}`,
      attack: `https://www.torn.com/page.php?sid=attack&user2ID=${id}`
    };
  }
  function formatIntel(p, now = Date.now()) {
    const known = x => x ?? 'Unavailable';
    return [
      `${p.name} [${p.id}] · Level ${known(p.level)}`,
      `Rank: ${known(p.rank)} | Title: ${known(p.title)}`,
      `Age: ${p.age === null ? 'Unavailable' : `${p.age} days`}`,
      `Status (snapshot): ${known(p.status.state)}${statusTimer(p, now) ? ` · ${statusTimer(p, now)}` : ''}`,
      `Activity (snapshot): ${known(p.activity.state)} · ${elapsed(p.activity.timestamp, now)}`,
      `Fetched: ${new Date(p.fetchedAt).toISOString()}; Torn API caching may apply.`,
      `https://www.torn.com/profiles.php?XID=${p.id}`
    ].join('\n');
  }
  function normalizeCombat(value, id, now = Date.now()) {
    if (!value || value.playerId !== id || !text(value.source) || !integer(value.at) || value.at * 1000 > now + 5000) return null;
    if(value.kind==='faction'){
      if(value.source!=='Player-shared stats'||value.estimated!==false||!Number.isSafeInteger(value.total)||value.total<=0||value.at*1000<now-86400000||!Number.isSafeInteger(value.validUntil)||value.validUntil<=now||value.validUntil>now+35000)return null;
      return{kind:'faction',playerId:id,total:value.total,estimated:false,source:'Player-shared stats',at:value.at,validUntil:value.validUntil,explanation:text(value.explanation),ff:null,ffAt:null,range:null,ffRange:null,shares:null,stats:null,build:null,provider:null,risk:null,fights:null};
    }
    const positive = n => typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : null;
    const total = positive(value.total), ff = positive(value.ff);
    const risk = ff !== null && ['minimal','low','moderate','high','severe'].includes(value.risk) ? value.risk : null;
    const keys = ['strength','defense','speed','dexterity'];
    const fractions = keys.map(k => value.shares?.[k]);
    const shares = fractions.every(n => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1) && Math.abs(fractions.reduce((a,b) => a+b,0)-1) < 0.001 ? Object.fromEntries(keys.map((k,i) => [k,fractions[i]])) : null;
    let partialShares=null;
    if(value.provider==='ffscouter'&&value.partialShares){const known=keys.filter(k=>Object.hasOwn(value.partialShares,k));if(known.length>0&&known.length<4&&known.every(k=>typeof value.partialShares[k]==='number'&&Number.isFinite(value.partialShares[k])&&value.partialShares[k]>=0&&value.partialShares[k]<=1)&&known.reduce((n,k)=>n+value.partialShares[k],0)<=1.000001)partialShares=Object.fromEntries(known.map(k=>[k,value.partialShares[k]]));}
    let selfStats=null;
    if(value.kind==='self') { try { selfStats=normalizeStats({battlestats:{...value.stats,total:value.total}},value.at*1000).stats; } catch { return null; } }
    const scoreRange=null;
    const ffRange=value.kind==='fight'&&value.ffRange&&[value.ffRange.minimum,value.ffRange.maximum].every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=1&&n<=3)&&value.ffRange.maximum>=value.ffRange.minimum?{minimum:value.ffRange.minimum,maximum:value.ffRange.maximum}:null;
    const range=['rank','fight','ml'].includes(value.kind)&&value.range&&integer(value.range.minimum)!==null&&(value.range.maximum===null||integer(value.range.maximum)!==null&&value.range.maximum>value.range.minimum)?{minimum:value.range.minimum,maximum:value.range.maximum}:null;
    if(value.kind==='rank'&&!range||['fight','ml'].includes(value.kind)&&(!Number.isSafeInteger(total)||total<=0||value.estimated!==true)) return null;
    return { ...(!value.provider&&['fight','ml'].includes(value.kind)&&typeof value.captureRef==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value.captureRef)?{captureRef:value.captureRef}:{}), estimated:['fight','ml'].includes(value.kind)&&value.estimated===true, partialShares, provider:value.provider==='ffscouter'?'ffscouter':null, sharesAt:integer(value.sharesAt), recordedFF:typeof value.recordedFF==='number'&&Number.isFinite(value.recordedFF)&&value.recordedFF>0?value.recordedFF:null, recordedFFAt:integer(value.recordedFFAt), playerId:id, range, scoreRange, ffRange, confidence:['rank','fight','ml'].includes(value.kind)?'low':null, explanation:text(value.explanation), inputs:value.kind==='rank'?value.inputs:null, ffAt:integer(value.ffAt), kind: ['rank','fight','ml'].includes(value.kind)?value.kind:value.kind === "self" ? "self" : value.kind === "observed" ? "observed" : "estimate", stats: selfStats, total, ff, risk, build: text(value.build), fights: integer(value.fights), shares, source: text(value.source), at: value.at };
  }
  function combineIntel(local,shared,ownStats) {
    if(local?.kind==='self'||!shared)return local;
    if(shared.kind==='ml')return {...shared,recordedFF:local?.ff??null,recordedFFAt:local?.ff!=null?(local.ffAt||local.at):null};
    return {...shared,ff:local?.ff??shared.ff??null,ffAt:local?.ff!=null?(local.ffAt||local.at):null};
  }
  const statKeys = ['strength','defense','speed','dexterity'];
  function normalizeStats(payload, fetchedAt) {
    const b=payload?.battlestats;
    if (!b || !statKeys.every(k => integer(b[k]?.value) !== null)) throw new Error('Battle stats unavailable.');
    const stats=Object.fromEntries(statKeys.map(k=>[k,{value:b[k].value}]));
    const total=statKeys.reduce((n,k)=>n+stats[k].value,0);
    if (!Number.isSafeInteger(total) || total <= 0 || integer(b.total) !== total) throw new Error('Inconsistent battle stats.');
    return {stats,total,fetchedAt};
  }
  function normalizeAttacks(payload, fetchedAt) {
    if (!Array.isArray(payload?.attacks) || payload.attacks.length>100) throw new Error('Attack history unavailable.');
    const seen=new Set(), attacks=[];
    for (const a of payload.attacks) {
      const id=integer(a?.id), attacker=playerId(a?.attacker?.id), defender=playerId(a?.defender?.id), ended=integer(a?.ended);
      if (!id || seen.has(id) || !attacker || !defender || attacker===defender || !ended || ended>fetchedAt/1000+5) continue;
      seen.add(id);
      const ff=a.modifiers?.fair_fight;
      attacks.push({id,attacker,defender,ended,result:text(a.result)?.slice(0,40)??null,ff:typeof ff==='number'&&Number.isFinite(ff)&&ff>=1&&ff<=3&&!a.is_interrupted?ff:null});
    }
    return {attacks,fetchedAt};
  }
  function outgoingFights(id,owner,history) {
    if (!history || !playerId(id) || !playerId(owner) || id===owner) return null;
    return history.attacks.filter(attack=>attack.attacker===owner && attack.defender===id)
      .sort((a,b)=>b.ended-a.ended);
  }
  function combatFor(id,owner,stats,history) {
    if (!playerId(id)||!playerId(owner)) return null;
    if (id===owner && stats) {
      const shares=Object.fromEntries(statKeys.map(k=>[k,stats.stats[k].value/stats.total]));
      const ordered=statKeys.slice().sort((a,b)=>shares[b]-shares[a]);
      const build=shares[ordered[0]]>=.4?ordered[0][0].toUpperCase()+ordered[0].slice(1)+' focused':'Mixed';
      return {kind:'self',playerId:id,total:stats.total,shares,stats:stats.stats,build,source:'Your base battle stats · Torn API',at:Math.floor(stats.fetchedAt/1000)};
    }
    const fights=outgoingFights(id,owner,history)||[];
    const latest=fights.find(a=>a.ff!==null);
    if (!latest) return null;
    return {kind:'observed',playerId:id,ff:latest.ff,fights:fights.length,source:'Your latest recorded outgoing Fair Fight · Torn API',at:latest.ended};
  }
  const api = { combineIntel, normalizeStats, normalizeAttacks, outgoingFights, combatFor, text, integer, playerId, targetFromUrl, attackTargetFromUrl, routeFromUrl, normalizeProfile, normalizeCombat, normalizeRankFacts, reviveBadge, duration, elapsed, statusTimer, profileLinks, formatIntel };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ProfileIntelCore = api;
})(typeof globalThis === 'object' ? globalThis : this);

(function (root) {
  'use strict';
  const Core = typeof module === 'object' && module.exports ? require('./core.js') : root.ProfileIntelCore;
  const CACHE_MS = 60000, ATTACK_CACHE_MS = 60000, MIN_REQUEST_MS = 3100;
  class ApiError extends Error {
    constructor(message, kind, retryAt = 0) { super(message); this.kind = kind; this.retryAt = retryAt; }
  }
  function profileUrl(target) {
    if (target?.id === null && target.cacheKey === 'self') return 'https://api.torn.com/v2/user/profile?striptags=true';
    if (!Core.playerId(target?.id) || target.cacheKey !== String(target.id)) throw new ApiError('Unsupported profile target.', 'target');
    return `https://api.torn.com/v2/user/${target.id}/profile?striptags=true`;
  }
  function createClient({ request, now = Date.now, remoteEstimate = async()=>{throw new ApiError("Save a compatible Torn key in Settings to use server estimates.","server");} }) {
    let combatConsent = false, privateBlocked = false, estimateConsent=false, estimateBlocked=false;
    const estimateCache=new Map(),rankResults=new Map();
    const privateCache = new Map();
    let attackRevision = 0;
    let key = '', generation = 0, blocked = false, retryAt = 0, lastRequest = -Infinity;
    let flight = null;
    const cache = new Map();
    function configure(next, allowCombat = false, allowEstimate=false) {
      estimateConsent=allowEstimate===true; estimateBlocked=false; estimateCache.clear(); rankResults.clear();
      combatConsent = allowCombat === true; privateBlocked = false; privateCache.clear(); attackRevision++;
      key = next || ''; generation++; blocked = false; retryAt = 0; cache.clear();
      if (flight?.abort) flight.abort();
      flight = null;
    }
    function getCached(target) { return cache.get(target.cacheKey) || null; }
    async function load(target) { return loadResource({target, url:profileUrl(target), cacheKey:target.cacheKey, store:cache, ttl:CACHE_MS, normalize:data=>Core.normalizeProfile(data,target,now())}); }
    function invalidateAttacks() {
      if (!combatConsent || privateBlocked || blocked) return false;
      attackRevision++;
      const cached=privateCache.get('attacks');
      if(cached) privateCache.set('attacks',{...cached,fetchedAt:-Infinity});
      return true;
    }
    function checkCombatAccess() {
      if (!combatConsent) throw new ApiError('Save your compatible Torn key under the updated terms in Settings first.', 'consent');
      if (privateBlocked) throw new ApiError('Combat data needs a Limited key or custom access to profile, battlestats and attacks. Reconnect in Settings.', 'permission');
    }
    async function loadStats() {
      checkCombatAccess();
      return loadResource({url:'https://api.torn.com/v2/user/battlestats',cacheKey:'private:stats',store:privateCache,storeKey:'stats',ttl:CACHE_MS,normalize:data=>Core.normalizeStats(data,now()),privateScope:true});
    }
    const dueStats=()=>combatConsent&&!privateBlocked&&!blocked&&(!privateCache.get('stats')||now()-privateCache.get('stats').fetchedAt>=CACHE_MS);
    async function loadCombat() {
      if (!combatConsent) throw new ApiError('Save your compatible Torn key under the updated terms in Settings first.', 'consent');
      if (privateBlocked) throw new ApiError('Combat data needs a Limited key or custom access to profile, battlestats and attacks. Reconnect in Settings.', 'permission');
      // One resource per call; the active-page scheduler shares the global request floor.
      const owner=cache.get('self');
      if (!owner || now()-owner.fetchedAt>=300000) return load({id:null,cacheKey:'self'});
      const revision=attackRevision;
      const history=privateCache.get('attacks');
      const attacks=['attacks','https://api.torn.com/v2/user/attacks?filters=outgoing&limit=100&sort=DESC',ATTACK_CACHE_MS,data=>{
        const result=Core.normalizeAttacks(data,now());
        // A sync may confirm a fight while an older history request is in flight.
        return revision===attackRevision?result:{...result,fetchedAt:-Infinity};
      }];
      const stats=['stats','https://api.torn.com/v2/user/battlestats',60000,data=>Core.normalizeStats(data,now())];
      // Refresh stale fight evidence before unrelated stat refreshes; keep values visible.
      const resources=history&&now()-history.fetchedAt>=ATTACK_CACHE_MS?[attacks,stats]:[stats,attacks];
      for(const [name,url,ttl,normalize] of resources) {
        const value=privateCache.get(name);
        if (!value || now()-value.fetchedAt>=ttl) return loadResource({url,cacheKey:'private:'+name,store:privateCache,storeKey:name,ttl,normalize,privateScope:true});
      }
    }
    async function loadEstimate(target) {
      if(!estimateConsent) throw new ApiError('Enable public opponent estimates in Settings.','consent');
      if(estimateBlocked) throw new ApiError('Public estimates need custom user: personalstats access or a Public/Limited key. Reconnect in Settings.','permission');
      const profile=getCached(target);
      if(!profile) return;
      const token=generation;
      const facts=await loadResource({url:'https://api.torn.com/v2/user/'+profile.id+'/personalstats?stat=criminaloffenses,networth',cacheKey:'estimate:'+profile.id,store:estimateCache,storeKey:profile.id,ttl:300000,normalize:data=>Core.normalizeRankFacts(data,profile.id,now()),estimateScope:true});
      const signature=[profile.rank,profile.level,facts.fetchedAt].join(':');
      if(rankResults.get(profile.id)?.signature===signature)return rankResults.get(profile.id).intel;
      const result=await remoteEstimate(profile,facts);
      if(token!==generation)throw new ApiError('Connection changed; discarded the old response.','cancelled');
      const intel=result?Core.normalizeCombat(result,profile.id,now()):null;
      if(result&&intel?.kind!=='rank')throw new ApiError('Invalid server estimate.','response');
      rankResults.set(profile.id,{signature,intel});return intel;
    }
    function getIntel(profile) {
      const combat=getCombat(profile.id);
      if(combat?.kind==='self') return combat;
      const estimate=estimateConsent?rankResults.get(profile.id)?.intel:null;
      if(!estimate) return combat;
      return {...estimate,ff:combat?.ff,ffAt:combat?.at,fights:combat?.fights};
    }
    function getRecentFights(id) {
      if (!combatConsent || privateBlocked) return null;
      const fights=Core.outgoingFights(id,cache.get('self')?.id,privateCache.get('attacks'));
      return fights?.slice(0,3)??null;
    }
    function getCombat(id) { return combatConsent ? Core.combatFor(id,cache.get('self')?.id,privateCache.get('stats'),privateCache.get('attacks')) : null; }
    async function loadResource({url,cacheKey,store,storeKey=cacheKey,ttl,normalize,privateScope=false,estimateScope=false}) {
      if (!key) throw new ApiError('Connect a Public API key to read player profiles.', 'disconnected');
      if (blocked) throw new ApiError('API access is paused. Review your key in Settings and reconnect.', 'key');
      const cached = store.get(storeKey);
      if (cached && now() - cached.fetchedAt < ttl) return cached;
      if (flight) {
        if (flight.cacheKey === cacheKey) return flight.promise;
        throw new ApiError('A profile request is already running. Try again shortly.', 'busy', now() + MIN_REQUEST_MS);
      }
      if (now() < retryAt) throw new ApiError('Requests are paused. Wait for the retry time shown below.', 'rate', retryAt);
      if (now() - lastRequest < MIN_REQUEST_MS) throw new ApiError('Please wait before requesting another profile.', 'rate', lastRequest + MIN_REQUEST_MS);
      const token = generation;
      lastRequest = now();
      const operation = request({ url, headers: { Authorization: `ApiKey ${key}`, Accept: 'application/json' } });
      const pending = { cacheKey, abort: operation.abort, promise: null };
      pending.promise = (async () => {
        try {
          const response = await operation.promise;
          if (generation !== token) throw new ApiError('Connection changed; discarded the old response.', 'cancelled');
          const data = response.data;
          const code = data?.error?.code;
          if ((privateScope||estimateScope) && (code === 16 || (response.status === 403 && code !== 2))) {
            if(privateScope) privateBlocked = true; else estimateBlocked=true;
            throw new ApiError(privateScope?'Combat data needs a Limited key or custom access to profile, battlestats and attacks. Reconnect in Settings.':'Public estimates need user: personalstats access. Reconnect in Settings.', 'permission');
          }
          if ([1, 2, 10, 13, 16, 18].includes(code) || [401, 403].includes(response.status)) {
            blocked = true;
            throw new ApiError('Torn rejected this key or its permissions. Check Settings before reconnecting.', 'key');
          }
          if ([5, 8, 9].includes(code) || response.status === 429 || response.status === 503) {
            retryAt = now() + 60000;
            throw new ApiError('Torn is limiting requests or temporarily unavailable. Paused for one minute.', 'rate', retryAt);
          }
          if (code !== undefined || response.status < 200 || response.status >= 300) {
            retryAt = now() + 30000;
            throw new ApiError('This profile could not be read. Torn may have restricted it or returned an error.', 'response', retryAt);
          }
          const profile = normalize(data);
          store.delete(storeKey);
          store.set(storeKey, profile);
          while (store.size > 50) store.delete(store.keys().next().value);
          return profile;
        } catch (error) {
          if (generation !== token) throw new ApiError('Connection changed; discarded the old response.', 'cancelled');
          if (error instanceof ApiError) throw error;
          retryAt = now() + 15000;
          throw new ApiError('Could not read a valid response. Check your connection and retry.', 'network', retryAt);
        } finally { if (flight === pending) flight = null; }
      })();
      flight = pending;
      return pending.promise;
    }
    return { configure, load, getCached, loadCombat, loadStats, dueStats, nextRequestAt:()=>Math.max(retryAt,lastRequest+MIN_REQUEST_MS), invalidateAttacks, getRecentFights, getCombat, loadEstimate, getIntel, getOwnerId:()=>cache.get('self')?.id||null, getOwnStats:()=>combatConsent?privateCache.get('stats')||null:null };
  }
  const api = { createClient, profileUrl, ApiError, CACHE_MS, ATTACK_CACHE_MS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ProfileIntelApi = api;
})(typeof globalThis === 'object' ? globalThis : this);

(function(root){
 'use strict';
 const C=typeof module==='object'&&module.exports?require('./core.js'):root.ProfileIntelCore;
 // Five seconds beyond the server's 60-second floor accommodates request latency.
 const SYNC_MS=65000,RETRY_MS=300000;
 function cleanUrl(value){return typeof value==='string'&&/^https:\/\/[a-z0-9-]+\.supabase\.co\/functions\/v1\/[a-z0-9_-]+$/i.test(value)?value:'';}
 function createClient({request,now=Date.now,readSyncAt=()=>0,writeSyncAt=()=>{}}){
  let config={},generation=0,revision=0,readRetry=0,syncRetry=0,syncBlocked=false,readFlight=null,syncFlight=null,lastSync=null;
  const cache=new Map(),learned=new Map(),seen=new Map(),seenFlights=new Map();let learnedRetry=0,learnedFlight=false;
  let factionRecord=null,factionFlight=null,factionRetry=0,factionEpoch=0;
  function clearFaction(){factionEpoch++;factionFlight?.abort?.();factionFlight=null;factionRecord=null;factionRetry=0;}
  function sharedAt(){const at=readSyncAt();return Number.isFinite(at)&&at>0&&at<=now()+5000?Math.min(at,now()):0;}
  const nextSyncAt=()=>Math.max(syncRetry,sharedAt()+SYNC_MS);
  function configure(next){clearFaction();generation++;readFlight?.operation.abort?.();syncFlight?.operation.abort?.();readFlight=syncFlight=null;cache.clear();learned.clear();for(const operation of seenFlights.values())operation.abort?.();seenFlights.clear();seen.clear();learnedRetry=0;learnedFlight=false;readRetry=0;syncRetry=0;syncBlocked=false;revision=0;lastSync=null;config={url:cleanUrl(next?.url),read:next?.read===true,sync:next?.sync===true,key:next?.key||'',token:next?.token||'',termsVersion:[2,3].includes(next?.termsVersion)?next.termsVersion:0,factionView:next?.factionView===true};}
  async function run(sync,id){
   if(!config.url||!config.read||sync&&(!config.sync||syncBlocked))return null;
   if(!sync&&!C.playerId(id))throw new Error('Invalid intel target');
   const cached=cache.get(id);if(!sync&&cached&&now()-cached.fetchedAt<300000)return cached.intel;
   if(sync?syncFlight||now()<nextSyncAt():now()<readRetry)return null;
   if(!sync&&readFlight){if(readFlight.id===id)return null;readFlight.operation.abort?.();readFlight=null;}
   if(sync&&(!/^[A-Za-z0-9]{16}$/.test(config.key)||config.token.length<32)){syncBlocked=true;throw new Error('Save your Torn key under the updated terms in Settings to reconnect.');}
   const token=generation,startedRevision=revision;
   let job;
   try{
    if(sync){
     syncRetry=now()+SYNC_MS;
     // Timestamp only: no key, credential or fight data is written to this pacing record.
     const stored=writeSyncAt(now());if(stored&&typeof stored.then==='function')await stored;
     if(token!==generation)return null;
    }
    const operation=request({method:sync?'POST':'GET',url:config.url+(sync?'':'?player_id='+id),headers:sync?{'Content-Type':'application/json','x-ghost-torn-key':config.key,'x-ghost-contributor-token':config.token}:{Accept:'application/json',...(config.termsVersion>=3?{'x-ghost-combat-version':'1'}:{}),...(config.sync&&config.token.length>=32?{'x-ghost-contributor-token':config.token}:{})},body:sync?JSON.stringify({action:'sync'}):undefined});
    job={id,operation};if(sync)syncFlight=job;else readFlight=job;
    const response=await operation.promise;
    if(token!==generation||!sync&&readFlight!==job)return null;
    if(response.status<200||response.status>=300){if(sync){syncBlocked=[401,403].includes(response.status);syncRetry=now()+RETRY_MS;}else readRetry=now()+60000;throw new Error(sync?'Contributor sync failed. Review permissions and credential in Settings.':'Intel lookup failed. Retrying is paused.');}
    if(response.data?.schema!==3)throw new Error('Server update required for this GHOST version.');
    if(sync){
     if(response.data.saved!==true||!Number.isSafeInteger(response.data.new_observations)||response.data.new_observations<0)throw new Error('Invalid sync acknowledgement; no successful collection is confirmed.');
     lastSync={at:now(),newObservations:response.data.new_observations,baselineOnly:response.data.baseline_only===true};
     revision++;for(const entry of cache.values())entry.fetchedAt=-Infinity;
     return response.data;
    }
    if(response.data.player_id!==id)throw new Error('Intel response belongs to another player.');
    let intel=null;
    if(response.data.found===true){const raw=response.data.intel;if(!['fight',...(config.termsVersion>=3?['ml']:[])].includes(raw?.kind)||raw.playerId!==id)throw new Error('Unverified intel source.');intel=C.normalizeCombat(raw,id,now());if(!intel||!intel.estimated||!intel.total)throw new Error('Invalid intel response.');}
    else if(response.data.found!==false)throw new Error('Invalid intel response.');
    cache.set(id,{intel,fetchedAt:startedRevision===revision?now():-Infinity});while(cache.size>50)cache.delete(cache.keys().next().value);
    return intel;
   }catch(e){if(token!==generation||!sync&&job&&readFlight!==job)return null;if(sync)syncRetry=now()+RETRY_MS;else readRetry=now()+60000;throw e;}
   finally{if(sync&&syncFlight===job)syncFlight=null;if(!sync&&readFlight===job)readFlight=null;}
  }
  async function estimate(profile,facts){
   if(!config.read||!config.url)throw new Error('Save a compatible Torn key in Settings to use server estimates.');
   const token=generation;
   const response=await request({method:'POST',url:config.url,headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'estimate_rank',player_id:profile.id,profile:{rank:profile.rank,level:profile.level,at:Math.floor(profile.fetchedAt/1000)},facts:{crimes:facts.crimes,wealth:facts.wealth,at:facts.at}})}).promise;
   if(token!==generation)return null;
   if(response.status!==200||response.data?.schema!==3||response.data.player_id!==profile.id||typeof response.data.found!=='boolean')throw new Error('Server estimate unavailable.');
   const intel=response.data.found?C.normalizeCombat(response.data.intel,profile.id,now()):null;
   if(response.data.found&&intel?.kind!=='rank')throw new Error('Invalid server estimate.');
   return intel;
  }
  async function validation(operation,id){
   if(!config.read||!config.sync||config.token.length<32)throw new Error('Save your Torn key under the updated terms in Settings first.');
   const started=generation,payload={action:'validation',operation,...(operation==='enable'?{consent_version:1}:operation==='capture'?{player_id:id}:{})};
   const response=await request({method:'POST',url:config.url,headers:{'Content-Type':'application/json','x-ghost-contributor-token':config.token},body:JSON.stringify(payload)}).promise;
   if(started!==generation)throw new Error('Connection changed; validation reply discarded.');
   if(response.status!==200||response.data?.schema!==3||typeof response.data.message!=='string')throw new Error('Owner validation unavailable. Reconnect in Settings or retry later.');
   if(operation==='enable')for(const entry of cache.values())entry.fetchedAt=-Infinity;
   return response.data.message;
  }
  async function enroll(url,key,existingToken=''){
   const destination=cleanUrl(url);if(!destination||!/^[A-Za-z0-9]{16}$/.test(key))throw new Error('Enter your compatible 16-character Torn API key.');
   const r=await request({method:'POST',url:destination,headers:{'Content-Type':'application/json','x-ghost-torn-key':key,...(typeof existingToken==='string'&&existingToken.length>=32?{'x-ghost-contributor-token':existingToken}:{})},body:JSON.stringify({action:'connect',terms_version:3})}).promise;
   if(r.status!==200||r.data?.schema!==3||r.data.connected!==true||!C.playerId(r.data.owner_id)||!/^[a-f0-9]{64}$/.test(r.data.credential||'')||r.data.terms_version!==3)throw new Error(r.status===429?'Please wait a moment before saving the key again.':'GHOST could not verify this key. Use Limited access or custom profile, battlestats, attacks, hof and personalstats permissions.');
   return{ownerId:r.data.owner_id,token:r.data.credential,termsVersion:3};
  }
  const dueLearn=id=>config.termsVersion>=2&&config.read&&config.sync&&!learnedFlight&&now()>=learnedRetry&&C.playerId(id)&&(!learned.has(id)||now()-learned.get(id).at>=300000);
  async function learn(profile){
   if(!dueLearn(profile.id)||!Number.isSafeInteger(profile.age)||!Number.isSafeInteger(profile.level))return null;
   const started=generation;learnedFlight=true;
   try{
    const r=await request({method:'POST',url:config.url,headers:{'Content-Type':'application/json','x-ghost-contributor-token':config.token,'x-ghost-torn-key':config.key},body:JSON.stringify({action:'lookup_ml',player_id:profile.id,profile:{age:profile.age,level:profile.level,at:Math.floor(profile.fetchedAt/1000)}})}).promise;
    if(started!==generation)return null;
    if(r.status!==200||r.data?.schema!==3||r.data.player_id!==profile.id||typeof r.data.found!=='boolean')throw Error('GHOST prediction unavailable.');
    const intel=r.data.found?C.normalizeCombat(r.data.intel,profile.id,now()):null;if(r.data.found&&intel?.kind!=='ml')throw Error('Invalid GHOST prediction.');
    learned.set(profile.id,{intel,at:now()});while(learned.size>50)learned.delete(learned.keys().next().value);return intel;
   }catch{if(started===generation)learnedRetry=now()+60000;return null;}finally{if(started===generation)learnedFlight=false;}
  }
  async function markSeen(id,fields=['total']){
   if(!Array.isArray(fields)||!fields.length||fields.length>3||fields.some(k=>!['total','ff','shares'].includes(k)))return false;
   const shown=[...new Set(fields)].sort(),cacheKey=id+':'+shown.join(',');
   if(config.termsVersion<3||!config.read||!config.sync||typeof id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)||seenFlights.has(cacheKey)||seenFlights.size>=4||seen.get(cacheKey)>now())return false;
   const started=generation,operation=request({method:'POST',url:config.url,headers:{'Content-Type':'application/json','x-ghost-contributor-token':config.token},body:JSON.stringify({action:'prediction_seen',capture_id:id,fields:shown})});seenFlights.set(cacheKey,operation);
   try{const r=await operation.promise;if(started!==generation)return false;const accepted=r.status===200&&r.data?.schema===3&&r.data.accepted===true;seen.set(cacheKey,accepted?Infinity:now()+60000);while(seen.size>100)seen.delete(seen.keys().next().value);return accepted;}catch{if(started===generation)seen.set(cacheKey,now()+60000);return false;}finally{if(started===generation)seenFlights.delete(cacheKey);}
  }
  async function privateAction(action){
   const started=generation,r=await request({method:'POST',url:config.url,headers:{'Content-Type':'application/json','x-ghost-contributor-token':config.token},body:JSON.stringify({action})}).promise;
   if(started!==generation)throw Error('Connection changed.');if(r.status!==200||r.data?.schema!==3)throw Error('GHOST server could not complete this operation.');return r.data;
  }
  async function setFactionSharing(url,key,token,enabled){
   const destination=cleanUrl(url);if(!destination||typeof enabled!=='boolean'||typeof token!=='string'||token.length<32)throw Error('A verified connection is required');
   const r=await request({method:'POST',url:destination,headers:{'Content-Type':'application/json','x-ghost-contributor-token':token,...(enabled?{'x-ghost-torn-key':key}:{})},body:JSON.stringify({action:'faction_sharing',enabled,...(enabled?{terms_version:1}:{})})}).promise;
   if(r.status!==200||r.data?.schema!==3||r.data.enabled!==enabled)throw Error(r.data?.error||'Faction sharing could not be saved');
  }
  const getFaction=id=>config.factionView&&factionRecord?.playerId===id?C.normalizeCombat(factionRecord,id,now()):null;
  const dueFaction=id=>config.factionView&&config.read&&config.sync&&config.termsVersion>=2&&C.playerId(id)&&!factionFlight&&now()>=factionRetry;
  async function loadFaction(id){
   if(!dueFaction(id))return null;const started=generation,epoch=factionEpoch;factionRecord=null;factionRetry=now()+30000;
   const op=request({method:'POST',url:config.url,headers:{'Content-Type':'application/json','x-ghost-contributor-token':config.token,'x-ghost-torn-key':config.key},body:JSON.stringify({action:'lookup_faction',player_id:id})});factionFlight=op;
   try{const r=await op.promise;if(started!==generation||epoch!==factionEpoch)return null;
    if(r.status!==200||r.data?.schema!==3||r.data.player_id!==id||typeof r.data.found!=='boolean')throw Error('Shared totals unavailable');
    const intel=r.data.found?C.normalizeCombat(r.data.intel,id,now()):null;if(r.data.found&&intel?.kind!=='faction')throw Error('Invalid shared total');factionRecord=intel;return intel;
   }catch{if(started===generation&&epoch===factionEpoch)factionRetry=now()+60000;return null;}finally{if(factionFlight===op)factionFlight=null;}
  }
  return{setFactionSharing,getFaction,dueFaction,loadFaction,clearFaction,markSeen,configure,estimate,validation,enroll,learn,dueLearn,privateAction,getLearned:id=>config.read?learned.get(id)?.intel||null:null,get:id=>config.read?cache.get(id)?.intel||null:null,read:id=>run(false,id),sync:()=>run(true),getSyncState:()=>lastSync?{...lastSync}:null,nextSyncAt,dueSync:()=>config.read&&config.sync&&!syncBlocked&&!syncFlight&&now()>=nextSyncAt(),dueRead:id=>config.read&&C.playerId(id)&&now()>=readRetry&&(!readFlight||readFlight.id!==id)&&(!cache.get(id)||now()-cache.get(id).fetchedAt>=300000)};
 }
 const api={SYNC_MS,cleanUrl,createClient};if(typeof module==='object'&&module.exports)module.exports=api;else root.ProfileIntelBackend=api;
})(typeof globalThis==='object'?globalThis:this);

(function(root){
 'use strict';
 const C=typeof module==='object'&&module.exports?require('./core.js'):root.ProfileIntelCore;
 const SPEC_VERSION='1.24.0',CACHE_MS=3600000,MIN_REQUEST_MS=1000;
 class ScouterError extends Error{constructor(message,kind='response'){super(message);this.kind=kind;}}
 function normalize(payload,id,now=Date.now()){
  if(!Array.isArray(payload)||payload.length>205)throw new ScouterError('FF Scouter returned an unsupported response.');
  const rows=payload.filter(r=>r?.player_id===id);if(rows.length!==1)throw new ScouterError('FF Scouter response did not match the requested player.');
  const r=rows[0];
  if(r.bs_estimate===null&&r.fair_fight===null)return null;
  const total=r.bs_estimate===null?null:C.integer(r.bs_estimate),ff=r.fair_fight===null?null:r.fair_fight;
  if(total===0||r.bs_estimate!==null&&total===null||ff!==null&&(typeof ff!=='number'||!Number.isFinite(ff)||ff<=0||ff>Number.MAX_SAFE_INTEGER)||!C.integer(r.last_updated)||r.last_updated*1000>now+5000||!['bss','premium','spies'].includes(r.source))throw new ScouterError('FF Scouter returned invalid estimate values.');
  const keys=['strength','defense','speed','dexterity'],d=r.distribution;
  let shares=null,partialShares=null,sharesAt=null,build=null;
  if(d&&C.integer(d.last_updated)&&d.last_updated*1000<=now+5000){const p=keys.map(k=>d.stats_percentage?.[k]);if(p.every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100)&&Math.abs(p.reduce((a,b)=>a+b,0)-100)<.001){shares=Object.fromEntries(keys.map((k,i)=>[k,p[i]/100]));sharesAt=d.last_updated;const top=keys.reduce((a,b)=>shares[a]>=shares[b]?a:b);build=shares[top]>=.4?top[0].toUpperCase()+top.slice(1)+' focused':'Mixed';}else{const known=keys.filter(k=>Object.hasOwn(d.stats_percentage||{},k));if(known.length>0&&known.length<4&&known.every(k=>typeof d.stats_percentage[k]==='number'&&Number.isFinite(d.stats_percentage[k])&&d.stats_percentage[k]>=0&&d.stats_percentage[k]<=100)&&known.reduce((n,k)=>n+d.stats_percentage[k],0)<=100){partialShares=Object.fromEntries(known.map(k=>[k,d.stats_percentage[k]/100]));sharesAt=d.last_updated;}}}
  return{kind:'estimate',provider:'ffscouter',playerId:id,total,ff,at:r.last_updated,source:'FF Scouter - '+({bss:'BSS estimate',premium:'premium estimate',spies:'spy-sourced estimate'})[r.source],shares,partialShares,sharesAt,build,
   explanation:'FF Scouter '+({bss:'BSS',premium:'premium',spies:'spy-sourced'})[r.source]+' result for your registered key. FF is their viewer-specific estimate and can exceed the in-game reward cap. Estimates may be old or inaccurate; source age is shown. Data stays in this tab and is never contributed to the GHOST pool.'};
 }
 function choose(local,shared,external,stats){
  if(local?.kind==='self'||shared)return C.combineIntel(local,shared,stats);
  if(external)return{...external,recordedFF:local?.ff??null,recordedFFAt:local?.ff!=null?(local.ffAt||local.at):null};
  return local;
 }
 function createClient({request,now=Date.now}){
  let enabled=false,key='',generation=0,flight=null,retryAt=0,lastRequest=-Infinity,blocked=false;
  const cache=new Map();
  function configure(next={}){const on=next.enabled===true,k=on?next.key||'':'';if(on===enabled&&k===key)return;generation++;flight?.abort?.();flight=null;cache.clear();retryAt=0;lastRequest=-Infinity;blocked=false;enabled=on;key=k;}
  const fresh=id=>cache.has(id)&&now()-cache.get(id).fetchedAt<CACHE_MS;
  async function load(ids){
   if(!enabled)return null;if(blocked)return null;
   const all=Array.isArray(ids)?ids:[ids];if(!all.length||all.length>205||all.some(id=>!C.playerId(id)||typeof id!=='number'))throw new ScouterError('Invalid FF Scouter player IDs.');
   if(!/^[A-Za-z0-9]{16}$/.test(key))throw new ScouterError('Enter your registered FF Scouter key in Settings.','key');
   const targets=[...new Set(all)].filter(id=>!fresh(id));if(!targets.length)return null;if(flight||now()<retryAt||now()-lastRequest<MIN_REQUEST_MS)return null;
   const token=generation;lastRequest=now();
   // The provider contract accepts its registered key in the query. Never log this URL.
   let operation;
   try{
    operation=request({method:'GET',url:'https://ffscouter.com/api/v1/get-stats?key='+encodeURIComponent(key)+'&targets='+targets.join(','),headers:{Accept:'application/json'}});flight=operation;
    const r=await operation.promise;if(token!==generation)return null;
    if(r.status===401||r.status===403||r.status===400&&[1,2,6].includes(r.data?.code)){blocked=true;throw new ScouterError('FF Scouter rejected this key. Register or replace your own key in Settings.','key');}
    if(r.status===429||r.data?.code===21){const delay=Number(r.data?.retry_after_seconds);retryAt=now()+Math.max(60000,Math.min(3600000,Number.isFinite(delay)?delay*1000:60000));throw new ScouterError('FF Scouter is limiting requests. Lookups are paused.','rate');}
    if(r.status<200||r.status>=300)throw new ScouterError('FF Scouter lookup failed. Retrying is paused.');
    // Validate the entire batch before caching any item; unsolicited player data is rejected.
    if(!Array.isArray(r.data)||r.data.length!==targets.length||r.data.some(v=>!targets.includes(v?.player_id)))throw new ScouterError('FF Scouter response did not match the requested players.');
    const normalized=targets.map(id=>[id,normalize(r.data,id,now())]);
    for(const [id,intel] of normalized){cache.delete(id);cache.set(id,{intel,fetchedAt:now()});}while(cache.size>500)cache.delete(cache.keys().next().value);
    return normalized.map(([,v])=>v);
   }catch(e){if(token!==generation)return null;retryAt=Math.max(retryAt,now()+60000);if(e instanceof ScouterError)throw e;throw new ScouterError('Could not connect to FF Scouter. Check its connection permission and try later.','network');}
   finally{if(flight===operation)flight=null;}
  }
  return{configure,load,retry:()=>{blocked=false;retryAt=0;},get:id=>enabled?cache.get(id)?.intel||null:null,due:id=>enabled&&!blocked&&C.playerId(id)&&!flight&&now()>=retryAt&&now()-lastRequest>=MIN_REQUEST_MS&&!fresh(id)};
 }
 const api={SPEC_VERSION,CACHE_MS,normalize,choose,createClient,ScouterError};if(typeof module==='object'&&module.exports)module.exports=api;else root.ProfileIntelScouter=api;
})(typeof globalThis==='object'?globalThis:this);

(function(root){
 'use strict';
 const C=typeof module==='object'&&module.exports?require('./core.js'):root.ProfileIntelCore;
 const KEYS=['strength','defense','speed','dexterity'];
 // Paid provider-spy display is staged, not launched. No saved setting can enable it.
 const DISPLAY_ENABLED=false;
 function report(playerId,rows,now=Date.now()){
  if(typeof playerId!=='number'||!C.playerId(playerId)||!Array.isArray(rows)||rows.length>100)return null;
  const valid=[];
  for(const row of rows){
   const at=C.integer(row?.last_updated);
   if(!at||at*1000>now+5000||typeof row?.source!=='string')continue;
   const source=row.source.trim().replace(/[\u0000-\u001f\u007f]/g,'').slice(0,80);
   if(!source)continue;
   const stats=Object.fromEntries(KEYS.map(k=>[k,C.integer(row[k])]));
   if(!KEYS.some(k=>stats[k]!==null))continue;
   const total=C.integer(row.total),complete=KEYS.every(k=>stats[k]!==null);
   const sum=complete?KEYS.reduce((n,k)=>n+stats[k],0):null;
   valid.push({kind:'spy',provider:'ffscouter',playerId,stats,total,at,source,complete,totalMatches:complete&&Number.isSafeInteger(sum)&&total!==null?sum===total:null});
  }
  valid.sort((a,b)=>b.at-a.at);
  if(!valid.length)return null;
  const latest=valid.filter(r=>r.at===valid[0].at);
  // Equal-age conflicting reports stay ambiguous. Never merge separate reports.
  if(latest.some(r=>JSON.stringify(r.stats)!==JSON.stringify(latest[0].stats)||r.total!==latest[0].total))return null;
  latest.sort((a,b)=>a.source.localeCompare(b.source));return latest[0];
 }
 // Contract for future trusted entitlement adapters. Raw provider availability flags,
 // user preferences and get-stats data are not subscription verification.
 function access({ownerId,ghost,provider}={},now=Date.now()){
  if(typeof ownerId!=='number'||!C.playerId(ownerId))return {allowed:false,reason:'identity'};
  const valid=proof=>proof?.verified===true&&proof.active===true&&proof.ownerId===ownerId&&Number.isSafeInteger(proof.checkedAt)&&proof.checkedAt<=now&&now-proof.checkedAt<300000&&Number.isSafeInteger(proof.expiresAt)&&proof.expiresAt>now;
  if(!valid(ghost))return {allowed:false,reason:'ghost_premium'};
  if(!valid(provider))return {allowed:false,reason:'provider_access'};
  return {allowed:true,reason:null};
 }
 function view(proofs,rows,playerId,now=Date.now()){
  if(!DISPLAY_ENABLED)return {allowed:false,reason:'not_enabled',report:null};
  const decision=access(proofs,now);return {...decision,report:decision.allowed?report(playerId,rows,now):null};
 }
 const api={DISPLAY_ENABLED,report,access,view};if(typeof module==='object'&&module.exports)module.exports=api;else root.ProfileIntelSpy=api;
})(typeof globalThis==='object'?globalThis:this);

(function(root) {
  'use strict';
  function createActivity({ win, doc, now = Date.now, onChange = () => {} }) {
    const isPda = () => !!win.flutter_inappwebview || typeof win.PDA_httpGet === 'function';
    let state = null, touched = -Infinity, disposed = false;
    function accept(value) {
      if (!value || typeof value.isActiveTab !== 'boolean' || typeof value.isWebViewVisible !== 'boolean') return;
      state = { active: value.isActiveTab, visible: value.isWebViewVisible, onScreen: value.isOnScreen !== false };
      if (!disposed) onChange();
    }
    const change = event => accept(event.detail);
    const touch = event => { if (event.isTrusted) { touched = now(); onChange(); } };
    function query() { try { const result = win.flutter_inappwebview?.callHandler('PDA_getTabState'); if (result?.then) result.then(accept).catch(() => {}); } catch {} }
    accept(win.__tornpda?.tab?.state);
    win.addEventListener('tornpda:tabState', change);
    win.addEventListener('flutterInAppWebViewPlatformReady', query);
    doc.addEventListener('pointerdown', touch, true);
    doc.addEventListener('keydown', touch, true);
    if (isPda()) query();
    return { visible() {
      return !disposed&&isPda()&&doc.visibilityState==='visible'&&(!state||state.active&&state.visible&&state.onScreen);
    }, active() {
      if (disposed || doc.visibilityState !== 'visible') return false;
      if (!isPda()) return doc.hasFocus();
      if (state) return state.active && state.visible && state.onScreen;
      return doc.hasFocus() || now() - touched < 60000;
    }, dispose() { disposed = true; win.removeEventListener('tornpda:tabState',change);win.removeEventListener('flutterInAppWebViewPlatformReady',query);doc.removeEventListener('pointerdown',touch,true);doc.removeEventListener('keydown',touch,true); } };
  }
  const api = { createActivity };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ProfileIntelPlatform = api;
})(typeof globalThis === 'object' ? globalThis : this);

(function(root){
 'use strict';
 // Fixed presentation legend for already-supplied FF. No stats or win probability is inferred.
 function display(combat){
  if(!combat||combat.kind==='self'||combat.kind==='observed')return{tone:'unknown',label:'Difficulty unavailable'};
  const n=combat.ffRange?.maximum??(combat.ffAt?null:combat.ff);
  if(typeof n!=='number'||!Number.isFinite(n)||n<=0)return{tone:'unknown',label:'Difficulty unavailable'};
  const tone=n<=1.3?'very-easy':n<=2?'favorable':n<=3?'caution':n<=5?'hard':'very-hard';
  const label={'very-easy':'Very easy',favorable:'Favorable',caution:'Caution',hard:'Hard','very-hard':'Very hard'}[tone];
  return{tone,label,description:'Estimated difficulty: '+label+'. Uses the supplied FF; gear, build, effects and old estimates can change the outcome. No win guarantee.'};
 }
 const api={display};if(typeof module==='object'&&module.exports)module.exports=api;else root.ProfileIntelDifficulty=api;
})(typeof globalThis==='object'?globalThis:this);

(function(root){
 'use strict';
 let loading=false;
 function installFont(data){
  if(loading||typeof FontFace!=='function'||!document.fonts||typeof data!=='string'||!/^[A-Za-z0-9+/=\s]+$/.test(data))return;
  if(Array.from(document.fonts).some(f=>f.family.replace(/['"]/g,'')==='GHOST Oxanium'))return;
  loading=true;
  try{
   const face=new FontFace('GHOST Oxanium','url(data:font/ttf;base64,'+data.replace(/\s/g,'')+')',{weight:'200 800',style:'normal',display:'swap'});
   void face.load().then(font=>document.fonts.add(font)).catch(()=>{});
  }catch{}
 }
 root.ProfileIntelTheme={installFont};
})(typeof globalThis==='object'?globalThis:this);

(function(root){
 'use strict';
 function openSettings(options){
  const {shadow,configured=false,developer=false,ffEnabled=false,ffStrengthEnabled=false,ffConfigured=false,showStatus=true,showDifficulty=true,factionView=false,getFactionState=null,termsVersion=0,getSavedKey=()=>'',onSave,onDisconnect}=options;
  const existing=shadow.querySelector('dialog');if(existing){existing.focus();return;}
  const previous=shadow.activeElement,d=document.createElement('dialog');d.className='settings';d.setAttribute('aria-labelledby','intel-settings-title');
  d.innerHTML=`<div class="settings-head"><div class="settings-identity"><svg class="ghost-mark" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V10a7 7 0 0 1 14 0v10l-3-2-4 3-4-3-3 2Z"/><circle cx="9.5" cy="10" r=".85"/><circle cx="14.5" cy="10" r=".85"/><path d="M14.5 13h-4a2 2 0 0 0 0 4h4v-2h-2"/></svg><div><span class="settings-kicker">GHOST</span><h2 id="intel-settings-title">Settings</h2></div></div><span class="settings-header-state" data-connected="${configured}">${configured?'Key saved':'Not connected'}</span><button type="button" data-close aria-label="Close settings">Close</button></div>
  <form novalidate><nav class="settings-tabs" role="tablist" aria-label="Settings sections">
  <button type="button" role="tab" data-tab="overview" aria-selected="true" id="settings-tab-overview" aria-controls="settings-panel-overview">Overview</button>
  <button type="button" role="tab" data-tab="features" aria-selected="false" tabindex="-1" id="settings-tab-features" aria-controls="settings-panel-features">Features</button>
  <button type="button" role="tab" data-tab="keys" aria-selected="false" tabindex="-1" id="settings-tab-keys" aria-controls="settings-panel-keys">Keys &amp; terms</button>
  <button type="button" role="tab" data-tab="display" aria-selected="false" tabindex="-1" id="settings-tab-display" aria-controls="settings-panel-display">Display</button>
  <button type="button" role="tab" data-tab="release" aria-selected="false" tabindex="-1" id="settings-tab-release" aria-controls="settings-panel-release">Release notes</button></nav>
  <div class="settings-panels">
  <section role="tabpanel" data-panel="overview" id="settings-panel-overview" aria-labelledby="settings-tab-overview">
  <div class="runtime-strip"><span class="runtime-light" aria-hidden="true"></span><strong>GHOST is running</strong><span>0.8.52</span></div>
  <div class="section-heading"><div><h3>Your connection</h3><p>Profile intelligence and your display preferences.</p></div></div>
  <div class="overview-row"><div><strong>Torn API</strong><small>${configured?'Your key is saved on this device.':'Save your key to start using GHOST.'}</small></div><span class="connection-state" data-connected="${configured}">${configured?'Key saved':'Not connected'}</span><button type="button" data-open="keys">Manage keys</button></div>
  <div class="overview-row"><div><strong>FF Scouter</strong><small>Optional third-party estimates.</small></div><span class="connection-state" data-connected="${ffEnabled}">${ffEnabled?'Enabled':'Off'}</span><button type="button" data-open="features">Configure</button></div>
  <p class="overview-note">${configured&&termsVersion<3?'Review and save under the updated terms to enable completed-report feedback. Your existing connection keeps its previously agreed data use until you save.':'Saving a compatible key accepts the displayed terms. GHOST then handles registration and permitted contribution automatically while you use supported active pages.'}</p>
  <p class="overview-note">Estimates retain their source and date. A saved key is configuration status, not a live service check.</p></section>
  <section role="tabpanel" data-panel="features" id="settings-panel-features" aria-labelledby="settings-tab-features" hidden>
  <div class="section-heading"><div><h3>Optional features</h3><p>Choose the extra features you want to use.</p></div></div>
  <label class="consent option-row"><input type="checkbox" id="ff-enabled"><span><strong>FF Scouter estimates</strong><small>Send your separate registered FF Scouter key and viewed player IDs directly to FF Scouter. Its terms are linked in Keys &amp; terms.</small></span></label>
  <label class="consent option-row"><input type="checkbox" id="ff-strength-enabled"><span><strong>FF Scouter faction strength</strong><small>With FF Scouter enabled, send your registered FF Scouter key and both factions\u2019 player IDs directly to FF Scouter when you view Faction.</small></span></label>
  <label class="consent option-row"><input type="checkbox" id="faction-view"><span><strong>View faction-shared totals</strong><small>Off by default. Show totals factionmates have agreed to share. GHOST uses your Torn key to verify both players' current faction membership. You can view without sharing your own total.</small></span></label>
  <label class="consent option-row"><input type="checkbox" id="faction-share"><span><strong>Share my total with my faction</strong><small>Off by default. Enabling this and saving authorizes disclosure of your exact total battle-stat snapshot to verified members of your current faction. Individual stats are not shared. Changing faction pauses sharing until you enable it again. Disabling stops future access; previously viewed information cannot be recalled.</small></span></label>
  <p class="field-hint" id="faction-sharing-state" role="status">Faction sharing is optional and separate from private ML contribution.</p>
  <p class="overview-note">GHOST predictions and permitted contribution are part of the core connection. Sharing and viewing are independently optional.</p></section>
  <section role="tabpanel" data-panel="keys" id="settings-panel-keys" aria-labelledby="settings-tab-keys" hidden>
  <div class="section-heading"><div><h3>API keys</h3><p>All supported keys in one place.</p></div></div>
  <div class="setting-field keys-key-row"><label for="intel-key">Torn API key <span class="connection-state">Limited / compatible custom</span></label><div class="field-control"><input id="intel-key" type="password" maxlength="16" spellcheck="false" autocomplete="off"><button type="button" data-show="torn">Show</button><button type="button" data-paste="torn" aria-label="Paste Torn key">Paste key</button></div><p class="field-hint">Required: User profile, battlestats, attacks, hof, personalstats and Torn attacklog. Copy a key from Torn, then use Paste key. Validated when you save. <a href="https://www.torn.com/preferences.php#tab=api" target="_blank" rel="noopener noreferrer">Create a key</a></p></div>
  <div class="setting-field keys-key-row"><label for="ff-key">FF Scouter key <span class="connection-state">Optional</span></label><div class="field-control"><input id="ff-key" type="password" maxlength="16" spellcheck="false" autocomplete="off"><button type="button" data-show="ff">Show</button><button type="button" data-paste="ff" aria-label="Paste FF Scouter key">Paste key</button></div><p class="field-hint">Use your own already registered FF Scouter key. Enable this optional feature under Features. Saved keys are masked. Clear this optional field to remove its key.</p></div>
  <div class="terms-heading"><h3>API terms of service</h3><strong>Saving a key means you accept these terms.</strong></div>
  <div class="terms-summary">Your Torn key stays in this device's script storage. GHOST receives it over HTTPS to verify your account and read permitted data while supported pages are active; the GHOST handler does not store or log the raw key. Saving authorizes automatic contribution of qualifying fight evidence, daily private stat/feature snapshots, selected completed-combat observations and displayed GHOST forecasts for learning and validation. Your exact private stat records are not returned to other users. When you open war prep, GHOST reads your war start, energy and drug cooldown from Torn and keeps them in the current tab. Game actions remain manual. The recent fights display uses your loaded outgoing attacks and keeps the displayed dates, results and Fair Fight in tab memory.</div>
  <div class="terms-table-scroll" tabindex="0" aria-label="Data use table; scroll horizontally on small screens"><table class="terms-table"><thead><tr><th>Data storage</th><th>Data sharing</th><th>Purpose of use</th><th>Key storage &amp; sharing</th><th>Key access level</th></tr></thead><tbody>
  <tr><td>Private exact stat/feature snapshots: 120 days. Public feature history: 120 days. Current stat baseline: 7 days. Derived fight estimates: 30 days. Private forecast captures: 7 days. Current four-stat combat bracket: 24 hours. Structured report observations and bracketed stat training cases: 30 days. Models: up to 30 days, with a 7-day serving expiry. Connection identity, consent and credential digests: persistent for access/revocation control. Request budgets: 1 day.</td><td>Exact private snapshots, baselines, model inputs and training records: service operators only. Derived opponent estimates: public. The optional FF Scouter key and requested IDs (including both factions\u2019 members if faction strength is enabled) go only to FF Scouter; its data is not added to GHOST training.</td><td>Competitive advantage: help select combat targets using estimates. Verify accounts; supply profile intelligence; collect owned exact labels and selected training/activity features; match pre-fight GHOST forecasts to later results; learn and validate combat/build estimates. Only selected structured report observations are retained; raw report text, names and attack codes are discarded.</td><td>Keys are saved on this device. Torn key is sent to Torn and the selected GHOST HTTPS function during active use, never stored raw by its handler. Internal authentication is issued automatically; only digests are stored on the server. FF Scouter's separate key goes directly to its documented API.</td><td>Compatible Limited/custom access: User profile, battlestats, attacks, hof, personalstats; Torn attacklog. Only selected public counters and your own exact base battle stats are used. Full access is not required.</td></tr>
  <tr><td>Optional faction sharing: latest total battle stats, approved faction ID, snapshot date and agreement/revocation metadata. Snapshot expires after 24 hours; expired totals are cleaned by the existing training job. Disabling deletes the shared total immediately; minimal preference/consent metadata remains until account disconnect.</td><td>Only when you enable sharing: verified active GHOST users in the approved faction. Individual Strength, Defense, Speed and Dexterity are not disclosed. Previously viewed data cannot be recalled.</td><td>Optional faction coordination. Viewing uses server-side checks of both players' current faction membership; sharing is separate from private ML contribution.</td><td>Existing key handling applies. No keys, raw reports or training records are shared with factionmates. Shared totals use only a short-lived in-tab display, not local persistent storage.</td><td>Existing User profile and owned battlestats permissions. Membership checks are subject to Torn's approximately 29-second API cache; the display expires within 30 seconds unless reauthorized.</td></tr><tr><td>War Supplies and Quick Items save your chosen items and minimums on this device. Stock counts stay in the open tab.</td><td>Equipment, inventory and ammo come directly from Torn when you open War Supplies. Quick Items uses the same Torn inventory selection for counts unavailable on the page.</td><td>Compare your personal stock with your minimums and show the Vicodin reminder.</td><td>Uses your saved Torn key with Torn only.</td><td>Optional User equipment, inventory and ammo permissions. Torn caches inventory by category.</td></tr><tr><td>Chain alert settings stay on this device.</td><td>When enabled, GHOST reads your faction\u2019s live chain directly from Torn while a Torn page is open.</td><td>Warn when your chain nears expiry.</td><td>The Torn key goes only to Torn for the timer request.</td><td>Public Torn Faction chain.</td></tr><tr><td>Shared Plan stores each faction\u2019s latest published war terms and watch schedule until replaced for a later war.</td><td>Only verified members of that faction can read its plan for the current ranked war. Terms, the publishing leader\u2019s name and time, and the selected watchers\u2019 names and shift times are shared with those members.</td><td>Show war agreements and chain-watch assignments. Only the leader and co-leader can publish.</td><td>The existing GHOST connection verifies your Torn identity and faction to load the chain-watch header and when you edit Plan.</td><td>Existing Torn profile and public faction details, members and wars.</td></tr><tr><td>Faction scouting requests and results stay in the open tab.</td><td>Your faction ID, public faction details, member IDs, completed ranked war reports and chain history come directly from Torn.</td><td>Show the latest war and compare the two factions.</td><td>Uses your saved Torn key with Torn only.</td><td>Public User faction and Faction details, members, ranked wars, ranked war report and chains.</td></tr><tr><td>Optional Revive Directory. Offers expire after one hour. Requests expire after five minutes or when hospital time ends and are due for deletion 24 hours after expiry through scheduled cleanup.</td><td>Patients in the same location see an opted-in reviver\u2019s Torn name, ID, location and price. Only the chosen patient and reviver see their request and its agreed price.</td><td>Find and coordinate in-game revives. GHOST does not perform revives or take payment.</td><td>Uses the existing verified GHOST connection only after you choose to use the directory. Travel details and reviving skill are checked with Torn and are not recorded.</td><td>User Profile and Travel. User Skills is checked only when a reviver goes available. User Profile of the selected patient is checked with the reviver\u2019s key on acceptance.</td></tr><tr><td>My Listings keeps your current and previous listing checks in the open tab.</td><td>Only you see your own prices, quantities and listing changes.</td><td>Check your Item Market and bazaar listings on the Travel page.</td><td>Uses your saved Torn key directly with Torn when you check or load listings.</td><td>User Item Market and Bazaar with Limited access.</td></tr><tr><td>FF Scouter key stays in this device's script storage. Results use an in-tab cache of up to one hour.</td><td>When FF Scouter is enabled, your registered key and viewed player IDs go directly to FF Scouter. Both factions\u2019 player IDs are sent only with the separate faction strength option.</td><td>Display optional third-party estimates with source dates and any supplied percentages.</td><td>FF Scouter controls its own server-side storage and use. GHOST does not register your FF Scouter key or send it to GHOST's server.</td><td>Your own registered FF Scouter key. See its Data Policy and privacy policy.</td></tr></tbody></table></div>
  <details class="settings-disclosure"><summary>Exact data, retention and stopping</summary><p>Daily training labels are your base Strength, Defense, Speed, Dexterity and total. Features: age, level, Xanax taken, refills, stat enhancers, energy drinks, criminal offenses, net worth, attacks won, defenses won/lost and time played. Missing values stay unknown. At most one long-lived daily training snapshot is retained per UTC day; active sync also updates a short-lived own-stat bracket. Completed reports contribute structured times, participant IDs, hits, misses, damage, actions and item IDs, never raw names or text. Displayed GHOST forecast references and shown fields are acknowledged automatically. Matching needs genuine pre-fight timing and consistent known stats; partial or ambiguous reports do not become exact labels. Public history supports 30/90-day changes. Other providers' estimates are never exact training labels.</p><p>Expired snapshots and public features are excluded and cleaned during scheduled training; model history and new combat records are cleaned there too. Existing baseline/fight cleanup runs on successful sync; validation cleanup runs on owner validation operations. Disabled or inactive clients do not guarantee immediate cleanup at the exact retention boundary. Revoking/deleting your Torn key stops future access. Disconnecting a current GHOST connection requests server deletion of your private training rows, baseline and new combat records involving you, revokes its credentials, removes affected models, and clears keys on this device. Public derived opponent evidence and public feature history follow their disclosed retention.</p><p>Training and validation are automatic, but model activation waits for enough legitimate contributors and successful checks. Predictions can be wrong. Ranges are not guaranteed win probabilities; no comparative accuracy claim is made.</p></details>
  <div class="policy-links"><a href="https://www.torn.com/api.html" target="_blank" rel="noopener noreferrer">Torn API terms</a><a href="https://ffscouter.com/#get-started" target="_blank" rel="noopener noreferrer">FF Scouter signup &amp; Data Policy</a><a href="https://ffscouter.com/privacy" target="_blank" rel="noopener noreferrer">FF Scouter privacy</a></div>
  <button type="button" class="danger disconnect-button" data-disconnect>Disconnect &amp; clear keys</button>
  ${developer?'<details class="settings-disclosure"><summary>Owner: advanced connection</summary><label for="backend-url">GHOST backend URL</label><input id="backend-url" type="url" spellcheck="false" autocomplete="off"><p class="field-hint">Changing the destination sends your key to that server when you save. Custom hosts require matching script-manager permissions.</p></details>':''}
  </section>
  <section role="tabpanel" data-panel="display" id="settings-panel-display" aria-labelledby="settings-tab-display" hidden>
  <div class="section-heading"><div><h3>Card display</h3><p>Keep the information you find useful.</p></div></div>
  <label class="consent option-row"><input id="status-opt-in" type="checkbox"><span><strong>Show player status</strong><small>Show the API status and activity snapshot.</small></span></label>
  <label class="consent option-row"><input id="difficulty-colors" type="checkbox"><span><strong>Difficulty colors</strong><small>Blue: very easy. Green: favorable. Yellow: caution. Orange: hard. Red: very hard. Grey: unknown. Uses supplied FF as a display cue, not a guaranteed outcome.</small></span></label></section>
  <section role="tabpanel" data-panel="release" id="settings-panel-release" aria-labelledby="settings-tab-release" hidden>
  <div class="section-heading"><div><h3>GHOST 0.8.52</h3><p>Faction shows the latest war, top hitters, the best completed chain, and optional faction strength from FF Scouter. War Prep shows your status, cooldowns, and stacking time in TCT and your local time. War Supplies checks stock directly with Torn. Pin consumables in GHOST Quick Items on Torn\u2019s Items page.</p></div></div>
  <div class="release-entry"><h4>Profile shortcuts and fight history</h4><p>Open the viewed player\u2019s attack page or return to your profile from the card. Details shows up to three fights from your loaded outgoing attacks, with no extra API calls or server storage for this display.</p></div>
  <div class="release-entry"><h4>Optional faction sharing</h4><p>Share your verified total with your approved faction, or view consenting factionmates' totals independently. Both options start off. Shared snapshots are labelled and dated; individual stats stay private.</p></div><div class="release-entry"><h4>Saved key visibility</h4><p>Saved API keys appear as masked dots. Show and Hide control their visibility; clearing the optional FF Scouter key removes it when you save.</p></div><div class="release-entry"><h4>Monolith</h4><p>Sharp flat panels, high-contrast technical typography and yellow accents. Oxanium is bundled under the SIL Open Font License; no external font requests during play.</p></div><div class="release-entry"><h4>One save</h4><p>Keys first, one clear terms section below. Registration and contribution happen automatically after saving a compatible key. No manual invitation credential or internal pool controls.</p></div>
  <div class="release-entry"><h4>Combat feedback and learning</h4><p>Server-issued forecasts are acknowledged by reference, then matched with later eligible fights and known-stat labels. Structured reports feed a separate qualified combat learner, with automatic scheduling and strict participant/time separation. New report use begins after saving under these updated terms.</p></div><div class="release-entry"><h4>Learning lifecycle</h4><p>Private verified snapshots, features, scheduled training, separate contributor holdouts, calibration, guarded activation, model versions, rollback and prediction serving. Small datasets wait for enough evidence; the lifecycle is installed. No measured accuracy increase is claimed.</p></div>
  <div class="release-entry"><h4>Relative difficulty</h4><p>Total and FF values share estimated difficulty colors. Unknown values remain grey. Source attribution and dates remain visible.</p></div></section></div>
  <footer class="settings-footer"><p class="error" role="status" aria-live="polite"></p><div class="actions"><button type="button" data-close>Cancel</button><button type="submit" class="primary">Save changes</button></div></footer></form>`;
  shadow.append(d);const q=s=>d.querySelector(s),tabs=[...d.querySelectorAll('[data-tab]')],panels=[...d.querySelectorAll('[data-panel]')];let busy=false;const touched={torn:false,ff:false};
  let sharingKnown=!configured,sharingTouched=false;
  q('#faction-share').addEventListener('change',()=>sharingTouched=true);
  q('#faction-view').checked=factionView;q('#faction-share').disabled=configured;
  if(configured&&typeof getFactionState==='function'){
   q('#faction-sharing-state').textContent='Checking saved faction-sharing preference...';
   void Promise.resolve().then(getFactionState).then(s=>{if(!d.isConnected)return;if(typeof s?.enabled!=='boolean')throw Error('Sharing preference unavailable');sharingKnown=true;q('#faction-share').checked=s.enabled;q('#faction-share').disabled=false;q('#faction-sharing-state').textContent=s.enabled?'Sharing enabled for the faction you approved.':'Your total is not shared. Viewing is a separate choice.';}).catch(()=>{if(d.isConnected)q('#faction-sharing-state').textContent='Sharing preference unavailable. Reopen Settings to retry; saving other settings keeps the server preference.';});
  }
  const select=(id,focus=false)=>{for(const tab of tabs){const on=tab.dataset.tab===id;tab.setAttribute('aria-selected',String(on));tab.tabIndex=on?0:-1;}for(const panel of panels)panel.hidden=panel.dataset.panel!==id;q('.settings-panels').scrollTop=0;const tab=q('[data-tab='+id+']');tab.scrollIntoView({block:'nearest',inline:'nearest'});if(focus)tab.focus();};
  for(const tab of tabs){tab.addEventListener('click',()=>select(tab.dataset.tab));tab.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const i=tabs.indexOf(tab),next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;select(tabs[next].dataset.tab,true);});}
  for(const b of d.querySelectorAll('[data-open]'))b.addEventListener('click',()=>select(b.dataset.open,true));
  q('#intel-key').value=configured?getSavedKey('torn')||'':'';q('#ff-key').value=ffConfigured?getSavedKey('ff')||'':'';
  q('#intel-key').placeholder='Enter your Torn API key';q('#ff-key').placeholder='Optional FF Scouter key';
  for (const button of d.querySelectorAll('[data-paste]')) {
    button.addEventListener('click',async()=>{
      const provider=button.dataset.paste;
      const input=q(provider==='torn'?'#intel-key':'#ff-key');
      const originalValue=input.value;
      let key;
      try {
        key=(await navigator.clipboard.readText()).trim();
      } catch {
        if (d.open && !busy) error('Clipboard access is unavailable. Press and hold the key field or use your device\u2019s Paste command.',input);
        return;
      }
      if (!d.open || busy || input.value!==originalValue) return;
      if (!/^[A-Za-z0-9]{16}$/.test(key)) {
        error('Copy a 16-character API key, then try Paste key again.',input);
        return;
      }
      input.value=key;
      input.type='password';
      q('[data-show='+provider+']').textContent='Show';
      touched[provider]=true;
      q('.error').textContent='';
      input.focus();
    });
  }
  q('#intel-key').addEventListener('input',()=>touched.torn=true);q('#ff-key').addEventListener('input',()=>touched.ff=true);
  for(const b of d.querySelectorAll('[data-show]'))b.addEventListener('click',()=>{const type=b.dataset.show,input=q(type==='torn'?'#intel-key':'#ff-key');if(!input.value&&!touched[type])input.value=getSavedKey(type)||'';input.type=input.type==='password'?'text':'password';b.textContent=input.type==='password'?'Show':'Hide';});
  q('#ff-enabled').checked=ffEnabled;q('#ff-strength-enabled').checked=ffStrengthEnabled;q('#status-opt-in').checked=showStatus;q('#difficulty-colors').checked=showDifficulty;if(q('#backend-url'))q('#backend-url').value=options.backendUrl||'https://jbehlccmqnogtmhehxva.supabase.co/functions/v1/quick-worker';
  const setBusy=on=>{busy=on;for(const b of d.querySelectorAll('button'))b.disabled=on;q('[type=submit]').textContent=on?'Saving...':'Save changes';};
  const error=(message,input)=>{q('.error').textContent=message;if(input){select('keys');input.closest('details')?.setAttribute('open','');input.focus();}};
  d.addEventListener('cancel',e=>{if(busy)e.preventDefault();});for(const b of d.querySelectorAll('[data-close]'))b.addEventListener('click',()=>{if(!busy)d.close();});
  d.addEventListener('close',()=>{d.remove();(options.returnFocus?.isConnected?options.returnFocus:previous?.isConnected?previous:
    shadow.querySelector('[data-action=settings]'))?.focus?.({preventScroll:true});});
  q('form').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;const key=q('#intel-key').value.trim()||(!touched.torn?getSavedKey('torn'):'');const ffKey=q('#ff-key').value.trim()||(!touched.ff?getSavedKey('ff'):'');
   if(!/^[A-Za-z0-9]{16}$/.test(key)){error('Enter your compatible 16-character Torn API key.',q('#intel-key'));return;}
   if(ffKey&&!/^[A-Za-z0-9]{16}$/.test(ffKey)||q('#ff-enabled').checked&&!ffKey){error('Enter your registered FF Scouter key or disable the optional feature.',q('#ff-key'));return;}
   setBusy(true);try{await onSave({key,ffKey,ffEnabled:q('#ff-enabled').checked,ffStrengthEnabled:q('#ff-strength-enabled').checked,factionView:q('#faction-view').checked,factionShare:sharingKnown&&sharingTouched?q('#faction-share').checked:null,showStatus:q('#status-opt-in').checked,showDifficulty:q('#difficulty-colors').checked,url:q('#backend-url')?.value.trim()||options.backendUrl||'https://jbehlccmqnogtmhehxva.supabase.co/functions/v1/quick-worker'});d.close();}catch(e){error(e?.message||'The connection could not be saved.');}finally{setBusy(false);}
  });
  q('[data-disconnect]').addEventListener('click',async()=>{if(busy)return;setBusy(true);try{await onDisconnect();d.close();}catch{error('Server cleanup could not be confirmed. Your local connection is unchanged; retry when connected.');}finally{setBusy(false);}});
  d.showModal();if(configured&&termsVersion>=3)tabs[0].focus();else{select('keys');q('#intel-key').focus();}
 }
 root.ProfileIntelSettings={openSettings};
})(globalThis);

(function (root) {
  'use strict';
  const C = root.ProfileIntelCore;
  function element(tag, text, className) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;
    return el;
  }
  function compact(n) {
    if (n === null) return '\u2014';
    if (n >= 1e9) return (n/1e9).toFixed(1)+'B';
    if (n >= 1e6) return (n/1e6).toFixed(1)+'M';
    if (n >= 1e3) return (n/1e3).toFixed(1)+'K';
    return Math.round(n).toLocaleString('en-US');
  }
  function createView({ css, onSettings, onRefresh, onCopy,onValidation }) {
    const host = element('section'); host.id = 'torn-companion-profile-intel';
    host.setAttribute('aria-label','Combat intelligence');
    const shadow = host.attachShadow({mode:'open'});
    const card = element('div',undefined,'intel');
    card.innerHTML = "<header class=\"intel-head\"><div class=\"heading\"><svg class=\"ghost-mark\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M5 20V10a7 7 0 0 1 14 0v10l-3-2-4 3-4-3-3 2Z\"/><circle cx=\"9.5\" cy=\"10\" r=\".85\"/><circle cx=\"14.5\" cy=\"10\" r=\".85\"/><path class=\"ghost-g\" d=\"M14.5 13h-4a2 2 0 0 0 0 4h4v-2h-2\"/></svg><span class=\"brand\">GHOST</span><span class=\"dot\" aria-hidden=\"true\"></span><span class=\"age\"></span></div><div class=\"tools\"><button type=\"button\" class=\"icon\" data-action=\"settings\" aria-label=\"GHOST settings\" title=\"Settings\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"m9.7 3-.6 2.1-1.5.9-2.2-.5-2.1 3.6 1.5 1.6v1.8l-1.5 1.6 2.1 3.6 2.2-.5 1.5.9.6 2.1h4.2l.6-2.1 1.5-.9 2.2.5 2.1-3.6-1.5-1.6v-1.8l1.5-1.6-2.1-3.6-2.2.5-1.5-.9L13.9 3Z\"/><circle cx=\"11.8\" cy=\"11.6\" r=\"3\"/></svg></button><button type=\"button\" class=\"icon\" data-action=\"details\" aria-label=\"Show GHOST details\" aria-expanded=\"false\" aria-controls=\"intel-details\" title=\"Details\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"m7 10 5 5 5-5\"/></svg></button></div></header><div class=\"values\"><div class=\"metric\"><span class=\"metric-label\">Battle stats</span><span class=\"total\" aria-label=\"Estimated total stats unavailable\">&#8212;</span></div><div class=\"metric ff-metric\"><span class=\"metric-label\">Fair Fight</span><span class=\"ff\">&#8212;</span></div></div><div class=\"badges\"><span class=\"risk pill\">Unrated</span><span class=\"revive pill\">Revive unknown</span></div><p class=\"empty-note\">Connect combat data to reveal your stats</p><div class=\"build\"><span class=\"caption\">BUILD</span><span class=\"build-name\">Unknown</span><span class=\"fights\"></span></div><div class=\"distribution\"><div class=\"shares-note\">Stat distribution unavailable</div><div class=\"bars\" aria-label=\"Battle stat distribution\"></div></div><div class=\"details\" id=\"intel-details\" hidden><p class=\"message\"></p><p class=\"source\"></p><div class=\"detail-actions\"><button type=\"button\" data-action=\"refresh\">Refresh</button><button type=\"button\" data-action=\"connect\">Connect API</button></div></div><span class=\"sr\" role=\"status\" aria-live=\"polite\"></span>";
    shadow.append(element('style',css),card);
    const q=s=>shadow.querySelector(s);
    const settingsButton=q('[data-action=settings]');
    const attackLink=element('a',undefined,'icon');
    attackLink.setAttribute('aria-label','Open attack page');
    attackLink.title='Attack';
    attackLink.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 18 8-8m-4 6-3-3m6-4 7-5-5 7M4 20l2-2"/></svg>';
    const profileLink=element('a',undefined,'icon');
    profileLink.setAttribute('aria-label','Open my Torn profile');
    profileLink.title='My Profile';
    profileLink.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 4 0 0 1 14 0v2Z"/></svg>';
    attackLink.hidden=profileLink.hidden=true;
    settingsButton.before(attackLink,profileLink);
    const combatLine=element('div',undefined,'combat-line');
    q('.values').before(combatLine);
    combatLine.append(q('.values'),q('.badges'));
    const providerCredit=element('a','FF Scouter','provider-credit pill');providerCredit.href='https://ffscouter.com/';providerCredit.target='_blank';providerCredit.rel='noopener noreferrer';providerCredit.hidden=true;q('.badges').append(providerCredit);
    const difficultyBadge=element('span','','difficulty-label pill');difficultyBadge.hidden=true;q('.badges').append(difficultyBadge);
    const statusLine=element('div',undefined,'status-line');combatLine.after(statusLine);
    // Explanations stay one tap away instead of taking a full row in the card.
    q('.details').prepend(q('.empty-note'),q('.shares-note'));
    q('.details').insertBefore(element('p',undefined,'revive-detail'),q('.source'));
    q('.details').insertBefore(element('p',undefined,'model-inputs'),q('.source'));q('.details').insertBefore(element('p',undefined,'ff-age'),q('.source'));
    const toggle=q('[data-action=details]');
    toggle.addEventListener('click',()=>{ const open=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Hide GHOST details':'Show GHOST details');q('.details').hidden=!open; });
    q('[data-action=settings]').addEventListener('click',onSettings);
    q('[data-action=connect]').addEventListener('click',onSettings);
    q('[data-action=refresh]').addEventListener('click',onRefresh);
    const copyButton=element('button','Copy intel');copyButton.type='button';copyButton.addEventListener('click',()=>{if(current&&onCopy)onCopy(C.formatIntel(current));});q('.detail-actions').append(copyButton);
    const spyLock=element('div','Spy values: premium view not enabled','spy-lock');spyLock.hidden=true;spyLock.title='Not enabled yet. Both access checks must be verified before opponent spy values can be displayed. Your own stats and basic estimates stay free.';q('.build').after(spyLock);
    const emptyDistribution=element('div','Individual stats unavailable','distribution-empty');q('.distribution').append(emptyDistribution);
    const estimateLabel=element('span','Est.','estimate-label');estimateLabel.hidden=true;q('.intel-head').after(estimateLabel);
    const collectionLine=element('div',undefined,'collection-status');collectionLine.hidden=true;q('.distribution').after(collectionLine);
    const totalModelNote=element('p',undefined,'total-model-note');totalModelNote.hidden=true;q('.shares-note').after(totalModelNote);
    const sourceComparison=element('section',undefined,'source-comparison');sourceComparison.hidden=true;sourceComparison.append(element('h4','Source comparison'));
    const comparisonTable=element('table'),thead=element('thead'),headRow=element('tr');
    for(const label of ['Source','Total','FF','Age']){const th=element('th',label);th.scope='col';headRow.append(th);}thead.append(headRow);comparisonTable.append(thead);
    const comparisonBody=element('tbody'),comparisonRows=[];
    for(const label of ['GHOST','FF Scouter']){const tr=element('tr'),th=element('th',label);th.scope='row';const cells=[element('td'),element('td'),element('td')];tr.append(th,...cells);comparisonBody.append(tr);comparisonRows.push(cells);}
    comparisonTable.append(comparisonBody);sourceComparison.append(comparisonTable,element('p','Independent estimates and evidence dates can differ.'));
    q('.details').insertBefore(sourceComparison,q('.detail-actions'));
    const historyPanel=element('section',undefined,'fight-history');
    historyPanel.hidden=true;
    const historyEmpty=element('p','No fights against this player in your loaded outgoing attacks.');
    const historyList=element('ul');
    historyPanel.append(element('h4','Your recent fights'),historyEmpty,historyList);
    q('.details').insertBefore(historyPanel,q('.detail-actions'));
    const fightDate=new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'});
    const validationPanel=element('section',undefined,'owner-validation');validationPanel.hidden=true;
    validationPanel.append(element('h4','Owner diagnostics'),element('p','Combat collection and prospective validation run automatically after saving under the current terms. These controls are private diagnostics.'));
    const legacyValidation=element('details',undefined,'legacy-validation');legacyValidation.append(element('summary','Legacy FF recorder'),element('h4','Private prediction validation'));
    legacyValidation.append(element('p','Opt-in server record: viewed target ID, frozen GHOST predictions, model/evidence dates and later verified FF. Owner only; seven-day retention with cleanup on owner validation requests, up to 2,000 captures. No keys or full logs stored here. Active pages only; no game actions. FF validation cannot establish exact total stats or win chances.'));
    const validationConsent=element('label',undefined,'consent');const validationCheck=element('input');validationCheck.type='checkbox';validationCheck.id='validation-consent';validationConsent.append(validationCheck,element('span','I authorize this private server validation record.'));legacyValidation.append(validationConsent);
    const validationActions=element('div',undefined,'detail-actions'),validationOutput=element('p');validationOutput.setAttribute('role','status');validationOutput.setAttribute('aria-live','polite');
    const legacyButtons=element('div',undefined,'detail-actions');
    for(const [operation,label] of [['combat_report','Combat accuracy'],['combat_status','Combat ML status'],['combat_rollback','Rollback combat model'],['enable','Enable validation'],['capture','Freeze target'],['report','Accuracy report'],['stop','Stop validation'],['ml_status','ML status'],['ml_rollback','Rollback model']]){const button=element('button',label);button.type='button';button.dataset.validation=operation;button.addEventListener('click',async()=>{
      if(state?.developer!==true)return;
      if(operation==='enable'&&!validationCheck.checked){validationOutput.textContent='Review the data use and authorize private validation first.';validationCheck.focus();return;}
      for(const control of validationActions.querySelectorAll('button'))control.disabled=true;validationOutput.textContent='Waiting for server...';
      try{const message=await onValidation?.(operation,current?.id||state.targetId);if(state?.developer===true)validationOutput.textContent=message||'Validation unavailable.';}catch{if(state?.developer===true)validationOutput.textContent='Validation unavailable. Check your contributor connection and server update.';}finally{for(const control of validationActions.querySelectorAll('button'))control.disabled=false;}
    });(operation.startsWith('combat_')||operation.startsWith('ml_')?validationActions:legacyButtons).append(button);}
    legacyValidation.append(legacyButtons);validationActions.append(legacyValidation);validationPanel.append(validationActions,validationOutput);q('.details').insertBefore(validationPanel,q('.detail-actions'));
    const rangeFor=x=>x?.range?(x.range.maximum===null?compact(x.range.minimum)+'+':x.range.minimum===0?'<'+compact(x.range.maximum):compact(x.range.minimum)+'\u2013'+compact(x.range.maximum)):compact(x?.total??null);
    const totalFor=x=>x?.total!=null?compact(x.total):rangeFor(x);
    const ffFor=x=>{if(x?.ff!=null)return x.ff.toFixed(2);if(!x?.ffRange)return '\u2014';const low=x.ffRange.minimum.toFixed(2),high=x.ffRange.maximum.toFixed(2);return low===high?low:low+'\u2013'+high;};
    const keys=[['strength','STR'],['defense','DEF'],['speed','SPD'],['dexterity','DEX']];
    for (const [key,label] of keys) { const item=element('div',undefined,'stat');item.dataset.stat=key;const track=element('div',undefined,'track');track.append(element('span',undefined,'fill'));const head=element('div',undefined,'stat-head');head.append(element('span',label,'stat-label'),element('span','','stat-percent'));item.append(head,track);q('.bars').append(item); }
    let state=null, current=null, combat=null;
    function tick(now=Date.now()) {
      if(combat?.kind==='faction'&&combat.validUntil<=now){update({...state,combat:null});return;}
      const collection=state?.collection?.();collectionLine.hidden=!state?.attack||!collection?.enabled;
      if(!collectionLine.hidden){const last=collection.last;collectionLine.textContent=collection.error?'Collection paused · see Details':last?(last.baselineOnly&&now-last.at<30000?'Baseline saved · allow 30s before a test fight':(last.newObservations?'Saved '+last.newObservations+' new fight'+(last.newObservations===1?'':'s'):'Collection synced')+' · '+C.elapsed(last.at/1000,now)):'Collection enabled · '+(collection.nextAt>now?'next check in '+Math.ceil((collection.nextAt-now)/1000)+'s':'checking…');}
      const comparison=[state?.comparison?.ghost,state?.comparison?.scouter].map(x=>C.normalizeCombat(x,current?.id||state?.targetId,now));
      sourceComparison.hidden=state?.developer!==true||combat?.kind==='self'||!state?.connected||!comparison.some(Boolean);
      for(let i=0;i<comparisonRows.length;i++){const x=comparison[i],cells=comparisonRows[i];cells[0].textContent=x?totalFor(x):'No evidence';cells[1].textContent=ffFor(x);cells[2].textContent=x?C.elapsed(x.at,now).replace(/ ago$/,''): '—';}

      statusLine.hidden=state?.showStatus===false||!current;statusLine.textContent=current?(current.status.state||'Unknown')+' · '+(current.activity.state||'Unknown')+' · '+C.elapsed(current.activity.timestamp,now):'';
      const profileAge=current ? C.elapsed(current.fetchedAt/1000,now) : null;
      q('.age').textContent = state?.busy && !combat ? 'syncing...' : combat ? C.elapsed(combat.at,now).replace(/ ago$/, ' old') : current ? 'profile '+profileAge : state?.busy ? 'checking...' : state?.connected ? 'awaiting snapshot' : 'connect API';
      q('.age').title = combat ? combat.source : current ? 'Public profile fetched '+profileAge : 'Settings connects your Torn API key';
      q('[data-action=refresh]').disabled = !state?.connected || !!state?.busy || state?.error?.kind==='key' || state?.error?.retryAt>now;
      let message = state?.error?.message || state?.backendError || state?.scouterError || state?.estimateError?.message || state?.combatError?.message || (!state?.connected ? 'Connect your Torn API key in Settings.' : !state?.combatEnabled&&!combat?.explanation ? 'Save a compatible Limited/custom key under the updated terms in Settings to enable combat intelligence.' : combat?.explanation ? combat.explanation : combat?.kind==='self' ? 'Your base battle stats from Torn. Temporary modifiers are excluded. Fair Fight does not apply against yourself.' : combat?.kind==='observed' ? 'Fair Fight is from your latest recorded outgoing hit on this player, not a prediction. Hidden stats and build cannot be read from that value.' : 'No recorded Fair Fight for this player in the latest 100 outgoing attacks. Torn does not expose their hidden battle stats.');
      if(state?.error?.retryAt>now) message += ' Retry in '+Math.ceil((state.error.retryAt-now)/1000)+'s.';
      q('.message').textContent=message;
      q('.revive-detail').textContent=C.reviveBadge(current).detail;
      q('.model-inputs').textContent='';
      q('.ff-age').textContent=combat?.provider==='ffscouter'?(combat.recordedFFAt?'Your last recorded FF: '+combat.recordedFF.toFixed(2)+' ('+C.elapsed(combat.recordedFFAt,now)+'). ':'')+(combat.sharesAt?'Provider distribution: '+C.elapsed(combat.sharesAt,now)+'.':''):combat?.ffAt?'Recorded FF: '+C.elapsed(combat.ffAt,now)+'. This is historical, not a prediction.':'';
      q('.source').textContent = combat ? 'Source: '+combat.source+'. Revive: '+(profileAge ? 'Torn API, fetched '+profileAge+'.' : 'unavailable.') : profileAge ? 'Profile snapshot: Torn API, fetched '+profileAge+'. API caching may apply.' : 'Local only · No third-party estimates.';
      applyDiagnostics();
    }
    function applyDiagnostics() {
      const developer=state?.developer===true;
      validationPanel.hidden=!developer;
      if(!developer){validationOutput.textContent='';validationCheck.checked=false;}
      for(const selector of ['.shares-note','.model-inputs','.ff-age','.total-model-note']) {
        const node=q(selector);node.hidden=!developer||!node.textContent;
        if(!developer)node.textContent='';
      }
      if(!developer){
        collectionLine.hidden=true;
        sourceComparison.hidden=true;
        for(const cells of comparisonRows)for(const cell of cells)cell.textContent='';
        const hasError=state?.error||state?.backendError||state?.scouterError||state?.estimateError||state?.combatError;
        if(combat?.kind==='fight'&&!hasError){q('.message').textContent='Estimated total. Individual stats are unavailable.';}
        if(combat){
          q('.total').title=combat.kind==='faction'?'Verified player-shared total at the displayed snapshot date':combat.kind==='self'?'Your base battle stats':combat.kind==='observed'?'Total stats unavailable':'Estimated total; actual stats may differ.';
          q('.metric-label').textContent=combat.kind==='faction'?'Player-shared battle stats':combat.kind==='self'?'Your battle stats':combat.kind==='observed'?'Battle stats':'Estimated battle stats';
          q('.ff-metric').title=combat.ffAt||combat.kind==='observed'?'Last recorded Fair Fight':combat.kind==='ml'||combat.ffRange||combat.provider==='ffscouter'?'Estimated Fair Fight':'Fair Fight';
          q('.revive-detail').textContent='Revive: '+C.reviveBadge(current).label+'.';
          emptyDistribution.title='Individual stats are unavailable unless supplied by a source.';
          const source=combat.kind==='faction'?'Player-shared stats':combat.provider==='ffscouter'?'FF Scouter':combat.kind==='ml'?'GHOST ML':combat.kind==='fight'?'GHOST':combat.kind==='self'||combat.kind==='observed'?'Torn API':'Rank estimate';q('.source').textContent='Source: '+source+'. Updated '+C.elapsed(combat.at)+'.';}
      }
    }
    function update(next) {
      state=next;current=next.profile||null;combat=current||next.targetId ? C.normalizeCombat(next.combat,current?.id||next.targetId) : null;
      const targetId=C.playerId(current?.id??next.targetId);
      const ownerId=C.playerId(next.ownerId);
      attackLink.hidden=!targetId || targetId===ownerId || next.attack || combat?.kind==='self';
      if (attackLink.hidden) attackLink.removeAttribute('href');
      else attackLink.href=C.profileLinks(targetId).attack;
      profileLink.hidden=!ownerId || targetId===ownerId;
      if (profileLink.hidden) profileLink.removeAttribute('href');
      else profileLink.href='https://www.torn.com/profiles.php?XID='+ownerId;
      historyPanel.hidden=!next.recentFights;
      const fights=next.recentFights??[];
      historyEmpty.hidden=fights.length>0;
      historyList.replaceChildren(...fights.map(fight=>element('li',
        fightDate.format(fight.ended*1000)+' · '+(fight.result??'Result unavailable')+
        (fight.ff===null?'':' · FF '+fight.ff.toFixed(2))
      )));
      host.setAttribute('aria-label',current ? 'Combat intelligence for '+current.name : 'Combat intelligence');
      card.setAttribute('aria-busy',String(!!next.busy));
      const point=['fight','ml'].includes(combat?.kind)&&combat.estimated?{value:combat.total}:null,total=combat?.total??null, ff=combat?.ff??null, own=combat?.kind==='self', faction=combat?.kind==='faction', observed=combat?.kind==='observed'||!!combat?.ffAt,modelled=['fight','ml'].includes(combat?.kind)||!!combat?.range,external=combat?.provider==='ffscouter';
      providerCredit.hidden=!external;q('.risk').hidden=external;
      estimateLabel.hidden=own||!(point||modelled||external);
      spyLock.hidden=!external||own;
      spyLock.dataset.access=root.ProfileIntelSpy?.view().reason||'not_enabled';
      card.dataset.kind=combat?.kind||'empty';
      const difficulty=next.showDifficulty===false?{tone:'unknown',label:''}:root.ProfileIntelDifficulty?.display(combat)||{tone:'unknown',label:''};card.dataset.difficulty=difficulty.tone;difficultyBadge.hidden=difficulty.tone==='unknown';difficultyBadge.textContent=difficulty.label;difficultyBadge.title=difficulty.description||'';q('.combat-line').title=difficulty.description||'';
      q('.metric-label').textContent=own?'Your battle stats':faction?'Player-shared battle stats':point?'Estimated battle stats':modelled?'Estimated battle stat range':external?'FF Scouter estimated stats':'Battle stats';
      q('.ff-metric').dataset.model=String(external||combat?.kind==='ml'||!observed&&!!combat?.ffRange);
      q('.ff-metric .metric-label').textContent=observed?'Last Fair Fight':external?'FF Scouter estimated Fair Fight':combat?.kind==='ml'?'GHOST estimated Fair Fight':combat?.ffRange?'FF model':'Fair Fight';
      q('.ff-metric').title=observed?'FF: last recorded Fair Fight, not a prediction':external?'FF Scouter viewer-specific estimate; can exceed the in-game reward cap.':combat?.ffRange?'Server-calculated FF estimate. Later training can change the result.':'Fair Fight';
      q('.total').textContent=totalFor(combat);q('.total').classList.toggle('total-range',modelled&&!point);q('.total').setAttribute('aria-label',point?'Estimated battle stats '+point.value.toLocaleString('en-US'):modelled?'Low-confidence estimated total stat range '+q('.total').textContent:total===null?'Battle stats unavailable':(own?'Your total stats ':faction?'Player-shared total stats ':'Estimated total stats ')+total.toLocaleString('en-US'));
      q('.total').title=point?'Server estimate: '+point.value.toLocaleString('en-US')+'. Individual stats unavailable. Evidence range: '+rangeFor(combat)+'.':modelled?'Estimated range, not measured stats. '+combat.explanation:total===null?'No estimate available':total.toLocaleString('en-US')+(own?' base battle stats':faction?' player-shared snapshot':' estimated total stats');
      totalModelNote.hidden=!point||!combat.range;totalModelNote.textContent=point&&combat.range?'Server estimate. Evidence range: '+rangeFor(combat)+'.':'';
      q('.ff').textContent=ff===null?(own?'N/A':combat?.ffRange?(combat.ffRange.minimum===combat.ffRange.maximum?combat.ffRange.minimum.toFixed(2):combat.ffRange.minimum.toFixed(2)+'\u2013'+combat.ffRange.maximum.toFixed(2)):'\u2014'):ff.toFixed(2);q('.ff').classList.toggle('ff-range',ff===null&&!!combat?.ffRange);q('.ff').setAttribute('aria-label',ff===null?(own?'Fair Fight not applicable to your own profile':combat?.ffRange?'Low-confidence modelled Fair Fight '+q('.ff').textContent:'Fair Fight unavailable'):(observed?'Last recorded Fair Fight ':external?'FF Scouter estimated Fair Fight ':'Fair Fight ')+ff.toFixed(2));
      q('.empty-note').hidden=own || faction || modelled || (combat?.kind==='estimate');
      q('.empty-note').textContent=next.error ? next.error.message : next.combatError ? next.combatError.message : observed ? 'Recorded hit · hidden stats unavailable' : !next.connected ? 'Connect your API to get started' : !next.combatEnabled ? 'Save your key under the updated terms in Settings' : next.busy ? 'Syncing your combat data…' : 'No combat evidence for this player';
      q('.total').dataset.empty=String(total===null&&!modelled);q('.ff').dataset.empty=String(ff===null&&!combat?.ffRange);
      q('.risk').textContent=combat?.risk ? combat.risk[0].toUpperCase()+combat.risk.slice(1)+' risk' : own?'Your stats':faction?'Faction shared':modelled?'Low confidence':observed?'Recorded hit':'No intel';
      q('.risk').dataset.risk=own||faction?'verified':modelled?'model':observed?'observed':combat?.risk||'';q('.ff').dataset.risk=combat?.risk||'';
      const revive=C.reviveBadge(current);
      q('.revive').textContent=revive.label;
      q('.revive').dataset.available=revive.availability;
      q('.revive').title=revive.detail;
      q('.build-name').textContent=combat?.build||'Unknown';
      q('.fights').textContent=combat?.fights===null||combat?.fights===undefined?'':combat.fights+(combat.fights===1?' fight':' fights');
      const displayedShares=combat?.shares||combat?.partialShares;
      q('.bars').hidden=!displayedShares;emptyDistribution.hidden=!!displayedShares||external;
      emptyDistribution.textContent=point?'Individual stats unavailable':external?'Breakdown not provided by FF Scouter':'Individual stats unavailable';
      emptyDistribution.title='Total stats and Fair Fight alone cannot determine strength, defense, speed and dexterity. GHOST displays every percentage the source provides.';
      q('.shares-note').textContent=combat?.shares?(own?'Base stat distribution':'Estimated stat distribution'):combat?.partialShares?'Partial provider distribution; missing values are unknown.':'No individual stat split was supplied. Total stats and Fair Fight cannot determine the four individual values.';
      for(const [key,label] of keys){const item=q('[data-stat='+key+']'),fraction=displayedShares?.[key];item.querySelector('.fill').style.width=typeof fraction==='number'?fraction*100+'%':'0%';item.querySelector('.stat-percent').textContent=typeof fraction==='number'?Math.round(fraction*100)+'%':displayedShares?'—':'';item.title=label+(own?' '+combat.stats[key].value.toLocaleString('en-US')+' ·':'')+(typeof fraction==='number'?' '+Math.round(fraction*100)+'%':' unavailable');item.setAttribute('aria-label',item.title);}
      q('[data-action=connect]').hidden=!!next.connected;
      q('.dot').dataset.connected=String(!!next.connected);
      q('.sr[role=status]').textContent=next.error?.message||'';
      tick();
    }
    return {host,shadow,update,tick};
  }
  root.ProfileIntelUI = { createView, formatTotal:compact, openSettings: options=>root.ProfileIntelSettings.openSettings(options) };
})(globalThis);

(function (root) {
  'use strict';
  const C = root.ProfileIntelCore, A = root.ProfileIntelApi, U = root.ProfileIntelUI;
  function start({ storage, request, copy, css, currentUrl = () => location.href, active: suppliedActive, intelFor = () => null, settingsOnly = false }) {
    let activity;
    const active = suppliedActive || (() => activity?.active() || false);
    const backend=root.ProfileIntelBackend.createClient({request,readSyncAt:()=>storage.getSyncAt?.()||0,writeSyncAt:at=>storage.setSyncAt?.(at)});
    const client = A.createClient({request,remoteEstimate:(profile,facts)=>backend.estimate(profile,facts)});
    const scouter=root.ProfileIntelScouter.createClient({request});let scouterError=null;
    let backendError=null,syncError=null,viewEpoch=0;
    let connection = null, target = null, targetKey = null, view = null, sequence = 0, busy = false, error = null;
    let combatError = null, combatRetry = 0, statsBusy=false, estimateError=null, estimateRetry=0;
    let lastConfig = '', scheduled = false, stopped = false, settingsHost;
    const keyOf=t=>t?(t.page||'profile')+':'+t.cacheKey:null;
    const configured = () => connection?.consent === 1 && /^[A-Za-z0-9]{16}$/.test(connection?.key || '');
    function readConnection() {
      let saved;
      try { saved = storage.get(); } catch { saved = null; }
      const next = saved?.consent === 1 && /^[A-Za-z0-9]{16}$/.test(saved?.key || '') ? { key: saved.key, consent: 1, combatConsent: saved.combatConsent === 1 ? 1 : 0, estimateConsent:saved.estimateConsent===1?1:0, backendUrl:root.ProfileIntelBackend.cleanUrl(saved.backendUrl)||'https://jbehlccmqnogtmhehxva.supabase.co/functions/v1/quick-worker',backendRead:saved.backendRead===1,backendSync:saved.backendSync===1,contributorToken:typeof saved.contributorToken==='string'?saved.contributorToken:'',termsVersion:[2,3].includes(saved.termsVersion)?saved.termsVersion:0,showDifficulty:saved.showDifficulty!==0,showStatus:saved.showStatus!==0,factionView:saved.factionView===1,ffEnabled:saved.ffEnabled===1,ffStrengthEnabled:saved.ffStrengthEnabled===1,ffKey:typeof saved.ffKey==='string'?saved.ffKey:'' } : null;
      const signature = next ? [next.key,next.combatConsent,next.estimateConsent,next.backendUrl,next.backendRead,next.backendSync,next.contributorToken,next.showStatus,next.ffEnabled,next.ffStrengthEnabled,next.ffKey,next.termsVersion,next.showDifficulty,next.factionView].join(':') : '';
      if (signature !== lastConfig) {
        lastConfig = signature; connection = next; sequence++;viewEpoch++; busy = false; error = null;
        combatError = null; combatRetry = 0; statsBusy=false; estimateError=null; estimateRetry=0; client.configure(next?.key || '', next?.combatConsent === 1,next?.estimateConsent===1);
        scouterError=null;scouter.configure({enabled:next?.ffEnabled,key:next?.ffKey});
        backendError=null;syncError=null;backend.configure({url:next?.backendUrl,read:next?.backendRead,sync:next?.backendSync,key:next?.key,token:next?.contributorToken,termsVersion:next?.termsVersion,factionView:next?.factionView});
        return true;
      } else connection = next;
      return false;
    }
    function render() {
      const profile = target && configured() ? client.getCached(target) : null;
      const targetId=profile?.id||target?.id;
      const local=profile?intelFor(profile.id)||client.getIntel(profile):targetId?client.getCombat(targetId):null;
      const shared=targetId?(backend.getLearned(targetId)||backend.get(targetId)):null;
      const faction=targetId?backend.getFaction(targetId):null;const combat=local?.kind==='self'?local:faction||root.ProfileIntelScouter.choose(local,shared,targetId?scouter.get(targetId):null,client.getOwnStats());
      const ownerId=client.getOwnerId();
      view?.update({ ownerId, recentFights:client.getRecentFights(targetId), developer:ownerId===3728080, connected: !!configured(), profile,targetId, combat, attack:target?.page==='attack', comparison:targetId?{ghost:shared?C.combineIntel(null,shared,client.getOwnStats()):null,scouter:targetId?scouter.get(targetId):null}:null, collection:()=>({enabled:connection?.backendRead&&connection?.backendSync,last:backend.getSyncState(),nextAt:backend.nextSyncAt(),error:syncError}), backendError:backendError||syncError,scouterError, showStatus:connection?.showStatus!==false,showDifficulty:connection?.showDifficulty!==false,communityConnected:connection?.termsVersion>=2, combatEnabled: connection?.combatConsent === 1, combatError, estimateEnabled:connection?.estimateConsent===1, estimateError, busy, error });
      if(active()&&!stopped&&connection?.termsVersion>=3&&combat?.captureRef)void backend.markSeen(combat.captureRef,['total',...(combat.shares?['shares']:[]),...(!combat.ffAt&&(combat.ff!=null||combat.ffRange)?['ff']:[])]);
    }
    function launchSources(id,epoch){
      if(!id||!configured()||!active()||stopped)return;
      const current=()=>!stopped&&epoch===viewEpoch&&active()&&(target?.id===id||client.getCached(target)?.id===id);
      const repaint=()=>{if(current())render();};
      // FF needs our base score, not the opponent's profile or our fight-history request.
      // Start this permitted read first and repaint as soon as its response arrives.
      if(!statsBusy&&!client.getOwnStats()&&client.dueStats()&&Date.now()>=combatRetry&&combatError?.kind!=='permission'){
        const statsConfig=lastConfig;statsBusy=true;
        void client.loadStats().then(()=>{if(statsConfig===lastConfig&&!stopped){combatError=null;if(active())render();}}).catch(e=>{
          if(statsConfig!==lastConfig||stopped||e.kind==='cancelled')return;
          if(!['busy','rate'].includes(e.kind)||e.retryAt>Date.now()+4000)combatError=e;
          combatRetry=e.retryAt||Date.now()+15000;if(active())render();
        }).finally(()=>{if(statsConfig===lastConfig)statsBusy=false;});
      }
      const own=client.getCombat(id)?.kind==='self',configAtStart=lastConfig;
      if(!own&&connection?.factionView&&backend.dueFaction(id)){const loading=backend.loadFaction(id);render();void loading.then(repaint);}
      const knownProfile=client.getCached(target);
      if(!own&&knownProfile?.id===id&&connection?.termsVersion>=2&&backend.dueLearn(id))void backend.learn(knownProfile).then(repaint).catch(()=>{});
      if(!own&&connection?.backendRead&&backend.dueRead(id))void backend.read(id).then(()=>{if(current())backendError=null;repaint();}).catch(e=>{if(current()){backendError=e.message;render();}});
      if(!own&&connection?.ffEnabled&&scouter.due(id))void scouter.load(id).then(()=>{if(current())scouterError=null;repaint();}).catch(e=>{if(current()){scouterError=e.message;render();}});
      if(connection?.backendRead&&backend.dueSync())void backend.sync().then(result=>{if(configAtStart!==lastConfig||stopped)return;syncError=null;if(result?.new_observations>0)client.invalidateAttacks();if(active()){render();const currentId=target?.id||client.getCached(target)?.id;if(currentId&&backend.dueRead(currentId))launchSources(currentId,viewEpoch);}}).catch(e=>{if(configAtStart===lastConfig&&!stopped){syncError=e.message;if(active())render();}});
    }
    async function refresh() {
      if (stopped || !active()) return;
      readConnection();
      const next = C.routeFromUrl(currentUrl());
      if (!next || keyOf(next) !== targetKey) { schedule(); return; }
      if (!configured() || busy || !view) { render(); return; }
      if (error?.kind === 'key' || error?.retryAt > Date.now()) { view.tick(); return; }
      if(Date.now()<client.nextRequestAt()){render();return;}
      const mine = ++sequence, requested = target;
      busy = true; error = null; render();launchSources(requested.id||client.getCached(requested)?.id,viewEpoch);
      try {
        await client.load(requested);
        if(mine===sequence&&active()){render();launchSources(client.getCached(requested).id,viewEpoch);}
        if(mine===sequence&&active()&&connection?.combatConsent===1&&Date.now()>=combatRetry&&combatError?.kind!=='permission'){
          try{await client.loadCombat();combatError=null;if(mine===sequence&&active())render();}
          catch(e){if(e.kind==='key'||e.kind==='cancelled')throw e;if(!['busy','rate'].includes(e.kind)||e.retryAt>Date.now()+4000)combatError=e;combatRetry=e.retryAt||Date.now()+15000;}
        }
        const id=client.getCached(requested)?.id;
        const needsRank=id&&client.getCombat(id)?.kind!=='self'&&!backend.get(id)&&!backend.getLearned(id)&&!scouter.get(id);
        if(mine===sequence&&active()&&needsRank&&connection?.estimateConsent===1&&Date.now()>=estimateRetry&&estimateError?.kind!=='permission'){
          try{await client.loadEstimate(requested);estimateError=null;estimateRetry=Date.now()+5000;}
          catch(e){if(e.kind==='key'||e.kind==='cancelled')throw e;if(!['busy','rate'].includes(e.kind)||e.retryAt>Date.now()+4000)estimateError=e;estimateRetry=e.retryAt||Date.now()+15000;}
        }
      } catch (e) {
        if (mine === sequence && e.kind !== 'cancelled') {
          error = e;
          if (e.kind === 'key') {
            // Do not automatically retry a rejected key after the next page load.
            try {
              await storage.set(null);
              if (mine === sequence) {
                readConnection();
                error = new A.ApiError('Torn rejected the key or its permissions. The saved connection was removed; reconnect in Settings.', 'key');
                if (active()) render();
              }
            } catch {
              error = new A.ApiError('API access is paused. The saved key could not be removed; disconnect in Settings before reloading.', 'key');
            }
          }
        }
      } finally {
        if (mine === sequence) { busy = false; if (active()) render(); }
      }
    }
    function settings(trigger) {
      if(stopped)return;
      readConnection();
      let shadow=settingsHost?.shadowRoot.querySelector('dialog[open]')?settingsHost.shadowRoot:
        view?.host.isConnected?view.shadow:null;
      if (!shadow) {
        if (!settingsHost) {
          settingsHost=document.createElement('div');
          settingsHost.id='ghost-settings-host';
          const style=document.createElement('style');
          style.textContent=css;
          settingsHost.attachShadow({mode:'open'}).append(style);
          document.body.append(settingsHost);
        }
        shadow=settingsHost.shadowRoot;
      }
      U.openSettings({shadow,returnFocus:trigger?.currentTarget||trigger,configured:!!configured(),developer:client.getOwnerId()===3728080,termsVersion:connection?.termsVersion||0,backendUrl:connection?.backendUrl,ffEnabled:connection?.ffEnabled===true,ffStrengthEnabled:connection?.ffStrengthEnabled===true,ffConfigured:!!connection?.ffKey,showStatus:connection?.showStatus!==false,showDifficulty:connection?.showDifficulty!==false,factionView:connection?.factionView===true,getFactionState:connection?.contributorToken?()=>backend.privateAction('faction_state'):null,getSavedKey:type=>type==='ff'?connection?.ffKey||'':connection?.key||'',
        onSave:async saved=>{
          const enrolled=await backend.enroll(saved.url,saved.key,saved.url===connection?.backendUrl?connection?.contributorToken:'');
          if(typeof saved.factionShare==='boolean')await backend.setFactionSharing(saved.url,saved.key,enrolled.token,saved.factionShare);
            await storage.set({key:saved.key,consent:1,termsVersion:3,factionView:saved.factionView?1:0,combatConsent:1,estimateConsent:1,backendUrl:saved.url,backendRead:1,backendSync:1,contributorToken:enrolled.token,showStatus:saved.showStatus?1:0,showDifficulty:saved.showDifficulty?1:0,ffEnabled:saved.ffEnabled?1:0,ffStrengthEnabled:saved.ffStrengthEnabled?1:0,ffKey:saved.ffKey});
          scouter.retry();scouterError=null;lastConfig='';readConnection();render();if(!settingsOnly)void refresh();
        },
        onDisconnect:async()=>{if(connection?.termsVersion>=2)await backend.privateAction('disconnect');await storage.set(null);readConnection();render();}
      });
    }
    if (settingsOnly) return {openSettings:settings};

    function mount() {
      if (stopped || !active()&&!activity?.visible()) return;
      const connectionChanged = readConnection();
      const next = C.routeFromUrl(currentUrl());
      if (!next) {
        target = null; targetKey = null; sequence++;viewEpoch++; busy = false; view?.host.remove(); return;
      }
      const changed = keyOf(next) !== targetKey;
      if (changed) { backend.clearFaction();sequence++;viewEpoch++; busy = false; error = null;backendError=null;scouterError=null; target = next; targetKey = keyOf(next); }
      const attack=next.page==='attack';
      // Collection does not depend on the opponent's profile card having mounted.
      if(configured()&&(changed||connectionChanged))launchSources(next.id||client.getCached(next)?.id,viewEpoch);
      const portrait=attack?null:(document.querySelector('#profileroot .user-information .profile-image')||document.querySelector('.user-information .profile-image'));
      const container=attack?(document.querySelector('#mainContainer .content-wrapper')||document.querySelector('.attack')?.parentElement):(portrait?.closest('.cont')||document.querySelector('#profileroot .user-information .cont')||document.querySelector('.user-information .cont'));
      if (!container) return;
      const clear = attack?null:Array.from(container.children).find(child => child.classList.contains('clear'));
      if (!view) view = U.createView({ css, onSettings: settings, onRefresh: () => { void refresh(); }, onCopy: copy,onValidation:async(operation,id)=>{
        if(!active()||stopped||client.getOwnerId()!==3728080)throw new Error('Validation requires the verified owner on an active page.');
        const configAtStart=lastConfig,epochAtStart=viewEpoch;
        const message=(operation.startsWith('ml_')||operation.startsWith('combat_'))?(await backend.privateAction(operation)).message:await backend.validation(operation,id);
        if(configAtStart!==lastConfig||epochAtStart!==viewEpoch||stopped||client.getOwnerId()!==3728080)throw new Error('Connection or target changed.');
        if(operation==='enable'&&active())launchSources(target?.id||client.getCached(target)?.id,viewEpoch);
        return message;
      } });
      if (!view.host.isConnected || view.host.parentElement !== container) {
        if (attack) container.prepend(view.host); else if (clear) clear.after(view.host); else container.append(view.host);
        if(view.host.dataset)view.host.dataset.page=attack?'attack':'profile';
        render();
      } else if (changed || connectionChanged) { if(view.host.dataset)view.host.dataset.page=attack?'attack':'profile';render(); }
      if(configured()&&(changed||connectionChanged)){render();launchSources(next.id||client.getCached(next)?.id,viewEpoch);}
      if (configured() && !busy && (changed || connectionChanged || !client.getCached(target))) void refresh();
    }
    function schedule() {
      if (scheduled || stopped || !active()&&!activity?.visible()) return;
      scheduled = true;
      setTimeout(() => { scheduled = false; mount(); }, 100);
    }
    const observer = new MutationObserver(records => {
      if (view && records.every(r => r.target === view.host || view.host.contains(r.target))) return;
      schedule();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    const wake = () => { if(!active()){backend.clearFaction();render();}schedule(); if (active()) void refresh(); };
    window.addEventListener('focus', wake);
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('popstate', schedule);
    window.addEventListener('hashchange', schedule);
    const timer = setInterval(() => {
      if (!active() || stopped) {backend.clearFaction();if(!stopped&&view)render();if(!stopped&&activity?.visible()&&!view?.host.isConnected)mount();return;}
      mount(); if(target&&configured())launchSources(target.id||client.getCached(target)?.id,viewEpoch); if(connection?.factionView)render();view?.tick();
      if (target && configured() && !busy && ((connection?.ffEnabled&&client.getCombat(client.getCached(target)?.id)?.kind!=='self'&&!backend.get(client.getCached(target)?.id)&&scouter.due(client.getCached(target)?.id)) || (connection?.backendRead&&(backend.dueSync()||backend.dueRead(client.getCached(target)?.id||target.id))) || (connection?.estimateConsent===1 && client.getCombat(client.getCached(target)?.id)?.kind!=='self' && !backend.get(client.getCached(target)?.id) && !backend.getLearned(client.getCached(target)?.id) && !scouter.get(client.getCached(target)?.id) && Date.now()>=estimateRetry && estimateError?.kind!=='permission') || (connection?.combatConsent===1 && Date.now()>=combatRetry && combatError?.kind!=='permission') || !client.getCached(target) || Date.now() - client.getCached(target).fetchedAt >= A.CACHE_MS)) void refresh();
    }, 1000);
    if (!suppliedActive) activity = root.ProfileIntelPlatform.createActivity({ win: window, doc: document, onChange: schedule });
    mount();
    return { openSettings: settings, stop() { stopped = true; sequence++;viewEpoch++; activity?.dispose(); client.configure(''); backend.configure({}); scouter.configure({}); observer.disconnect(); clearInterval(timer); settingsHost?.remove(); view?.host.remove(); window.removeEventListener('focus', wake); document.removeEventListener('visibilitychange', wake); window.removeEventListener('popstate', schedule); window.removeEventListener('hashchange', schedule); } };
  }
  root.ProfileIntelApp = { start };
})(globalThis);

(function (root) {
  'use strict';

  const base = 'https://api.torn.com/v2/';
  const inventoryCategories = new Set([
    'Collectible','Clothing','Other','Tool','Melee','Defensive','Material','Car',
    'Primary','Secondary','Book','Special','Supply Pack','Temporary','Enhancer',
    'Artifact','Flower','Booster','Medical','Candy','Jewelry','Alcohol','Plushie',
    'Drug','Energy Drink'
  ]);
  const weaponCategories = ['Primary','Secondary','Melee','Temporary'];
  const vicodin = { id: 205, name: 'Vicodin', type: 'Drug', minimum: null };
  const inventoryCacheMs = 15 * 60 * 1000;
  const equipmentCacheMs = 30000;
  const pageSize = 250;

  function inventoryUrl(category, offset) {
    return base + 'user/inventory?cat=' + encodeURIComponent(category) + '&limit=' + pageSize + '&offset=' + offset;
  }

  function acceptsUrl(url) {
    if (['user/equipment','user/ammo','torn/items','torn/itemammo'].some(path => url === base + path)) return true;
    const match = /^https:\/\/api\.torn\.com\/v2\/user\/inventory\?cat=([A-Za-z%0-9]+)&limit=250&offset=(\d{1,8})$/.exec(url);
    if (!match) return false;
    try {
      const category = decodeURIComponent(match[1]);
      return inventoryCategories.has(category) && url === inventoryUrl(category, Number(match[2]));
    } catch { return false; }
  }

  function sources(item) {
    if (item.type === 'Ammo') return ['Ammo'];
    if (item.type === 'Armor') return ['Defensive'];
    if (item.type === 'Weapon') return weaponCategories;
    return inventoryCategories.has(item.type) ? [item.type] : [];
  }

  const itemKey = item => item.type === 'Ammo' ? 'ammo:' + item.id + ':' + item.variant : 'item:' + item.id;
  const count = value => Number.isSafeInteger(value) && value >= 0;
  const itemId = id => count(id) && id > 0;

  function loadoutSupplies(payload) {
    if (!Array.isArray(payload.equipment)) throw new Error('Could not read the equipped loadout.');
    const supplies = new Map();
    for (const item of payload.equipment) {
      if (item?.type === 'Temporary' && itemId(item.id) && typeof item.name === 'string') {
        supplies.set(itemKey(item),{id:item.id,type:'Temporary',name:item.name});
      }
      const ammo = item?.ammo;
      if (itemId(ammo?.id) && typeof ammo.name === 'string' && typeof ammo.type === 'string') {
        const entry = {id:ammo.id,type:'Ammo',variant:ammo.type,name:ammo.name + ' · ' + ammo.type};
        supplies.set(itemKey(entry),entry);
      }
    }
    return [...supplies.values()];
  }

  function visibleSupplies(tracked,equipped) {
    const saved = new Map(tracked.map(item => [itemKey(item),item]));
    const rows = equipped.map(item => {
      const key = itemKey(item);
      const preference = saved.get(key);
      saved.delete(key);
      return {...item,minimum:preference?.minimum ?? null,equipped:true,
        automaticOnly:!preference || preference.automaticOnly===true};
    });
    return [...rows,...[...saved.values()].filter(item => !item.automaticOnly)];
  }

  function inventoryTotals(rows, totals) {
    for (const row of rows) {
      if (!itemId(row?.id) || !count(row.amount) || typeof row.faction_owned !== 'boolean') {
        throw new Error('Torn returned incomplete stock data.');
      }
      if (!row.faction_owned) {
        const key = 'item:' + row.id;
        totals.set(key, (totals.get(key) || 0) + row.amount);
      }
    }
    return totals;
  }

  function ammoTotals(rows) {
    const totals = new Map();
    for (const row of rows) {
      if (!itemId(row?.id) || !Array.isArray(row.types)) throw new Error('Torn returned incomplete ammo data.');
      for (const type of row.types) {
        if (typeof type?.name !== 'string' || !count(type.quantity)) throw new Error('Torn returned incomplete ammo data.');
        totals.set(itemKey({type:'Ammo',id:row.id,variant:type.name}), type.quantity);
      }
    }
    return totals;
  }

  function catalogRows(payload, mode) {
    if (mode === 'Ammo') {
      if (!Array.isArray(payload.itemammo)) throw new Error('Could not load the ammo list.');
      return payload.itemammo.filter(row => itemId(row?.id) && typeof row.name === 'string' && Array.isArray(row.types))
        .flatMap(row => row.types.filter(variant => typeof variant === 'string')
          .map(variant => ({id:row.id,type:'Ammo',variant,name:row.name + ' · ' + variant})));
    }
    if (!Array.isArray(payload.items)) throw new Error('Could not load the item list.');
    return payload.items.filter(row => itemId(row?.id) && typeof row.name === 'string' && sources(row).length)
      .map(({id,type,name}) => ({id,type,name}));
  }

  async function readInventory(category, read) {
    const totals = new Map();
    let timestamp;
    let offset = 0;
    while (true) {
      const payload = await read(inventoryUrl(category, offset));
      const inventory = payload.inventory;
      const total = payload._metadata?.total;
      const next = payload._metadata?.links?.next;
      if (!Array.isArray(inventory?.items) || !count(inventory.timestamp) ||
          (timestamp !== undefined && inventory.timestamp !== timestamp)) {
        throw new Error('Torn stock changed while it was loading. Check again in a minute.');
      }
      timestamp = inventory.timestamp;
      inventoryTotals(inventory.items, totals);
      offset += inventory.items.length;
      if (count(total) ? offset >= total : next === null) return totals;
      if (!inventory.items.length || (next === undefined && !count(total))) {
        throw new Error('Torn did not return the full stock list.');
      }
    }
  }

  function create({request,getKey,isActive,getTracked,saveTracked,useLinks=()=>[]}) {
    const make = (tag, text) => {
      const node = document.createElement(tag);
      if (text !== undefined) node.textContent = text;
      return node;
    };
    const button = text => {
      const node = make('button', text);
      node.type = 'button';
      return node;
    };
    const panel = make('details');
    panel.className = 'ghost-war-supplies';
    panel.append(make('summary','War Supplies'));
    const list = make('ul');
    const reminder = make('p');
    reminder.className = 'ghost-prep-note';
    const status = make('p');
    status.className = 'ghost-prep-note';
    status.setAttribute('role','status');
    const refresh = button('Check stock');
    const manage = button('Add item');
    const actions = make('div');
    actions.className = 'ghost-supply-actions';
    actions.append(manage,refresh);
    const picker = make('div');
    picker.className = 'ghost-supply-picker';
    picker.hidden = true;
    const mode = make('select');
    mode.setAttribute('aria-label','Supply type');
    const itemsMode = make('option','Items');
    const ammoMode = make('option','Ammo');
    mode.append(itemsMode,ammoMode);
    const search = make('input');
    search.type = 'search';
    search.placeholder = 'Search by name';
    search.setAttribute('aria-label','Search supplies by name');
    const options = make('select');
    options.setAttribute('aria-label','Matching supply');
    const add = button('Track');
    picker.append(mode,search,options,add);
    panel.append(list,reminder,actions,picker,status);
    const saved = getTracked();
    let tracked = Array.isArray(saved) ? saved.filter(item =>
      itemId(item?.id) && typeof item.name === 'string' && sources(item).length &&
      (item.type !== 'Ammo' || typeof item.variant === 'string') && (item.minimum === null || count(item.minimum))) : [];
    let equipped = [], equippedAt = 0;
    const stock = new Map();
    const catalog = new Map();
    let keyUsed, rateLimitUntil = 0, checking = false, catalogRun = 0, choices = [], visibleRows = [];

    function quantity(item) {
      const keys = sources(item);
      if (!keys.every(key => stock.get(key)?.totals)) return null;
      return keys.reduce((total,key) => total + (stock.get(key).totals.get(itemKey(item)) || 0), 0);
    }

    function showQuantity(node,item) {
      const value = quantity(item);
      const shortage = value === null || item.minimum === null ? 0 : Math.max(0,item.minimum - value);
      node.textContent = value === null ? 'Stock unavailable' : value.toLocaleString() + ' on hand';
      if (shortage) node.textContent += ' · ' + shortage.toLocaleString() + ' short';
      node.dataset.short = String(shortage > 0);
    }

    function render() {
      list.replaceChildren();
      visibleRows = [];
      for (const item of visibleSupplies(tracked,equipped)) {
        const row = make('li');
        const label = make('div');
        label.className='ghost-supply-name';
        const image=root.ProfileIntelWarItems?.itemImage(document,item);
        if (image) label.append(image);
        const identity=make('div');
        identity.append(make('strong',item.name));
        label.append(identity);
        if (item.equipped) {
          const marker = make('small',item.type === 'Ammo' ? 'Equipped ammo' : 'Equipped throwable');
          marker.className = 'ghost-prep-note';
          identity.append(marker);
        }
        const value = make('span');
        showQuantity(value,item);
        const minimum = make('input');
        minimum.type = 'number';
        minimum.min = '0';
        minimum.step = '1';
        minimum.value = item.minimum ?? '';
        minimum.placeholder = 'Minimum';
        minimum.setAttribute('aria-label','Minimum to keep for ' + item.name);
        const thresholdValue = () => minimum.value === '' ? null : minimum.valueAsNumber;
        const validThreshold = value => !minimum.validity.badInput && (value === null || count(value));
        minimum.addEventListener('blur',() => {
          if (!validThreshold(thresholdValue())) minimum.value = item.minimum ?? '';
        });
        minimum.addEventListener('input',() => {
          const threshold = thresholdValue();
          if (!validThreshold(threshold) || threshold === item.minimum) return;
          const key = itemKey(item);
          const {id,type,name,variant,automaticOnly} = item;
          const updated = tracked.filter(entry => itemKey(entry) !== key);
          if (!automaticOnly || threshold !== null) updated.push({id,type,name,variant,automaticOnly,minimum:threshold});
          if (save(updated)) {
            item.minimum = threshold;
            showQuantity(value,item);
          } else minimum.value = item.minimum ?? '';
        });
        row.append(label,value,minimum);
        const itemActions=make('div');
        itemActions.className='ghost-supply-actions';
        itemActions.append(...useLinks(item));
        if (!item.automaticOnly) {
          const remove = button('Remove');
          remove.setAttribute('aria-label','Remove ' + item.name);
          remove.addEventListener('click',() => {
            const next = tracked.filter(entry => itemKey(entry) !== itemKey(item));
            if (item.equipped && item.minimum !== null) {
              const {id,type,name,variant,minimum} = item;
              next.push({id,type,name,variant,minimum,automaticOnly:true});
            }
            if (save(next)) render();
          });
          itemActions.append(remove);
        }
        if (itemActions.childElementCount) row.append(itemActions);
        list.append(row);
        visibleRows.push({item,value});
      }
      updateStock();
    }

    function updateStock() {
      for (const {item,value} of visibleRows) showQuantity(value,item);
      const available = quantity(vicodin);
      reminder.textContent = available > 0 ?
        'Vicodin on hand. Consider it before fighting if your drug cooldown is clear.' : '';
    }

    function save(next) {
      try { saveTracked(next); } catch {
        status.textContent = 'Could not save your supply list.';
        return false;
      }
      tracked = next;
      return true;
    }

    async function read(url,key) {
      if (!panel.open || !isActive() || getKey() !== key) throw new Error('Open War Supplies to check again.');
      if (Date.now() < rateLimitUntil) throw new Error('Torn\u2019s request limit was reached. Check again in a minute.');
      const {status,data} = await request({url,headers:{Accept:'application/json',Authorization:'ApiKey ' + key}}).promise;
      if (!panel.open || !isActive() || getKey() !== key) throw new Error('Open War Supplies to check again.');
      if (status === 429 || data?.error?.code === 5) {
        rateLimitUntil = Date.now() + 60000;
        throw new Error('Torn\u2019s request limit was reached. Check again in a minute.');
      }
      if (status !== 200 || !data || data.error) throw new Error('Torn stock is unavailable. Check your key permissions or try again later.');
      return data;
    }

    function syncKey(key) {
      if (keyUsed !== key) {
        keyUsed = key;
        stock.clear();
        equipped = [];
        equippedAt = 0;
        render();
      }
    }

    async function checkStock() {
      if (checking || !panel.open || !isActive()) return;
      const key = getKey();
      syncKey(key);
      if (!key) {
        render();
        status.textContent = 'Save your Torn key in GHOST Settings to check stock.';
        return;
      }
      if (Date.now() < rateLimitUntil) {
        status.textContent = 'Torn\u2019s request limit was reached. Check again in a minute.';
        return;
      }
      checking = refresh.disabled = add.disabled = true;
      status.textContent = 'Checking stock…';
      try {
        let message = '';
        if (!equippedAt || Date.now() - equippedAt >= equipmentCacheMs) {
          let loaded = [];
          try {
            loaded = loadoutSupplies(await read(base + 'user/equipment',key));
            equippedAt = Date.now();
          } catch (error) {
            if (!panel.open || !isActive() || getKey() !== key) throw error;
            message = Date.now() < rateLimitUntil ? error.message : 'Equipped loadout unavailable. Check your Torn equipment permission.';
          }
          if (JSON.stringify(loaded) !== JSON.stringify(equipped)) {
            equipped = loaded;
            render();
          }
          if (Date.now() < rateLimitUntil) throw new Error('Torn\u2019s request limit was reached. Check again in a minute.');
        }
        const categories = new Set([...visibleSupplies(tracked,equipped),vicodin].flatMap(sources));
        for (const category of categories) {
          const previous = stock.get(category);
          const now = Date.now();
          if (previous && now - previous.at < (previous.totals ? inventoryCacheMs : 60000)) {
            if (!previous.totals) message ||= previous.message;
            continue;
          }
          try {
            const totals = category === 'Ammo' ?
              ammoTotals((await read(base + 'user/ammo',key)).ammo) :
              await readInventory(category,url => read(url,key));
            stock.set(category,{at:now,totals});
          } catch (error) {
            if (!panel.open || !isActive() || getKey() !== key || Date.now() < rateLimitUntil) throw error;
            stock.set(category,{at:now,message:error.message});
            message ||= error.message;
          }
        }
        status.textContent = message || 'Torn inventory can be up to 15 minutes old.';
      } catch (error) {
        status.textContent = error.message;
      } finally {
        syncKey(getKey());
        checking = refresh.disabled = false;
        add.disabled = !choices.length;
        updateStock();
      }
    }

    function filterChoices() {
      const query = search.value.trim().toLowerCase();
      const used = new Set(tracked.filter(item => !item.automaticOnly).map(itemKey));
      choices = query ? (catalog.get(mode.value) || [])
        .filter(item => item.name.toLowerCase().includes(query) && !used.has(itemKey(item))).slice(0,25) : [];
      options.replaceChildren();
      if (!choices.length) options.append(make('option',query ? 'No matches' : 'Search to find a supply'));
      choices.forEach((item,index) => {
        const option = make('option',item.name);
        option.value = String(index);
        options.append(option);
      });
      add.disabled = checking || !choices.length;
    }

    async function loadCatalog() {
      const selected = mode.value;
      const key = getKey();
      const run = ++catalogRun;
      if (catalog.has(selected)) { filterChoices(); return; }
      if (!key) {
        status.textContent = 'Save your Torn key in GHOST Settings to find supplies.';
        return;
      }
      options.replaceChildren(make('option','Loading…'));
      add.disabled = true;
      try {
        const path = selected === 'Ammo' ? 'torn/itemammo' : 'torn/items';
        const rows = catalogRows(await read(base + path,key), selected);
        catalog.set(selected,rows.sort((a,b) => a.name.localeCompare(b.name)));
      } catch (error) {
        if (run === catalogRun) status.textContent = error.message;
      }
      if (run === catalogRun) filterChoices();
    }

    panel.addEventListener('toggle',() => { if (panel.open) void checkStock(); });
    refresh.addEventListener('click',checkStock);
    manage.addEventListener('click',() => {
      picker.hidden = !picker.hidden;
      if (!picker.hidden) {
        void loadCatalog();
        search.focus();
      }
    });
    search.addEventListener('input',filterChoices);
    mode.addEventListener('change',loadCatalog);
    add.addEventListener('click',() => {
      const item = choices[Number(options.value)];
      if (!item) return;
      const key = itemKey(item);
      const previous = tracked.find(entry => itemKey(entry) === key);
      const next = tracked.filter(entry => itemKey(entry) !== key);
      if (!save([...next,{...item,minimum:previous?.minimum ?? null}])) return;
      picker.hidden = true;
      filterChoices();
      render();
      manage.focus();
      void checkStock();
    });
    render();
    panel.refreshStock=checkStock;
    return panel;
  }

  const api = {acceptsUrl,readInventory,ammoTotals,catalogRows,loadoutSupplies,visibleSupplies,create};
  root.ProfileIntelWarSupplies = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);

(function (root) {
  'use strict';

  const categories = new Map([
    ['Drug','Drugs'],['Medical','Medical'],['Energy Drink','Energy Drinks'],
    ['Alcohol','Alcohol'],['Candy','Candy'],['Booster','Boosters'],['Supply Pack','Supply Packs']
  ]);
  const factionTabs=new Map([
    ['Drug','drugs'],['Medical','medical'],['Booster','boosters'],
    ['Alcohol','consumables'],['Candy','consumables'],['Energy Drink','consumables']
  ]);
  const factionTab=item=>factionTabs.get(item.type);
  const categoryHashes = new Map([['Drug','#drugs-items'],['Medical','#medical-items']]);

  function consumable(item) {
    if (!Number.isSafeInteger(item?.id) || item.id < 1 ||
        typeof item.name !== 'string' || !item.name.trim() || !categories.has(item.type)) return null;
    return {id:item.id,name:item.name,type:item.type};
  }

  const categoryHash = item => categoryHashes.get(item.type) || '';

  function enabled(node,visible) {
    return visible(node) && !node.disabled && !node.closest('[inert],[aria-disabled="true"],.disabled,fieldset:disabled');
  }

  function itemImage(document,item) {
    if (!Number.isSafeInteger(item?.id) || item.id<1 || item.type==='Ammo') return null;
    const img=document.createElement('img');
    img.className='ghost-item-image';
    img.alt='';
    img.loading='lazy';
    img.referrerPolicy='no-referrer';
    img.src='https://www.torn.com/images/items/'+item.id+'/large.png';
    img.addEventListener('error',()=>{img.hidden=true;},{once:true});
    return img;
  }

  function inventoryRow(document,item,visible) {
    const id='[data-item="' + item.id + '"]';
    const lists='ul.items-cont,ul.itemsList';
    const nativeTab='ul.items-cont.tab-menu-cont[aria-expanded="true"]';
    const matches=[...document.querySelectorAll(
      'ul.items-cont li'+id+', ul.itemsList li'+id+', #category-wrap li'+id+'[data-category]'
    )].filter(visible).filter(row=>row.closest(lists)?.getAttribute('aria-expanded')!=='false');
    const active=matches.filter(row=>row.closest(nativeTab));
    if (active.length) return active.length===1?active[0]:null;
    if (matches.length===1) return matches[0];

    // Some inventory layouts put the item ID on the image instead of the row.
    // Only use it inside Torn\u2019s open item list, and require the exact item name too.
    const expectedName=item.name.toLowerCase();
    const imagePath='/images/items/'+item.id+'/';
    const byImage=[...document.querySelectorAll(nativeTab+' > li')].filter(row=>{
      if (!visible(row) || row.dataset.item && row.dataset.item!==String(item.id)) return false;
      const image=row.querySelector('img[src*="'+imagePath+'"]');
      if (!image) return false;
      const title=row.querySelector('.title-wrap .name, .title-wrap .t-overflow, .name-wrap .name, .item-name');
      const name=title?.textContent ?? image.alt;
      return name?.trim().replace(/\s*[x×]\s*[\d,]+$/i,'').toLowerCase()===expectedName;
    });
    return byImage.length===1?byImage[0]:null;
  }

  function rowQuantity(row) {
    const displayed=row?.querySelector?.('.title-wrap .item-amount, .name-wrap .qty, .item-amount.qty');
    for (const value of [displayed?.textContent,row?.dataset.qty,row?.dataset.amount]) {
      const amount=value?.trim().replace(/^[x×]\s*/i,'');
      if (!/^\d+(?:,\d{3})*$/.test(amount??'')) continue;
      const count=Number(amount.replaceAll(',',''));
      if (Number.isSafeInteger(count)) return count;
    }
    return null;
  }

  function nativeQuantity(document,item,visible) {
    return rowQuantity(inventoryRow(document,item,visible));
  }

  function travelBlocked(container) {
    return /this area is unavailable while you(?:['\u2019]re| are) (?:traveling|travelling|abroad)\b/i.test(container?.textContent||'');
  }

  function itemUse(row,item,visible) {
    if (!row || rowQuantity(row)===0) return null;
    const interactive='button,a,[role="button"]';
    const useOptions=[...row.querySelectorAll('.option-use,[data-action="use"],a.use,button.use')];
    if (useOptions.length) {
      const targets=new Set(useOptions.flatMap(option=>{
        if (option.matches(interactive)) return enabled(option,visible)?[option]:[];
        const children=[...option.querySelectorAll(interactive)];
        return (children.length?children:[option]).filter(control=>enabled(control,visible));
      }));
      return targets.size===1?[...targets][0]:null;
    }
    const actions=[...row.querySelectorAll(interactive)].filter(control=>{
      if (!enabled(control,visible)) return false;
      const labels=[control.getAttribute('aria-label'),control.title,control.textContent];
      return labels.some(label=>{
        const name=label?.trim().toLowerCase();
        return name==='use' || name==='use '+item.name.toLowerCase() || name==='use another' || name==='use item';
      });
    });
    return actions.length===1?actions[0]:null;
  }

  function factionUse(row,item,visible) {
    if (!row) return null;
    const labels=['use from faction','use another from faction','use '+item.name.toLowerCase()+' from faction'];
    const actions=[...row.querySelectorAll('button,a,[role="button"]')].filter(control=>
      enabled(control,visible) && [control.getAttribute('aria-label'),control.textContent].some(
        label=>labels.includes(label?.trim().toLowerCase().replace(/\s+/g,' '))));
    return actions.length===1?actions[0]:null;
  }

  function itemMenu(row,visible) {
    if (!row || rowQuantity(row)===0) return null;
    const controls=[...row.querySelectorAll('.show-option-icon')].filter(control=>
      enabled(control,visible) && control.getAttribute('aria-expanded')!=='true');
    return controls.length===1?controls[0]:null;
  }

  function itemsUseUrl(document) {
    const location=document.location;
    if (location?.origin!=='https://www.torn.com' || location.pathname!=='/item.php') return null;
    const token=/(?:^|; *)rfc_v=([A-Za-z0-9_-]+)(?=;|$)/.exec(document.cookie)?.[1];
    if (!token) return null;
    const url=new URL('/item.php',location.origin);
    url.searchParams.set('rfcv',token);
    return url;
  }

  async function useFromItems(document,url,item,fromFaction) {
    const id=String(item.id);
    const body=new URLSearchParams({step:'useItem',itemID:id});
    if (fromFaction) body.set('fac','1');
    else body.set('id',id);
    // Bind fetch to the Items window. A userscript sandbox can expose the
    // browser method on its own global object without being a valid receiver.
    const page=document.defaultView;
    const options={
      method:'POST',
      credentials:'same-origin',
      redirect:'manual',
      signal:root.AbortSignal?.timeout?.(12000),
      headers:{
        'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8',
        'X-Requested-With':'XMLHttpRequest'
      },
      body:body.toString()
    };
    const result=await (typeof page?.fetch==='function'?page.fetch(url.href,options):fetch(url.href,options));
    if (result.type==='opaqueredirect' || result.status>=300 && result.status<400) {
      return {success:false,notice:'Torn redirected the item request. Reload Items and check your stock.'};
    }
    if (result.status===401 || result.status===403) {
      return {success:false,notice:'Torn blocked Quick Items. Use the checkmark beside the item, or reload Items and try again.'};
    }
    if (!result.ok) {
      return {success:false,notice:'Torn returned an error ('+result.status+'). Check your stock before trying again.'};
    }
    const reply=await result.json().catch(()=>null);
    if (typeof reply?.success!=='boolean') {
      return {success:false,notice:'Torn did not send an item result. Check your stock before using it again.'};
    }
    return reply;
  }

  function categoryControl(document,item,visible) {
    const activeList = [...document.querySelectorAll('ul.items-cont[aria-expanded="true"]')].some(list =>
      visible(list) && (list.dataset.type === item.type || list.dataset.category === item.type ||
        list.id && '#' + list.id === categoryHash(item) ||
        list.querySelector('li[data-category="' + item.type + '"]')));
    if (activeList) return null;
    const type='[data-type="' + item.type + '"]';
    const tabs = [...document.querySelectorAll('#categoriesList > li'+type+', #categoriesItem'+type)]
      .filter(tab => enabled(tab,visible) && tab.getAttribute('aria-selected') !== 'true' &&
        tab.getAttribute('aria-expanded') !== 'true' && !tab.classList.contains('active'));
    return tabs.length === 1 ? tabs[0] : null;
  }

  function itemAction(document,item,visible,row,quantity,useUrl) {
    const use=itemUse(row,item,visible);
    if (row && quantity===0) return {label:'Out of stock'};
    if (use) return {label:'Use',control:use,scroll:use};
    if (!row && useUrl && factionTab(item)) return {label:'Use',url:useUrl};
    if ((rowQuantity(row)??quantity)===0) return {label:'Out of stock'};
    const menu=itemMenu(row,visible);
    if (menu) return {label:'Show options',control:menu,scroll:menu};
    const category=categoryControl(document,item,visible);
    if (category) return {label:'Open tab',control:category};
    if (row) return {label:'Find item',scroll:row};
    const inventory=document.querySelector?.('#category-wrap');
    return inventory?{label:'Find in Items',scroll:inventory}:{label:'Use not shown'};
  }

  function createPanel({document,card,header,selected,back,visible,isActive,request,getKey,getPinned,savePinned}) {
    const make=(tag,text)=>{
      const node=document.createElement(tag);
      if (text!==undefined) node.textContent=text;
      return node;
    };
    const makeButton=text=>{
      const node=make('button',text);
      node.type='button';
      return node;
    };

    const controls=make('div'); controls.className='ghost-prep-actions';
    const add=makeButton('Add item');
    const edit=makeButton('Edit');
    controls.append(add,edit);
    if (back) controls.append(back);
    header.append(controls);
    const grid=make('div'); grid.className='ghost-quick-grid';
    const hint=make('p'); hint.className='ghost-prep-note';
    const picker=make('div'); picker.className='ghost-supply-picker'; picker.hidden=true;
    const search=make('input'); search.type='search'; search.placeholder='Find a consumable';
    search.setAttribute('aria-label','Find a consumable');
    const options=make('select'); options.setAttribute('aria-label','Matching item');
    const pin=makeButton('Pin item');
    const pinSelected=makeButton('Pin selected item');
    pinSelected.hidden=!selected;
    picker.append(search,options,pin,pinSelected);
    const feedback=make('p'); feedback.className='ghost-prep-note';
    feedback.setAttribute('role','status');
    card.append(grid,hint,picker,feedback);

    const saved=getPinned();
    let pinned=Array.isArray(saved)?saved.map(consumable).filter(Boolean):[];
    let rows=[], catalog=[], choices=[], container, editing=false, loadingCatalog=false;
    let nativeAttempt=null;
    let catalogReady=false, stockStarted=false, stockKey, rateLimitUntil=0, usingItem=false;
    const stock=new Map();
    const confirmedStock=new Map();
    const queued=new Set();
    const list=()=>selected&&!pinned.some(item=>item.id===selected.id)?[selected,...pinned]:pinned;
    const supplyApi=root.ProfileIntelWarSupplies;

    function persist(next) {
      try { savePinned(next); } catch {
        feedback.textContent='Could not save your quick items.';
        return false;
      }
      pinned=next;
      return true;
    }

    function stockCount(item,row) {
      const nativeCount=rowQuantity(row);
      if (nativeCount!==null) {
        if (confirmedStock.has(item.id)) confirmedStock.set(item.id,nativeCount);
        return nativeCount;
      }
      if (confirmedStock.has(item.id)) return confirmedStock.get(item.id);
      const totals=stock.get(item.type);
      return totals?totals.get('item:'+item.id)??0:null;
    }

    async function submitUse(url,item,fromFaction,quantity) {
      usingItem=true;
      nativeAttempt=null;
      feedback.textContent='Using '+item.name+'…';
      refreshView();
      try {
        // One manual click sends one request to the Items page. Never retry a use or change its source.
        const reply=await useFromItems(document,url,item,fromFaction);
        if (reply.success && !fromFaction) {
          const changes=reply.items?.itemDisappear;
          const removed=Array.isArray(changes)?changes.find(change=>Number(change?.ID)===item.id)?.qty:null;
          const count=Number(removed);
          const spent=Number.isSafeInteger(count) && count>0?count:1;
          confirmedStock.set(item.id,quantity===null?null:Math.max(0,quantity-spent));
        }
        const message=document.createElement('template');
        if (typeof reply.text==='string') message.innerHTML=reply.text.replace(/<br\s*\/?\s*>/gi,' ');
        const summary=message.content?.textContent?.replace(/\s+/g,' ').trim().slice(0,350);
        feedback.textContent=summary || reply.notice || (reply.success?'Used '+item.name+'.':'Torn did not allow this item use.');
      } catch (error) {
        feedback.textContent=error?.name==='TimeoutError'
          ? 'Torn took too long to answer. Check your stock before trying again.'
          : 'The browser could not complete the item request. Check your stock before trying again.';
      } finally {
        usingItem=false;
        refreshView();
      }
    }

    function nativeItemReply(row) {
      const response=row.querySelector?.('.action-wrap.use-act p');
      return response && visible(response)?response.textContent.trim().slice(0,350):'';
    }

    function activateNativeUse(row,control,item) {
      nativeAttempt={row,item,count:rowQuantity(row),reply:nativeItemReply(row)};
      feedback.textContent='Check Torn\u2019s result beside '+item.name+'.';
      control.scrollIntoView?.({block:'center'});
      control.click();
      refreshView();
    }

    function readNativeUseResult() {
      if (!nativeAttempt) return;
      const {row,item,count,reply}=nativeAttempt;
      if (!isActive() || !visible(row)) {
        nativeAttempt=null;
        return;
      }
      const result=nativeItemReply(row);
      const remaining=rowQuantity(row);
      if (result && result!==reply) feedback.textContent=result;
      else if (remaining!==null && count!==null && remaining<count) feedback.textContent='Used '+item.name+'.';
      else return;
      nativeAttempt=null;
    }

    function renderGrid() {
      grid.replaceChildren();
      rows=list().map(item=>{
        const tile=make('div'); tile.className='ghost-quick-tile';
        const button=makeButton();
        button.className='ghost-item-tile';
        const image=itemImage(document,item);
        if (image) button.append(image);
        const name=make('span',item.name); name.className='ghost-quick-name';
        const amount=make('strong','—'); amount.className='ghost-quick-stock';
        const label=make('span'); label.className='ghost-quick-action';
        const detail=make('span'); detail.className='ghost-quick-detail';
        detail.append(amount,label);
        button.append(name,detail);
        button.addEventListener('click',event=>{
          if (!event.isTrusted || event.detail>1 || !isActive() || usingItem) return;
          if (editing) {
            if (persist(pinned.filter(pin=>pin.id!==item.id))) renderGrid();
          } else if (!travelBlocked(container)) {
            const row=inventoryRow(document,item,visible);
            const quantity=stockCount(item,row);
            const action=itemAction(document,item,visible,row,quantity,itemsUseUrl(document));
            if (action.url) void submitUse(action.url,item,false,quantity);
            else if (row && action.control && action.label==='Use') activateNativeUse(row,action.control,item);
            else {
              action.scroll?.scrollIntoView?.({block:'center'});
              action.control?.click();
            }
          }
        });
        const faction=makeButton('Use faction item'); faction.className='ghost-quick-faction';
        faction.setAttribute('aria-label','Use '+item.name+' from faction');
        faction.hidden=true;
        faction.addEventListener('click',event=>{
          if (!event.isTrusted || event.detail>1 || !isActive() || usingItem || editing || travelBlocked(container)) return;
          const control=factionUse(inventoryRow(document,item,visible),item,visible);
          if (control) {
            control.scrollIntoView?.({block:'center'});
            control.click();
          } else {
            const url=itemsUseUrl(document);
            if (url && factionTab(item)) void submitUse(url,item,true,null);
          }
        });
        tile.append(button,faction);
        grid.append(tile);
        return {item,button,amount,label,faction};
      });
      pinSelected.hidden=!selected||pinned.some(item=>item.id===selected.id);
      edit.hidden=!pinned.length;
      if (edit.hidden) editing=false;
      edit.textContent=editing?'Done':'Edit';
      refreshView();
    }

    function refreshView() {
      readNativeUseResult();
      const blocked=travelBlocked(container);
      const useUrl=!blocked && itemsUseUrl(document);
      for (const {item,button,amount,label,faction} of rows) {
        const row=inventoryRow(document,item,visible);
        const quantity=stockCount(item,row);
        amount.textContent=quantity===null?'—':quantity.toLocaleString();
        const action=blocked?{label:'Unavailable'}:itemAction(document,item,visible,row,quantity,useUrl);
        const caption=editing?'Remove':action.label;
        button.disabled=usingItem || (editing?!pinned.some(pin=>pin.id===item.id):!action.control&&!action.scroll&&!action.url);
        label.textContent=caption;
        button.setAttribute('aria-label',caption+' '+item.name+(quantity===null?', stock unavailable':', '+quantity+' on hand'));
        button.title=caption+' · '+item.name;
        button.dataset.remove=String(editing && !button.disabled);
        faction.hidden=editing || blocked || !(useUrl && factionTab(item)) && !factionUse(row,item,visible);
        faction.disabled=usingItem;
      }
      hint.textContent=blocked?'Torn\u2019s Items page is unavailable while traveling.':
        editing?'Choose a pinned item to remove it.':
        rows.length?'':'Pin a consumable to keep it here.';
    }

    async function read(url,key) {
      if (!isActive() || getKey()!==key || Date.now()<rateLimitUntil) throw new Error('Check again in a minute.');
      const {status,data}=await request({url,headers:{Accept:'application/json',Authorization:'ApiKey '+key}}).promise;
      if (!isActive() || getKey()!==key) throw new Error('Open Items to check again.');
      if (status===429 || data?.error?.code===5) {
        rateLimitUntil=Date.now()+60000;
        throw new Error('Torn\u2019s request limit was reached. Check again in a minute.');
      }
      if (status!==200 || !data || data.error) throw new Error('Torn data is unavailable. Check your key or try again.');
      return data;
    }

    async function loadStock() {
      const key=getKey();
      if (stockKey!==key) {
        stockKey=key;
        stock.clear();
      }
      if (!key || !supplyApi || !isActive() || Date.now()<rateLimitUntil) return;
      for (const item of list()) {
        if (nativeQuantity(document,item,visible)!==null || stock.has(item.type) || queued.has(item.type)) continue;
        queued.add(item.type);
        try {
          const totals=await supplyApi.readInventory(item.type,url=>read(url,key));
          if (getKey()===key) stock.set(item.type,totals);
        } catch {
          if (getKey()===key && isActive()) stock.set(item.type,null);
        } finally { queued.delete(item.type); }
      }
      refreshView();
    }

    function filterChoices() {
      const query=search.value.trim().toLowerCase();
      const pinnedIds=new Set(pinned.map(item=>item.id));
      choices=query?catalog.filter(item=>item.name.toLowerCase().includes(query)&&!pinnedIds.has(item.id)).slice(0,25):[];
      options.replaceChildren();
      if (!choices.length) options.append(make('option',query&&catalogReady?'No matches':'Choose an item'));
      choices.forEach((item,index)=>{
        const option=make('option',item.name); option.value=String(index); options.append(option);
      });
      pin.disabled=!choices.length;
    }

    async function loadCatalog() {
      if (catalogReady || loadingCatalog || !supplyApi) return;
      const key=getKey();
      if (!key) {
        feedback.textContent='Save your Torn key in GHOST Settings to search for items.';
        return;
      }
      loadingCatalog=true;
      feedback.textContent='Loading items…';
      try {
        const result=await read('https://api.torn.com/v2/torn/items',key);
        catalog=supplyApi.catalogRows(result,'Items').map(consumable).filter(Boolean)
          .sort((a,b)=>a.name.localeCompare(b.name));
        catalogReady=true;
        feedback.textContent='';
      } catch (error) { feedback.textContent=error.message; }
      finally {
        loadingCatalog=false;
        filterChoices();
      }
    }

    function addPin(item) {
      if (!item || pinned.some(pin=>pin.id===item.id) || !persist([...pinned,item])) return;
      picker.hidden=true;
      renderGrid();
      add.focus();
      void loadStock();
    }

    edit.addEventListener('click',()=>{editing=!editing;renderGrid();});
    add.addEventListener('click',()=>{
      picker.hidden=!picker.hidden;
      if (!picker.hidden) {
        filterChoices();
        search.focus();
        void loadCatalog();
      }
    });
    search.addEventListener('input',filterChoices);
    pin.addEventListener('click',()=>addPin(choices[Number(options.value)]));
    pinSelected.addEventListener('click',()=>addPin(selected));
    renderGrid();
    return {
      update(nextContainer,keepSelection){
        container=nextContainer;
        if (selected && !keepSelection) {
          selected=null;
          renderGrid();
        } else refreshView();
        if (!stockStarted && isActive()) {
          stockStarted=true;
          void loadStock();
        }
      }
    };
  }

  const api = {consumable,factionTab,categoryHash,itemImage,nativeQuantity,travelBlocked,itemUse,itemMenu,createPanel};
  root.ProfileIntelWarItems = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);

(function(root){
  'use strict';

  const validId=value=>Number.isSafeInteger(value)&&value>0&&value<10000000000;
  const text=value=>typeof value==='string'?value.trim():'';
  const count=value=>Number.isSafeInteger(value)&&value>=0?value:null;
  const cacheAge=5*60*1000;

  function profileId(href) {
    let url;
    try { url=new URL(href); } catch { return null; }
    if (url.origin!=='https://www.torn.com'||url.pathname!=='/factions.php') return null;
    const ids=url.searchParams.getAll('ID');
    if (url.searchParams.get('step')!=='profile'||ids.length!==1||! /^[1-9]\d{0,9}$/.test(ids[0])) return null;
    return Number(ids[0]);
  }

  function matchup(payload,factionId=null) {
    const war=payload?.wars?.ranked;
    const sides=war?.factions;
    if (!Number.isSafeInteger(war?.start)||war.start<1||war.end>0||war.winner>0||
        !Array.isArray(sides)||sides.length!==2||!sides.every(side=>validId(side?.id))||
        sides[0].id===sides[1].id||(factionId&&!sides.some(side=>side.id===factionId))) return null;
    return sides.map(({id,name})=>({id,name:text(name)||'Faction '+id}));
  }

  function factionSummary(payload,id) {
    const basic=payload?.basic;
    if (basic?.id!==id) return null;
    const members=Array.isArray(payload.members)?payload.members:[];
    function leader(userId) {
      if (!validId(userId)) return null;
      const member=members.find(entry=>entry?.id===userId);
      return {id:userId,name:text(member?.name)||'Player '+userId};
    }
    return {
      members:count(basic.members),wins:count(basic.rank?.wins),chain:count(basic.best_chain),
      age:count(basic.days_old),leader:leader(basic.leader_id),coLeader:leader(basic.co_leader_id)
    };
  }

  function latestWar(payload,id,now=Math.floor(Date.now()/1000)) {
    if (!Array.isArray(payload?.rankedwars)) throw new Error('Invalid ranked war history');
    const completed=payload.rankedwars.filter(war=>
      validId(war?.id)&&validId(war.start)&&validId(war.end)&&war.end>war.start&&war.end<=now&&
      Array.isArray(war.factions)&&war.factions.length===2&&
      war.factions.filter(side=>side?.id===id).length===1
    ).sort((a,b)=>b.end-a.end);
    const war=completed[0];
    if (!war) return null;
    const side=war.factions.find(entry=>entry?.id===id);
    const rival=war.factions.find(entry=>entry?.id!==id);
    if (!validId(rival?.id)) throw new Error('Invalid historical opponent');
    return {
      id:war.id,start:war.start,end:war.end,rival:text(rival.name)||'Faction '+rival.id,
      result:war.winner===id?'Win':war.winner===rival.id?'Loss':'Result unavailable',
      score:count(side.score),rivalScore:count(rival.score)
    };
  }

  function hitters(payload,war,id) {
    const report=payload?.rankedwarreport;
    if (report?.id!==war.id||report.start!==war.start||report.end!==war.end||!Array.isArray(report.factions)) return null;
    const side=report.factions.find(entry=>entry?.id===id);
    if (!Array.isArray(side?.members)) return null;
    const seen=new Set();
    const scored=[];
    for (const member of side.members) {
      if (!validId(member?.id)||seen.has(member.id)||count(member.attacks)==null||
          !Number.isFinite(member.score)||member.score<0) return null;
      seen.add(member.id);
      if (member.score>0) scored.push({id:member.id,name:text(member.name)||'Player '+member.id,
        hits:member.attacks,points:member.score});
    }
    scored.sort((a,b)=>b.points-a.points||b.hits-a.hits||a.id-b.id);
    return {scored:scored.length,total:seen.size,top:scored.slice(0,3)};
  }

  function bestWarChain(payload,war) {
    if (!Array.isArray(payload?.chains)) return null;
    const found=payload.chains.reduce((best,chain)=>{
      if (!validId(chain?.start)||!validId(chain.end)||chain.end<chain.start||
          chain.start<war.start||chain.end>war.end||count(chain.chain)==null) return best;
      return Math.max(best,chain.chain);
    },0);
    return {hits:found,partial:!!payload._metadata?.links?.next};
  }

  const heavyHitterTotal=25000000;
  function strengthSummary(ids,lookup) {
    const unique=[...new Set(ids)];
    const values=unique.map(id=>lookup(id)?.total)
      .filter(score=>Number.isSafeInteger(score)&&score>0).sort((a,b)=>a-b);
    const middle=Math.floor(values.length/2);
    const typical=values.length===0?null:values.length%2?values[middle]:
      (values[middle-1]+values[middle])/2;
    return {typical,heavy:values.length?values.filter(total=>total>=heavyHitterTotal).length:null,
      covered:values.length,total:unique.length};
  }

  function create({document,getPage,getKey,isActive,loadMatch,read,getScouterKey,scouter,warPlan,chainAlert,
    initialOpen=false,firstTab,layoutFields=[],savePreference,remember=()=>{}}) {
    const make=(tag,label)=>{
      const node=document.createElement(tag);
      if (label!==undefined) node.textContent=label;
      return node;
    };
    const panel=make('details');
    panel.className='ghost-faction-panel';
    panel.open=initialOpen;
    const header=make('summary'); header.className='ghost-faction-header';
    const title=make('span','Faction tools'); title.className='ghost-faction-header-title';
    header.append(title);
    if (warPlan) header.append(" ",warPlan.watchStatus);
    if (chainAlert) header.append(" ",chainAlert.badge);
    const content=make('div'); content.className='ghost-faction-content';
    panel.append(header,content);
    const navigation=make('div'); navigation.className='ghost-faction-navigation';
    const tabList=make('div');
    tabList.setAttribute('role','tablist');
    tabList.setAttribute('aria-label','GHOST faction views');
    navigation.append(tabList);
    content.append(navigation);

    const views=[['faction','Faction'],['plan','War terms'],['chain','Chain'],['settings','Settings']].map(([name,label])=>{
      const id='ghost-war-'+name;
      const tab=make('button',label);
      tab.type='button';
      tab.id=id+'-tab';
      tab.setAttribute('role','tab');
      tab.setAttribute('aria-controls',id);
      const view=make('div');
      view.id=id;
      view.setAttribute('role','tabpanel');
      view.setAttribute('aria-labelledby',tab.id);
      view.tabIndex=0;
      tabList.append(tab);
      content.append(view);
      return {name,tab,view};
    });
    const [faction,plan,chainView,settings]=views;
    settings.view.className='intel ghost-war-settings';
    const note=make('p','Applies next time you open the war page.');
    note.className='ghost-prep-note';
    note.setAttribute('role','status');
    for (const {label,name,choices,value} of layoutFields) {
      const field=make('label',label);
      const select=make('select');
      for (const [choice,text] of choices) {
        const option=make('option',text);
        option.value=choice;
        select.append(option);
      }
      select.value=value;
      let saved=value;
      select.addEventListener('change',()=>{
        if (savePreference(name,select.value)) {
          saved=select.value;
          note.textContent='Saved for next time you open the war page.';
        } else {
          select.value=saved;
          note.textContent='Couldn\u2019t save this setting. Try again.';
        }
      });
      field.append(select);
      settings.view.append(field);
    }
    settings.view.append(note);
    if (warPlan) plan.view.append(warPlan.panel);
    if (chainAlert) chainView.view.append(chainAlert.panel);
    faction.view.className='intel ghost-faction-compare';
    const status=make('p'); status.className='ghost-prep-note';
    status.setAttribute('role','status');
    const scout=make('div'); scout.className='ghost-scout'; scout.hidden=true;
    const names=make('h3');
    const metrics=make('dl'); metrics.className='ghost-scout-metrics';
    function metric(label) {
      const group=make('div'), heading=make('dt',label), value=make('dd','—'), note=make('small');
      group.append(heading,value,note);
      metrics.append(group);
      return {value,note};
    }
    const last=metric('Last ranked war'), chain=metric('Best chain');
    const strength=make('div'); strength.className='ghost-scout-strength';
    const strengthTitle=make('h4','Faction strength');
    const strengthNote=make('small');
    strengthNote.setAttribute('role','status');
    const strengthTable=make('table'); strengthTable.hidden=true;
    strengthTable.setAttribute('aria-label','Faction strength');
    const strengthHead=make('thead'), strengthHeader=make('tr');
    for (const label of ['Estimated total stats','Ours','Theirs']) {
      const heading=make('th',label);
      heading.scope='col';
      strengthHeader.append(heading);
    }
    strengthHead.append(strengthHeader);
    const strengthRows=make('tbody');
    strengthTable.append(strengthHead,strengthRows);
    strength.append(strengthTitle,strengthNote,strengthTable);
    const top=make('div'); top.className='ghost-scout-top';
    const topTitle=make('h4','Top hitters');
    const topRows=make('ol');
    const topNote=make('small');
    top.append(topTitle,topRows,topNote);
    const basic=make('details'); basic.className='ghost-scout-basic';
    const table=make('table');
    table.hidden=true;
    table.setAttribute('aria-label','Faction comparison');
    basic.append(make('summary','Faction details'),table);
    basic.hidden=true;
    scout.append(names,metrics,strength,top,basic);
    const retry=make('button','Retry'); retry.type='button'; retry.hidden=true;
    faction.view.append(status,scout,retry);

    const factionMetrics=[
      ['Members','members'],['Ranked war wins','wins'],['Best chain','chain'],
      ['Faction age','age'],['Leader','leader'],['Co-leader','coLeader']
    ];
    const cache=new Map();
    let scope,lastLoad=0,busy=false;
    const numeric=value=>value==null?'—':value.toLocaleString();
    function cached(path,key,page) {
      const hit=cache.get(path);
      if (hit&&Date.now()-hit.at<cacheAge) return hit.promise;
      const promise=read(path,key,page);
      cache.set(path,{at:Date.now(),promise});
      void promise.catch(()=>{if(cache.get(path)?.promise===promise) cache.delete(path);});
      return promise;
    }
    function player(cell,value) {
      if (!value) { cell.textContent='—';return; }
      const link=make('a',value.name);
      link.href='/profiles.php?XID='+value.id;
      cell.append(link);
    }
    function show(sides,results) {
      const head=make('thead'), headings=make('tr');
      const metricHeading=make('th',''); metricHeading.scope='col';
      metricHeading.setAttribute('aria-label','Faction details');
      headings.append(metricHeading);
      for (const side of sides) {
        const heading=make('th'); heading.scope='col';
        const link=make('a',side.name);
        link.href='/factions.php?step=profile&ID='+side.id;
        heading.append(link); headings.append(heading);
      }
      head.append(headings);
      const rows=make('tbody');
      for (const [label,key] of factionMetrics) {
        const row=make('tr'), heading=make('th',label);
        heading.scope='row';
        row.append(heading);
        sides.forEach((side,index)=>{
          const cell=make('td');
          const value=results[index]?.[key];
          if (key==='leader'||key==='coLeader') player(cell,value);
          else cell.textContent=key==='age'&&value!=null?numeric(value)+' days':numeric(value);
          row.append(cell);
        });
        rows.append(row);
      }
      table.replaceChildren(head,rows);
      table.hidden=false;
    }

    function showStrength(sides) {
      strengthRows.replaceChildren();
      for (const [label,format] of [
        ['Typical member',side=>root.ProfileIntelUI.formatTotal(side.typical)],
        ['Players with '+heavyHitterTotal/1000000+'M+ stats',side=>numeric(side.heavy)],
        ['Members with estimates',side=>side.covered+' / '+side.total]
      ]) {
        const row=make('tr'), heading=make('th',label);
        heading.scope='row';
        row.append(heading,...sides.map(side=>make('td',format(side))));
        strengthRows.append(row);
      }
      strengthNote.textContent='FF Scouter estimates';
      strengthTable.hidden=false;
    }

    async function openFaction() {
      if (!panel.open||!isActive()||busy||faction.view.hidden) return;
      const key=getKey(),page=getPage(),ffKey=getScouterKey();
      if (scope?.key!==key||scope?.page!==page||scope?.ffKey!==ffKey) {
        if (scope?.key!==key||scope?.page!==page) cache.clear();
        scope={page,key,ffKey};
        lastLoad=0;
        scout.hidden=true;
      }
      scouter?.configure({enabled:!!ffKey,key:ffKey});
      if (!key) {
        status.textContent='Save your Torn key in GHOST Settings to view faction intel.';
        retry.hidden=true;
        return;
      }
      if (Date.now()-lastLoad<30000) return;
      const current=()=>isActive()&&getPage()===page&&getKey()===key;
      busy=true;
      retry.hidden=true;
      status.textContent='Checking matchup…';
      lastLoad=Date.now();
      try {
        const [sides,identity]=await Promise.all([
          loadMatch(page,key),cached('user/faction',key,page).catch(()=>null)
        ]);
        if (!current()) return;
        if (!sides) {
          scout.hidden=true;
          status.textContent='No scheduled or active ranked war on this page.';
          return;
        }
        const ownId=identity?.faction?.id;
        const own=sides.find(side=>side.id===ownId);
        const opponent=own?sides.find(side=>side!==own):sides.find(side=>side.id===profileId(page));
        names.textContent=(own?[own,opponent]:sides).map(side=>side.name).join(' vs ');
        scout.hidden=false;
        basic.hidden=false;
        status.textContent='';
        const ordered=own?[own,opponent]:sides;
        const factionData=ordered.map(side=>cached(
          'faction?selections=basic,members&id='+side.id+'&striptags=true',key,page).catch(()=>null));
        const comparison=Promise.all(factionData).then(payloads=>{
          if (current()) show(ordered,payloads.map((payload,index)=>factionSummary(payload,ordered[index].id)));
        });

        last.value.textContent=chain.value.textContent='—';
        last.note.textContent=chain.note.textContent='';
        strengthTable.hidden=true;
        strengthNote.textContent='Available for your faction\u2019s matchup';
        topRows.replaceChildren();
        topNote.textContent='';
        topTitle.textContent='Top hitters';
        if (!opponent) {
          status.textContent='Couldn\u2019t identify your opposing faction.';
          await comparison;
          return;
        }
        const shownName=opponent.name;
        topTitle.textContent='Top hitters · '+shownName;
        last.note.textContent='Checking '+shownName+'…';
        if (own) strengthNote.textContent=ffKey?'Checking FF Scouter…':
          'Enable FF Scouter faction strength in GHOST Settings';

        const history=async()=>{
          const war=latestWar(await cached('faction/'+opponent.id+'/rankedwars?limit=5',key,page),opponent.id);
          if (!current()) return;
          if (!war) {
            last.note.textContent='No completed ranked war found';
            return;
          }
          last.value.textContent=war.result+(war.score!=null&&war.rivalScore!=null?
            ' · '+numeric(war.score)+'–'+numeric(war.rivalScore):'');
          last.note.textContent='vs '+war.rival;
          const report=async()=>{
            const stats=hitters(await cached('faction/'+war.id+'/rankedwarreport',key,page),war,opponent.id);
            if (!current()) return;
            if (!stats) {topNote.textContent='Scoring details unavailable';return;}
            topNote.textContent=stats.scored+' of '+stats.total+' scored';
            for (const member of stats.top) {
              const row=make('li'), name=make('span');
              player(name,member);
              row.append(name,make('span',numeric(member.hits)+' hits'),make('strong',numeric(member.points)+' pts'));
              topRows.append(row);
            }
          };
          const chains=async()=>{
            const data=await cached('faction/'+opponent.id+'/chains?from='+war.start+'&to='+war.end+'&limit=100',key,page);
            if (!current()) return;
            const best=bestWarChain(data,war);
            chain.value.textContent=best?.hits?numeric(best.hits)+(best.partial?'+':''):'—';
            chain.note.textContent=best?.hits?'Completed during last war':
              best?'No completed chain found':'Chain history unavailable';
          };
          const outcomes=await Promise.allSettled([report(),chains()]);
          if (!current()) return;
          if (outcomes[0].status==='rejected') topNote.textContent='Scoring details unavailable';
          if (outcomes[1].status==='rejected') chain.note.textContent='Chain history unavailable';
        };
        const matchupEstimate=async()=>{
          if (!own||!ffKey||!scouter) return;
          const payloads=await Promise.all(factionData);
          const viewing=()=>current()&&getScouterKey()===ffKey;
          if (!viewing()) return;
          const memberLists=payloads.map((payload,index)=>
            payload?.basic?.id===ordered[index].id&&Array.isArray(payload.members)?
              [...new Set(payload.members.map(member=>member?.id).filter(validId))]:[]);
          const ids=[...new Set(memberLists.flat())];
          if (memberLists.some(list=>!list.length)||ids.length>205) {
            strengthNote.textContent='Both member lists are needed to compare strength';
            return;
          }
          await scouter.load(ids);
          if (!viewing()) return;
          showStrength(memberLists.map(list=>strengthSummary(list,scouter.get)));
        };
        const outcomes=await Promise.allSettled([history(),matchupEstimate(),comparison]);
        if (!current()) return;
        if (outcomes[0].status==='rejected') last.note.textContent='War history unavailable';
        if (outcomes[1].status==='rejected'&&getScouterKey()===ffKey) strengthNote.textContent='FF Scouter unavailable';
        retry.hidden=outcomes.every(outcome=>outcome.status==='fulfilled');
      } catch {
        if (current()) {
          status.textContent='Couldn\u2019t check the matchup. Try again in a minute.';
          retry.hidden=false;
        }
      } finally {
        busy=false;
        if (!current()) lastLoad=0;
      }
    }

    function select(selected) {
      for (const item of views) {
        const active=item===selected;
        item.tab.setAttribute('aria-selected',String(active));
        item.tab.tabIndex=active?0:-1;
        item.view.hidden=!active;
      }
    }
    for (const [index,item] of views.entries()) {
      function activate(next) {
        select(next);
        if (next!==settings) remember('firstTab',next.name);
        if (next===faction) void openFaction();
        if (next===plan) void warPlan?.refresh();
      }
      item.tab.addEventListener('click',()=>activate(item));
      item.tab.addEventListener('keydown',event=>{
        const next={ArrowLeft:(index+views.length-1)%views.length,
          ArrowRight:(index+1)%views.length,Home:0,End:views.length-1}[event.key];
        if (!Number.isInteger(next)) return;
        event.preventDefault();
        activate(views[next]);
        views[next].tab.focus();
      });
    }
    retry.addEventListener('click',()=>{
      if (Date.now()-lastLoad<30000) {
        status.textContent='Wait a moment before checking again.';
        return;
      }
      void openFaction();
    });
    select(views.find(item=>item!==settings&&item.name===firstTab) || faction);
    let open=initialOpen;
    panel.addEventListener('toggle',()=>{
      if (open===panel.open) return;
      open=panel.open;
      remember('tools',open);
      if (open) void openFaction();
    });
    return {panel,refresh:openFaction};
  }

  const api={profileId,matchup,factionSummary,latestWar,hitters,bestWarChain,strengthSummary,create};
  root.ProfileIntelFactionCompare=api;
  if (typeof module!=='undefined') module.exports=api;
})(globalThis);

(function(root){
  'use strict';

  const labels={none:'No terms posted',pending:'Awaiting agreement',confirmed:'Terms confirmed'};
  const tct=new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  const local=new Intl.DateTimeFormat(undefined,{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
  const parseTime=value=>/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)?Date.parse(value+'Z')/1000:NaN;
  const onWatch=(shifts,now)=>shifts.find(shift=>shift.start<=now&&now<shift.end)??null;

  function create({document,readPlan,savePlan}) {
    function make(tag,text) {
      const element=document.createElement(tag);
      if (text!==undefined) element.textContent=text;
      return element;
    }
    function button(text) {
      const element=make('button',text);
      element.type='button';
      return element;
    }
    function field(text,input) {
      const label=make('label',text+' ');
      label.append(input);
      return label;
    }
    const panel=make('div'); panel.className='intel ghost-war-plan';
    const watchStatus=make('span','Checking chain watch…');
    watchStatus.className='ghost-faction-watch';
    watchStatus.setAttribute('aria-live','polite');
    const body=make('div'); body.className='ghost-plan-body';
    const status=make('p'); status.className='ghost-prep-note'; status.setAttribute('role','status');
    const refresh=button('Refresh plan');
    const terms=make('section');
    const termsHeading=make('h3','War terms');
    const termsStatus=make('strong');
    const termsText=make('p'); termsText.className='ghost-plan-terms';
    const termsUpdated=make('small'); termsUpdated.className='ghost-prep-note';
    const schedule=make('section');
    const shifts=make('ul'); shifts.className='ghost-scout-top';
    const emptySchedule=make('p','No watch shifts assigned.'); emptySchedule.className='ghost-prep-note';
    terms.append(termsHeading,termsStatus,termsText,termsUpdated);
    schedule.append(make('h3','Chain watch'),shifts,emptySchedule);
    terms.hidden=schedule.hidden=true;

    const termsForm=make('form'); termsForm.className='ghost-plan-form';
    const select=make('select');
    for(const [value,label] of Object.entries(labels)){
      const option=make('option',label); option.value=value; select.append(option);
    }
    const notes=make('textarea'); notes.rows=3; notes.maxLength=500;
    const publish=make('button','Publish terms'); publish.type='submit';
    termsForm.append(field('Status',select),field('Agreed terms',notes),publish);
    terms.append(termsForm);

    const shiftForm=make('form'); shiftForm.className='ghost-plan-form';
    const watcher=make('select'); watcher.required=true;
    const start=make('input'), end=make('input');
    start.type=end.type='datetime-local'; start.required=end.required=true;
    const add=make('button','Assign shift'); add.type='submit';
    shiftForm.append(field('Member',watcher),field('Starts (TCT)',start),field('Ends (TCT)',end),add);
    schedule.append(shiftForm);
    body.append(status,terms,schedule,refresh);
    panel.append(body);

    let state=null, busy=false, lastChecked=0;
    function updateHeader() {
      if (!state) return;
      const active=onWatch(state.plan.shifts,Date.now()/1000);
      const next=active?'On watch: '+active.name+' until '+tct.format(active.end*1000)+' TCT':
        'No watcher assigned';
      if (watchStatus.textContent!==next) watchStatus.textContent=next;
    }
    function render() {
      const {plan,editable,members}=state;
      terms.hidden=schedule.hidden=false;
      termsStatus.textContent=labels[plan.terms.status];
      termsText.textContent=plan.terms.text;
      termsText.hidden=!plan.terms.text;
      termsUpdated.textContent=plan.terms.at?'Updated by '+plan.terms.by+' · '+tct.format(plan.terms.at)+' TCT':'';
      select.value=plan.terms.status;
      notes.value=plan.terms.text;
      termsForm.hidden=shiftForm.hidden=!editable;
      const pick=make('option','Choose a member'); pick.value='';
      watcher.replaceChildren(pick,...members.map(member=>{
        const option=make('option',member.name); option.value=String(member.id); return option;
      }));
      const upcoming=plan.shifts.filter(shift=>shift.end>Date.now()/1000);
      emptySchedule.hidden=upcoming.length>0;
      shifts.replaceChildren(...upcoming.map(shift=>{
        const row=make('li'), name=make('a',shift.name);
        name.href='/profiles.php?XID='+shift.playerId;
        const when=make('span',tct.formatRange(shift.start*1000,shift.end*1000)+' TCT');
        const localTime=make('small',local.formatRange(shift.start*1000,shift.end*1000)+' local');
        row.append(name,when,localTime);
        if(editable){
          const remove=button('Remove');
          remove.setAttribute('aria-label','Remove '+shift.name+'\u2019s shift at '+when.textContent);
          remove.addEventListener('click',()=>void save({kind:'remove_shift',start:shift.start}));
          row.append(remove);
        }
        return row;
      }));
      updateHeader();
    }

    async function refreshPlan(force=false) {
      if (busy||!force&&Date.now()-lastChecked<30000) return;
      busy=true; refresh.disabled=true;
      status.textContent='Checking shared Plan…';
      lastChecked=Date.now();
      try {
        state=await readPlan();
        if (!state) {
          watchStatus.textContent='Chain watch unavailable';
          status.textContent='Chain watch unavailable. Select Refresh plan to check again.';
          return;
        }
        render();
        status.textContent='';
      } catch (error) {
        state=null;
        terms.hidden=schedule.hidden=true;
        watchStatus.textContent='Chain watch unavailable';
        status.textContent=error.message;
      } finally {
        busy=false; refresh.disabled=false;
      }
    }
    async function save(change) {
      if(busy||!state?.editable) return false;
      busy=true; refresh.disabled=publish.disabled=add.disabled=true;
      status.textContent='Saving Plan…';
      try {
        const result=await savePlan(state.war_id,state.plan.revision,change);
        if (!result) return false;
        state={...state,plan:result.plan};
        render();
        status.textContent='Plan saved.';
        return true;
      } catch(error) {
        status.textContent=error.message;
        return false;
      } finally {
        busy=false; refresh.disabled=publish.disabled=add.disabled=false;
      }
    }
    termsForm.addEventListener('submit',event=>{
      event.preventDefault();
      void save({kind:'terms',status:select.value,text:notes.value});
    });
    shiftForm.addEventListener('submit',async event=>{
      event.preventDefault();
      const from=parseTime(start.value),until=parseTime(end.value);
      if (!Number.isSafeInteger(from)||!Number.isSafeInteger(until)||until<=from) {
        status.textContent='Enter an end time after the start time.'; return;
      }
      if (await save({kind:'add_shift',player_id:Number(watcher.value),start:from,end:until})) {
        start.value=end.value='';
      }
    });
    refresh.addEventListener('click',()=>void refreshPlan(true));
    return {panel,watchStatus,refresh:refreshPlan,tick:updateHeader};
  }
  const api={create,onWatch,parseTime};
  root.ProfileIntelWarPlan=api;
  if(typeof module!=='undefined') module.exports=api;
})(globalThis);

(function(root){
  'use strict';

  const pollMs=15000;
  const defaultSeconds=60;
  const validSeconds=value=>Number.isInteger(value)&&value>=1&&value<=300;
  const countdownText=seconds=>String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');

  function parseCountdown(minutes,seconds) {
    if(!/^\d{1,2}$/.test(minutes)||!/^\d{1,2}$/.test(seconds)||Number(seconds)>59) return null;
    const total=Number(minutes)*60+Number(seconds);
    return validSeconds(total)?total:null;
  }

  function chainSnapshot(payload,at,previous=null) {
    const chain=payload?.chain;
    if (!chain||!Number.isSafeInteger(chain.current)||chain.current<0||
        !Number.isSafeInteger(chain.timeout)||chain.timeout<0) throw Error('Invalid chain timer');
    if (chain.current<1||chain.timeout===0||chain.cooldown>0) return null;
    const id=chain.id||chain.start;
    if (!Number.isSafeInteger(id)||id<1) throw Error('Missing chain ID');
    const key=id+':'+chain.current;
    const deadline=at+chain.timeout*1000;
    return {key,hits:chain.current,end:previous?.key===key?Math.min(previous.end,deadline):deadline};
  }

  function preferences(saved) {
    return {enabled:saved?.enabled===true,sound:saved?.sound===true,desktop:saved?.desktop===true,
      seconds:validSeconds(saved?.seconds)?saved.seconds:defaultSeconds};
  }

  function create({document,window,getKey,readChain,getSettings,saveSettings,notify}) {
    function make(tag,text) {
      const node=document.createElement(tag);
      if(text!==undefined) node.textContent=text;
      return node;
    }
    function label(text,control) {
      const node=make('label',text+' '); node.append(control); return node;
    }
    let options=preferences(getSettings());
    let snapshot=null,checked=false,lastPoll=-Infinity,flight=false,keySeen='',timer=null;
    let alarmKey='',pulseKey='',noticeKey='',failed=false,audio,pulseHost=null,preview=null;
    const panel=make('section'); panel.className='intel ghost-chain-panel';
    const badge=make('span'); badge.className='ghost-chain-warning'; badge.hidden=true;
    badge.setAttribute('aria-live','polite');
    const current=make('strong'); current.className='ghost-chain-time';
    const display=make('div'); display.className='ghost-chain-state'; display.append(current);
    const form=make('form'); form.className='ghost-chain-form';
    const enabled=make('input'); enabled.type='checkbox';
    const timeFields=make('fieldset'); timeFields.className='ghost-chain-countdown';
    function timeInput(max) {
      const input=make('input'); input.type='number'; input.inputMode='numeric';
      input.min='0'; input.max=String(max); input.step='1'; input.required=true;
      return input;
    }
    const minutes=timeInput(5), seconds=timeInput(59);
    timeFields.append(make('legend','Alert when timer reaches'),label('Minutes',minutes),label('Seconds',seconds));
    const sound=make('input'); sound.type='checkbox';
    const desktop=make('input'); desktop.type='checkbox'; desktop.disabled=!notify;
    const save=make('button','Save time'); save.type='submit';
    const test=make('button','Test sound'); test.type='button';
    const testAlert=make('button','Test alert'); testAlert.type='button';
    const status=make('small'); status.setAttribute('role','status');
    form.append(label('Enable chain alerts',enabled),timeFields,
      label('Play alarm sound',sound),label('Desktop pop-up',desktop),save,test,testAlert);
    const note=make('small',notify?
      'Alerts work on any Torn page while Torn is open. Your browser may delay background checks.':
      'Alerts work on any open Torn page. Desktop pop-ups are unavailable in this script manager.');
    panel.append(make('h3','Your faction\u2019s chain'),display,form,note,status);

    function syncTime() {
      minutes.value=String(Math.floor(options.seconds/60));
      seconds.value=String(options.seconds%60).padStart(2,'0');
    }
    function syncControls() {
      enabled.checked=options.enabled;
      syncTime();
      sound.checked=options.sound;
      desktop.checked=!!notify&&options.desktop;
    }
    function setText(node,text) {
      if(node.textContent!==text) node.textContent=text;
    }
    function remaining() {
      return snapshot?Math.max(0,Math.ceil((snapshot.end-Date.now())/1000)):0;
    }
    function beep() {
      if(audio?.state!=='running') return false;
      const start=audio.currentTime;
      for (const [index,frequency] of [950,680,950,680].entries()) {
        const at=start+index*.28;
        const oscillator=audio.createOscillator(), gain=audio.createGain();
        oscillator.type='triangle';
        oscillator.frequency.value=frequency;
        gain.gain.setValueAtTime(.001,at);
        gain.gain.exponentialRampToValueAtTime(.30,at+.02);
        gain.gain.setValueAtTime(.30,at+.15);
        gain.gain.exponentialRampToValueAtTime(.001,at+.24);
        oscillator.connect(gain); gain.connect(audio.destination);
        oscillator.start(at); oscillator.stop(at+.25);
      }
      return true;
    }
    async function enableSound(play) {
      try {
        const Audio=window.AudioContext||window.webkitAudioContext;
        if(!audio&&Audio) audio=new Audio();
        await audio?.resume();
        if(!audio||play&&!beep()) status.textContent='Sound is unavailable in this browser.';
      } catch {status.textContent='Sound is unavailable in this browser.';}
    }
    function unlock(event) {
      if(event.isTrusted&&options.enabled&&options.sound&&audio?.state!=='running') void enableSound(false);
    }
    function pulse() {
      if(pulseHost||document.hidden) return;
      const host=make('div'); host.className='ghost-chain-pulse';
      host.style.cssText='position:fixed;inset:0;z-index:10000;pointer-events:none';
      host.setAttribute('aria-hidden','true');
      const shadow=host.attachShadow({mode:'open'});
      shadow.append(make('style',`
        div{position:absolute;inset:0;background:rgba(210,24,32,.34);animation:ghost-chain-pulse 1.2s ease-out forwards}
        @keyframes ghost-chain-pulse{0%{opacity:.45}20%{opacity:1}100%{opacity:0}}
        @media(prefers-reduced-motion:reduce){div{animation:none;background:none;box-shadow:inset 0 0 0 4px #e16a65}}
      `),make('div'));
      pulseHost=host;
      document.body.append(host);
      window.setTimeout(()=>{host.remove();if(pulseHost===host) pulseHost=null;},1250);
    }

    function showNotice(title,text,tag) {
      if(!notify) return;
      try {notify({title,text,tag,silent:true,timeout:8000});}
      catch {status.textContent='Desktop notifications are unavailable.';}
    }
    function draw(deliver=false) {
      const left=remaining();
      const urgent=options.enabled&&left>0&&left<=options.seconds&&!failed;
      const time=countdownText(left);
      const message=!options.enabled?'Chain alerts are off':!keySeen?'Connect your Torn key to check the chain':
        failed?'Chain timer unavailable':!checked?'Checking the chain…':left?
          snapshot.hits.toLocaleString()+' hits · '+time+' left':'No active chain';
      setText(current,message);
      display.classList.toggle('ghost-chain-danger',urgent||!!preview);
      badge.hidden=!urgent&&!preview;
      setText(badge,urgent?'Chain alert · '+time+' left':preview?'Test chain alert · '+preview.time+' left':'');
      if(!deliver||!urgent) return;
      if(!document.hidden&&pulseKey!==snapshot.key) {
        pulseKey=snapshot.key;
        pulse();
      }
      if(options.sound&&alarmKey!==snapshot.key&&beep()) alarmKey=snapshot.key;
      if(options.desktop&&notify&&noticeKey!==snapshot.key) {
        noticeKey=snapshot.key;
        showNotice('GHOST chain alert',snapshot.hits.toLocaleString()+' hits · about '+time+' left',
          'ghost-chain-'+snapshot.key);
      }
    }

    const active=()=>options.enabled&&(!document.hidden||options.sound||options.desktop&&!!notify);
    async function poll() {
      if(!active()) return;
      const key=getKey()||'';
      if(key!==keySeen){
        keySeen=key; snapshot=null; checked=false; failed=false;
        lastPoll=-Infinity; alarmKey=pulseKey=noticeKey='';
      }
      draw(true);
      if(!key||flight||Date.now()-lastPoll<pollMs) return;
      flight=true; lastPoll=Date.now();
      try {
        const payload=await readChain(key);
        if(!active()||getKey()!==key) return;
        snapshot=chainSnapshot(payload,Date.now(),snapshot);
        checked=true; failed=false;
      } catch (error) {
        if(active()&&getKey()===key) {
          failed=true;
          if(error?.status===429) lastPoll=Date.now()+45000;
          if(error?.status===401||error?.status===403) lastPoll=Infinity;
        }
      } finally {
        flight=false;
        if(active()) draw(true);
      }
    }
    function schedule() {
      if(options.enabled&&timer===null) timer=window.setInterval(poll,1000);
      if(!options.enabled&&timer!==null) {
        window.clearInterval(timer);timer=null;pulseHost?.remove();pulseHost=null;
      }
      draw();
      void poll();
    }

    function applyOptions(next) {
      options=next;
      if(!options.enabled){ snapshot=null;checked=false;failed=false;lastPoll=-Infinity; }
      schedule();
    }
    function reloadSettings(saved) {
      applyOptions(preferences(saved));
      syncControls();
    }
    function persist(next) {
      try {saveSettings(next);}
      catch {status.textContent='Couldn\u2019t save on this device.';return false;}
      if(next.enabled&&next.sound) void enableSound(false);
      status.textContent='Your alert settings are saved.';
      applyOptions(next);
      return true;
    }
    for (const [name,control] of [['enabled',enabled],['sound',sound],['desktop',desktop]]) {
      control.addEventListener('change',event=>{
        if(!event.isTrusted||control.disabled) return;
        if(!persist({...options,[name]:control.checked})) control.checked=options[name];
      });
    }
    function readTime() {
      const threshold=parseCountdown(minutes.value,seconds.value);
      if(threshold===null) {
        status.textContent='Choose a countdown from 00:01 to 05:00.';
        (minutes.value==='5'?seconds:minutes).focus();
      }
      return threshold;
    }
    form.addEventListener('submit',event=>{
      event.preventDefault();
      if(!event.isTrusted) return;
      const threshold=readTime();
      if(threshold!==null&&persist({...options,seconds:threshold})) syncTime();
    });
    testAlert.addEventListener('click',event=>{
      if(!event.isTrusted) return;
      const threshold=readTime();
      if(threshold===null) return;
      const report={time:countdownText(threshold)};
      preview=report;
      status.textContent='Test alert at '+report.time+'.';
      draw();
      pulse();
      if(sound.checked) void enableSound(true);
      if(desktop.checked) showNotice('GHOST chain alert test','Test alert · '+report.time+' left','ghost-chain-test');
      window.setTimeout(()=>{
        if(preview===report){preview=null;draw();}
      },3500);
    });
    test.addEventListener('click',event=>{if(event.isTrusted) void enableSound(true);});
    document.addEventListener('pointerdown',unlock,true);
    document.addEventListener('keydown',unlock,true);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden) void poll();});
    syncControls();
    schedule();
    return {panel,badge,reloadSettings};
  }
  const api={chainSnapshot,parseCountdown,countdownText,preferences,create};
  root.ProfileIntelChainAlert=api;
  if(typeof module!=='undefined') module.exports=api;
})(globalThis);

(function (root) {
  'use strict';
  const hour = 3600;
  const target = 1000;
  const dose = 250;
  const cooldownWindow = 32*hour;
  const energyPlanningWindow = cooldownWindow+hour;
  const xanax={id:206,name:'Xanax',type:'Drug'};
  const armoryTabs=new Set(['drugs','medical','boosters','consumables']);
  const factionItemsUrl='https://www.torn.com/factions.php?step=your#/tab=armoury&start=0&sub=';
  const itemsUrl='https://www.torn.com/item.php';
  const warReturnKey='ghost_war_prep_return';
  const suppliesReturnKey='ghost_supplies_return';
  const selectedItemKey='ghost_war_selected_item';
  const snapshotKey='ghost_war_prep_snapshot';
  const snapshotAge=5*60*1000;
  const refreshGap=60000;
  const sectionChoices=[['open','Open'],['collapsed','Collapsed'],['remember','Remember my last choice']];
  const firstTabChoices=[['faction','Faction'],['plan','War terms'],['chain','Chain'],['remember','Remember my last tab']];
  const layoutFields=[
    ['prep','War Prep',sectionChoices,'open'],
    ['supplies','War Supplies',sectionChoices,'collapsed'],
    ['tools','Faction tools',sectionChoices,'collapsed'],
    ['firstTab','Open this tab first',firstTabChoices,'faction']
  ];
  const playerStatuses=new Map([
    ['Okay','Okay'],['Hospital','Hospitalized'],['Traveling','Traveling'],['Abroad','Abroad'],
    ['Jail','In jail'],['Federal','Federal jail'],['Awoken','Awoken'],['Dormant','Dormant'],['Fallen','Fallen']
  ]);
  const ghostMark='<svg class="ghost-mark" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V10a7 7 0 0 1 14 0v10l-3-2-4 3-4-3-3 2Z"/><circle cx="9.5" cy="10" r=".85"/><circle cx="14.5" cy="10" r=".85"/><path class="ghost-g" d="M14.5 13h-4a2 2 0 0 0 0 4h4v-2h-2"/></svg>';

  function prepRoute(href) {
    let url;
    try { url = new URL(href); } catch { return null; }
    if (url.origin!=='https://www.torn.com') return null;
    if (url.pathname==='/item.php') return 'items';
    if (url.pathname!=='/factions.php') return null;
    const step = url.searchParams.get('step');
    const tab=new URLSearchParams(url.hash.replace(/^#\/?/,''));
    const sub=tab.get('sub');
    if (step==='your' && tab.get('tab')==='armoury' && armoryTabs.has(sub)) return sub;
    const factionProfile=step==='profile' && /^[1-9]\d{0,9}$/.test(url.searchParams.get('ID')||'');
    if ((step==='your' || factionProfile) && /^#\/war\/rank(?:[/?&]|$)/.test(url.hash)) return 'war';
    if (step==='your' && !url.hash && url.searchParams.get('type')==='1') return 'war';
    return null;
  }

  function scheduledStart(payload, href, now) {
    const war=payload?.wars?.ranked;
    if (!Number.isSafeInteger(war?.start) || war.start<=now || war.end>0) return null;
    const page=new URL(href);
    if (page.searchParams.get('step')==='profile' &&
        !war.factions?.some(faction=>String(faction.id)===page.searchParams.get('ID'))) return null;
    return war.start;
  }

  function plan({start,now,energy,maximum,drug}) {
    const secondsLeft=start-now;
    const readingsKnown=[energy,maximum,drug].every(value=>Number.isSafeInteger(value) && value>=0) && maximum>0;
    if (secondsLeft<=0) return {state:'started'};
    if (!readingsKnown) return {state:'unknown'};
    if (energy>=target) return {state:'stacked',energy,maximum};
    // Above the ordinary bar limit, treat the existing energy as part of the stack.
    const stacked=energy>maximum;
    const doses=Math.ceil((target-(stacked?energy:0))/dose);
    const begin=start-cooldownWindow;
    const ready=now+drug;
    let state='wait';
    if (drug>0) state='cooldown';
    else if (stacked || secondsLeft<=energyPlanningWindow) state=energy>0 && !stacked?'spend':'start';
    return {state,energy,maximum,stacked,doses,ready,begin,late:ready>start-(doses-1)*8*hour};
  }

  function projectedEnergy({start,now,energy,maximum,drug}, at) {
    if (plan({start,now,energy,maximum,drug}).state==='unknown' || at>=start) return null;
    if (energy>=target) return {low:energy,high:energy};
    const stacked=energy>maximum;
    const first=Math.max(at,now+drug,stacked?at:start-energyPlanningWindow);
    if (first>=start) return {low:energy,high:energy,canSpend:false};
    const fits=gap=>Math.ceil((start-first)/(gap*hour));
    const canSpend=!stacked && fits(8)*dose>=target;
    const base=canSpend?0:energy;
    const byGap=gap=>Math.min(target,base+dose*fits(gap));
    return {low:byGap(8),high:byGap(6),canSpend};
  }

  function visible(node) {
    return node.isConnected && node.getClientRects().length>0 &&
      getComputedStyle(node).visibility==='visible' && !node.closest('[hidden],[aria-hidden="true"]');
  }

  function armoryRow(armory,tab,item) {
    const sections=[...armory.querySelectorAll('.armoury-tabs')].filter(section=>
      visible(section) && section.getAttribute('aria-expanded')!=='false' &&
      (section.id==='armoury-'+tab || new URLSearchParams(section.id).get('sub')===tab));
    const rows=sections.flatMap(section=>[...section.querySelectorAll('.item-list > li')])
      .filter(row=>visible(row) && row.querySelector('.img-wrap[data-itemid="'+item.id+'"]'));
    return rows.length===1?rows[0]:null;
  }

  function start({request,getConnection,css,getLayout=()=>null,saveLayout=()=>{},getTracked=()=>[],saveTracked=()=>{},getPinned=()=>[],savePinned=()=>{},chainAlert=null}) {
    const element=(tag,text)=>{
      const node=document.createElement(tag);
      if (text!==undefined) node.textContent=text;
      return node;
    };
    function loadoutLink(label,href) {
      const link=element('a',label);
      link.href=href;
      link.className='ghost-prep-link';
      return link;
    }

    function openItemsFromWar(label,selectedItem,isSuppliesOpen,fromFaction=false) {
      const items=root.ProfileIntelWarItems;
      const item=selectedItem&&items?.consumable(selectedItem);
      const destination=fromFaction?factionItemsUrl+items.factionTab(item):itemsUrl+(item?items.categoryHash(item):'');
      const link=loadoutLink(label,destination);
      link.addEventListener('click',event=>{
        if (!event.isTrusted || prepRoute(location.href)!=='war') return;
        try {
          window.sessionStorage.setItem(warReturnKey,location.href);
          if (isSuppliesOpen()) window.sessionStorage.setItem(suppliesReturnKey,location.href);
          else window.sessionStorage.removeItem(suppliesReturnKey);
          if (item) window.sessionStorage.setItem(selectedItemKey,JSON.stringify({...item,fromFaction}));
          else window.sessionStorage.removeItem(selectedItemKey);
        } catch { /* Navigation still works without session storage. */ }
      });
      return link;
    }

    function savedWar() {
      try {
        const href=window.sessionStorage.getItem(warReturnKey);
        return href && prepRoute(href)==='war'?href:null;
      } catch { return null; }
    }

    function selectedSupply(fromFaction) {
      if (!savedWar()) return null;
      try {
        const saved=JSON.parse(window.sessionStorage.getItem(selectedItemKey));
        if (Boolean(saved?.fromFaction)!==fromFaction) return null;
        return root.ProfileIntelWarItems?.consumable(saved);
      } catch { return null; }
    }

    function backToWar(href) {
      if (!href) return null;
      const back=loadoutLink('Back to War',href);
      back.addEventListener('click',event=>{
        if (!event.isTrusted || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        try {
          window.sessionStorage.removeItem(warReturnKey);
          window.sessionStorage.removeItem(selectedItemKey);
        } catch { /* The link still works. */ }
      });
      return back;
    }

    function mountItemsPanel() {
      const items=root.ProfileIntelWarItems;
      if (!items) return;
      const href=savedWar(), back=backToWar(href);
      const selected=selectedSupply(false);
      const {targetHost,card}=setupCard('Quick Items');
      targetHost.id='ghost-quick-items';
      card.classList.add('ghost-prep-strip','ghost-items-panel');
      const header=card.firstElementChild;
      const brand=header.firstElementChild;
      const label=header.lastElementChild;
      const title=element('div'); title.className='heading ghost-prep-title';
      title.innerHTML=ghostMark;
      title.append(brand,label);
      header.append(title);
      const panel=items.createPanel({
        document,card,header,selected,back,visible,request,getKey,getPinned,savePinned,
        isActive:()=>!document.hidden && targetHost.isConnected && prepRoute(location.href)==='items'
      });

      function mount() {
        if (document.hidden) return;
        const container=document.querySelector('#mainContainer .content-wrapper') ||
          document.querySelector('#mainContainer') || document.querySelector('main');
        if (!container) return;
        const heading=container.querySelector('.content-title');
        if (heading) {
          if (heading.nextElementSibling!==targetHost) heading.after(targetHost);
        } else if (targetHost.parentElement!==container) container.prepend(targetHost);
        const sameVisit=Boolean(back && savedWar()===href);
        if (back) back.hidden=!sameVisit;
        panel.update(container,sameVisit);
      }
      let frame=null;
      new MutationObserver(()=>{
        if (frame!==null) return;
        frame=requestAnimationFrame(()=>{frame=null;mount();});
      }).observe(document.body,{
        childList:true,subtree:true,attributes:true,characterData:true,
        attributeFilter:['class','hidden','disabled','aria-hidden','aria-disabled','aria-expanded','aria-selected','style','data-qty','data-amount']
      });
      window.addEventListener('pageshow',mount);
      window.addEventListener('hashchange',mount);
      document.addEventListener('visibilitychange',mount);
      mount();
    }

    if (prepRoute(location.href)==='items') {
      mountItemsPanel();
      return;
    }


    const time=seconds=>new Date(seconds*1000).toISOString().slice(0,16).replace('T',' ')+' TCT';
    const stackingTime=new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',weekday:'short',hour:'2-digit',minute:'2-digit'});
    const localStackingTime=new Intl.DateTimeFormat(undefined,{
      weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'
    });
    let current=null, host=null, result=null, lastRequest=0, loading=false, ownWars;
    const pending=new Set();
    const warPage=()=>prepRoute(location.href)==='war'?location.href.split('#')[0]:null;

    function getKey() {
      const saved=getConnection();
      return saved?.consent===1 && /^[A-Za-z0-9]{16}$/.test(saved.key||'')?saved.key:null;
    }
    async function snapshotIdentity(key) {
      const bytes=await window.crypto.subtle.digest('SHA-256',new TextEncoder().encode('ghost-war-prep:'+key));
      return Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
    }
    async function restoreSnapshot(page,key) {
      try {
        const saved=JSON.parse(window.sessionStorage.getItem(snapshotKey));
        if (!saved) return null;
        const age=Date.now()-saved.checkedAt;
        if (saved.page!==page || !Number.isSafeInteger(saved.checkedAt) || age<0 || age>snapshotAge) return null;
        if (!Number.isSafeInteger(saved.data?.now) ||
            (saved.data.start!=null && !Number.isSafeInteger(saved.data.start))) return null;
        if (saved.identity!==await snapshotIdentity(key)) return null;
        return {page,key,data:saved.data,message:saved.message,checkedAt:saved.checkedAt};
      } catch { return null; }
    }
    async function saveSnapshot(value) {
      try {
        const {page,key,data,message,checkedAt}=value;
        const identity=await snapshotIdentity(key);
        if (getKey()!==key) return;
        window.sessionStorage.setItem(snapshotKey,JSON.stringify({page,identity,data,message,checkedAt}));
      } catch { /* Returning to the page still works if storage is unavailable. */ }
    }
    function setupCard(heading) {
      const targetHost=element('section');
      targetHost.id='ghost-war-prep';
      const shadow=targetHost.attachShadow({mode:'open'});
      const style=element('style',css);
      const card=element('div'); card.className='intel ghost-prep';
      const header=element('header'); header.className='intel-head';
      const brand=element('span','GHOST'); brand.className='brand';
      const title=element('span',heading); title.className='caption';
      header.append(brand,title); card.append(header); shadow.append(style,card);
      return {targetHost,card};
    }

    function mountArmory(tab) {
      const armory=document.querySelector('#faction-armoury');
      const items=root.ProfileIntelWarItems;
      if (!armory || !items) return;
      const selected=selectedSupply(true);
      const requested=selected && items.factionTab(selected)===tab?selected:null;
      const item=requested || (tab==='drugs'?xanax:null);
      if (!item) return;
      const getRow=()=>armoryRow(armory,tab,item);
      const getUse=()=>items.itemUse(getRow(),item,visible);
      const getMenu=()=>items.itemMenu(getRow(),visible);
      const use=getUse(), menu=!use && getMenu(), row=getRow();
      if (!requested && !use && !menu) { host?.remove(); host=null; return; }
      if (host?.parentElement!==armory) {
        host?.remove();
        const {targetHost,card}=setupCard('Faction armory');
        const title=element('strong',item.name); title.className='ghost-supply-name';
        const image=items.itemImage(document,item);
        if (image) title.prepend(image);
        const actions=element('div'); actions.className='ghost-prep-actions';
        const button=element('button'); button.type='button';
        button.addEventListener('click',event=>{
          if (!event.isTrusted || event.detail>1 || document.hidden || prepRoute(location.href)!==tab) return;
          const control=getUse();
          if (control) {
            control.scrollIntoView?.({block:'center'});
            control.click();
          } else {
            const options=getMenu();
            (options||getRow())?.scrollIntoView?.({block:'center'});
            options?.click();
          }
        });
        actions.append(button);
        const back=backToWar(requested?savedWar():null);
        if (back) actions.append(back);
        card.append(title,actions);
        targetHost.itemButton=button;
        host=targetHost; armory.prepend(host);
      }
      const caption=use?'Use faction item':menu?'Show options':row?'Find in armory':'Use not shown';
      if (host.itemButton.textContent!==caption) host.itemButton.textContent=caption;
      host.itemButton.disabled=!use && !menu && !row;
    }

    async function read(path,key,page) {
      if (warPage()!==page || document.hidden || getKey()!==key) throw new Error('Open the war page to check again.');
      const handle=request({url:'https://api.torn.com/v2/'+path,headers:{Authorization:'ApiKey '+key}});
      pending.add(handle);
      try {
        const {status,data}=await handle.promise;
        if (warPage()!==page || document.hidden || getKey()!==key) throw new Error('Open the war page to check again.');
        if (status!==200 || !data || data.error) throw new Error('Couldn\u2019t check Torn. Try again in a minute.');
        return data;
      } finally {
        pending.delete(handle);
      }
    }

    function readOwnWars(key,page) {
      if (ownWars?.key===key && ownWars.page===page && Date.now()-ownWars.at<refreshGap) return ownWars.promise;
      const promise=read('faction/wars',key,page);
      ownWars={page,key,at:Date.now(),promise};
      void promise.catch(()=>{if (ownWars?.promise===promise) ownWars=null;});
      return promise;
    }

    async function loadFactionMatch(page,key) {
      const compare=root.ProfileIntelFactionCompare;
      const id=compare.profileId(page);
      if (!id) return compare.matchup(await readOwnWars(key,page));
      if (ownWars?.key===key && ownWars.page===page && Date.now()-ownWars.at<refreshGap) {
        const match=compare.matchup(await ownWars.promise,id);
        if (match) return match;
      }
      return compare.matchup(await read('faction/'+id+'/wars',key,page),id);
    }

    const warScouter=root.ProfileIntelScouter?.createClient({request});
    function getScouterKey() {
      const connection=getConnection();
      return connection?.consent===1&&connection.ffEnabled===1&&connection.ffStrengthEnabled===1&&
        /^[A-Za-z0-9]{16}$/.test(connection.ffKey||'')?connection.ffKey:'';
    }

    function mountWar() {
      const container=document.querySelector('#mainContainer .content-wrapper') ||
        document.querySelector('#mainContainer') || document.querySelector('main');
      const heading=container?.querySelector('.content-title');
      if (!heading) {
        host?.remove();
        return;
      }
      function place(node) {
        if (heading.nextElementSibling!==node) heading.after(node);
      }
      if (host) {place(host);return;}

      const layout=getLayout();
      const values=layout?.values;
      const last=layout?.last;
      const fields=layoutFields.map(([name,label,choices,fallback])=>({
        name,label,choices,value:choices.some(([value])=>value===values?.[name])?values[name]:fallback
      }));
      function initialSection(field) {
        if (field.value!=='remember') return field.value==='open';
        const previous=last?.[field.name];
        return typeof previous==='boolean'?previous:field.name==='prep';
      }
      const [prepField,suppliesField,toolsField,tabField]=fields;
      let collapsed=!initialSection(prepField);
      const firstTab=tabField.value==='remember'?last?.firstTab:tabField.value;

      function storeLayout(group,name,value) {
        try {
          const latest=getLayout();
          saveLayout({...latest,[group]:{...latest?.[group],[name]:value}});
          return true;
        } catch { return false; }
      }

      const {targetHost,card}=setupCard('War Prep');
      card.classList.add('ghost-prep-strip');
      const header=card.firstElementChild;
      const brand=header.firstElementChild;
      const label=header.lastElementChild;
      const title=element('div'); title.className='heading ghost-prep-title';
      title.innerHTML=ghostMark;
      title.append(brand,label);
      const controls=element('div'); controls.className='ghost-prep-actions';
      const warStarts=element('span'); warStarts.className='ghost-prep-war-time';
      const button=element('button','Refresh'); button.type='button';
      const toggle=element('button'); toggle.type='button';
      toggle.setAttribute('aria-controls','ghost-prep-details');
      const loadout=openItemsFromWar('Change loadout',null,()=>supplies?.open);
      const playerStatus=element('span');
      playerStatus.className='ghost-prep-player-status';
      controls.append(playerStatus,warStarts,button,toggle,loadout);
      header.append(title,controls);
      const metrics=element('dl'); metrics.className='ghost-prep-metrics';
      function metric(name) {
        const group=element('div');
        const caption=element('dt',name); caption.className='caption';
        const value=element('dd','—'); value.className='ghost-prep-number';
        group.append(caption,value); metrics.append(group);
        return {group,value};
      }
      const faction=metric('Faction stacking'), personal=metric('Your energy');
      faction.group.className='ghost-prep-stacking';
      const next=metric('Next Xanax'), projected=metric('Est. at war start');
      const countdown=faction.value, energy=personal.value, nextXanax=next.value, estimate=projected.value;
      const when=element('small'); when.className='ghost-prep-note';
      const localWhen=element('small'); localWhen.className='ghost-prep-note';
      faction.group.append(when,localWhen);
      const bar=element('progress'); bar.max=target; bar.value=0;
      bar.setAttribute('aria-label','Energy toward your 1,000 goal');
      personal.group.append(bar);
      const cooldowns=element('dl'); cooldowns.className='ghost-prep-cooldowns';
      function cooldownRow(name) {
        const label=element('dt',name);
        const value=element('dd','—');
        cooldowns.append(label,value);
        return value;
      }
      const drugCooldown=cooldownRow('Drug cooldown');
      const medicalCooldown=cooldownRow('Medical cooldown');
      personal.group.append(cooldowns);
      const prompt=element('p'); prompt.setAttribute('role','status'); prompt.className='ghost-prep-note';
      const details=element('div'); details.id='ghost-prep-details';
      const supplies=root.ProfileIntelWarSupplies?.create({
        request,getKey,getTracked,saveTracked,
        useLinks:item=>{
          if (!root.ProfileIntelWarItems?.consumable(item)) return [];
          const personal=openItemsFromWar('My inventory',item,()=>supplies?.open);
          personal.setAttribute('aria-label','Open '+item.name+' in my inventory');
          if (!root.ProfileIntelWarItems.factionTab(item)) return [personal];
          const faction=openItemsFromWar('Faction armory',item,()=>supplies?.open,true);
          faction.setAttribute('aria-label','Open '+item.name+' in the faction armory');
          return [personal,faction];
        },
        isActive:()=>host===targetHost && targetHost.isConnected && !document.hidden && !collapsed && !!warPage()
      });
      const checkedAge=element('small'); checkedAge.className='ghost-prep-note';
      details.append(metrics,prompt,checkedAge);
      if (supplies) details.append(supplies);
      card.append(details);
      const planPage=warPage();
      async function planRequest(action,fields={}) {
        const connection=getConnection(), key=getKey();
        const url=root.ProfileIntelBackend?.cleanUrl(connection?.backendUrl);
        const token=connection?.contributorToken;
        const active=()=>host===targetHost&&warPage()===planPage&&!document.hidden;
        if (!active()) return null;
        if(!key||!url||typeof token!=='string'||token.length<32) {
          throw Error('Connect your Torn key in GHOST Settings to use the shared Plan.');
        }
        const viewed=root.ProfileIntelFactionCompare.profileId(planPage);
        const body=JSON.stringify({action,viewed_faction:viewed,...fields});
        if(new TextEncoder().encode(body).length>1024) throw Error('Shorten the war terms before saving.');
        const handle=request({method:'POST',url,headers:{'Content-Type':'application/json',
          'x-ghost-torn-key':key,'x-ghost-contributor-token':token},body});
        pending.add(handle);
        try {
          const {data,status}=await handle.promise;
          if(!active()||getKey()!==key||getConnection()?.contributorToken!==token) return null;
          if(status!==200||data?.schema!==3||!data.plan) throw Error(data?.error||'The shared Plan is unavailable.');
          return data;
        } finally { pending.delete(handle); }
      }
      const warPlan=root.ProfileIntelWarPlan?.create({
        document,readPlan:()=>planRequest('war_plan_read'),
        savePlan:(war_id,revision,change)=>planRequest('war_plan_save',{war_id,revision,change})
      });
      const comparison=root.ProfileIntelFactionCompare?.create({
        document,getPage:warPage,getKey,loadMatch:loadFactionMatch,read,getScouterKey,scouter:warScouter,warPlan,chainAlert,
        initialOpen:initialSection(toolsField),firstTab,layoutFields:fields,
        savePreference:(name,value)=>storeLayout('values',name,value),
        remember:(name,value)=>storeLayout('last',name,value),
        isActive:()=>host===targetHost && targetHost.isConnected && !document.hidden && !!warPage()
      });
      if (comparison) targetHost.shadowRoot.append(comparison.panel);

      function renderCollapsed() {
        details.hidden=button.hidden=loadout.hidden=collapsed;
        header.classList.toggle('ghost-prep-collapsed',collapsed);
        toggle.setAttribute('aria-expanded',String(!collapsed));
        toggle.textContent=collapsed?'Expand':'Collapse';
      }
      host=targetHost; place(host);
      if (supplies) {
        let open=initialSection(suppliesField);
        try {
          if (window.sessionStorage.getItem(suppliesReturnKey)===location.href) {
            window.sessionStorage.removeItem(suppliesReturnKey);
            open=true;
            collapsed=false;
          }
        } catch { /* War Supplies can still be opened manually. */ }
        supplies.open=open;
        supplies.addEventListener('toggle',()=>{
          if (open===supplies.open) return;
          open=supplies.open;
          storeLayout('last','supplies',open);
        });
      }

      renderCollapsed();

      const clock=root.ProfileIntelCore.duration;
      function showPlayer(data,now) {
        const current=data?.energy;
        energy.textContent=Number.isSafeInteger(current)?current.toLocaleString()+' / 1,000 E':'—';
        bar.value=Number.isSafeInteger(current)?current:0;
        function remaining(seconds) {
          if (!Number.isSafeInteger(seconds) || seconds<0) return '—';
          const left=Math.max(0,data.now+seconds-now);
          return left===0?'0m':clock(left);
        }
        drugCooldown.textContent=remaining(data?.drug);
        medicalCooldown.textContent=remaining(data?.medical);
        const state=data?.state;
        playerStatus.textContent=playerStatuses.get(state) || 'Status unavailable';
        playerStatus.dataset.state=playerStatuses.has(state)?state:'unknown';
      }
      function displayWar(data,now) {
        const begin=data.start-cooldownWindow;
        const prep=plan({...data,now,drug:Math.max(0,data.now+data.drug-now)});
        const remaining=data.now+data.drug-now;
        const projection=projectedEnergy(data,now);
        countdown.textContent=now>=begin?'Started':clock(begin-now);
        when.textContent=(now>=begin?'Started ':'Starts ')+stackingTime.format(begin*1000)+' TCT';
        when.title=time(begin);
        localWhen.textContent=localStackingTime.format(begin*1000)+' local';
        warStarts.textContent='War in '+clock(data.start-now);
        nextXanax.textContent=Number.isSafeInteger(data.drug)?
          remaining>0?clock(remaining):data.drug>0?'Refresh to check':'Ready now':'—';
        estimate.textContent=projection?
          (projection.low===projection.high?projection.low.toLocaleString():
            projection.low.toLocaleString()+'–'+projection.high.toLocaleString())+' E':'—';
        if (prep.state==='unknown') prompt.textContent='Energy or cooldown unavailable.';
        else if (prep.state==='stacked') prompt.textContent='Your stack is ready.';
        else if (projection?.high===data.energy) prompt.textContent='No more doses fit before war.';
        else if (projection?.high<target && projection.high-data.energy===dose) prompt.textContent='One more Xanax fits.';
        else if (projection?.high<target) prompt.textContent='On this timing, you\u2019ll be short of 1,000 E.';
        else if (projection?.low<target) prompt.textContent='You\u2019ll need shorter cooldowns to reach 1,000 E.';
        else if (prep.state==='spend' && projection?.canSpend) prompt.textContent='Spend your '+data.energy+' E first, then stack.';
        else if (prep.state==='start') prompt.textContent=prep.stacked?'Keep your stacked energy.':'You can start stacking now.';
        else prompt.textContent='';
      }
      function showResult(value) {
        const now=Math.floor(Date.now()/1000);
        showPlayer(value.data,now);
        if (!value.data?.now && loading) playerStatus.textContent='';
        const age=value.data?.now ? root.ProfileIntelCore.elapsed(value.data.now,Date.now()) : '';
        checkedAge.textContent=age?'Player details checked '+age:'';
        playerStatus.title=checkedAge.textContent;
        if (value.data?.start>now) {
          displayWar(value.data,now);
          if (value.message) prompt.textContent=value.message;
        } else {
          countdown.textContent=nextXanax.textContent=estimate.textContent='—';
          localWhen.textContent=when.textContent=warStarts.textContent='';
          prompt.textContent=value.data?.start?'War has started.':value.message || 'No upcoming war for your faction on this page.';
        }
      }
      host.refreshCountdown=()=>{
        warPlan?.tick();
        if (host===targetHost && !document.hidden && result?.page===warPage() &&
            result.key===getKey() && result.data) showResult(result);
      };

      async function check(automatic) {
        const page=warPage(), key=getKey();
        if (!page || document.hidden || host!==targetHost) return;
        if (!key) {
          prompt.textContent='Save your Torn key in GHOST Settings first.';
          return;
        }
        let saved=result?.page===page && result.key===key ? result : null;
        if (saved) showResult(saved);
        if (loading) return;
        loading=true;
        button.disabled=true;
        const active=()=>warPage()===page && !document.hidden && getKey()===key;
        try {
          if (!saved) saved=await restoreSnapshot(page,key);
          if (!active()) return;
          if (saved) {
            result=saved;
            host?.showWarResult?.();
          }
          if (automatic && collapsed) return;
          if (Date.now()-Math.max(lastRequest,saved?.checkedAt||0)<refreshGap) {
            if (!saved) prompt.textContent='Wait a minute before refreshing.';
            return;
          }

          lastRequest=Date.now();
          let personal=saved?.data?.now?saved.data:null;
          let start=saved?.data?.start;
          let personalReady=false, warReady=false;
          let playerError='', warError='';
          const update=()=>{
            if (!active()) return;
            const message=playerError || warError ||
              (!personalReady && !warReady?'Checking Torn…':
                !warReady?'Checking war schedule…':!personalReady?'Checking your energy and status…':'');
            result={page,key,data:(personal||start)?{...personal,start}:null,message,checkedAt:lastRequest};
            host?.showWarResult?.();
          };
          update();
          const playerRead=read('user?selections=bars,cooldowns,profile',key,page).then(data=>{
            personal={now:Math.floor(Date.now()/1000),energy:data.bars?.energy?.current,
              maximum:data.bars?.energy?.maximum,drug:data.cooldowns?.drug,
              medical:data.cooldowns?.medical,state:data.profile?.status?.state};
            personalReady=true;
            update();
          },()=>{
            personalReady=true;
            playerError=personal?'Couldn\u2019t refresh your player details. Showing the last check.':
              'Energy, cooldowns and status are unavailable. Check your Torn key or try again.';
            update();
          });
          const warRead=readOwnWars(key,page).then(war=>{
            start=scheduledStart(war,page,Math.floor(Date.now()/1000));
            warReady=true;
            update();
          },()=>{
            warReady=true;
            warError='Couldn\u2019t refresh the war schedule. Try again in a minute.';
            update();
          });
          await Promise.allSettled([playerRead,warRead]);
          if (active() && !playerError && !warError) void saveSnapshot(result);
        } finally {
          loading=false;
          button.disabled=false;
          if (host!==targetHost) host?.showWarResult?.();
        }
      }

      host.showWarResult=()=>{
        button.disabled=loading;
        if (result?.page===warPage() && result.key===getKey()) showResult(result);
        else if (!loading) prompt.textContent='Use Refresh to check again.';
      };
      button.addEventListener('click',event=>{
        if (event.isTrusted) void check(false);
      });
      toggle.addEventListener('click',()=>{
        collapsed=!collapsed;
        renderCollapsed();
        storeLayout('last','prep',!collapsed);
        if (!collapsed) {
          void check(true);
          if (supplies?.open) void supplies.refreshStock?.();
        }
      });
      void check(true);
      void comparison?.refresh();
      void warPlan?.refresh();
    }

    function mount() {
      const next=prepRoute(location.href);
      if (current!==next) {
        if(next!=='war') for (const handle of pending) handle.abort?.();
        host?.remove(); host=null; current=next;
      }
      if (document.hidden) return;
      if (next==='war') mountWar();
      if (armoryTabs.has(next)) mountArmory(next);
    }

    setInterval(()=>host?.refreshCountdown?.(),15000);
    window.addEventListener('hashchange',mount);
    document.addEventListener('visibilitychange',()=>{
      if (document.hidden) {
        for (const handle of pending) handle.abort?.();
      } else mount();
    });
    new MutationObserver(mount).observe(document.body,{
      childList:true,subtree:true,attributes:true,
      attributeFilter:['aria-expanded','aria-hidden','aria-disabled','disabled','hidden','class','style','data-qty']
    });
    mount();
  }

  const api={prepRoute,scheduledStart,plan,projectedEnergy,start};
  root.ProfileIntelWarPrep=api;
  if (typeof module!=='undefined') module.exports=api;
})(globalThis);

(function (root) {
  'use strict';

  function route(href) {
    const page = new URL(href);
    return page.origin==='https://www.torn.com' && (
      ['/hospitalview.php','/index.php','/travelagency.php','/abroad.php'].includes(page.pathname) ||
      page.pathname==='/page.php' && page.searchParams.get('sid')?.toLowerCase()==='travel'
    );
  }

  function styleHospitalRevives(document,href) {
    const page=new URL(href);
    const styleId='ghost-hospital-revive-controls';
    if (page.origin!=='https://www.torn.com'||page.pathname!=='/hospitalview.php'||
        document.getElementById(styleId)) return;

    // Restyle Torn's visible control in place. Its own click and confirmation stay intact.
    const link='ul.user-info-list-wrap > li a.revive[href*="ID="]:not(.reviveNotAvailable,[aria-disabled="true"],[disabled])';
    const icon=link+' .revive-icon';
    const style=document.createElement('style');
    style.id=styleId;
    style.textContent=`
${link}:has(.revive-icon){width:auto;overflow:visible;text-decoration:none}
${icon}{
  box-sizing:border-box;width:auto;min-width:48px;height:auto;min-height:24px;
  padding:2px 6px;border:1px solid #565d5b;border-radius:3px;background:#191c1f;
  color:#e9f434;font:700 11px/18px Arial,sans-serif;text-align:center;text-indent:0;
  vertical-align:middle
}
${icon}::before{content:none}
${icon}::after{content:"Revive";display:inline-block;white-space:nowrap}
${link}:hover .revive-icon{border-color:#e9f434}
${link}:focus-visible .revive-icon{outline:2px solid #e9f434;outline-offset:2px}
@media(pointer:coarse){
  ${icon}{min-height:34px;line-height:28px}
}
`;
    document.head.append(style);
  }

  function price({amount,currency,basis}) {
    const quantity = amount.toLocaleString();
    return (currency==='cash'?'$'+quantity:quantity+' Xanax')+
      (basis==='success'?' · Pay on success':' · Pay for the attempt');
  }

  function start({document,request,getConnection,getConsent,saveConsent,openSettings,css,deferPlacement=false}) {
    const make = (tag,label) => {
      const node = document.createElement(tag);
      if (label!==undefined) node.textContent=label;
      return node;
    };
    const host = make('div');
    host.id='ghost-revive-directory';
    const shadow = host.attachShadow({mode:'open'});
    const style = make('style',css);
    const panel = make('details');
    panel.className='intel ghost-revives';
    const header = make('summary','GHOST · Find a Reviver');
    const body = make('div');
    panel.append(header,body);
    shadow.append(style,panel);

    const toolbar=make('div');
    toolbar.className='ghost-revive-actions';
    function button(label,operation,action=()=>send(operation)) {
      const control = make('button',label);
      control.type='button';
      control.addEventListener('click',event=>{
        if (event.isTrusted && panel.open && !document.hidden && !control.disabled) action(control);
      });
      control.dataset.reviveOperation=operation;
      return control;
    }
    const refresh=button('Check revives','read');
    const connect=button('Open GHOST Settings','settings',control=>openSettings(control));
    toolbar.append(refresh,connect);
    const message=make('p');
    message.className='ghost-prep-note';
    message.setAttribute('role','status');

    const consent = make('label');
    consent.className='ghost-revive-consent';
    const agree=make('input');
    agree.type='checkbox';
    const disclosure=make('span','Use my Torn profile and location for revives. My name, location and price are visible to patients here while I\u2019m listed. A request shares my name and in-game location with the chosen player. Requests are kept for up to a day after expiry, pending cleanup.');
    consent.append(agree,disclosure);

    const patients=make('section');
    const listingForm=make('form');
    const personal=make('p');
    personal.className='ghost-prep-note';
    const fields=make('div');
    fields.className='ghost-revive-fields';
    function field(label,input) {
      const wrapper=make('label',label);
      wrapper.append(input);
      fields.append(wrapper);
      return input;
    }
    function choice(label,options) {
      const select=make('select');
      for (const [value,label] of options) {
        const option=make('option',label);
        option.value=value;
        select.append(option);
      }
      return field(label,select);
    }
    const amount=make('input');
    amount.type='number';
    amount.required=true;
    amount.min='1';
    amount.max='1000000000';
    amount.step='1';
    field('Price',amount);
    const currency=choice('Payment',[['cash','Torn cash'],['xanax','Xanax']]);
    const basis=choice('Charge for',[['success','Successful revive'],['attempt','Revive attempt']]);
    currency.addEventListener('change',()=>{amount.max=currency.value==='cash'?'1000000000':'100';});
    const publish=button('Available for 1 hour','publish',()=>{
      if (!listingForm.reportValidity()) return;
      void send('publish',{amount:amount.valueAsNumber,currency:currency.value,basis:basis.value});
    });
    const offline=button('Go offline','offline');
    const listingActions=make('div');
    listingActions.className='ghost-revive-actions';
    listingActions.append(publish,offline);
    listingForm.append(make('h3','Offer revives'),personal,fields,listingActions);
    listingForm.addEventListener('submit',event=>event.preventDefault());

    const inbox=make('section');
    const paymentNote=make('small','Open the player\u2019s Torn profile to revive them or arrange payment in-game.');
    paymentNote.className='ghost-prep-note';
    body.append(consent,toolbar,message,patients,listingForm,inbox,paymentNote);

    let view=null, pending=null, inboxCheck=null, expiryTimer, identity=null;
    const configured=connection=>connection?.consent===1 && /^[A-Za-z0-9]{16}$/.test(connection.key||'') &&
      typeof connection.contributorToken==='string' && connection.contributorToken.length>=32 &&
      !!root.ProfileIntelBackend.cleanUrl(connection.backendUrl);
    function changedConnection(current) {
      return identity?.key!==current?.key || identity?.contributorToken!==current?.contributorToken ||
        identity?.backendUrl!==current?.backendUrl;
    }
    function player(id,name) {
      const link=make('a',name);
      if (Number.isSafeInteger(id)&&id>0) link.href='/profiles.php?XID='+id;
      return link;
    }
    function line(section,title,subtitle,actions=[]) {
      const row=make('div'), info=make('div');
      row.className='ghost-revive-row';
      info.append(title,make('small',subtitle));
      row.append(info);
      if (actions.length) {
        const controls=make('div');
        controls.className='ghost-revive-actions';
        controls.append(...actions);
        row.append(controls);
      }
      section.append(row);
    }
    function render() {
      clearTimeout(expiryTimer);
      const connection=getConnection();
      const ready=configured(connection);
      const agreed=agree.checked||getConsent()===1;
      connect.hidden=ready;
      consent.hidden=!ready||getConsent()===1;
      refresh.hidden=!ready;
      patients.hidden=!view?.hospitalized;
      listingForm.hidden=!view||view.hospitalized;
      inbox.hidden=!view;
      paymentNote.hidden=!view;
      const at=Date.now();
      const live=value=>Date.parse(value.expires_at)>at;
      const offers=view?.offers.filter(live)||[];
      const myListing=view?.listing&&live(view.listing)?view.listing:null;
      const requests=view?.requests||[];
      const active=requests.some(row=>row.outgoing&&live(row)&&['pending','accepted'].includes(row.status));
      patients.replaceChildren(make('h3',view?.location?'Revivers in '+view.location:'Find a Reviver'));
      if (view?.hospitalized && !view.location) {
        patients.append(make('p','Torn did not confirm your hospital location.'));
      } else if (view?.hospitalized && !view.canRequest) {
        patients.append(make('p','Set your Torn revives to Everyone, then check again.'));
      } else if (view?.hospitalized && !offers.length) {
        patients.append(make('p','No revivers available in '+view.location+'.'));
      } else {
        for (const offer of offers) {
          const ask=button('Request revive','request',()=>send('request',{offer:offer.offer_id}));
          line(patients,player(offer.owner_id,offer.name),price(offer),[ask]);
        }
      }
      personal.textContent=myListing?'Available in '+myListing.location+' until '+
        new Date(myListing.expires_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+
        ' · '+price(myListing):view?.location?'Offline · '+view.location:'Location unavailable';
      offline.hidden=!myListing;
      publish.textContent=myListing?'Update for 1 hour':'Available for 1 hour';

      inbox.replaceChildren(make('h3','Private requests'));
      if (!requests.length) inbox.append(make('p','No requests yet.'));
      for (const row of requests) {
        const status=['pending','accepted'].includes(row.status)&&!live(row)?'expired':row.status;
        const actions=[];
        const action=(label,operation)=>button(label,operation,()=>send(operation,{request:row.request_id}));
        if (status==='pending') {
          if (row.outgoing) actions.push(action('Cancel','cancel'));
          else actions.push(action('Accept','accept'),action('Decline','decline'));
        } else if (status==='accepted') actions.push(action('Close request','close'));
        const state={pending:'Waiting',accepted:'Accepted',declined:'Declined',cancelled:'Cancelled',expired:'Expired',closed:'Closed'};
        line(inbox,player(row.other_id,row.name),state[status]+' · '+row.location+' · '+price(row),actions);
      }

      for (const control of body.querySelectorAll('[data-revive-operation]')) {
        const operation=control.dataset.reviveOperation;
        control.disabled=operation!=='settings' && (!ready||!agreed||!!pending ||
          operation==='request'&&active || operation==='publish'&&!view?.location);
      }
      const expiries=[...offers,...requests.filter(live),...(myListing?[myListing]:[])].map(row=>Date.parse(row.expires_at));
      if (panel.open&&expiries.length) expiryTimer=setTimeout(render,Math.max(10,Math.min(...expiries)-at+10));
    }

    function sendRequest(connection,operation,fields={}) {
      return request({method:'POST',url:root.ProfileIntelBackend.cleanUrl(connection.backendUrl),
        headers:{'Content-Type':'application/json','x-ghost-torn-key':connection.key,'x-ghost-contributor-token':connection.contributorToken},
        body:JSON.stringify({action:'revive_directory',operation,terms:1,...fields})});
    }

    async function refreshInbox() {
      if (!panel.open||document.hidden||pending||inboxCheck||!view) return;
      const connection=getConnection();
      if(changedConnection(connection)) {clear();return;}
      const now=Date.now();
      if (![view.listing,...view.requests.filter(row=>['pending','accepted'].includes(row.status))]
          .some(row=>row&&Date.parse(row.expires_at)>now)) return;
      const before=view;
      let handle;
      try {
        handle=sendRequest(connection,'inbox');
        inboxCheck=handle;
        const {status,data}=await handle.promise;
        if (inboxCheck!==handle||pending||before!==view||changedConnection(getConnection())||document.hidden||!panel.open) return;
        if (status===401) {clear();return;}
        const next=data?.revives;
        if (status===200&&data?.schema===3&&next&&
            JSON.stringify([before.listing,before.requests])!==JSON.stringify([next.listing,next.requests])) {
          view={...before,listing:next.listing,requests:next.requests};
          message.textContent='Private requests updated.';
          render();
        }
      } catch { /* Players can check manually if the connection drops. */ }
      finally {if(inboxCheck===handle) inboxCheck=null;}
    }

    async function send(operation,fields={}) {
      const connection=getConnection();
      if (pending||!configured(connection)||!panel.open||document.hidden) return;
      if (getConsent()!==1) {
        if (!agree.checked) return;
        try { saveConsent(1); } catch { message.textContent='Couldn\u2019t save your revive consent.'; return; }
      }
      if (changedConnection(connection)) {
        view=null;
        identity=connection;
        if(operation!=='read') {message.textContent='Your connection changed. Check revives again.';render();return;}
      }
      message.textContent='Checking with GHOST…';
      let handle;
      try {
        handle=sendRequest(connection,operation,fields);
        pending=handle;
        render();
        const {status,data}=await handle.promise;
        if (pending!==handle || changedConnection(getConnection()) || !panel.open || document.hidden) return;
        if (status!==200 || data?.schema!==3 || !data.revives) {
          if (status===401) view=null;
          message.textContent=data?.error||'Revive requests are unavailable. Try again.';
          return;
        }
        const previousListing=view?.listing;
        const next=data.revives;
        if (next.hospitalized===null && view) {
          Object.assign(next,{hospitalized:view.hospitalized,canRequest:view.canRequest,location:view.location,offers:view.offers});
        }
        view=next;
        if (view.listing&&!previousListing) {
          amount.value=String(view.listing.amount);
          currency.value=view.listing.currency;
          amount.max=currency.value==='cash'?'1000000000':'100';
          basis.value=view.listing.basis;
        }
        message.textContent=({read:'Revives checked.',publish:'Your listing is live.',offline:'Your listing is offline.',
          request:'Private request sent.',accept:'Request accepted. Open the player\u2019s profile to revive them.',
          decline:'Request declined.',cancel:'Request cancelled.',close:'Request closed.'})[operation];
      } catch {
        if (panel.open&&!document.hidden&&(!handle||pending===handle)) {
          message.textContent='Couldn\u2019t reach GHOST. Check revives before trying again.';
        }
      } finally {
        if (pending===handle) pending=null;
        render();
      }
    }

    function clear() {
      pending?.abort?.();
      inboxCheck?.abort?.();
      pending=inboxCheck=null;
      if (view) {
        view=null;
        message.textContent='';
      }
      render();
    }
    agree.addEventListener('change',render);
    panel.addEventListener('toggle',()=>{
      if (!panel.open) clear();
      else {
        if (!configured(getConnection())) message.textContent='Connect your Torn key in GHOST Settings to find or offer revives.';
        render();
        if (getConsent()===1) void send('read');
      }
    });
    document.addEventListener('visibilitychange',()=>{
      if (document.hidden||changedConnection(getConnection())) clear();
    });
    function place() {
      const title=document.querySelector('#mainContainer .content-title,.content-wrapper .content-title');
      if(title&&title.nextElementSibling!==host) title.after(host);
      else if(!title&&!host.isConnected) document.querySelector('#mainContainer .content-wrapper,#mainContainer')?.prepend(host);
    }
    if (!deferPlacement) {
      place();
      new MutationObserver(place).observe(document.body,{childList:true,subtree:true});
    }
    setInterval(refreshInbox,20000);
    render();
    return host;
  }

  const api={route,price,start,styleHospitalRevives};
  root.ProfileIntelReviveDirectory=api;
  if (typeof module!=='undefined') module.exports=api;
})(globalThis);

(function (root) {
  'use strict';
  const origin='https://api.torn.com';
  const channels=[['itemmarket','Item Market'],['bazaar','Bazaar']];
  const integer=value=>Number.isSafeInteger(value)&&value>=0;

  function route(href) {
    const page=new URL(href);
    return page.origin==='https://www.torn.com' && (page.pathname==='/travelagency.php' ||
      page.pathname==='/page.php' && page.searchParams.get('sid')?.toLowerCase()==='travel');
  }

  function urlFor(source,offset=0) {
    return origin+'/v2/user/'+source+'?'+(source==='bazaar'?'limit=20&':'')+'offset='+offset;
  }

  function acceptsUrl(url) {
    return /^https:\/\/api\.torn\.com\/v2\/user\/(?:itemmarket\?offset=|bazaar\?limit=20&offset=)(?:0|[1-9]\d{0,8})$/.test(url);
  }

  function readPage(source,payload,offset) {
    const bazaar=source==='bazaar'?payload?.bazaar:null;
    if (source==='bazaar' && typeof bazaar?.exists!=='boolean') throw Error('Torn did not return your bazaar.');
    const listings=source==='bazaar'?bazaar.items:payload?.itemmarket;
    if (!Array.isArray(listings)) throw Error('Torn did not return your listings.');

    const rows=listings.map(entry=>{
      const item=bazaar?entry:entry?.item;
      const quantity=bazaar?entry?.quantity:entry?.available;
      if (!integer(item?.id)||item.id===0||!integer(quantity)||typeof item.name!=='string'||!item.name.trim()) {
        throw Error('Torn returned a listing GHOST could not read.');
      }
      return {id:item.id,name:item.name,quantity,price:integer(entry.price)?entry.price:null};
    });
    const next=payload._metadata?.links?.next;
    let nextOffset=null;
    if (next!=null) {
      const link=new URL(next,origin);
      const raw=link.searchParams.get('offset');
      const ownedPath=link.pathname==='/v2/user/'+source || link.pathname.replace(/\/$/,'')==='/v2/user' &&
        link.searchParams.getAll('selections').length===1 && link.searchParams.get('selections')===source;
      if (link.origin===origin && ownedPath &&
          link.searchParams.getAll('offset').length===1 && /^[1-9]\d{0,8}$/.test(raw||'') && Number(raw)>offset) {
        nextOffset=Number(raw);
      } else {
        throw Error('Torn returned an unreadable next page.');
      }
    }
    return {rows,nextOffset,complete:next===null||bazaar?.exists===false,
      bazaarStatus:bazaar?(!bazaar.exists?'No bazaar':bazaar.is_open===true?'Open':bazaar.is_open===false?'Closed':null):null};
  }

  function missingNames(previous,current) {
    if (!previous?.complete||!current?.complete) return [];
    const remaining=new Set(current.rows.filter(row=>row.quantity>0).map(row=>row.id));
    return [...new Set(previous.rows.filter(row=>row.quantity>0&&!remaining.has(row.id)).map(row=>row.name))];
  }

  const travelTitles=new Set(['travel','travel agency','traveling','travelling','abroad',
    'argentina','canada','cayman islands','china','hawaii','japan','mexico','south africa',
    'switzerland','torn','uae','united arab emirates','united kingdom']);

  function placeTravelPanels(document,listings,revives) {
    const heading=[...document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"],.content-title')]
      .find(node=>travelTitles.has(node.textContent.trim().toLowerCase()) &&
        !node.closest('#sidebar,#sidebarroot,nav,[hidden],[aria-hidden="true"]'));
    // The in-flight heading sits in a fixed-height flex row. Mount after the whole app header.
    const travelHeader=document.querySelector('#travel-root > [class^="appHeaderWrapper__"],#travel-root > [class*=" appHeaderWrapper__"]');
    const title=travelHeader || heading?.closest('.content-title,header') || heading;
    if (!title) return;
    if (title.nextElementSibling!==listings) title.after(listings);
    if (revives && listings.nextElementSibling!==revives) listings.after(revives);
  }

  function start({document,window,request,getConnection,openSettings,css,revivePanel}) {
    const make=(tag,label)=>{
      const node=document.createElement(tag);
      if (label!==undefined) node.textContent=label;
      return node;
    };
    const host=make('div');
    host.id='ghost-my-listings';
    const style=make('style',css);
    const panel=make('details');
    panel.className='intel ghost-listings';
    const toolbar=make('div');
    toolbar.className='ghost-listings-toolbar';
    const refresh=make('button','Check listings');
    const connect=make('button','Open GHOST Settings');
    refresh.type=connect.type='button';
    const notice=make('span');
    notice.setAttribute('role','status');
    toolbar.append(refresh,connect,notice);
    panel.append(make('summary','GHOST · My Listings'),toolbar);
    host.attachShadow({mode:'open'}).append(style,panel);

    const sections=channels.map(([source,label])=>{
      const section=make('section');
      const status=make('p');
      status.setAttribute('role','status');
      const content=make('div');
      const more=make('button','Load more');
      more.type='button';
      section.append(make('h3',label),status,content,more);
      panel.append(section);
      const state={source,section,status,content,more,snapshot:null,previous:null,handle:null,error:''};
      more.addEventListener('click',event=>{
        const offset=state.snapshot?.nextOffset;
        if(event.isTrusted&&offset!==null&&offset!==undefined) void load(state,offset);
      });
      return state;
    });

    const time=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'});
    const savedKey=()=>{
      const connection=getConnection();
      return connection?.consent===1&&/^[A-Za-z0-9]{16}$/.test(connection.key||'')?connection.key:null;
    };
    let key=savedKey();
    const active=()=>host.isConnected&&panel.open&&!document.hidden&&route(window.location.href);
    function render() {
      const loading=sections.some(state=>state.handle);
      refresh.disabled=!key||loading;
      refresh.textContent=sections.some(state=>state.snapshot)?'Refresh listings':'Check listings';
      connect.hidden=!!key;
      notice.textContent=key?'Only your listings, checked directly with Torn.':'Save a Torn API key with Limited access to check your listings.';
      for (const {section,status,content,more,handle,snapshot,error,previous} of sections) {
        section.hidden=!handle&&!snapshot&&!error;
        more.hidden=snapshot?.nextOffset==null;
        more.disabled=!!handle;
        status.textContent=[
          handle?'Checking…':error,
          snapshot?.bazaarStatus,
          snapshot?'Checked '+time.format(snapshot.at):'',
          snapshot?.nextOffset!=null?'More listings available':''
        ].filter(Boolean).join(' · ');
        content.replaceChildren();
        if (!snapshot) continue;
        const entries=snapshot.rows.filter(row=>row.quantity>0);
        if (entries.length) {
          const table=make('table');
          const headings=make('tr');
          for (const label of ['Item','Left','Price each']) {
            const heading=make('th',label);
            heading.scope='col';
            headings.append(heading);
          }
          const head=make('thead');
          head.append(headings);
          table.append(head);
          const body=make('tbody');
          for (const row of entries) {
            const line=make('tr');
            line.append(make('td',row.name),make('td',row.quantity.toLocaleString()),
              make('td',row.price===null?'—':'$'+row.price.toLocaleString()));
            body.append(line);
          }
          table.append(body);
          content.append(table);
        } else content.append(make('p',snapshot.nextOffset==null?'No active listings.':'No active listings on this page.'));
        const removed=missingNames(previous,snapshot);
        if (removed.length) {
          const names=removed.slice(0,3).join(', ')+(removed.length>3?' and '+(removed.length-3)+' more':'');
          content.append(make('p','No longer listed: '+names));
        }
      }
    }

    function connectionChanged() {
      const next=savedKey();
      if (key===next) return;
      key=next;
      for (const state of sections) {
        state.handle?.abort?.();
        state.handle=state.snapshot=state.previous=null;
        state.error='';
      }
      render();
    }

    async function load(state,offset) {
      const currentKey=key;
      if (!active()||!currentKey||currentKey!==savedKey()||state.handle) return;
      let handle;
      state.error='';
      try {
        handle=request({url:urlFor(state.source,offset),headers:{Authorization:'ApiKey '+currentKey}});
        state.handle=handle;
        render();
        const {status,data}=await handle.promise;
        if (state.handle!==handle||currentKey!==savedKey()||!active()) return;
        const code=data?.error?.code;
        if ([401,403].includes(status)||[2,10,13,16,18].includes(code)) {
          state.snapshot=state.previous=null;
          throw Error('Torn denied access. Check your key\u2019s Limited permissions.');
        }
        if (status===429||code===5) throw Error('Torn is limiting requests. Try again later.');
        if (status!==200||data?.error) throw Error('Torn could not check your listings right now.');
        const page=readPage(state.source,data,offset);
        if (offset===0) state.previous=state.snapshot?.complete?state.snapshot:null;
        const rows=offset>0?[...state.snapshot.rows,...page.rows]:page.rows;
        // Only compare complete single responses. Listings can move between paginated requests.
        state.snapshot={...page,rows,complete:page.complete&&offset===0,at:Date.now()};
      } catch (error) {
        if ((!handle||state.handle===handle)&&currentKey===savedKey()&&active()) {
          state.error=/^Torn /.test(error.message)?error.message:'Couldn\u2019t reach Torn. Try again.';
        }
      } finally {
        if (state.handle===handle) state.handle=null;
        connectionChanged();
        render();
      }
    }

    refresh.addEventListener('click',event=>{
      if (!event.isTrusted) return;
      connectionChanged();
      for (const state of sections) void load(state,0);
    });
    connect.addEventListener('click',event=>{if(event.isTrusted)openSettings(connect);});
    panel.addEventListener('toggle',()=>{
      connectionChanged();
      if (!panel.open) for(const state of sections) {
        const handle=state.handle;
        state.handle=null;
        handle?.abort?.();
      }
      render();
    });
    document.addEventListener('visibilitychange',connectionChanged);
    function place() {
      placeTravelPanels(document,host,revivePanel);
    }
    place();
    new MutationObserver(place).observe(document.body,{childList:true,subtree:true});
    render();
    return connectionChanged;
  }

  const api={route,urlFor,acceptsUrl,readPage,missingNames,placeTravelPanels,start};
  root.ProfileIntelMyListings=api;
  if (typeof module!=='undefined') module.exports=api;
})(globalThis);

(function(root){
  'use strict';

  function areasPlacement(sidebar) {
    const heading=[...sidebar.querySelectorAll('h2')].find(node=>node.textContent.trim()==='Areas');
    const block=heading?.closest('[class*="sidebar-block_"]') ||
      sidebar.querySelector('[class*="areas___"]');
    const links=block?.querySelector('div[class*="toggle-content_"]') ||
      sidebar.querySelector('[class*="areas___"]');
    return {heading,links};
  }

  function mount({document,css,openSettings,installFont}) {
    let sidebar, host, frame=null;
    function place(){
      sidebar=document.querySelector('#sidebarroot') || document.querySelector('#sidebar');
      if (!sidebar) return;
      const {heading,links}=areasPlacement(sidebar);
      if (!host) {
        installFont();
        host=document.createElement('div');
        host.id='ghost-sidebar-settings';
        const shadow=host.attachShadow({mode:'open'});
        const style=document.createElement('style'); style.textContent=css;
        const button=document.createElement('button');
        button.className='ghost-sidebar-button';
        button.type='button';
        button.setAttribute('aria-haspopup','dialog');
        button.setAttribute('aria-label','GHOST settings');
        button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V10a7 7 0 0 1 14 0v10l-3-2-4 3-4-3-3 2Z"/><circle cx="9.5" cy="10" r=".85"/><circle cx="14.5" cy="10" r=".85"/><path d="M14.5 13h-4a2 2 0 0 0 0 4h4v-2h-2"/></svg><span>GHOST</span>';
        button.addEventListener('click',()=>openSettings(button));
        shadow.append(style,button);
      }
      if (links) {
        if (links.firstElementChild!==host) links.prepend(host);
      } else if (heading) {
        if (heading.nextElementSibling!==host) heading.after(host);
      } else {
        const nav=sidebar.querySelector('#sidebar')||sidebar;
        if (host.parentElement!==nav) nav.prepend(host);
      }
    }

    const observer=new MutationObserver(records=>{
      if (host?.isConnected && !records.some(record=>sidebar?.contains(record.target))) return;
      if (frame!==null) return;
      frame=requestAnimationFrame(()=>{frame=null;place();});
    });
    observer.observe(document.body,{childList:true,subtree:true});
    place();
  }

  root.ProfileIntelSidebar={mount};
})(globalThis);

globalThis.ProfileIntelFont = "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MAAwAE8AeABhAG4AaQB1AG0ALQBFAHgAdAByAGEATABpAGcAaAB0AFMAZQB2AGUAcgBpAG4AIABNAGUAeQBlAHIAaAB0AHQAcABzADoALwAvAHMAZQB2AC4AZABlAHYAVABoAGkAcwAgAEYAbwBuAHQAIABTAG8AZgB0AHcAYQByAGUAIABpAHMAIABsAGkAYwBlAG4AcwBlAGQAIAB1AG4AZABlAHIAIAB0AGgAZQAgAFMASQBMACAATwBwAGUAbgAgAEYAbwBuAHQAIABMAGkAYwBlAG4AcwBlACwAIABWAGUAcgBzAGkAbwBuACAAMQAuADEALgAgAFQAaABpAHMAIABsAGkAYwBlAG4AcwBlACAAaQBzACAAYQB2AGEAaQBsAGEAYgBsAGUAIAB3AGkAdABoACAAYQAgAEYAQQBRACAAYQB0ADoAIABoAHQAdABwAHMAOgAvAC8AcwBjAHIAaQBwAHQAcwAuAHMAaQBsAC4AbwByAGcALwBPAEYATABoAHQAdABwAHMAOgAvAC8AcwBjAHIAaQBwAHQAcwAuAHMAaQBsAC4AbwByAGcALwBPAEYATABPAHgAYQBuAGkAdQBtAEUAeAB0AHIAYQBMAGkAZwBoAHQATwB4AGEAbgBpAHUAbQBSAG8AbQBhAG4AVwBlAGkAZwBoAHQATABpAGcAaAB0AE0AZQBkAGkAdQBtAFMAZQBtAGkAQgBvAGwAZABCAG8AbABkAEUAeAB0AHIAYQBCAG8AbABkAE8AeABhAG4AaQB1AG0AUgBvAG0AYQBuAC0ARQB4AHQAcgBhAEwAaQBnAGgAdABPAHgAYQBuAGkAdQBtAFIAbwBtAGEAbgAtAEwAaQBnAGgAdABPAHgAYQBuAGkAdQBtAFIAbwBtAGEAbgAtAFIAZQBnAHUAbABhAHIATwB4AGEAbgBpAHUAbQBSAG8AbQBhAG4ALQBNAGUAZABpAHUAbQBPAHgAYQBuAGkAdQBtAFIAbwBtAGEAbgAtAFMAZQBtAGkAQgBvAGwAZABPAHgAYQBuAGkAdQBtAFIAbwBtAGEAbgAtAEIAbwBsAGQATwB4AGEAbgBpAHUAbQBSAG8AbQBhAG4ALQBFAHgAdAByAGEAQgBvAGwAZAAAAAACAAAAAAAA/7UAMgAAAAAAAAAAAAAAAAAAAAAAAAAAAXcAAAAkACUAJgAnACgAKQAqACsALAAtAC4ALwAwADEAMgAzADQANQA2ADcAOAA5ADoAOwA8AD0ArQDJAMcArgBiAGMAkABkAMsAZQDIAMoAzwDMAM0AzgDpAGYA0wDQANEArwBnAJEA1gDUANUAaADrAO0BAgEDAQQA/QD/AQUBBgEHAQgBCQEKAPgBCwEMAQ0A+gEOAQ8BEAERAOIBEgETARQBFQEWALABFwEYARkBGgD7AOQBGwEcAR0BHgEfASAAuwEhASIA5gEjASQBJQCfAJcBJgBEAEUARgBHAEgASQBKAEsATABNAE4ATwBQAFEAUgBTAFQAVQBWAFcAWABZAFoAWwBcAF0AiQBqAGkAawBtAGwAbgCgAG8AcQBwAHIAcwB1AHQAdgB3AOoAeAB6AHkAewB9AHwAoQB/AH4AgACBAOwA7gC6AScBKAEpAP4BAAEqAQEBKwEsAS0BLgD5AS8BMAExANcBMgEzATQBNQDjATYBNwE4ATkBOgCxATsBPAE9AT4A/ADlAT8BQAFBAUIBQwFEAUUBRgDnAKYBRwFIAUkBSgFLAJsA2ADhAUwAnQCeAU0BTgFPAVABUQFSAVMBVAFVAVYBVwFYAVkBWgFbAVwBXQFeAV8BYAFhAWIBYwFkAWUBZgFnABMAFAAVABYAFwAYABkAGgAbABwBaAFpAWoBawFsAW0BbgD1APQA9gFvAXABcQFyAXMBdAF1AEIAEACyALMACwA+AF4AxADFAAwAQABgAKkAtgC0AL4AqgC3ALUAvwAEAAUABgAIAAkACgANAA8AEQASAB0AHgAiACMAPwCjAIYAiADDAKIAggDCAIcAqwDGAA4AHwAgACEAXwBhAKQAkwDwALgAvACYAKgAmgCZAO8BdgF3AKUAkgCcAKcAjwCUAJUABwCEAIUAvQCWAXgBeQF6AEEAQwCOANoAjQDeANsA3ADdAOAA2QDfAOgAiwCKAIMAjAF7ALkAAwF8AAEAAgF9AX4HQW1hY3JvbgZBYnJldmUHQW9nb25lawZEY2Fyb24GRGNyb2F0B0VtYWNyb24KRWRvdGFjY2VudAdFb2dvbmVrBkVjYXJvbgd1bmkwMTIyB0ltYWNyb24HSW9nb25lawd1bmkwMTM2BkxhY3V0ZQd1bmkwMTNCBkxjYXJvbgZOYWN1dGUHdW5pMDE0NQZOY2Fyb24HT21hY3Jvbg1PaHVuZ2FydW1sYXV0BlJhY3V0ZQd1bmkwMTU2BlJjYXJvbgZTYWN1dGUHdW5pMDE2MgZUY2Fyb24HVW1hY3JvbgVVcmluZw1VaHVuZ2FydW1sYXV0B1VvZ29uZWsGWmFjdXRlClpkb3RhY2NlbnQHdW5pMDIxOAd1bmkwMjFBB3VuaTFFOUUHdW5pMjExMwdhbWFjcm9uBmFicmV2ZQdhb2dvbmVrBmRjYXJvbgdlbWFjcm9uCmVkb3RhY2NlbnQHZW9nb25lawZlY2Fyb24HdW5pMDEyMwdpbWFjcm9uB2lvZ29uZWsHdW5pMDEzNwZsYWN1dGUHdW5pMDEzQwZsY2Fyb24GbmFjdXRlB3VuaTAxNDYGbmNhcm9uB29tYWNyb24Nb2h1bmdhcnVtbGF1dAZyYWN1dGUHdW5pMDE1NwZyY2Fyb24Gc2FjdXRlB3VuaTAxNjMGdGNhcm9uB3VtYWNyb24FdXJpbmcNdWh1bmdhcnVtbGF1dAd1b2dvbmVrBnphY3V0ZQp6ZG90YWNjZW50B3VuaTAyMTkHdW5pMDIxQgd1bmkwMjM3B3VuaUZCMDEHdW5pRkIwMgd1bmkwMkM5B3VuaTAzMDAHdW5pMDMwMQd1bmkwMzAyB3VuaTAzMDMHdW5pMDMwNAd1bmkwMzA2B3VuaTAzMDcHdW5pMDMwOAd1bmkwMzBBB3VuaTAzMEIHdW5pMDMwQwd1bmkwMzI2B3VuaTAzMjcHdW5pMDMyOAt1bmkwMzBDLmFsdAt1bmkwMzI2LmFsdAt1bmkwMzAwLmNhcAt1bmkwMzAxLmNhcAt1bmkwMzAyLmNhcAt1bmkwMzAzLmNhcAt1bmkwMzA0LmNhcAt1bmkwMzA2LmNhcAt1bmkwMzA3LmNhcAt1bmkwMzA4LmNhcAt1bmkwMzBBLmNhcAt1bmkwMzBCLmNhcAt1bmkwMzBDLmNhcAhvbmUucG51bQlmb3VyLnBudW0Kc2V2ZW4ucG51bQl6ZXJvLnplcm8HdW5pMDBCMgd1bmkwMEIzB3VuaTAwQjkHdW5pMjA3MAd1bmkyMDc0B3VuaTIwODAHdW5pMjA4MQd1bmkyMDgyB3VuaTIwODMHdW5pMjA4NAd1bmkyMjE1B3VuaTIyMTkERXVybwd1bmkyMEJBB3VuaTIwQkQJZXN0aW1hdGVkB3VuaTAwQTAHdW5pMDBBRAd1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AAYABgARAAsACwAPAAwADAAHABAAEAASABQAFAAEABYAFgATABcAFwAUABgAGAAVABkAGQAEABsAIAACADcANwAEADkAOwACAEkASQAPAEoATQAHAFoAWwAEAGAAYAAEAGUAZQAEAGYAZgAWAG8AbwAOAHAAcAABAHQAdAAFAHUAdQALAHoAegABAHsAewAQAH4AfgABAH8AfwAMAIAAgAAXAIEAgQAFAIIAggAMAIMAgwAFAIQAhAALAJIAlAAGAJ0AoAABAKEAoQAMAKMAowAMAKkAqgAGAK8AsAABALEAsQAGALQAtAAFALUAtgALAL8AvwAOAMAAwAAQAMEAwQAOAMcAygABAMsAzQAFARABEAADAREBEwAIARQBFgANARcBGAADAR0BHgAJASABIAAIASEBIgAJASMBIwAIASUBJQAKASkBKgAKASsBLAADAS0BLQAJATIBMgADATcBNwADATsBOwADAW0BbQAKAAIAQgABAAEAAwAKAAoADgAUABQABgAWABYADwAXABcAEAAYABgAEQAZABkABgAbACEAAwA3ADcABgA5ADsAAwBaAFsABgBgAGAABgBlAGUABgBqAGoABABsAG4AAQBwAHAAAQBzAHMAEgB2AHcAAgB4AHgAAQB5AHkAAgB6AHoAAQB7AHsAAgB8AHwAAQB+AH4AAgB/AH8ACwCAAIAAEwCBAIEACQCCAIIACwCDAIMACQCFAIsABACMAJAAAQCRAJEACgCTAJQACgCVAJUAAQCWAJYAAgCXAJwAAQCdAKAAAgChAKEACwCjAKMACwCkAKYABACnALAAAQCxALEACgC5ALsAAgC8AL4AAQDAAMAAAgDCAMQAAQDHAMoAAgDLAM0ACQDPAM8AAQDYANkABQEQARAABwERARMACAEXARgABwEZARsADAEcARwACAEdAR4ABQEfAR8ACAEhASIABQElASUABQEpASoABQErAS0ABwEwATAABQEyATIADQE7ATsABwFtAW0ABQFuAW4ADQAEAAAAAQAIAAEADAAcAAIAXADmAAIAAgDaAOcAAADqAPQADgACAAoAAQAaAAAAIQAhABoAMgAyABsAUwBTABwAagCDAB0AiwCLADcAnACcADgAswCzADkAvgC+ADoA0QDRADsAGQAAAGYAAABmAAAAZgAAAGYAAABmAAAAZgAAAGYAAABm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Ah0AEYGFgAEACAAHAAAAgAIRABGBhYABAAgABwAAAIACQwBcgYWAAQAIAAcAAACAAkwAXIGFgAEACAAHAAAAgAJDAFyBhYABAAgABwAAAIACKgBYgYWAAQAIAAcAAACAAlEAHYGFgAEACAAHAAAAgAIRAB2BhYABAAgABwAAAIACWAAdgYWAAQAIACoAAACAARcXRQCVAJUAaQCZAJUAlQZGRhcXMQBGgQEoNIEFfmURDXFxgQHF04MAgAEACAAHAAAAgAInACaBhYABAAgABwAAAIACHAAmgYWAAQAIAAcAAACAAicAJoGFgAEACAAHAAAAgAIdABGBhYABAAgABwAAAIACHQARgYWAAQAIACAAAA8OAAECAgICAgIBAgICAQICDu/vDx1HHUcdD20dyR1tHQYg4ACPKrlxgQUicY+P3gAAgAEACAAHAAAAgAIdABGBhYABAAgABwAAAIACEQARgYWAAQAIAAcAAACAAh0AEYGFgAEACAAHAAAAgAIdABGBhYABAAgABwAAAIACEQARgYWAAQAIAAcAAACAAh0AEYGFgAEACAAHAAAAgAIdACqBhYABAAgABwAAAIACKgAqgYWAAQAIAAcAAACAAh0AEYGFgAEACAAHAAAAgAIdABGBhYABAAgABwAAAIACHQARgYWAAQAIAAcAAACAAiYAEYGFgAEACAAHAAAAgAI7AEyBhYABAAgABwAAAIACHQARgYWAAQAIAAcAAACAAh0AEYGFgAEACAAHAAAAgAIdABGBhYABAAgABwAAAIACEQARgYWAAQAIAAcAAACAAh0AKoGFgAEACABAAAAABe/v7w8iIkAAkBclNzc3NxhMHR0Iubm5uQgICJodbW1tACaBgADgggWiKioqACCCDSNxcXEiCLm5uRiPj4/ehACAAQAIAEoAAAAO7++F7u/v7+8PAiIiIiIjQACMEyIi7++3pKSkpPMdbW1tbVoiIgARgYAFcXHl6e/ggwXg7+nlcXGBDVgN8trej4+Pj97a8g1YhACAAQAIABIAAAkIAQIBAgIBAgICCO9p+KgiIghpEQURaWkZERmCAIABAAgABQAAAIEAaYGEgAEACAAgAAAPDgACAQICAgEBAgICAgECAg4H7weo+PwmCCJpGagZaRGADSIi+KjyERH4GWnMzBwAAIABAAgAGgAADAsBAgECAQIBAQIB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AhEAEYGFgAEACAAHAAAAgAIRABGBhYABAAgABwAAAIACLgBMgYWAAQAIACoAAAAV7+9paQgiIiIiCGlpafioqKio+GkAEYGCBBEREfgZgwdpaWkZ+KioqIMAgAEACAAHAAAAgAIuAEyBhYABAAgABwAAAIACEQARgYWAAQAIAAcAAACAAhEAEYGFgAEACAAHAAAAgAImABGBhYABAAgABwAAAIACEQAdgYWAAQAIAAcAAACAAhEAHYGFgAEACAAHAAAAgAJJAHGBhYABAAgAIgAAEA8AAQICAgICAgIBAgICAQICD+/vCKjvqCIdIghpGagZaREHGfgR5C0ALeSBBRlpqKj4AIABAAgABwAAAIACEQARgYWAAQAIAAcAAACAAhEAEYGFgAEACAAHAAAAgAImABGBhYABAAgABwAAAIACEQARgYWAAQAIAAUAAACAAAiDhYABAAgAAgAAAIWFAIABAAgABwAAAIACNQBYgYWAAQAIAAcAAACAAkcAWIGFgAEACAAHAAADAgECAgLvaVgAEYGAAQAIAAcAAACAAjIAbYGFgAEACAAGAAACAQECATVpAdoAgAEACAAHAAAAgAI5AGmBhYABAAgABgAAAgEBAkEAkQC5gYABAAgAKAAAAADugQJ6emJAAI8Eenp6bW2CAhkAeoEBGyaBC2xfEQRca2b8/Gm9zoMAgAEACAAHAAAAgAIRABGBhYABAAgABwAAAIACEQARgYWAAQAIAAcAAACAAhEAEYGFgAEACAAHAAAAgAIRABGBhYABAAgABwAAAIACEQARgYWAAQAIAGEAAAAw7+/vCAT1+v/w6wQEBDc3N+cEBNrw//r1BAjvaWkZDb29vb0NGWlpN4qKitrnNzcA84ESGfgRERERHRERERH43t4ZaWlpH4IA9IMTGWlpaWkZ+KioqKj4NDT4qKioqPiDgAEACAAHAAAAgAIiAEOBhYABAAgABwAAAIACEQBDgYWAAQAIAAcAAACAAiIAQ4GFgAEACAAHAAAAgAIRABGBhYABAAgABwAAAIACEQARgYWAAQAIAAcAAACAAhEAEYGFgAEACAAHAAAAgAImAEOBhYABAAgABgAAAgEBAgFnQwEVAIABAAgABwAAAIACEQARgYWAAQAIAAcAAACAAhEAEYGFgAEACAAHAAAAgAIRABGBhYABAAgABwAAAIACJgAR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";
globalThis.ProfileIntelStyles = "/* GHOST Graphite: original game-window surfaces, protected inside the shadow root. */\n:host{display:block;clear:both;min-width:0;max-width:100%;margin:0;color-scheme:dark;container:intel / inline-size}\n*{box-sizing:border-box}\n.intel,.settings{--ghost-text:#e5e8e9;--ghost-muted:#a4afb3;--ghost-cyan:#75cbd5;--ghost-line:#101315;--ghost-font:\"Segoe UI\",Arial,sans-serif;--ghost-display:\"Bahnschrift SemiCondensed\",\"Bahnschrift\",\"Arial Narrow\",\"Segoe UI\",sans-serif;font:12px/1.5 var(--ghost-font)!important;color:var(--ghost-text);text-align:left;color-scheme:dark}\n.intel *,.settings *{font-family:var(--ghost-font)!important}\nbutton{font:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}\nbutton:focus-visible,a:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid #8ce0e8;outline-offset:3px}\n[hidden]{display:none!important}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}\n/* Native inline instrument. The header is its frame, not another floating card. */\n.intel{position:relative;isolation:isolate;margin:10px;padding:0 0 8px;border:1px solid #080b0d;border-radius:4px;background:linear-gradient(110deg,#2b3033,#24282b 70%);box-shadow:0 2px 5px #0005,inset 0 0 0 1px #68737833;overflow:hidden}\n.intel:before{content:\"\";position:absolute;inset:0 auto 0 0;width:2px;background:#65bdc9;opacity:.7;pointer-events:none}\n.intel-head,.heading,.tools,.badges,.build{display:flex;align-items:center}\n.intel-head{justify-content:space-between;gap:6px;min-height:34px;padding:4px 7px 4px 10px;margin:0 0 7px;border-bottom:1px solid #080b0d;background:linear-gradient(#50585d,#3a4247 52%,#30373c);box-shadow:inset 0 1px #9da9af42,0 1px #8b989d1a}\n.heading{gap:6px;min-width:0}.ghost-mark{width:18px;height:21px;flex:none;fill:#14252a;stroke:#86d6df;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}.ghost-mark circle{fill:#c0eff2;stroke:none}.ghost-mark .ghost-g{stroke-width:1.35}\n.intel .brand{font-family:var(--ghost-display)!important;font-size:12px;font-weight:750;letter-spacing:1.7px;color:#edf7f8;text-shadow:0 1px #101517}.dot{width:5px;height:5px;flex:none;border-radius:50%;background:#788287;box-shadow:0 0 0 2px #14191d}.dot[data-connected=true]{background:#a7d56b}.age{min-width:0;font-size:9px;color:#c0c8cb;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tools{gap:4px;flex:none}\n.icon,.detail-actions button,.settings button{border:1px solid #101416;border-radius:3px;background:linear-gradient(#50585d,#363e43 49%,#2a3034 51%,#242a2e);color:#e2e8ea;box-shadow:inset 0 1px #aab7bd3b,0 1px 2px #0005;text-shadow:0 1px #101416}\n.icon{display:grid;place-items:center;width:25px;height:25px;min-height:25px;padding:5px}.icon svg{width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}.icon:hover,.detail-actions button:hover,.settings button:hover{color:#b8f1f5;border-color:#79c8d080;background:linear-gradient(#58656c,#3b4b53 49%,#293940 51%,#26333a)}.icon[aria-expanded=true]{color:#a5e4eb;background:#162b32;box-shadow:inset 0 1px 4px #0006}.icon[aria-expanded=true] svg{transform:rotate(180deg)}\n.combat-line{display:flex;align-items:center;flex-wrap:wrap;gap:5px 9px;min-height:26px;margin:0 10px 5px}.values{display:flex;align-items:baseline;gap:11px;min-width:0;font-variant-numeric:tabular-nums}.metric{position:relative;min-width:0}.metric-label{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}.ff-metric{display:flex;align-items:baseline;gap:4px}.ff-metric:before{content:'FF';font-size:10px;font-weight:750;color:#9bc6cc}.intel .total,.intel .ff{font-family:var(--ghost-display)!important;font-size:23px;font-weight:700;letter-spacing:-.5px;line-height:1.15;overflow-wrap:anywhere}.total{color:#f4f6ef;text-shadow:0 1px #000}.intel .ff{font-size:20px;color:#9ed8df}.intel .total.total-range{font-size:18px}.intel .ff.ff-range{font-size:16px}.total[data-empty=true],.ff[data-empty=true]{color:#939da1;text-shadow:none}.ff[data-risk=high]{color:#e6b16d}.ff[data-risk=severe]{color:#ee9193}.ff[data-risk=moderate]{color:#e0c07a}.ff[data-risk=low],.ff[data-risk=minimal]{color:#aed78a}\n.badges{gap:4px;flex-wrap:wrap}.pill{font-size:9px;font-weight:600;line-height:15px;padding:0 5px;border:1px solid #0d1417;border-radius:2px;background:#1c2226;color:#b7c2c7;white-space:nowrap;box-shadow:inset 0 1px 2px #0004}\n.risk[data-risk=verified],.risk[data-risk=low],.risk[data-risk=minimal]{color:#b3d994;background:#253022}.risk[data-risk=model],.risk[data-risk=moderate]{color:#e4c681;background:#332e21}.risk[data-risk=observed]{color:#9ed9df;background:#203136}.risk[data-risk=high]{color:#ecc089;background:#392c20}.risk[data-risk=severe]{color:#f0a4a5;background:#382326}.revive[data-available=false]{color:#df999b}.revive[data-available=true]{color:#b3d994}.revive[data-available=restricted]{color:#d8bf87}\n.provider-credit{color:#a7dce2;text-decoration:none;background:#203036}.estimate-label{display:inline-block;font-size:9px;font-weight:600;color:#b4c1c5;margin-right:4px;vertical-align:middle;letter-spacing:.2px}\n.status-line{margin:0 10px;padding:2px 0 6px;font-size:10px;color:#b5bfc3;overflow-wrap:anywhere}.build{margin:0 10px;gap:7px;flex-wrap:wrap;border-top:1px solid #14191c;box-shadow:0 -1px #65747b20;padding-top:5px;min-height:21px}.caption{font-size:8px;font-weight:700;letter-spacing:1.3px;color:#8ca2aa}.build-name{font-size:10px;color:#c8d4d8;order:1}.fights{margin-left:auto;font-size:9px;color:#9caeb6;order:2}.distribution{margin:4px 10px 0}.distribution-empty{font-size:10px;color:#99a8ae;line-height:1.5}.bars{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.stat{min-width:0;--stat:#d7ad7e}.stat[data-stat=defense]{--stat:#acc88a}.stat[data-stat=speed]{--stat:#7dc5d5}.stat[data-stat=dexterity]{--stat:#b1b9d0}.stat-head{display:flex;justify-content:space-between;gap:2px;margin-bottom:3px;font-variant-numeric:tabular-nums}.stat-label{color:var(--stat);font-size:8px;font-weight:700;letter-spacing:.5px}.stat-percent{color:#adb9bf;font-size:8px}.track{height:5px;border:1px solid #12171a;border-radius:1px;background:#171d20;overflow:hidden}.fill{display:block;height:100%;width:0;background:var(--stat);box-shadow:inset 0 1px #ffffff28}\n.details{margin:8px 10px 0;padding-top:8px;border-top:1px solid #11171a;font-size:11px;color:#c5cdd1;overflow-wrap:anywhere}.details p{margin:0 0 8px}.source{color:#91b9c1}.empty-note,.shares-note{font-size:11px;line-height:1.55;color:#b8c6cc}.detail-actions{display:flex;flex-wrap:wrap;gap:6px}.detail-actions button{min-height:32px;padding:6px 9px;font-size:11px;font-weight:600}.detail-actions button:disabled,.settings button:disabled{opacity:.45;cursor:default}\n.spy-lock{margin:4px 10px;font-size:9px;color:#d3bc8c}.collection-status{margin:6px 10px 0;padding-top:6px;border-top:1px solid #161c20;font-size:9px;color:#9fbfc2}.source-comparison{margin:10px 0}.source-comparison h4{margin:0 0 6px;font-size:10px;color:#c7d8df}.source-comparison table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:9px}.source-comparison th,.source-comparison td{padding:5px 3px;text-align:left;vertical-align:top;overflow-wrap:anywhere;border-bottom:1px solid #687b852e}.source-comparison th:first-child{width:25%}.source-comparison p{font-size:9px;color:#9daeb5;margin:6px 0}.total-model-note{color:#d9c69d;font-size:10px;line-height:1.5}\n/* Control room: a distinct left-side navigation rail on desktop, tabs on PDA. */\ndialog.settings{position:fixed;inset:0;margin:auto;width:calc(100vw - 28px);max-width:780px;max-height:calc(100dvh - 24px);padding:0;overflow:hidden;border:1px solid #090d0f;border-radius:5px;background:#282e32;box-shadow:0 18px 70px #000b,inset 0 0 0 1px #a4b0b536}\ndialog.settings::backdrop{background:#050809bc}\n.settings .settings-head{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:60px;padding:8px 13px;border-bottom:1px solid #0b1013;background:linear-gradient(#626c72,#454f55 48%,#353e44 50%,#30383d);box-shadow:inset 0 1px #c8d4da4a,0 1px #84959f29}\n.settings-identity{display:flex;align-items:center;gap:10px;min-width:0}.settings-identity .ghost-mark{width:28px;height:32px}.settings .settings-kicker{display:block;font-family:var(--ghost-display)!important;font-size:18px;line-height:1.2;font-weight:750;letter-spacing:2.4px;color:#e7f6f8;text-shadow:0 1px #11181d}.settings h2{margin:2px 0 0;font-size:10px;font-weight:500;line-height:1.3;letter-spacing:1.1px;text-transform:uppercase;color:#bbcbd1}.settings-header-state{margin-left:auto;padding:3px 7px;border:1px solid #172027;border-radius:2px;background:#1b262d;font-size:10px;color:#b0bfc5;white-space:nowrap}.settings-header-state[data-connected=true]{color:#bbdca1}.settings-header-state:before{content:'';display:inline-block;width:5px;height:5px;margin-right:6px;border-radius:50%;background:currentColor;vertical-align:1px}\n.settings button{font-size:12px;font-weight:650;min-height:36px;padding:7px 12px;line-height:1.3}.settings .settings-head button{min-width:45px;min-height:32px;padding:6px 9px;font-size:11px}\n.settings form{display:grid;grid-template-columns:142px minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto;height:min(640px,calc(100dvh - 88px));min-height:0;margin:0}\n.settings-tabs{display:grid;grid-template-columns:minmax(0,1fr);grid-auto-rows:min-content;align-content:start;gap:5px;padding:13px 9px;background:linear-gradient(90deg,#1d252b,#222c32);border-right:1px solid #10171c;counter-reset:ghost-tab}\n.settings .settings-tabs button{position:relative;display:flex;align-items:center;gap:9px;text-align:left;min-height:46px;padding:8px;border-radius:2px;border-color:transparent;background:transparent;box-shadow:none;color:#aebdc5;text-shadow:none;overflow-wrap:anywhere}.settings .settings-tabs button:before{counter-increment:ghost-tab;content:'0' counter(ghost-tab);font-family:var(--ghost-display)!important;font-size:10px;font-weight:500;color:#718b98}.settings .settings-tabs button:hover{background:#3e53614d;color:#e5f1f4}.settings .settings-tabs button[aria-selected=true]{border-color:#6485945c;background:linear-gradient(90deg,#314a57,#283a45);color:#b8edf1;box-shadow:inset 2px 0 #76c8d1,inset 0 1px #9fced426}.settings .settings-tabs button[aria-selected=true]:before{color:#9bd9e0}\n.settings-panels{min-width:0;min-height:0;padding:5px 20px 20px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#65777f #20272c;background:linear-gradient(115deg,#2d3439,#272e33)}.settings-panels section{min-width:0}\n.settings .section-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin:12px 0 18px;padding-bottom:13px;border-bottom:1px solid #111a20;box-shadow:0 1px #7b8d9730}.settings h3{font-family:var(--ghost-display)!important;margin:0;font-size:18px;font-weight:650;line-height:1.35;letter-spacing:.2px;color:#edf2f2}.settings .section-heading p{margin:4px 0 0;font-size:12px;line-height:1.5;color:#adbdc6}.connection-state{flex:none;padding:3px 6px;font-size:10px;line-height:1.5;border-radius:2px;background:#192229;border:1px solid #11191e;color:#aebec6;white-space:nowrap;box-shadow:inset 0 1px 3px #0003}.connection-state[data-connected=true]{color:#b7d99b}\n.settings .setting-field{margin:14px 0 8px;min-width:0}.settings .setting-field label{display:block;margin:0 0 6px;font-size:12px;font-weight:650;color:#e0e8ec}.settings input[type=password],.settings input[type=url]{display:block;width:100%;min-width:0;min-height:42px;padding:10px 11px;border:1px solid #0d151a;border-radius:2px;background:#192329;color:#edf5f6;font-size:14px;letter-spacing:.35px;box-shadow:inset 0 1px 5px #0005,0 1px #7e929d30}.settings input::placeholder{color:#80959f}.settings .field-hint{margin:6px 0 0;font-size:12px;line-height:1.6;color:#adbdc5;overflow-wrap:anywhere}.settings a{color:#9adbe3;text-underline-offset:3px}.settings .policy-links{display:flex;flex-wrap:wrap;gap:7px 16px;margin:10px 0 17px;font-size:11px}\n.settings .option-row{display:flex;align-items:flex-start;gap:11px;margin:12px 0;padding:12px;min-height:53px;border:1px solid #121b21;border-radius:2px;background:#242d34;box-shadow:inset 0 1px #899da423,0 1px #61778312;color:#e5edf0;line-height:1.45}.settings .option-row:has(input:checked){background:#25383d;border-color:#5f8b944f;box-shadow:inset 2px 0 #6dbbc5,inset 0 1px #88b8c020}.settings .option-row span{min-width:0}.settings .option-row strong{display:block;font-size:12px;font-weight:650}.settings .option-row small{display:block;margin-top:3px;font-size:11px;line-height:1.6;color:#aebfc8}.settings input[type=checkbox]{flex:none;width:17px;height:17px;margin:2px 0 0;accent-color:#77c8d2;cursor:pointer}\n.settings .data-heading{margin:22px 0 0;padding:8px 9px;border:1px solid #111a20;border-bottom:0;border-radius:2px 2px 0 0;background:linear-gradient(#414d55,#343f47);color:#cbdde4;font-family:var(--ghost-display)!important;font-size:11px;font-weight:650;letter-spacing:1px;text-transform:uppercase;box-shadow:inset 0 1px #9caeb62e}\n.settings .data-summary{width:100%;table-layout:fixed;border-collapse:collapse;font-size:11px;line-height:1.6;margin:0 0 12px;border:1px solid #121b21;background:#252e35}.settings .data-summary th,.settings .data-summary td{text-align:left;vertical-align:top;padding:9px;border-bottom:1px solid #101a20;overflow-wrap:anywhere}.settings .data-summary th{width:88px;color:#d0e1e8;font-weight:650;background:#1d282f66}.settings .data-summary td{color:#b3c3cd}.settings .data-summary tr:nth-child(even){background:#33414a3d}\n.settings-disclosure{margin:12px 0;padding:0 11px;border:1px solid #152128;border-radius:2px;background:#202b324d}.settings-disclosure summary{padding:11px 0;font-size:11px;font-weight:650;line-height:1.5;color:#b5ced9;cursor:pointer}.settings-disclosure[open] summary{color:#a6dfe6}.settings-disclosure p{margin:0 0 12px;font-size:11px;line-height:1.65;color:#aebfc9;overflow-wrap:anywhere}.settings .backend-advanced .setting-field{margin-top:0}.settings .disconnect-button{margin:10px 0 0;min-height:36px;font-size:11px;color:#e2abb0;border-color:#392a31}\n.settings-footer{grid-column:1 / -1;min-width:0;padding:12px 16px 14px;border-top:1px solid #101920;background:linear-gradient(#2a353d,#222d35);box-shadow:inset 0 1px #90a6b035,0 -3px 12px #0002}.settings .save-consent{display:flex;align-items:flex-start;gap:9px;margin:0 0 12px;font-size:11px;line-height:1.6;color:#bacbd4}.settings .save-consent input{margin-top:1px}.settings-footer .error{margin:0 0 10px;font-size:12px;line-height:1.5;color:#f0bd9f;overflow-wrap:anywhere}.settings-footer .error:empty{display:none}.settings-footer .actions{display:flex;justify-content:flex-end;gap:9px;flex-wrap:nowrap}.settings-footer button{min-height:40px;padding:8px 15px}.settings .primary{color:#d9f8fa;border-color:#79cbd3;background:linear-gradient(#466471,#304c59 48%,#25414d 50%,#203743);box-shadow:inset 0 1px #bae9ed57,0 1px 3px #0005}.settings .primary:hover{border-color:#b6eaf0;background:linear-gradient(#517783,#3b5e6b 48%,#2e505e 50%,#274451)}.settings-footer .primary{min-width:150px}\n.source-order{margin:20px 0 12px;padding:13px;border:1px solid #131f26;border-radius:2px;background:#202d35;box-shadow:inset 0 1px #7e98a525}.settings .source-order h4{margin:0 0 10px;font-size:12px;color:#d8e7ed}.source-order ol{margin:0;padding-left:20px;color:#87c8d3}.source-order li{padding:4px 0 8px}.source-order li strong{display:inline-block;min-width:100px;font-size:12px;color:#d6e4eb}.source-order li span{font-size:11px;color:#adbec8}.settings .source-order p{margin:6px 0 0;font-size:11px;line-height:1.6;color:#acbec7}.provider-settings{border:1px solid #597c8b;border-radius:2px;margin:14px 0;padding:12px;min-width:0}.provider-settings legend{color:#9ed6e1;padding:0 5px}\n@container intel (max-width:300px){.intel-head{padding-left:8px}.heading{gap:5px}.age{max-width:69px}.intel .brand{font-size:11px;letter-spacing:1.25px}.combat-line{gap:5px 7px;margin-right:8px;margin-left:8px}.values{gap:9px}.intel .total{font-size:21px}.pill{font-size:8px;padding:0 4px}.bars{gap:6px}.intel .total.total-range{font-size:16px}}\n@media(max-width:600px){dialog.settings{width:calc(100vw - 14px);max-height:calc(100dvh - 14px);border-radius:4px}.settings .settings-head{min-height:54px;padding:7px 10px;gap:8px}.settings-identity{gap:8px}.settings-identity .ghost-mark{width:24px;height:29px}.settings .settings-kicker{font-size:16px}.settings h2{font-size:9px}.settings-header-state{font-size:9px;padding:2px 5px}.settings form{display:flex;flex-direction:column;height:calc(100dvh - 74px);max-height:640px}.settings-tabs{flex:none;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:2px;padding:7px;border-right:0;border-bottom:1px solid #111b22}.settings .settings-tabs button{display:block;min-height:43px;padding:7px 3px;text-align:center;font-size:11px;line-height:1.3}.settings .settings-tabs button:before{display:none}.settings .settings-tabs button[aria-selected=true]{box-shadow:inset 0 -2px #76c8d1,inset 0 1px #9fced426}.settings-panels{flex:1 1 auto;padding:2px 13px 16px}.settings .section-heading{gap:7px;margin:12px 0 15px}.settings h3{font-size:17px}.settings .section-heading p{font-size:11px}.connection-state{font-size:9px;padding:3px 5px}.settings .option-row{padding:11px;gap:9px}.settings .data-summary th{width:75px}.settings .data-summary th,.settings .data-summary td{padding:8px 6px}.settings-footer{flex:none;padding:11px 13px}.settings-footer .actions button{flex:1;min-height:44px}.settings-footer .primary{min-width:0}.source-order li strong{display:block}.settings .policy-links{gap:7px 13px}}\n@media(max-width:360px){.settings-header-state{max-width:102px;white-space:normal;line-height:1.25}.settings .section-heading{flex-wrap:wrap}.settings .settings-head button{min-width:39px;padding:6px}.settings .settings-tabs button{font-size:10px}}\n@media(pointer:coarse){.icon{width:38px;height:38px;min-height:38px;padding:10px}.icon svg{width:15px;height:15px}.detail-actions button,.settings button{min-height:44px}.settings input[type=checkbox]{width:20px;height:20px}.settings .settings-head button{min-height:40px}.settings .settings-tabs button{min-height:44px}}\n@media(prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}}\n@media(forced-colors:active){.intel,dialog.settings,.settings .option-row,.icon{border:1px solid CanvasText}.fill{background:Highlight}.settings .settings-tabs button[aria-selected=true]{border:2px solid Highlight}.settings-header-state:before{background:CanvasText}}\n:host([data-page=\"attack\"]){max-width:430px;margin:0 0 8px}\n/* Approved graphite concept: horizontal console tabs and neutral steel surfaces. */\n.intel,.settings{--ghost-font:\"Segoe UI\",Arial,sans-serif;--ghost-text:#eeeeeb;--ghost-muted:#b4b4b0;--ghost-display:\"Bahnschrift SemiCondensed\",\"Bahnschrift\",\"Arial Narrow\",Arial,sans-serif}\n.intel{background:linear-gradient(110deg,#303131,#292a2a 70%);border-color:#111;box-shadow:0 2px 5px #0007,inset 0 0 0 1px #7d7e7e33}.intel-head{background:linear-gradient(#626565,#424545 48%,#383a3a 51%,#303232);box-shadow:inset 0 1px #c7cccc4a,0 1px #777a7a29}.intel .brand{font-size:14px;letter-spacing:1.7px}.intel .ghost-mark{width:20px;height:23px}\n.icon,.detail-actions button,.settings button{background:linear-gradient(#555858,#393c3c 49%,#292b2b 51%,#232525);box-shadow:inset 0 1px #d0d4d445,0 1px 3px #0008;border-color:#0e1010;color:#f0f0ec}\n.combat-line{display:block;margin-bottom:3px}.values{display:grid;gap:0;width:100%}.metric,.ff-metric{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:3px 0;border-bottom:1px solid #181a1a}.metric-label{position:static;flex:1;min-width:0;width:auto;height:auto;overflow:visible;clip-path:none;white-space:normal;font-size:11px;font-weight:650;color:#e0e2de}.ff-metric:before{display:none}.intel .total{font-size:22px}.intel .ff{font-size:20px;color:#e6ecea}.badges{justify-content:flex-end;margin-top:4px;min-height:15px}.pill{border-color:#181b1b;background:#222525}.status-line{font-size:10px;color:#bcbfbd}.build{border-color:#1b1e1e;box-shadow:0 -1px #747b7821}.build-name{color:#c9cecb}.distribution-empty{color:#adb6b2}.track{background:#191c1b}\n.settings{font-size:13px!important}dialog.settings{max-width:820px;background:#292b2b;border-color:#111;box-shadow:0 16px 65px #000c,inset 0 0 0 1px #a5aaaa42}.settings .settings-head{min-height:53px;padding:8px 13px;background:linear-gradient(#626666,#464949 48%,#353737 51%,#303232);border-bottom:1px solid #111;box-shadow:inset 0 1px #d8dddd50,0 1px #9b9e9e2b}.settings .settings-kicker{font-size:22px;letter-spacing:2px}.settings-identity{gap:10px}.settings-identity>div{display:flex;align-items:center;gap:12px}.settings h2{margin:0;padding-left:12px;border-left:1px solid #a4adad55;font-size:14px;text-transform:none;letter-spacing:0;color:#d2d5d2}.settings-header-state{background:#1c211c;border-color:#101710;font-size:11px;text-transform:uppercase}.settings-header-state[data-connected=true]{color:#b6e965}.settings .settings-head button{min-height:30px;padding:5px 9px}\n.settings form{display:flex;flex-direction:column;height:min(660px,calc(100dvh - 82px));max-height:none}.settings-tabs{flex:none;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0;padding:8px 12px;background:#222424;border:0;border-bottom:1px solid #111;counter-reset:none}.settings .settings-tabs button{display:block;min-height:43px;padding:8px 5px;text-align:center;border:1px solid #101212;border-right-width:0;border-radius:0;background:linear-gradient(#4c4f4f,#303333);box-shadow:inset 0 1px #b9c1c13b;color:#c5c9c7;font-family:var(--ghost-display)!important;font-size:15px;font-weight:650;text-shadow:0 1px #111}.settings .settings-tabs button:first-child{border-radius:3px 0 0 3px}.settings .settings-tabs button:last-child{border-right-width:1px;border-radius:0 3px 3px 0}.settings .settings-tabs button:before{display:none}.settings .settings-tabs button[aria-selected=true]{background:linear-gradient(#252b2c,#1d2425);color:#f3f4ed;border-color:#101212;box-shadow:inset 0 -3px #78d5de,inset 0 1px #a8caca2b}.settings .settings-tabs button:hover{color:#d6f5f7;background:linear-gradient(#4d5858,#303b3b)}\n.settings-panels{flex:1 1 auto;min-height:0;padding:10px 14px 18px;background:linear-gradient(110deg,#303232,#292b2b 80%);scrollbar-color:#676d6c #212424}.settings .section-heading{margin:0 0 0;padding:11px 12px;border:1px solid #111;border-radius:3px 3px 0 0;background:linear-gradient(#525757,#3c4040);box-shadow:inset 0 1px #d1d8d844}.settings h3{font-size:18px;text-transform:uppercase;letter-spacing:.65px;color:#f1f2ed}.settings .section-heading p{font-size:12px;color:#c2c8c5}.settings .section-heading>div{border-left:3px solid #78cbd3;padding-left:9px}.connection-state{font-family:var(--ghost-display)!important;font-size:11px;border-color:#171b18;background:#222724;color:#b4bdb5;box-shadow:inset 0 1px 2px #0006}.connection-state[data-connected=true]{color:#bce67c}\n.settings .setting-field{margin:0;padding:13px 12px;background:#2e3030;border:1px solid #151818;border-top:0;box-shadow:inset 0 1px #a0aaaa16}.settings .setting-field label{font-size:14px;margin:0 0 4px}.settings .field-hint{font-size:12px;line-height:1.5;color:#bfc5c2;margin:4px 0 0}.settings .key-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:18px;align-items:center}.field-copy,.field-control{min-width:0}.field-control{display:flex;gap:9px;align-items:center}.settings .field-control input{min-width:0;flex:1;width:0}.settings .field-control button{flex:none;min-width:92px;white-space:nowrap}.settings input[type=password],.settings input[type=url]{min-height:39px;border-color:#202424;background:linear-gradient(#202323,#252828);box-shadow:inset 0 1px 5px #0005,0 1px #8b95951c;color:#f0f3ee}.settings input::placeholder{color:#abb8b0;font-size:12px;letter-spacing:.4px}.settings .policy-links{margin:0;padding:10px 12px;background:#2b2e2e;border:1px solid #151919;border-top:0;font-size:12px}.settings a{color:#9edbe1}\n.settings .option-row{display:flex;align-items:center;gap:14px;margin:0;padding:13px 12px;border:1px solid #151818;border-top:0;border-radius:0;background:#303232;box-shadow:inset 0 1px #a0aaaa16;min-height:65px}.settings .option-row:has(input:checked){background:#303232;border-color:#151818;box-shadow:inset 0 1px #a0aaaa16}.settings .option-row>span{flex:1;order:0}.settings .option-row strong{font-size:14px;color:#eeefea}.settings .option-row small{font-size:12px;color:#bec5c1;line-height:1.5}.settings .option-row input[type=checkbox]{appearance:none;-webkit-appearance:none;position:relative;order:1;flex:none;width:62px;height:27px;margin:0;border:1px solid #141818;border-radius:15px;background:linear-gradient(#1c2020,#353939);box-shadow:inset 0 2px 5px #0008,0 1px #929d9d32;cursor:pointer}.settings .option-row input[type=checkbox]:before{content:'OFF';position:absolute;right:7px;top:4px;font-family:var(--ghost-display)!important;font-size:12px;line-height:18px;font-weight:700;color:#d1d5d1}.settings .option-row input[type=checkbox]:after{content:'';position:absolute;left:3px;top:3px;width:19px;height:19px;border-radius:50%;border:1px solid #c4cbcb;background:linear-gradient(#f5f5ef,#9ca6a6);box-shadow:0 1px 3px #000b}.settings .option-row input[type=checkbox]:checked{background:linear-gradient(#638d36,#3f641e)}.settings .option-row input[type=checkbox]:checked:before{content:'ON';left:9px;right:auto;color:#f2f9d8}.settings .option-row input[type=checkbox]:checked:after{left:38px}\n.settings .data-heading{margin:19px 0 0;padding:10px 11px;background:linear-gradient(#505555,#3a3e3e);border-color:#131717;font-size:15px;color:#f0f1ea;letter-spacing:.7px;box-shadow:inset 0 1px #d3dada3b}.settings .data-heading:before{content:'';display:inline-block;width:3px;height:17px;margin-right:9px;background:#78cbd3;vertical-align:-3px}.settings .data-summary{font-size:12px;line-height:1.55;background:#2e3131;border-color:#171b1b}.settings .data-summary th,.settings .data-summary td{padding:10px;border-bottom-color:#181d1d}.settings .data-summary th{background:#282b2b;color:#e4e7e1}.settings .data-summary td{color:#c2c9c4}.settings .data-summary tr:nth-child(even){background:#303333}.settings-disclosure{border-color:#1c2424;background:#282e2d;border-radius:2px}.settings-disclosure summary,.settings-disclosure p{font-size:12px}.settings-disclosure p{color:#bdc8c2}.settings .disconnect-button{margin-top:12px;font-size:13px;color:#e5b5b0}.settings button{font-family:var(--ghost-display)!important;font-size:14px;font-weight:700;letter-spacing:.1px;text-transform:uppercase;min-height:37px}.settings button:hover{background:linear-gradient(#666b6b,#414848 49%,#303737 51%,#282f2f)}\n.settings-footer{flex:none;padding:12px 14px;background:linear-gradient(#3a3e3e,#2d3030);border-color:#171b1b;box-shadow:inset 0 1px #c0c9c933,0 -3px 10px #0002}.settings .save-consent{font-size:12px;color:#ced3ce;margin-bottom:10px}.settings-footer .actions button{min-height:40px;padding:8px 17px}.settings .primary{border-color:#7dcbd2;color:#eff9f7;background:linear-gradient(#535c5c,#3d4747 49%,#303a3a 51%,#283333);box-shadow:inset 0 1px #c0e9e94f,0 1px 3px #0008}.settings .primary:hover{background:linear-gradient(#626f6f,#465656 49%,#344747 51%,#2c3f3f)}.source-order{background:#282f2d;border-color:#1c2421}.settings .source-order h4{color:#e1e9e1}.source-order li strong{color:#cde2d4}.source-order li span,.settings .source-order p{color:#becdc2}\n@media(max-width:600px){.settings form{height:calc(100dvh - 75px);max-height:660px}.settings .settings-head{min-height:53px;padding:7px 10px}.settings .settings-kicker{font-size:19px}.settings h2{font-size:11px;padding-left:9px}.settings-identity>div{gap:9px}.settings-header-state{font-size:9px;padding:3px 5px}.settings-tabs{padding:7px}.settings .settings-tabs button{font-size:13px;min-height:43px;padding:7px 3px}.settings-panels{padding:8px 9px 15px}.settings .section-heading{padding:10px}.settings h3{font-size:17px}.settings .section-heading p{font-size:11px}.settings .key-row{grid-template-columns:minmax(0,1fr);gap:9px}.settings .setting-field{padding:11px 10px}.settings .field-control input{min-height:40px}.settings .field-control button{min-height:40px;min-width:94px}.settings .option-row{padding:12px 10px;gap:10px}.settings .option-row strong{font-size:13px}.settings .option-row small{font-size:11px}.settings .option-row input[type=checkbox]{width:60px;height:27px}.settings .option-row input[type=checkbox]:checked:after{left:36px}.settings .data-heading{font-size:14px;padding:9px 10px}.settings .data-summary th{width:75px}.settings .data-summary th,.settings .data-summary td{padding:8px 6px}.settings-footer{padding:11px 10px}.settings .save-consent{font-size:11px;line-height:1.5}.settings-footer .actions button{min-height:44px}.settings .policy-links{padding:9px 10px}.connection-state{font-size:10px}}\n@media(max-width:360px){.settings .settings-kicker{font-size:17px;letter-spacing:1.5px}.settings h2{font-size:10px}.settings-identity .ghost-mark{width:21px}.settings-identity>div{gap:7px}.settings-header-state{max-width:86px;white-space:normal;font-size:8px}.settings .section-heading{flex-wrap:wrap}.settings .settings-tabs button{font-size:12px}}\n@media(pointer:coarse){.settings .option-row{min-height:66px}.settings .option-row input[type=checkbox]{width:62px;height:29px}.settings .option-row input[type=checkbox]:after{top:4px}.settings .option-row input[type=checkbox]:before{top:5px}.settings .option-row input[type=checkbox]:checked:after{left:38px}.settings .settings-tabs button{min-height:44px}.settings button{min-height:44px}.settings .settings-head button{min-height:40px}}\n@media(forced-colors:active){.settings .option-row input[type=checkbox]{appearance:auto;-webkit-appearance:auto;width:20px;height:20px;background:Canvas}.settings .option-row input[type=checkbox]:before,.settings .option-row input[type=checkbox]:after{display:none}}\n/* One credential/disclosure hub; display options stay a separate task. */\n.settings-tabs{grid-template-columns:minmax(0,1.4fr) minmax(0,1fr)}\n.connection-section{margin:0 0 20px;scroll-margin-top:4px}.connection-section:last-child{margin-bottom:0}\n@media(max-width:600px){.settings-tabs{grid-template-columns:minmax(0,1.4fr) minmax(0,1fr)}.settings .settings-tabs button{font-size:14px}.settings .option-row input[type=checkbox]{flex-basis:62px}}\n/* Full GHOST control room; horizontal overflow belongs to the tab strip only. */\n@media(max-width:360px){.settings .settings-head h2{display:none}.settings-identity{flex-shrink:0}}\n.settings-tabs{display:flex;min-width:0;overflow-x:auto;scrollbar-width:thin;scrollbar-color:#68706d #222625}\n.settings .settings-tabs button{flex:1 0 auto;min-width:105px;white-space:nowrap;padding-inline:12px}\n.runtime-strip{display:flex;align-items:center;gap:9px;margin:0 0 14px;padding:10px 12px;border:1px solid #171c19;border-radius:3px;background:#252c27;box-shadow:inset 0 1px #a7b7a72e;color:#dbe7d5;font-size:13px}.runtime-strip>span:last-child{margin-left:auto;color:#b4c1b3;font-size:11px}.runtime-light{width:7px;height:7px;border-radius:50%;background:#a9d568;box-shadow:0 0 0 3px #19251c}\n.overview-row{display:flex;align-items:center;gap:14px;padding:14px 12px;min-height:72px;border:1px solid #171c1a;border-top:0;background:#2d3230;box-shadow:inset 0 1px #a0aaaa16}.overview-row>div{flex:1;min-width:0}.overview-row strong{display:block;font-size:14px;color:#edf1e8}.overview-row small{display:block;font-size:12px;line-height:1.5;color:#bac7bc;margin-top:3px}.overview-row button{min-width:106px}.overview-note{font-size:12px;line-height:1.65;color:#b5c4b8;margin:13px 0}.release-entry{padding:13px 12px;background:#2d3230;border:1px solid #171e1a;border-top:0}.settings .release-entry h4{font-family:var(--ghost-display)!important;color:#e4eee1;font-size:15px;font-weight:650;margin:0 0 5px}.release-entry p{font-size:12px;line-height:1.65;color:#bacabd;margin:0}\n@media(max-width:600px){.settings-tabs{display:flex}.settings .settings-tabs button{min-width:112px;font-size:13px;min-height:44px}.overview-row{flex-wrap:wrap;gap:9px;padding:12px 10px}.overview-row>div{flex:1 1 calc(100% - 100px)}.overview-row button{margin-left:auto;font-size:12px;min-height:40px}.overview-row strong{font-size:13px}.overview-row small{font-size:11px}.runtime-strip{font-size:12px;padding:10px}.release-entry p,.overview-note{font-size:11px}}\n/* GHOST 0.5.11: static neon accents over graphite; no motion or risk inference. */\n/* Owner diagnostics use the existing inline Details area. */\n.owner-validation{border-top:1px solid #41646a;margin-top:12px;padding-top:9px}.owner-validation h4{color:#9eecf5;margin:0 0 7px}.owner-validation p{font-size:11px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere}.owner-validation .consent{display:flex;align-items:flex-start;gap:8px;margin:9px 0}.owner-validation .detail-actions{flex-wrap:wrap}.owner-validation input{accent-color:#52eaff}\n.intel,.settings{--ghost-cyan:#52eaff}\n.intel{border-color:#37727a;box-shadow:0 0 9px #39ddef24,0 2px 5px #0007,inset 0 0 0 1px #7d7e7e33}\n.intel:before{background:#52eaff;opacity:1;box-shadow:0 0 7px #52eaff8c}\n.intel .ghost-mark,.settings .ghost-mark{stroke:#65efff;filter:drop-shadow(0 0 3px #32dfff8c)}\n.intel .ghost-mark circle,.settings .ghost-mark circle{fill:#c6fbff}\n.intel .brand,.settings .settings-kicker{color:#b9f8ff;text-shadow:0 0 7px #36dfff66,0 1px #101517}\n.intel-head{border-bottom-color:#47d6e55c}\n.intel[data-kind=self] .total{color:#6ceeff;text-shadow:0 0 7px #2edfff40,0 1px #000}\n.intel[data-kind=fight] .total,.intel[data-kind=estimate] .total{color:#ffd279;text-shadow:0 0 6px #ffb6312b,0 1px #000}\n.intel .total[data-empty=true],.intel .ff[data-empty=true]{color:#939da1;text-shadow:none}\n.intel .ff-metric[data-model=true] .ff:not([data-empty=true]){color:#ffd279;text-shadow:0 0 5px #ffb63124}\n.intel .estimate-label{color:#ffd279}.intel .provider-credit{color:#73ebff;border-color:#36737c;background:#203036}\n.stat[data-stat=strength]{--stat:#ffac4e}.stat[data-stat=defense]{--stat:#9fe957}.stat[data-stat=speed]{--stat:#52eaff}.stat[data-stat=dexterity]{--stat:#c18bff}\n.stat .stat-label{text-shadow:0 0 4px color-mix(in srgb,var(--stat) 35%,transparent)}\n.stat .stat-percent{color:#d9e2e5}.stat .track{height:5px;overflow:visible}.stat .fill{box-shadow:0 0 5px color-mix(in srgb,var(--stat) 45%,transparent),inset 0 1px #ffffff55}\n.intel .dot[data-connected=true],.runtime-light{background:#a8ed5d;box-shadow:0 0 5px #9de94f66,0 0 0 2px #19251c}\n.settings .settings-tabs button[aria-selected=true]{color:#aeF6ff;box-shadow:inset 0 -3px #52eaff,inset 0 -7px 10px -8px #52eaff,inset 0 1px #a8caca2b;text-shadow:0 0 6px #3adfff40}\n.settings .section-heading>div{border-left-color:#52eaff}.settings .data-heading:before{background:#52eaff;box-shadow:0 0 5px #52eaff50}\n.settings .primary{border-color:#52eaff;box-shadow:0 0 6px #3de2f430,inset 0 1px #d5fbff55;color:#d1fbff}\n.icon:hover,.detail-actions button:hover,.settings button:hover{border-color:#52eaff;color:#b9f8ff;box-shadow:0 0 6px #39ddef30,inset 0 1px #d0faff45}\n.settings a{color:#77eaff}.settings-header-state[data-connected=true],.settings .connection-state[data-connected=true]{color:#b6ef73}\nbutton:focus-visible,a:focus-visible,input:focus-visible,summary:focus-visible{outline-color:#52eaff}\n@media(forced-colors:active){.intel,.settings .primary,.stat .fill,.intel .brand,.settings .settings-kicker,.settings .settings-tabs button[aria-selected=true]{box-shadow:none;text-shadow:none}.intel .ghost-mark,.settings .ghost-mark{filter:none}}\n/* Unified key hub and ordinary optional-feature controls. */\n.keys-key-row .field-control input{width:100%;flex:1;min-width:0}.keys-key-row .field-control button{min-width:70px}.keys-key-row>label{display:flex;justify-content:space-between;gap:8px}.terms-heading{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin:18px 0 9px}.settings .terms-heading h3{font-size:14px;color:#79e5f2}.terms-heading>strong{font-size:11px;color:#d9e7e8}.terms-summary{padding:13px;border:1px solid #47717b;border-radius:3px;background:#213033;color:#d3edf0;font-size:12px;line-height:1.65}.terms-table-scroll{max-width:100%;overflow-x:auto;margin-top:12px;scrollbar-color:#69858a #1d2425}.terms-table{border-collapse:collapse;min-width:690px;width:100%;table-layout:fixed;font-size:11px;line-height:1.6}.terms-table th,.terms-table td{padding:11px 9px;border:1px solid #171c1d;text-align:left;vertical-align:top;overflow-wrap:anywhere}.terms-table th{color:#9cecf5;background:#3b4446;font-weight:700}.terms-table td{color:#cbd5d6;background:#2c3132}.terms-table tr:nth-child(even) td{background:#303839}\n.intel[data-difficulty=very-easy]{--difficulty-color:#58b8ff}.intel[data-difficulty=favorable]{--difficulty-color:#9aee66}.intel[data-difficulty=caution]{--difficulty-color:#ffe175}.intel[data-difficulty=hard]{--difficulty-color:#ffad62}.intel[data-difficulty=very-hard]{--difficulty-color:#ff7d88}\n.intel[data-difficulty]:not([data-difficulty=unknown]) .total,.intel[data-difficulty]:not([data-difficulty=unknown]) .ff:not([data-empty=true]){color:var(--difficulty-color);text-shadow:0 0 5px color-mix(in srgb,var(--difficulty-color) 28%,transparent)}\n.intel[data-difficulty]:not([data-difficulty=unknown]) .difficulty-label{color:var(--difficulty-color);border-color:color-mix(in srgb,var(--difficulty-color) 40%,#182020)}\n.intel[data-difficulty=unknown]:not([data-kind=self]):not([data-kind=faction]) .total{color:#b2bfc4;text-shadow:none}.intel[data-kind=ml] .total{font-size:22px}\n@media(max-width:600px){.terms-summary{font-size:11px;padding:11px}.terms-table{font-size:11px}.terms-heading>strong{font-size:10px}.terms-heading{gap:6px}}\n\n/* MONOLITH: flat editorial sci-fi, protected typography, one precise accent. */\n.intel .combat-line{display:block}.intel .values{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:13px}.intel .metric{display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-end;gap:5px;min-width:0}.intel .ff-metric{border-left:1px solid #3e4448;padding-left:13px}.intel .metric-label{min-height:2.1em;line-height:1.35}.intel>.estimate-label{display:inline-block;margin:0 0 8px;background:#e9f434!important;color:#111608!important;padding:3px 11px 3px 8px;font-weight:750;clip-path:polygon(5px 0,100% 0,calc(100% - 5px) 100%,0 100%)}.intel>.estimate-label[hidden]{display:none}.intel .badges{margin-top:9px;justify-content:flex-start;gap:4px}\n.intel,.settings{--ghost-font:'Segoe UI Variable','Segoe UI',Roboto,Arial,sans-serif;--ghost-display:'GHOST Oxanium','Bahnschrift','Arial Narrow',sans-serif;--ghost-cyan:#e9f434;--ghost-accent:#e9f434;font-family:var(--ghost-font);color:#f1f0e8;letter-spacing:.005em}\n.intel{background:#111315;border:1px solid #33373b;border-radius:2px;box-shadow:0 8px 20px #0005,inset 0 1px #ffffff05;padding:12px 13px;isolation:isolate}\n.intel:before{top:0;bottom:auto;left:0;width:36px;height:3px;background:#e9f434;box-shadow:none;opacity:1}\n.intel .ghost-mark,.settings .ghost-mark{stroke:#efefe4;filter:none}.intel .ghost-mark circle,.settings .ghost-mark circle{fill:#efefe4}\n.intel .brand,.settings .settings-kicker{font-family:'GHOST Oxanium','Bahnschrift','Arial Narrow',sans-serif;font-weight:700;letter-spacing:.16em;color:#f4f3e8;text-shadow:none}\n.intel-head{background:none;border-bottom:1px solid #303438;padding:0 0 9px;margin-bottom:10px}.intel .brand{font-size:15px}.intel .age{color:#959d9e;font-family:Consolas,'Roboto Mono',monospace;font-size:9px;letter-spacing:.02em}\n.intel .icon{background:#191c1f;border:1px solid #383d41;border-radius:2px;box-shadow:none;color:#adb5b8}.intel .icon:hover{color:#e9f434;border-color:#e9f434;box-shadow:none}\n.intel .metric-label,.intel .caption{font-family:'GHOST Oxanium','Bahnschrift',sans-serif;font-size:9px;font-weight:500;letter-spacing:.08em;text-transform:uppercase;color:#b3bab8}\n.intel .values{gap:8px}.intel .metric{border-bottom:1px solid #272c30;padding:5px 0 7px}.intel .total,.intel[data-kind=ml] .total,.intel .ff{font-family:'GHOST Oxanium','Bahnschrift','Arial Narrow',sans-serif;font-weight:650;font-variant-numeric:tabular-nums;letter-spacing:-.04em;font-size:29px;line-height:1.1;text-shadow:none}\n.intel[data-kind=self] .total{color:#f4f3e8;text-shadow:none}.intel .estimate-label{font-family:'GHOST Oxanium',sans-serif;letter-spacing:.07em;color:#e9f434;font-size:8px;text-transform:uppercase}\n.intel .metric.ff-metric{padding-left:13px}.intel[data-difficulty] .total,.intel[data-difficulty] .ff{text-shadow:none!important}\n.intel .pill{border-radius:1px;background:#1b1f21;border-color:#353b3d;font-size:9px;box-shadow:none}.intel .provider-credit{background:#171d20;color:#a4d1d8;border-color:#3d5257}.intel .risk{color:#c6cdca}\n.intel .dot[data-connected=true],.runtime-light{background:#e9f434;box-shadow:none}.intel .status-line,.intel .build{border-color:#2c3134}.intel .build{padding-top:8px;margin-top:7px}.intel .build-name{font-weight:500;color:#dce0d9}\n.stat .track{height:4px;border-radius:0;background:#2a3033;overflow:hidden}.stat .fill{border-radius:0;box-shadow:none}.stat .stat-label{font-family:'GHOST Oxanium',sans-serif;text-shadow:none;letter-spacing:.07em}.stat .stat-percent{font-family:Consolas,'Roboto Mono',monospace;color:#b8c2bf}\n.intel .details{border-top:1px solid #363c3f;margin-top:9px;padding-top:10px;color:#c0c8c5;line-height:1.65}.intel .details h4{font-family:'GHOST Oxanium',sans-serif;letter-spacing:.07em;color:#e8eddf}.intel .details p{font-size:11px}.detail-actions button{border-radius:1px;background:#1d2225;border-color:#3d4548;color:#e2e7dd;box-shadow:none}\ndialog.settings{width:min(920px,calc(100vw - 28px));max-width:calc(100vw - 28px);border:1px solid #4a5053;border-radius:3px;background:#111416;box-shadow:0 24px 100px #000a;color:#e8ede2}\n.settings::backdrop{background:#07090bd6;backdrop-filter:blur(5px)}.settings .settings-head{background:#15191b;border-bottom:1px solid #3d4447;padding:18px 20px;box-shadow:none}.settings .settings-head h2{font-family:'GHOST Oxanium','Bahnschrift',sans-serif;font-size:18px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:#d7ded6}.settings .settings-kicker{font-size:19px;color:#f5f5e9}.settings-header-state{border-radius:1px;border-color:#3c4543;background:#1b211f;color:#b9c6b8}.settings-header-state[data-connected=true],.settings .connection-state[data-connected=true]{color:#e9f434}\n.settings .settings-tabs{background:#111416;border-bottom:1px solid #353d40;gap:0;padding:0 15px}.settings .settings-tabs button{border:0;border-right:0;border-radius:0;background:none;color:#929f9d;font-family:'GHOST Oxanium',sans-serif;font-size:11px;font-weight:500;letter-spacing:.07em;text-transform:uppercase;padding:15px 16px;box-shadow:none;text-shadow:none}.settings .settings-tabs button[aria-selected=true]{color:#e9f434;background:#191e20;box-shadow:inset 0 -3px #e9f434;text-shadow:none}\n.settings .settings-panels{background:#111416;padding:20px}.settings .section-heading{background:none;border:0;border-bottom:1px solid #363e41;box-shadow:none;padding:0 0 13px;margin:0 0 17px}.settings .section-heading>div{border:0;padding-left:0}.settings h3,.settings h4{font-family:'GHOST Oxanium','Bahnschrift',sans-serif;font-weight:600;letter-spacing:.07em;color:#e9ede1}.settings .section-heading h3{text-transform:uppercase;font-size:14px}.settings p,.settings small{color:#9caeaa}.settings .runtime-strip{background:#1b211e;border:1px solid #35423a;border-radius:1px;color:#d8e3d0}.settings .overview-row{background:none;border-color:#30393b;padding:16px 0}.settings .overview-row strong{color:#e3e9df;font-size:13px}.settings .connection-state{background:#171e1b;border:1px solid #3a4640;border-radius:1px;font-family:'GHOST Oxanium',sans-serif;font-size:10px}\n.settings button{font-family:'GHOST Oxanium','Bahnschrift',sans-serif;font-size:11px;font-weight:600;letter-spacing:.035em;border-radius:1px;background:#20272a;border:1px solid #465054;color:#d9e1d9;box-shadow:none;text-shadow:none}.settings button:hover{border-color:#e9f434;color:#f5f7d4;box-shadow:none}.settings .primary{background:#e9f434;color:#151807;border-color:#e9f434;box-shadow:none;font-weight:700}.settings .primary:hover{background:#f3fc65;color:#131604;box-shadow:none}\n.settings input[type=password],.settings input[type=text],.settings input[type=url]{background:#0b0e10;border:1px solid #414b50;border-radius:2px;box-shadow:inset 0 2px 4px #0003;color:#e4eadf;font-family:Consolas,'Roboto Mono',monospace;font-size:13px;letter-spacing:.035em}.settings input::placeholder{color:#768682;letter-spacing:0}.settings input[type=checkbox]{accent-color:#e9f434}.settings a{color:#dbe991;text-underline-offset:3px}.settings .option-row{background:none;border-color:#323c3f;border-radius:1px}.settings .settings-footer{background:#161c1f;border-top:1px solid #414b4e;padding:14px 20px;box-shadow:none}\n.settings .terms-heading h3{color:#e9f434}.settings .terms-summary{background:#181f1c;border:1px solid #43523e;border-radius:1px;color:#d2dfcc}.settings .terms-table th{background:#222b2d;color:#e8efcf}.settings .terms-table td{background:#171e20;border-color:#343e40;color:#bfcfc5}.settings .terms-table tr:nth-child(even) td{background:#1c2426}.settings .settings-disclosure{border-color:#394347;background:#171e20;border-radius:1px}.settings .settings-disclosure summary{color:#dfe7cb}.settings .release-entry{border-color:#343e41;background:none;border-radius:0}\nbutton:focus-visible,a:focus-visible,input:focus-visible,summary:focus-visible{outline-color:#e9f434}\n@media(max-width:600px){.settings .settings-head{padding:13px 14px}.settings .settings-panels{padding:14px}.settings .settings-tabs{padding:0 6px}.settings .settings-tabs button{font-size:10px;padding:13px 11px}.settings .settings-footer{padding:12px 14px}.settings .settings-kicker{font-size:16px}.settings .settings-head h2{font-size:14px}.intel .total,.intel[data-kind=ml] .total,.intel .ff{font-size:26px}.intel{padding:10px}}\n.intel .metric-label,.intel .caption,.intel .total,.intel .ff,.intel .estimate-label,.intel .stat-label,.intel .details h4,.settings .settings-head h2,.settings .settings-tabs button,.settings h3,.settings h4,.settings button,.settings .connection-state{font-family:var(--ghost-display)!important}\n.intel .age,.intel .stat-percent,.settings input[type=password],.settings input[type=text],.settings input[type=url]{font-family:Consolas,'Roboto Mono',monospace!important}\ndialog.settings::backdrop{background:#07090bd6;backdrop-filter:blur(5px)}\n.intel .intel-head{box-shadow:none}.intel .detail-actions button:hover{background:#252c28;border-color:#e9f434;color:#f1f4d7;box-shadow:none}\n.settings .setting-field{background:none;border:0;border-bottom:1px solid #30393b;box-shadow:none;padding:15px 0}.settings .policy-links{background:none;border:0;padding:14px 0}.settings .settings-tabs button:hover{background:#202729;color:#e9f434;box-shadow:none}\n.settings .option-row:has(input:checked){background:#181f1b;border-color:#343e41;box-shadow:none}.settings .option-row input[type=checkbox]{width:58px;height:27px;border-radius:3px;background:#151b1d;border-color:#485350;box-shadow:none}.settings .option-row input[type=checkbox]:before{font-size:10px;color:#94a19a}.settings .option-row input[type=checkbox]:after{border:0;border-radius:1px;background:#89948d;box-shadow:none}.settings .option-row input[type=checkbox]:checked{background:#252e18;border-color:#83902c}.settings .option-row input[type=checkbox]:checked:before{color:#e9f434}.settings .option-row input[type=checkbox]:checked:after{left:34px;background:#e9f434}\n@media(pointer:coarse){.settings .option-row input[type=checkbox]{width:60px;height:29px}.settings .option-row input[type=checkbox]:checked:after{left:36px}}\n@media(forced-colors:active){.settings .option-row input[type=checkbox]{appearance:auto;-webkit-appearance:auto;background:Canvas}.settings .option-row input[type=checkbox]:before,.settings .option-row input[type=checkbox]:after{display:none}}\n\n.intel[data-kind=faction] .total{color:#f4f3e8;text-shadow:none}\n\n.tools a.icon{text-decoration:none}\n.fight-history{margin:0 0 9px}\n.fight-history h4{margin:0 0 4px;color:var(--ghost-text)}\n.fight-history ul{margin:0;padding-inline-start:18px}\n.fight-history li+li{margin-top:3px}\n\n@media(max-width:360px){\n  .settings .keys-key-row .field-control{flex-wrap:wrap;gap:6px}\n  .settings .keys-key-row .field-control input{flex:0 0 100%;width:100%}\n}\n\n.ghost-prep{margin:6px 0 10px}\n.ghost-prep .intel-head{justify-content:space-between}\n.ghost-prep button,.ghost-prep-link{\n  min-height:36px;padding:5px 10px;border:1px solid #383d41;border-radius:2px;\n  background:#191c1f;color:#e2e7dd;font-family:var(--ghost-display)!important;cursor:pointer\n}\n.ghost-prep button:hover,.ghost-prep-link:hover{border-color:var(--ghost-accent);color:var(--ghost-accent)}\n.ghost-prep button:disabled{opacity:.5;cursor:default}\n\n.ghost-prep-strip{margin:8px 0;padding:9px 11px}\n.ghost-prep-strip .intel-head{flex-wrap:wrap;gap:6px 10px;min-height:0;margin-bottom:7px;padding-bottom:5px}\n.ghost-prep-strip .ghost-prep-collapsed{margin-bottom:0;padding-bottom:0;border-bottom:0}\n.ghost-prep-title{min-width:0}\n.ghost-prep-title .ghost-mark{width:17px;height:19px;stroke:var(--ghost-accent)}\n.ghost-prep-title .ghost-mark circle{fill:var(--ghost-accent)}\n.ghost-prep-title .caption{border-inline-start:1px solid #303438;padding-inline-start:7px}\n.ghost-prep-actions{display:flex;align-items:center;flex-wrap:wrap;gap:5px 9px;margin-inline-start:auto}\n.ghost-prep-war-time{color:#b3bab8;font-size:11px;font-variant-numeric:tabular-nums}\n.ghost-prep-war-time:empty,.ghost-prep-player-status:empty{display:none}\n.ghost-prep-player-status{\n  color:#d4dad7;padding:2px 6px;font-size:11px;border:1px solid #3d4445;\n  border-radius:3px;white-space:nowrap\n}\n.ghost-prep-player-status[data-state=\"Okay\"]{color:#c9eaab}\n.ghost-prep-player-status[data-state=\"Hospital\"],.ghost-prep-player-status[data-state=\"Jail\"],\n.ghost-prep-player-status[data-state=\"Federal\"]{color:#ffc0ad}\n.ghost-prep-player-status[data-state=\"Traveling\"],.ghost-prep-player-status[data-state=\"Abroad\"]{color:#a7def2}\n.ghost-prep-cooldowns{\n  display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 6px;margin:5px 0 0;\n  color:#b3bab8;font-size:10px;line-height:1.3\n}\n.ghost-prep-cooldowns dd{margin:0;color:#f4f3e8;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}\n.ghost-prep-actions button,.ghost-prep-actions .ghost-prep-link{min-height:26px;padding:2px 7px;font-size:10px}\n.ghost-prep-link{display:inline-flex;align-items:center;text-decoration:none;white-space:nowrap}\n.ghost-prep-metrics{\n  display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin:0;\n  column-gap:9px;row-gap:8px;align-items:start;\n}\n.ghost-prep-metrics>div{min-width:0}\n.ghost-prep-metrics>div+div{border-inline-start:1px solid #303438;padding-inline-start:9px}\n.ghost-prep-metrics .caption{overflow-wrap:anywhere}\n.ghost-prep-metrics .ghost-prep-number{\n  margin:2px 0 0;color:#f4f3e8;font-family:var(--ghost-display)!important;\n  font-size:clamp(16px,2.5vw,22px);line-height:1.2;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;\n}\n.ghost-prep-metrics .ghost-prep-stacking .ghost-prep-number{color:var(--ghost-accent)}\n.ghost-prep-strip progress{\n  display:block;width:100%;height:4px;margin-top:3px;accent-color:var(--ghost-accent);border:0\n}\n.ghost-prep-strip progress::-webkit-progress-bar{background:#303438}\n.ghost-prep-strip progress::-webkit-progress-value{background:var(--ghost-accent)}\n.ghost-prep-note{display:block;margin:2px 0 0;color:#b3bab8;font-size:10px;overflow-wrap:anywhere}\np.ghost-prep-note{margin:6px 0 0}\n.ghost-prep-note:empty{display:none}\n@container intel (max-width:460px){\n  .ghost-prep-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}\n  .ghost-prep-metrics>div:nth-child(3){border-inline-start:0;padding-inline-start:0}\n}\n@media(pointer:coarse){.ghost-prep-actions button,.ghost-prep-actions .ghost-prep-link{min-height:36px}}\n.ghost-war-supplies{margin-top:8px;padding-top:6px;border-top:1px solid #303438}\n.ghost-war-supplies summary{font-weight:700;min-height:26px;line-height:26px;cursor:pointer}\n.ghost-war-supplies ul{list-style:none;margin:0;padding:0}\n.ghost-war-supplies li{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) 82px auto;align-items:center;gap:5px 8px;padding:5px 0;border-bottom:1px solid #303438;overflow-wrap:anywhere}\n.ghost-war-supplies [data-short=true]{color:var(--ghost-accent);font-weight:700}\n.ghost-supply-actions,.ghost-supply-picker{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-top:6px}\n.ghost-war-supplies button,.ghost-war-supplies select,.ghost-war-supplies input{min-height:30px;padding:3px 7px;font-size:11px}\n.ghost-war-supplies select,.ghost-war-supplies input{border:1px solid #383d41;border-radius:2px;background:#191c1f;color:#e2e7dd;max-width:100%;width:100%}\n.ghost-supply-picker input,.ghost-supply-picker select{width:auto;max-width:100%}\n@container intel (max-width:460px){\n  .ghost-war-supplies li{grid-template-columns:minmax(0,1fr) auto}\n  .ghost-war-supplies li .ghost-supply-actions{grid-column:1 / -1}\n}\n@media(pointer:coarse){\n  .ghost-war-supplies summary{min-height:36px;line-height:36px}\n  .ghost-war-supplies button,.ghost-war-supplies select,.ghost-war-supplies input{min-height:36px}\n}\n.ghost-war-supplies li .ghost-supply-actions{margin:0}\n.ghost-war-supplies li .ghost-prep-link{min-height:30px;padding:3px 7px;font-size:11px}\n@media(pointer:coarse){.ghost-war-supplies li .ghost-prep-link{min-height:36px}}\n\n.ghost-item-image{display:block;width:36px;height:29px;object-fit:contain;flex:none}\n.ghost-supply-name{display:flex;align-items:center;gap:5px;min-width:0}\n.ghost-items-panel .ghost-quick-grid{\n  display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,105px),120px));gap:5px\n}\n.ghost-quick-tile{display:flex;flex-direction:column;gap:3px;min-width:0}\n.ghost-items-panel .ghost-quick-faction{min-height:30px;padding:4px 5px;font-size:11px}\n.ghost-items-panel .ghost-item-tile{\n  display:grid;grid-template:1fr auto / 27px minmax(0,1fr);column-gap:5px;\n  min-height:36px;padding:4px 5px;text-align:left;align-items:center\n}\n.ghost-item-tile .ghost-item-image{width:27px;height:24px;grid-row:1 / -1}\n.ghost-quick-name,.ghost-quick-detail{grid-column:2;min-width:0}\n.ghost-quick-detail{display:flex;align-items:baseline;gap:4px;flex-wrap:wrap}\n.ghost-quick-action{font-size:10px;line-height:1.2;color:#c2cbc7}\n.ghost-quick-name{font-size:11px;line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.ghost-quick-stock{color:var(--ghost-accent);font-size:12px;line-height:1.2;font-variant-numeric:tabular-nums}\n.ghost-items-panel .ghost-item-tile:disabled{opacity:.72}\n.ghost-items-panel .ghost-item-tile[data-remove=true]{border-color:#8c5146}\n.ghost-items-panel .ghost-supply-picker button,\n.ghost-items-panel .ghost-supply-picker select,\n.ghost-items-panel .ghost-supply-picker input{min-height:36px;padding:4px 8px;font-size:12px}\n.ghost-items-panel .ghost-supply-picker input,.ghost-items-panel .ghost-supply-picker select{\n  max-width:100%;border:1px solid #383d41;border-radius:2px;background:#191c1f;color:#e2e7dd\n}\n\n.ghost-sidebar-button{\n  display:flex;align-items:center;gap:7px;width:100%;min-height:28px;margin:2px 0;\n  padding:3px 8px;border:1px solid #393e41;border-inline-start:2px solid #e9f434;\n  border-radius:3px;background:#16191b;color:#f1f0e8;text-align:left;\n  font:650 12px/1.3 'GHOST Oxanium','Segoe UI',Arial,sans-serif\n}\n.ghost-sidebar-button:hover{border-color:#e9f434;background:#222627}\n.ghost-sidebar-button svg{\n  width:16px;height:17px;flex:none;fill:none;stroke:#e9f434;stroke-width:1.5;\n  stroke-linecap:round;stroke-linejoin:round\n}\n.ghost-sidebar-button svg circle{fill:#e9f434;stroke:none}\n@media(pointer:coarse){\n  .ghost-sidebar-button{min-height:36px}\n  .ghost-items-panel .ghost-item-tile{min-height:44px}\n}\n\n.ghost-faction-panel{margin:8px 0}\n.ghost-faction-header{\n  padding:8px 11px;border:1px solid #383d41;border-radius:4px;background:#181b1e;\n  color:#eef0e6;cursor:pointer;overflow-wrap:anywhere\n}\n.ghost-faction-panel[open]>.ghost-faction-header{border-bottom:0;border-radius:4px 4px 0 0}\n.ghost-faction-header::marker{color:var(--ghost-accent)}\n.ghost-faction-header-title{font:750 13px var(--ghost-display)}\n.ghost-faction-watch{margin-inline-start:10px;color:#ccd4d0;font-size:12px}\n.ghost-faction-content .ghost-faction-navigation{border-radius:0}\n.ghost-faction-navigation{\n  border:1px solid #383d41;border-radius:4px 4px 0 0;background:#181b1e\n}\n.ghost-faction-navigation [role=tablist]{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}\n.ghost-faction-navigation button{\n  min-width:0;min-height:36px;padding:4px 2px;border:0;border-radius:0;\n  border-bottom:2px solid transparent;background:transparent;color:#e2e7dd;\n  font:700 12px var(--ghost-display);cursor:pointer\n}\n.ghost-faction-navigation [role=tab]+button{\n  border-inline-start:1px solid #383d41\n}\n.ghost-faction-navigation button:hover,.ghost-faction-navigation button[aria-selected=true]{\n  background:#24282b;color:var(--ghost-accent)\n}\n.ghost-faction-navigation button[aria-selected=true]{border-bottom-color:var(--ghost-accent)}\n.ghost-faction-navigation button:focus-visible{outline:1px solid var(--ghost-accent);outline-offset:-3px}\n.ghost-faction-content .intel{margin:0;border-top:0;border-radius:0 0 4px 4px}\n.ghost-faction-compare,.ghost-war-settings{padding:9px 11px}\n.ghost-war-settings label{\n  display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.4fr);\n  align-items:center;gap:8px;padding:6px 0;color:#eef0e6;font-size:12px\n}\n.ghost-war-settings select{\n  width:100%;min-width:0;min-height:36px;padding:4px 6px;font:inherit;\n  border:1px solid #383d41;border-radius:2px;background:#191c1f;color:#e2e7dd\n}\n.ghost-war-settings .ghost-prep-note{margin:6px 0 0}\n.ghost-faction-compare table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:12px}\n.ghost-faction-compare th,.ghost-faction-compare td{\n  padding:5px 7px;text-align:left;overflow-wrap:anywhere;vertical-align:top\n}\n.ghost-faction-compare thead th{font-weight:700;background:#1a1e20;color:#f1f0e8}\n.ghost-faction-compare thead th:first-child{width:31%}\n.ghost-faction-compare tbody th{font-weight:600;color:#aeb7b7}\n.ghost-faction-compare tbody td{color:#f4f3e8;font-variant-numeric:tabular-nums}\n.ghost-faction-compare tbody tr{border-top:1px solid #303438}\n.ghost-faction-compare a{color:#e9f434;text-underline-offset:2px}\n.ghost-faction-compare button{margin-top:6px;padding:3px 7px;background:#191c1f;border:1px solid #383d41;color:#e2e7dd}\n\n.ghost-scout>h3{margin:0 0 8px;color:#f4f3e8;font:750 14px var(--ghost-display);overflow-wrap:anywhere}\n.ghost-scout-metrics{\n  display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:0\n}\n.ghost-scout-metrics>div{min-width:0;padding:8px;background:#191d20;border:1px solid #353a3e}\n.ghost-scout-metrics dt,.ghost-scout h4{color:#d5dcda;font:700 11px var(--ghost-display)}\n.ghost-scout-metrics dd{\n  margin:3px 0;color:var(--ghost-accent);font:750 17px var(--ghost-display);\n  font-variant-numeric:tabular-nums;overflow-wrap:anywhere\n}\n.ghost-scout small{color:#adb8b6;font-size:11px;overflow-wrap:anywhere}\n.ghost-scout-top{margin:9px 0}\n.ghost-scout h4{margin:0 0 4px}\n.ghost-scout-strength{margin-top:9px}\n.ghost-scout-strength table{margin-top:4px}\n.ghost-scout-strength thead th:first-child{width:48%}\n.ghost-scout-strength td{font-weight:700}\n.ghost-scout-top ol{margin:0;padding:0;list-style:none}\n.ghost-scout-top li{\n  display:grid;grid-template-columns:minmax(0,1fr) minmax(5em,auto) minmax(5em,auto);\n  gap:6px;padding:4px 0;border-top:1px solid #303438;color:#e2e7dd;font-size:12px;\n  font-variant-numeric:tabular-nums;overflow-wrap:anywhere\n}\n.ghost-scout-top li>*+*{text-align:right}\n.ghost-scout-basic{border-top:1px solid #383d41;padding-top:5px}\n.ghost-scout-basic>summary{cursor:pointer;color:#d5dcda;font-size:11px;margin-bottom:5px}\n@media(max-width:420px){\n  .ghost-scout-metrics>div{padding:5px}\n  .ghost-scout-metrics dd{font-size:14px}\n}\n\n.ghost-plan-body{padding:0 11px 9px}\n.ghost-plan-body h3{margin:8px 0 4px;font:750 13px var(--ghost-display);color:#f4f3e8}\n.ghost-plan-body strong,.ghost-plan-body p{font-size:12px}\n.ghost-plan-terms{white-space:pre-wrap;overflow-wrap:anywhere}\n.ghost-plan-form{display:flex;align-items:end;flex-wrap:wrap;gap:8px;margin-top:8px}\n.ghost-plan-form label{display:grid;gap:3px;min-width:0;max-width:100%;font-size:11px}\n.ghost-plan-form textarea{width:min(380px,65vw);max-width:100%}\n.ghost-plan-form input,.ghost-plan-form select,.ghost-plan-form textarea,.ghost-plan-body button{\n  color:#e2e7dd;background:#191c1f;border:1px solid #383d41;border-radius:2px;padding:4px 7px\n}\n.ghost-plan-body button{cursor:pointer;min-height:28px}\n.ghost-plan-body button:disabled{opacity:.6;cursor:default}\n.ghost-plan-body ul{padding:0;list-style:none}\n.ghost-plan-body li{display:flex;gap:4px 10px;align-items:center;flex-wrap:wrap}\n.ghost-plan-body li>*+*{text-align:start}\n.ghost-plan-body a{color:var(--ghost-accent)}\n\n.ghost-chain-panel{padding:9px 11px}\n.ghost-chain-panel h3{margin:0 0 6px;color:#f4f3e8;font:750 13px var(--ghost-display)}\n.ghost-chain-panel small{display:block;color:#c1c9c5;font-size:11px;overflow-wrap:anywhere}\n.ghost-chain-warning,.ghost-chain-danger{\n  border:1px solid #e16a65;background:#371c1e;color:#ffb4af;font-weight:750\n}\n.ghost-chain-warning{display:inline-block;margin-inline-start:8px;padding:2px 6px;font-size:11px}\n.ghost-chain-state{padding:6px 8px;border-radius:2px;margin:0 0 7px}\n.ghost-chain-form{display:flex;gap:5px 9px;align-items:center;flex-wrap:wrap;margin:7px 0}\n.ghost-chain-form label{display:inline-flex;align-items:center;flex-wrap:wrap;gap:4px;color:#deebdf;font-size:12px}\n.ghost-chain-countdown{\n  display:flex;gap:4px 8px;align-items:end;flex-wrap:wrap;min-inline-size:0;\n  margin:0;padding:4px 7px 6px;border:1px solid #383d41;border-radius:2px\n}\n.ghost-chain-countdown legend{padding:0 3px;color:#deebdf;font-size:11px}\n.ghost-chain-countdown label{display:grid;gap:3px}\n.ghost-chain-countdown input{box-sizing:border-box;width:4.25em;font-variant-numeric:tabular-nums}\n.ghost-chain-form input,.ghost-chain-form button{\n  padding:4px 7px;color:#e2e7dd;background:#191c1f;border:1px solid #383d41;border-radius:2px\n}\n.ghost-chain-form button{min-height:28px;cursor:pointer}\n.ghost-chain-form button:disabled{opacity:.55;cursor:default}\n\n.ghost-revives{padding:10px 12px;margin:8px 0;font:13px var(--ghost-body,Arial,sans-serif)}\n.ghost-revives summary{color:var(--ghost-accent);font:750 13px var(--ghost-display);cursor:pointer;min-height:32px;line-height:32px}\n.ghost-revives h3{font:750 13px var(--ghost-display);margin:10px 0 6px}\n.ghost-revives p{margin:6px 0}\n.ghost-revives small{display:block;margin-top:3px;color:#afb9b8}\n.ghost-revives a{color:var(--ghost-accent);overflow-wrap:anywhere}\n.ghost-revive-consent{display:flex;align-items:flex-start;gap:7px;margin:5px 0 10px}\n.ghost-revive-consent input{accent-color:var(--ghost-accent)}\n.ghost-revive-actions,.ghost-revive-fields{display:flex;gap:6px;flex-wrap:wrap}\n.ghost-revive-fields label{display:grid;flex:1 1 120px;gap:3px;margin-bottom:6px;color:#d0d8d6}\n.ghost-revives button,.ghost-revives select,.ghost-revives input[type=number]{\n  min-height:34px;padding:4px 8px;min-width:0;color:#eef0e6;\n  border:1px solid #383d41;border-radius:2px;background:#191c1f;font:inherit\n}\n.ghost-revives button{cursor:pointer}\n.ghost-revives button:disabled{opacity:.55;cursor:default}\n.ghost-revive-row{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;padding:7px 0;border-top:1px solid #383d41}\n.ghost-revives input[type=number],.ghost-revives select{width:100%}\n@media(pointer:coarse){.ghost-revives summary,.ghost-revives button{min-height:40px}}\n\n.ghost-listings{margin:8px 0;padding:10px 12px;font:13px Arial,sans-serif}\n.ghost-listings summary{color:var(--ghost-accent);font:750 13px var(--ghost-display);cursor:pointer;min-height:32px;line-height:32px}\n.ghost-listings-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:6px 0;color:#afb9b8}\n.ghost-listings h3{font:750 13px var(--ghost-display);margin:10px 0 5px}\n.ghost-listings p{color:#afb9b8;margin:5px 0}\n.ghost-listings table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}\n.ghost-listings td,.ghost-listings th{padding:6px 4px;border-bottom:1px solid #383d41;text-align:right;white-space:nowrap}\n.ghost-listings td:first-child,.ghost-listings th:first-child{text-align:left;white-space:normal;overflow-wrap:anywhere}\n.ghost-listings button{min-height:34px;padding:4px 8px;color:#eef0e6;border:1px solid #383d41;border-radius:2px;background:#191c1f;font:inherit;cursor:pointer}\n.ghost-listings button:disabled{opacity:.55;cursor:default}\n.ghost-listings section>button{margin-top:6px}\n@media(pointer:coarse){.ghost-listings summary,.ghost-listings button{min-height:40px}}\n";
(function boot(attempt) {
  'use strict';
  attempt = attempt || 0;
  const KEY = 'torn-companion:profile-intel:connection:v1';
  const win=typeof window==='object'?window:{};
  const pda=!!win.flutter_inappwebview||typeof win.PDA_httpGet==='function';
  const gmStorage=typeof GM_getValue==='function'&&typeof GM_setValue==='function';
  const gmHttp=typeof GM_xmlhttpRequest==='function';
  if (!document.body || !pda&&(!gmStorage||!gmHttp)) {
    if (attempt < 60) setTimeout(() => boot(attempt + 1), 250);
    return;
  }
  function getValue(name,fallback){
    if(gmStorage)return GM_getValue(name,fallback);
    try{const raw=win.localStorage.getItem(name);if(raw===null)return fallback;return JSON.parse(raw.startsWith('GMV2_')?raw.slice(5):raw)??fallback;}catch{return fallback;}
  }
  function setValue(name,value){
    if(gmStorage)return GM_setValue(name,value);
    // Match PDA's documented GM compatibility format; never borrow the app's API key.
    try{win.localStorage.setItem(name,'GMV2_'+JSON.stringify(value));}catch{throw new Error('Torn PDA could not save GHOST settings. Check available storage.');}
  }
  function request({ method='GET',url, headers,body }) {
    // No arbitrary host, query, endpoint or redirect can receive the key.
    const isWarPrep=/^https:\/\/api\.torn\.com\/v2\/(?:faction\/(?:[1-9]\d{0,9}\/)?wars|user\/faction|faction\/chain|faction\/[1-9]\d{0,9}\/(?:rankedwars\?limit=5|rankedwarreport|chains\?from=[1-9]\d{0,9}&to=[1-9]\d{0,9}&limit=100)|faction\?selections=basic,members&id=[1-9]\d{0,9}&striptags=true|user\?selections=bars,cooldowns,profile)$/.test(url);
    const isTorn=isWarPrep||globalThis.ProfileIntelMyListings?.acceptsUrl(url)||globalThis.ProfileIntelWarSupplies?.acceptsUrl(url)||/^https:\/\/api\.torn\.com\/v2\/user\/(?:(?:[1-9]\d{0,9}\/)?profile\?striptags=true|[1-9]\d{0,9}\/personalstats\?stat=criminaloffenses,networth|battlestats|attacks\?filters=outgoing&limit=100&sort=DESC)$/.test(url);
    const isBackend=/^https:\/\/[a-z0-9-]+\.supabase\.co\/functions\/v1\/[a-z0-9_-]+(?:\?player_id=[1-9]\d{0,9})?$/.test(url);
    const isScouter=/^https:\/\/ffscouter\.com\/api\/v1\/get-stats\?key=[A-Za-z0-9]{16}&targets=[1-9]\d{0,9}(?:,[1-9]\d{0,9}){0,204}$/.test(url);
    if(isScouter&&(method!=='GET'||body!==undefined||Object.keys(headers||{}).some(k=>k.toLowerCase()!=='accept')))throw new Error('Unsupported FF Scouter request');
    if(!isScouter&&!isTorn&&!isBackend||!['GET','POST'].includes(method)||isTorn&&method!=='GET'||isBackend&&headers.Authorization||isTorn&&(headers['x-ghost-torn-key']||headers['x-ghost-contributor-token']))throw new Error('Unsupported endpoint or credentials');
    if(!gmHttp){
      const helper=method==='POST'?win.PDA_httpPost:win.PDA_httpGet;
      if(!pda||typeof helper!=='function')throw new Error('Torn PDA network bridge is not ready. Reopen this profile.');
      let finish,timer,settled=false;
      const promise=new Promise((resolve,reject)=>{
        finish=(error,response)=>{if(settled)return;settled=true;clearTimeout(timer);if(error){reject(error);return;}
          try{if(response.finalUrl&&new URL(response.finalUrl).origin!==new URL(url).origin)throw Error('Unexpected redirect');resolve({status:Number(response.status),data:JSON.parse(response.responseText)});}catch{reject(new Error('Invalid PDA response'));}
        };
        timer=setTimeout(()=>finish(new Error('Request timed out')),isTorn?12000:30000);
        Promise.resolve().then(()=>{if(settled)return null;return method==='POST'?helper.call(win,url,headers,body):helper.call(win,url,headers);}).then(response=>finish(null,response),()=>finish(new Error('Torn PDA connection unavailable.')));
      });
      return{promise,abort:()=>finish(new Error('Request cancelled'))};
    }
    let handle;
    const promise = new Promise((resolve, reject) => {
      handle = GM_xmlhttpRequest({ method, url, headers, data:body, timeout: isTorn?12000:30000, anonymous: true, redirect: 'error',
        onload: response => {
          if (response.finalUrl && new URL(response.finalUrl).origin !== new URL(url).origin) { reject(new Error('Unexpected redirect')); return; }
          try { resolve({ status: response.status, data: JSON.parse(response.responseText) }); } catch { reject(new Error('Invalid response')); }
        },
        onerror: () => reject(new Error(isScouter?'FF Scouter connection unavailable.':isBackend?'GHOST backend connection blocked or unavailable. Check Tampermonkey @connect permission for '+new URL(url).hostname+'.':'Torn API connection unavailable.')),
        ontimeout: () => reject(new Error('Request timed out')),
        onabort: () => reject(new Error('Request cancelled'))
      });
    });
    return { promise, abort: () => handle?.abort() };
  }
  const SYNC_KEY='torn-companion:profile-intel:last-sync-at:v1';
  const options={
    storage:{get:()=>getValue(KEY,null),set:value=>setValue(KEY,value),
      getSyncAt:()=>getValue(SYNC_KEY,0),setSyncAt:at=>setValue(SYNC_KEY,at)},
    request,css:globalThis.ProfileIntelStyles,
    copy:text=>{
      if (typeof GM_setClipboard==='function') return GM_setClipboard(text,'text');
      return navigator.clipboard.writeText(text);
    }
  };
  const installFont=()=>globalThis.ProfileIntelTheme?.installFont(globalThis.ProfileIntelFont);
  let app;
  function openSettings(trigger) {
    installFont();
    if (!app) app=globalThis.ProfileIntelApp.start({...options,settingsOnly:true});
    app.openSettings(trigger);
  }

  const chainKey='ghost_chain_alert';
  const connection=()=>getValue(KEY,null);
  const chainAlert=typeof document.createElement==='function'&&globalThis.ProfileIntelChainAlert?.create({
    document,window:win,getSettings:()=>getValue(chainKey,null),saveSettings:value=>setValue(chainKey,value),
    notify:typeof GM_notification==='function'?details=>GM_notification(details):null,
    getKey:()=>{
      const saved=connection();
      return saved?.consent===1&&/^[A-Za-z0-9]{16}$/.test(saved.key||'')?saved.key:null;
    },
    readChain:async key=>{
      const {status,data}=await request({url:'https://api.torn.com/v2/faction/chain',headers:{Authorization:'ApiKey '+key}}).promise;
      if(status!==200||!data||data.error){
        const authError=[2,10,13,18].includes(data?.error?.code);
        throw Object.assign(Error('Chain timer unavailable'),{status:authError?401:data?.error?.code===5?429:status});
      }
      return data;
    }
  });
  if(chainAlert&&typeof GM_addValueChangeListener==='function') {
    GM_addValueChangeListener(chainKey,(_name,_old,next,remote)=>{if(remote) chainAlert.reloadSettings(next);});
  } else if(chainAlert&&!gmStorage) {
    win.addEventListener('storage',event=>{if(event.key===chainKey) chainAlert.reloadSettings(getValue(chainKey,null));});
  }

  if (globalThis.ProfileIntelWarPrep && ['/factions.php','/item.php'].includes(new URL(location.href).pathname)) {
    installFont();
    const layoutKey='ghost_war_layout';
    const suppliesKey='ghost_war_prep_supplies';
    const pinnedKey='ghost_quick_items';
    globalThis.ProfileIntelWarPrep.start({
      request,getConnection:connection,css:globalThis.ProfileIntelStyles,chainAlert,
      getLayout:()=>getValue(layoutKey,null),saveLayout:value=>setValue(layoutKey,value),
      getTracked:()=>getValue(suppliesKey,[]),saveTracked:value=>setValue(suppliesKey,value),
      getPinned:()=>getValue(pinnedKey,[]),savePinned:value=>setValue(pinnedKey,value)
    });
  } else if (!globalThis.ProfileIntelCore || globalThis.ProfileIntelCore.routeFromUrl(location.href)) {
    installFont();
    app=globalThis.ProfileIntelApp.start(options);
  }
  const showTravelListings=typeof document.createElement==='function'&&globalThis.ProfileIntelMyListings?.route(location.href);
  let travelRevivePanel;
  if (typeof document.createElement==='function' && globalThis.ProfileIntelReviveDirectory?.route(location.href)) {
    installFont();
    globalThis.ProfileIntelReviveDirectory.styleHospitalRevives(document,location.href);
    const reviveTerms='ghost_revive_terms';
    travelRevivePanel=globalThis.ProfileIntelReviveDirectory.start({
      document,request,getConnection:connection,getConsent:()=>getValue(reviveTerms,0),
      saveConsent:value=>setValue(reviveTerms,value),openSettings,css:globalThis.ProfileIntelStyles,deferPlacement:showTravelListings
    });
  }
  if (showTravelListings) {
    installFont();
    const updateListingsConnection=globalThis.ProfileIntelMyListings.start({
      document,window:win,request,getConnection:connection,openSettings,css:globalThis.ProfileIntelStyles,revivePanel:travelRevivePanel
    });
    if (typeof GM_addValueChangeListener==='function') GM_addValueChangeListener(KEY,updateListingsConnection);
    else if (!gmStorage) win.addEventListener('storage',event=>{if(event.key===KEY) updateListingsConnection();});
  }
  globalThis.ProfileIntelSidebar?.mount({document,css:globalThis.ProfileIntelStyles,openSettings,installFont});
  if (typeof GM_registerMenuCommand==='function') GM_registerMenuCommand('GHOST settings',()=>openSettings());
})();

})();
