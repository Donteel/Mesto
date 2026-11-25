// Decorative line drawing of Tel Aviv-Yafo: palm, Bauhaus house, Jaffa clock
// tower, Azrieli towers and the Dizengoff fountain. Colours come from CSS
// (.line-art in interface.css), so it follows the theme and palette.
export function IsraelArt() {
  return (
    <svg
      aria-hidden="true"
      className="line-art"
      viewBox="0 0 480 440"
      fill="none"
    >
      <path
        className="la-mint"
        d="M70 268C58 178 128 104 226 104C292 104 318 136 356 128C424 114 452 196 430 262C412 318 360 348 250 348H120C88 348 74 310 70 268Z"
      />
      <circle className="la-peach" cx="372" cy="112" r="46" />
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
        <path d="M332 96C340 74 360 62 382 64" />
        <path d="M152 140C156 135 160 135 164 140C168 135 172 135 176 140M190 116C193 112 196 112 199 116C202 112 205 112 208 116" />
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
