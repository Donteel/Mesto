// Decorative line drawings of places in Israel, one per site palette:
// sky Tel Aviv-Yafo, tea Galilee, lavender Jerusalem, autumn Negev,
// graphite Haifa, cream Dead Sea. CSS (.line-art in interface.css) shows the
// scene for the active palette, mixes colours from its tokens and swaps the
// sun for a moon in the dark theme.

function TelAviv() {
  return (
    <svg
      className="line-art"
      data-scene="sky"
      viewBox="0 0 480 440"
      fill="none"
    >
      <path
        className="la-mint"
        d="M70 268C58 178 128 104 226 104C292 104 318 136 356 128C424 114 452 196 430 262C412 318 360 348 250 348H120C88 348 74 310 70 268Z"
      />
      <g className="la-day">
        <circle className="la-peach" cx="372" cy="112" r="46" />
        <path className="la-line" d="M332 96C340 74 360 62 382 64" />
      </g>
      <g className="la-night">
        <path
          className="la-peach"
          d="M390 74A44 44 0 1 0 402 142A36 36 0 1 1 390 74Z"
        />
        <path
          className="la-coral"
          d="M302 102L305 94L308 102L316 105L308 108L305 116L302 108L294 105Z"
        />
        <circle className="la-dot" cx="252" cy="82" r="2.5" />
        <circle className="la-dot" cx="202" cy="116" r="2" />
        <circle className="la-dot" cx="142" cy="92" r="2.5" />
        <circle className="la-dot" cx="412" cy="172" r="2" />
      </g>
      <path
        className="la-sand"
        d="M112 348V234H182C198 234 212 248 212 264V348Z"
      />
      <rect
        className="la-coral"
        x="222"
        y="198"
        width="26"
        height="150"
        rx="3"
      />
      <path
        className="la-leaf"
        d="M262 348V180C262 172 270 166 276 166C284 166 290 172 290 180V348Z"
      />
      <path
        className="la-sea"
        d="M40 362C70 352 96 370 128 360C160 350 186 370 218 360C250 350 276 370 308 360C340 350 366 370 398 360C414 355 428 358 440 362V392C410 404 370 398 330 402C260 408 160 408 92 400C64 397 48 392 40 386Z"
      />
      <path className="la-sand" d="M330 348V166H354V348Z" />
      <ellipse className="la-coral" cx="385" cy="319" rx="24" ry="5" />
      <ellipse className="la-sea" cx="385" cy="308" rx="18" ry="4" />
      <ellipse className="la-peach" cx="385" cy="298" rx="12" ry="3.5" />
      <path
        className="la-leaf"
        d="M412 330C404 330 402 312 406 298C408 290 412 280 412 280C412 280 416 290 418 298C422 312 420 330 412 330Z"
        transform="translate(6 4)"
      />
      <path
        className="la-leaf"
        d="M84 236C70 222 52 222 42 236C58 230 72 232 84 236Z M84 236C96 222 114 222 124 234C108 230 96 232 84 236Z"
      />
      <g className="la-line">
        <path
          className="la-day"
          d="M152 140C156 135 160 135 164 140C168 135 172 135 176 140M190 116C193 112 196 112 199 116C202 112 205 112 208 116"
        />
        <path d="M90 342C94 308 90 270 78 240" />
        <path
          d="M88 300L95 298M86 280L93 278M83 262L90 260"
          className="la-line la-thin"
        />
        <path d="M78 240C64 226 44 226 34 242C50 234 64 236 78 240Z" />
        <path d="M78 240C72 222 56 212 40 216C54 222 66 230 78 240Z" />
        <path d="M78 240C88 222 106 216 122 222C106 226 92 232 78 240Z" />
        <path d="M78 240C96 232 114 238 122 252C108 246 94 244 78 240Z" />
        <path d="M104 342V226H174C192 226 206 240 206 258V342" />
        <path d="M104 254H206M104 282H206M104 310H206" />
        <path
          d="M116 238H130M144 238H158M172 238H190M116 266H130M144 266H158M172 266H194M116 294H130M144 294H158M172 294H194"
          className="la-line la-thin"
        />
        <path d="M120 342V324H136V342" />
        <path d="M216 342V196H244V342" />
        <path d="M212 196H248M218 196V172H242V196M215 172H245" />
        <path d="M221 172C221 158 226 150 230 146C234 150 239 158 239 172M230 146V134" />
        <circle cx="230" cy="184" r="6" />
        <path d="M230 184V180M230 184L233 186" className="la-line la-thin" />
        <path d="M224 236C224 230 227 227 230 227C233 227 236 230 236 236V252H224Z" />
        <path d="M223 342V316C223 310 226 306 230 306C234 306 237 310 237 316V342" />
        <path d="M256 342V176C256 168 262 162 270 162C278 162 284 168 284 176V342" />
        <path d="M292 342V150L316 138V342" />
        <path d="M324 342V160H348V342" />
        <path
          d="M263 192H277M263 214H277M263 236H277M263 258H277M298 166H310M298 190H310M298 214H310M298 238H310M330 178H342M330 200H342M330 222H342M330 244H342"
          className="la-line la-thin"
        />
        <path d="M380 342V312" />
        <ellipse cx="380" cy="316" rx="26" ry="5" />
        <ellipse cx="380" cy="305" rx="20" ry="4" />
        <ellipse cx="380" cy="295" rx="14" ry="3.5" />
        <ellipse cx="380" cy="286" rx="8" ry="2.5" />
        <path d="M380 283C380 270 374 262 366 258M380 283C380 270 386 262 394 258" />
        <path d="M350 342C350 336 362 332 380 332C398 332 410 336 410 342" />
        <path d="M418 342V328M418 328C410 328 408 310 412 296C414 288 418 278 418 278C418 278 422 288 424 296C428 310 426 328 418 328Z" />
        <path d="M40 342H440" />
        <path
          d="M64 366C72 360 80 372 88 366C96 360 104 372 112 366M196 378C204 372 212 384 220 378C228 372 236 384 244 378M300 368C308 362 316 374 324 368C332 362 340 374 348 368"
          className="la-line la-thin"
        />
        <path d="M140 372H178L172 382H146Z" />
        <path d="M159 372V346L174 368Z" />
      </g>
      <circle className="la-dot" cx="420" cy="176" r="3" />
      <circle className="la-dot" cx="126" cy="182" r="2.5" />
      <path
        className="la-coral"
        d="M440 214L443 206L446 214L454 217L446 220L443 228L440 220L432 217Z"
      />
    </svg>
  );
}

