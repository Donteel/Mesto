import type { ReactNode } from "react";

// Decorative, code-native cartoon sketches of places in Israel.
// Scenes cross-fade in CSS; with reduced motion only the first one is shown.

function Scene({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 480 440" fill="none" className="israel-art-scene">
      {children}
    </svg>
  );
}

function Jaffa() {
  return (
    <Scene>
      <circle cx="246" cy="211" r="173" fill="#DAE9E1" />
      <circle cx="120" cy="104" r="32" fill="#EDB88A" />
      <path
        d="M300 367V150C300 141 316 135 316 135C316 135 332 141 332 150V367Z"
        fill="#C0D5C5"
      />
      <path d="M340 367V128L362 112V367Z" fill="#C0D5C5" />
      <path d="M370 367V146H396V367Z" fill="#C0D5C5" />
      <path
        d="M307 170H325M307 200H325M307 230H325M346 150H356M346 180H356M346 210H356M376 168H390M376 198H390M376 228H390"
        stroke="#DAE9E1"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M60 367V318C80 310 96 326 116 318C136 310 152 326 172 318V367Z"
        fill="#9FC4BC"
      />
      <path
        d="M74 340C84 334 94 346 104 340M126 352C136 346 146 358 156 352"
        stroke="#F6F1DF"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M86 322H134L126 334H94Z" fill="#D89B7A" />
      <path d="M110 322V286L130 318Z" fill="#F6F1DF" />
      <path d="M110 322V284" stroke="#264F40" strokeWidth="2" />
      <path
        d="M160 367C176 318 206 298 250 298C298 298 326 322 342 367Z"
        fill="#A0B4AA"
      />
      <path d="M178 367V316C178 308 184 302 192 302H222V367Z" fill="#F6E6D7" />
      <path
        d="M190 324C190 318 194 315 198 315C202 315 206 318 206 324V334H190Z"
        fill="#537F6C"
      />
      <path d="M276 367V310H318V367Z" fill="#D89B7A" />
      <path
        d="M286 330C286 324 290 321 294 321C298 321 302 324 302 330V344H286Z"
        fill="#F6E6D7"
      />
      <path d="M222 367V214H270V367Z" fill="#F6F1DF" />
      <path d="M216 214H276V202H216Z" fill="#DBD6C6" />
      <path d="M228 202V168H264V202Z" fill="#F6F1DF" />
      <path d="M224 168H268V160H224Z" fill="#DBD6C6" />
      <path
        d="M232 160C232 146 238 138 246 132C254 138 260 146 260 160Z"
        fill="#537F6C"
      />
      <path
        d="M246 132V120"
        stroke="#537F6C"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle
        cx="246"
        cy="185"
        r="11"
        fill="#FFFFFF"
        stroke="#537F6C"
        strokeWidth="3"
      />
      <path
        d="M246 185V178M246 185L251 188"
        stroke="#264F40"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M236 248C236 241 240 237 246 237C252 237 256 241 256 248V270H236Z"
        fill="#C0D5C5"
      />
      <path
        d="M234 367V322C234 313 239 308 246 308C253 308 258 313 258 322V367Z"
        fill="#264F40"
      />
      <path d="M222 290H270" stroke="#DBD6C6" strokeWidth="2" />
      <path
        d="M384 367C386 334 380 300 368 276"
        stroke="#8E6A52"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M368 276C350 262 330 266 318 280C338 274 352 276 368 276ZM368 276C362 254 346 244 328 246C344 256 356 264 368 276ZM368 276C376 254 392 246 410 250C392 258 380 266 368 276ZM368 276C388 266 406 270 418 286C400 280 384 278 368 276Z"
        fill="#537F6C"
      />
      <path
        d="M178 150L182 140L186 150L196 154L186 158L182 168L178 158L168 154Z"
        fill="#D89B7A"
      />
      <path
        d="M60 368H426"
        stroke="#8BA99A"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M142 393C182 383 333 383 372 393"
        stroke="#CDDCD2"
        strokeWidth="9"
        strokeLinecap="round"
      />
    </Scene>
  );
}

