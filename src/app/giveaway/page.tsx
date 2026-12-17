"use client";
import { useState, useRef, useEffect } from "react";
import { trackEvent } from "@/lib/fbq";
import { useHoneypot, HoneypotField } from "@/lib/honeypot";

const COUNTRY_CODES = [
  { code: "+65", flag: "🇸🇬", name: "Singapore" },
  { code: "+60", flag: "🇲🇾", name: "Malaysia" },
  { code: "+62", flag: "🇮🇩", name: "Indonesia" },
  { code: "+63", flag: "🇵🇭", name: "Philippines" },
  { code: "+66", flag: "🇹🇭", name: "Thailand" },
  { code: "+84", flag: "🇻🇳", name: "Vietnam" },
  { code: "+95", flag: "🇲🇲", name: "Myanmar" },
  { code: "+855", flag: "🇰🇭", name: "Cambodia" },
  { code: "+856", flag: "🇱🇦", name: "Laos" },
  { code: "+673", flag: "🇧🇳", name: "Brunei" },
  { code: "+86", flag: "🇨🇳", name: "China" },
  { code: "+852", flag: "🇭🇰", name: "Hong Kong" },
  { code: "+853", flag: "🇲🇴", name: "Macau" },
  { code: "+886", flag: "🇹🇼", name: "Taiwan" },
  { code: "+81", flag: "🇯🇵", name: "Japan" },
  { code: "+82", flag: "🇰🇷", name: "South Korea" },
  { code: "+91", flag: "🇮🇳", name: "India" },
  { code: "+44", flag: "🇬🇧", name: "United Kingdom" },
  { code: "+1", flag: "🇺🇸", name: "United States" },
  { code: "+61", flag: "🇦🇺", name: "Australia" },
  { code: "+64", flag: "🇳🇿", name: "New Zealand" },
  { code: "+49", flag: "🇩🇪", name: "Germany" },
  { code: "+33", flag: "🇫🇷", name: "France" },
  { code: "+971", flag: "🇦🇪", name: "UAE" },
];

const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbyaBDJ8He8DH-jDQl0kDFa3sNYmYJ8_gFj2MA-ZDmh0sg9VvlehpP4Ti7LZpksq1lOR5w/exec";
/** Where this visitor came from, e.g. ?utm_source=whatsapp or ?utm_source=meta */
function getTrafficSource(): string {
  const src = new URLSearchParams(window.location.search).get("utm_source") ?? "";
  return src.trim().toLowerCase().replace(/[^a-z0-9_\-]/g, "").slice(0, 40) || "direct";
}

const SGT_OFFSET_MS = 8 * 3600000;
// Rolls over automatically: always the last day of the current month, 11:59pm Singapore time.
function getMonthEndDeadline(now: number = Date.now()): number {
  const sgt = new Date(now + SGT_OFFSET_MS); // shifted so UTC getters read Singapore wall-clock
  const y = sgt.getUTCFullYear();
  let m = sgt.getUTCMonth();
  const endOf = (yy: number, mm: number) => Date.UTC(yy, mm + 1, 1) - SGT_OFFSET_MS - 60000;
  let end = endOf(y, m);
  if (now >= end) { // past 11:59pm on the last day -> count to the end of next month
    m += 1;
    end = endOf(y, m);
  }
  return end;
}
const SHARE_URL = "https://innerme.sg/giveaway?utm_source=whatsapp&utm_medium=share";
const SHARE_MESSAGE = `Hey! InnerMe is giving a free pair of sporting sunglasses to everyone who completes a short 20-min financial planning session. No lucky draw. Sign up takes 1 min: ${SHARE_URL}`;
// Strength of the purple lens overlay at the "Sunny" end of the slider.
const MAX_LENS_TINT = 0.68;