function Galilee() {
  return (
    <svg
      className="line-art"
      data-scene="tea"
      viewBox="0 0 480 440"
      fill="none"
    >
      <path
        className="la-mint"
        d="M70 268C58 178 128 104 226 104C292 104 318 136 356 128C424 114 452 196 430 262C412 318 360 348 250 348H120C88 348 74 310 70 268Z"
      />
      <g className="la-day">
        <circle className="la-peach" cx="120" cy="112" r="46" />
        <path className="la-line" d="M80 96C88 74 108 62 130 64" />
      </g>
      <g className="la-night">
        <path
          className="la-peach"
          d="M138 74A44 44 0 1 0 150 142A36 36 0 1 1 138 74Z"
        />
        <path
          className="la-coral"
          d="M50 102L53 94L56 102L64 105L56 108L53 116L50 108L42 105Z"
        />
        <circle className="la-dot" cx="0" cy="82" r="2.5" />
        <circle className="la-dot" cx="-50" cy="116" r="2" />
        <circle className="la-dot" cx="-110" cy="92" r="2.5" />
        <circle className="la-dot" cx="160" cy="172" r="2" />
      </g>
      <path
        className="la-leaf"
        d="M250 260C290 214 330 196 360 206C392 216 410 250 440 270V342H250Z"
        transform="translate(6 4)"
      />
      <path className="la-sea" d="M40 300H440V342H40Z" />
      <path className="la-sand" d="M70 300V272H96V300ZM104 300V264H136V300Z" />
      <path
        className="la-coral"
        d="M178 318H236L228 330H186Z"
        transform="translate(4 3)"
      />
      <path
        className="la-leaf"
        d="M364 342C350 342 344 326 352 318C350 302 370 296 378 306C392 300 404 314 398 326C404 338 384 344 364 342Z"
        transform="translate(6 4)"
      />
      <g className="la-line">
        <path d="M250 300C290 220 330 196 360 206C380 214 396 236 404 252C414 270 428 284 440 300" />
        <path
          d="M300 236C316 242 330 256 336 276M356 214C362 236 360 262 354 284M386 236C392 252 396 270 394 290"
          className="la-line la-thin"
        />
        <path d="M40 300H440" />
        <path d="M66 300V270H100V300M104 300V262H140V300M78 282H88M114 274H130M114 288H130" />
        <path d="M150 300V250M150 254C140 244 126 246 120 254M150 254C146 242 136 236 126 238M150 254C156 242 168 238 178 242M150 254C162 250 172 256 176 264" />
        <path d="M180 318H240L230 330H190Z" />
        <path d="M208 318V270L232 314ZM204 318V276L186 314Z" />
        <path
          d="M60 316C68 310 76 322 84 316M110 328C118 322 126 334 134 328M260 316C268 310 276 322 284 316C292 310 300 322 308 316M330 330C338 324 346 336 354 330"
          className="la-line la-thin"
        />
        <path d="M370 342V320M370 330L362 322M370 326L378 318" />
        <path d="M360 336C346 336 340 320 348 312C346 296 366 290 374 300C388 294 400 308 394 320C400 332 380 338 360 336Z" />
        <path
          d="M410 342V318M416 342V322M404 342V326"
          className="la-line la-thin"
        />
        <path className="la-line" d="M40 342H440" />
      </g>
      <path
        className="la-line la-day"
        transform="translate(110 0)"
        d="M152 140C156 135 160 135 164 140C168 135 172 135 176 140M190 116C193 112 196 112 199 116C202 112 205 112 208 116"
      />
    </svg>
  );
}