function Jerusalem() {
  return (
    <Scene>
      <circle cx="246" cy="211" r="173" fill="#DAE9E1" />
      <circle cx="360" cy="96" r="34" fill="#EDB88A" />
      <path
        d="M80 300C130 262 190 258 240 280C290 254 360 256 412 296V367H80Z"
        fill="#C0D5C5"
      />
      <path d="M282 367V156H318V367Z" fill="#F6F1DF" />
      <path d="M276 156H324V146H276Z" fill="#DBD6C6" />
      <path d="M288 146V116H312V146Z" fill="#F6F1DF" />
      <path d="M284 116H316V109H284Z" fill="#DBD6C6" />
      <path
        d="M292 109C292 98 296 90 300 84C304 90 308 98 308 109Z"
        fill="#537F6C"
      />
      <path
        d="M300 84V72"
        stroke="#537F6C"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M294 186C294 181 297 178 300 178C303 178 306 181 306 186V200H294Z"
        fill="#537F6C"
      />
      <path
        d="M294 222C294 217 297 214 300 214C303 214 306 217 306 222V236H294Z"
        fill="#537F6C"
      />
      <path
        d="M282 172H318M282 208H318M282 246H318"
        stroke="#DBD6C6"
        strokeWidth="2"
      />
      <path
        d="M96 367V262H108V252H120V262H132V252H144V262H156V252H168V262H180V252H192V262H204V252H216V262H228V252H240V262H252V252H264V262H276V252H288V262H300V252H312V262H324V252H336V262H348V252H360V262H372V252H384V262H396V367Z"
        fill="#E9DCC0"
      />
      <path d="M96 290H396M96 322H396" stroke="#DBD6C6" strokeWidth="2" />
      <path
        d="M130 262V290M180 290V322M230 262V290M280 290V322M330 262V290M370 290V322M150 322V367M340 322V367"
        stroke="#DBD6C6"
        strokeWidth="2"
      />
      <path d="M176 367V226H252V367Z" fill="#F6F1DF" />
      <path d="M170 226H258V216H170Z" fill="#DBD6C6" />
      <path
        d="M176 216V206H188V216M196 216V206H208V216M220 216V206H232V216M240 216V206H252V216"
        fill="#F6F1DF"
      />
      <path
        d="M190 367V296C190 280 200 268 214 268C228 268 238 280 238 296V367Z"
        fill="#264F40"
      />
      <path
        d="M190 296C190 280 200 268 214 268C228 268 238 280 238 296"
        stroke="#D89B7A"
        strokeWidth="5"
      />
      <path d="M120 367V340" stroke="#416C52" strokeWidth="3" />
      <path
        d="M120 342C108 342 104 320 108 296C112 274 118 256 120 248C122 256 128 274 132 296C136 320 132 342 120 342Z"
        fill="#537F6C"
      />
      <path
        d="M376 367V330C376 322 372 316 366 312M376 336C380 326 386 320 394 318"
        stroke="#8E6A52"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M346 316C334 310 338 290 354 290C358 276 380 276 384 288C400 284 412 298 404 310C410 322 394 330 384 322C376 330 356 328 346 316Z"
        fill="#85A789"
      />
      <circle cx="362" cy="304" r="3" fill="#264F40" />
      <circle cx="386" cy="300" r="3" fill="#264F40" />
      <circle cx="396" cy="312" r="3" fill="#264F40" />
      <path
        d="M140 120L145 107L150 120L163 125L150 130L145 143L140 130L127 125Z"
        fill="#537F6C"
      />
      <path
        d="M60 368H426"
        stroke="#8BA99A"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M142 393C182 383 333 383 372 393"
        stroke="#CDDCD2"
        strokeWidth="9"
        strokeLinecap="round"
      />
    </Scene>
  );
}

function Haifa() {
  return (
    <Scene>
      <circle cx="246" cy="211" r="173" fill="#DAE9E1" />
      <circle cx="126" cy="100" r="30" fill="#EDB88A" />
      <path
        d="M74 367C120 330 150 250 220 196C270 158 340 140 412 150V367Z"
        fill="#85A789"
      />
      <path
        d="M150 330H330M168 306H322M186 282H314M204 258H306M222 234H298"
        stroke="#C0D5C5"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M240 340V216"
        stroke="#F6F1DF"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path d="M226 214V178H286V214Z" fill="#F6F1DF" />
      <path d="M232 178V160H280V178Z" fill="#F6F1DF" />
      <path
        d="M232 186V204M244 186V204M256 186V204M268 186V204M280 186V204"
        stroke="#DBD6C6"
        strokeWidth="3"
      />
      <path
        d="M238 160C238 140 246 128 256 128C266 128 274 140 274 160Z"
        fill="#EDB88A"
      />
      <path
        d="M248 140C250 135 253 133 256 133"
        stroke="#F6E6D7"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M256 128V118"
        stroke="#D89B7A"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M206 214C200 214 198 200 202 188C204 182 206 176 206 176C206 176 208 182 210 188C214 200 212 214 206 214Z"
        fill="#264F40"
      />
      <path
        d="M306 214C300 214 298 200 302 188C304 182 306 176 306 176C306 176 308 182 310 188C314 200 312 214 306 214Z"
        fill="#264F40"
      />
      <path d="M340 186V160H364V186Z" fill="#F6E6D7" />
      <path d="M374 182V150H398V182Z" fill="#D89B7A" />
      <path d="M346 168H358M380 160H392" stroke="#A0B4AA" strokeWidth="4" />
      <path
        d="M60 367V340C86 332 104 348 130 340C156 332 174 348 200 340C226 332 244 348 270 340C296 332 314 348 340 340C366 332 384 348 426 338V367Z"
        fill="#9FC4BC"
      />
      <path
        d="M90 356C100 350 110 362 120 356M220 358C230 352 240 364 250 358"
        stroke="#F6F1DF"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M330 342H400L392 356H338Z" fill="#537F6C" />
      <path d="M346 342V326H372V342Z" fill="#F6F1DF" />
      <path d="M378 342V318H386V342Z" fill="#D89B7A" />
      <path d="M352 334H366" stroke="#A0B4AA" strokeWidth="3" />
      <path
        d="M380 238L384 228L388 238L398 242L388 246L384 256L380 246L370 242Z"
        fill="#F6F1DF"
      />
      <path
        d="M60 368H426"
        stroke="#8BA99A"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M142 393C182 383 333 383 372 393"
        stroke="#CDDCD2"
        strokeWidth="9"
        strokeLinecap="round"
      />
    </Scene>
  );
}

