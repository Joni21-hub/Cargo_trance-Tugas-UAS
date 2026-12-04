@php($uid = $uid ?? 'main')
<div class="arena-headlight-cone"></div>
<svg class="arena-truck-svg" viewBox="0 0 360 112" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="arenaTrailerGrad-{{ $uid }}" x1="0" y1="0" x2="210" y2="75" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#1E3A5F"/>
      <stop offset="55%" stop-color="#284B77"/>
      <stop offset="100%" stop-color="#132946"/>
    </linearGradient>
    <linearGradient id="arenaCabGrad-{{ $uid }}" x1="216" y1="18" x2="328" y2="85" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#3B82F6"/>
      <stop offset="55%" stop-color="#1D4ED8"/>
      <stop offset="100%" stop-color="#0F2958"/>
    </linearGradient>
  </defs>
  <line x1="2" y1="30" x2="38" y2="30" stroke="#38BDF8" stroke-width="1.5" stroke-opacity="0.55" stroke-dasharray="10 6"/>
  <line x1="10" y1="54" x2="40" y2="54" stroke="#60A5FA" stroke-width="1.2" stroke-opacity="0.4"/>
  <line x1="0" y1="74" x2="36" y2="74" stroke="#38BDF8" stroke-width="1.4" stroke-opacity="0.5"/>
  <rect x="40" y="18" width="166" height="62" rx="4" fill="url(#arenaTrailerGrad-{{ $uid }})" stroke="rgba(147,197,253,0.45)" stroke-width="1.4"/>
  <line x1="76" y1="24" x2="76" y2="74" stroke="rgba(147,197,253,0.16)" stroke-width="1.2"/>
  <line x1="112" y1="24" x2="112" y2="74" stroke="rgba(147,197,253,0.16)" stroke-width="1.2"/>
  <line x1="148" y1="24" x2="148" y2="74" stroke="rgba(147,197,253,0.16)" stroke-width="1.2"/>
  <line x1="184" y1="24" x2="184" y2="74" stroke="rgba(147,197,253,0.16)" stroke-width="1.2"/>
  <rect x="44" y="64" width="158" height="3" rx="1.5" fill="#38BDF8" fill-opacity="0.65"/>
  <text x="64" y="49" fill="rgba(224,242,254,0.82)" font-family="Plus Jakarta Sans, sans-serif" font-size="11" font-weight="800" letter-spacing="4">MERIDIAN</text>
  <rect x="52" y="80" width="268" height="7" rx="2" fill="#091526"/>
  <rect x="206" y="70" width="18" height="10" fill="#1E293B"/>
  <path d="M218 28C218 22.5 222.5 18 228 18H274C282 18 288 22 292 30L302 48H322C328 48 332 52 332 58V79H218V28Z" fill="url(#arenaCabGrad-{{ $uid }})" stroke="rgba(191,219,254,0.55)" stroke-width="1.4"/>
  <path d="M273 25H286L297 45H273V25Z" fill="#BAE6FD" fill-opacity="0.82"/>
  <rect x="234" y="25" width="32" height="20" rx="2.5" fill="#93C5FD" fill-opacity="0.45"/>
  <rect x="323" y="54" width="6" height="19" rx="1.5" fill="#64748B"/>
  <rect x="326" y="66" width="8" height="6" rx="2" fill="#E0F2FE"/>
  <circle cx="330" cy="69" r="6" fill="#38BDF8" fill-opacity="0.55"/>
  <g class="arena-wheel" transform="translate(82 88)"><circle r="13.5" fill="#060D1A" stroke="#475569" stroke-width="2.5"/><circle r="6" fill="#94A3B8"/><line x1="-5" y1="0" x2="5" y2="0" stroke="#0F172A" stroke-width="1.8"/><line x1="0" y1="-5" x2="0" y2="5" stroke="#0F172A" stroke-width="1.8"/></g>
  <g class="arena-wheel" transform="translate(116 88)"><circle r="13.5" fill="#060D1A" stroke="#475569" stroke-width="2.5"/><circle r="6" fill="#94A3B8"/><line x1="-5" y1="0" x2="5" y2="0" stroke="#0F172A" stroke-width="1.8"/><line x1="0" y1="-5" x2="0" y2="5" stroke="#0F172A" stroke-width="1.8"/></g>
  <g class="arena-wheel" transform="translate(242 88)"><circle r="14" fill="#060D1A" stroke="#60A5FA" stroke-width="2.4"/><circle r="6.5" fill="#CBD5E1"/><line x1="-5.5" y1="0" x2="5.5" y2="0" stroke="#0F172A" stroke-width="1.8"/><line x1="0" y1="-5.5" x2="0" y2="5.5" stroke="#0F172A" stroke-width="1.8"/></g>
  <g class="arena-wheel" transform="translate(306 88)"><circle r="14" fill="#060D1A" stroke="#60A5FA" stroke-width="2.4"/><circle r="6.5" fill="#CBD5E1"/><line x1="-5.5" y1="0" x2="5.5" y2="0" stroke="#0F172A" stroke-width="1.8"/><line x1="0" y1="-5.5" x2="0" y2="5.5" stroke="#0F172A" stroke-width="1.8"/></g>
</svg>