function Jerusalem() {
  return (
    <svg
      className="line-art"
      data-scene="lavender"
      viewBox="0 0 480 440"
      fill="none"
    >
      <path
        className="la-mint"
        d="M70 268C58 178 128 104 226 104C292 104 318 136 356 128C424 114 452 196 430 262C412 318 360 348 250 348H120C88 348 74 310 70 268Z"
      />
      <g className="la-day">
        <circle className="la-peach" cx="370" cy="104" r="46" />
        <path className="la-line" d="M330 88C338 66 358 54 380 56" />
      </g>
      <g className="la-night">
        <path
          className="la-peach"
          d="M388 66A44 44 0 1 0 400 134A36 36 0 1 1 388 66Z"
        />
        <path
          className="la-coral"
          d="M300 94L303 86L306 94L314 97L306 100L303 108L300 100L292 97Z"
        />
        <circle className="la-dot" cx="250" cy="74" r="2.5" />
        <circle className="la-dot" cx="200" cy="108" r="2" />
        <circle className="la-dot" cx="140" cy="84" r="2.5" />
        <circle className="la-dot" cx="410" cy="164" r="2" />
      </g>
      <path
        className="la-leaf"
        d="M40 300C90 270 140 268 190 284C240 262 300 262 360 280C390 270 420 274 440 284V342H40Z"
        opacity="0.6"
      />
      <path
        className="la-sand"
        d="M78 342V268H402V342Z"
        transform="translate(6 4)"
      />
      <path
        className="la-coral"
        d="M200 342V300C200 286 212 276 226 276C240 276 252 286 252 300V342Z"
      />
      <path
        className="la-sand"
        d="M300 342V156H330V342Z"
        transform="translate(6 4)"
      />
      <path
        className="la-leaf"
        d="M110 342C102 342 98 318 102 296C104 282 110 262 110 262C110 262 116 282 118 296C122 318 118 342 110 342Z"
        transform="translate(5 3)"
      />
      <g className="la-line">
        <path d="M78 342V268H90H90V258H102V268H114V258H126V268H138V258H150V268H162V258H174V268H186V258H198V268H210V258H222V268H234V258H246V268H258V258H270V268H282V258H294V268H306V258H318V268H330V258H342V268H354V258H366V268H378V258H390V268H402V342" />
        <path
          d="M78 296H186M266 296H300M330 296H402M78 320H186M266 320H300M330 320H402"
          className="la-line la-thin"
        />
        <path d="M186 342V236H266V342" />
        <path d="M182 236H270M186 236V226H198V236M210 236V226H222V236M230 236V226H242V236M254 236V226H266V236" />
        <path d="M200 342V300C200 286 212 276 226 276C240 276 252 286 252 300V342" />
        <path d="M296 342V156H326V342M292 156H330M300 156V128H322V156M297 128H325M303 128C303 116 308 108 311 104C314 108 319 116 319 128M311 104V92" />
        <path d="M306 180C306 176 308 174 311 174C314 174 316 176 316 180V192H306ZM306 212C306 208 308 206 311 206C314 206 316 208 316 212V224H306Z" />
        <path d="M110 342V330M110 330C102 330 98 310 102 290C104 278 110 258 110 258C110 258 116 278 118 290C122 310 118 330 110 330Z" />
        <path d="M140 342V334M140 334C134 334 132 320 135 308C137 300 140 290 140 290C140 290 143 300 145 308C148 320 146 334 140 334Z" />
        <path d="M372 342V316C372 310 368 306 362 302M372 322C376 314 382 310 390 308" />
        <path d="M346 306C336 300 340 284 354 284C358 272 378 272 382 282C396 278 406 290 400 302C404 312 392 318 382 312C374 318 356 316 346 306Z" />
        <path d="M40 342H440" />
      </g>
      <path
        className="la-line la-day"
        transform="translate(0 0)"
        d="M152 140C156 135 160 135 164 140C168 135 172 135 176 140M190 116C193 112 196 112 199 116C202 112 205 112 208 116"
      />
    </svg>
  );
}

