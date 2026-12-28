import React,{useState} from 'react';
import type {HUDSnapshot,Language} from '../game/types';
import {t} from '../game/i18n';
export function MissionGuideModal({hud,lang,onClose,onSkip}:{hud:HUDSnapshot;lang:Language;onClose:()=>void;onSkip:()=>void}){
 const [confirm,setConfirm]=useState(false);const g=hud.missionGuide;
 return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 nishi-safe-top nishi-safe-bottom nishi-safe-x pointer-events-auto">
 <section role="dialog" aria-modal="true" aria-label={lang==='bn'?'খেলার সহায়ক গাইড':'Mission guide'} className="w-full max-w-lg max-h-[92dvh] nishi-scroll-surface bg-[#0A0F15] border border-[#D69E5A]/50 rounded-xl p-4 space-y-3 text-sm text-[#E5E9EA]">
 <div className="flex justify-between gap-3 items-center"><h2 className="text-[#FFCA85] font-semibold">{lang==='bn'?'এখন কী করব?':'What should I do now?'}</h2><button className="px-3 min-h-[40px] border border-white/20 rounded" onClick={onClose}>{lang==='bn'?'ফিরি':'Close'}</button></div>
 {g&&<><div className="rounded-lg bg-[#15202A] p-3"><h3 className="font-semibold text-[#FFCA85]">{t(g.title,lang)}</h3><p className="mt-1 leading-relaxed">{t(g.detail,lang)}</p><p className="mt-2 text-[#BEE3BD]">{t(g.direction,lang)} {g.distance!==null&&g.distance>0?'· '+g.distance+' '+(lang==='bn'?'মি':'m'):''}</p></div><div className="p-3 rounded-lg border border-[#C98F64]/40 bg-[#211914]"><h3 className="font-semibold">{lang==='bn'?'নিশি থেকে বাঁচার উপায়':'How to survive'}</h3><p className="mt-1 leading-relaxed">{t(g.survival,lang)}</p></div></>}
 <div className="p-3 bg-[#121D28] rounded-lg"><h3 className="font-semibold text-[#A6D6FF]">{lang==='bn'?'মোবাইল / PC নিয়ন্ত্রণ':'Mobile / PC controls'}</h3><p className="mt-1 leading-relaxed">{lang==='bn'?'জয়স্টিক / A-D = বাম-ডান, W-S = সামনে-পেছনে · দৌড় / Shift · লাফ / Space · নাও, পড়ো, খোলো বা দেখো / E · আলো জ্বালাও-নেভাও / F · লুকাও / C বা অ্যাকশন।':'Joystick / A-D to move, W-S for depth · Run / Shift · Jump / Space · Context action / E · Light / F · Hide / C or action.'}</p></div>
 <p className="text-xs text-[#B4C3CF]">{lang==='bn'?'এই অধ্যায়ে ব্যর্থ চেষ্টা: ':'Failed attempts in this chapter: '}{hud.currentChapterFailures}/3</p>
 {hud.canSkipLevel&&<div className="space-y-2">{confirm?<><p>{lang==='bn'?'অধ্যায়টি এড়িয়ে যাবে? সংগৃহীত জিনিস থাকবে; বাংলা সারাংশের পর পরের অংশ খুলবে।':'Skip this chapter? Keep collected items and continue after a recap.'}</p><button className="w-full min-h-[44px] bg-[#FFB65C] text-black rounded" onClick={onSkip}>{lang==='bn'?'হ্যাঁ, এড়িয়ে যাই':'Confirm skip'}</button></>:<button className="w-full min-h-[44px] border border-[#FFB65C]/50 rounded text-[#FFD6A3]" onClick={()=>setConfirm(true)}>{lang==='bn'?'মিশন এড়িয়ে যাও':'Skip mission'}</button>}</div>}
 <button className="w-full min-h-[44px] rounded bg-[#FFB65C] text-[#0A0F15] font-semibold" onClick={onClose}>{lang==='bn'?'বুঝেছি, খেলি':'Continue playing'}</button>
 </section></div>
}