function DeadSea() {
  return (
    <Scene>
      <circle cx="246" cy="211" r="173" fill="#DAE9E1" />
      <circle cx="342" cy="104" r="40" fill="#EDB88A" />
      <path
        d="M342 46V36M342 172V162M284 104H274M410 104H400M301 63L294 56M390 152L383 145M383 63L390 56M301 145L294 152"
        stroke="#EDB88A"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M84 300L124 214C128 206 134 202 142 202H258C266 202 272 206 276 214L322 300Z"
        fill="#D89B7A"
      />
      <path
        d="M140 202H260"
        stroke="#F6E6D7"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M118 240L160 248M246 236L292 252M140 272L190 280M238 270L300 282"
        stroke="#C98868"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M156 202V190H176V202M196 202V184H226V202" fill="#F6E6D7" />
      <path
        d="M260 214C280 232 290 260 300 288"
        stroke="#F6E6D7"
        strokeWidth="3"
        strokeDasharray="6 6"
        strokeLinecap="round"
      />
      <path d="M300 300C330 270 370 262 412 280V300Z" fill="#E9C9AE" />
      <path d="M60 367V300H426V367Z" fill="#9FC4BC" />
      <path d="M60 300H426" stroke="#F6F1DF" strokeWidth="5" />
      <path
        d="M96 336C106 330 116 342 126 336M318 346C328 340 338 352 348 346M370 322C380 316 390 328 400 322"
        stroke="#F6F1DF"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M180 328C196 318 262 318 290 326C292 334 284 340 270 340H196C186 340 180 336 180 328Z"
        fill="#264F40"
      />
      <circle cx="292" cy="318" r="12" fill="#E9B894" />
      <path
        d="M282 312C286 304 298 304 302 312"
        stroke="#264F40"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M240 322L232 296H272L276 320Z"
        fill="#FFFFFF"
        stroke="#A0B4AA"
        strokeWidth="2"
      />
      <path
        d="M240 304H264M241 310H266"
        stroke="#A0B4AA"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M176 330L166 318M186 332L180 318"
        stroke="#E9B894"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M352 367C352 352 360 344 368 344C376 344 380 352 382 360C386 356 394 356 396 367Z"
        fill="#F6F1DF"
      />
      <path
        d="M100 367C102 346 98 330 92 316"
        stroke="#8E6A52"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M92 316C78 306 64 310 56 320C70 316 80 316 92 316ZM92 316C88 300 76 294 64 296C76 302 84 308 92 316ZM92 316C98 300 110 294 122 298C110 304 100 308 92 316ZM92 316C106 310 118 314 126 324C114 318 104 318 92 316Z"
        fill="#537F6C"
      />
      <path
        d="M140 140L145 127L150 140L163 145L150 150L145 163L140 150L127 145Z"
        fill="#537F6C"
      />
      <path
        d="M60 368H426"
        stroke="#8BA99A"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M142 393C182 383 333 383 372 393"
        stroke="#CDDCD2"
        strokeWidth="9"
        strokeLinecap="round"
      />
    </Scene>
  );
}

export function IsraelArt() {
  return (
    <div className="israel-art">
      <Jaffa />
      <Jerusalem />
      <Haifa />
      <DeadSea />
    </div>
  );
}