function Negev() {
  return (
    <svg
      className="line-art"
      data-scene="autumn"
      viewBox="0 0 480 440"
      fill="none"
    >
      <path
        className="la-mint"
        d="M70 268C58 178 128 104 226 104C292 104 318 136 356 128C424 114 452 196 430 262C412 318 360 348 250 348H120C88 348 74 310 70 268Z"
      />
      <g className="la-day">
        <circle className="la-peach" cx="150" cy="110" r="46" />
        <path className="la-line" d="M110 94C118 72 138 60 160 62" />
      </g>
      <g className="la-night">
        <path
          className="la-peach"
          d="M168 72A44 44 0 1 0 180 140A36 36 0 1 1 168 72Z"
        />
        <path
          className="la-coral"
          d="M80 100L83 92L86 100L94 103L86 106L83 114L80 106L72 103Z"
        />
        <circle className="la-dot" cx="30" cy="80" r="2.5" />
        <circle className="la-dot" cx="-20" cy="114" r="2" />
        <circle className="la-dot" cx="-80" cy="90" r="2.5" />
        <circle className="la-dot" cx="190" cy="170" r="2" />
      </g>
      <path
        className="la-coral"
        d="M40 250L86 236L150 240L190 226L260 232L270 250Z"
        transform="translate(6 4)"
      />
      <path
        className="la-sand"
        d="M40 342V250H270C300 250 320 270 330 300L346 342Z"
      />
      <path
        className="la-peach"
        d="M300 342C330 310 380 296 440 300V342Z"
        transform="translate(4 4)"
      />
      <path
        className="la-coral"
        d="M312 318C312 302 324 292 334 302C340 290 354 292 356 306C360 302 364 294 368 286C370 280 378 280 382 286L384 292L376 294C372 302 368 314 360 320Z"
        transform="translate(5 4)"
      />
      <path
        className="la-leaf"
        d="M376 252C360 246 362 232 378 232C386 222 410 224 414 236C428 236 432 252 418 256Z"
        transform="translate(5 4)"
      />
      <g className="la-line">
        <path d="M40 250L86 236L150 240L190 226L260 232L270 250" />
        <path d="M40 250H270C300 250 320 270 330 300L346 342" />
        <path d="M40 276H286M40 302H312" className="la-line la-thin" />
        <path
          d="M60 262H120M150 288H220M80 318H140M240 318H300"
          className="la-line la-thin"
          strokeDasharray="2 8"
        />
        <path d="M300 342C330 310 380 296 440 300" />
        <path d="M392 342V256M392 270L376 258M392 262L410 252" />
        <path d="M374 254C360 248 362 234 376 234C384 224 408 226 412 238C426 238 430 254 416 258Z" />
        <path d="M312 318C312 302 324 292 334 302C340 290 354 292 356 306C360 302 364 294 368 286C370 280 378 280 382 286L384 292L376 294C372 302 368 314 360 320Z" />
        <path d="M318 318V342M328 320V342M348 320V342M358 318V342" />
        <path
          d="M312 314C306 316 304 322 306 328"
          className="la-line la-thin"
        />
        <path d="M40 342H440" />
      </g>
      <path
        className="la-line la-day"
        transform="translate(150 0)"
        d="M152 140C156 135 160 135 164 140C168 135 172 135 176 140M190 116C193 112 196 112 199 116C202 112 205 112 208 116"
      />
    </svg>
  );
}