function CountryPicker({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const selected = COUNTRY_CODES.find(c => c.code === value) ?? COUNTRY_CODES[0];
  const filtered = COUNTRY_CODES.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) || c.code.includes(search)
  );
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);
  useEffect(() => {
    if (open) setTimeout(() => searchRef.current?.focus(), 50);
    else setSearch("");
  }, [open]);
  return (
    <div ref={ref} className="relative shrink-0">
      <button type="button" onClick={() => setOpen(o => !o)}
        className="flex items-center gap-1.5 text-sm font-light text-[#0f172a] focus:outline-none">
        <span className="text-base leading-none">{selected.flag}</span>
        <span>{selected.code}</span>
        <svg className={`w-3 h-3 text-[#9a9490] transition-transform duration-200 ${open ? "rotate-180" : ""}`} fill="none" viewBox="0 0 12 12">
          <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </button>
      {open && (
        <div className="absolute left-0 top-8 z-50 w-64 bg-[#FAF8F5] border border-[#e8e4df] shadow-lg">
          <div className="flex items-center gap-2 px-3 py-2.5 border-b border-[#e8e4df]">
            <svg className="w-3 h-3 text-[#9a9490] shrink-0" fill="none" viewBox="0 0 16 16">
              <circle cx="6.5" cy="6.5" r="4" stroke="currentColor" strokeWidth="1.2"/>
              <path d="M10 10l3 3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
            </svg>
            <input ref={searchRef} type="text" value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search country..."
              className="bg-transparent text-xs text-[#0f172a] placeholder:text-[#c0bbb5] focus:outline-none w-full font-light"/>
          </div>
          <ul className="max-h-52 overflow-y-auto">
            {filtered.length === 0 ? (
              <li className="px-4 py-3 text-xs text-[#9a9490]">No results</li>
            ) : filtered.map(c => (
              <li key={c.code}>
                <button type="button" onClick={() => { onChange(c.code); setOpen(false); }}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-[#f0ece8] transition-colors duration-150 ${c.code === value ? "bg-[#f0ece8]" : ""}`}>
                  <span className="text-base leading-none">{c.flag}</span>
                  <span className="flex-1 text-xs text-[#0f172a] font-light">{c.name}</span>
                  <span className="text-xs text-[#9a9490]">{c.code}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}


function useCountdown() {
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  useEffect(() => {
    function tick() {
      const diff = Math.max(0, getMonthEndDeadline() - Date.now());
      setTimeLeft({
        days: Math.floor(diff / 86400000),
        hours: Math.floor((diff % 86400000) / 3600000),
        minutes: Math.floor((diff % 3600000) / 60000),
        seconds: Math.floor((diff % 60000) / 1000),
      });
    }
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return timeLeft;
}

export default function GiveawayPage() {
  const hp = useHoneypot();
  const [name, setName] = useState("");
  const [countryCode, setCountryCode] = useState("+65");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [residency, setResidency] = useState("");
  const [savingsGoal, setSavingsGoal] = useState("");
  const [financialGoals, setFinancialGoals] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [phoneError, setPhoneError] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [lensTint, setLensTint] = useState(100); // 0 = transparent, 100 = full purple

  const countdown = useCountdown();

  function toggleGoal(goal: string) {
    setFinancialGoals(prev =>
      prev.includes(goal) ? prev.filter(g => g !== goal) : [...prev, goal]
    );
  }
  function validatePhone(code: string, num: string): string {
    const digits = num.replace(/\D/g, "");
    if (!digits) return "Please enter your phone number.";
    if (code === "+65") {
      if (!/^[89]\d{7}$/.test(digits)) return "Enter a valid 8-digit SG number starting with 8 or 9.";
    } else {
      if (digits.length < 7 || digits.length > 12) return "Enter a valid phone number.";
    }
    return "";
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { setPhoneError("Please enter your name."); return; }
    const err = validatePhone(countryCode, phone);
    if (err) { setPhoneError(err); return; }
    if (!age.trim()) { setPhoneError("Please enter your age."); return; }
    if (!gender) { setPhoneError("Please select your gender."); return; }
    if (!residency) { setPhoneError("Please select your residency status."); return; }
    if (!savingsGoal) { setPhoneError("Please select your savings goal."); return; }
    if (financialGoals.length === 0) { setPhoneError("Please select at least one financial goal."); return; }
    if (!agreed) { setPhoneError("Please agree to the terms before submitting."); return; }
    setPhoneError("");
    setLoading(true);
    const bot = hp.isBot();
    try {
      if (!bot) await fetch(GOOGLE_SCRIPT_URL, {
        method: "POST", mode: "no-cors",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({
          name,
          phone: `${countryCode.replace(/^\+/, "")} ${phone}`,
          age,
          gender,
          residency,
          savings_goal_2026: savingsGoal,
          financial_goals: financialGoals.join(", "),
          traffic_source: getTrafficSource(),
          source: "giveaway",
          ...hp.payload(),
        }),
      });
    } catch {}
    if (!bot) trackEvent("Lead", { content_name: "Giveaway Entry" });
    setLoading(false);
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <div className="min-h-[calc(100dvh-57px)] bg-[#FAF8F5] flex items-center justify-center px-6"
        style={{ fontFamily: "'Inter', sans-serif" }}>
        <style>{`@import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,500;1,400&family=Inter:wght@300;400;500&display=swap');`}</style>
        <div className="text-center">
          <p className="text-xs tracking-[0.25em] text-[#9a9490] uppercase mb-6">You&apos;re in</p>
          <h1 className="text-[clamp(2rem,6vw,3.5rem)] leading-[1.1] text-[#0f172a] mb-6"
            style={{ fontFamily: "'Playfair Display', serif", fontWeight: 400 }}>
            See you <em>soon.</em>
          </h1>
          <p className="text-[#9a9490] font-light text-sm leading-relaxed max-w-xs mx-auto">
            Our team will be in touch with you to arrange a time.
          </p>
          <div className="mt-10 pt-8 border-t border-[#e8e4df] max-w-xs mx-auto">
            <p className="text-sm text-[#0f172a] font-light mb-1">Know someone who&apos;d want a pair?</p>
            <p className="text-xs text-[#9a9490] font-light mb-5">Send them the link, it takes them 1 minute.</p>
            <a href={`https://wa.me/?text=${encodeURIComponent(SHARE_MESSAGE)}`}
              target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 w-full bg-[#25D366] text-white text-sm font-medium px-6 py-3.5 hover:bg-[#1ebe5b] transition-colors">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35zM12.04 2C6.5 2 2 6.5 2 12.04c0 1.77.46 3.5 1.34 5.02L2 22l5.07-1.33a10 10 0 0 0 4.97 1.27h.01c5.54 0 10.04-4.5 10.04-10.04 0-2.68-1.04-5.2-2.94-7.1A9.97 9.97 0 0 0 12.04 2z"/>
              </svg>
              Share on WhatsApp
            </a>
            <button type="button"
              onClick={() => { navigator.clipboard?.writeText(SHARE_URL); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 2000); }}
              className="mt-3 text-xs text-[#9a9490] underline underline-offset-4 hover:text-[#0f172a] transition-colors">
              {linkCopied ? "Link copied!" : "Or copy link"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100dvh-57px)] bg-[#FAF8F5]" style={{ fontFamily: "'Inter', sans-serif" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,500;1,400&family=Inter:wght@300;400;500&display=swap');
        .serif { font-family: 'Playfair Display', Georgia, serif; }
        @keyframes spin3d {
          0%   { transform: perspective(600px) rotateY(0deg); }
          100% { transform: perspective(600px) rotateY(360deg); }
        }
        .specs-spin { animation: spin3d 4s linear infinite; transform-style: preserve-3d; }
      `}</style>

      {/* Hero — full-bleed photo, type overlaid directly on the image */}
      <div className="relative min-h-[88vh] flex items-center justify-center text-center px-6 overflow-hidden">
        <img src="/sport-hiking.jpg" alt="" className="absolute inset-0 w-full h-full object-cover object-top"/>
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/35 to-black/70"/>
        <div className="relative z-10 max-w-xl">
          <p className="text-xs tracking-[0.35em] text-[#e8d4a8] uppercase mb-6">InnerMe Gift</p>
          <h1 className="serif text-[clamp(2.25rem,6vw,4rem)] leading-[1.15] text-white mb-5">
            Win a pair of<br /><em>Sporting Sunglasses.</em>
          </h1>
          <p className="text-white/70 text-sm font-light tracking-wide mb-12">
            Your next adventure deserves the right pair.
          </p>

          {/* Countdown */}
          <div className="flex justify-center gap-8">
            {[
              { label: "Days", val: countdown.days },
              { label: "Hours", val: countdown.hours },
              { label: "Minutes", val: countdown.minutes },
              { label: "Seconds", val: countdown.seconds },
            ].map(({ label, val }) => (
              <div key={label} className="text-center">
                <p className="serif text-[clamp(1.75rem,4vw,2.75rem)] leading-none text-white font-light">
                  {String(val).padStart(2, "0")}
                </p>
                <p className="text-[10px] tracking-[0.25em] text-white/50 uppercase mt-2">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Protection features — annotated on the product photo */}
      <div className="bg-[#FAF8F5] px-6 pt-16 pb-10 text-center">
        <p className="text-xs tracking-[0.3em] text-[#9B6F55] uppercase mb-3">Layered protection</p>
        <h2 className="serif text-[clamp(1.5rem,3vw,2.2rem)] text-[#0f172a] font-light leading-snug">
          Safer sport, every time.
        </h2>
      </div>
      <div className="max-w-3xl mx-auto px-6 pb-4">
        <div className="relative">
          <img src="/sunglasses-clear.png" alt="Sporting Sunglasses" className="w-full h-auto object-contain"/>
          <img src="/sunglasses.png" alt="" aria-hidden="true"
            className="absolute inset-0 w-full h-auto object-contain"
            style={{ opacity: (lensTint / 100) * MAX_LENS_TINT }}/>
          {/* Desktop/tablet: callouts on the photo, circle touching the lens */}
          {[
            { top: "34%", left: "37%", side: "left", title: "Impact Resistant", desc: "Shatterproof polycarbonate lens" },
            { top: "36%", left: "43%", side: "right", title: "UV Protection", desc: "Filters harmful UV rays" },
            { top: "49%", left: "32%", side: "left", title: "Adjustable Nose Pads", desc: "Smooth, flexible fit that avoids pressure on the nose bridge" },
            { top: "58%", left: "50%", side: "right", title: "One-Piece Lens", desc: "Wider, clearer field of view" },
          ].map(c => c.side === "left" ? (
            <div key={c.title} className="hidden sm:flex absolute items-center" style={{ top: c.top, left: c.left, transform: "translateX(-100%)" }}>
              <div className="mr-1.5 text-right max-w-[11rem]">
                <p className="text-xs font-medium text-[#0f172a] leading-tight whitespace-nowrap">{c.title}</p>
                <p className="text-[10px] text-[#9a9490] font-light leading-tight mt-0.5">{c.desc}</p>
              </div>
              <span className="h-px w-24 md:w-40 bg-[#0f172a]/40 shrink-0"/>
              <span className="w-2 h-2 rounded-full bg-white border border-[#0f172a] shrink-0"/>
            </div>
          ) : (
            <div key={c.title} className="hidden sm:flex absolute items-center" style={{ top: c.top, left: c.left }}>
              <span className="w-2 h-2 rounded-full bg-white border border-[#0f172a] shrink-0"/>
              <span className="h-px w-24 md:w-40 bg-[#0f172a]/40 shrink-0"/>
              <div className="ml-1.5 max-w-[11rem]">
                <p className="text-xs font-medium text-[#0f172a] leading-tight whitespace-nowrap">{c.title}</p>
                <p className="text-[10px] text-[#9a9490] font-light leading-tight mt-0.5">{c.desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Lens colour slider: transparent to full purple tint */}
        <div className="max-w-xs mx-auto mt-2 mb-10">
          <input
            type="range"
            min={0}
            max={100}
            value={lensTint}
            onChange={(e) => setLensTint(Number(e.target.value))}
            className="w-full accent-[#0f172a]"
          />
          <div className="flex justify-between text-[10px] text-[#9a9490] mt-2 uppercase tracking-[0.15em]">
            <span>Cloudy</span>
            <span>Sunny</span>
          </div>
        </div>

        {/* Mobile: simple stacked list below the photo */}
        <div className="sm:hidden flex flex-col divide-y divide-[#e8e4df] mt-8">
          {[
            { title: "Impact Resistant", desc: "Shatterproof polycarbonate lens" },
            { title: "UV Protection", desc: "Filters harmful UV rays" },
            { title: "Adjustable Nose Pads", desc: "Smooth, flexible fit that avoids pressure on the nose bridge" },
            { title: "One-Piece Lens", desc: "Wider, clearer field of view" },
          ].map(f => (
            <div key={f.title} className="py-4">
              <p className="text-sm font-medium text-[#0f172a]">{f.title}</p>
              <p className="text-xs text-[#9a9490] font-light mt-0.5">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Sport panels intro */}
      <div className="bg-[#FAF8F5] px-6 pt-10 pb-10 text-center">
        <p className="text-xs tracking-[0.3em] text-[#9B6F55] uppercase mb-3">Built for every adventure</p>
        <h2 className="serif text-[clamp(1.5rem,3vw,2.2rem)] text-[#0f172a] font-light leading-snug">
          One pair. Every sport.
        </h2>
      </div>

      {/* 3-column sport panels */}
      <div className="grid grid-cols-1 md:grid-cols-3 min-h-[420px]">
        {[
          { img: "/sport-cycling.jpg", sport: "Cycling", desc: "UV protection at full speed.", pos: "object-[center_45%]", scale: "scale(1.35)", origin: "50% 0%" },
          { img: "/sport-outdoor.jpg", sport: "Outdoor Sports", desc: "Sharp focus, every match.", pos: "object-top", scale: undefined, origin: undefined },
          { img: "/sport-running.jpg", sport: "Running", desc: "Lightweight, sweat-proof fit.", pos: "object-top", scale: undefined, origin: undefined },
        ].map(({ img, sport, desc, pos, scale, origin }) => (
          <div key={sport} className="relative overflow-hidden min-h-[320px] md:min-h-[420px]">
            <img src={img} alt={sport}
              className={`absolute inset-0 w-full h-full object-cover ${pos}`}
              style={scale ? { transform: scale, transformOrigin: origin ?? "50% 100%" } : undefined}/>
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"/>
            <div className="absolute bottom-0 left-0 p-7">
              <p className="text-[10px] tracking-[0.25em] text-[#c8a96e] uppercase mb-1">{desc}</p>
              <p className="text-white text-xl font-medium tracking-wide">{sport}</p>
            </div>
          </div>
        ))}
      </div>

      {/* How to win */}
      <div className="max-w-2xl mx-auto px-6 pt-16 pb-10 border-b border-[#e8e4df]">
        <p className="text-xs tracking-[0.25em] text-[#9a9490] uppercase mb-6">How to win</p>
        <div className="flex flex-col gap-5">
          {[
            { n: "1", title: "Fill in the form below", desc: "Enter your name and mobile number." },
            { n: "2", title: "Complete a session with us", desc: "Book and attend a complimentary 20-minute financial planning session." },
            { n: "3", title: "Claim your sunglasses", desc: "Every participant who completes a session is guaranteed to receive a pair of Sporting Sunglasses." },
          ].map(step => (
            <div key={step.n} className="flex items-start gap-4">
              <div className="w-6 h-6 rounded-full bg-[#c8a96e] flex items-center justify-center shrink-0 mt-0.5">
                <span className="text-[10px] text-white font-medium">{step.n}</span>
              </div>
              <div>
                <p className="text-sm text-[#0f172a] font-medium">{step.title}</p>
                <p className="text-xs text-[#9a9490] font-light mt-0.5 leading-relaxed">{step.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Form */}
      <div className="max-w-2xl mx-auto px-6 py-10">
        <p className="text-xs tracking-[0.25em] text-[#9a9490] uppercase mb-6">Enter the giveaway</p>
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
                <HoneypotField inputRef={hp.ref} />
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] tracking-[0.2em] text-[#9a9490] uppercase">Name</label>
            <input type="text" value={name} onChange={e => setName(e.target.value)}
              placeholder="Your full name" required
              className="bg-transparent border-b border-[#e8e4df] pb-3 text-[#0f172a] text-sm font-light placeholder:text-[#c0bbb5] focus:outline-none focus:border-[#0f172a] transition-colors duration-200"/>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] tracking-[0.2em] text-[#9a9490] uppercase">Mobile Number</label>
            <div className="flex items-center gap-3 border-b border-[#e8e4df] pb-3 focus-within:border-[#0f172a] transition-colors duration-200">
              <CountryPicker value={countryCode} onChange={setCountryCode}/>
              <div className="w-px h-4 bg-[#e8e4df]"/>
              <input type="tel" value={phone}
                onChange={e => setPhone(e.target.value.replace(/\D/g, ""))}
                placeholder={countryCode === "+65" ? "9123 4567" : "Phone number"}
                maxLength={countryCode === "+65" ? 8 : 12}
                pattern={countryCode === "+65" ? "[89][0-9]{7}" : undefined}
                title={countryCode === "+65" ? "Enter a valid 8-digit SG number starting with 8 or 9." : undefined}
                inputMode="numeric" required
                className="bg-transparent text-[#0f172a] text-sm font-light placeholder:text-[#c0bbb5] focus:outline-none flex-1 min-w-0"/>
            </div>
          </div>

          {/* Age */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] tracking-[0.2em] text-[#9a9490] uppercase">Age</label>
            <input type="number" value={age} onChange={e => setAge(e.target.value)}
              placeholder="e.g. 28" min="16" max="99" required
              className="bg-transparent border-b border-[#e8e4df] pb-3 text-[#0f172a] text-sm font-light placeholder:text-[#c0bbb5] focus:outline-none focus:border-[#0f172a] transition-colors duration-200"/>
          </div>

          {/* Gender */}
          <div className="flex flex-col gap-3">
            <label className="text-[10px] tracking-[0.2em] text-[#9a9490] uppercase">Gender</label>
            <div className="flex flex-col gap-2">
              {["Female", "Male", "Prefer not to say"].map(opt => (
                <label key={opt} className="flex items-center gap-3 cursor-pointer">
                  <input type="radio" name="gender" value={opt} checked={gender === opt} onChange={() => setGender(opt)}
                    required
                    className="accent-[#0f172a] shrink-0"/>
                  <span className="text-sm text-[#0f172a] font-light">{opt}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Residency */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] tracking-[0.2em] text-[#9a9490] uppercase">Residency</label>
            <select value={residency} onChange={e => setResidency(e.target.value)} required
              className="bg-transparent border-b border-[#e8e4df] pb-3 text-[#0f172a] text-sm font-light focus:outline-none focus:border-[#0f172a] transition-colors duration-200 appearance-none cursor-pointer">
              <option value="" disabled>Select your residency status</option>
              <option value="Singapore Citizen">Singapore Citizen</option>
              <option value="Permanent Resident">Permanent Resident</option>
              <option value="Employment Pass">Employment Pass</option>
              <option value="S Pass">S Pass</option>
              <option value="Dependent Pass">Dependent Pass</option>
              <option value="Other">Other</option>
            </select>
          </div>

          {/* Savings goal 2026 */}
          <div className="flex flex-col gap-3">
            <label className="text-[10px] tracking-[0.2em] text-[#9a9490] uppercase">What is your savings goal in 2026?</label>
            <div className="flex flex-col gap-2">
              {["Less than S$500/month", "S$500 to S$1,000/month", "More than S$1,000/month"].map(opt => (
                <label key={opt} className="flex items-center gap-3 cursor-pointer">
                  <input type="radio" name="savingsGoal" value={opt} checked={savingsGoal === opt} onChange={() => setSavingsGoal(opt)}
                    required
                    className="accent-[#0f172a] shrink-0"/>
                  <span className="text-sm text-[#0f172a] font-light">{opt}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Financial goals (multi-select) */}
          <div className="flex flex-col gap-3">
            <label className="text-[10px] tracking-[0.2em] text-[#9a9490] uppercase">Which financial goals are important to you? <span className="normal-case">(Select all that apply)</span></label>
            <div className="flex flex-col gap-2">
              {[
                "Grow my wealth and build multiple income streams",
                "Protect myself from unexpected financial setbacks",
                "Retire early and live life on my own terms",
              ].map(goal => (
                <label key={goal} className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" checked={financialGoals.includes(goal)} onChange={() => toggleGoal(goal)}
                    className="accent-[#0f172a] shrink-0"/>
                  <span className="text-sm text-[#0f172a] font-light">{goal}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Consent box */}
          <div>
            <p className="text-xs text-[#4a4540] font-light mb-3 leading-relaxed">
              By clicking Submit and entering the Giveaway, you agree that you have read the following and consent to:
            </p>
            <div className="border border-[#e8e4df] p-4 max-h-40 overflow-y-auto text-[11px] text-[#9a9490] font-light leading-relaxed space-y-3">
              <p><strong className="text-[#4a4540]">A. InnerMe:</strong></p>
              <p>a. collecting and processing the contact details and personal data you have provided, including for the purposes of the Giveaway;</p>
              <p>b. and its partners sending you financial planning content, news and exclusive offers by SMS, phone calls, email and other electronic means; and</p>
              <p>c. disclosing your personal data to our financial planning partners, each in accordance with the Personal Data Protection Act (PDPA).</p>
              <p><strong className="text-[#4a4540]">B. Our financial planning partners</strong> and their respective representatives collecting, using, disclosing and/or processing your personal data for the purpose of contacting you about financial planning products and services through all channels including but not limited to SMS, Social Media, In-app Push Notifications, Phone Calls, etc.</p>
              <p>You hereby expressly understand and agree that your given consent(s) herein do not supersede or replace any other consents which you may have previously given in respect of your personal data.</p>
              <p>You understand that you may withdraw your consent at any time by contacting us directly.</p>
            </div>

            <label className="flex items-start gap-3 mt-4 cursor-pointer">
              <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)}
                required
                className="mt-0.5 accent-[#0f172a] shrink-0"/>
              <span className="text-[11px] text-[#9a9490] font-light leading-relaxed">
                I have read and agree to the above terms and consent to InnerMe collecting and using my personal data in accordance with the PDPA.
              </span>
            </label>
          </div>

          {phoneError && <p className="text-red-400 text-xs font-light">{phoneError}</p>}

          <button type="submit" disabled={loading}
            className="inline-flex items-center gap-3 bg-[#0f172a] text-[#FAF8F5] px-8 py-4 text-sm tracking-[0.12em] uppercase hover:bg-[#1e293b] transition-colors duration-300 self-start disabled:opacity-40 cursor-pointer">
            {loading ? "Submitting..." : "Submit entry"}
            {!loading && (
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