function Haifa() {
  return (
    <svg
      className="line-art"
      data-scene="graphite"
      viewBox="0 0 480 440"
      fill="none"
    >
      <path
        className="la-mint"
        d="M70 268C58 178 128 104 226 104C292 104 318 136 356 128C424 114 452 196 430 262C412 318 360 348 250 348H120C88 348 74 310 70 268Z"
      />
      <g className="la-day">
        <circle className="la-peach" cx="380" cy="100" r="46" />
        <path className="la-line" d="M340 84C348 62 368 50 390 52" />
      </g>
      <g className="la-night">
        <path
          className="la-peach"
          d="M398 62A44 44 0 1 0 410 130A36 36 0 1 1 398 62Z"
        />
        <path
          className="la-coral"
          d="M310 90L313 82L316 90L324 93L316 96L313 104L310 96L302 93Z"
        />
        <circle className="la-dot" cx="260" cy="70" r="2.5" />
        <circle className="la-dot" cx="210" cy="104" r="2" />
        <circle className="la-dot" cx="150" cy="80" r="2.5" />
        <circle className="la-dot" cx="420" cy="160" r="2" />
      </g>
      <path
        className="la-leaf"
        d="M40 300C110 270 160 210 230 176C290 148 360 140 440 156V300Z"
        opacity="0.7"
      />
      <path
        className="la-peach"
        d="M226 212C226 192 238 180 252 180C266 180 278 192 278 212Z"
        transform="translate(5 4)"
      />
      <path className="la-sea" d="M40 300H440V342H40Z" />
      <path
        className="la-coral"
        d="M110 254H130V272H110Z"
        transform="translate(4 3)"
      />
      <path
        className="la-sand"
        d="M330 322H410L400 334H340Z"
        transform="translate(4 3)"
      />
      <g className="la-line">
        <path d="M40 300C110 270 160 210 230 176C290 148 360 140 440 156" />
        <path
          d="M150 290H350M170 270H340M190 250H330M210 230H320"
          className="la-line la-thin"
        />
        <path d="M252 300V214" />
        <path d="M222 236V212H282V236M228 212V196M276 212V196M226 196H278" />
        <path d="M230 196C230 180 240 170 252 170C264 170 274 180 274 196M252 170V160" />
        <path
          d="M236 214V232M246 214V232M258 214V232M268 214V232"
          className="la-line la-thin"
        />
        <path d="M198 236C192 236 190 222 194 212C196 206 198 200 198 200C198 200 200 206 202 212C206 222 204 236 198 236ZM306 236C300 236 298 222 302 212C304 206 306 200 306 200C306 200 308 206 310 212C314 222 312 236 306 236Z" />
        <path d="M60 150L180 230" className="la-line la-thin" />
        <path d="M110 184V196M100 196H124V214H100Z" />
        <path d="M40 300H440" />
        <path d="M326 322H414L404 334H336Z" />
        <path d="M344 322V306H372V322M378 322V298H386V322M350 314H366" />
        <path d="M90 300V246M90 250H140M136 250V264M70 250H90" />
        <path
          d="M60 316C68 310 76 322 84 316M160 328C168 322 176 334 184 328M250 316C258 310 266 322 274 316"
          className="la-line la-thin"
        />
      </g>
      <path
        className="la-line la-day"
        transform="translate(0 0)"
        d="M152 140C156 135 160 135 164 140C168 135 172 135 176 140M190 116C193 112 196 112 199 116C202 112 205 112 208 116"
      />
    </svg>
  );
}

function DeadSea() {
  return (
    <svg
      className="line-art"
      data-scene="cream"
      viewBox="0 0 480 440"
      fill="none"
    >
      <path
        className="la-mint"
        d="M70 268C58 178 128 104 226 104C292 104 318 136 356 128C424 114 452 196 430 262C412 318 360 348 250 348H120C88 348 74 310 70 268Z"
      />
      <g className="la-day">
        <circle className="la-peach" cx="370" cy="100" r="46" />
        <path className="la-line" d="M330 84C338 62 358 50 380 52" />
      </g>
      <g className="la-night">
        <path
          className="la-peach"
          d="M388 62A44 44 0 1 0 400 130A36 36 0 1 1 388 62Z"
        />
        <path
          className="la-coral"
          d="M300 90L303 82L306 90L314 93L306 96L303 104L300 96L292 93Z"
        />
        <circle className="la-dot" cx="250" cy="70" r="2.5" />
        <circle className="la-dot" cx="200" cy="104" r="2" />
        <circle className="la-dot" cx="140" cy="80" r="2.5" />
        <circle className="la-dot" cx="410" cy="160" r="2" />
      </g>
      <path
        className="la-coral"
        d="M70 290L104 222C108 214 114 210 122 210H220C228 210 234 214 238 222L276 290Z"
        transform="translate(6 4)"
      />
      <path className="la-sea" d="M40 300H440V342H40Z" />
      <path
        className="la-sand"
        d="M168 320C182 312 230 312 252 318C254 326 246 330 236 330H180C172 330 168 326 168 320Z"
        transform="translate(3 3)"
      />
      <path
        className="la-peach"
        d="M332 342C332 330 338 322 346 322C354 322 358 330 360 336C364 332 372 332 374 342Z"
      />
      <path
        className="la-coral"
        d="M392 256C392 240 404 228 420 228C436 228 448 240 448 256Z"
        transform="translate(-14 0)"
      />
      <g className="la-line">
        <path d="M70 290L104 222C108 214 114 210 122 210H220C228 210 234 214 238 222L276 290" />
        <path d="M130 210V198H150V210M170 210V192H196V210" />
        <path
          d="M96 246L130 252M206 240L246 254M110 272L150 278M200 270L250 280"
          className="la-line la-thin"
        />
        <path
          d="M220 220C238 236 248 260 256 284"
          className="la-line la-thin"
          strokeDasharray="4 6"
        />
        <path d="M40 300H440" />
        <path d="M168 320C182 312 230 312 252 318C254 326 246 330 236 330H180C172 330 168 326 168 320Z" />
        <circle cx="256" cy="310" r="9" />
        <path d="M210 314L204 292H236L240 312Z" />
        <path d="M210 300H230M211 306H232" className="la-line la-thin" />
        <path d="M168 322L158 312M176 324L170 312" />
        <path d="M332 342C332 330 338 322 346 322C354 322 358 330 360 336C364 332 372 332 374 342" />
        <path d="M406 342V256M378 256C378 240 390 228 406 228C422 228 434 240 434 256Z" />
        <path
          d="M60 318C68 312 76 324 84 318M110 332C118 326 126 338 134 332M280 326C288 320 296 332 304 326"
          className="la-line la-thin"
        />
      </g>
      <path
        className="la-line la-day"
        transform="translate(0 0)"
        d="M152 140C156 135 160 135 164 140C168 135 172 135 176 140M190 116C193 112 196 112 199 116C202 112 205 112 208 116"
      />
    </svg>
  );
}

export function IsraelArt() {
  return (
    <div className="israel-art">
      <TelAviv />
      <Galilee />
      <Jerusalem />
      <Negev />
      <Haifa />
      <DeadSea />
    </div>
  );
}
